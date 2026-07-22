/**
 * MODULE — finish a PayPal upgrade.
 * Concern: the customer returned from PayPal approval; capture the order, and
 * ONLY if PayPal confirms the capture, grant the plan credits and mark the
 * pending payment paid. Idempotent: an already-paid record never double-grants
 * (a browser refresh on the return URL can replay this).
 * Contract: makeCapturePayPalOrder(deps) → capturePayPalOrder(orderId) → result.
 * Deps: PayPalPort, PaymentSettingsRepo, PaymentRepo, grantPlanCredits, now (injected).
 */
import type { PlanId } from "@/contracts/customer";
import type { PayPalPort, PaymentSettingsRepo, PaymentRepo } from "@/contracts/ports";

export type CapturePayPalResult =
  | { ok: true; alreadyPaid: boolean; customerId: string; plan: PlanId; creditsGranted: number }
  | { ok: false; error: "not_found" | "paypal_unavailable" | "capture_failed" };

export function makeCapturePayPalOrder(deps: {
  paypal: PayPalPort;
  paymentSettings: PaymentSettingsRepo;
  payments: PaymentRepo;
  grantPlanCredits: (customerId: string, plan: PlanId) => Promise<number>;
  now: () => string;
}) {
  return async function capturePayPalOrder(orderId: string): Promise<CapturePayPalResult> {
    const payment = await deps.payments.getByReference(orderId);
    if (!payment || payment.method !== "paypal") return { ok: false, error: "not_found" };

    // idempotency guard — refresh/replay on the return URL must not re-grant
    if (payment.status === "paid") {
      return { ok: true, alreadyPaid: true, customerId: payment.customerId, plan: payment.plan, creditsGranted: 0 };
    }

    const pp = (await deps.paymentSettings.get()).paypal;
    if (!pp.clientId || !pp.clientSecret) return { ok: false, error: "paypal_unavailable" };

    const capture = await deps.paypal.captureOrder({
      creds: { mode: pp.mode, clientId: pp.clientId, clientSecret: pp.clientSecret },
      orderId,
    });
    if (!capture.ok) return { ok: false, error: "capture_failed" };

    const creditsGranted = await deps.grantPlanCredits(payment.customerId, payment.plan);
    await deps.payments.markPaid(payment.id, deps.now());
    return { ok: true, alreadyPaid: false, customerId: payment.customerId, plan: payment.plan, creditsGranted };
  };
}
