import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";

// start a bank-transfer upgrade → returns the reference code + bank details to pay to
export async function POST(req: NextRequest) {
  const app = wire();
  const customer = await app.getCurrentCustomer(req.cookies.get(SESSION_COOKIE)?.value);
  if (!customer) return NextResponse.json({ ok: false, error: "login_required" }, { status: 401 });
  const body = (await req.json()) as { plan?: string };
  if (!body.plan) return NextResponse.json({ ok: false, error: "plan required" }, { status: 400 });
  const result = await app.createBankOrder({ customerId: customer.id, plan: body.plan });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
