/**
 * ADAPTER — environment reader.
 * Concern: the ONLY place process.env is read.
 * Implements: plain config object consumed by src/connect.ts.
 */
export interface Env {
  dataMode: "memory" | "supabase";
  /** Admin identity. Unset in dev → the dev admin below is seeded instead. */
  adminEmail: string | null;
  adminPassword: string | null;
  /** When set, the REAL Apify scraper runs (and spends). Unset → dev fixture. */
  apifyToken: string | null;
  cronSecret: string | null;
  supabaseUrl: string | null;
  supabaseServiceKey: string | null;
  stripeSecretKey: string | null;
  stripeWebhookSecret: string | null;
}

export function readEnv(): Env {
  const supabaseUrl = process.env.SUPABASE_URL ?? null;
  return {
    dataMode: process.env.DATA_MODE === "supabase" && supabaseUrl ? "supabase" : "memory",
    adminEmail: process.env.ADMIN_EMAIL ?? null,
    adminPassword: process.env.ADMIN_PASSWORD ?? null,
    apifyToken: process.env.APIFY_TOKEN ?? null,
    cronSecret: process.env.CRON_SECRET ?? null,
    supabaseUrl,
    supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? null,
    stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? null,
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? null,
  };
}
