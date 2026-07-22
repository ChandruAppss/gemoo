/**
 * ADAPTER — plain Postgres database (production, Neon/Vercel Storage).
 * Concern: implement every repo port from contracts/ports.ts against raw
 * Postgres reached over Neon's serverless HTTP driver. Schema is the SAME
 * file supabase-db.ts uses (../../supabase/schema.sql) — vanilla Postgres DDL,
 * nothing Supabase-specific in it.
 *
 * Selected by src/connect.ts only when DATA_MODE=postgres + DATABASE_URL are
 * set (Vercel's Neon Storage integration injects DATABASE_URL automatically) —
 * every module keeps working unchanged because they depend on the ports, not
 * on this adapter. Seed a fresh database with: npm run db:seed:postgres.
 *
 * neon()'s tag function issues each query as its own HTTP request — no pooled
 * TCP connection to hold open across concurrent serverless invocations, which
 * is exactly what a Vercel function needs. The two SQL functions schema.sql
 * defines (adjust_credits, search_leads) are called directly here instead of
 * through PostgREST's .rpc(), since there is no REST layer in front of Neon.
 */
import { neon } from "@neondatabase/serverless";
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

export interface PostgresConfig {
  connectionString: string;
}

// ── row ↔ contract mappers (exported for tests/postgres-mappers.test.ts) ──

/** timestamptz may come back as a JS Date or a string depending on the driver's
    type parser; contracts speak strict ISO "…Z" either way. */
const iso = (v: string | Date): string => (v instanceof Date ? v.toISOString() : new Date(v).toISOString());
const isoOrNull = (v: string | Date | null): string | null => (v == null ? null : iso(v));
/** jsonb columns are usually pre-parsed by the driver's type parser, but never trust it blindly. */
const asJson = <T>(v: T | string): T => (typeof v === "string" ? (JSON.parse(v) as T) : v);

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
  scraped_at: string | Date;
  enriched_at: string | Date | null;
  email_scraped_at: string | Date | null;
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
  amount_usd: number | string; // numeric arrives as string from the wire type parser
  method: PendingPayment["method"];
  reference: string;
  status: PendingPayment["status"];
  created_at: string | Date;
  confirmed_at: string | Date | null;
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
  created_at: string | Date;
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
  started_at: string | Date;
  finished_at: string | Date;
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

