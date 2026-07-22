import { describe, expect, it } from "vitest";
import { makeMemoryDb } from "@/adapters/memory-db";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "@/adapters/memory-seed";
import { PLANS } from "@/contracts/customer";
import type { PayPalPort } from "@/contracts/ports";
import { makeGrantPlanCredits } from "@/modules/billing/grant-plan-credits";
import { makeGetPaymentOptions } from "@/modules/billing/get-payment-options";
import { makeCreateBankOrder } from "@/modules/billing/create-bank-order";
import { makeConfirmBankPayment } from "@/modules/billing/confirm-bank-payment";
import { makeCreatePayPalOrder } from "@/modules/billing/create-paypal-order";
import { makeCapturePayPalOrder } from "@/modules/billing/capture-paypal-order";
import { makeUpdatePaymentSettings } from "@/modules/admin/update-payment-settings";

const now = () => "2026-07-18T12:00:00.000Z";
const CUSTOMER = "dev-customer"; // seeded plan=free, 3 credits

function db() {
  return makeMemoryDb({
    leads: seedLeads,
    customers: seedCustomers,
    admins: seedAdmins,
    hashtags: seedHashtags,
    settings: seedSettings,
  });
}

// a PayPal that always approves + captures — never touches the network
function fakePaypal(overrides: Partial<PayPalPort> = {}): PayPalPort {
  return {
    async createOrder() {
      return { orderId: "PP-ORDER-1", approveUrl: "https://paypal.test/approve?token=PP-ORDER-1" };
    },
    async captureOrder() {
      return { ok: true, amountUsd: 149 };
    },
    ...overrides,
  };
}

describe("grant-plan-credits — the one money-granting step", () => {
  it("sets the plan and adds exactly that plan's credits", async () => {
    const d = db();
    const grant = makeGrantPlanCredits({ customers: d.customers });
    const granted = await grant(CUSTOMER, "pro");
    expect(granted).toBe(PLANS.pro.credits);
    const c = await d.customers.getById(CUSTOMER);
    expect(c?.plan).toBe("pro");
    expect(c?.credits).toBe(3 + PLANS.pro.credits);
  });

  it("never grants for free or unknown plans", async () => {
    const d = db();
    const grant = makeGrantPlanCredits({ customers: d.customers });
    expect(await grant(CUSTOMER, "free")).toBe(0);
    // @ts-expect-error — deliberately passing a bad plan to prove it fails closed
    expect(await grant(CUSTOMER, "enterprise")).toBe(0);
  });
});

describe("get-payment-options — customer view never leaks secrets", () => {
  it("hides methods that are disabled or unconfigured", async () => {
    const d = db();
    const opts = await makeGetPaymentOptions({ paymentSettings: d.paymentSettings })();
    expect(opts.paypalEnabled).toBe(false);
    expect(opts.bank).toBeNull();
  });

  it("shows bank details but the object has NO secret fields at all", async () => {
    const d = db();
    await d.paymentSettings.save({
      paypal: { enabled: true, mode: "sandbox", clientId: "cid", clientSecret: "SECRET" },
      bank: { enabled: true, bankName: "Test Bank", accountName: "Gemooo", accountNumber: "123", swiftOrIfsc: "SWIFT", instructions: "note" },
    });
    const opts = await makeGetPaymentOptions({ paymentSettings: d.paymentSettings })();
    expect(opts.paypalEnabled).toBe(true);
    expect(opts.bank?.accountNumber).toBe("123");
    // the serialized options must not contain the PayPal secret anywhere
    expect(JSON.stringify(opts)).not.toContain("SECRET");
  });
});

describe("bank transfer flow", () => {
  async function configuredDb() {
    const d = db();
    await d.paymentSettings.save({
      paypal: { enabled: false, mode: "sandbox", clientId: "", clientSecret: "" },
      bank: { enabled: true, bankName: "Test Bank", accountName: "Gemooo", accountNumber: "999", swiftOrIfsc: "SW", instructions: "" },
    });
    return d;
  }

  it("creates a pending payment and returns the reference + bank details", async () => {
    const d = await configuredDb();
    const createBank = makeCreateBankOrder({
      paymentSettings: d.paymentSettings, customers: d.customers, payments: d.payments,
      now, genReference: () => "GEM-TEST1",
    });
    const r = await createBank({ customerId: CUSTOMER, plan: "pro" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.reference).toBe("GEM-TEST1");
      expect(r.amountUsd).toBe(PLANS.pro.priceUsd);
      expect(r.bank.accountNumber).toBe("999");
    }
    const pending = await d.payments.listPending();
    expect(pending).toHaveLength(1);
    expect(pending[0].status).toBe("pending");
  });

  it("admin confirm grants credits exactly once (double confirm is a no-op)", async () => {
    const d = await configuredDb();
    const grant = makeGrantPlanCredits({ customers: d.customers });
    const createBank = makeCreateBankOrder({
      paymentSettings: d.paymentSettings, customers: d.customers, payments: d.payments,
      now, genReference: () => "GEM-TEST2",
    });
    const confirm = makeConfirmBankPayment({ payments: d.payments, grantPlanCredits: grant, now });

    await createBank({ customerId: CUSTOMER, plan: "starter" });
    const paymentId = (await d.payments.listPending())[0].id;

    const first = await confirm(paymentId);
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.creditsGranted).toBe(PLANS.starter.credits);
    expect((await d.customers.getById(CUSTOMER))?.credits).toBe(3 + PLANS.starter.credits);

    const second = await confirm(paymentId);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.error).toBe("already_paid");
    // balance unchanged after the second attempt
    expect((await d.customers.getById(CUSTOMER))?.credits).toBe(3 + PLANS.starter.credits);
  });

  it("refuses to create a bank order when bank isn't configured", async () => {
    const d = db(); // default: bank disabled
    const createBank = makeCreateBankOrder({
      paymentSettings: d.paymentSettings, customers: d.customers, payments: d.payments,
      now, genReference: () => "GEM-X",
    });
    const r = await createBank({ customerId: CUSTOMER, plan: "pro" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("bank_unavailable");
  });
});

