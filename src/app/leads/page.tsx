/**
 * APP EDGE — the lead board at /leads. Guests browse free (Bronze proves the
 * DB is real); revealing requires a session.
 */
import { cookies } from "next/headers";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";
import { SiteHeader } from "../ui/site-header";
import { LeadBoard } from "../ui/lead-board";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const app = wire();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const customer = await app.getCurrentCustomer(token);
  const [page, reveals] = await Promise.all([
    app.searchLeads({}),
    customer ? app.listReveals(customer.id) : Promise.resolve([]),
  ]);
  const cards = page.leads.map((lead) => {
    const reveal = reveals.find((r) => r.leadId === lead.id) ?? null;
    return app.buildLeadCard(lead, {
      revealed: !!reveal,
      revealId: reveal?.id ?? null,
    });
  });
  return (
    <>
      <SiteHeader />
      <LeadBoard
        initialCards={cards}
        initialTotal={page.total}
        initialCredits={customer?.credits ?? 0}
        initialPlan={customer?.plan ?? "guest"}
        loggedIn={!!customer}
      />
    </>
  );
}
