/**
 * MODULE — reveal a contact (PRD F8 — monetization money path).
 * Concern: spend credits to unlock a contact. Bronze is free. Idempotent —
 * a lead already revealed by this customer is never charged twice.
 * Contract: makeRevealLead(deps) → revealLead(customerId, leadId) → RevealResult.
 * Deps: LeadRepo, CustomerRepo, RevealRepo, Now (injected).
 */
import { TIER_CREDIT_COST } from "@/contracts/reveal";
import type { CustomerRepo, LeadRepo, Now, RevealRepo } from "@/contracts/ports";
import type { RevealedContact } from "@/contracts/search";

export type RevealResult =
  | {
      ok: true;
      revealId: string | null;
      contact: RevealedContact;
      creditsSpent: number;
      balance: number;
    }
  | { ok: false; error: "lead_not_found" | "customer_not_found" | "insufficient_credits"; needed?: number; balance?: number };

export function makeRevealLead(deps: {
  leads: LeadRepo;
  customers: CustomerRepo;
  reveals: RevealRepo;
  now: Now;
}) {
  return async function revealLead(customerId: string, leadId: string): Promise<RevealResult> {
    const lead = await deps.leads.getById(leadId);
    if (!lead) return { ok: false, error: "lead_not_found" };
    const customer = await deps.customers.getById(customerId);
    if (!customer) return { ok: false, error: "customer_not_found" };

    const contact: RevealedContact = {
      whatsapp: lead.whatsapp,
      phone: lead.phone,
      email: lead.email,
      website: lead.website,
    };
    const cost = TIER_CREDIT_COST[lead.contactTier];

    // Bronze — free browsing proves the DB is real; nothing recorded.
    if (cost === 0) {
      return { ok: true, revealId: null, contact, creditsSpent: 0, balance: customer.credits };
    }

    // Idempotent: already revealed → return it again for free.
    const existing = await deps.reveals.findByCustomerAndLead(customerId, leadId);
    if (existing) {
      return { ok: true, revealId: existing.id, contact, creditsSpent: 0, balance: customer.credits };
    }

    if (customer.credits < cost) {
      return { ok: false, error: "insufficient_credits", needed: cost, balance: customer.credits };
    }

    const balance = await deps.customers.adjustCredits(customerId, -cost);
    const reveal = await deps.reveals.create({
      customerId,
      leadId,
      tier: lead.contactTier,
      creditsSpent: cost,
      revealedAt: deps.now(),
    });
    return { ok: true, revealId: reveal.id, contact, creditsSpent: cost, balance };
  };
}
