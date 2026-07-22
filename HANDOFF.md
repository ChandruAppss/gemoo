# Gemooo — Team Handoff (phase: payments integrated)

**What this is:** Gemooo is a searchable database of gem buyers (jewellery designers, wholesalers, manufacturers) with contact numbers, sold on a credit-reveal model. Next.js 15 (App Router) · TypeScript strict · CSS Modules (no Tailwind) · in-memory DB (Supabase adapter is a stub, see "What's pending").

This handoff is the state at the end of the **payment-integration phase** (2026-07-18).

---

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3005
```

Production-style run (what verification used):
```bash
npm run build && npx next start -p 3006
```

**Test accounts** (seeded, reset on every server restart — in-memory DB):
- **Customer/buyer:** `dealer@example.com` / `demo1234`  → `/login`
- **Admin:** `admin@gemooo.com` / `admin1234`  → `/admin/login`

---

## The one architectural rule (read before editing)

**Every function lives in its own file; files never import siblings; all dependencies are injected through ONE composition root (`src/connect.ts`).** Isolation is *enforced* — `npm run lint:deps` (dependency-cruiser) fails the build if a module imports another module or an app route imports a module directly. To add a feature: new file in `src/modules/…` + one wiring line in `src/connect.ts`. Full explanation in [ARCHITECTURE.md](ARCHITECTURE.md).

- `src/contracts/` — shared types + ports (interfaces). The seams between files.
- `src/modules/` — one concern per file (pure logic, deps injected).
- `src/adapters/` — the side-effect edges (DB, scraper, PayPal, passwords).
- `src/app/` — Next routes + UI. Routes call the app object from `connect.ts`; they never reach into modules.

## The gate (run before every deploy)

```bash
npm run lint:deps   # isolation teeth — 0 violations required
npm test            # 84 vitest tests
npm run build       # production build
```
The full money-path checklist lives in `.claude/agents/regression-checklist.md` (84 items). Rule: a task is "done" only when the gate is green AND the new work is walked in a browser. Every bug found becomes a permanent checklist item.

---

## Payments (this phase — how it works)

Two methods, **one credit-grant**. Both create a `PendingPayment`; credits are granted exactly once when it flips pending→paid (idempotent). The grant lives in `src/modules/billing/grant-plan-credits.ts` — Stripe webhook, PayPal capture, and bank confirm all inject it, so they can never disagree on credits-per-purchase.

- **PayPal** — real REST Orders v2 (`src/adapters/paypal-rest.ts`). Inert until an admin saves a client id/secret; **sandbox by default**. Flow: `/api/checkout/paypal` → approve on PayPal → `/api/checkout/paypal/capture` → grant.
- **Bank transfer** — manual. `/api/checkout/bank` gives the buyer a reference `GEM-XXXX` + the admin's bank details. Admin confirms receipt in the Payments panel → grant.
- **Admin controls all config** in the Payments section of `/admin`: PayPal creds + mode, bank details, enable toggles, pending-payment confirm queue. The PayPal secret is never sent to the browser.

Key files: `src/contracts/payment.ts`, `src/modules/billing/*`, `src/modules/admin/update-payment-settings.ts`, `src/app/api/checkout/*`, `src/app/api/admin/payments/*`, `src/app/ui/payments-admin.tsx`, `src/app/ui/dashboard-widgets.tsx`. Tests: `tests/payments.test.ts` (13).

### To make PayPal actually take a payment
An admin logs into `/admin` → Payments → enters a PayPal **sandbox** client id + secret → enables PayPal → saves. Then a customer can pick "Pay with PayPal" and complete a sandbox payment. Flip to "live" mode only with live credentials. **Credentials are entered in the admin UI, never committed to the repo.**

---

## Persistence (DONE 2026-07-22) + deploy

`src/adapters/supabase-db.ts` is now a full implementation of every repo port
against Supabase Postgres (plus two SQL functions: `adjust_credits` for atomic
balances, `search_leads` for the board query). Auth sessions/credentials and
payment config persist in tables of their own — see `supabase/schema.sql`
(idempotent; all ids are text because the app generates them).

**Why Supabase is REQUIRED on Vercel, not optional:** each route deploys as its
own serverless function with its own memory, so in-memory mode cannot hold a
session across routes — login succeeds, then /dashboard bounces back. Found on
the first deploy (2026-07-22); now a permanent regression-checklist item.

To hook a fresh Supabase project up:
1. Create a project at supabase.com; run `supabase/schema.sql` in its SQL editor.
2. Put `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, run `npm run db:seed` (loads the demo fixture; re-running never clobbers live rows).
3. Set `DATA_MODE=supabase` + those two vars in Vercel → redeploy. Production is live at https://gemooo-app.vercel.app (project `lctt/gemooo-app`).

Demo logins work in production via the same runtime bootstrap as dev. Set
`ADMIN_EMAIL`/`ADMIN_PASSWORD` in Vercel to replace the dev admin (once set, the
dev admin credential is never written).

## What's pending (next phases)

1. **Real Apify scraper** — `src/adapters/scraper-apify.ts` is built and env-gated (`APIFY_TOKEN`). Without the token, `scraper-demo.ts` (free generative demo) runs so the board keeps growing. Mapping was verified against one live run; confirm again on the first production run.
2. **Supabase adapter live-fire** — the adapter is covered by mapper tests + the seed script's RPC probe, but its first full walk against a real project happens when the env vars land. Walk the money paths (login → reveal → bank checkout → admin confirm) on the live URL after connecting.

## Docs in this repo
- `ARCHITECTURE.md` — the isolation method + full module map.
- `DESIGN.md` — UI/design decisions.
- `PLAN.md` — original build plan.
- `.env.example` — every env var (copy to `.env.local`, fill in for real integrations).
