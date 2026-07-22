import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

export async function POST(req: NextRequest) {
  const app = wire();
  const admin = await app.getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!admin) return NextResponse.json({ error: "admin_only" }, { status: 403 });
  const body = (await req.json()) as {
    leadsPerDay?: number;
    dailyBudgetCapUsd?: number;
    emailScraperEnabled?: boolean;
  };
  const result = await app.updateSettings(body);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
