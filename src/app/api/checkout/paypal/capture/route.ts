import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";

/**
 * PayPal redirects the buyer's browser here after they approve, appending
 * ?token=<orderId>. We capture the order (which verifies payment WITH PayPal),
 * grant credits on success, then send them back to the dashboard. Safe as an
 * unauthenticated GET: capture only completes against a real approved PayPal
 * order, and the pending-payment record gates the grant to exactly once.
 */
export async function GET(req: NextRequest) {
  const app = wire();
  const orderId = req.nextUrl.searchParams.get("token");
  const base = req.nextUrl.origin;
  if (!orderId) return NextResponse.redirect(`${base}/dashboard?checkout=error`);

  const result = await app.capturePayPalOrder(orderId);
  if (!result.ok) return NextResponse.redirect(`${base}/dashboard?checkout=failed`);
  return NextResponse.redirect(`${base}/dashboard?checkout=success`);
}
