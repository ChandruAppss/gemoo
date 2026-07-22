import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";

// which payment methods the customer can use right now + bank details (NO secrets)
export async function GET(req: NextRequest) {
  const app = wire();
  const customer = await app.getCurrentCustomer(req.cookies.get(SESSION_COOKIE)?.value);
  if (!customer) return NextResponse.json({ error: "login_required" }, { status: 401 });
  const options = await app.getPaymentOptions();
  return NextResponse.json(options);
}
