/**
 * ADAPTER — the REAL scraper, via Apify actors (production).
 * Concern: implement ScraperPort by calling three public Apify actors over the
 * REST API. Swapped in for makeFixtureScraper in src/connect.ts ONLY when
 * APIFY_TOKEN is set — so the fixture stays the default and nothing spends by
 * accident.
 *
 * Actors (all pay-per-event, cheap):
 *   1. apify/instagram-hashtag-scraper   — posts under a hashtag
 *   2. apify/instagram-profile-scraper   — full profile per handle
 *   3. maximedupre/website-emails-scraper — email from a website
 *
 * The deployed app cannot use the Apify MCP (that is an authoring-session tool);
 * it calls Apify's run-sync-get-dataset-items endpoint, which runs an actor and
 * returns its dataset in one request.
 *
 * ⚠️ THE ONE THING THAT NEEDS A REAL RUN TO CONFIRM: the field NAMES in each
 * actor's output are mapped below from Apify's documented schema, with
 * fallbacks. Actors occasionally rename a key; if a mapping comes back empty
 * after the first live run, fix it HERE — the map functions are the only place
 * raw actor JSON is read, so a rename is a one-line change and nothing else moves.
 */
import type { RawHashtagPost, RawProfile } from "@/contracts/pipeline";
import type { ScraperPort } from "@/contracts/ports";

const API = "https://api.apify.com/v2/acts";

// actor ids use "~" in the REST path, not "/"
const ACTOR = {
  hashtag: "apify~instagram-hashtag-scraper",
  emails: "maximedupre~website-emails-scraper",
};

/**
 * Which profile actor enriches each handle — selectable behind the SAME
 * ScraperPort. Each entry pairs the actor id with the input key it expects (the
 * actors disagree: `directUrls` vs `usernames` vs `profiles`). The output field
 * names differ too; mapProfile() below reads all of them via fallbacks.
 *
 * DEFAULT is `apify` (the api-scraper) — the old profile-scraper returned NO
 * business email/phone, so every lead came back Bronze. The default now returns
 * contacts and costs less.
 *
 *   apify   — apify/instagram-api-scraper (first-party, DEFAULT). ~$1.40/1k.
 *             `resultsType:"details"` returns Instagram's full API payload,
 *             incl. business contact fields.
 *   profile — apify/instagram-profile-scraper (first-party). ~$8.30/1k. Returns
 *             NO business email/phone (only an `about` join-date + country).
 *   figue   — figue/instagram-profile-scraper (third-party). ~$1.10/1k.
 *             business_email + business_phone_number + business_address_json.
 */
export type ProfileActorKey = "apify" | "profile" | "figue";

const DEFAULT_PROFILE_ACTOR: ProfileActorKey = "apify";

const PROFILE_ACTORS: Record<
  ProfileActorKey,
  { id: string; buildInput: (usernames: string[]) => Record<string, unknown> }
> = {
  apify: {
    id: "apify~instagram-api-scraper",
    // this actor takes profile URLs; "details" = profile metadata, resultsLimit 0
    // keeps it from also paying to scrape each profile's recent posts.
    buildInput: (usernames) => ({
      directUrls: usernames.map((u) => `https://www.instagram.com/${u}/`),
      resultsType: "details",
      resultsLimit: 0,
    }),
  },
  profile: {
    id: "apify~instagram-profile-scraper",
    buildInput: (usernames) => ({ usernames, includeAboutSection: true }),
  },
  figue: {
    id: "figue~instagram-profile-scraper",
    buildInput: (usernames) => ({ profiles: usernames }),
  },
};

function resolveProfileActor(key: string | null | undefined) {
  return key && key in PROFILE_ACTORS
    ? PROFILE_ACTORS[key as ProfileActorKey]
    : PROFILE_ACTORS[DEFAULT_PROFILE_ACTOR];
}

/** Hard ceilings so a misconfigured run can't quietly spend a fortune. */
const MAX_POSTS_PER_TAG = 60;
const MAX_PROFILES_PER_CALL = 100;
const MAX_URLS_PER_CALL = 100;

