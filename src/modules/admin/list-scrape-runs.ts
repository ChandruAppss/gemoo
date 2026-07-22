/**
 * MODULE — recent scrape runs (newest first).
 * Concern: the admin's run history — what the engine did, run by run.
 * Contract: makeListScrapeRuns(deps) → listScrapeRuns(limit?) → ScrapeRun[].
 * Deps: ScrapeRunRepo (injected). Side effects: none.
 */
import type { ScrapeRun, ScrapeRunRepo } from "@/contracts/scrape-run";

const DEFAULT_LIMIT = 30;

export function makeListScrapeRuns(deps: { scrapeRuns: ScrapeRunRepo }) {
  return async function listScrapeRuns(limit = DEFAULT_LIMIT): Promise<ScrapeRun[]> {
    return deps.scrapeRuns.list(limit);
  };
}
