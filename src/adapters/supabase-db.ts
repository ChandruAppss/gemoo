/**
 * ADAPTER — Supabase database (production).
 * Concern: implement every repo port from contracts/ports.ts against Supabase
 * Postgres (service-role key, server-only). Schema: ../../supabase/schema.sql.
 *
 * Selected by src/connect.ts only when DATA_MODE=supabase + SUPABASE_URL are
 * set — every module keeps working unchanged because they depend on the ports,
 * not on this adapter. Seed a fresh project with: npm run db:seed.
 *
 * Two Postgres functions do the work PostgREST can't express:
 *   adjust_credits — atomic balance change, returns the new balance
 *   search_leads   — filters + tier-ranked order + pagination + total, one trip
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Lead } from "@/contracts/lead";
import type { Customer } from "@/contracts/customer";
import type { LeadStatus, Reveal } from "@/contracts/reveal";
import type { AdminSettings, HashtagRecord } from "@/contracts/pipeline";
import type { PaymentSettings, PendingPayment } from "@/contracts/payment";
import { DEFAULT_PAYMENT_SETTINGS } from "@/contracts/payment";
import type { LeadPage, RepoBundle } from "@/contracts/ports";
import type { Session } from "@/contracts/auth";
import type { AdminUser } from "@/contracts/admin-auth";
import type { ScrapeRun } from "@/contracts/scrape-run";

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

/** PostgREST row limit per request — listHandles pages in chunks of this. */
const PAGE = 1000;

// ── row ↔ contract mappers (exported for tests/supabase-mappers.test.ts) ──

/** timestamptz comes back as "…+00:00"; contracts speak strict ISO "…Z". */
const iso = (v: string): string => new Date(v).toISOString();
const isoOrNull = (v: string | null): string | null => (v == null ? null : iso(v));

export interface LeadRow {
  id: string;
  ig_handle: string;
  business_name: string | null;
  full_name: string | null;
  bio: string;
  followers: number;
  posts_count: number | null;
  is_business: boolean;
  business_category: string | null;
  business_type: Lead["businessType"];
  stones: string[];
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  contact_tier: Lead["contactTier"];
  country: string | null;
  country_confidence: Lead["countryConfidence"];
  country_source: Lead["countrySource"];
  source_hashtag: string | null;
  scraped_at: string;
  enriched_at: string | null;
  email_scraped_at: string | null;
}

export function rowToLead(r: LeadRow): Lead {
  return {
    id: r.id,
    igHandle: r.ig_handle,
    businessName: r.business_name,
    fullName: r.full_name,
    bio: r.bio,
    followers: r.followers,
    postsCount: r.posts_count,
    isBusiness: r.is_business,
    businessCategory: r.business_category,
    businessType: r.business_type,
    stones: r.stones ?? [],
    whatsapp: r.whatsapp,
    phone: r.phone,
    email: r.email,
    website: r.website,
    address: r.address,
    contactTier: r.contact_tier,
    country: r.country,
    countryConfidence: r.country_confidence,
    countrySource: r.country_source,
    sourceHashtag: r.source_hashtag,
    scrapedAt: iso(r.scraped_at),
    enrichedAt: isoOrNull(r.enriched_at),
    emailScrapedAt: isoOrNull(r.email_scraped_at),
  };
}

