/**
 * CONTRACT — auth shapes + ports.
 * Sessions are opaque tokens in an httpOnly cookie; passwords never leave
 * the password port. Supabase Auth later replaces the ADAPTERS behind these
 * ports — the modules and shapes stay identical.
 */

export interface Session {
  token: string;
  customerId: string;
  createdAt: string;
  expiresAt: string;
}

export const SESSION_TTL_DAYS = 30; // "Remember me" checked
export const SESSION_TTL_SHORT_DAYS = 1; // default (not remembered)
export const SESSION_COOKIE = "gl_session";

export interface SessionRepo {
  create(session: Session): Promise<void>;
  getByToken(token: string): Promise<Session | null>;
  deleteByToken(token: string): Promise<void>;
}

export interface CredentialRepo {
  setPasswordHash(customerId: string, hash: string): Promise<void>;
  getPasswordHash(customerId: string): Promise<string | null>;
}

/** Sync on purpose — scrypt in the adapter; deterministic + injectable in tests. */
export interface PasswordPort {
  hash(password: string): string;
  verify(password: string, hash: string): boolean;
  newToken(): string;
}
