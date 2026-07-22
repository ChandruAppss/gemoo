/**
 * MODULE — login (PRD F11).
 * Concern: verify email+password and open a session. One generic error for
 * both unknown email and wrong password (no account enumeration).
 * Contract: makeLoginCustomer(deps) → loginCustomer(email, password) → AuthResult-like.
 * Deps: CustomerRepo, CredentialRepo, SessionRepo, PasswordPort, Now (injected).
 */
import {
  SESSION_TTL_DAYS,
  SESSION_TTL_SHORT_DAYS,
  type CredentialRepo,
  type PasswordPort,
  type SessionRepo,
} from "@/contracts/auth";
import type { CustomerRepo, Now } from "@/contracts/ports";

export type LoginResult =
  | { ok: true; token: string; ttlDays: number; customer: { id: string; email: string } }
  | { ok: false; error: "wrong_credentials" };

export function makeLoginCustomer(deps: {
  customers: CustomerRepo;
  credentials: CredentialRepo;
  sessions: SessionRepo;
  password: PasswordPort;
  now: Now;
}) {
  return async function loginCustomer(
    rawEmail: string,
    password: string,
    remember = false,
  ): Promise<LoginResult> {
    const email = rawEmail.trim().toLowerCase();
    const customer = await deps.customers.getByEmail(email);
    if (!customer) return { ok: false, error: "wrong_credentials" };
    const hash = await deps.credentials.getPasswordHash(customer.id);
    if (!hash || !deps.password.verify(password, hash)) {
      return { ok: false, error: "wrong_credentials" };
    }
    // "Remember me" → a long session; otherwise a short one.
    const ttlDays = remember ? SESSION_TTL_DAYS : SESSION_TTL_SHORT_DAYS;
    const createdAt = deps.now();
    const token = deps.password.newToken();
    await deps.sessions.create({
      token,
      customerId: customer.id,
      createdAt,
      expiresAt: addDays(createdAt, ttlDays),
    });
    return { ok: true, token, ttlDays, customer: { id: customer.id, email } };
  };
}

function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 86400_000).toISOString();
}
