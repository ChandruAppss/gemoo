/**
 * CONTRACT — lead board search, filters and the card shape (PRD F5–F7).
 * Filter order is a product decision: Contact tier → Type → Stone → Country.
 */
import type { BusinessType, ContactTier, CountryConfidence, CountrySource } from "./lead";

export interface LeadFilters {
  tier?: ContactTier[];
  type?: BusinessType[];
  stone?: string;
  country?: string; // ISO alpha-2 or "UNKNOWN"
  q?: string;
  page: number;
  pageSize: number;
}

export interface RevealedContact {
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
}

/** What the card shows BEFORE spending: which fields exist, never their values. */
export interface MaskedContact {
  hasWhatsapp: boolean;
  hasPhone: boolean;
  hasEmail: boolean;
  hasWebsite: boolean;
}

/** Country, already said in English. Shaped by modules/leads/format-country. */
export interface CountryLabel {
  text: string;
  flag: string;
  verified: boolean;
  why: string;
}

export interface LeadCard {
  id: string;
  igHandle: string; // Bronze value — always free, it's public
  businessName: string | null;
  /** Provenance — the hashtag we found them under. Null when unknown; never invented. */
  sourceHashtag: string | null;
  bioQuote: string; // visible — the conversion engine
  followers: number;
  businessType: BusinessType;
  stones: string[];
  country: string | null;
  countryConfidence: CountryConfidence;
  /** HOW we know the country — becomes "from their business address" on the card. */
  countrySource: CountrySource;
  /** Display-ready. The UI must never re-derive this from country/confidence:
      that's what leaked `IN · high` onto the board in the first place. */
  countryLabel: CountryLabel;
  tier: ContactTier;
  revealCost: number;
  revealed: boolean;
  revealId: string | null;
  contact: RevealedContact | null; // null until revealed
  masked: MaskedContact;
}
