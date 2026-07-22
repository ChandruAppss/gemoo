/**
 * MODULE — country resolver (PRD §10).
 * Concern: turn profile signals into { country, confidence, source } —
 * 5 signals in strict priority order; NEVER silently guess (UNKNOWN is honest).
 * ⚠️ A phone prefix is NOT a location (the jackgemstonesmanufacturer gotcha):
 *    phone is the LAST signal and only ever LOW confidence.
 * Contract: resolveCountry(signals) → CountryResolution. Deps: none (pure).
 */
import type { CountryResolution, CountrySignals } from "@/contracts/pipeline";

const COUNTRY_NAMES: Record<string, string> = {
  thailand: "TH", india: "IN", usa: "US", "united states": "US", "u.s.a": "US",
  uk: "GB", "united kingdom": "GB", england: "GB", london: "GB",
  italy: "IT", milan: "IT", milano: "IT",
  kuwait: "KW", uae: "AE", dubai: "AE", "abu dhabi": "AE",
  "saudi arabia": "SA", qatar: "QA", bahrain: "BH", oman: "OM",
  pakistan: "PK", "sri lanka": "LK", china: "CN", "hong kong": "HK",
  japan: "JP", singapore: "SG", malaysia: "MY", indonesia: "ID",
  vietnam: "VN", myanmar: "MM", france: "FR", paris: "FR",
  germany: "DE", switzerland: "CH", spain: "ES", canada: "CA",
  australia: "AU", brazil: "BR", colombia: "CO", mexico: "MX",
  turkey: "TR", israel: "IL", kosovo: "XK", "new york": "US", nyc: "US",
  bangkok: "TH", "si racha": "TH", chanthaburi: "TH", jaipur: "IN",
  mumbai: "IN", delhi: "IN", surat: "IN", chennai: "IN", kolkata: "IN",
  bangalore: "IN", hyderabad: "IN", kanpur: "IN", kollam: "IN",
  vancouver: "CA", toronto: "CA", basel: "CH", geneva: "CH",
  "los angeles": "US", miami: "US", houston: "US", chicago: "US",
};

const CC_TLD: Record<string, string> = {
  th: "TH", in: "IN", it: "IT", uk: "GB", fr: "FR", de: "DE", es: "ES",
  ch: "CH", ca: "CA", au: "AU", br: "BR", mx: "MX", tr: "TR", il: "IL",
  jp: "JP", cn: "CN", hk: "HK", sg: "SG", my: "MY", id: "ID", vn: "VN",
  pk: "PK", lk: "LK", ae: "AE", sa: "SA", kw: "KW", qa: "QA", nz: "NZ",
};

/** longest prefixes first so +971 wins over +9 nonsense */
const PHONE_PREFIXES: Array<[string, string]> = [
  ["971", "AE"], ["965", "KW"], ["966", "SA"], ["974", "QA"], ["973", "BH"],
  ["968", "OM"], ["852", "HK"], ["886", "TW"], ["383", "XK"], ["94", "LK"],
  ["92", "PK"], ["91", "IN"], ["86", "CN"], ["81", "JP"], ["66", "TH"],
  ["65", "SG"], ["60", "MY"], ["62", "ID"], ["84", "VN"], ["49", "DE"],
  ["44", "GB"], ["39", "IT"], ["33", "FR"], ["41", "CH"], ["34", "ES"],
  ["61", "AU"], ["55", "BR"], ["52", "MX"], ["90", "TR"], ["972", "IL"],
  ["1", "US"],
];

function fromText(text: string): string | null {
  const lower = ` ${text.toLowerCase()} `;
  for (const [name, code] of Object.entries(COUNTRY_NAMES)) {
    if (lower.includes(name)) return code;
  }
  return null;
}

function fromFlagEmoji(text: string): string | null {
  // Two regional-indicator symbols form a flag; decode them to ISO alpha-2.
  const match = text.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u);
  if (!match) return null;
  const chars = Array.from(match[0]);
  const code = chars
    .map((c) => String.fromCharCode((c.codePointAt(0) as number) - 0x1f1e6 + 65))
    .join("");
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

function fromTld(website: string): string | null {
  const host = website.toLowerCase().replace(/^https?:\/\//, "").split(/[/?#]/)[0];
  const label = host.split(".").pop() ?? "";
  return CC_TLD[label] ?? null;
}

function fromPhone(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "").replace(/^00/, "+");
  const intl = digits.startsWith("+") ? digits.slice(1) : /^\d{11,}$/.test(digits) ? digits : null;
  if (!intl) return null;
  for (const [prefix, code] of PHONE_PREFIXES) {
    if (intl.startsWith(prefix)) return code;
  }
  return null;
}

export function resolveCountry(s: CountrySignals): CountryResolution {
  // 1. business address → HIGH
  if (s.addressCountry) {
    const code = fromText(s.addressCountry) ?? (/^[A-Za-z]{2}$/.test(s.addressCountry.trim()) ? s.addressCountry.trim().toUpperCase() : null);
    if (code) return { country: code, confidence: "high", source: "business_address" };
  }
  if (s.addressCity) {
    const code = fromText(s.addressCity);
    if (code) return { country: code, confidence: "high", source: "business_address" };
  }
  // 2. explicit city/country in bio → HIGH
  if (s.bio) {
    const code = fromText(s.bio);
    if (code) return { country: code, confidence: "high", source: "bio_city" };
  }
  // 3. flag emoji in bio → MEDIUM
  if (s.bio) {
    const code = fromFlagEmoji(s.bio);
    if (code) return { country: code, confidence: "medium", source: "flag_emoji" };
  }
  // 4. website ccTLD → LOW
  if (s.website) {
    const code = fromTld(s.website);
    if (code) return { country: code, confidence: "low", source: "tld" };
  }
  // 5. phone country code → LOW (⚠️ NOT a location)
  if (s.phone) {
    const code = fromPhone(s.phone);
    if (code) return { country: code, confidence: "low", source: "phone" };
  }
  return { country: null, confidence: "unknown", source: "none" };
}
