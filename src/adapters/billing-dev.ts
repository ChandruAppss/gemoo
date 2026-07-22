/**
 * ADAPTER — billing (dev stub).
 * Concern: implement BillingPort without Stripe keys. Checkout returns a fake
 * URL; the webhook parser accepts a plain JSON body. The production Stripe
 * adapter verifies signatures and maps real events behind the SAME port.
 */
import type { PlanId } from "@/contracts/customer";
import type { BillingEvent, BillingPort } from "@/contracts/ports";

const PLAN_IDS: PlanId[] = ["free", "starter", "pro", "business"];

export function makeDevBilling(): BillingPort {
  return {
    async createCheckoutUrl(customerId, plan) {
      return `https://checkout.example.dev/gemleads?customer=${encodeURIComponent(customerId)}&plan=${plan}`;
    },
    async parseWebhookEvent(rawBody, _signature): Promise<BillingEvent> {
      try {
        const body = JSON.parse(rawBody) as {
          type?: string;
          customerId?: string;
          plan?: string;
          topupCredits?: number;
        };
        const plan = PLAN_IDS.includes(body.plan as PlanId) ? (body.plan as PlanId) : null;
        if (body.type === "plan_purchased" && body.customerId && plan) {
          return { type: "plan_purchased", customerId: body.customerId, plan, topupCredits: null };
        }
        if (body.type === "topup_purchased" && body.customerId && body.topupCredits) {
          return {
            type: "topup_purchased",
            customerId: body.customerId,
            plan: null,
            topupCredits: body.topupCredits,
          };
        }
      } catch {
        // fall through to unknown
      }
      return { type: "unknown", customerId: null, plan: null, topupCredits: null };
    },
  };
}
