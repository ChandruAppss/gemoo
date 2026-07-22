/**
 * ADAPTER — dev seed data.
 * Concern: realistic fixture rows (taken from the measured 109-lead probe,
 * ../2_Data_Probe_109_Buyers.csv) so the app runs and money paths can be
 * walked with zero external services. Data only — no behavior.
 */
import type { Lead } from "@/contracts/lead";
import type { Customer } from "@/contracts/customer";
import type { AdminUser } from "@/contracts/admin-auth";
import type { AdminSettings, HashtagRecord } from "@/contracts/pipeline";

const T = "2026-07-14T09:00:00.000Z";

function lead(partial: Partial<Lead> & Pick<Lead, "igHandle" | "bio" | "followers" | "contactTier">): Lead {
  return {
    id: `lead_${partial.igHandle}`,
    businessName: null,
    fullName: null,
    postsCount: null,
    isBusiness: true,
    businessCategory: null,
    businessType: "unknown",
    stones: [],
    whatsapp: null,
    phone: null,
    email: null,
    website: null,
    address: null,
    country: null,
    countryConfidence: "unknown",
    countrySource: "none",
    sourceHashtag: "jewelrydesigner",
    scrapedAt: T,
    enrichedAt: T,
    emailScrapedAt: null,
    ...partial,
  };
}

