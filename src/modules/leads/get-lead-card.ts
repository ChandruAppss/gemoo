/**
 * MODULE — lead card shaping (PRD F7, the conversion engine).
 * Concern: shape one Lead for display — bio quote VISIBLE, contact BLURRED,
 * tier badge + which-fields-exist shown BEFORE spending. IG handle always free (Bronze).
 * Contract: buildLeadCard(lead, revealState) → LeadCard. Deps: none (pure).
 */
import type { Lead } from "@/contracts/lead";
import { TIER_CREDIT_COST } from "@/contracts/reveal";
import type { CountryLabel, LeadCard } from "@/contracts/search";

export interface RevealState {
  revealed: boolean;
  revealId: string | null;
}

/** Injected by connect.ts — a module never imports a sibling module. */
export interface CardDeps {
  formatCountry(
    country: string | null,
    confidence: Lead["countryConfidence"],
    source: Lead["countrySource"],
  ): CountryLabel;
}

export function buildLeadCard(lead: Lead, reveal: RevealState, deps: CardDeps): LeadCard {
  const unlocked = reveal.revealed || lead.contactTier === "bronze";
  return {
    id: lead.id,
    igHandle: lead.igHandle,
    businessName: lead.businessName,
    sourceHashtag: lead.sourceHashtag,
    bioQuote: quote(lead.bio),
    followers: lead.followers,
    businessType: lead.businessType,
    stones: lead.stones,
    country: lead.country,
    countryConfidence: lead.countryConfidence,
    countrySource: lead.countrySource,
    countryLabel: deps.formatCountry(lead.country, lead.countryConfidence, lead.countrySource),
    tier: lead.contactTier,
    revealCost: TIER_CREDIT_COST[lead.contactTier],
    revealed: unlocked,
    revealId: reveal.revealId,
    contact: unlocked
      ? { whatsapp: lead.whatsapp, phone: lead.phone, email: lead.email, website: lead.website }
      : null,
    masked: {
      hasWhatsapp: !!lead.whatsapp,
      hasPhone: !!lead.phone,
      hasEmail: !!lead.email,
      hasWebsite: !!lead.website,
    },
  };
}

function quote(bio: string): string {
  const clean = bio.replace(/\s+/g, " ").trim();
  return clean.length > 160 ? `${clean.slice(0, 157)}…` : clean;
}
