/**
 * CONTRACT — Customer + plans (PRD §5).
 */

export type PlanId = "free" | "starter" | "pro" | "business";

export interface PlanDef {
  label: string;
  priceUsd: number;
  credits: number;
}

export const PLANS: Record<PlanId, PlanDef> = {
  free: { label: "Free", priceUsd: 0, credits: 3 },
  starter: { label: "Starter", priceUsd: 49, credits: 60 },
  pro: { label: "Pro", priceUsd: 149, credits: 250 },
  business: { label: "Business", priceUsd: 399, credits: 900 },
};

export const TOPUP_USD_PER_CREDIT = 1;

export interface Customer {
  id: string;
  email: string;
  plan: PlanId;
  credits: number;
  createdAt: string;
}
