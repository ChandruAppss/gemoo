# Gemooo — Architecture Map

Generated from `src/connect.ts` (the single composition root) — exact, not aspirational.
Last verified: 2026-07-23 (dependency-cruiser 0 violations across 120 modules / 356 dependencies ·
`tsc --noEmit` clean · 94/94 vitest in 17 files · production build = 30 routes).

## 1. Module tree (one file = one concern)

```
app/
├─ src/contracts/            ← the ONLY thing two files may both import
│  ├─ lead.ts                Lead shape, tiers, country enums (PRD §9)
│  ├─ customer.ts            Customer + PLANS pricing table (PRD §5)
│  ├─ reveal.ts              TIER_CREDIT_COST, Reveal, LeadStatus
│  ├─ search.ts              LeadFilters, LeadCard (masked vs revealed contact)
│  ├─ pipeline.ts            Raw scrape shapes, StoneMention (F13), stage costs, settings
│  ├─ stones.ts              shared stone vocabulary (bio parse + Demand Index count the same words)
│  ├─ auth.ts                customer session/credential shapes
│  ├─ admin-auth.ts          AdminUser + admin session shapes (admins ≠ customers)
│  ├─ payment.ts             PaymentSettings, PendingPayment, PayPalPort (F11)
│  ├─ dashboard.ts           DashboardSummary (the outreach cockpit numbers)
│  ├─ scrape-run.ts          ScrapeRun history + ScrapeTrigger
│  ├─ scrape-plan.ts         ScrapePlan — "N leads costs this much" estimate
│  └─ ports.ts               ALL dependency interfaces (repos, scraper, billing, password, clock)
│
├─ src/modules/              ← one file per function; import contracts ONLY (38 files)
│  ├─ pipeline/ ×7
│  │  ├─ extract-stones.ts              text → stones[] + StoneMention[] (F13)
│  │  ├─ resolve-country.ts             5 signals + confidence; never guesses (§10)
│  │  ├─ compute-tier.ts                gold/silver/bronze — the pricing mechanic (F4)
│  │  ├─ classify-business-type.ts      category+bio → business_type
│  │  ├─ dedupe.ts                      never re-pay for a known ig_handle
│  │  ├─ budget-guard.ts                daily cap check (F12)
│  │  └─ run-daily-job.ts               the engine: discover→enrich→email→resolve→tier, run recorded
│  ├─ leads/ ×3
│  │  ├─ search-leads.ts                filter normalization, tier→type→stone→country (F5,F6)
│  │  ├─ get-lead-card.ts               bio visible, contact blurred, badge shown (F7)
│  │  └─ format-country.ts              country fields → plain English for the card
│  ├─ credits/ ×2
│  │  ├─ reveal-lead.ts                 credit spend, idempotent, bronze free (F8)
│  │  └─ get-balance.ts                 header badge data
│  ├─ billing/ ×9
│  │  ├─ grant-plan-credits.ts          ★ the ONE credit-granting step — every method reuses it
│  │  ├─ get-payment-options.ts         which methods the customer may actually use right now
│  │  ├─ create-paypal-order.ts         PayPal order + PENDING payment row (F11)
│  │  ├─ capture-paypal-order.ts        return from approval → capture → grant
│  │  ├─ create-bank-order.ts           PENDING bank payment + unique GEM-XXXX reference
│  │  ├─ confirm-bank-payment.ts        admin verified the money landed → grant
│  │  ├─ list-pending-payments.ts       the admin confirm queue
│  │  ├─ create-checkout.ts             legacy/dev checkout start
│  │  └─ handle-stripe-webhook.ts       verified payment event → grant (Stripe path, dev stub)
│  ├─ crm/set-lead-status.ts            new/contacted/won/dead + note (F10)
│  ├─ dashboard/ ×2
│  │  ├─ summarize-dashboard.ts         PURE: customer+reveals+statuses → DashboardSummary
│  │  └─ get-dashboard-summary.ts       orchestrator: fetch through repos, defer maths to the pure file
│  ├─ admin/ ×7
│  │  ├─ manage-hashtags.ts             hashtag registry (F12)
│  │  ├─ get-daily-stats.ts             volume + spend + remaining budget
│  │  ├─ update-settings.ts             cap/volume/email-stage editor
│  │  ├─ update-payment-settings.ts     PayPal creds+mode, bank details, enable toggles
│  │  ├─ estimate-scrape-cost.ts        "I want N leads" → posts/profiles/emails + $ (pure)
│  │  ├─ list-scrape-runs.ts            run history, newest first
│  │  └─ get-scrape-run.ts              drill-down: one run + the leads it actually found
│  ├─ auth/ ×4                          register (3 free credits) · login · logout · session resolve
│  └─ admin-auth/ ×3                    login-admin · logout-admin · get-current-admin
│
├─ src/adapters/             ← side-effect edges; import contracts ONLY (11 files)
│  ├─ env.ts                 the only reader of process.env
│  ├─ password-scrypt.ts     PasswordPort: scrypt hashes + session tokens
│  ├─ memory-db.ts           RepoBundle in memory (dev/test default)
│  ├─ memory-seed.ts         fixture rows from the real 109-lead probe (+ dev admin)
│  ├─ supabase-db.ts         RepoBundle on Supabase Postgres (DATA_MODE=supabase)
│  ├─ postgres-db.ts         RepoBundle on plain Postgres / Neon (DATA_MODE=postgres)
│  ├─ scraper-apify.ts       the REAL scraper — 3 Apify actors, gated on APIFY_TOKEN (spends)
│  ├─ scraper-demo.ts        FREE generative demo scraper — the default when no token
│  ├─ scraper-fixture.ts     canned ScraperPort data (tests + the demo scraper's seed rows)
│  ├─ paypal-rest.ts         PayPalPort on REST Orders v2; creds arrive per-call from settings
│  └─ billing-dev.ts         BillingPort stub (no Stripe keys needed)
│
├─ src/connect.ts            ★ THE ONE CONNECTION FILE — imports, constructs, registers. Zero logic.
│                              Cached on globalThis: each Next route is its own bundle, so a
│                              module-scope singleton would give every route its own memory DB.
│
├─ src/app/                  ← thin edges; import wire() + contract types ONLY
│  ├─ page.tsx               marketing homepage (hero, honest stats, pricing from PLANS)
│  ├─ leads/page.tsx         the board (guests browse free; reveal needs a session)
│  ├─ login/ · register/     customer auth pages (shared ui/auth-form.tsx)
│  ├─ dashboard/page.tsx     customer: credits, plan purchase (PayPal/bank), reveal history, CRM
│  ├─ admin/page.tsx         stats · budget · hashtags · scrape planner · payments
│  ├─ admin/login/page.tsx   separate admin identity — not a flag on a customer
│  ├─ admin/runs/page.tsx    scrape-run history + drill-down
│  ├─ ui/ ×12                site-header · lead-board · auth-form · dashboard-widgets ·
│  │                         admin-panels · admin-header · admin-login-form · admin-logout-button ·
│  │                         logout-button · payments-admin · scrape-planner · hero-canvas
│  └─ api/ ×22               leads · reveal · lead-status · payment-options · cron/daily ·
│                            auth/{register,login,logout} · checkout · checkout/bank ·
│                            checkout/paypal(+/capture) · stripe/webhook ·
│                            admin/{stats,settings,hashtags,scrape-plan,payments,
│                                   payments/confirm,payment-settings,auth/login,auth/logout}
│
├─ supabase/schema.sql       PRD §9 DDL incl. sessions, admins, payments, stone_mention (idempotent)
├─ scripts/                  seed-supabase.ts · seed-postgres.ts (apply schema + demo fixture)
├─ vercel.json               cron: /api/cron/daily @ 01:00 UTC (Bearer CRON_SECRET when set)
├─ .dependency-cruiser.cjs   🦷 the teeth — fails the build on any forbidden import
└─ tests/                    17 files / 94 vitest tests on the money paths
```

