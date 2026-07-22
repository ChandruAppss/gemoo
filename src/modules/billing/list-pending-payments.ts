/**
 * MODULE — list pending payments (admin view).
 * Concern: show the admin the payments awaiting action — primarily bank transfers
 * that need a manual confirm, plus any PayPal orders left un-captured.
 * Contract: makeListPendingPayments(deps) → listPendingPayments() → PendingPayment[].
 * Deps: PaymentRepo (injected).
 */
import type { PendingPayment } from "@/contracts/payment";
import type { PaymentRepo } from "@/contracts/ports";

export function makeListPendingPayments(deps: { payments: PaymentRepo }) {
  return async function listPendingPayments(): Promise<PendingPayment[]> {
    return deps.payments.listPending();
  };
}
