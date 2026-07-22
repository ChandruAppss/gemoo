import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";

export async function POST(req: NextRequest) {
  const app = wire();
  const customer = await app.getCurrentCustomer(req.cookies.get(SESSION_COOKIE)?.value);
  if (!customer) return NextResponse.json({ ok: false, error: "login_required" }, { status: 401 });
  const body = (await req.json()) as { leadId?: string };
  if (!body.leadId) return NextResponse.json({ ok: false, error: "leadId required" }, { status: 400 });
  const result = await app.revealLead(customer.id, body.leadId);
  return NextResponse.json(result, { status: result.ok ? 200 : 402 });
}
