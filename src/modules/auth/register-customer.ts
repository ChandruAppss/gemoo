/**
 * MODULE — register (PRD F11).
 * Concern: create an account (free plan, 3 credits) from email+password and
 * open a session. Never stores the password — only the hash via the port.
 * Contract: makeRegisterCustomer(deps) → registerCustomer(email, password) → AuthResult.
 * Deps: CustomerRepo, CredentialRepo, SessionRepo, PasswordPort, Now (injected).
 */
import { SESSION_TTL_DAYS, type CredentialRepo, type PasswordPort, type SessionRepo } from "@/contracts/auth";
import type { Customer } from "@/contracts/customer";
import type { CustomerRepo, Now } from "@/contracts/ports";

export type AuthResult =
  | { ok: true; token: string; customer: { id: string; email: string } }
  | { ok: false; error: "invalid_email" | "weak_password" | "email_taken" | "wrong_credentials" };

export function makeRegisterCustomer(deps: {
  customers: CustomerRepo;
  credentials: CredentialRepo;
  sessions: SessionRepo;
  password: PasswordPort;
  now: Now;
}) {
  return async function registerCustomer(rawEmail: string, password: string): Promise<AuthResult> {
    const email = rawEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: "invalid_email" };
    if (password.length < 8) return { ok: false, error: "weak_password" };
    if (await deps.customers.getByEmail(email)) return { ok: false, error: "email_taken" };

    const createdAt = deps.now();
    const customer: Customer = {
      id: `cust_${deps.password.newToken()}`,
      email,
      plan: "free",
      credits: 3, // PLANS.free.credits — free browsing + a taste of reveals
      createdAt,
    };
    await deps.customers.create(customer);
    await deps.credentials.setPasswordHash(customer.id, deps.password.hash(password));

    const token = deps.password.newToken();
    await deps.sessions.create({
      token,
      customerId: customer.id,
      createdAt,
      expiresAt: addDays(createdAt, SESSION_TTL_DAYS),
    });
    return { ok: true, token, customer: { id: customer.id, email } };
  };
}

function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 86400_000).toISOString();
}
