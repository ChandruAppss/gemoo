import { describe, expect, it } from "vitest";
import { makeMemoryDb } from "@/adapters/memory-db";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "@/adapters/memory-seed";
import { makeFixtureScraper } from "@/adapters/scraper-fixture";
import { makeRunDailyJob } from "@/modules/pipeline/run-daily-job";
import { extractStones, buildMentions } from "@/modules/pipeline/extract-stones";
import { resolveCountry } from "@/modules/pipeline/resolve-country";
import { computeTier } from "@/modules/pipeline/compute-tier";
import { classifyBusinessType } from "@/modules/pipeline/classify-business-type";
import { filterNewHandles } from "@/modules/pipeline/dedupe";
import { canSpend } from "@/modules/pipeline/budget-guard";
import { makeListScrapeRuns } from "@/modules/admin/list-scrape-runs";
import { makeGetScrapeRun } from "@/modules/admin/get-scrape-run";

const now = () => "2026-07-16T01:00:00.000Z";

function setup() {
  const db = makeMemoryDb({
    leads: seedLeads,
    customers: seedCustomers,
    admins: seedAdmins,
    hashtags: seedHashtags,
    settings: seedSettings,
  });
  return {
    db,
    job: makeRunDailyJob({
      leads: db.leads,
      scrapeRuns: db.scrapeRuns,
      hashtags: db.hashtags,
      costs: db.costs,
      mentions: db.mentions,
      settings: db.settings,
      scraper: makeFixtureScraper(),
      now,
      stages: { extractStones, buildMentions, resolveCountry, computeTier, classifyBusinessType, filterNewHandles, canSpend },
    }),
    listRuns: makeListScrapeRuns({ scrapeRuns: db.scrapeRuns }),
    getRun: makeGetScrapeRun({ scrapeRuns: db.scrapeRuns, leads: db.leads }),
  };
}

describe("scrape runs — the engine stops throwing its work away", () => {
  it("a run is recorded with the same numbers it returns", async () => {
    const { job, listRuns } = setup();
    const summary = await job("manual");
    const [run] = await listRuns();
    expect(run).toBeDefined();
    expect(run.trigger).toBe("manual");
    expect(run.postsScanned).toBe(summary.postsScanned);
    expect(run.newLeads).toBe(summary.newLeads);
    expect(run.mentionsCaptured).toBe(summary.mentionsCaptured);
    expect(run.costUsd).toBe(summary.costUsd);
  });

  it("the run drills down to the ACTUAL leads it added", async () => {
    const { job, listRuns, getRun } = setup();
    const summary = await job();
    const [run] = await listRuns();
    const detail = await getRun(run.id);
    expect(detail).not.toBeNull();
    expect(detail?.leads).toHaveLength(summary.newLeads);
    // every drilled-down lead is real and was scraped by this run
    for (const lead of detail?.leads ?? []) {
      expect(run.leadIds).toContain(lead.id);
    }
  });

  it("defaults to the cron trigger when nobody asked by hand", async () => {
    const { job, listRuns } = setup();
    await job();
    const [run] = await listRuns();
    expect(run.trigger).toBe("cron");
  });

  it("a second run finds nothing new and records that honestly", async () => {
    const { job, listRuns } = setup();
    await job();
    const second = await job();
    expect(second.newLeads).toBe(0); // same fixture handles — all known now
    const runs = await listRuns();
    expect(runs).toHaveLength(2);
    expect(runs[0].newLeads).toBe(0); // newest first
    expect(runs[0].leadIds).toEqual([]);
  });

  it("history is newest-first and an unknown run id is null, not a crash", async () => {
    const { job, listRuns, getRun } = setup();
    await job("cron");
    await job("manual");
    const runs = await listRuns();
    expect(runs[0].trigger).toBe("manual");
    expect(await getRun("run_does_not_exist")).toBeNull();
  });
});