## 2. Connection graph (all through the root)

```mermaid
flowchart TB
    subgraph EDGE["src/app — thin edges (UI + API routes + cron)"]
        UI["pages + ui/ components"]
        API["/api/* routes"]
        CRON["/api/cron/daily"]
    end

    CONNECT{{"src/connect.ts<br/>★ composition root — zero logic"}}

    subgraph MODULES["src/modules — one file per function (38)"]
        PIPE["pipeline/ ×7<br/>stones · country · tier · type · dedupe · budget · daily-job"]
        LEADS["leads/ ×3<br/>search · card · country-format"]
        CRED["credits/ ×2<br/>reveal · balance"]
        BILL["billing/ ×9<br/>grant ★ · paypal ×2 · bank ×2 · options · pending · checkout · webhook"]
        CRM["crm/ ×1"]
        DASH["dashboard/ ×2<br/>pure summarize + orchestrator"]
        ADMIN["admin/ ×7<br/>stats · settings · hashtags · payments · estimate · runs ×2"]
        AUTHM["auth/ ×4 + admin-auth/ ×3<br/>two separate identities"]
    end

    subgraph ADAPTERS["src/adapters — side-effect edges (11)"]
        DB[("memory-db (dev)<br/>supabase-db · postgres-db (prod)<br/>DATA_MODE picks one")]
        SCR["scraper port<br/>apify (real, token-gated)<br/>demo (free default)"]
        PAY["paypal-rest + billing-dev"]
        PW["password port<br/>(scrypt sessions)"]
    end

    CONTRACTS[/"src/contracts — shared shapes + ports<br/>(the ONLY shared import)"/]

    UI --> CONNECT
    API --> CONNECT
    CRON --> CONNECT
    CONNECT --> PIPE & LEADS & CRED & BILL & CRM & DASH & ADMIN & AUTHM
    CONNECT --> DB & SCR & PAY & PW
    MODULES -.->|types only| CONTRACTS
    ADAPTERS -.->|implement ports| CONTRACTS

    style CONNECT fill:#e8b84b,stroke:#333,color:#111
    style CONTRACTS fill:#1b3a5c,color:#fff
```

