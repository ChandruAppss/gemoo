/**
 * CONTRACT — Lead shapes (PRD §9).
 * The only coupling between pipeline, board, credits and adapters.
 */

export type ContactTier = "gold" | "silver" | "bronze";

export type BusinessType =
  | "wholesaler"
  | "custom_jeweler"
  | "manufacturer"
  | "retailer"
  | "designer"
  | "marketplace"
  | "unknown";

export type CountryConfidence = "high" | "medium" | "low" | "unknown";

export type CountrySource =
  | "business_address"
  | "bio_city"
  | "flag_emoji"
  | "tld"
  | "phone"
  | "none";

export interface Lead {
  id: string;
  /** UNIQUE dedupe key — never re-scrape a handle you already hold. */
  igHandle: string;
  businessName: string | null;
  fullName: string | null;
  bio: string;
  followers: number;
  postsCount: number | null;
  isBusiness: boolean;
  businessCategory: string | null;
  businessType: BusinessType;
  /** parsed from bio: emerald, sapphire, ruby, … */
  stones: string[];

  // contact (populated by pipeline stages 2+3)
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  /** COMPUTED — gold | silver | bronze */
  contactTier: ContactTier;

  // country (stage 4) — never silently guessed; UNKNOWN is honest
  country: string | null; // ISO alpha-2, e.g. "TH"
  countryConfidence: CountryConfidence;
  countrySource: CountrySource;

  // provenance
  sourceHashtag: string | null;
  scrapedAt: string;
  enrichedAt: string | null;
  emailScrapedAt: string | null;
}
