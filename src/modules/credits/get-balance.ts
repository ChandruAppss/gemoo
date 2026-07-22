/**
 * MODULE — credit balance (PRD F8).
 * Concern: report a customer's plan + remaining credits for the header badge.
 * Contract: makeGetBalance({customers}) → getBalance(customerId) → {plan, credits} | null.
 * Deps: CustomerRepo (injected). Side effects: none.
 */
import type { PlanId } from "@/contracts/customer";
import type { CustomerRepo } from "@/contracts/ports";

export function makeGetBalance(deps: { customers: CustomerRepo }) {
  return async function getBalance(
    customerId: string,
  ): Promise<{ plan: PlanId; credits: number; email: string } | null> {
    const customer = await deps.customers.getById(customerId);
    if (!customer) return null;
    return { plan: customer.plan, credits: customer.credits, email: customer.email };
  };
}
