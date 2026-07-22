/**
 * MODULE — start a PayPal upgrade.
 * Concern: create a PayPal order for a paid plan and record a PENDING payment
 * keyed by the PayPal order id, then hand back the approval URL the customer is
 * redirected to. No credits move here — only after capture (see capture-paypal-order).
 * Contract: makeCreatePayPalOrder(deps) → createPayPalOrder({customerId, plan, origin}) → result.
 * Deps: PayPalPort, PaymentSettingsRepo, CustomerRepo, PaymentRepo, now (injected).
 */
import { PLANS, type PlanId } from "@/contracts/customer";
import type { PayPalPort, PaymentSettingsRepo, CustomerRepo, PaymentRepo } from "@/contracts/ports";

export type CreatePayPalResult =
  | { ok: true; approveUrl: string; paymentId: string }
  | { ok: false; error: "unknown_plan" | "customer_not_found" | "paypal_unavailable" | "paypal_error" };

export function makeCreatePayPalOrder(deps: {
  paypal: PayPalPort;
  paymentSettings: PaymentSettingsRepo;
  customers: CustomerRepo;
  payments: PaymentRepo;
  now: () => string;
}) {
  return async function createPayPalOrder(input: {
    customerId: string;
    plan: string;
    origin: string;
  }): Promise<CreatePayPalResult> {
    if (!(input.plan in PLANS) || input.plan === "free") return { ok: false, error: "unknown_plan" };
    const plan = input.plan as PlanId;

    const customer = await deps.customers.getById(input.customerId);
    if (!customer) return { ok: false, error: "customer_not_found" };

    const settings = await deps.paymentSettings.get();
    const pp = settings.paypal;
    if (!pp.enabled || !pp.clientId || !pp.clientSecret) return { ok: false, error: "paypal_unavailable" };

    const amountUsd = PLANS[plan].priceUsd;
    try {
      const order = await deps.paypal.createOrder({
        creds: { mode: pp.mode, clientId: pp.clientId, clientSecret: pp.clientSecret },
        amountUsd,
        reference: input.customerId,
        returnUrl: `${input.origin}/api/checkout/paypal/capture`,
        cancelUrl: `${input.origin}/dashboard?checkout=cancelled`,
        description: `Gemooo ${PLANS[plan].label} plan`,
      });
      // record PENDING keyed by the PayPal order id — capture finds it by ?token=orderId
      const payment = await deps.payments.create({
        customerId: input.customerId,
        plan,
        amountUsd,
        method: "paypal",
        reference: order.orderId,
        status: "pending",
        createdAt: deps.now(),
        confirmedAt: null,
      });
      return { ok: true, approveUrl: order.approveUrl, paymentId: payment.id };
    } catch {
      return { ok: false, error: "paypal_error" };
    }
  };
}
