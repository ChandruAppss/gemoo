# GemLeads — Architecture Map

Generated from `src/connect.ts` (the single composition root) — exact, not aspirational.
Last verified: 2026-07-15 v0.2 (regression 20/20 ✅, dependency-cruiser 0 violations across 72 files, 36/36 tests).

## 1. Module tree (one file = one concern)

```
app/
├─ src/contracts/            ← the ONLY thing two files may both import
│  ├─ lead.ts                Lead shape, tiers, country enums (PRD §9)
│  ├─ customer.ts            Customer + PLANS pricing table (PRD §5)
│  ├─ reveal.ts              TIER_CREDIT_COST, Reveal, Refund, LeadStatus
│  ├─ search.ts              LeadFilters, LeadCard (masked vs revealed contact)
│  ├─ pipeline.ts            Raw scrape shapes, StoneMention (F13), costs, settings
│  ├─ stones.ts              shared stone vocabulary (bio parse + Demand Index count the same words)
│  └─ ports.ts               ALL dependency interfaces (repos, scraper, billing, clock)
│
├─ src/modules/              ← one file per function; import contracts ONLY
│  ├─ pipeline/extract-stones.ts        text → stones[] + StoneMention[] (F13)
│  ├─ pipeline/resolve-country.ts       5 signals + confidence; never guesses (§10)
│  ├─ pipeline/compute-tier.ts          gold/silver/bronze — the pricing mechanic (F4)
│  ├─ pipeline/classify-business-type.ts category+bio → business_type
│  ├─ pipeline/dedupe.ts                never re-pay for a known ig_handle
│  ├─ pipeline/budget-guard.ts          daily cap check (F12)
│  ├─ pipeline/run-daily-job.ts         the engine: discover→enrich→email→resolve→tier (F1,F2)
│  ├─ leads/search-leads.ts             filter normalization, tier→type→stone→country (F5,F6)
│  ├─ leads/get-lead-card.ts            bio visible, contact blurred, badge shown (F7)
│  ├─ credits/reveal-lead.ts            credit spend, idempotent, bronze free (F8)
│  ├─ credits/refund-reveal.ts          credit-back guarantee (F9)
│  ├─ credits/get-balance.ts            header badge data
│  ├─ billing/create-checkout.ts        paid-plan checkout (F11)
│  ├─ billing/handle-stripe-webhook.ts  payment → grant credits (F11)
│  ├─ crm/set-lead-status.ts            contacted/won/dead (F10)
│  ├─ admin/manage-hashtags.ts          hashtag registry (F12)
│  ├─ admin/get-daily-stats.ts          volume + spend + remaining budget
│  ├─ admin/update-settings.ts          cap/volume/email-stage editor
│  ├─ auth/register-customer.ts         email+password → account (3 free credits) + session
│  ├─ auth/login-customer.ts            verify + open session (no account enumeration)
│  ├─ auth/logout-customer.ts           destroy session token
│  └─ auth/get-current-customer.ts      cookie token → Customer (expiry-checked)
│
├─ src/adapters/             ← side-effect edges; import contracts ONLY
│  ├─ env.ts                 the only reader of process.env
│  ├─ password-scrypt.ts     PasswordPort: scrypt hashes + session tokens (→ Supabase Auth later)
│  ├─ memory-db.ts           RepoBundle in memory incl. sessions/credentials (dev/test)
│  ├─ memory-seed.ts         fixture rows from the real 109-lead probe (+admin dealer@example.com)
│  ├─ supabase-db.ts         RepoBundle on Postgres (stub; schema ready in supabase/schema.sql)
│  ├─ scraper-fixture.ts     ScraperPort with canned data (prod adapter = same port, real actors)
│  └─ billing-dev.ts         BillingPort stub (prod = Stripe signature verification)
│
├─ src/connect.ts            ★ THE ONE CONNECTION FILE — imports, constructs, registers. Zero logic.
│
├─ src/app/                  ← thin edges; import wire() + contract types ONLY
│  ├─ page.tsx               marketing homepage (hero, honest stats, pricing from PLANS)
│  ├─ leads/page.tsx         the board (guests browse free; reveal needs a session)
│  ├─ login/ · register/     auth pages (shared ui/auth-form.tsx)
│  ├─ dashboard/page.tsx     customer: credits, plan purchase (dev-sim), reveal history + refunds
│  ├─ admin/page.tsx         isAdmin only: stats, budget, hashtags, run-job
│  ├─ ui/                    site-header, lead-board, auth-form, dashboard-widgets, admin-panels
│  └─ api/{leads,reveal,refund,lead-status,checkout,stripe/webhook,cron/daily,admin/*,auth/*}/route.ts
│
├─ supabase/schema.sql       PRD §9 DDL incl. stone_mention + demand_index (v1.5 shape agreed now)
├─ vercel.json               cron: /api/cron/daily @ 01:00 UTC
├─ .dependency-cruiser.cjs   🦷 the teeth — fails the build on any forbidden import
└─ tests/                    31 vitest tests on the money paths
```

