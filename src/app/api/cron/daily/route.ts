import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

/**
 * Vercel Cron target (vercel.json). Also runnable by an admin from /admin.
 *
 * FAILS CLOSED. This used to read `cronSecret ? matches : true`, which meant an
 * unset CRON_SECRET made every anonymous caller "the cron" — a public URL that
 * spends the scraping budget. No secret configured now means bearer auth is
 * simply unavailable, and only a signed-in admin can pull the job by hand.
 */
export async function GET(req: NextRequest) {
  const app = wire();
  const bearerOk = app.env.cronSecret
    ? req.headers.get("authorization") === `Bearer ${app.env.cronSecret}`
    : false;
  const admin = await app.getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!bearerOk && !admin) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  // Who asked — so the run history shows a hand-pulled run vs the nightly cron.
  // ?posts=N lets an admin scrape an EXACT amount; the nightly cron omits it and uses the default.
  const rawPosts = req.nextUrl.searchParams.get("posts");
  const posts = rawPosts != null ? Math.max(1, Math.min(10000, Math.floor(Number(rawPosts) || 0))) : undefined;
  const summary = await app.runDailyJob(admin ? "manual" : "cron", posts);
  return NextResponse.json(summary);
}