export interface ApifyConfig {
  token: string;
  /** Injected so this adapter stays testable without hitting the network. */
  fetchImpl?: typeof fetch;
  /** Which profile actor to use (APIFY_PROFILE_ACTOR). Unknown/unset → apify (api-scraper). */
  profileActor?: string | null;
}

export function makeApifyScraper(config: ApifyConfig): ScraperPort {
  const doFetch = config.fetchImpl ?? fetch;
  const profileActor = resolveProfileActor(config.profileActor);

  async function runActor<T = Record<string, unknown>>(
    actorId: string,
    input: Record<string, unknown>,
    maxItems: number,
  ): Promise<T[]> {
    const url = `${API}/${actorId}/run-sync-get-dataset-items?token=${encodeURIComponent(config.token)}&maxItems=${maxItems}`;
    const res = await doFetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Apify ${actorId} failed: ${res.status} ${body.slice(0, 200)}`);
    }
    return (await res.json()) as T[];
  }

  return {
    async fetchHashtagPosts(tag, limit) {
      const resultsLimit = Math.min(limit, MAX_POSTS_PER_TAG);
      const items = await runActor(
        ACTOR.hashtag,
        { hashtags: [stripHash(tag)], resultsType: "posts", resultsLimit },
        resultsLimit,
      );
      return items.map((raw) => mapPost(raw, stripHash(tag))).filter((p): p is RawHashtagPost => p !== null);
    },

    async fetchProfiles(handles) {
      const usernames = handles.slice(0, MAX_PROFILES_PER_CALL).map(stripHash);
      if (usernames.length === 0) return [];
      const items = await runActor(
        profileActor.id,
        profileActor.buildInput(usernames),
        usernames.length,
      );
      return items.map(mapProfile).filter((p): p is RawProfile => p !== null);
    },

    async scrapeWebsiteEmails(urls) {
      const out: Record<string, string | null> = {};
      for (const u of urls) out[u] = null; // default every requested url to "no email"
      const clean = urls.slice(0, MAX_URLS_PER_CALL).filter(Boolean);
      if (clean.length === 0) return out;
      // maxNbEmailsToScrape is a WHOLE-RUN cap, not per-site (Apify docs). The old
      // value of 1 meant a nightly job over N sites stopped after the FIRST email
      // and left every other lead with no contact — the bug that made every lead
      // Bronze. Budget one email per site so each site can contribute; the mapper
      // below keeps only the first email per seed, so over-fetch never leaks in.
      const items = await runActor(
        ACTOR.emails,
        { urls: clean.map((u) => ({ url: withProtocol(u) })), maxNbEmailsToScrape: clean.length },
        clean.length,
      );
      // the actor emits one row per email, tied to its seed url — first email wins
      for (const row of items) {
        const email = str(pick(row, "email", "emailAddress"));
        const seed = str(pick(row, "seed", "sourceUrl", "url", "startUrl"));
        if (!email || !seed) continue;
        const match = clean.find((u) => withProtocol(u) === seed || u === seed || seed.includes(hostOf(u)));
        if (match && !out[match]) out[match] = email;
      }
      return out;
    },
  };
}

/* ── mapping: raw actor JSON → our contract shapes ─────────────────────────
   The ONLY place actor field names are read. Keep every lookup fallback-tolerant. */

function mapPost(raw: Record<string, unknown>, hashtag: string): RawHashtagPost | null {
  const ownerHandle = str(pick(raw, "ownerUsername", "owner_username", "username"));
  if (!ownerHandle) return null;
  return {
    postId: str(pick(raw, "id", "shortCode", "shortcode", "pk")) ?? `${ownerHandle}-${Date.now()}`,
    hashtag,
    ownerHandle,
    // a post alone doesn't reveal business status — the profile scrape confirms.
    ownerIsBusiness: null,
    caption: str(pick(raw, "caption", "text")) ?? "",
    takenAt: str(pick(raw, "timestamp", "takenAt", "taken_at_timestamp")) ?? new Date().toISOString(),
  };
}

function mapProfile(raw: Record<string, unknown>): RawProfile | null {
  const igHandle = str(pick(raw, "username", "ownerUsername"));
  if (!igHandle) return null;
  const website = str(pick(raw, "externalUrl", "external_url", "website", "businessWebsite"));
  const rawWhatsapp = str(pick(raw, "whatsapp", "whatsappNumber"));
  return {
    igHandle,
    fullName: str(pick(raw, "fullName", "full_name")),
    businessName: str(pick(raw, "businessName", "business_name", "fullName", "full_name")),
    bio: str(pick(raw, "biography", "bio")) ?? "",
    followers: num(pick(raw, "followersCount", "followers", "edge_followed_by")),
    postsCount: numOrNull(pick(raw, "postsCount", "posts", "mediaCount")),
    isBusiness: bool(pick(raw, "isBusinessAccount", "is_business_account", "isBusiness")),
    businessCategory: str(pick(raw, "businessCategoryName", "categoryName", "category", "business_category_name", "category_name")),
    website,
    // the default actor's aboutSection gives a country; figue nests city+country
    // in business_address_json — read both, city from figue is a real signal.
    addressCity: str(pick(raw, "city", "addressCity")) ?? businessAddress(raw).city,
    addressCountry:
      str(pick(raw, "country", "addressCountry", "public_address_country")) ??
      countryFromAbout(raw) ??
      businessAddress(raw).country,
    publicPhone: str(pick(raw, "public_phone_number", "publicPhoneNumber", "phone", "business_phone_number", "businessPhone")),
    publicEmail: str(pick(raw, "public_email", "publicEmail", "email", "businessEmail", "business_email")),
    // wa.me links most often live in the bio/external url, not a field
    whatsapp: rawWhatsapp ?? waFromText(website) ?? waFromText(str(pick(raw, "biography", "bio"))),
  };
}

/* ── tiny helpers ───────────────────────────────────────────────────────── */

function pick(o: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) if (o[k] != null && o[k] !== "") return o[k];
  return undefined;
}
function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}
function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}
function numOrNull(v: unknown): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}
function bool(v: unknown): boolean {
  return v === true || v === "true";
}
function stripHash(tag: string): string {
  return tag.trim().replace(/^#/, "").replace(/^@/, "");
}
function withProtocol(u: string): string {
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}
function hostOf(u: string): string {
  try {
    return new URL(withProtocol(u)).host.replace(/^www\./, "");
  } catch {
    return u;
  }
}
function waFromText(v: string | null): string | null {
  if (!v) return null;
  const m = v.match(/wa\.me\/\d+|api\.whatsapp\.com\/send\?phone=\d+/i);
  return m ? m[0] : null;
}
/** The about-section is sometimes nested; look one level deep for a country. */
function countryFromAbout(raw: Record<string, unknown>): string | null {
  const about = raw["aboutData"] ?? raw["about"] ?? raw["accountInfo"];
  if (about && typeof about === "object") {
    return str((about as Record<string, unknown>)["country"]);
  }
  return null;
}

/**
 * figue's `business_address_json` — Instagram's structured business address,
 * arriving as either a JSON string or an object. Pull the human signals
 * (city_name, country_code/country) for country resolution; never throw.
 */
function businessAddress(raw: Record<string, unknown>): { city: string | null; country: string | null } {
  let addr = raw["business_address_json"] ?? raw["businessAddressJson"] ?? raw["business_address"];
  if (typeof addr === "string") {
    try {
      addr = JSON.parse(addr);
    } catch {
      return { city: null, country: null };
    }
  }
  if (!addr || typeof addr !== "object") return { city: null, country: null };
  const a = addr as Record<string, unknown>;
  return {
    city: str(pick(a, "city_name", "city")),
    country: str(pick(a, "country", "country_name", "country_code")),
  };
}
