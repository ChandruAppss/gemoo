import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_COOKIE_OPTIONS, ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

/** APP EDGE — admin logout. Kills the admin session; the customer one is untouched. */
export async function POST(req: NextRequest) {
  await wire().logoutAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", { ...ADMIN_COOKIE_OPTIONS, maxAge: 0 });
  return res;
}
