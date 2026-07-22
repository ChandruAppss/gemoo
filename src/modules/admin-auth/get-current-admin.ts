/**
 * MODULE — admin session resolution.
 * Concern: opaque admin cookie token → the logged-in AdminUser (or null).
 * Expired sessions are deleted on sight. This is the ONLY way to become an
 * admin in this app: there is no flag to check, no customer path in.
 * Contract: makeGetCurrentAdmin(deps) → getCurrentAdmin(token) → AdminUser | null.
 * Deps: AdminSessionRepo, AdminRepo, Now (injected).
 */
import type { AdminRepo, AdminSessionRepo, AdminUser } from "@/contracts/admin-auth";
import type { Now } from "@/contracts/ports";

export function makeGetCurrentAdmin(deps: {
  adminSessions: AdminSessionRepo;
  admins: AdminRepo;
  now: Now;
}) {
  return async function getCurrentAdmin(token: string | null | undefined): Promise<AdminUser | null> {
    if (!token) return null;
    const session = await deps.adminSessions.getByToken(token);
    if (!session) return null;
    if (session.expiresAt <= deps.now()) {
      await deps.adminSessions.deleteByToken(token);
      return null;
    }
    return deps.admins.getById(session.adminId);
  };
}
