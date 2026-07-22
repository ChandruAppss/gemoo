import { NextRequest, NextResponse } from "next/server";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";

/** Guest-friendly: browsing is free (Bronze proves the DB is real). */
export async function GET(req: NextRequest) {
  const app = wire();
  const customer = await app.getCurrentCustomer(req.cookies.get(SESSION_COOKIE)?.value);
  const query = Object.fromEntries(req.nextUrl.searchParams.entries());
  const [page, reveals] = await Promise.all([
    app.searchLeads(query),
    customer ? app.listReveals(customer.id) : Promise.resolve([]),
  ]);
  const cards = page.leads.map((lead) => {
    const reveal = reveals.find((r) => r.leadId === lead.id) ?? null;
    return app.buildLeadCard(lead, {
      revealed: !!reveal,
      revealId: reveal?.id ?? null,
    });
  });
  return NextResponse.json({
    cards,
    total: page.total,
    page: page.page,
    pageSize: page.pageSize,
    credits: customer?.credits ?? 0,
    loggedIn: !!customer,
  });
}
