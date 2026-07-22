import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

/** APP EDGE — scrape cost estimate (admin session only). GET ?posts=N → ScrapePlan. */
export async function GET(req: NextRequest) {
  const app = wire();
  const admin = await app.getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!admin) return NextResponse.json({ error: "admin_only" }, { status: 403 });

  const raw = Number(req.nextUrl.searchParams.get("posts") ?? "0");
  const posts = Number.isFinite(raw) ? Math.max(0, Math.min(10000, Math.floor(raw))) : 0;
  const plan = await app.getScrapePlan(posts);
  return NextResponse.json(plan);
}
