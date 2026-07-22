/**
 * MODULE — thin CRM (PRD F10).
 * Concern: let a customer mark a lead new / contacted / won / dead with a note.
 * Contract: makeSetLeadStatus(deps) → setLeadStatus(customerId, leadId, status, note?) → {ok} | error.
 * Deps: StatusRepo, LeadRepo (injected).
 */
import type { LeadStatusValue } from "@/contracts/reveal";
import type { LeadRepo, StatusRepo } from "@/contracts/ports";

const VALID: LeadStatusValue[] = ["new", "contacted", "won", "dead"];

export type SetStatusResult = { ok: true } | { ok: false; error: "invalid_status" | "lead_not_found" };

export function makeSetLeadStatus(deps: { statuses: StatusRepo; leads: LeadRepo }) {
  return async function setLeadStatus(
    customerId: string,
    leadId: string,
    status: string,
    note?: string,
  ): Promise<SetStatusResult> {
    if (!VALID.includes(status as LeadStatusValue)) return { ok: false, error: "invalid_status" };
    const lead = await deps.leads.getById(leadId);
    if (!lead) return { ok: false, error: "lead_not_found" };
    await deps.statuses.set(customerId, leadId, status as LeadStatusValue, note?.trim().slice(0, 300) || null);
    return { ok: true };
  };
}