export function leadToRow(l: Lead): LeadRow {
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

export interface PaymentRow {
  id: string;
  customer_id: string;
  plan: PendingPayment["plan"];
  amount_usd: number | string; // numeric arrives as string over PostgREST
  method: PendingPayment["method"];
  reference: string;
  status: PendingPayment["status"];
  created_at: string;
  confirmed_at: string | null;
}

export function rowToPayment(r: PaymentRow): PendingPayment {
  return {
    id: r.id,
    customerId: r.customer_id,
    plan: r.plan,
    amountUsd: Number(r.amount_usd),
    method: r.method,
    reference: r.reference,
    status: r.status,
    createdAt: iso(r.created_at),
    confirmedAt: isoOrNull(r.confirmed_at),
  };
}

interface CustomerRow {
  id: string;
  email: string;
  plan: Customer["plan"];
  credits: number;
  created_at: string;
}

const rowToCustomer = (r: CustomerRow): Customer => ({
  id: r.id,
  email: r.email,
  plan: r.plan,
  credits: r.credits,
  createdAt: iso(r.created_at),
});

interface RunRow {
  id: string;
  date: string;
  trigger: ScrapeRun["trigger"];
  started_at: string;
  finished_at: string;
  posts_scanned: number;
  candidates: number;
  new_leads: number;
  mentions_captured: number;
  cost_usd: number | string;
  contactable_rate: number | string;
  stopped_by_budget: boolean;
}

const rowToRun = (r: RunRow, leadIds: string[]): ScrapeRun => ({
  id: r.id,
  date: r.date,
  trigger: r.trigger,
  startedAt: iso(r.started_at),
  finishedAt: iso(r.finished_at),
  postsScanned: r.posts_scanned,
  candidates: r.candidates,
  newLeads: r.new_leads,
  mentionsCaptured: r.mentions_captured,
  costUsd: Number(r.cost_usd),
  contactableRate: Number(r.contactable_rate),
  stoppedByBudget: r.stopped_by_budget,
  leadIds,
});

/** Every repo call funnels errors through this — a DB failure is never silent. */
function must<T>(op: string, data: T, error: { message: string } | null): T {
  if (error) throw new Error(`supabase ${op}: ${error.message}`);
  return data;
}

export function makeSupabaseDb(config: SupabaseConfig): RepoBundle {
  if (!config.url || !config.serviceRoleKey) {
    throw new Error("supabase adapter needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }
  const sb: SupabaseClient = createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function getAdminSettings(): Promise<AdminSettings> {
    const { data, error } = await sb.from("admin_settings").select("*").eq("id", true).maybeSingle();
    const row = must("admin_settings.get", data, error) as AdminSettingsRow | null;
    // schema.sql inserts the single row; tolerate a not-yet-applied insert
    return row ? rowToSettings(row) : { leadsPerDay: 100, dailyBudgetCapUsd: 3, emailScraperEnabled: true };
  }

  return {
    leads: {
      async search(filters): Promise<LeadPage> {
        const { data, error } = await sb.rpc("search_leads", {
          p_tiers: filters.tier ?? null,
          p_types: filters.type ?? null,
          p_stone: filters.stone ?? null,
          p_country: filters.country ?? null,
          p_q: filters.q ?? null,
          p_page: filters.page,
          p_page_size: filters.pageSize,
        });
        const result = must("search_leads", data, error) as { total: number; leads: LeadRow[] };
        return {
          leads: result.leads.map(rowToLead),
          total: result.total,
          page: filters.page,
          pageSize: filters.pageSize,
        };
      },
      async getById(id) {
        const { data, error } = await sb.from("lead").select("*").eq("id", id).maybeSingle();
        const row = must("lead.getById", data, error);
        return row ? rowToLead(row as LeadRow) : null;
      },
      async listHandles() {
        // page past PostgREST's row cap — the dedupe set must be COMPLETE,
        // a truncated list would re-scrape handles we already hold
        const handles: string[] = [];
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await sb
            .from("lead")
            .select("ig_handle")
            .order("ig_handle")
            .range(from, from + PAGE - 1);
          const rows = must("lead.listHandles", data, error) as { ig_handle: string }[];
          handles.push(...rows.map((r) => r.ig_handle));
          if (rows.length < PAGE) return handles;
        }
      },
      async insertMany(newLeads) {
        if (newLeads.length === 0) return [];
        // in-batch dedupe first (same lowercase rule as memory-db) — Postgres
        // rejects ON CONFLICT touching the same row twice in one statement
        const seen = new Set<string>();
        const rows: LeadRow[] = [];
        for (const l of newLeads) {
          const key = l.igHandle.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          rows.push(leadToRow(l));
        }
        const { data, error } = await sb
          .from("lead")
          .upsert(rows, { onConflict: "ig_handle", ignoreDuplicates: true })
          .select("id");
        // ignoreDuplicates → the response contains ONLY the rows actually inserted
        return (must("lead.insertMany", data, error) as { id: string }[]).map((r) => r.id);
      },
      async countScrapedOn(date) {
        const from = `${date}T00:00:00.000Z`;
        const to = new Date(new Date(from).getTime() + 86400_000).toISOString();
        const { count, error } = await sb
          .from("lead")
          .select("id", { count: "exact", head: true })
          .gte("scraped_at", from)
          .lt("scraped_at", to);
        must("lead.countScrapedOn", null, error);
        return count ?? 0;
      },
    },

    customers: {
      async getById(id) {
        const { data, error } = await sb.from("customer").select("*").eq("id", id).maybeSingle();
        const row = must("customer.getById", data, error);
        return row ? rowToCustomer(row as CustomerRow) : null;
      },
      async getByEmail(email) {
        const { data, error } = await sb.from("customer").select("*").eq("email", email).maybeSingle();
        const row = must("customer.getByEmail", data, error);
        return row ? rowToCustomer(row as CustomerRow) : null;
      },
      async create(customer) {
        const { data, error } = await sb
          .from("customer")
          .insert({
            id: customer.id,
            email: customer.email,
            plan: customer.plan,
            credits: customer.credits,
            created_at: customer.createdAt,
          })
          .select("*")
          .single();
        return rowToCustomer(must("customer.create", data, error) as CustomerRow);
      },
      async adjustCredits(id, delta) {
        const { data, error } = await sb.rpc("adjust_credits", { p_customer_id: id, p_delta: delta });
        const balance = must("adjust_credits", data, error) as number | null;
        if (balance == null) throw new Error(`customer ${id} not found`);
        return balance;
      },
      async setPlan(id, plan) {
        const { error } = await sb.from("customer").update({ plan }).eq("id", id);
        must("customer.setPlan", null, error);
      },
    },

    reveals: {
      async create(reveal) {
        const full: Reveal = { ...reveal, id: `rev_${randomUUID()}` };
        const { error } = await sb.from("reveal").insert({
          id: full.id,
          customer_id: full.customerId,
          lead_id: full.leadId,
          tier: full.tier,
          credits_spent: full.creditsSpent,
          revealed_at: full.revealedAt,
        });
        must("reveal.create", null, error);
        return full;
      },
      async getById(id) {
        const { data, error } = await sb.from("reveal").select("*").eq("id", id).maybeSingle();
        const r = must("reveal.getById", data, error);
        return r ? revealFromRow(r) : null;
      },
      async findByCustomerAndLead(customerId, leadId) {
        const { data, error } = await sb
          .from("reveal")
          .select("*")
          .eq("customer_id", customerId)
          .eq("lead_id", leadId)
          .maybeSingle();
        const r = must("reveal.find", data, error);
        return r ? revealFromRow(r) : null;
      },
      async listForCustomer(customerId) {
        const { data, error } = await sb.from("reveal").select("*").eq("customer_id", customerId);
        return (must("reveal.list", data, error) as Record<string, unknown>[]).map(revealFromRow);
      },
    },

    statuses: {
      async set(customerId, leadId, status, note) {
        const { error } = await sb.from("lead_status").upsert(
          {
            customer_id: customerId,
            lead_id: leadId,
            status,
            note,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "customer_id,lead_id" },
        );
        must("lead_status.set", null, error);
      },
      async listForCustomer(customerId) {
        const { data, error } = await sb.from("lead_status").select("*").eq("customer_id", customerId);
        const rows = must("lead_status.list", data, error) as {
          customer_id: string;
          lead_id: string;
          status: LeadStatus["status"];
          note: string | null;
          updated_at: string;
        }[];
        return rows.map((r) => ({
          customerId: r.customer_id,
          leadId: r.lead_id,
          status: r.status,
          note: r.note,
          updatedAt: iso(r.updated_at),
        }));
      },
    },

    hashtags: {
      async list() {
        const { data, error } = await sb.from("hashtag").select("*").order("id");
        return (must("hashtag.list", data, error) as HashtagRow[]).map(rowToHashtag);
      },
      async add(tag) {
        const { data: existing, error: readErr } = await sb
          .from("hashtag")
          .select("*")
          .eq("tag", tag)
          .maybeSingle();
        const found = must("hashtag.add.read", existing, readErr);
        if (found) return rowToHashtag(found as HashtagRow);
        const { data, error } = await sb
          .from("hashtag")
          .insert({ tag, is_active: true })
          .select("*")
          .single();
        return rowToHashtag(must("hashtag.add", data, error) as HashtagRow);
      },
      async setActive(tag, isActive) {
        const { error } = await sb.from("hashtag").update({ is_active: isActive }).eq("tag", tag);
        must("hashtag.setActive", null, error);
      },
      async recordScrape(tag, scrapedAt, yieldPer100Posts) {
        const { error } = await sb
          .from("hashtag")
          .update({ last_scraped_at: scrapedAt, yield_per_100_posts: yieldPer100Posts })
          .eq("tag", tag);
        must("hashtag.recordScrape", null, error);
      },
    },

    costs: {
      async log(entry) {
        const { error } = await sb.from("cost_log").insert({
          date: entry.date,
          stage: entry.stage,
          units: entry.units,
          cost_usd: entry.costUsd,
        });
        must("cost_log.log", null, error);
      },
      async totalForDate(date) {
        const { data, error } = await sb.from("cost_log").select("cost_usd").eq("date", date);
        const rows = must("cost_log.total", data, error) as { cost_usd: number | string }[];
        return rows.reduce((sum, r) => sum + Number(r.cost_usd), 0);
      },
    },

    mentions: {
      async insertMany(items) {
        if (items.length === 0) return 0;
        const { error } = await sb.from("stone_mention").insert(
          items.map((m) => ({
            stone: m.stone,
            source: m.source,
            post_id: m.postId,
            hashtag: m.hashtag,
            captured_at: m.capturedAt,
            country_hint: m.countryHint,
          })),
        );
        must("stone_mention.insertMany", null, error);
        return items.length;
      },
    },

    settings: {
      get: getAdminSettings,
      async update(patch) {
        const current = await getAdminSettings();
        const next: AdminSettings = { ...current, ...patch };
        const { data, error } = await sb
          .from("admin_settings")
          .upsert({
            id: true,
            leads_per_day: next.leadsPerDay,
            daily_budget_cap_usd: next.dailyBudgetCapUsd,
            email_scraper_enabled: next.emailScraperEnabled,
          })
          .select("*")
          .single();
        return rowToSettings(must("admin_settings.update", data, error) as AdminSettingsRow);
      },
    },

    paymentSettings: {
      async get() {
        const { data, error } = await sb.from("payment_settings").select("data").eq("id", true).maybeSingle();
        const row = must("payment_settings.get", data, error) as { data: PaymentSettings } | null;
        if (!row) {
          return {
            paypal: { ...DEFAULT_PAYMENT_SETTINGS.paypal },
            bank: { ...DEFAULT_PAYMENT_SETTINGS.bank },
          };
        }
        // spread over defaults so rows written before a future new field stay complete
        return {
          paypal: { ...DEFAULT_PAYMENT_SETTINGS.paypal, ...row.data.paypal },
          bank: { ...DEFAULT_PAYMENT_SETTINGS.bank, ...row.data.bank },
        };
      },
      async save(settings) {
        const { data, error } = await sb
          .from("payment_settings")
          .upsert({ id: true, data: settings })
          .select("data")
          .single();
        const row = must("payment_settings.save", data, error) as { data: PaymentSettings };
        return { paypal: { ...row.data.paypal }, bank: { ...row.data.bank } };
      },
    },

    payments: {
      async create(payment) {
        const full: PendingPayment = { ...payment, id: `pay_${randomUUID()}` };
        const { error } = await sb.from("pending_payment").insert({
          id: full.id,
          customer_id: full.customerId,
          plan: full.plan,
          amount_usd: full.amountUsd,
          method: full.method,
          reference: full.reference,
          status: full.status,
          created_at: full.createdAt,
          confirmed_at: full.confirmedAt,
        });
        must("pending_payment.create", null, error);
        return { ...full };
      },
      async getById(id) {
        const { data, error } = await sb.from("pending_payment").select("*").eq("id", id).maybeSingle();
        const row = must("pending_payment.getById", data, error);
        return row ? rowToPayment(row as PaymentRow) : null;
      },
      async getByReference(reference) {
        const { data, error } = await sb
          .from("pending_payment")
          .select("*")
          .eq("reference", reference)
          .maybeSingle();
        const row = must("pending_payment.getByReference", data, error);
        return row ? rowToPayment(row as PaymentRow) : null;
      },
      async listPending() {
        const { data, error } = await sb
          .from("pending_payment")
          .select("*")
          .eq("status", "pending")
          .order("created_at", { ascending: true });
        return (must("pending_payment.listPending", data, error) as PaymentRow[]).map(rowToPayment);
      },
      async markPaid(id, confirmedAt) {
        const { error } = await sb
          .from("pending_payment")
          .update({ status: "paid", confirmed_at: confirmedAt })
          .eq("id", id);
        must("pending_payment.markPaid", null, error);
      },
    },

    sessions: {
      async create(session) {
        const { error } = await sb.from("app_session").insert({
          token: session.token,
          customer_id: session.customerId,
          created_at: session.createdAt,
          expires_at: session.expiresAt,
        });
        must("app_session.create", null, error);
      },
      async getByToken(token) {
        const { data, error } = await sb.from("app_session").select("*").eq("token", token).maybeSingle();
        const r = must("app_session.get", data, error) as SessionRow | null;
        return r ? sessionFromRow(r) : null;
      },
      async deleteByToken(token) {
        const { error } = await sb.from("app_session").delete().eq("token", token);
        must("app_session.delete", null, error);
      },
    },

    credentials: {
      async setPasswordHash(customerId, hash) {
        const { error } = await sb.from("app_credential").upsert({ customer_id: customerId, hash });
        must("app_credential.set", null, error);
      },
      async getPasswordHash(customerId) {
        const { data, error } = await sb
          .from("app_credential")
          .select("hash")
          .eq("customer_id", customerId)
          .maybeSingle();
        const row = must("app_credential.get", data, error) as { hash: string } | null;
        return row?.hash ?? null;
      },
    },

    scrapeRuns: {
      async create(run) {
        const full: ScrapeRun = { ...run, id: `run_${randomUUID()}` };
        const { error } = await sb.from("scrape_run").insert({
          id: full.id,
          date: full.date,
          trigger: full.trigger,
          started_at: full.startedAt,
          finished_at: full.finishedAt,
          posts_scanned: full.postsScanned,
          candidates: full.candidates,
          new_leads: full.newLeads,
          mentions_captured: full.mentionsCaptured,
          cost_usd: full.costUsd,
          contactable_rate: full.contactableRate,
          stopped_by_budget: full.stoppedByBudget,
        });
        must("scrape_run.create", null, error);
        if (full.leadIds.length > 0) {
          const { error: linkErr } = await sb
            .from("scrape_run_lead")
            .insert(full.leadIds.map((leadId) => ({ run_id: full.id, lead_id: leadId })));
          must("scrape_run_lead.create", null, linkErr);
        }
        return full;
      },
      async list(limit) {
        const { data, error } = await sb
          .from("scrape_run")
          .select("*")
          .order("started_at", { ascending: false })
          .limit(limit);
        const runs = must("scrape_run.list", data, error) as RunRow[];
        if (runs.length === 0) return [];
        const { data: links, error: linkErr } = await sb
          .from("scrape_run_lead")
          .select("run_id, lead_id")
          .in("run_id", runs.map((r) => r.id));
        const linkRows = must("scrape_run_lead.list", links, linkErr) as { run_id: string; lead_id: string }[];
        const byRun = new Map<string, string[]>();
        for (const l of linkRows) {
          const ids = byRun.get(l.run_id) ?? [];
          ids.push(l.lead_id);
          byRun.set(l.run_id, ids);
        }
        return runs.map((r) => rowToRun(r, byRun.get(r.id) ?? []));
      },
      async getById(id) {
        const { data, error } = await sb.from("scrape_run").select("*").eq("id", id).maybeSingle();
        const run = must("scrape_run.getById", data, error) as RunRow | null;
        if (!run) return null;
        const { data: links, error: linkErr } = await sb
          .from("scrape_run_lead")
          .select("lead_id")
          .eq("run_id", id);
        const linkRows = must("scrape_run_lead.getById", links, linkErr) as { lead_id: string }[];
        return rowToRun(run, linkRows.map((l) => l.lead_id));
      },
    },

    // ── admin identity — a store of its own, never joined to customers ──
    admins: {
      async getById(id) {
        const { data, error } = await sb.from("admin_user").select("*").eq("id", id).maybeSingle();
        const r = must("admin_user.getById", data, error) as AdminRow | null;
        return r ? adminFromRow(r) : null;
      },
      async getByEmail(email) {
        const { data, error } = await sb.from("admin_user").select("*").eq("email", email).maybeSingle();
        const r = must("admin_user.getByEmail", data, error) as AdminRow | null;
        return r ? adminFromRow(r) : null;
      },
      async create(admin) {
        // upsert on id: connect.ts re-creates the env admin on EVERY cold start —
        // create must be idempotent here, unlike memory where boot is once
        const { data, error } = await sb
          .from("admin_user")
          .upsert({ id: admin.id, email: admin.email, created_at: admin.createdAt }, { onConflict: "id" })
          .select("*")
          .single();
        return adminFromRow(must("admin_user.create", data, error) as AdminRow);
      },
    },

    adminSessions: {
      async create(session) {
        const { error } = await sb.from("admin_session").insert({
          token: session.token,
          admin_id: session.adminId,
          created_at: session.createdAt,
          expires_at: session.expiresAt,
        });
        must("admin_session.create", null, error);
      },
      async getByToken(token) {
        const { data, error } = await sb.from("admin_session").select("*").eq("token", token).maybeSingle();
        const r = must("admin_session.get", data, error) as AdminSessionRow | null;
        return r
          ? { token: r.token, adminId: r.admin_id, createdAt: iso(r.created_at), expiresAt: iso(r.expires_at) }
          : null;
      },
      async deleteByToken(token) {
        const { error } = await sb.from("admin_session").delete().eq("token", token);
        must("admin_session.delete", null, error);
      },
    },

    adminCredentials: {
      async setPasswordHash(adminId, hash) {
        const { error } = await sb.from("admin_credential").upsert({ admin_id: adminId, hash });
        must("admin_credential.set", null, error);
      },
      async getPasswordHash(adminId) {
        const { data, error } = await sb
          .from("admin_credential")
          .select("hash")
          .eq("admin_id", adminId)
          .maybeSingle();
        const row = must("admin_credential.get", data, error) as { hash: string } | null;
        return row?.hash ?? null;
      },
    },
  };
}

// ── small row shapes + mappers used above ────────────────────────────

interface HashtagRow {
  tag: string;
  is_active: boolean;
  last_scraped_at: string | null;
  yield_per_100_posts: number | null;
}

const rowToHashtag = (r: HashtagRow): HashtagRecord => ({
  tag: r.tag,
  isActive: r.is_active,
  lastScrapedAt: isoOrNull(r.last_scraped_at),
  yieldPer100Posts: r.yield_per_100_posts,
});

interface AdminSettingsRow {
  leads_per_day: number;
  daily_budget_cap_usd: number | string;
  email_scraper_enabled: boolean;
}

const rowToSettings = (r: AdminSettingsRow): AdminSettings => ({
  leadsPerDay: r.leads_per_day,
  dailyBudgetCapUsd: Number(r.daily_budget_cap_usd),
  emailScraperEnabled: r.email_scraper_enabled,
});

interface SessionRow {
  token: string;
  customer_id: string;
  created_at: string;
  expires_at: string;
}

const sessionFromRow = (r: SessionRow): Session => ({
  token: r.token,
  customerId: r.customer_id,
  createdAt: iso(r.created_at),
  expiresAt: iso(r.expires_at),
});

interface AdminRow {
  id: string;
  email: string;
  created_at: string;
}

const adminFromRow = (r: AdminRow): AdminUser => ({ id: r.id, email: r.email, createdAt: iso(r.created_at) });

interface AdminSessionRow {
  token: string;
  admin_id: string;
  created_at: string;
  expires_at: string;
}

const revealFromRow = (r: Record<string, unknown>): Reveal => ({
  id: r.id as string,
  customerId: r.customer_id as string,
  leadId: r.lead_id as string,
  tier: r.tier as Reveal["tier"],
  creditsSpent: r.credits_spent as number,
  revealedAt: iso(r.revealed_at as string),
});
