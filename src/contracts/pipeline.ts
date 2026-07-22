/**
 * CONTRACT — pipeline stage shapes (PRD §4, §6b, §9, §10).
 */
import type { CountryConfidence, CountrySource } from "./lead";

export interface RawHashtagPost {
  postId: string;
  hashtag: string;
  ownerHandle: string;
  ownerIsBusiness: boolean | null;
  caption: string;
  takenAt: string;
}

export interface RawProfile {
  igHandle: string;
  fullName: string | null;
  businessName: string | null;
  bio: string;
  followers: number;
  postsCount: number | null;
  isBusiness: boolean;
  businessCategory: string | null;
  website: string | null;
  addressCity: string | null;
  addressCountry: string | null;
  publicPhone: string | null;
  publicEmail: string | null;
  whatsapp: string | null;
}

/**
 * F13 — stone-mention capture, silent from day 1.
 * Aggregate counts only. No usernames, no personal data.
 */
/**
 * AGGREGATE ONLY — deliberately un-attributable. 3_Blueprint.md §141:
 * "Aggregate counts only. No usernames, no personal data."
 * Do NOT add igHandle/username/ownerHandle or any other identifying field here:
 * this powers the Stone Demand Index (market counts), not per-buyer profiling.
 * Attributing it changes the product's legal posture and needs a human decision
 * + a Blueprint change first. (Proposed and rejected 2026-07-17.)
 */
export interface StoneMention {
  stone: string;
  source: "caption" | "comment";
  postId: string | null;
  hashtag: string | null;
  capturedAt: string;
  countryHint: string | null;
}

export interface CostEntry {
  date: string; // YYYY-MM-DD
  stage: "discover" | "enrich" | "email";
  units: number;
  costUsd: number;
}

export interface AdminSettings {
  leadsPerDay: number;
  dailyBudgetCapUsd: number;
  emailScraperEnabled: boolean;
}

export interface HashtagRecord {
  tag: string;
  isActive: boolean;
  lastScrapedAt: string | null;
  yieldPer100Posts: number | null;
}

export interface CountrySignals {
  addressCity?: string | null;
  addressCountry?: string | null;
  bio?: string | null;
  website?: string | null;
  phone?: string | null;
}

export interface CountryResolution {
  country: string | null;
  confidence: CountryConfidence;
  source: CountrySource;
}

export interface DailyJobSummary {
  date: string;
  postsScanned: number;
  candidates: number;
  newLeads: number;
  mentionsCaptured: number;
  costUsd: number;
  contactableRate: number; // 0..1 among today's new leads
  stoppedByBudget: boolean;
}

export const STAGE_COST_USD = {
  discover: 0.0014, // per post
  enrich: 0.0023, // per profile
  email: 0.005, // per site
} as const;
