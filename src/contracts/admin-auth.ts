/**
 * CONTRACT — admin identity, kept deliberately separate from Customer.
 * An admin is NOT a customer with a flag: different table, different session,
 * different cookie. A customer session can never satisfy an admin gate, and
 * there is exactly one way to be an admin — being in the admin store.
 * Supabase Auth later replaces the ADAPTERS behind these ports; shapes stay.
 */

export interface AdminUser {
  id: string;
  email: string;
  createdAt: string;
}

export interface AdminSession {
  token: string;
  adminId: string;
  createdAt: string;
  expiresAt: string;
}

/** Shorter than a customer session on purpose — admin holds the engine keys. */
export const ADMIN_SESSION_TTL_DAYS = 1;
export const ADMIN_SESSION_COOKIE = "gl_admin_session";

/**
 * THE admin cookie policy — the ONE place it is defined. The login + logout
 * routes both spread this so it can never drift between them.
 *
 * ⚠️ sameSite MUST be "lax", never "strict". A Strict cookie is WITHHELD by the
 * browser on the top-level navigation right after login, so /admin sees no
 * cookie and bounces back to /admin/login — the "can't log in" loop the user
 * hit twice. Lax still blocks CSRF on cross-site POST/subresource requests while
 * letting the post-login navigation carry the cookie. The customer cookie is
 * lax for the same reason. DO NOT change this to strict.
 */
export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
} as const;

export interface AdminRepo {
  getById(id: string): Promise<AdminUser | null>;
  getByEmail(email: string): Promise<AdminUser | null>;
  create(admin: AdminUser): Promise<AdminUser>;
}

export interface AdminSessionRepo {
  create(session: AdminSession): Promise<void>;
  getByToken(token: string): Promise<AdminSession | null>;
  deleteByToken(token: string): Promise<void>;
}

export interface AdminCredentialRepo {
  setPasswordHash(adminId: string, hash: string): Promise<void>;
  getPasswordHash(adminId: string): Promise<string | null>;
}
