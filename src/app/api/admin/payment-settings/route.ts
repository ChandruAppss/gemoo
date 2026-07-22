import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";
import type { PaymentSettingsPatch } from "@/contracts/payment";

// admin: save PayPal credentials + bank details (blank PayPal secret keeps the stored one)
export async function POST(req: NextRequest) {
  const app = wire();
  const admin = await app.getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!admin) return NextResponse.json({ ok: false, error: "admin_only" }, { status: 403 });
  const body = (await req.json()) as PaymentSettingsPatch;
  const result = await app.updatePaymentSettings(body);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
