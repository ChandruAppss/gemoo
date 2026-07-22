/**
 * MODULE — the daily scrape job (PRD F1, F2, F13 — the engine).
 * Concern: orchestrate discover → enrich → email → resolve → tier → dedupe for one day,
 * under the budget cap, logging every cost, capturing stone mentions silently,
 * and RECORDING the run so the admin can see what it scraped afterwards.
 * Contract: makeRunDailyJob(deps) → runDailyJob() → DailyJobSummary.
 * Deps (ALL injected by src/connect.ts — this file imports contracts only):
 *   repos: leads, hashtags, costs, mentions, settings
 *   ports: scraper, now
 *   stages: extractStones, buildMentions, resolveCountry, computeTier,
 *           classifyBusinessType, filterNewHandles, canSpend
 * Side effects: via injected repos/ports only.
 */
import type { Lead } from "@/contracts/lead";
import type {
  CountryResolution,
  CountrySignals,
  DailyJobSummary,
  RawProfile,
  StoneMention,
} from "@/contracts/pipeline";
import { STAGE_COST_USD } from "@/contracts/pipeline";
import type {
  CostRepo,
  HashtagRepo,
  LeadRepo,
  MentionRepo,
  Now,
  ScraperPort,
  SettingsRepo,
} from "@/contracts/ports";
import type { ScrapeRunRepo, ScrapeTrigger } from "@/contracts/scrape-run";

const DEFAULT_POSTS = 120; // nightly cron default (was 40/tag × ~3 tags)

export interface DailyJobDeps {
  leads: LeadRepo;
  scrapeRuns: ScrapeRunRepo;
  hashtags: HashtagRepo;
  costs: CostRepo;
  mentions: MentionRepo;
  settings: SettingsRepo;
  scraper: ScraperPort;
  now: Now;
  stages: {
    extractStones(text: string | null | undefined): string[];
    buildMentions(
      text: string | null | undefined,
      ctx: {
        source: "caption" | "comment";
        postId: string | null;
        hashtag: string | null;
        capturedAt: string;
        countryHint: string | null;
      },
    ): StoneMention[];
    resolveCountry(signals: CountrySignals): CountryResolution;
    computeTier(contact: {
      whatsapp: string | null;
      phone: string | null;
      email: string | null;
      website: string | null;
    }): "gold" | "silver" | "bronze";
    classifyBusinessType(category: string | null, bio: string | null): Lead["businessType"];
    filterNewHandles(candidates: string[], known: string[]): string[];
    canSpend(input: { spentTodayUsd: number; capUsd: number; nextCostUsd: number }): {
      allowed: boolean;
      remainingUsd: number;
    };
  };
}

