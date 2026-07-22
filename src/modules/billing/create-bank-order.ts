/**
 * MODULE — start a bank-transfer upgrade.
 * Concern: record a PENDING bank payment with a unique reference code and return
 * the admin's bank details for the customer to transfer to. No credits move —
 * the admin grants them later by confirming the transfer (see confirm-bank-payment).
 * Contract: makeCreateBankOrder(deps) → createBankOrder({customerId, plan}) → result.
 * Deps: PaymentSettingsRepo, CustomerRepo, PaymentRepo, now, genReference (injected).
 */
import { PLANS, type PlanId } from "@/contracts/customer";
import type { PaymentSettingsRepo, CustomerRepo, PaymentRepo } from "@/contracts/ports";

export type CreateBankResult =
  | {
      ok: true;
      reference: string;
      amountUsd: number;
      planLabel: string;
      bank: { bankName: string; accountName: string; accountNumber: string; swiftOrIfsc: string; instructions: string };
    }
  | { ok: false; error: "unknown_plan" | "customer_not_found" | "bank_unavailable" };

export function makeCreateBankOrder(deps: {
  paymentSettings: PaymentSettingsRepo;
  customers: CustomerRepo;
  payments: PaymentRepo;
  now: () => string;
  genReference: () => string;
}) {
  return async function createBankOrder(input: { customerId: string; plan: string }): Promise<CreateBankResult> {
    if (!(input.plan in PLANS) || input.plan === "free") return { ok: false, error: "unknown_plan" };
    const plan = input.plan as PlanId;

    const customer = await deps.customers.getById(input.customerId);
    if (!customer) return { ok: false, error: "customer_not_found" };

    const bank = (await deps.paymentSettings.get()).bank;
    if (!bank.enabled || !bank.accountName || !bank.accountNumber) return { ok: false, error: "bank_unavailable" };

    const amountUsd = PLANS[plan].priceUsd;
    const reference = deps.genReference();
    await deps.payments.create({
      customerId: input.customerId,
      plan,
      amountUsd,
      method: "bank",
      reference,
      status: "pending",
      createdAt: deps.now(),
      confirmedAt: null,
    });
    return {
      ok: true,
      reference,
      amountUsd,
      planLabel: PLANS[plan].label,
      bank: {
        bankName: bank.bankName,
        accountName: bank.accountName,
        accountNumber: bank.accountNumber,
        swiftOrIfsc: bank.swiftOrIfsc,
        instructions: bank.instructions,
      },
    };
  };
}
