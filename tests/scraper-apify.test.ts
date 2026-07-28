import { describe, expect, it, vi } from "vitest";
import { makeApifyScraper } from "@/adapters/scraper-apify";

/**
 * The network is INJECTED (fetchImpl), so these run offline and spend nothing.
 * They pin the one fragile thing: the map from each actor's real output shape
 * to our contract types. The canned JSON mirrors Apify's documented fields.
 */
// typed as `typeof fetch` so mock.calls carries fetch's real (url, init) tuple —
// that's what lets the assertions below read the request body the adapter sent.
function fakeFetch(dataset: unknown[]) {
  return vi.fn<typeof fetch>(async () =>
    new Response(JSON.stringify(dataset), { status: 200, headers: { "content-type": "application/json" } }),
  );
}

describe("Apify scraper adapter — maps real actor output to contracts", () => {
  it("REAL payload from a live #finejewelry run (2026-07-17) maps cleanly", async () => {
    // captured verbatim from apify/instagram-hashtag-scraper on 2026-07-17.
    // this is the proof the DOCUMENTED field names equal the LIVE ones.
    const live = [
      { ownerUsername: "clazoire.b2b.sales3", ownerFullName: "Clazoire B2B Sales3",
        caption: "Minimal in design. Maximum in brilliance. #WholesaleJewelry",
        timestamp: "2026-07-17T15:14:09.000Z", id: "3943326724347501984",
        shortCode: "Da5gsNeCZ2g", hashtags: ["WholesaleJewelry", "FineJewelry"] },
      { ownerUsername: "ckjewellane_official", ownerFullName: "CK Jewel Lane",
        caption: "Cat's eye ring with natural diamond",
        timestamp: "2026-07-17T15:13:57.000Z", id: "3943327047116650649",
        shortCode: "Da5gw6Ek_iZ", hashtags: ["GemstoneRings", "Finejewelry"] },
    ];
    const s = makeApifyScraper({ token: "t", fetchImpl: fakeFetch(live) });
    const posts = await s.fetchHashtagPosts("#finejewelry", 40);
    expect(posts).toHaveLength(2);
    expect(posts[0]).toMatchObject({
      postId: "3943326724347501984",
      ownerHandle: "clazoire.b2b.sales3",
      hashtag: "finejewelry",
      takenAt: "2026-07-17T15:14:09.000Z",
    });
    expect(posts[0].caption).toContain("brilliance");
    // real handles are non-empty → they'd survive dedupe and reach the board
    expect(posts.every((p) => p.ownerHandle.length > 0 && p.postId.length > 0)).toBe(true);
  });

  it("hashtag posts → RawHashtagPost", async () => {
    const fetchImpl = fakeFetch([
      {
        id: "3211",
        shortCode: "Cabc",
        ownerUsername: "aurora.gems",
        ownerFullName: "Aurora Gems",
        caption: "New emerald drop 💎 #finejewelry",
        timestamp: "2026-07-16T09:00:00.000Z",
        hashtags: ["finejewelry"],
      },
    ]);
    const s = makeApifyScraper({ token: "t", fetchImpl });
    const posts = await s.fetchHashtagPosts("#finejewelry", 40);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({
      postId: "3211",
      hashtag: "finejewelry", // # stripped
      ownerHandle: "aurora.gems",
      ownerIsBusiness: null, // a post alone can't tell us
      caption: "New emerald drop 💎 #finejewelry",
      takenAt: "2026-07-16T09:00:00.000Z",
    });
    // the # was stripped before hitting the actor
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string);
    expect(body.hashtags).toEqual(["finejewelry"]);
    expect(body.resultsLimit).toBe(40);
  });

  it("profile → RawProfile, incl. website + wa.me pulled from bio", async () => {
    const fetchImpl = fakeFetch([
      {
        username: "greendream_emeralds",
        fullName: "GreenDream Emeralds",
        biography: "Colombian emeralds. Order on wa.me/19299197311",
        externalUrl: "greendream.co",
        followersCount: 5416,
        postsCount: 210,
        isBusinessAccount: true,
        businessCategoryName: "Jewelry/Watches",
        public_email: "hello@greendream.co",
        aboutData: { country: "United States" },
      },
    ]);
    const s = makeApifyScraper({ token: "t", fetchImpl });
    const [p] = await s.fetchProfiles(["greendream_emeralds"]);
    expect(p).toMatchObject({
      igHandle: "greendream_emeralds",
      bio: "Colombian emeralds. Order on wa.me/19299197311",
      followers: 5416,
      isBusiness: true,
      businessCategory: "Jewelry/Watches",
      website: "greendream.co",
      publicEmail: "hello@greendream.co",
      addressCountry: "United States",
      whatsapp: "wa.me/19299197311", // scraped out of the bio text
    });
  });

  it("figue profile actor: sends `profiles` input and maps business email/phone/address", async () => {
    const fetchImpl = fakeFetch([
      {
        username: "greendream_emeralds",
        full_name: "GreenDream Emeralds",
        biography: "Colombian emeralds",
        followersCount: 5416,
        is_business_account: true,
        category_name: "Jewelry/Watches",
        external_url: "greendream.co",
        business_email: "hello@greendream.co",
        business_phone_number: "+15551234567",
        business_address_json: '{"city_name":"Bogota","country_code":"Colombia"}',
      },
    ]);
    const s = makeApifyScraper({ token: "t", fetchImpl, profileActor: "figue" });
    const [p] = await s.fetchProfiles(["greendream_emeralds"]);
    // the figue actor takes `profiles`, not `usernames`
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string);
    expect(body.profiles).toEqual(["greendream_emeralds"]);
    expect(body.usernames).toBeUndefined();
    // and the contact fields the default actor never returned now map through
    expect(p).toMatchObject({
      igHandle: "greendream_emeralds",
      businessCategory: "Jewelry/Watches",
      publicEmail: "hello@greendream.co",
      publicPhone: "+15551234567",
      addressCity: "Bogota",
      addressCountry: "Colombia",
    });
  });

  it("apify api-scraper: requests directUrls + details and maps contacts", async () => {
    const fetchImpl = fakeFetch([
      {
        username: "greendream_emeralds",
        fullName: "GreenDream Emeralds",
        biography: "Colombian emeralds",
        followersCount: 5416,
        isBusinessAccount: true,
        businessCategoryName: "Jewelry/Watches",
        externalUrl: "greendream.co",
        public_email: "hello@greendream.co",
        public_phone_number: "+15551234567",
      },
    ]);
    const s = makeApifyScraper({ token: "t", fetchImpl, profileActor: "apify" });
    const [p] = await s.fetchProfiles(["greendream_emeralds"]);
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string);
    expect(body.directUrls).toEqual(["https://www.instagram.com/greendream_emeralds/"]);
    expect(body.resultsType).toBe("details");
    expect(p).toMatchObject({
      igHandle: "greendream_emeralds",
      publicEmail: "hello@greendream.co",
      publicPhone: "+15551234567",
    });
  });

  it("unknown/unset profileActor falls back to the DEFAULT api-scraper (`directUrls`)", async () => {
    const fetchImpl = fakeFetch([{ username: "x", biography: "" }]);
    const s = makeApifyScraper({ token: "t", fetchImpl, profileActor: "nonsense" });
    await s.fetchProfiles(["x"]);
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string);
    expect(body.directUrls).toEqual(["https://www.instagram.com/x/"]);
    expect(body.usernames).toBeUndefined();
    expect(body.profiles).toBeUndefined();
  });

  it("profileActor 'profile' selects the old profile-scraper (`usernames` input)", async () => {
    const fetchImpl = fakeFetch([{ username: "x", biography: "" }]);
    const s = makeApifyScraper({ token: "t", fetchImpl, profileActor: "profile" });
    await s.fetchProfiles(["x"]);
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string);
    expect(body.usernames).toEqual(["x"]);
    expect(body.directUrls).toBeUndefined();
  });

  it("caps posts at the safety ceiling even if asked for more", async () => {
    const fetchImpl = fakeFetch([]);
    const s = makeApifyScraper({ token: "t", fetchImpl });
    await s.fetchHashtagPosts("finejewelry", 5000);
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string);
    expect(body.resultsLimit).toBeLessThanOrEqual(60);
  });

  it("website emails → Record keyed by the requested url; missing = null", async () => {
    // REAL output shape of maximedupre/website-emails-scraper: { email, url, seedUrl }.
    // (The old fixture used a fictional `seed` key, so the test stayed green while
    // production mapped nothing — pin the documented field names here.)
    const fetchImpl = fakeFetch([
      { email: "sales@aurora.co.th", url: "https://aurora.co.th/contact", seedUrl: "https://aurora.co.th" },
    ]);
    const s = makeApifyScraper({ token: "t", fetchImpl });
    const got = await s.scrapeWebsiteEmails(["aurora.co.th", "nowhere.example"]);
    expect(got["aurora.co.th"]).toBe("sales@aurora.co.th");
    expect(got["nowhere.example"]).toBeNull(); // requested but no row returned
    // the email cap must scale with the batch — NOT a fixed 1 (which starved every
    // site after the first and made every lead Bronze). Guards that regression.
    const body = JSON.parse((fetchImpl.mock.calls[0][1] as RequestInit).body as string);
    expect(body.maxNbEmailsToScrape).toBe(2);
  });

  it("a non-200 from an actor throws rather than silently returning nothing", async () => {
    const fetchImpl = vi.fn(async () => new Response("rate limited", { status: 429 }));
    const s = makeApifyScraper({ token: "t", fetchImpl });
    await expect(s.fetchHashtagPosts("finejewelry", 10)).rejects.toThrow(/429/);
  });
});