**Rule check (enforced by `.dependency-cruiser.cjs`, verified 0 violations):** no module imports
another module; modules and adapters import only `contracts/`; app imports only `connect` (+ contract
types); nothing but the app edge imports `connect`; no cycles; contracts import nothing. All
dependencies are injected by the root.

## 3. Blast-radius table

| Touch this | What else must change |
|---|---|
| any `src/modules/*` file | **nothing** (contract stable) — blast radius = 1 file |
| any `src/adapters/*` file | **nothing** — same ports, swapped behind connect (postgres-db landed with zero module edits) |
| `src/app/*` route or UI | **nothing** outside `src/app` |
| `src/connect.ts` | nothing else edits, but FULL regression run (shared) |
| `src/contracts/*` | the legitimate wide edge: consumers of that shape — full run + twin-path check |
| `supabase/schema.sql` | both DB adapters + the two seed scripts |

## 4. Change protocol

- **Add a function:** new file in `src/modules/<domain>/` with its contract header → one construction
  line + one registration line in `src/connect.ts` → (if HTTP-facing) one thin route → GROW a
  checklist item.
- **Edit a function:** edit only its file. Keep the contract → nothing else changes. Teeth verify it.
- **Remove a function:** delete the file + its lines in connect + its route.
- **Add a money method:** a module per step, and it MUST call `grant-plan-credits.ts` — never grant
  credits inline, or two methods will drift on credits-per-purchase.
- **Switch datastore:** `DATA_MODE=memory|supabase|postgres`. Only `connect.ts` reads the flag;
  no module knows which one is live.

## 5. Verification (how "runs" was proven)

- Gate 1 🦷 `npm run lint:deps` → **0 violations, 120 modules / 356 dependencies cruised** (and it
  BITES: an injected sibling import failed the build with 2 errors, then was removed).
- `npm run typecheck` (`tsc --noEmit`) → **0 errors, whole repo** incl. `tests/` and `scripts/`.
- `npm test` → **94/94** across 17 files · `npm run build` → **30 routes** compiled.
- `npm run check` runs all five gates in order (deps → types → lint → test → build).
- Gate 2 ✅ last recorded regression walk: **84/84 mechanical + money-path walk, 2026-07-18**
  (`.claude/regression-history.tsv`). The 2026-07-22 persistence + first-deploy phase is NOT yet a
  recorded row — walk it on the live URL and add the line.

## 6. Known open edges (honest list)

- **The build still can't see type errors — the gate does.** `next.config.ts` sets
  `typescript.ignoreBuildErrors` + `eslint.ignoreDuringBuilds` (added under disk pressure), so
  `npm run build` would pass over a broken type. That hole is now covered by `npm run typecheck`
  inside `npm run check` — keep it there, or the next `ScrapePlan`-shaped bug ships silently.
  (Fixed 2026-07-23: missing `ScrapePlan` import in `connect.ts`; `allowImportingTsExtensions` for
  the `scripts/seed-*.ts` Node-type-stripping imports; `fakeFetch` typed as `typeof fetch` so the
  Apify test can read the request body off `mock.calls`.)
- **Refund is gone.** PLAN step 12 / PRD F9 (credit-back guarantee) had a `credits/refund-reveal.ts`
  in v0.2; the current tree has no refund module, route, or UI — `refund` appears nowhere in `src/`.
  Decide: reinstate it or strike F9 from the PRD.
- **Stripe is still a dev stub** (`billing-dev.ts` + `handle-stripe-webhook.ts`). The live money
  paths are PayPal REST (sandbox until an admin saves live creds) and manual bank transfer.
- **Supabase/postgres adapters are written but not live-fired.** Covered by mapper tests + the seed
  scripts' RPC probe; their first full money-path walk happens when the env vars land.
- **Apify scraper mapping** was verified against one live run; confirm again on the first production
  run. Without `APIFY_TOKEN` the free demo scraper runs so the board keeps growing.
- **Profile actor is selectable** behind the ScraperPort via `APIFY_PROFILE_ACTOR` (all bill Apify
  per profile): unset/`default` = `apify/instagram-profile-scraper` (first-party, ~$8.30/1k, no
  business email/phone → Bronze leads); `apify` = `apify/instagram-api-scraper` (first-party,
  ~$1.40/1k, `resultsType:"details"` returns IG's full payload incl. business contacts); `figue`
  = `figue/instagram-profile-scraper` (third-party, ~$1.10/1k, `business_email` +
  `business_phone_number` + address). `apify` and `figue` are both cheaper than the default AND make
  leads contactable. Adding another actor = one entry in `PROFILE_ACTORS` (id + input builder) in
  `scraper-apify.ts`; `mapProfile` already reads the common field-name variants.
- The memory adapter cannot hold a session across Vercel serverless functions — production MUST run
  `DATA_MODE=supabase` (or `postgres`). Permanent regression-checklist item since 2026-07-22.
- `.claude/agents/regression-checklist.md` Step 0 still says "vitest suite (84 tests)" — it is 94.
