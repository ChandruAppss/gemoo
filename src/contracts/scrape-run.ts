/**
 * CONTRACT — a recorded scrape run.
 * runDailyJob already computed every number here; before this contract it
 * returned them once and they were lost. Persisting the run is what makes
 * "show me what it scraped" answerable after the fact.
 */

export type ScrapeTrigger = "cron" | "manual";

export interface ScrapeRun {
  id: string;
  date: string; // YYYY-MM-DD
  trigger: ScrapeTrigger;
  startedAt: string;
  finishedAt: string;
  postsScanned: number;
  candidates: number;
  newLeads: number;
  mentionsCaptured: number;
  costUsd: number;
  contactableRate: number;
  stoppedByBudget: boolean;
  /** The leads THIS run added — the drill-down. Empty when the run found none. */
  leadIds: string[];
}

export interface ScrapeRunRepo {
  create(run: Omit<ScrapeRun, "id">): Promise<ScrapeRun>;
  list(limit: number): Promise<ScrapeRun[]>; // newest first
  getById(id: string): Promise<ScrapeRun | null>;
}
