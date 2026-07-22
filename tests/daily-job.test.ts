import { describe, expect, it } from "vitest";
import { makeMemoryDb } from "@/adapters/memory-db";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "@/adapters/memory-seed";
import { makeFixtureScraper } from "@/adapters/scraper-fixture";
import { makeRunDailyJob } from "@/modules/pipeline/run-daily-job";
import { buildMentions, extractStones } from "@/modules/pipeline/extract-stones";
import { resolveCountry } from "@/modules/pipeline/resolve-country";
import { computeTier } from "@/modules/pipeline/compute-tier";
import { classifyBusinessType } from "@/modules/pipeline/classify-business-type";
import { filterNewHandles } from "@/modules/pipeline/dedupe";
import { canSpend } from "@/modules/pipeline/budget-guard";

const now = () => "2026-07-15T01:00:00.000Z";

function setup(settingsPatch = {}) {
  const db = makeMemoryDb({
    leads: seedLeads,
    customers: seedCustomers,
    admins: seedAdmins,
    hashtags: seedHashtags,
    settings: { ...seedSettings, ...settingsPatch },
  });
  const job = makeRunDailyJob({
    leads: db.leads,
    scrapeRuns: db.scrapeRuns,
    hashtags: db.hashtags,
    costs: db.costs,
    mentions: db.mentions,
    settings: db.settings,
    scraper: makeFixtureScraper(),
    now,
    stages: { extractStones, buildMentions, resolveCountry, computeTier, classifyBusinessType, filterNewHandles, canSpend },
  });
  return { db, job };
}

describe("money path — the daily engine (PRD F1, F2, F13)", () => {
  it("discovers, dedupes (mollyjewelryus already held), enriches, email-scrapes, tiers, stores", async () => {
    const { db, job } = setup();
    const summary = await job();

    // fixture has 3 posts; one owner (mollyjewelryus) is already in the DB → 2 new leads
    expect(summary.newLeads).toBe(2);
    expect(summary.postsScanned).toBe(3);
    expect(summary.stoppedByBudget).toBe(false);
    expect(summary.mentionsCaptured).toBeGreaterThan(0); // F13 captured silently

    // aurora: whatsapp → gold, Bangkok address → TH high (not IN from +66 phone path)
    const aurora = await db.leads.getById("lead_aurora.bespoke.gems");
    expect(aurora?.contactTier).toBe("gold");
    expect(aurora?.country).toBe("TH");
    expect(aurora?.countryConfidence).toBe("high");

    // citrine: no phone, no public email — website email-scraper rescued it → silver
    const citrine = await db.leads.getById("lead_citrine.and.co");
    expect(citrine?.contactTier).toBe("silver");
    expect(citrine?.email).toBe("info@citrineandco.com");
    expect(citrine?.emailScrapedAt).toBe(now());
  });

  it("a zero budget cap stops all paid stages", async () => {
    const { job } = setup({ dailyBudgetCapUsd: 0 });
    const summary = await job();
    expect(summary.stoppedByBudget).toBe(true);
    expect(summary.postsScanned).toBe(0);
    expect(summary.newLeads).toBe(0);
    expect(summary.costUsd).toBe(0);
  });

  it("running twice never re-inserts the same handles (dedupe on ig_handle)", async () => {
    const { job } = setup();
    await job();
    const second = await job();
    expect(second.newLeads).toBe(0);
  });
});
