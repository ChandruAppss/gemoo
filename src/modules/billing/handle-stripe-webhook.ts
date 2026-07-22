/**
 * MODULE — billing webhook (PRD F11).
 * Concern: on a verified payment event, grant plan credits (or top-up credits).
 * Contract: makeHandleBillingWebhook(deps) → handle(rawBody, signature) → {handled, granted}.
 * Deps: BillingPort, CustomerRepo, grantPlanCredits (injected).
 *
 * The plan-credit grant is delegated to grantPlanCredits so Stripe/PayPal/bank
 * all give identical value — this file no longer knows the PLANS table.
 */
import type { BillingPort, CustomerRepo } from "@/contracts/ports";
import type { PlanId } from "@/contracts/customer";

export function makeHandleBillingWebhook(deps: {
  billing: BillingPort;
  customers: CustomerRepo;
  grantPlanCredits: (customerId: string, plan: PlanId) => Promise<number>;
}) {
  return async function handleBillingWebhook(
    rawBody: string,
    signature: string | null,
  ): Promise<{ handled: boolean; creditsGranted: number }> {
    const event = await deps.billing.parseWebhookEvent(rawBody, signature);
    if (!event.customerId) return { handled: false, creditsGranted: 0 };

    if (event.type === "plan_purchased" && event.plan && event.plan !== "free") {
      const creditsGranted = await deps.grantPlanCredits(event.customerId, event.plan);
      return { handled: creditsGranted > 0, creditsGranted };
    }
    if (event.type === "topup_purchased" && event.topupCredits && event.topupCredits > 0) {
      const topup = Math.floor(event.topupCredits);
      await deps.customers.adjustCredits(event.customerId, topup);
      return { handled: true, creditsGranted: topup };
    }
    return { handled: false, creditsGranted: 0 };
  };
}