export function makeRunDailyJob(deps: DailyJobDeps) {
  return async function runDailyJob(trigger: ScrapeTrigger = "cron", postsToScan = DEFAULT_POSTS): Promise<DailyJobSummary> {
    const startedAt = deps.now();
    const date = startedAt.slice(0, 10);
    const settings = await deps.settings.get();
    const { extractStones, buildMentions, resolveCountry, computeTier, classifyBusinessType, filterNewHandles, canSpend } = deps.stages;

    let spentToday = await deps.costs.totalForDate(date);
    let postsScanned = 0;
    let mentionsCaptured = 0;
    let stoppedByBudget = false;
    const candidateHandles: string[] = [];
    const candidateSource = new Map<string, string>();

    // STAGE 1 — DISCOVER: hashtag posts → business-account candidates.
    // Scrape EXACTLY `postsToScan` posts TOTAL, spread across the active tags —
    // so "scrape 10 posts" scans 10, not 40 per tag.
    const tags = (await deps.hashtags.list()).filter((t) => t.isActive);
    const budget = Math.max(0, Math.floor(postsToScan));
    const perTag = tags.length > 0 ? Math.max(1, Math.ceil(budget / tags.length)) : 0;
    let remaining = budget;
    for (const tag of tags) {
      if (remaining <= 0) break;
      const want = Math.min(perTag, remaining);
      const batchCost = want * STAGE_COST_USD.discover;
      const gate = canSpend({ spentTodayUsd: spentToday, capUsd: settings.dailyBudgetCapUsd, nextCostUsd: batchCost });
      if (!gate.allowed) {
        stoppedByBudget = true;
        break;
      }
      const posts = await deps.scraper.fetchHashtagPosts(tag.tag, want);
      remaining -= posts.length;
      postsScanned += posts.length;
      const cost = posts.length * STAGE_COST_USD.discover;
      spentToday += cost;
      await deps.costs.log({ date, stage: "discover", units: posts.length, costUsd: cost });

      for (const post of posts) {
        if (post.ownerIsBusiness === false) continue; // business accounts only (PRD §8)
        candidateHandles.push(post.ownerHandle);
        if (!candidateSource.has(post.ownerHandle)) candidateSource.set(post.ownerHandle, post.hashtag);
        // F13 — Supply Index capture from captions, silent from day 1
        // F13 — Supply Index capture from captions, silent from day 1.
        // ownerHandle IS in scope here and is deliberately NOT passed: mentions
        // are aggregate-only (3_Blueprint.md §141). Don't "fix" this.
        const captured = buildMentions(post.caption, {
          source: "caption",
          postId: post.postId,
          hashtag: post.hashtag,
          capturedAt: startedAt,
          countryHint: null,
        });
        if (captured.length > 0) mentionsCaptured += await deps.mentions.insertMany(captured);
      }
    }

    // STAGE 6 first for free — DEDUPE: never re-pay for a handle we hold
    const known = await deps.leads.listHandles();
    const fresh = filterNewHandles(candidateHandles, known).slice(0, settings.leadsPerDay);

    // STAGE 2 — ENRICH: profile scrape
    let profiles: RawProfile[] = [];
    if (fresh.length > 0) {
      const enrichCost = fresh.length * STAGE_COST_USD.enrich;
      const gate = canSpend({ spentTodayUsd: spentToday, capUsd: settings.dailyBudgetCapUsd, nextCostUsd: enrichCost });
      if (gate.allowed) {
        profiles = await deps.scraper.fetchProfiles(fresh);
        spentToday += enrichCost;
        await deps.costs.log({ date, stage: "enrich", units: profiles.length, costUsd: enrichCost });
      } else {
        stoppedByBudget = true;
      }
    }
    const businessProfiles = profiles.filter((p) => p.isBusiness);

    // STAGE 3 — EMAIL: website email-scraper (17% → 57% contactable; NOT optional)
    let emailBySite: Record<string, string | null> = {};
    const sitesToScrape = settings.emailScraperEnabled
      ? businessProfiles.filter((p) => !p.publicEmail && p.website).map((p) => p.website as string)
      : [];
    if (sitesToScrape.length > 0) {
      const emailCost = sitesToScrape.length * STAGE_COST_USD.email;
      const gate = canSpend({ spentTodayUsd: spentToday, capUsd: settings.dailyBudgetCapUsd, nextCostUsd: emailCost });
      if (gate.allowed) {
        emailBySite = await deps.scraper.scrapeWebsiteEmails(sitesToScrape);
        spentToday += emailCost;
        await deps.costs.log({ date, stage: "email", units: sitesToScrape.length, costUsd: emailCost });
      } else {
        stoppedByBudget = true;
      }
    }

    // STAGES 4+5 — RESOLVE country + TIER, then store
    const newLeads: Lead[] = businessProfiles.map((p) => {
      const email = p.publicEmail ?? (p.website ? emailBySite[p.website] ?? null : null);
      const resolution = resolveCountry({
        addressCity: p.addressCity,
        addressCountry: p.addressCountry,
        bio: p.bio,
        website: p.website,
        phone: p.whatsapp ?? p.publicPhone,
      });
      const contact = { whatsapp: p.whatsapp, phone: p.publicPhone, email, website: p.website };
      return {
        id: `lead_${p.igHandle}`,
        igHandle: p.igHandle,
        businessName: p.businessName,
        fullName: p.fullName,
        bio: p.bio,
        followers: p.followers,
        postsCount: p.postsCount,
        isBusiness: p.isBusiness,
        businessCategory: p.businessCategory,
        businessType: classifyBusinessType(p.businessCategory, p.bio),
        stones: extractStones(p.bio),
        whatsapp: p.whatsapp,
        phone: p.publicPhone,
        email,
        website: p.website,
        address: [p.addressCity, p.addressCountry].filter(Boolean).join(", ") || null,
        contactTier: computeTier(contact),
        country: resolution.country,
        countryConfidence: resolution.confidence,
        countrySource: resolution.source,
        sourceHashtag: candidateSource.get(p.igHandle) ?? null,
        scrapedAt: startedAt,
        enrichedAt: startedAt,
        emailScrapedAt: email && !p.publicEmail ? startedAt : null,
      };
    });
    const insertedIds = await deps.leads.insertMany(newLeads);
    const inserted = insertedIds.length;

    // hashtag yield bookkeeping
    for (const tag of tags) {
      const fromTag = newLeads.filter((l) => l.sourceHashtag === tag.tag).length;
      if (postsScanned > 0) {
        await deps.hashtags.recordScrape(tag.tag, startedAt, Math.round((fromTag / Math.max(1, perTag)) * 100));
      }
    }

    const contactable = newLeads.filter((l) => l.contactTier !== "bronze").length;
    const summary: DailyJobSummary = {
      date,
      postsScanned,
      candidates: candidateHandles.length,
      newLeads: inserted,
      mentionsCaptured,
      costUsd: Math.round(spentToday * 10000) / 10000,
      contactableRate: newLeads.length > 0 ? contactable / newLeads.length : 0,
      stoppedByBudget,
    };

    // The run is history now, not a toast that scrolls away.
    await deps.scrapeRuns.create({
      ...summary,
      trigger,
      startedAt,
      finishedAt: deps.now(),
      leadIds: insertedIds,
    });

    return summary;
  };
}
