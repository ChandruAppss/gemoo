/**
 * CONTRACT — scrape planner: "if I want N leads, what does it cost?"
 * The only coupling between the estimator module and the admin UI/route.
 */

/**
 * REAL Apify pay-per-event prices (BRONZE tier), from the three actors the
 * production scraper uses. Update these if you switch actors or tier.
 *   apify/instagram-hashtag-scraper  — $0.0023 / post
 *   apify/instagram-profile-scraper  — $0.0023 / profile + $0.006 about-section
 *     (our adapter passes includeAboutSection:true, so a profile costs $0.0083)
 *   maximedupre/website-emails-scraper — $0.0036 / email
 */
export const APIFY_PRICE_USD = {
  post: 0.0023,
  profile: 0.0023 + 0.006,
  email: 0.0036,
} as const;

/** Stated assumptions the estimate rests on — shown to the admin, never hidden. */
export const PLAN_ASSUMPTIONS = {
  /** ~40% of business profiles have no public email, so we website-scrape them. */
  emailScrapeFraction: 0.4,
  /** Fallback new-handle yield when no hashtag has recorded one yet. */
  defaultYieldPer100Posts: 30,
} as const;

export interface ScrapePlanInput {
  postsToScrape: number; // the EXACT number of posts to scan — this is what you control
  dbTotalLeads: number;
  avgYieldPer100Posts: number; // from the active hashtags' recorded yields
  emailScraperEnabled: boolean;
}

export interface ScrapePlan {
  postsToScrape: number; // exact — echoed back
  dbTotalLeads: number;

  // what those posts are expected to yield
  expectedNewLeads: number;
  profilesToEnrich: number;
  emailsToScrape: number;

  // Apify cost in USD, broken down by stage
  cost: {
    discover: number;
    enrich: number;
    email: number;
    total: number;
  };

  // everything the numbers rest on — so "exact" is honest
  assumptions: {
    yieldPer100Posts: number;
    pricePerPost: number;
    pricePerProfile: number;
    pricePerEmail: number;
    emailScrapeFraction: number;
  };
}
