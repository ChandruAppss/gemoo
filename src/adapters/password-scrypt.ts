/**
 * ADAPTER — password + token (node:crypto).
 * Concern: implement PasswordPort with scrypt (per-password random salt) and
 * cryptographically random session tokens. Replaced wholesale by Supabase
 * Auth later — behind the same port.
 */
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { PasswordPort } from "@/contracts/auth";

const KEYLEN = 64;

export function makeScryptPassword(): PasswordPort {
  return {
    hash(password) {
      const salt = randomBytes(16).toString("hex");
      const derived = scryptSync(password, salt, KEYLEN).toString("hex");
      return `scrypt:${salt}:${derived}`;
    },
    verify(password, stored) {
      const [scheme, salt, derived] = stored.split(":");
      if (scheme !== "scrypt" || !salt || !derived) return false;
      const candidate = scryptSync(password, salt, KEYLEN);
      const expected = Buffer.from(derived, "hex");
      return candidate.length === expected.length && timingSafeEqual(candidate, expected);
    },
    newToken() {
      return randomBytes(24).toString("hex");
    },
  };
}