export function makePostgresDb(config: PostgresConfig): RepoBundle {
  if (!config.connectionString) {
    throw new Error("postgres adapter needs a connection string (DATABASE_URL)");
  }
  const sql = neon(config.connectionString);

  async function getAdminSettings(): Promise<AdminSettings> {
    const rows = await sql`select * from admin_settings where id = true`;
    const row = rows[0] as unknown as AdminSettingsRow | undefined;
    // schema.sql inserts the single row; tolerate a not-yet-applied insert
    return row ? rowToSettings(row) : { leadsPerDay: 100, dailyBudgetCapUsd: 3, emailScraperEnabled: true };
  }

  return {
    leads: {
      async search(filters): Promise<LeadPage> {
        const rows = await sql`
          select search_leads(
            ${filters.tier ?? null}::text[],
            ${filters.type ?? null}::text[],
            ${filters.stone ?? null}::text,
            ${filters.country ?? null}::text,
            ${filters.q ?? null}::text,
            ${filters.page}::int,
            ${filters.pageSize}::int
          ) as result
        `;
        const result = asJson<{ total: number; leads: LeadRow[] }>((rows[0] as { result: unknown }).result as never);
        return {
          leads: result.leads.map(rowToLead),
          total: result.total,
          page: filters.page,
          pageSize: filters.pageSize,
        };
      },
      async getById(id) {
        const rows = await sql`select * from lead where id = ${id}`;
        return rows[0] ? rowToLead(rows[0] as unknown as LeadRow) : null;
      },
      async listHandles() {
        const rows = await sql`select ig_handle from lead order by ig_handle`;
        return (rows as { ig_handle: string }[]).map((r) => r.ig_handle);
      },
      async insertMany(newLeads) {
        if (newLeads.length === 0) return [];
        // in-batch dedupe first (same lowercase rule as memory-db) — a repeated
        // handle in one batch would otherwise fire two inserts racing each other
        const seen = new Set<string>();
        const rows: LeadRow[] = [];
        for (const l of newLeads) {
          const key = l.igHandle.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          rows.push(leadToRow(l));
        }
        const results = await Promise.all(
          rows.map(
            (r) => sql`
              insert into lead (
                id, ig_handle, business_name, full_name, bio, followers, posts_count,
                is_business, business_category, business_type, stones, whatsapp, phone,
                email, website, address, contact_tier, country, country_confidence,
                country_source, source_hashtag, scraped_at, enriched_at, email_scraped_at
              ) values (
                ${r.id}, ${r.ig_handle}, ${r.business_name}, ${r.full_name}, ${r.bio}, ${r.followers}, ${r.posts_count},
                ${r.is_business}, ${r.business_category}, ${r.business_type}, ${r.stones}, ${r.whatsapp}, ${r.phone},
                ${r.email}, ${r.website}, ${r.address}, ${r.contact_tier}, ${r.country}, ${r.country_confidence},
                ${r.country_source}, ${r.source_hashtag}, ${r.scraped_at}, ${r.enriched_at}, ${r.email_scraped_at}
              )
              on conflict (ig_handle) do nothing
              returning id
            `,
          ),
        );
        // ON CONFLICT DO NOTHING RETURNING → only the rows actually inserted come back
        return results.flatMap((rs) => (rs[0] ? [(rs[0] as { id: string }).id] : []));
      },
      async countScrapedOn(date) {
        const from = `${date}T00:00:00.000Z`;
        const to = new Date(new Date(from).getTime() + 86400_000).toISOString();
        const rows = await sql`select count(*)::int as count from lead where scraped_at >= ${from} and scraped_at < ${to}`;
        return (rows[0] as { count: number } | undefined)?.count ?? 0;
      },
    },

    customers: {
      async getById(id) {
        const rows = await sql`select * from customer where id = ${id}`;
        return rows[0] ? rowToCustomer(rows[0] as unknown as CustomerRow) : null;
      },
      async getByEmail(email) {
        const rows = await sql`select * from customer where email = ${email}`;
        return rows[0] ? rowToCustomer(rows[0] as unknown as CustomerRow) : null;
      },
      async create(customer) {
        const rows = await sql`
          insert into customer (id, email, plan, credits, created_at)
          values (${customer.id}, ${customer.email}, ${customer.plan}, ${customer.credits}, ${customer.createdAt})
          returning *
        `;
        return rowToCustomer(rows[0] as unknown as CustomerRow);
      },
      async adjustCredits(id, delta) {
        const rows = await sql`select adjust_credits(${id}, ${delta}) as balance`;
        const balance = (rows[0] as { balance: number | null }).balance;
        if (balance == null) throw new Error(`customer ${id} not found`);
        return balance;
      },
      async setPlan(id, plan) {
        await sql`update customer set plan = ${plan} where id = ${id}`;
      },
    },

    reveals: {
      async create(reveal) {
        const full: Reveal = { ...reveal, id: `rev_${randomUUID()}` };
        await sql`
          insert into reveal (id, customer_id, lead_id, tier, credits_spent, revealed_at)
          values (${full.id}, ${full.customerId}, ${full.leadId}, ${full.tier}, ${full.creditsSpent}, ${full.revealedAt})
        `;
        return full;
      },
      async getById(id) {
        const rows = await sql`select * from reveal where id = ${id}`;
        return rows[0] ? revealFromRow(rows[0] as Record<string, unknown>) : null;
      },
      async findByCustomerAndLead(customerId, leadId) {
        const rows = await sql`select * from reveal where customer_id = ${customerId} and lead_id = ${leadId}`;
        return rows[0] ? revealFromRow(rows[0] as Record<string, unknown>) : null;
      },
      async listForCustomer(customerId) {
        const rows = await sql`select * from reveal where customer_id = ${customerId}`;
        return (rows as Record<string, unknown>[]).map(revealFromRow);
      },
    },

    statuses: {
      async set(customerId, leadId, status, note) {
        await sql`
          insert into lead_status (customer_id, lead_id, status, note, updated_at)
          values (${customerId}, ${leadId}, ${status}, ${note}, ${new Date().toISOString()})
          on conflict (customer_id, lead_id) do update
            set status = excluded.status, note = excluded.note, updated_at = excluded.updated_at
        `;
      },
      async listForCustomer(customerId) {
        const rows = await sql`select * from lead_status where customer_id = ${customerId}`;
        return (rows as StatusRow[]).map((r) => ({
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
        const rows = await sql`select * from hashtag order by id`;
        return (rows as HashtagRow[]).map(rowToHashtag);
      },
      async add(tag) {
        const existing = await sql`select * from hashtag where tag = ${tag}`;
        if (existing[0]) return rowToHashtag(existing[0] as unknown as HashtagRow);
        const rows = await sql`insert into hashtag (tag, is_active) values (${tag}, true) returning *`;
        return rowToHashtag(rows[0] as unknown as HashtagRow);
      },
      async setActive(tag, isActive) {
        await sql`update hashtag set is_active = ${isActive} where tag = ${tag}`;
      },
      async recordScrape(tag, scrapedAt, yieldPer100Posts) {
        await sql`
          update hashtag set last_scraped_at = ${scrapedAt}, yield_per_100_posts = ${yieldPer100Posts}
          where tag = ${tag}
        `;
      },
    },

    costs: {
      async log(entry) {
        await sql`insert into cost_log (date, stage, units, cost_usd) values (${entry.date}, ${entry.stage}, ${entry.units}, ${entry.costUsd})`;
      },
      async totalForDate(date) {
        const rows = await sql`select cost_usd from cost_log where date = ${date}`;
        return (rows as { cost_usd: number | string }[]).reduce((sum, r) => sum + Number(r.cost_usd), 0);
      },
    },

    mentions: {
      async insertMany(items) {
        if (items.length === 0) return 0;
        // all-scalar columns → one bulk unnest insert instead of N round trips
        await sql`
          insert into stone_mention (stone, source, post_id, hashtag, captured_at, country_hint)
          select * from unnest(
            ${items.map((m) => m.stone)}::text[],
            ${items.map((m) => m.source)}::text[],
            ${items.map((m) => m.postId)}::text[],
            ${items.map((m) => m.hashtag)}::text[],
            ${items.map((m) => m.capturedAt)}::timestamptz[],
            ${items.map((m) => m.countryHint)}::text[]
          )
        `;
        return items.length;
      },
    },

    settings: {
      get: getAdminSettings,
      async update(patch) {
        const current = await getAdminSettings();
        const next: AdminSettings = { ...current, ...patch };
        const rows = await sql`
          insert into admin_settings (id, leads_per_day, daily_budget_cap_usd, email_scraper_enabled)
          values (true, ${next.leadsPerDay}, ${next.dailyBudgetCapUsd}, ${next.emailScraperEnabled})
          on conflict (id) do update
            set leads_per_day = excluded.leads_per_day,
                daily_budget_cap_usd = excluded.daily_budget_cap_usd,
                email_scraper_enabled = excluded.email_scraper_enabled
          returning *
        `;
        return rowToSettings(rows[0] as unknown as AdminSettingsRow);
      },
    },

    paymentSettings: {
      async get() {
        const rows = await sql`select data from payment_settings where id = true`;
        const row = rows[0] as { data: PaymentSettings | string } | undefined;
        if (!row) {
          return {
            paypal: { ...DEFAULT_PAYMENT_SETTINGS.paypal },
            bank: { ...DEFAULT_PAYMENT_SETTINGS.bank },
          };
        }
        const data = asJson<PaymentSettings>(row.data);
        // spread over defaults so rows written before a future new field stay complete
        return {
          paypal: { ...DEFAULT_PAYMENT_SETTINGS.paypal, ...data.paypal },
          bank: { ...DEFAULT_PAYMENT_SETTINGS.bank, ...data.bank },
        };
      },
      async save(settings) {
        const rows = await sql`
          insert into payment_settings (id, data) values (true, ${JSON.stringify(settings)}::jsonb)
          on conflict (id) do update set data = excluded.data
          returning data
        `;
        const data = asJson<PaymentSettings>((rows[0] as { data: PaymentSettings | string }).data);
        return { paypal: { ...data.paypal }, bank: { ...data.bank } };
      },
    },

    payments: {
      async create(payment) {
        const full: PendingPayment = { ...payment, id: `pay_${randomUUID()}` };
        await sql`
          insert into pending_payment (id, customer_id, plan, amount_usd, method, reference, status, created_at, confirmed_at)
          values (${full.id}, ${full.customerId}, ${full.plan}, ${full.amountUsd}, ${full.method}, ${full.reference}, ${full.status}, ${full.createdAt}, ${full.confirmedAt})
        `;
        return { ...full };
      },
      async getById(id) {
        const rows = await sql`select * from pending_payment where id = ${id}`;
        return rows[0] ? rowToPayment(rows[0] as unknown as PaymentRow) : null;
      },
      async getByReference(reference) {
        const rows = await sql`select * from pending_payment where reference = ${reference}`;
        return rows[0] ? rowToPayment(rows[0] as unknown as PaymentRow) : null;
      },
      async listPending() {
        const rows = await sql`select * from pending_payment where status = 'pending' order by created_at asc`;
        return (rows as unknown as PaymentRow[]).map(rowToPayment);
      },
      async markPaid(id, confirmedAt) {
        await sql`update pending_payment set status = 'paid', confirmed_at = ${confirmedAt} where id = ${id}`;
      },
    },

    sessions: {
      async create(session) {
        await sql`
          insert into app_session (token, customer_id, created_at, expires_at)
          values (${session.token}, ${session.customerId}, ${session.createdAt}, ${session.expiresAt})
        `;
      },
      async getByToken(token) {
        const rows = await sql`select * from app_session where token = ${token}`;
        return rows[0] ? sessionFromRow(rows[0] as unknown as SessionRow) : null;
      },
      async deleteByToken(token) {
        await sql`delete from app_session where token = ${token}`;
      },
    },

    credentials: {
      async setPasswordHash(customerId, hash) {
        await sql`
          insert into app_credential (customer_id, hash) values (${customerId}, ${hash})
          on conflict (customer_id) do update set hash = excluded.hash
        `;
      },
      async getPasswordHash(customerId) {
        const rows = await sql`select hash from app_credential where customer_id = ${customerId}`;
        return (rows[0] as { hash: string } | undefined)?.hash ?? null;
      },
    },

    scrapeRuns: {
      async create(run) {
        const full: ScrapeRun = { ...run, id: `run_${randomUUID()}` };
        await sql`
          insert into scrape_run (
            id, date, trigger, started_at, finished_at, posts_scanned, candidates,
            new_leads, mentions_captured, cost_usd, contactable_rate, stopped_by_budget
          ) values (
            ${full.id}, ${full.date}, ${full.trigger}, ${full.startedAt}, ${full.finishedAt}, ${full.postsScanned}, ${full.candidates},
            ${full.newLeads}, ${full.mentionsCaptured}, ${full.costUsd}, ${full.contactableRate}, ${full.stoppedByBudget}
          )
        `;
        if (full.leadIds.length > 0) {
          await sql`
            insert into scrape_run_lead (run_id, lead_id)
            select ${full.id}, * from unnest(${full.leadIds}::text[])
          `;
        }
        return full;
      },
      async list(limit) {
        const runs = (await sql`select * from scrape_run order by started_at desc limit ${limit}`) as unknown as RunRow[];
        if (runs.length === 0) return [];
        const links = await sql`select run_id, lead_id from scrape_run_lead where run_id = any(${runs.map((r) => r.id)}::text[])`;
        const byRun = new Map<string, string[]>();
        for (const l of links as { run_id: string; lead_id: string }[]) {
          const ids = byRun.get(l.run_id) ?? [];
          ids.push(l.lead_id);
          byRun.set(l.run_id, ids);
        }
        return runs.map((r) => rowToRun(r, byRun.get(r.id) ?? []));
      },
      async getById(id) {
        const rows = await sql`select * from scrape_run where id = ${id}`;
        const run = rows[0] as unknown as RunRow | undefined;
        if (!run) return null;
        const links = await sql`select lead_id from scrape_run_lead where run_id = ${id}`;
        return rowToRun(run, (links as { lead_id: string }[]).map((l) => l.lead_id));
      },
    },

    // ── admin identity — a store of its own, never joined to customers ──
    admins: {
      async getById(id) {
        const rows = await sql`select * from admin_user where id = ${id}`;
        return rows[0] ? adminFromRow(rows[0] as unknown as AdminRow) : null;
      },
      async getByEmail(email) {
        const rows = await sql`select * from admin_user where email = ${email}`;
        return rows[0] ? adminFromRow(rows[0] as unknown as AdminRow) : null;
      },
      async create(admin) {
        // upsert on id: connect.ts re-creates the env admin on EVERY cold start —
        // create must be idempotent here, unlike memory where boot is once
        const rows = await sql`
          insert into admin_user (id, email, created_at) values (${admin.id}, ${admin.email}, ${admin.createdAt})
          on conflict (id) do update set email = excluded.email
          returning *
        `;
        return adminFromRow(rows[0] as unknown as AdminRow);
      },
    },

    adminSessions: {
      async create(session) {
        await sql`
          insert into admin_session (token, admin_id, created_at, expires_at)
          values (${session.token}, ${session.adminId}, ${session.createdAt}, ${session.expiresAt})
        `;
      },
      async getByToken(token) {
        const rows = await sql`select * from admin_session where token = ${token}`;
        const r = rows[0] as unknown as AdminSessionRow | undefined;
        return r
          ? { token: r.token, adminId: r.admin_id, createdAt: iso(r.created_at), expiresAt: iso(r.expires_at) }
          : null;
      },
      async deleteByToken(token) {
        await sql`delete from admin_session where token = ${token}`;
      },
    },

    adminCredentials: {
      async setPasswordHash(adminId, hash) {
        await sql`
          insert into admin_credential (admin_id, hash) values (${adminId}, ${hash})
          on conflict (admin_id) do update set hash = excluded.hash
        `;
      },
      async getPasswordHash(adminId) {
        const rows = await sql`select hash from admin_credential where admin_id = ${adminId}`;
        return (rows[0] as { hash: string } | undefined)?.hash ?? null;
      },
    },
  };
}

// ── small row shapes + mappers used above ────────────────────────────

interface StatusRow {
  customer_id: string;
  lead_id: string;
  status: LeadStatus["status"];
  note: string | null;
  updated_at: string | Date;
}

interface HashtagRow {
  tag: string;
  is_active: boolean;
  last_scraped_at: string | Date | null;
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
  created_at: string | Date;
  expires_at: string | Date;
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
  created_at: string | Date;
}

const adminFromRow = (r: AdminRow): AdminUser => ({ id: r.id, email: r.email, createdAt: iso(r.created_at) });

interface AdminSessionRow {
  token: string;
  admin_id: string;
  created_at: string | Date;
  expires_at: string | Date;
}

const revealFromRow = (r: Record<string, unknown>): Reveal => ({
  id: r.id as string,
  customerId: r.customer_id as string,
  leadId: r.lead_id as string,
  tier: r.tier as Reveal["tier"],
  creditsSpent: r.credits_spent as number,
  revealedAt: iso(r.revealed_at as string),
});
