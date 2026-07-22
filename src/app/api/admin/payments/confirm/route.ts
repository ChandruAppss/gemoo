import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

// admin: confirm a bank transfer landed → grants the plan credits (idempotent)
export async function POST(req: NextRequest) {
  const app = wire();
  const admin = await app.getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!admin) return NextResponse.json({ ok: false, error: "admin_only" }, { status: 403 });
  const body = (await req.json()) as { paymentId?: string };
  if (!body.paymentId) return NextResponse.json({ ok: false, error: "paymentId required" }, { status: 400 });
  const result = await app.confirmBankPayment(body.paymentId);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
