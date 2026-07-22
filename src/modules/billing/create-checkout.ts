/**
 * MODULE — create checkout (PRD F11).
 * Concern: start a paid-plan checkout for a customer; free plan is never "bought".
 * Contract: makeCreateCheckout(deps) → createCheckout(customerId, plan) → {url} | error.
 * Deps: BillingPort, CustomerRepo (injected).
 */
import { PLANS, type PlanId } from "@/contracts/customer";
import type { BillingPort, CustomerRepo } from "@/contracts/ports";

export type CheckoutResult =
  | { ok: true; url: string }
  | { ok: false; error: "unknown_plan" | "customer_not_found" };

export function makeCreateCheckout(deps: { billing: BillingPort; customers: CustomerRepo }) {
  return async function createCheckout(customerId: string, plan: string): Promise<CheckoutResult> {
    if (!(plan in PLANS) || plan === "free") return { ok: false, error: "unknown_plan" };
    const customer = await deps.customers.getById(customerId);
    if (!customer) return { ok: false, error: "customer_not_found" };
    const url = await deps.billing.createCheckoutUrl(customerId, plan as PlanId);
    return { ok: true, url };
  };
}
