/**
 * MODULE — estimate the Apify cost of scraping a target number of new leads.
 * Concern: turn "I want N leads" into the work (posts/profiles/emails) and the
 * exact Apify $ that work costs, using the real prices + the active hashtags'
 * recorded yield. Pure — every assumption is returned, nothing hidden.
 * Contract: estimateScrapeCost(input) → ScrapePlan. Deps: none.
 */
import {
  APIFY_PRICE_USD,
  PLAN_ASSUMPTIONS,
  type ScrapePlan,
  type ScrapePlanInput,
} from "@/contracts/scrape-plan";

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function estimateScrapeCost(input: ScrapePlanInput): ScrapePlan {
  const postsToScrape = Math.max(0, Math.floor(input.postsToScrape));
  const yieldPer100 =
    input.avgYieldPer100Posts > 0 ? input.avgYieldPer100Posts : PLAN_ASSUMPTIONS.defaultYieldPer100Posts;
  const yieldRate = yieldPer100 / 100; // new business handles per post

  // posts is EXACT; the rest is what those posts are expected to yield
  const expectedNewLeads = Math.round(postsToScrape * yieldRate);
  const profilesToEnrich = expectedNewLeads; // one profile scrape per fresh candidate
  const emailsToScrape = input.emailScraperEnabled
    ? Math.round(profilesToEnrich * PLAN_ASSUMPTIONS.emailScrapeFraction)
    : 0;

  const discover = postsToScrape * APIFY_PRICE_USD.post; // exact to the cent
  const enrich = profilesToEnrich * APIFY_PRICE_USD.profile;
  const email = emailsToScrape * APIFY_PRICE_USD.email;

  return {
    postsToScrape,
    dbTotalLeads: input.dbTotalLeads,
    expectedNewLeads,
    profilesToEnrich,
    emailsToScrape,
    cost: {
      discover: round4(discover),
      enrich: round4(enrich),
      email: round4(email),
      total: round4(discover + enrich + email),
    },
    assumptions: {
      yieldPer100Posts: yieldPer100,
      pricePerPost: APIFY_PRICE_USD.post,
      pricePerProfile: APIFY_PRICE_USD.profile,
      pricePerEmail: APIFY_PRICE_USD.email,
      emailScrapeFraction: PLAN_ASSUMPTIONS.emailScrapeFraction,
    },
  };
}
