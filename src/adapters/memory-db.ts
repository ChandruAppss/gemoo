/**
 * ADAPTER — in-memory database.
 * Concern: implement every repo port from contracts/ports.ts against process
 * memory, seeded by src/connect.ts. Dev/demo/test persistence — the Supabase
 * adapter replaces it behind the SAME ports with zero module changes.
 */
import type { Lead } from "@/contracts/lead";
import type { Customer } from "@/contracts/customer";
import type { LeadStatus, LeadStatusValue, Reveal } from "@/contracts/reveal";
import type { LeadFilters } from "@/contracts/search";
import type { AdminSettings, CostEntry, HashtagRecord, StoneMention } from "@/contracts/pipeline";
import type { PaymentSettings, PendingPayment } from "@/contracts/payment";
import { DEFAULT_PAYMENT_SETTINGS } from "@/contracts/payment";
import type { LeadPage, RepoBundle } from "@/contracts/ports";
import type { Session } from "@/contracts/auth";
import type { AdminSession, AdminUser } from "@/contracts/admin-auth";
import type { ScrapeRun } from "@/contracts/scrape-run";

export type MemoryDb = RepoBundle;

export interface MemorySeed {
  leads: Lead[];
  customers: Customer[];
  admins: AdminUser[];
  hashtags: HashtagRecord[];
  settings: AdminSettings;
}

const TIER_RANK: Record<Lead["contactTier"], number> = { gold: 0, silver: 1, bronze: 2 };

