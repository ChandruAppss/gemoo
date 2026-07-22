import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

export async function GET(req: NextRequest) {
  const app = wire();
  const admin = await app.getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!admin) return NextResponse.json({ error: "admin_only" }, { status: 403 });
  const today = new Date().toISOString().slice(0, 10);
  const [stats, hashtags] = await Promise.all([app.getDailyStats(today), app.listHashtags()]);
  return NextResponse.json({ stats, hashtags });
}
