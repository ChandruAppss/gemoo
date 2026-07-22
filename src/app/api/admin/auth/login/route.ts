import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_COOKIE_OPTIONS, ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

/**
 * APP EDGE — admin login. Sets the ADMIN cookie only; it never touches the
 * customer session, so signing in here does not sign you in as a customer.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json()) as { email?: string; password?: string };
  if (!body.email || !body.password) {
    return NextResponse.json({ ok: false, error: "email and password required" }, { status: 400 });
  }
  const result = await wire().loginAdmin(body.email, body.password);
  if (!result.ok) return NextResponse.json(result, { status: 401 });
  const res = NextResponse.json({ ok: true, admin: result.admin });
  res.cookies.set(ADMIN_SESSION_COOKIE, result.token, {
    ...ADMIN_COOKIE_OPTIONS,
    maxAge: result.ttlDays * 86400,
  });
  return res;
}
