/**
 * MODULE — contact-tier computation (PRD F4, the pricing mechanic).
 * Concern: decide gold / silver / bronze from which contact fields exist.
 * Gold = a number you can message. Silver = email or website. Bronze = IG only.
 * Contract: computeTier(contact) → ContactTier. Deps: none (pure).
 */
import type { ContactTier } from "@/contracts/lead";

export function computeTier(contact: {
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
}): ContactTier {
  if (hasValue(contact.whatsapp) || hasValue(contact.phone)) return "gold";
  if (hasValue(contact.email) || hasValue(contact.website)) return "silver";
  return "bronze";
}

function hasValue(v: string | null): boolean {
  return typeof v === "string" && v.trim().length > 0;
}
