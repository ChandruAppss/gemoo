/**
 * MODULE — lead board search + filter (PRD F5, F6).
 * Concern: normalize raw query input into safe LeadFilters and run the search.
 * Filter order is fixed by the PRD: Contact tier → Type → Stone → Country.
 * Contract: makeSearchLeads({leads}) → searchLeads(rawQuery) → LeadPage.
 * Deps: LeadRepo (injected). Side effects: none (read-only).
 */
import type { BusinessType, ContactTier } from "@/contracts/lead";
import type { LeadPage, LeadRepo } from "@/contracts/ports";
import type { LeadFilters } from "@/contracts/search";

const TIERS: ContactTier[] = ["gold", "silver", "bronze"];
const TYPES: BusinessType[] = [
  "wholesaler", "custom_jeweler", "manufacturer", "retailer", "designer", "marketplace", "unknown",
];
const MAX_PAGE_SIZE = 50;

export function makeSearchLeads(deps: { leads: LeadRepo }) {
  return async function searchLeads(raw: Record<string, string | undefined>): Promise<LeadPage> {
    const filters: LeadFilters = {
      tier: parseList(raw.tier, TIERS),
      type: parseList(raw.type, TYPES),
      stone: clean(raw.stone)?.toLowerCase(),
      country: clean(raw.country)?.toUpperCase(),
      q: clean(raw.q),
      page: clampInt(raw.page, 1, 10000, 1),
      pageSize: clampInt(raw.pageSize, 1, MAX_PAGE_SIZE, 24),
    };
    return deps.leads.search(filters);
  };
}

function parseList<T extends string>(value: string | undefined, allowed: T[]): T[] | undefined {
  if (!value) return undefined;
  const items = value
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter((v): v is T => (allowed as string[]).includes(v));
  return items.length > 0 ? items : undefined;
}

function clean(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v ? v.slice(0, 80) : undefined;
}

function clampInt(value: string | undefined, min: number, max: number, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
