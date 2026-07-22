import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";

export async function POST(req: NextRequest) {
  const app = wire();
  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");
  const result = await app.handleBillingWebhook(rawBody, signature);
  return NextResponse.json(result);
}
