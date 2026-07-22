/**
 * ADAPTER — scraper fixture (dev).
 * Concern: implement ScraperPort with canned data so the daily job can be
 * walked end-to-end without spending a cent. The production adapter calls the
 * three real actors (hashtag posts / profiles / website emails) behind the
 * SAME port — swapping it in is one line in src/connect.ts.
 */
import type { RawHashtagPost, RawProfile } from "@/contracts/pipeline";
import type { ScraperPort } from "@/contracts/ports";

const FIXTURE_POSTS: RawHashtagPost[] = [
  {
    postId: "p_9001",
    hashtag: "jewelrydesigner",
    ownerHandle: "aurora.bespoke.gems",
    ownerIsBusiness: true,
    caption: "New commission: 2ct teal sapphire and moss agate stack for a Bangkok bride 💍",
    takenAt: "2026-07-15T06:10:00.000Z",
  },
  {
    postId: "p_9002",
    hashtag: "jewelrydesigner",
    ownerHandle: "citrine.and.co",
    ownerIsBusiness: true,
    caption: "Citrine + welo opal drops back in stock. Wholesale enquiries open",
    takenAt: "2026-07-15T05:44:00.000Z",
  },
  {
    postId: "p_9003",
    hashtag: "customjewelry",
    ownerHandle: "mollyjewelryus",
    ownerIsBusiness: true,
    caption: "Moss agate moissanite ring, made to order",
    takenAt: "2026-07-15T04:02:00.000Z",
  },
];

const FIXTURE_PROFILES: Record<string, RawProfile> = {
  "aurora.bespoke.gems": {
    igHandle: "aurora.bespoke.gems",
    fullName: "Aurora Atelier",
    businessName: "Aurora Bespoke Gems",
    bio: "Bespoke sapphire commissions. Bangkok 🇹🇭 studio, worldwide shipping",
    followers: 2310,
    postsCount: 214,
    isBusiness: true,
    businessCategory: "Jewelry/Watches",
    website: "aurorabespoke.co.th",
    addressCity: "Bangkok",
    addressCountry: "Thailand",
    publicPhone: null,
    publicEmail: null,
    whatsapp: "wa.me/66812345678",
  },
  "citrine.and.co": {
    igHandle: "citrine.and.co",
    fullName: "Citrine & Co",
    businessName: "Citrine & Co",
    bio: "Small-batch citrine and opal jewellery. Wholesale welcome",
    followers: 987,
    postsCount: 156,
    isBusiness: true,
    businessCategory: "Retail Company",
    website: "citrineandco.com",
    addressCity: null,
    addressCountry: null,
    publicPhone: null,
    publicEmail: null,
    whatsapp: null,
  },
};

export function makeFixtureScraper(): ScraperPort {
  return {
    async fetchHashtagPosts(tag, limit) {
      return FIXTURE_POSTS.filter((p) => p.hashtag === tag).slice(0, limit);
    },
    async fetchProfiles(handles) {
      return handles
        .map((h) => FIXTURE_PROFILES[h])
        .filter((p): p is RawProfile => Boolean(p));
    },
    async scrapeWebsiteEmails(urls) {
      const out: Record<string, string | null> = {};
      for (const url of urls) {
        const host = url.replace(/^https?:\/\//, "").split("/")[0];
        out[url] = `info@${host}`;
      }
      return out;
    },
  };
}
