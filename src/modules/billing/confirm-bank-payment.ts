/**
 * MODULE — confirm a bank transfer (admin action).
 * Concern: an admin verified the money landed; grant the plan credits and mark
 * the pending bank payment paid. Idempotent + guarded — only a still-pending
 * bank record grants, so double-clicking "confirm" never double-grants.
 * Contract: makeConfirmBankPayment(deps) → confirmBankPayment(paymentId) → result.
 * Deps: PaymentRepo, grantPlanCredits, now (injected).
 */
import type { PlanId } from "@/contracts/customer";
import type { PaymentRepo } from "@/contracts/ports";

export type ConfirmBankResult =
  | { ok: true; customerId: string; plan: PlanId; creditsGranted: number }
  | { ok: false; error: "not_found" | "not_bank" | "already_paid" };

export function makeConfirmBankPayment(deps: {
  payments: PaymentRepo;
  grantPlanCredits: (customerId: string, plan: PlanId) => Promise<number>;
  now: () => string;
}) {
  return async function confirmBankPayment(paymentId: string): Promise<ConfirmBankResult> {
    const payment = await deps.payments.getById(paymentId);
    if (!payment) return { ok: false, error: "not_found" };
    if (payment.method !== "bank") return { ok: false, error: "not_bank" };
    if (payment.status !== "pending") return { ok: false, error: "already_paid" };

    const creditsGranted = await deps.grantPlanCredits(payment.customerId, payment.plan);
    await deps.payments.markPaid(payment.id, deps.now());
    return { ok: true, customerId: payment.customerId, plan: payment.plan, creditsGranted };
  };
}