describe("paypal flow", () => {
  async function configuredDb() {
    const d = db();
    await d.paymentSettings.save({
      paypal: { enabled: true, mode: "sandbox", clientId: "cid", clientSecret: "sec" },
      bank: { enabled: false, bankName: "", accountName: "", accountNumber: "", swiftOrIfsc: "", instructions: "" },
    });
    return d;
  }

  it("creates an order + pending payment keyed by the PayPal order id", async () => {
    const d = await configuredDb();
    const create = makeCreatePayPalOrder({
      paypal: fakePaypal(), paymentSettings: d.paymentSettings, customers: d.customers, payments: d.payments, now,
    });
    const r = await create({ customerId: CUSTOMER, plan: "pro", origin: "https://app.test" });
    expect(r.ok).toBe(true);
    const pending = await d.payments.getByReference("PP-ORDER-1");
    expect(pending?.status).toBe("pending");
    expect(pending?.method).toBe("paypal");
  });

  it("capture grants credits, and a replay (refresh) does NOT double-grant", async () => {
    const d = await configuredDb();
    const grant = makeGrantPlanCredits({ customers: d.customers });
    const create = makeCreatePayPalOrder({
      paypal: fakePaypal(), paymentSettings: d.paymentSettings, customers: d.customers, payments: d.payments, now,
    });
    const capture = makeCapturePayPalOrder({
      paypal: fakePaypal(), paymentSettings: d.paymentSettings, payments: d.payments, grantPlanCredits: grant, now,
    });
    await create({ customerId: CUSTOMER, plan: "pro", origin: "https://app.test" });

    const first = await capture("PP-ORDER-1");
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.creditsGranted).toBe(PLANS.pro.credits);
    expect((await d.customers.getById(CUSTOMER))?.credits).toBe(3 + PLANS.pro.credits);

    const replay = await capture("PP-ORDER-1");
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.alreadyPaid).toBe(true);
      expect(replay.creditsGranted).toBe(0);
    }
    expect((await d.customers.getById(CUSTOMER))?.credits).toBe(3 + PLANS.pro.credits);
  });

  it("does NOT grant when PayPal fails to capture", async () => {
    const d = await configuredDb();
    const grant = makeGrantPlanCredits({ customers: d.customers });
    const create = makeCreatePayPalOrder({
      paypal: fakePaypal(), paymentSettings: d.paymentSettings, customers: d.customers, payments: d.payments, now,
    });
    const capture = makeCapturePayPalOrder({
      paypal: fakePaypal({ async captureOrder() { return { ok: false, amountUsd: null }; } }),
      paymentSettings: d.paymentSettings, payments: d.payments, grantPlanCredits: grant, now,
    });
    await create({ customerId: CUSTOMER, plan: "pro", origin: "https://app.test" });
    const r = await capture("PP-ORDER-1");
    expect(r.ok).toBe(false);
    expect((await d.customers.getById(CUSTOMER))?.credits).toBe(3); // untouched
  });
});

describe("update-payment-settings — admin edit rules", () => {
  it("blank clientSecret keeps the stored secret", async () => {
    const d = db();
    await d.paymentSettings.save({
      paypal: { enabled: true, mode: "sandbox", clientId: "cid", clientSecret: "KEEPME" },
      bank: { enabled: false, bankName: "", accountName: "", accountNumber: "", swiftOrIfsc: "", instructions: "" },
    });
    const update = makeUpdatePaymentSettings({ paymentSettings: d.paymentSettings });
    const r = await update({ paypal: { enabled: true, mode: "live", clientId: "cid2", clientSecret: "" } });
    expect(r.ok).toBe(true);
    const stored = await d.paymentSettings.get();
    expect(stored.paypal.clientSecret).toBe("KEEPME");
    expect(stored.paypal.mode).toBe("live");
    expect(stored.paypal.clientId).toBe("cid2");
  });

  it("rejects enabling PayPal with no credentials", async () => {
    const d = db();
    const update = makeUpdatePaymentSettings({ paymentSettings: d.paymentSettings });
    const r = await update({ paypal: { enabled: true, clientId: "", clientSecret: "" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("paypal_incomplete");
  });

  it("rejects enabling bank with no account details", async () => {
    const d = db();
    const update = makeUpdatePaymentSettings({ paymentSettings: d.paymentSettings });
    const r = await update({ bank: { enabled: true, accountName: "", accountNumber: "" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("bank_incomplete");
  });
});
