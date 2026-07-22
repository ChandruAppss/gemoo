import { describe, expect, it } from "vitest";
import { buildMentions, extractStones } from "@/modules/pipeline/extract-stones";

describe("extractStones — shared vocabulary for bio parse + F13 capture", () => {
  it("finds stones case-insensitively", () => {
    expect(extractStones("EMERALD | Custom | sapphire pieces")).toEqual(["emerald", "sapphire"]);
  });

  it("multi-word wins: 'moss agate' does not double-count as 'agate'", () => {
    const stones = extractStones("Moss agate moissanite & GEMSTONE rings");
    expect(stones).toContain("moss agate");
    expect(stones).toContain("moissanite");
    expect(stones).not.toContain("agate");
  });

  it("empty/null text → no stones", () => {
    expect(extractStones("")).toEqual([]);
    expect(extractStones(null)).toEqual([]);
  });

  it("buildMentions stamps context on every stone (aggregate only — no usernames)", () => {
    const mentions = buildMentions("welo opal season, also citrine", {
      source: "caption",
      postId: "p1",
      hashtag: "finejewelry",
      capturedAt: "2026-07-15T00:00:00.000Z",
      countryHint: null,
    });
    expect(mentions).toHaveLength(2);
    expect(mentions[0]).toMatchObject({ stone: "welo opal", source: "caption", postId: "p1" });
    // 3_Blueprint.md §141: "Aggregate counts only. No usernames, no personal data."
    // This assertion used to check ONLY the literal key "username" — so adding
    // `igHandle` walked straight past it (caught by hand, 2026-07-17, not by this
    // test). It now rejects ANY identifying key.
    const IDENTIFYING = ["username", "igHandle", "ownerHandle", "handle", "userId", "ownerId", "profile", "email"];
    for (const key of Object.keys(mentions[0])) {
      expect(IDENTIFYING).not.toContain(key);
    }
  });
});
