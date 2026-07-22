/**
 * CONTRACT — the credit/reveal model (PRD §5).
 * A reveal costs us $0 — the credit is value capture.
 * The tier badge must be visible BEFORE spending.
 */
import type { ContactTier } from "./lead";

/** Bronze is FREE — free browsing proves the DB is real. */
export const TIER_CREDIT_COST: Record<ContactTier, number> = {
  gold: 3,
  silver: 1,
  bronze: 0,
};

export interface Reveal {
  id: string;
  customerId: string;
  leadId: string;
  tier: ContactTier;
  creditsSpent: number;
  revealedAt: string;
}

export type LeadStatusValue = "new" | "contacted" | "won" | "dead";

export interface LeadStatus {
  customerId: string;
  leadId: string;
  status: LeadStatusValue;
  note: string | null;
  updatedAt: string;
}
