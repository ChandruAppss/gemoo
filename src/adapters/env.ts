/**
 * ADAPTER — environment reader.
 * Concern: the ONLY place process.env is read.
 * Implements: plain config object consumed by src/connect.ts.
 */
export interface Env {
  dataMode: "memory" | "supabase" | "postgres";
  /** Admin identity. Unset in dev → the dev admin below is seeded instead. */
  adminEmail: string | null;
  adminPassword: string | null;
  /** When set, the REAL Apify scraper runs (and spends). Unset → dev fixture. */
  apifyToken: string | null;
  /** Which profile actor enriches leads. Unset → "apify" (api-scraper: business
   *  email+phone, ~$1.40/1k). Override with "profile" (no contacts) or "figue".
   *  See scraper-apify.ts. */
  apifyProfileActor: string | null;
  cronSecret: string | null;
  supabaseUrl: string | null;
  supabaseServiceKey: string | null;
  /** Plain Postgres (Neon/Vercel Storage). Vercel's Neon integration injects this automatically. */
  databaseUrl: string | null;
  stripeSecretKey: string | null;
  stripeWebhookSecret: string | null;
}

export function readEnv(): Env {
  const supabaseUrl = process.env.SUPABASE_URL ?? null;
  const databaseUrl = process.env.DATABASE_URL ?? null;
  let dataMode: Env["dataMode"] = "memory";
  if (process.env.DATA_MODE === "supabase" && supabaseUrl) dataMode = "supabase";
  else if (process.env.DATA_MODE === "postgres" && databaseUrl) dataMode = "postgres";
  return {
    dataMode,
    adminEmail: process.env.ADMIN_EMAIL ?? null,
    adminPassword: process.env.ADMIN_PASSWORD ?? null,
    apifyToken: process.env.APIFY_TOKEN ?? null,
    apifyProfileActor: process.env.APIFY_PROFILE_ACTOR ?? null,
    cronSecret: process.env.CRON_SECRET ?? null,
    supabaseUrl,
    supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? null,
    databaseUrl,
    stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? null,
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? null,
  };
}
