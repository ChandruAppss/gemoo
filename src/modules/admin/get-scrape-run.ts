/**
 * MODULE — one scrape run + the leads it actually found (the drill-down).
 * Concern: answer "what did this run scrape?" with the real rows, not a count.
 * A leadId that no longer resolves is skipped rather than faked — the run
 * record is history, and history can reference something later deleted.
 * Contract: makeGetScrapeRun(deps) → getScrapeRun(id) → ScrapeRunDetail | null.
 * Deps: ScrapeRunRepo, LeadRepo (injected). Side effects: none.
 */
import type { Lead } from "@/contracts/lead";
import type { LeadRepo } from "@/contracts/ports";
import type { ScrapeRun, ScrapeRunRepo } from "@/contracts/scrape-run";

export interface ScrapeRunDetail {
  run: ScrapeRun;
  leads: Lead[];
}

export function makeGetScrapeRun(deps: { scrapeRuns: ScrapeRunRepo; leads: LeadRepo }) {
  return async function getScrapeRun(id: string): Promise<ScrapeRunDetail | null> {
    const run = await deps.scrapeRuns.getById(id);
    if (!run) return null;
    const found = await Promise.all(run.leadIds.map((leadId) => deps.leads.getById(leadId)));
    return { run, leads: found.filter((l): l is Lead => l !== null) };
  };
}
