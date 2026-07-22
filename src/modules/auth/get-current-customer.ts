/**
 * MODULE — session resolution.
 * Concern: opaque cookie token → the logged-in Customer (or null).
 * Expired sessions are deleted on sight.
 * Contract: makeGetCurrentCustomer(deps) → getCurrentCustomer(token) → Customer | null.
 * Deps: SessionRepo, CustomerRepo, Now (injected).
 */
import type { SessionRepo } from "@/contracts/auth";
import type { Customer } from "@/contracts/customer";
import type { CustomerRepo, Now } from "@/contracts/ports";

export function makeGetCurrentCustomer(deps: {
  sessions: SessionRepo;
  customers: CustomerRepo;
  now: Now;
}) {
  return async function getCurrentCustomer(token: string | null | undefined): Promise<Customer | null> {
    if (!token) return null;
    const session = await deps.sessions.getByToken(token);
    if (!session) return null;
    if (session.expiresAt <= deps.now()) {
      await deps.sessions.deleteByToken(token);
      return null;
    }
    return deps.customers.getById(session.customerId);
  };
}
