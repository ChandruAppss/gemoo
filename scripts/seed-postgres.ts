/**
 * SCRIPT — apply the schema, then seed a plain Postgres database (Neon /
 * Vercel Storage) with the dev fixture: npm run db:seed:postgres.
 *
 *   DATABASE_URL from the environment, falling back to .env.local. Runs on
 *   plain Node ≥22.6 (built-in type stripping) — every "@/…" import in the
 *   files it touches is type-only, so no bundler.
 *
 * Applies supabase/schema.sql first (idempotent — safe to re-run every time;
 * "create table if not exists" + "create or replace function"). Seed inserts
 * are conflict-ignoring: re-running never clobbers live data (a customer's
 * spent credits survive a reseed). Passwords are NOT seeded here —
 * src/connect.ts bootstraps the dev hashes at wire() time, same as memory mode.
 */
import { readFileSync } from "node:fs";
import { Client } from "@neondatabase/serverless";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "../src/adapters/memory-seed.ts";
import type { Lead } from "../src/contracts/lead.ts";

function loadEnvLocal(): void {
  let text: string;
  try {
    text = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  } catch {
    return; // no .env.local — env vars must come from the shell
  }
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

loadEnvLocal();
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error(
    "Missing DATABASE_URL.\n" +
      "Copy it from Vercel → your project → Storage → the database → \".env.local\" tab into app/.env.local,\n" +
      "or run `vercel env pull .env.local` first, then re-run: npm run db:seed:postgres",
  );
  process.exit(1);
}

const client = new Client(connectionString);
await client.connect();

const schemaSql = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
await client.query(schemaSql);

function leadValues(l: Lead): unknown[] {
  return [
    l.id, l.igHandle, l.businessName, l.fullName, l.bio, l.followers, l.postsCount,
    l.isBusiness, l.businessCategory, l.businessType, l.stones, l.whatsapp, l.phone,
    l.email, l.website, l.address, l.contactTier, l.country, l.countryConfidence,
    l.countrySource, l.sourceHashtag, l.scrapedAt, l.enrichedAt, l.emailScrapedAt,
  ];
}

async function insertIgnoringConflict(sql: string, values: unknown[]): Promise<boolean> {
  const result = await client.query(sql, values);
  return (result.rowCount ?? 0) > 0;
}

let insertedLeads = 0;
for (const l of seedLeads) {
  const inserted = await insertIgnoringConflict(
    `insert into lead (
       id, ig_handle, business_name, full_name, bio, followers, posts_count,
       is_business, business_category, business_type, stones, whatsapp, phone,
       email, website, address, contact_tier, country, country_confidence,
       country_source, source_hashtag, scraped_at, enriched_at, email_scraped_at
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
     on conflict (ig_handle) do nothing`,
    leadValues(l),
  );
  if (inserted) insertedLeads++;
}

let insertedCustomers = 0;
for (const c of seedCustomers) {
  const inserted = await insertIgnoringConflict(
    "insert into customer (id, email, plan, credits, created_at) values ($1,$2,$3,$4,$5) on conflict (id) do nothing",
    [c.id, c.email, c.plan, c.credits, c.createdAt],
  );
  if (inserted) insertedCustomers++;
}

let insertedAdmins = 0;
for (const a of seedAdmins) {
  const inserted = await insertIgnoringConflict(
    "insert into admin_user (id, email, created_at) values ($1,$2,$3) on conflict (id) do nothing",
    [a.id, a.email, a.createdAt],
  );
  if (inserted) insertedAdmins++;
}

let insertedTags = 0;
for (const h of seedHashtags) {
  const inserted = await insertIgnoringConflict(
    "insert into hashtag (tag, is_active, last_scraped_at, yield_per_100_posts) values ($1,$2,$3,$4) on conflict (tag) do nothing",
    [h.tag, h.isActive, h.lastScrapedAt, h.yieldPer100Posts],
  );
  if (inserted) insertedTags++;
}

await client.query(
  `insert into admin_settings (id, leads_per_day, daily_budget_cap_usd, email_scraper_enabled)
   values (true, $1, $2, $3) on conflict (id) do nothing`,
  [seedSettings.leadsPerDay, seedSettings.dailyBudgetCapUsd, seedSettings.emailScraperEnabled],
);

// prove search_leads is callable — a schema applied wrong would fail at first
// board load, better to fail here
const probe = await client.query("select search_leads($1,$2,$3,$4,$5,$6,$7) as result", [
  null, null, null, null, null, 1, 1,
]);
const rawResult = probe.rows[0].result as { total: number } | string;
const total = (typeof rawResult === "string" ? JSON.parse(rawResult) : rawResult).total;

console.log(
  `Schema applied. Seeded: ${insertedLeads} new leads, ${insertedCustomers} new customers, ` +
    `${insertedAdmins} new admins, ${insertedTags} new hashtags ` +
    `(existing rows untouched). Board total now: ${total} leads.`,
);

await client.end();
