/**
 * ══════════════════════════════════════════════════════════════════
 *  THE CONNECTION FILE — the ONE empty composition root.
 *  Zero business logic lives here: only imports, construction with
 *  injected dependencies, and registration on the app object.
 *  No file imports a sibling; every dependency flows root → files.
 *
 *  Add a function    → create its module file + ONE line here.
 *  Edit a function   → edit only its file; contract stable → nothing else changes.
 *  Remove a function → delete its file + its ONE line here.
 * ══════════════════════════════════════════════════════════════════
 */

// ── contracts (shared shapes only) ──────────────────────────────────
import type { Lead } from "@/contracts/lead";
import type { ScrapePlan } from "@/contracts/scrape-plan";
import type { LeadCard } from "@/contracts/search";

// ── adapters (side-effect edges) ─────────────────────────────────────
import { readEnv } from "@/adapters/env";
import { makeMemoryDb } from "@/adapters/memory-db";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "@/adapters/memory-seed";
import { makeSupabaseDb } from "@/adapters/supabase-db";
import { makePostgresDb } from "@/adapters/postgres-db";
import { makeApifyScraper } from "@/adapters/scraper-apify";
import { makeDemoScraper } from "@/adapters/scraper-demo";
import { makeDevBilling } from "@/adapters/billing-dev";
import { makePayPalRest } from "@/adapters/paypal-rest";
import { makeScryptPassword } from "@/adapters/password-scrypt";

// ── modules (one file per function) ──────────────────────────────────
import { extractStones, buildMentions } from "@/modules/pipeline/extract-stones";
import { resolveCountry } from "@/modules/pipeline/resolve-country";
import { computeTier } from "@/modules/pipeline/compute-tier";
import { classifyBusinessType } from "@/modules/pipeline/classify-business-type";
import { filterNewHandles } from "@/modules/pipeline/dedupe";
import { canSpend } from "@/modules/pipeline/budget-guard";
import { makeRunDailyJob } from "@/modules/pipeline/run-daily-job";
import { makeSearchLeads } from "@/modules/leads/search-leads";
import { buildLeadCard, type RevealState } from "@/modules/leads/get-lead-card";
import { formatCountry } from "@/modules/leads/format-country";
import { makeRevealLead } from "@/modules/credits/reveal-lead";
import { makeGetBalance } from "@/modules/credits/get-balance";
import { makeCreateCheckout } from "@/modules/billing/create-checkout";
import { makeHandleBillingWebhook } from "@/modules/billing/handle-stripe-webhook";
import { makeGrantPlanCredits } from "@/modules/billing/grant-plan-credits";
import { makeGetPaymentOptions } from "@/modules/billing/get-payment-options";
import { makeCreatePayPalOrder } from "@/modules/billing/create-paypal-order";
import { makeCapturePayPalOrder } from "@/modules/billing/capture-paypal-order";
import { makeCreateBankOrder } from "@/modules/billing/create-bank-order";
import { makeConfirmBankPayment } from "@/modules/billing/confirm-bank-payment";
import { makeListPendingPayments } from "@/modules/billing/list-pending-payments";
import { makeUpdatePaymentSettings } from "@/modules/admin/update-payment-settings";
import { makeSetLeadStatus } from "@/modules/crm/set-lead-status";
import { makeManageHashtags } from "@/modules/admin/manage-hashtags";
import { makeGetDailyStats } from "@/modules/admin/get-daily-stats";
import { makeUpdateSettings } from "@/modules/admin/update-settings";
import { makeRegisterCustomer } from "@/modules/auth/register-customer";
import { makeLoginCustomer } from "@/modules/auth/login-customer";
import { makeLogoutCustomer } from "@/modules/auth/logout-customer";
import { makeGetCurrentCustomer } from "@/modules/auth/get-current-customer";
import { makeLoginAdmin } from "@/modules/admin-auth/login-admin";
import { makeLogoutAdmin } from "@/modules/admin-auth/logout-admin";
import { makeGetCurrentAdmin } from "@/modules/admin-auth/get-current-admin";
import { makeListScrapeRuns } from "@/modules/admin/list-scrape-runs";
import { makeGetScrapeRun } from "@/modules/admin/get-scrape-run";
import { estimateScrapeCost } from "@/modules/admin/estimate-scrape-cost";
import { summarizeDashboard } from "@/modules/dashboard/summarize-dashboard";
import { makeGetDashboardSummary } from "@/modules/dashboard/get-dashboard-summary";

