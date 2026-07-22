/**
 * SCRIPT — seed a Supabase project with the dev fixture (npm run db:seed).
 * Run AFTER applying supabase/schema.sql in the Supabase SQL editor.
 *
 *   SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from the environment, falling
 *   back to .env.local. Runs on plain Node ≥22.6 (built-in type stripping) —
 *   every "@/…" import in the files it touches is type-only, so no bundler.
 *
 * Inserts are conflict-ignoring: re-running never clobbers live data (a
 * customer's spent credits survive a reseed). Passwords are NOT seeded here —
 * src/connect.ts bootstraps the dev hashes at wire() time, same as memory mode.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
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
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    "Missing SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY.\n" +
      "Set them in app/.env.local (see .env.example) or in the shell, then re-run: npm run db:seed",
  );
  process.exit(1);
}

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// snake_case row for the lead table (schema.sql). The adapter has the same
// mapping; duplicated here because this script runs on plain Node, where the
// adapter's "@/…" VALUE imports don't resolve.
function leadRow(l: Lead) {
  return {
    id: l.id,
    ig_handle: l.igHandle,
    business_name: l.businessName,
    full_name: l.fullName,
    bio: l.bio,
    followers: l.followers,
    posts_count: l.postsCount,
    is_business: l.isBusiness,
    business_category: l.businessCategory,
    business_type: l.businessType,
    stones: l.stones,
    whatsapp: l.whatsapp,
    phone: l.phone,
    email: l.email,
    website: l.website,
    address: l.address,
    contact_tier: l.contactTier,
    country: l.country,
    country_confidence: l.countryConfidence,
    country_source: l.countrySource,
    source_hashtag: l.sourceHashtag,
    scraped_at: l.scrapedAt,
    enriched_at: l.enrichedAt,
    email_scraped_at: l.emailScrapedAt,
  };
}

async function upsert(table: string, rows: object[], onConflict: string): Promise<number> {
  const { data, error } = await sb
    .from(table)
    .upsert(rows, { onConflict, ignoreDuplicates: true })
    .select();
  if (error) throw new Error(`${table}: ${error.message}`);
  return (data ?? []).length; // ignore-duplicates → only NEWLY inserted rows come back
}

const insertedLeads = await upsert("lead", seedLeads.map(leadRow), "ig_handle");
const insertedCustomers = await upsert(
  "customer",
  seedCustomers.map((c) => ({ id: c.id, email: c.email, plan: c.plan, credits: c.credits, created_at: c.createdAt })),
  "id",
);
const insertedAdmins = await upsert(
  "admin_user",
  seedAdmins.map((a) => ({ id: a.id, email: a.email, created_at: a.createdAt })),
  "id",
);
const insertedTags = await upsert(
  "hashtag",
  seedHashtags.map((h) => ({
    tag: h.tag,
    is_active: h.isActive,
    last_scraped_at: h.lastScrapedAt,
    yield_per_100_posts: h.yieldPer100Posts,
  })),
  "tag",
);
await upsert(
  "admin_settings",
  [
    {
      id: true,
      leads_per_day: seedSettings.leadsPerDay,
      daily_budget_cap_usd: seedSettings.dailyBudgetCapUsd,
      email_scraper_enabled: seedSettings.emailScraperEnabled,
    },
  ],
  "id",
);

// prove the RPCs from schema.sql are live — a schema applied without them
// would fail at first board load, better to fail here
const { data: probe, error: rpcError } = await sb.rpc("search_leads", { p_page: 1, p_page_size: 1 });
if (rpcError) throw new Error(`search_leads RPC missing — re-apply supabase/schema.sql (${rpcError.message})`);

console.log(
  `Seeded: ${insertedLeads} new leads, ${insertedCustomers} new customers, ` +
    `${insertedAdmins} new admins, ${insertedTags} new hashtags ` +
    `(existing rows untouched). Board total now: ${(probe as { total: number }).total} leads.`,
);
