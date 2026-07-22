/**
 * CONTRACT — dashboard summary shapes (the "Outreach Cockpit").
 * The only coupling between the dashboard modules and the page.
 */
import type { PlanId } from "./customer";

/** Paid reveals only — bronze is free and never recorded. */
export interface TierBreakdown {
  gold: number;
  silver: number;
}

export interface PipelineStats {
  contacted: number;
  won: number;
  dead: number;
}

/** One day of credit spend, for the usage sparkline. */
export interface UsagePoint {
  date: string; // YYYY-MM-DD
  credits: number;
}

export interface DashboardSummary {
  credits: number;
  lowCredits: boolean;
  plan: PlanId;
  planLabel: string;
  planCredits: number;

  revealedTotal: number; // paid reveals (gold + silver)
  revealedByTier: TierBreakdown;

  pipeline: PipelineStats;


  usage: UsagePoint[]; // last 14 days of credit spend
}
