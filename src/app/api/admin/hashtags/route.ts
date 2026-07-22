import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";

/** Admin session ONLY — a customer session can never satisfy this. */
async function requireAdmin(req: NextRequest) {
  return wire().getCurrentAdmin(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}

export async function GET(req: NextRequest) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: "admin_only" }, { status: 403 });
  return NextResponse.json({ hashtags: await wire().listHashtags() });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: "admin_only" }, { status: 403 });
  const body = (await req.json()) as { tag?: string; isActive?: boolean };
  if (!body.tag) return NextResponse.json({ error: "tag required" }, { status: 400 });
  if (typeof body.isActive === "boolean") {
    await wire().setHashtagActive(body.tag, body.isActive);
    return NextResponse.json({ ok: true });
  }
  const result = await wire().addHashtag(body.tag);
  return NextResponse.json(result, { status: "error" in result ? 400 : 200 });
}
