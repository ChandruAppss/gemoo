import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE, SESSION_TTL_DAYS } from "@/contracts/auth";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { email?: string; password?: string };
  if (!body.email || !body.password) {
    return NextResponse.json({ ok: false, error: "email and password required" }, { status: 400 });
  }
  const result = await wire().registerCustomer(body.email, body.password);
  if (!result.ok) return NextResponse.json(result, { status: 400 });
  const res = NextResponse.json({ ok: true, customer: result.customer });
  res.cookies.set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 86400,
  });
  return res;
}
