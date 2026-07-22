import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

// admin: list payments awaiting action (bank transfers to confirm, un-captured PayPal)
export async function GET(req: NextRequest) {
  const app = wire();
  const admin = await app.getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
  if (!admin) return NextResponse.json({ error: "admin_only" }, { status: 403 });
  const pending = await app.listPendingPayments();
  return NextResponse.json({ pending });
}
