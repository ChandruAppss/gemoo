import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { email?: string; password?: string; remember?: boolean };
  if (!body.email || !body.password) {
    return NextResponse.json({ ok: false, error: "email and password required" }, { status: 400 });
  }
  const result = await wire().loginCustomer(body.email, body.password, body.remember === true);
  if (!result.ok) return NextResponse.json(result, { status: 401 });
  const res = NextResponse.json({ ok: true, customer: result.customer });
  res.cookies.set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    // cookie lifetime matches the session TTL chosen by "Remember me"
    maxAge: result.ttlDays * 86400,
  });
  return res;
}
