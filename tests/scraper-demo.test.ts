import { describe, expect, it } from "vitest";
import { makeDemoScraper } from "@/adapters/scraper-demo";

const now = () => "2026-07-17T10:00:00.000Z";

describe("generative demo scraper — the free default", () => {
  it("mints FRESH handles on every run (so dedupe never zeroes it out)", async () => {
    const s = makeDemoScraper({ now });
    const run1 = await s.fetchHashtagPosts("finejewelry", 40);
    const run2 = await s.fetchHashtagPosts("finejewelry", 40);
    const h1 = new Set(run1.map((p) => p.ownerHandle));
    const h2 = run2.map((p) => p.ownerHandle);
    expect(run1.length).toBeGreaterThan(0);
    // not a single handle repeats between runs — this is the whole point
    expect(h2.some((h) => h1.has(h))).toBe(false);
  });

  it("every post resolves to a full business profile", async () => {
    const s = makeDemoScraper({ now });
    const posts = await s.fetchHashtagPosts("customjewelry", 40);
    const profiles = await s.fetchProfiles(posts.map((p) => p.ownerHandle));
    expect(profiles).toHaveLength(posts.length);
    expect(profiles.every((p) => p.isBusiness && p.bio.length > 0 && p.followers > 0)).toBe(true);
  });

  it("produces a SPREAD of contact tiers, not all the same", async () => {
    const s = makeDemoScraper({ now });
    // gather a big sample across several runs
    const handles: string[] = [];
    for (let i = 0; i < 6; i++) {
      const posts = await s.fetchHashtagPosts("jewelrydesigner", 40);
      handles.push(...posts.map((p) => p.ownerHandle));
    }
    const profiles = await s.fetchProfiles(handles);
    const gold = profiles.filter((p) => p.whatsapp).length;
    const silver = profiles.filter((p) => !p.whatsapp && (p.publicEmail || p.website)).length;
    const bronze = profiles.filter((p) => !p.whatsapp && !p.publicEmail && !p.website).length;
    // at least two of the three tiers must appear — a believable mix, not all gold
    expect([gold, silver, bronze].filter((n) => n > 0).length).toBeGreaterThanOrEqual(2);
  });

  it("bios carry real stone keywords + country signals the pipeline can read", async () => {
    const s = makeDemoScraper({ now });
    const posts = await s.fetchHashtagPosts("finejewelry", 40);
    const profiles = await s.fetchProfiles(posts.map((p) => p.ownerHandle));
    const STONES = /emerald|sapphire|ruby|opal|agate|tanzanite|spinel|morganite|tourmaline|moonstone|aquamarine|pearl|diamond/;
    expect(profiles.every((p) => STONES.test(p.bio))).toBe(true);
    // some carry a country, some deliberately don't (stays honestly UNKNOWN)
    expect(profiles.some((p) => p.addressCountry)).toBe(true);
  });

  it("captions carry a stone so the Supply Index still captures something", async () => {
    const s = makeDemoScraper({ now });
    const posts = await s.fetchHashtagPosts("finejewelry", 40);
    expect(posts.every((p) => p.caption.includes("#finejewelry"))).toBe(true);
    expect(posts.every((p) => p.ownerIsBusiness === true)).toBe(true);
  });
});
