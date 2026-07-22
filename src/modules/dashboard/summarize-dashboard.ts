/**
 * MODULE — summarize the dashboard (the Outreach Cockpit numbers).
 * Concern: turn a customer + their reveals + statuses into the DashboardSummary
 * (credits, revealed-by-tier, pipeline, 14-day usage sparkline).
 * Contract: summarizeDashboard(input) → DashboardSummary. Pure. Deps: none.
 */
import { PLANS, type Customer } from "@/contracts/customer";
import type { LeadStatus, Reveal } from "@/contracts/reveal";
import type { DashboardSummary, UsagePoint } from "@/contracts/dashboard";

const LOW_CREDIT_THRESHOLD = 5;
const USAGE_DAYS = 14;

export function summarizeDashboard(input: {
  customer: Customer;
  reveals: Reveal[];
  statuses: LeadStatus[];
  today: string; // YYYY-MM-DD — injected so the sparkline window is deterministic
}): DashboardSummary {
  const { customer, reveals, statuses, today } = input;
  const plan = PLANS[customer.plan];

  let gold = 0;
  let silver = 0;
  const spentByDay = new Map<string, number>();
  for (const r of reveals) {
    if (r.tier === "gold") gold += 1;
    else if (r.tier === "silver") silver += 1;
    const day = r.revealedAt.slice(0, 10);
    spentByDay.set(day, (spentByDay.get(day) ?? 0) + r.creditsSpent);
  }
  const revealedTotal = reveals.length;

  const pipeline = { contacted: 0, won: 0, dead: 0 };
  for (const s of statuses) {
    if (s.status === "contacted") pipeline.contacted += 1;
    else if (s.status === "won") pipeline.won += 1;
    else if (s.status === "dead") pipeline.dead += 1;
  }

  const usage: UsagePoint[] = [];
  const base = new Date(`${today}T00:00:00.000Z`).getTime();
  for (let i = USAGE_DAYS - 1; i >= 0; i -= 1) {
    const date = new Date(base - i * 86400_000).toISOString().slice(0, 10);
    usage.push({ date, credits: spentByDay.get(date) ?? 0 });
  }

  return {
    credits: customer.credits,
    lowCredits: customer.credits < LOW_CREDIT_THRESHOLD,
    plan: customer.plan,
    planLabel: plan.label,
    planCredits: plan.credits,
    revealedTotal,
    revealedByTier: { gold, silver },
    pipeline,
    usage,
  };
}
