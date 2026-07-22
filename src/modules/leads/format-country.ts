/**
 * MODULE — country, said in English.
 * Concern: turn the card's internal country fields into something a gem dealer
 * reads without a decoder. The board used to render `IN · high` — that is
 * `country` + `countryConfidence`, two internal fields, and "high" means
 * nothing to anyone outside this repo.
 * Contract: formatCountry(country, confidence, source) → CountryLabel. Pure.
 * Deps: none.
 */
import type { CountryConfidence, CountrySource } from "@/contracts/lead";
import type { CountryLabel } from "@/contracts/search";

/** The countries the fixtures + PRD actually cover. Unknown ISO → shown as-is. */
const COUNTRY_NAMES: Record<string, string> = {
  US: "United States", TH: "Thailand", IN: "India", GB: "United Kingdom",
  CH: "Switzerland", CA: "Canada", KW: "Kuwait", CN: "China", AU: "Australia",
  FR: "France", DE: "Germany", IT: "Italy", AE: "UAE", LK: "Sri Lanka",
  BR: "Brazil", CO: "Colombia", MM: "Myanmar", MG: "Madagascar", ZA: "South Africa",
};

/** Regional-indicator maths: "IN" → 🇮🇳. */
function flagOf(iso: string): string {
  if (!/^[A-Z]{2}$/.test(iso)) return "";
  return String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

const WHY: Record<CountrySource, string> = {
  business_address: "From their public business address",
  bio_city: "From the city in their bio",
  flag_emoji: "From the flag in their bio — a weak signal",
  tld: "From their website domain — a weak signal",
  phone: "From their phone number's country code",
  none: "",
};

/**
 * The hedge is NOT decoration. PRD: "Unknown means unknown — never a guess."
 * `CN · low` was cryptic but honest; rendering it as a flat "in China" reads as
 * fact and quietly breaks that promise. Confidence therefore lives in the WORDS,
 * not just in a tick a scanning eye will miss.
 */
const HEDGE: Record<CountryConfidence, (name: string) => string> = {
  high: (n) => n,
  medium: (n) => `likely ${n}`,
  low: (n) => `possibly ${n}`,
  unknown: (n) => `possibly ${n}`,
};

export function formatCountry(
  country: string | null,
  confidence: CountryConfidence,
  source: CountrySource,
): CountryLabel {
  if (!country) {
    return {
      text: "an unknown country",
      flag: "",
      verified: false,
      // saying "unknown" plainly is the product's promise — never invent one
      why: "We could not confirm a country, so we don't claim one",
    };
  }
  const iso = country.toUpperCase();
  const name = COUNTRY_NAMES[iso] ?? iso;
  return {
    text: HEDGE[confidence](name),
    flag: flagOf(iso),
    verified: confidence === "high",
    why: confidence === "high" ? WHY[source] : `${WHY[source]} — not confirmed, treat as a hint`,
  };
}