export const seedLeads: Lead[] = [
  lead({
    igHandle: "greendream_emeralds", businessName: "GreenDream Colombian Emeralds LLC",
    bio: "Colombian emeralds direct from source. Authentic stones & custom jewelry. NYC Diamond District",
    followers: 177, businessType: "wholesaler", stones: ["emerald"],
    whatsapp: "wa.me/19299197311", contactTier: "gold",
    country: "US", countryConfidence: "high", countrySource: "bio_city",
  }),
  lead({
    igHandle: "idealpearlco", businessName: "Ideal Pearl Co",
    bio: "B2B Pearl Supplier. Wholesale OEM Custom Development. Low MOQ",
    followers: 346, businessType: "wholesaler", stones: ["pearl"],
    whatsapp: "wa.me/8613923438596", website: "idealpearlco.com", contactTier: "gold",
    country: "CN", countryConfidence: "low", countrySource: "phone",
  }),
  lead({
    igHandle: "marafiea.kw", businessName: "Marafiea",
    bio: "Fine Gold & Diamond. EMERALD | Custom | Statement Pieces. Kuwait 🇰🇼",
    followers: 926, businessType: "custom_jeweler", stones: ["emerald", "diamond"],
    whatsapp: "wa.me/96566575427", contactTier: "gold",
    country: "KW", countryConfidence: "high", countrySource: "bio_city",
  }),
  lead({
    igHandle: "shipleys.finejewelry", businessName: "Shipley's Fine Jewelry",
    bio: "Custom Jewelry Design. Fleming Island FL",
    followers: 266, businessType: "custom_jeweler",
    phone: "904-215-2155", website: "shipleysjewelry.com", contactTier: "gold",
    country: "US", countryConfidence: "high", countrySource: "business_address",
  }),
  lead({
    igHandle: "passiondiamondsinc", businessName: "Passion Diamonds",
    bio: "Natural and lab diamond rings and custom designs. Vancouver",
    followers: 390, businessType: "custom_jeweler", stones: ["lab diamond", "diamond"],
    phone: "604.563.7464", website: "passiondiamonds.ca", contactTier: "gold",
    country: "CA", countryConfidence: "high", countrySource: "bio_city",
  }),
  lead({
    igHandle: "anand_jewellrs", businessName: "Anand Jewellers",
    bio: "Gold and silver hallmark jewelry manufacturer and seller. Buldana",
    followers: 5416, businessType: "manufacturer",
    phone: "9423447774", website: "anandjewellers.vercel.app", contactTier: "gold",
    country: "IN", countryConfidence: "high", countrySource: "business_address",
  }),
  lead({
    igHandle: "jackgemstonesmanufacturer", businessName: "Jack Gemstones",
    bio: "Loose gemstone manufacturer. Jewelry Trade Center, Bangkok. All calibrated sizes",
    followers: 1204, businessType: "manufacturer", stones: ["gemstone"],
    whatsapp: "wa.me/919313566120", contactTier: "gold",
    // the PRD §10 gotcha: Indian (+91) WhatsApp but physically in Bangkok → TH, not IN
    country: "TH", countryConfidence: "high", countrySource: "business_address",
  }),
  lead({
    igHandle: "mkc_royalcollection", businessName: "Matre Kripa Collection",
    bio: "Rajputi Jewellery wholesale in Jaipur. Resellers Invited",
    followers: 227, businessType: "wholesaler",
    whatsapp: "WhatsApp group", contactTier: "gold",
    country: "IN", countryConfidence: "high", countrySource: "bio_city",
  }),
  lead({
    igHandle: "nanafinkjewels", businessName: "Nana Fink Jewels",
    bio: "Hand-carved & INVESTMENT GEMS. Bespoke. Basel",
    followers: 6993, businessType: "designer",
    email: "contact@nanafink.com", website: "nanafinkjewels.com", contactTier: "silver",
    country: "CH", countryConfidence: "high", countrySource: "bio_city",
    emailScrapedAt: T,
  }),
  lead({
    igHandle: "classic_of_ny", businessName: "Classic of New York",
    bio: "25+ years in Jewelry Business. Contact for retailer near you",
    followers: 1080, businessType: "wholesaler",
    email: "info@thecny.com", website: "classicofny.start.page", contactTier: "silver",
    country: "US", countryConfidence: "high", countrySource: "bio_city",
    emailScrapedAt: T,
  }),
  lead({
    igHandle: "caratx_1", businessName: "CaratX",
    bio: "Marketplace for rare diamonds GEMS and jewelry. SELLERS WELCOME. 16 countries",
    followers: 33182, businessType: "marketplace", stones: ["diamond"],
    website: "caratx.com", contactTier: "silver",
    countryConfidence: "unknown", countrySource: "none",
  }),
  lead({
    igHandle: "mollyjewelryus", businessName: "MollyJewelryUS",
    bio: "Moss agate moissanite & GEMSTONE rings. Made-to-order",
    followers: 101324, businessType: "custom_jeweler", stones: ["moss agate", "moissanite", "gemstone"],
    website: "mollyjewelryus.com", contactTier: "silver",
    country: "US", countryConfidence: "high", countrySource: "bio_city",
  }),
  lead({
    igHandle: "theringshopofficial", businessName: "The Ring Shop",
    bio: "London boutique. Expertly Handmade rings",
    followers: 101307, businessType: "retailer",
    website: "theringshop.com", contactTier: "silver",
    country: "GB", countryConfidence: "high", countrySource: "bio_city",
  }),
  lead({
    igHandle: "atelier.mora.gems", businessName: "Atelier Mora",
    bio: "One-of-a-kind sapphire and spinel commissions. DM to enquire",
    followers: 842, businessType: "designer", stones: ["sapphire", "spinel"],
    contactTier: "bronze",
    countryConfidence: "unknown", countrySource: "none",
  }),
  lead({
    igHandle: "gem.and.grain", businessName: "Gem & Grain Studio",
    bio: "Slow-made jewellery. Tourmaline season is here 🌿",
    followers: 415, businessType: "designer", stones: ["tourmaline"],
    contactTier: "bronze",
    countryConfidence: "unknown", countrySource: "none",
  }),
];

export const seedCustomers: Customer[] = [
  {
    id: "dev-customer",
    email: "dealer@example.com",
    plan: "free",
    credits: 3,
    createdAt: T,
  },
];

/**
 * The DEV admin — a separate identity, not a flagged customer.
 * Password is set at wire() time. In production connect.ts seeds
 * ADMIN_EMAIL/ADMIN_PASSWORD from env instead and this is never used.
 */
export const seedAdmins: AdminUser[] = [
  { id: "dev-admin", email: "admin@gemooo.com", createdAt: T },
];

export const seedHashtags: HashtagRecord[] = [
  { tag: "jewelrydesigner", isActive: true, lastScrapedAt: T, yieldPer100Posts: 38 },
  { tag: "customjewelry", isActive: true, lastScrapedAt: T, yieldPer100Posts: 31 },
  { tag: "finejewelry", isActive: true, lastScrapedAt: T, yieldPer100Posts: 27 },
];

export const seedSettings: AdminSettings = {
  leadsPerDay: 100,
  dailyBudgetCapUsd: 3,
  emailScraperEnabled: true,
};

