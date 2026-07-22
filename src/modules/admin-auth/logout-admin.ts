/**
 * MODULE — admin logout.
 * Concern: destroy the admin session server-side (the cookie is cleared by the
 * route edge). Idempotent — logging out twice is not an error.
 * Contract: makeLogoutAdmin(deps) → logoutAdmin(token) → void.
 * Deps: AdminSessionRepo (injected).
 */
import type { AdminSessionRepo } from "@/contracts/admin-auth";

export function makeLogoutAdmin(deps: { adminSessions: AdminSessionRepo }) {
  return async function logoutAdmin(token: string | null | undefined): Promise<void> {
    if (!token) return;
    await deps.adminSessions.deleteByToken(token);
  };
}
