/**
 * ADAPTER — generative demo scraper (the FREE default).
 * Concern: implement ScraperPort so every "Run daily job" produces a fresh
 * batch of realistic, UNIQUE gem-buyer leads that flow through the whole
 * pipeline and land on the customer board — with no API key and no spend.
 *
 * Why this exists: the old scraper-fixture returns 3 static posts, so after the
 * first run dedupe filters everything and every later run reports "0 new leads"
 * — which read as "the scraper is broken." This one mints new handles each call.
 *
 * ⚠️ EVERY helper is declared BEFORE makeDemoScraper. A helper declared AFTER it
 * (even a hoisted function declaration) gets reordered by SWC's production
 * minifier into a temporal-dead-zone ReferenceError ("Cannot access X before
 * initialization") that passes `next build` but 500s at runtime. Keep them above.
 */
import type { RawHashtagPost, RawProfile } from "@/contracts/pipeline";
import type { Now, ScraperPort } from "@/contracts/ports";

const NAMES = [
  "Aurora", "Celeste", "Meridian", "Verdant", "Lumiere", "Solstice", "Halcyon",
  "Marigold", "Obsidian", "Seraphine", "Cinder", "Vermeil", "Auric", "Indigo",
  "Peregrine", "Marlowe", "Cordova", "Thistle", "Belmont", "Yara", "Kestrel",
];
const DESCRIPTOR = ["Bespoke", "Heritage", "Artisan", "Colombian", "Luxe", "Vintage", "Royal", "Grand", "Prime", "Trade", "Fine", "Rare"];
const SUFFIX = ["Atelier", "Gems", "and Co", "Jewels", "Studio", "Bijoux", "Stones", "House", "Collective", "Lapidary"];
const STONES = ["emerald", "sapphire", "ruby", "moss agate", "welo opal", "tanzanite", "spinel", "morganite", "paraiba tourmaline", "moonstone", "aquamarine", "pearl", "lab diamond"];
const TRADE = [
  { word: "wholesale supplier", cat: "Jewelry Wholesaler" },
  { word: "bespoke commissions", cat: "Custom Jewelry" },
  { word: "small-batch designer", cat: "Jewelry Designer" },
  { word: "gemstone manufacturer", cat: "Jewelry Manufacturer" },
  { word: "boutique jeweller", cat: "Jewelry/Watches" },
  { word: "B2B reseller", cat: "Jewelry Wholesaler" },
];
const PLACES: Array<{ city: string | null; country: string | null; flag: string }> = [
  { city: "Bangkok", country: "Thailand", flag: "🇹🇭" },
  { city: "Jaipur", country: "India", flag: "🇮🇳" },
  { city: "Bogota", country: "Colombia", flag: "🇨🇴" },
  { city: "New York", country: "United States", flag: "🇺🇸" },
  { city: "Antwerp", country: "Belgium", flag: "🇧🇪" },
  { city: "Dubai", country: "UAE", flag: "🇦🇪" },
  { city: "Colombo", country: "Sri Lanka", flag: "🇱🇰" },
  { city: null, country: null, flag: "" }, // some buyers give no location — stays honestly UNKNOWN
];

const POSTS_PER_TAG = 50; // per-call cap; the job controls the real total via its budget

/** Deterministic pseudo-random from a seed string — reproducible per run. */
function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function pick<T>(arr: T[], r: number): T {
  return arr[Math.floor(r * arr.length) % arr.length];
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function makeDemoScraper(deps: { now: Now }): ScraperPort {
  // persists across runs within a server session (the adapter is built once in
  // wire()), so each run's handles are unique and survive dedupe.
  let batch = 0;
  const profiles = new Map<string, RawProfile>();

  function mint(tag: string, i: number): RawProfile {
    const seed = `${tag}-${batch}-${i}`;
    const r = (n: number) => hash(`${seed}-${n}`);
    const name = pick(NAMES, r(1));
    const descriptor = pick(DESCRIPTOR, r(12));
    const suffix = pick(SUFFIX, r(2));
    const stone = pick(STONES, r(3));
    // offset the second pick so it can't land on the same stone ("emerald and emerald")
    const stone2 = STONES[(STONES.indexOf(stone) + 1 + Math.floor(r(9) * (STONES.length - 1))) % STONES.length];
    const trade = pick(TRADE, r(4));
    const place = pick(PLACES, r(5));
    const followers = 300 + Math.floor(r(6) * 40000);
    // name + descriptor + suffix ≈ 2,500 combos, so visible dupes are rare
    const businessName = `${name} ${descriptor} ${suffix}`;
    const slug = `${name}${descriptor}${suffix}`.replace(/[^a-z]/gi, "").toLowerCase();
    const handle = `${name.toLowerCase()}.${descriptor.toLowerCase()}.b${batch}${i}`;
    const domain = `${slug}.com`;

    // contact spread → tier spread: gold (whatsapp) / silver (email or web) / bronze
    const bucket = r(7);
    const hasWhatsapp = bucket < 0.4;
    const hasEmail = !hasWhatsapp && bucket < 0.6;
    const hasWebsite = !hasWhatsapp && bucket < 0.85;
    const phone = `${10 + Math.floor(r(8) * 89)}${Math.floor(r(11) * 1000000000)}`;

    const loc = place.city ? ` ${place.city} ${place.flag} studio.` : "";
    const contactLine = hasWhatsapp ? "WhatsApp us for the trade list." : "Wholesale enquiries welcome.";
    const bio = `${cap(trade.word)} of ${stone} and ${stone2}.${loc} ${contactLine}`;

    return {
      igHandle: handle,
      fullName: businessName,
      businessName,
      bio,
      followers,
      postsCount: 40 + Math.floor(r(10) * 900),
      isBusiness: true,
      businessCategory: trade.cat,
      website: hasWebsite ? domain : null,
      addressCity: place.city,
      addressCountry: place.country,
      publicPhone: null,
      publicEmail: hasEmail ? `hello@${domain}` : null,
      whatsapp: hasWhatsapp ? `wa.me/${phone}` : null,
    };
  }

  return {
    async fetchHashtagPosts(tag, limit) {
      batch += 1;
      const n = Math.min(limit, POSTS_PER_TAG);
      const posts: RawHashtagPost[] = [];
      for (let i = 0; i < n; i++) {
        const p = mint(tag, i);
        profiles.set(p.igHandle, p);
        const stoneInBio = p.bio.match(/of ([a-z ]+) and/);
        posts.push({
          postId: `demo_${batch}_${i}`,
          hashtag: tag,
          ownerHandle: p.igHandle,
          ownerIsBusiness: true,
          caption: `New ${stoneInBio ? stoneInBio[1] : "gemstone"} lot just landed 💎 #${tag}`,
          takenAt: deps.now(),
        });
      }
      return posts;
    },

    async fetchProfiles(handles) {
      return handles.map((h) => profiles.get(h)).filter((p): p is RawProfile => p !== undefined);
    },

    async scrapeWebsiteEmails(urls) {
      const out: Record<string, string | null> = {};
      for (const u of urls) {
        // ~60% of scraped sites yield an email — mirrors the real 17%→57% lift
        out[u] = hash(`email-${u}`) < 0.6 ? `contact@${u.replace(/^https?:\/\//, "")}` : null;
      }
      return out;
    },
  };
}
