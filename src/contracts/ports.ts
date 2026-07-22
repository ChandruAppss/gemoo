/**
 * CONTRACT — ports (dependency interfaces).
 * Modules DECLARE these; adapters IMPLEMENT them; src/connect.ts injects them.
 * This is how two files cooperate without ever importing each other.
 */
import type { Lead } from "./lead";
import type { Customer, PlanId } from "./customer";
import type { LeadStatus, LeadStatusValue, Reveal } from "./reveal";
import type { LeadFilters } from "./search";
import type {
  AdminSettings,
  CostEntry,
  HashtagRecord,
  RawHashtagPost,
  RawProfile,
  StoneMention,
} from "./pipeline";
import type { PayPalCreds, PaymentSettings, PendingPayment } from "./payment";

export interface LeadPage {
  leads: Lead[];
  total: number;
  page: number;
  pageSize: number;
}

export interface LeadRepo {
  search(filters: LeadFilters): Promise<LeadPage>;
  getById(id: string): Promise<Lead | null>;
  listHandles(): Promise<string[]>;
  /** Returns the ids ACTUALLY inserted — dupes are skipped, so this may be shorter than the input. */
  insertMany(leads: Lead[]): Promise<string[]>;
  countScrapedOn(date: string): Promise<number>;
}

export interface CustomerRepo {
  getById(id: string): Promise<Customer | null>;
  getByEmail(email: string): Promise<Customer | null>;
  create(customer: Customer): Promise<Customer>;
  /** Atomically add delta (may be negative); returns the new balance. */
  adjustCredits(id: string, delta: number): Promise<number>;
  setPlan(id: string, plan: PlanId): Promise<void>;
}

export interface RevealRepo {
  create(reveal: Omit<Reveal, "id">): Promise<Reveal>;
  getById(id: string): Promise<Reveal | null>;
  findByCustomerAndLead(customerId: string, leadId: string): Promise<Reveal | null>;
  listForCustomer(customerId: string): Promise<Reveal[]>;
}

export interface StatusRepo {
  set(customerId: string, leadId: string, status: LeadStatusValue, note: string | null): Promise<void>;
  listForCustomer(customerId: string): Promise<LeadStatus[]>;
}

export interface HashtagRepo {
  list(): Promise<HashtagRecord[]>;
  add(tag: string): Promise<HashtagRecord>;
  setActive(tag: string, isActive: boolean): Promise<void>;
  recordScrape(tag: string, scrapedAt: string, yieldPer100Posts: number): Promise<void>;
}

export interface CostRepo {
  log(entry: CostEntry): Promise<void>;
  totalForDate(date: string): Promise<number>;
}

/** Write-only BY DESIGN — mentions are aggregate market counts, never joined
    back to a buyer (3_Blueprint.md §141). A per-handle read is exactly the
    profiling the Blueprint rules out. */
export interface MentionRepo {
  insertMany(mentions: StoneMention[]): Promise<number>;
}

export interface SettingsRepo {
  get(): Promise<AdminSettings>;
  update(patch: Partial<AdminSettings>): Promise<AdminSettings>;
}

/** Client-facing name: "Google Maps Data"-style neutrality applies to client docs, not code. */
export interface ScraperPort {
  fetchHashtagPosts(tag: string, limit: number): Promise<RawHashtagPost[]>;
  fetchProfiles(handles: string[]): Promise<RawProfile[]>;
  /** website URL → first email found (or null) */
  scrapeWebsiteEmails(urls: string[]): Promise<Record<string, string | null>>;
}

export interface BillingEvent {
  type: "plan_purchased" | "topup_purchased" | "unknown";
  customerId: string | null;
  plan: PlanId | null;
  topupCredits: number | null;
}

export interface BillingPort {
  createCheckoutUrl(customerId: string, plan: PlanId): Promise<string>;
  parseWebhookEvent(rawBody: string, signature: string | null): Promise<BillingEvent>;
}

/**
 * PayPal Orders v2, spoken over REST. Credentials travel per-call (not baked at
 * construction) because the admin edits them at runtime in the DB — the adapter
 * stays stateless and inert until real creds arrive.
 */
export interface PayPalPort {
  createOrder(input: {
    creds: PayPalCreds;
    amountUsd: number;
    reference: string;
    returnUrl: string;
    cancelUrl: string;
    description: string;
  }): Promise<{ orderId: string; approveUrl: string }>;
  /** Captures an approved order. ok=false means PayPal did NOT complete it — never grant then. */
  captureOrder(input: { creds: PayPalCreds; orderId: string }): Promise<{ ok: boolean; amountUsd: number | null }>;
}

export interface PaymentSettingsRepo {
  get(): Promise<PaymentSettings>;
  save(settings: PaymentSettings): Promise<PaymentSettings>;
}

/** One upgrade attempt per row. Credits are granted exactly when a row goes pending → paid. */
export interface PaymentRepo {
  create(payment: Omit<PendingPayment, "id">): Promise<PendingPayment>;
  getById(id: string): Promise<PendingPayment | null>;
  getByReference(reference: string): Promise<PendingPayment | null>;
  listPending(): Promise<PendingPayment[]>;
  markPaid(id: string, confirmedAt: string): Promise<void>;
}

/** Injected clock so modules stay deterministic in tests. */
export type Now = () => string; // ISO timestamp

/** The full persistence surface — implemented by memory-db (dev) and supabase-db (prod). */
export interface RepoBundle {
  leads: LeadRepo;
  customers: CustomerRepo;
  reveals: RevealRepo;
  statuses: StatusRepo;
  hashtags: HashtagRepo;
  costs: CostRepo;
  mentions: MentionRepo;
  settings: SettingsRepo;
  paymentSettings: PaymentSettingsRepo;
  payments: PaymentRepo;
  sessions: import("./auth").SessionRepo;
  credentials: import("./auth").CredentialRepo;
  scrapeRuns: import("./scrape-run").ScrapeRunRepo;
  /** Separate identity — deliberately NOT reachable from a customer session. */
  admins: import("./admin-auth").AdminRepo;
  adminSessions: import("./admin-auth").AdminSessionRepo;
  adminCredentials: import("./admin-auth").AdminCredentialRepo;
}
