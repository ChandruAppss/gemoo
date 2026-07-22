import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";

export async function POST(req: NextRequest) {
  await wire().logoutCustomer(req.cookies.get(SESSION_COOKIE)?.value ?? null);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
