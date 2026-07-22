/**
 * MODULE — logout.
 * Concern: destroy one session token.
 * Contract: makeLogoutCustomer(deps) → logoutCustomer(token) → {ok:true}.
 * Deps: SessionRepo (injected).
 */
import type { SessionRepo } from "@/contracts/auth";

export function makeLogoutCustomer(deps: { sessions: SessionRepo }) {
  return async function logoutCustomer(token: string | null): Promise<{ ok: true }> {
    if (token) await deps.sessions.deleteByToken(token);
    return { ok: true };
  };
}