## 2. Connection graph (all through the root)

```mermaid
flowchart TB
    subgraph EDGE["src/app — thin edges (UI + API routes + cron)"]
        UI["page.tsx / lead-board.tsx"]
        API["/api/* routes"]
        CRON["/api/cron/daily"]
    end

    CONNECT{{"src/connect.ts<br/>★ composition root — zero logic"}}

    subgraph MODULES["src/modules — one file per function"]
        PIPE["pipeline/ ×7<br/>stones · country · tier · type · dedupe · budget · daily-job"]
        LEADS["leads/ ×2<br/>search · card"]
        CRED["credits/ ×3<br/>reveal · refund · balance"]
        BILL["billing/ ×2"]
        CRM["crm/ ×1"]
        ADMIN["admin/ ×3"]
        AUTHM["auth/ ×4<br/>register · login · logout · session"]
    end

    subgraph ADAPTERS["src/adapters — side-effect edges"]
        DB[("memory-db (dev)<br/>supabase-db (prod)<br/>incl. sessions+credentials")]
        SCR["scraper port<br/>(3 actors)"]
        PAY["billing port<br/>(Stripe)"]
        PW["password port<br/>(scrypt → Supabase Auth)"]
    end

    CONTRACTS[/"src/contracts — shared shapes + ports<br/>(the ONLY shared import)"/]

    UI --> CONNECT
    API --> CONNECT
    CRON --> CONNECT
    CONNECT --> PIPE & LEADS & CRED & BILL & CRM & ADMIN & AUTHM
    CONNECT --> DB & SCR & PAY & PW
    MODULES -.->|types only| CONTRACTS
    ADAPTERS -.->|implement ports| CONTRACTS

    style CONNECT fill:#e8b84b,stroke:#333,color:#111
    style CONTRACTS fill:#1b3a5c,color:#fff
```

**Rule check (enforced by `.dependency-cruiser.cjs`, verified 0 violations):** no module imports another module; modules and adapters import only `contracts/`; app imports only `connect` (+ contract types); no cycles; contracts import nothing. All dependencies are injected by the root.

## 3. Blast-radius table

| Touch this | What else must change |
|---|---|
| any `src/modules/*` file | **nothing** (contract stable) — blast radius = 1 file |
| any `src/adapters/*` file | **nothing** — same ports, swapped behind connect (e.g. implement supabase-db.ts → zero module edits) |
| `src/app/*` route or UI | **nothing** outside `src/app` |
| `src/connect.ts` | nothing else edits, but FULL regression run (shared) |
| `src/contracts/*` | the legitimate wide edge: consumers of that shape — full run + twin-path check |

## 4. Change protocol

- **Add a function:** new file in `src/modules/<domain>/` with its contract header → one construction line + one registration line in `src/connect.ts` → (if HTTP-facing) one thin route → GROW a checklist item.
- **Edit a function:** edit only its file. Keep the contract → nothing else changes. Teeth verify it.
- **Remove a function:** delete the file + its lines in connect + its route.
- **Go live with real data:** implement `supabase-db.ts` against `supabase/schema.sql`, set `DATA_MODE=supabase` — only that adapter file changes.

## 5. Verification (how "runs" was proven)

- Gate 1 🦷 `npx depcruise --config .dependency-cruiser.cjs src` → 0 violations across 72 files (and it BITES: an injected sibling import failed the build with 2 errors, then was removed).
- `npm test` → 36/36 (incl. auth suite) · `npm run lint` → clean · `npm run build` → 17 routes compiled.
- Gate 2 ✅ regression **20/20** on localhost:3005 at 375×812 (v0.2 all-pages run, 2026-07-15) — register→dashboard, purchase, reveal/refund both surfaces, admin gates, guest gates all walked.

## 6. Known open edges (honest list)

- `supabase-db.ts` is a stub — dev runs on the memory adapter. Schema is ready (incl. `is_admin`).
- Auth is real (scrypt sessions, httpOnly cookie) but dev-grade — Supabase Auth replaces `password-scrypt.ts` + the sessions/credentials repos behind the same ports.
- Plan purchase is dev-simulated (checkout + webhook stub); the real Stripe adapter swaps in behind `BillingPort`.
- Scraper prod adapter pending (fixture demos the daily job end-to-end).
- The memory adapter does not persist across serverless instances — Supabase is the production path (by design).
