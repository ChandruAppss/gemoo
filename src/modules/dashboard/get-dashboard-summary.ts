/**
 * MODULE — dashboard summary orchestrator.
 * Concern: fetch a customer's data through the repos and hand it to the pure
 * summarizer. Keeps the connection file logic-free (repos + summarize injected).
 * Contract: makeGetDashboardSummary(deps) → getDashboardSummary(customerId) → DashboardSummary | null.
 * Deps: CustomerRepo, RevealRepo, StatusRepo, Now, and the pure summarize fn (injected).
 */
import type { Customer } from "@/contracts/customer";
import type { LeadStatus, Reveal } from "@/contracts/reveal";
import type { DashboardSummary } from "@/contracts/dashboard";
import type { CustomerRepo, Now, RevealRepo, StatusRepo } from "@/contracts/ports";

export function makeGetDashboardSummary(deps: {
  customers: CustomerRepo;
  reveals: RevealRepo;
  statuses: StatusRepo;
  now: Now;
  summarize: (input: {
    customer: Customer;
    reveals: Reveal[];
    statuses: LeadStatus[];
    today: string;
  }) => DashboardSummary;
}) {
  return async function getDashboardSummary(customerId: string): Promise<DashboardSummary | null> {
    const customer = await deps.customers.getById(customerId);
    if (!customer) return null;
    const [reveals, statuses] = await Promise.all([
      deps.reveals.listForCustomer(customerId),
      deps.statuses.listForCustomer(customerId),
    ]);
    return deps.summarize({ customer, reveals, statuses, today: deps.now().slice(0, 10) });
  };
}