export type App = ReturnType<typeof buildApp>;

/**
 * The one place the object graph is assembled.
 * Cached on globalThis because Next.js compiles each route into its own
 * bundle — a module-scope singleton would give every API route its own
 * in-memory DB (caught by the regression walk: a route couldn't see another's data).
 */
const APP_KEY = Symbol.for("gemleads.app");

export function wire(): App {
  const g = globalThis as { [APP_KEY]?: App };
  if (!g[APP_KEY]) g[APP_KEY] = buildApp();
  return g[APP_KEY];
}

function buildApp() {
  // construct adapters
  const env = readEnv();
  const now = () => new Date().toISOString(); // declared FIRST — the demo scraper needs it (a later `const now` is a TDZ)
  const db =
    env.dataMode === "supabase"
      ? makeSupabaseDb({ url: env.supabaseUrl as string, serviceRoleKey: env.supabaseServiceKey ?? "" })
      : env.dataMode === "postgres"
        ? makePostgresDb({ connectionString: env.databaseUrl as string })
        : makeMemoryDb({ leads: seedLeads, customers: seedCustomers, admins: seedAdmins, hashtags: seedHashtags, settings: seedSettings });
  // REAL Apify scraper when APIFY_TOKEN is set (spends); otherwise the FREE
  // generative demo scraper — mints fresh realistic buyers each run, no spend.
  const scraper = env.apifyToken
    ? makeApifyScraper({ token: env.apifyToken, profileActor: env.apifyProfileActor })
    : makeDemoScraper({ now });
  const billing = makeDevBilling();
  // PayPal REST — inert until the admin saves a client id/secret in payment settings.
  const paypal = makePayPalRest();
  // injected like `now`: a primitive edge (not business logic), kept out of the modules for testability.
  const genReference = () => "GEM-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const password = makeScryptPassword();

  // dev fixture bootstrap: seeded customer account gets a known password
  void db.credentials.setPasswordHash("dev-customer", password.hash("demo1234"));

  // admin credential: ADMIN_EMAIL/ADMIN_PASSWORD in production, dev seed otherwise.
  // A real deployment sets both and the dev admin below never exists.
  if (env.adminEmail && env.adminPassword) {
    const adminId = "env-admin";
    void db.admins.create({ id: adminId, email: env.adminEmail.trim().toLowerCase(), createdAt: now() });
    void db.adminCredentials.setPasswordHash(adminId, password.hash(env.adminPassword));
  } else {
    void db.adminCredentials.setPasswordHash("dev-admin", password.hash("admin1234"));
  }

  // construct modules with their declared dependencies
  const runDailyJob = makeRunDailyJob({
    leads: db.leads,
    scrapeRuns: db.scrapeRuns,
    hashtags: db.hashtags,
    costs: db.costs,
    mentions: db.mentions,
    settings: db.settings,
    scraper,
    now,
    stages: { extractStones, buildMentions, resolveCountry, computeTier, classifyBusinessType, filterNewHandles, canSpend },
  });
  const searchLeads = makeSearchLeads({ leads: db.leads });
  const revealLead = makeRevealLead({ leads: db.leads, customers: db.customers, reveals: db.reveals, now });
  const getBalance = makeGetBalance({ customers: db.customers });
  const createCheckout = makeCreateCheckout({ billing, customers: db.customers });
  // the ONE credit-granting step — Stripe/PayPal/bank all reuse it so value never drifts
  const grantPlanCredits = makeGrantPlanCredits({ customers: db.customers });
  const handleBillingWebhook = makeHandleBillingWebhook({ billing, customers: db.customers, grantPlanCredits });
  // payment methods (PayPal + bank) — admin-configured, customer-chosen
  const getPaymentOptions = makeGetPaymentOptions({ paymentSettings: db.paymentSettings });
  const createPayPalOrder = makeCreatePayPalOrder({ paypal, paymentSettings: db.paymentSettings, customers: db.customers, payments: db.payments, now });
  const capturePayPalOrder = makeCapturePayPalOrder({ paypal, paymentSettings: db.paymentSettings, payments: db.payments, grantPlanCredits, now });
  const createBankOrder = makeCreateBankOrder({ paymentSettings: db.paymentSettings, customers: db.customers, payments: db.payments, now, genReference });
  const confirmBankPayment = makeConfirmBankPayment({ payments: db.payments, grantPlanCredits, now });
  const listPendingPayments = makeListPendingPayments({ payments: db.payments });
  const updatePaymentSettings = makeUpdatePaymentSettings({ paymentSettings: db.paymentSettings });
  const setLeadStatus = makeSetLeadStatus({ statuses: db.statuses, leads: db.leads });
  const { listHashtags, addHashtag, setHashtagActive } = makeManageHashtags({ hashtags: db.hashtags });
  const getDailyStats = makeGetDailyStats({ leads: db.leads, costs: db.costs, settings: db.settings });
  const getDashboardSummary = makeGetDashboardSummary({
    customers: db.customers,
    reveals: db.reveals,
    statuses: db.statuses,
    now,
    summarize: summarizeDashboard,
  });
  const updateSettings = makeUpdateSettings({ settings: db.settings });
  const registerCustomer = makeRegisterCustomer({ customers: db.customers, credentials: db.credentials, sessions: db.sessions, password, now });
  const loginCustomer = makeLoginCustomer({ customers: db.customers, credentials: db.credentials, sessions: db.sessions, password, now });
  const logoutCustomer = makeLogoutCustomer({ sessions: db.sessions });
  const getCurrentCustomer = makeGetCurrentCustomer({ sessions: db.sessions, customers: db.customers, now });
  const loginAdmin = makeLoginAdmin({ admins: db.admins, adminCredentials: db.adminCredentials, adminSessions: db.adminSessions, password, now });
  const logoutAdmin = makeLogoutAdmin({ adminSessions: db.adminSessions });
  const getCurrentAdmin = makeGetCurrentAdmin({ adminSessions: db.adminSessions, admins: db.admins, now });
  const listScrapeRuns = makeListScrapeRuns({ scrapeRuns: db.scrapeRuns });
  const getScrapeRun = makeGetScrapeRun({ scrapeRuns: db.scrapeRuns, leads: db.leads });
  // scrape planner: reads DB total + active-hashtag yields, defers the maths to the pure module
  const getScrapePlan = async (postsToScrape: number): Promise<ScrapePlan> => {
    const [page, tags, settings] = await Promise.all([
      searchLeads({ page: "1", pageSize: "1" }),
      db.hashtags.list(),
      db.settings.get(),
    ]);
    const active = tags.filter((t) => t.isActive);
    const yields = active.map((t) => t.yieldPer100Posts).filter((y): y is number => y != null);
    const avgYield = yields.length > 0 ? yields.reduce((a, b) => a + b, 0) / yields.length : 0;
    return estimateScrapeCost({
      postsToScrape,
      dbTotalLeads: page.total,
      avgYieldPer100Posts: avgYield,
      emailScraperEnabled: settings.emailScraperEnabled,
    });
  };

  // registration — the app surface the routes/UI consume
  return {
    env,
    registerCustomer,
    loginCustomer,
    logoutCustomer,
    getCurrentCustomer,
    loginAdmin,
    logoutAdmin,
    getCurrentAdmin,
    listScrapeRuns,
    getScrapeRun,
    getScrapePlan,
    searchLeads,
    getLeadById: (id: string) => db.leads.getById(id),
    buildLeadCard: (lead: Lead, reveal: RevealState): LeadCard => buildLeadCard(lead, reveal, { formatCountry }),
    listReveals: (customerId: string) => db.reveals.listForCustomer(customerId),
    listStatuses: (customerId: string) => db.statuses.listForCustomer(customerId),
    getDashboardSummary,
    revealLead,
    getBalance,
    createCheckout,
    handleBillingWebhook,
    getPaymentOptions,
    createPayPalOrder,
    capturePayPalOrder,
    createBankOrder,
    confirmBankPayment,
    listPendingPayments,
    updatePaymentSettings,
    // raw settings incl. secret — SERVER-ONLY (admin page reads it, then sanitizes before sending to the client)
    getPaymentSettings: () => db.paymentSettings.get(),
    setLeadStatus,
    runDailyJob,
    listHashtags,
    addHashtag,
    setHashtagActive,
    getDailyStats,
    getSettings: () => db.settings.get(),
    updateSettings,
  };
}