export function makeMemoryDb(seed: MemorySeed): MemoryDb {
  const leads: Lead[] = seed.leads.map((l) => ({ ...l }));
  const customers: Customer[] = seed.customers.map((c) => ({ ...c }));
  const hashtags: HashtagRecord[] = seed.hashtags.map((h) => ({ ...h }));
  const admins: AdminUser[] = seed.admins.map((a) => ({ ...a }));
  const adminSessions = new Map<string, AdminSession>();
  const adminCredentials = new Map<string, string>();
  const scrapeRuns: ScrapeRun[] = [];
  const reveals: Reveal[] = [];
  const statuses: LeadStatus[] = [];
  const costs: CostEntry[] = [];
  const mentions: StoneMention[] = [];
  const sessions = new Map<string, Session>();
  const credentials = new Map<string, string>();
  let settings: AdminSettings = { ...seed.settings };
  // payment config starts empty/disabled — the admin fills in creds + bank details
  let paymentSettings: PaymentSettings = {
    paypal: { ...DEFAULT_PAYMENT_SETTINGS.paypal },
    bank: { ...DEFAULT_PAYMENT_SETTINGS.bank },
  };
  const payments: PendingPayment[] = [];
  let nextId = 1;

  const matches = (lead: Lead, f: LeadFilters): boolean => {
    if (f.tier && !f.tier.includes(lead.contactTier)) return false;
    if (f.type && !f.type.includes(lead.businessType)) return false;
    if (f.stone && !lead.stones.some((s) => s.includes(f.stone as string))) return false;
    if (f.country) {
      if (f.country === "UNKNOWN") {
        if (lead.country !== null) return false;
      } else if (lead.country !== f.country) return false;
    }
    if (f.q) {
      const q = f.q.toLowerCase();
      const hay = `${lead.igHandle} ${lead.businessName ?? ""} ${lead.bio}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  return {
    leads: {
      async search(filters): Promise<LeadPage> {
        const hits = leads
          .filter((l) => matches(l, filters))
          .sort(
            (a, b) =>
              TIER_RANK[a.contactTier] - TIER_RANK[b.contactTier] || b.followers - a.followers,
          );
        const start = (filters.page - 1) * filters.pageSize;
        return {
          leads: hits.slice(start, start + filters.pageSize),
          total: hits.length,
          page: filters.page,
          pageSize: filters.pageSize,
        };
      },
      async getById(id) {
        return leads.find((l) => l.id === id) ?? null;
      },
      async listHandles() {
        return leads.map((l) => l.igHandle);
      },
      async insertMany(newLeads) {
        const known = new Set(leads.map((l) => l.igHandle.toLowerCase()));
        const insertedIds: string[] = [];
        for (const l of newLeads) {
          if (known.has(l.igHandle.toLowerCase())) continue;
          known.add(l.igHandle.toLowerCase());
          leads.push({ ...l });
          insertedIds.push(l.id);
        }
        return insertedIds;
      },
      async countScrapedOn(date) {
        return leads.filter((l) => l.scrapedAt.startsWith(date)).length;
      },
    },

    customers: {
      async getById(id) {
        return customers.find((c) => c.id === id) ?? null;
      },
      async getByEmail(email) {
        return customers.find((c) => c.email === email) ?? null;
      },
      async create(customer) {
        customers.push({ ...customer });
        return { ...customer };
      },
      async adjustCredits(id, delta) {
        const c = customers.find((x) => x.id === id);
        if (!c) throw new Error(`customer ${id} not found`);
        c.credits += delta;
        return c.credits;
      },
      async setPlan(id, plan) {
        const c = customers.find((x) => x.id === id);
        if (c) c.plan = plan;
      },
    },

    reveals: {
      async create(reveal) {
        const full: Reveal = { ...reveal, id: `rev_${nextId++}` };
        reveals.push(full);
        return full;
      },
      async getById(id) {
        return reveals.find((r) => r.id === id) ?? null;
      },
      async findByCustomerAndLead(customerId, leadId) {
        return reveals.find((r) => r.customerId === customerId && r.leadId === leadId) ?? null;
      },
      async listForCustomer(customerId) {
        return reveals.filter((r) => r.customerId === customerId);
      },
    },


    statuses: {
      async set(customerId, leadId, status: LeadStatusValue, note) {
        const existing = statuses.find((s) => s.customerId === customerId && s.leadId === leadId);
        const updatedAt = new Date(0).toISOString(); // overwritten below; kept deterministic
        if (existing) {
          existing.status = status;
          existing.note = note;
          existing.updatedAt = updatedAt;
        } else {
          statuses.push({ customerId, leadId, status, note, updatedAt });
        }
      },
      async listForCustomer(customerId) {
        return statuses.filter((s) => s.customerId === customerId);
      },
    },

    hashtags: {
      async list() {
        return hashtags.map((h) => ({ ...h }));
      },
      async add(tag) {
        const existing = hashtags.find((h) => h.tag === tag);
        if (existing) return { ...existing };
        const record: HashtagRecord = { tag, isActive: true, lastScrapedAt: null, yieldPer100Posts: null };
        hashtags.push(record);
        return { ...record };
      },
      async setActive(tag, isActive) {
        const h = hashtags.find((x) => x.tag === tag);
        if (h) h.isActive = isActive;
      },
      async recordScrape(tag, scrapedAt, yieldPer100Posts) {
        const h = hashtags.find((x) => x.tag === tag);
        if (h) {
          h.lastScrapedAt = scrapedAt;
          h.yieldPer100Posts = yieldPer100Posts;
        }
      },
    },

    costs: {
      async log(entry) {
        costs.push({ ...entry });
      },
      async totalForDate(date) {
        return costs.filter((c) => c.date === date).reduce((sum, c) => sum + c.costUsd, 0);
      },
    },

    mentions: {
      async insertMany(items) {
        mentions.push(...items.map((m) => ({ ...m })));
        return items.length;
      },
    },

    settings: {
      async get() {
        return { ...settings };
      },
      async update(patch) {
        settings = { ...settings, ...patch };
        return { ...settings };
      },
    },

    paymentSettings: {
      async get() {
        return { paypal: { ...paymentSettings.paypal }, bank: { ...paymentSettings.bank } };
      },
      async save(next) {
        paymentSettings = { paypal: { ...next.paypal }, bank: { ...next.bank } };
        return { paypal: { ...paymentSettings.paypal }, bank: { ...paymentSettings.bank } };
      },
    },

    payments: {
      async create(payment) {
        const full: PendingPayment = { ...payment, id: `pay_${nextId++}` };
        payments.push(full);
        return { ...full };
      },
      async getById(id) {
        const p = payments.find((x) => x.id === id);
        return p ? { ...p } : null;
      },
      async getByReference(reference) {
        const p = payments.find((x) => x.reference === reference);
        return p ? { ...p } : null;
      },
      async listPending() {
        return payments.filter((p) => p.status === "pending").map((p) => ({ ...p }));
      },
      async markPaid(id, confirmedAt) {
        const p = payments.find((x) => x.id === id);
        if (p) {
          p.status = "paid";
          p.confirmedAt = confirmedAt;
        }
      },
    },

    sessions: {
      async create(session) {
        sessions.set(session.token, { ...session });
      },
      async getByToken(token) {
        return sessions.get(token) ?? null;
      },
      async deleteByToken(token) {
        sessions.delete(token);
      },
    },

    credentials: {
      async setPasswordHash(customerId, hash) {
        credentials.set(customerId, hash);
      },
      async getPasswordHash(customerId) {
        return credentials.get(customerId) ?? null;
      },
    },

    scrapeRuns: {
      async create(run) {
        const full: ScrapeRun = { ...run, id: `run_${nextId++}` };
        scrapeRuns.push(full);
        return full;
      },
      async list(limit) {
        return scrapeRuns.slice(-limit).reverse().map((r) => ({ ...r }));
      },
      async getById(id) {
        const r = scrapeRuns.find((x) => x.id === id);
        return r ? { ...r } : null;
      },
    },

    // ── admin identity — a store of its own, never joined to customers ──
    admins: {
      async getById(id) {
        return admins.find((a) => a.id === id) ?? null;
      },
      async getByEmail(email) {
        return admins.find((a) => a.email === email) ?? null;
      },
      async create(admin) {
        admins.push({ ...admin });
        return { ...admin };
      },
    },

    adminSessions: {
      async create(session) {
        adminSessions.set(session.token, { ...session });
      },
      async getByToken(token) {
        return adminSessions.get(token) ?? null;
      },
      async deleteByToken(token) {
        adminSessions.delete(token);
      },
    },

    adminCredentials: {
      async setPasswordHash(adminId, hash) {
        adminCredentials.set(adminId, hash);
      },
      async getPasswordHash(adminId) {
        return adminCredentials.get(adminId) ?? null;
      },
    },
  };
}
