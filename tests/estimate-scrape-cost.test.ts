import { describe, expect, it } from "vitest";
import { estimateScrapeCost } from "@/modules/admin/estimate-scrape-cost";
import { APIFY_PRICE_USD } from "@/contracts/scrape-plan";

describe("scrape cost estimator — posts in, exact discover cost out", () => {
  it("10 posts @ 30/100 yield: discover is EXACT, downstream estimated", () => {
    const plan = estimateScrapeCost({
      postsToScrape: 10,
      dbTotalLeads: 100,
      avgYieldPer100Posts: 30,
      emailScraperEnabled: true,
    });
    expect(plan.postsToScrape).toBe(10);
    expect(plan.dbTotalLeads).toBe(100);
    // discover: 10 posts is exact to the cent
    expect(plan.cost.discover).toBeCloseTo(10 * APIFY_PRICE_USD.post, 4);
    // downstream: ~3 leads (10 × 0.30), 3 profiles, ~1 email
    expect(plan.expectedNewLeads).toBe(3);
    expect(plan.profilesToEnrich).toBe(3);
    expect(plan.emailsToScrape).toBe(1); // round(3 × 0.4)
    expect(plan.cost.total).toBeCloseTo(
      plan.cost.discover + plan.cost.enrich + plan.cost.email,
      4,
    );
  });

  it("email stage is skipped (and free) when disabled", () => {
    const plan = estimateScrapeCost({ postsToScrape: 100, dbTotalLeads: 0, avgYieldPer100Posts: 30, emailScraperEnabled: false });
    expect(plan.emailsToScrape).toBe(0);
    expect(plan.cost.email).toBe(0);
  });

  it("more posts → proportionally more discover cost", () => {
    const a = estimateScrapeCost({ postsToScrape: 10, dbTotalLeads: 0, avgYieldPer100Posts: 30, emailScraperEnabled: true });
    const b = estimateScrapeCost({ postsToScrape: 20, dbTotalLeads: 0, avgYieldPer100Posts: 30, emailScraperEnabled: true });
    expect(b.cost.discover).toBeCloseTo(a.cost.discover * 2, 4);
  });

  it("higher yield → more expected leads from the same posts", () => {
    const low = estimateScrapeCost({ postsToScrape: 100, dbTotalLeads: 0, avgYieldPer100Posts: 20, emailScraperEnabled: true });
    const high = estimateScrapeCost({ postsToScrape: 100, dbTotalLeads: 0, avgYieldPer100Posts: 50, emailScraperEnabled: true });
    expect(high.expectedNewLeads).toBeGreaterThan(low.expectedNewLeads);
    // but discover cost is identical — it's the same 100 posts
    expect(high.cost.discover).toBeCloseTo(low.cost.discover, 4);
  });

  it("falls back to a default yield when no hashtag has recorded one", () => {
    const plan = estimateScrapeCost({ postsToScrape: 100, dbTotalLeads: 0, avgYieldPer100Posts: 0, emailScraperEnabled: true });
    expect(plan.assumptions.yieldPer100Posts).toBe(30);
  });

  it("0 posts → 0 work, 0 cost; still reports the DB total", () => {
    const plan = estimateScrapeCost({ postsToScrape: 0, dbTotalLeads: 42, avgYieldPer100Posts: 30, emailScraperEnabled: true });
    expect(plan.cost.total).toBe(0);
    expect(plan.dbTotalLeads).toBe(42);
  });
});
