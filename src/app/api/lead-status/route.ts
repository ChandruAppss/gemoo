import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";

export async function POST(req: NextRequest) {
  const app = wire();
  const customer = await app.getCurrentCustomer(req.cookies.get(SESSION_COOKIE)?.value);
  if (!customer) return NextResponse.json({ ok: false, error: "login_required" }, { status: 401 });
  const body = (await req.json()) as { leadId?: string; status?: string; note?: string };
  if (!body.leadId || !body.status) {
    return NextResponse.json({ ok: false, error: "leadId and status required" }, { status: 400 });
  }
  const result = await app.setLeadStatus(customer.id, body.leadId, body.status, body.note);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
