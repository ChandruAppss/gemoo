# GemLeads — SPEC + PLAN (Step 0.5 output)

Source of truth: [`../3_Blueprint.md`](../3_Blueprint.md) (PRD v2.0, measured 14 Jul 2026).

## SPEC

```
WHAT IT DOES:   A searchable database of gem BUYERS (jewellery designers, custom jewellers,
                wholesalers, manufacturers) discovered daily from jewellery-maker hashtags,
                enriched with website-scraped emails, country-resolved, tiered
                Gold/Silver/Bronze, and sold through a credit-reveal model. The platform
                never sends messages — it shows contacts; the dealer sends.

MONEY PATHS:    1. Browse the lead board free (Bronze = IG handle visible, contact blurred,
                   tier badge visible BEFORE spending).
                2. Reveal a contact (Silver = 1 credit, Gold = 3 credits) → balance drops,
                   contact shows, never double-charged.
                3. Refund a dead contact → credits back instantly, lead flagged.
                4. Daily cron: discover → enrich → email-scrape → resolve → tier → dedupe,
                   under the budget cap, stone mentions captured silently (F13).

DATA:           lead (ig_handle UNIQUE dedupe key) · customer · reveal · refund ·
                lead_status · hashtag · cost_log · admin_settings · stone_mention (day 1).

CONSTRAINTS:    Supabase (Postgres + auth) · Next.js on Vercel · Vercel Cron · Stripe.
                No separate backend. Email-scraper stage is NOT optional (17% → 57%).
                Never silently guess a country — show UNKNOWN. Phone prefix ≠ location.

OUT OF SCOPE:   Automated message sending (any channel) · engagement/liker scraping ·
                scraping behind login · consumer/personal accounts · Demand Index UI (v1.5 —
                but stone_mention capture starts day 1).
```

## PLAN (each step = one isolated module)

| # | Step | Module file |
|---|------|-------------|
| 1 | Shared shapes (lead, customer, reveal, pipeline, ports, stones) | `src/contracts/*` |
| 2 | Extract stone names from text (bio parse + F13 mentions) | `src/modules/pipeline/extract-stones.ts` |
| 3 | Resolve country — 5 signals + confidence, never guess | `src/modules/pipeline/resolve-country.ts` |
| 4 | Compute contact tier Gold/Silver/Bronze | `src/modules/pipeline/compute-tier.ts` |
| 5 | Classify business type from category/bio | `src/modules/pipeline/classify-business-type.ts` |
| 6 | Dedupe on ig_handle — never re-pay | `src/modules/pipeline/dedupe.ts` |
| 7 | Budget guard — daily cap check | `src/modules/pipeline/budget-guard.ts` |
| 8 | Daily job orchestrator (discover→enrich→email→resolve→tier) | `src/modules/pipeline/run-daily-job.ts` |
| 9 | Search + filter leads (tier → type → stone → country) | `src/modules/leads/search-leads.ts` |
| 10 | Lead card shaping — bio visible, contact blurred, badge shown | `src/modules/leads/get-lead-card.ts` |
| 11 | Reveal a contact (credit spend, idempotent) | `src/modules/credits/reveal-lead.ts` |
| 12 | Refund a reveal (credit-back guarantee) | `src/modules/credits/refund-reveal.ts` |
| 13 | Get credit balance + plan | `src/modules/credits/get-balance.ts` |
| 14 | Create Stripe checkout | `src/modules/billing/create-checkout.ts` |
| 15 | Handle Stripe webhook → grant credits | `src/modules/billing/handle-stripe-webhook.ts` |
| 16 | Mark lead contacted / won / dead (thin CRM) | `src/modules/crm/set-lead-status.ts` |
| 17 | Admin: hashtag registry | `src/modules/admin/manage-hashtags.ts` |
| 18 | Admin: daily stats (volume, cost, contactable rate) | `src/modules/admin/get-daily-stats.ts` |
| 19 | Admin: budget settings | `src/modules/admin/update-settings.ts` |
| 20 | Side-effect adapters (Supabase, memory fixture, Apify, Stripe, env) | `src/adapters/*` |
| 21 | Wire everything through ONE empty connection file | `src/connect.ts` |
| 22 | Thin HTTP/UI edges (routes call `wire()` only) + Vercel cron | `src/app/*`, `vercel.json` |
| 23 | Teeth (dependency-cruiser) + hygiene (eslint) + tests | `.dependency-cruiser.cjs`, `tests/*` |
| 24 | Regression gate + architecture map | `.claude/agents/regression-checklist.md`, `ARCHITECTURE.md` |

**v1.5 note (F13):** `stone_mention` is written from day 1 by step 8; the Demand Index UI is
deliberately absent. The history is the asset.
