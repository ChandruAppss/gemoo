/**
 * MODULE — grant plan credits (the ONE money-granting step).
 * Concern: set a customer's plan and add that plan's credits — the single place
 * that hands out value. Stripe webhook, PayPal capture, and bank confirmation
 * all funnel through here, so "how many credits does a purchase give" is defined
 * exactly once and can never drift between payment methods.
 * Contract: makeGrantPlanCredits(deps) → grantPlanCredits(customerId, plan) → credits granted.
 * Deps: CustomerRepo (injected).
 */
import { PLANS, type PlanId } from "@/contracts/customer";
import type { CustomerRepo } from "@/contracts/ports";

export function makeGrantPlanCredits(deps: { customers: CustomerRepo }) {
  return async function grantPlanCredits(customerId: string, plan: PlanId): Promise<number> {
    // free is never "granted"; unknown plan grants nothing (fail closed on the money path)
    if (!(plan in PLANS) || plan === "free") return 0;
    const credits = PLANS[plan].credits;
    await deps.customers.setPlan(customerId, plan);
    await deps.customers.adjustCredits(customerId, credits);
    return credits;
  };
}
