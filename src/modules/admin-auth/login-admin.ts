/**
 * MODULE — admin login.
 * Concern: verify an ADMIN email+password and open an admin session. Mirrors
 * loginCustomer's shape but reads a different store entirely — an admin
 * credential can never be satisfied by a customer record, and vice versa.
 * One generic error for both unknown email and wrong password (no enumeration).
 * Contract: makeLoginAdmin(deps) → loginAdmin(email, password) → AdminLoginResult.
 * Deps: AdminRepo, AdminCredentialRepo, AdminSessionRepo, PasswordPort, Now.
 */
import {
  ADMIN_SESSION_TTL_DAYS,
  type AdminCredentialRepo,
  type AdminRepo,
  type AdminSessionRepo,
} from "@/contracts/admin-auth";
import type { PasswordPort } from "@/contracts/auth";
import type { Now } from "@/contracts/ports";

export type AdminLoginResult =
  | { ok: true; token: string; ttlDays: number; admin: { id: string; email: string } }
  | { ok: false; error: "wrong_credentials" };

export function makeLoginAdmin(deps: {
  admins: AdminRepo;
  adminCredentials: AdminCredentialRepo;
  adminSessions: AdminSessionRepo;
  password: PasswordPort;
  now: Now;
}) {
  return async function loginAdmin(rawEmail: string, password: string): Promise<AdminLoginResult> {
    const email = rawEmail.trim().toLowerCase();
    const admin = await deps.admins.getByEmail(email);
    if (!admin) return { ok: false, error: "wrong_credentials" };
    const hash = await deps.adminCredentials.getPasswordHash(admin.id);
    if (!hash || !deps.password.verify(password, hash)) {
      return { ok: false, error: "wrong_credentials" };
    }
    // No "remember me" for admin — the engine keys get a short session, always.
    const createdAt = deps.now();
    const token = deps.password.newToken();
    await deps.adminSessions.create({
      token,
      adminId: admin.id,
      createdAt,
      expiresAt: addDays(createdAt, ADMIN_SESSION_TTL_DAYS),
    });
    return { ok: true, token, ttlDays: ADMIN_SESSION_TTL_DAYS, admin: { id: admin.id, email } };
  };
}

function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 86400_000).toISOString();
}
