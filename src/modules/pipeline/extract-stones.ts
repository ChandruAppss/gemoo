/**
 * MODULE — extract stone names from text.
 * Concern: turn free text (bio or caption) into the stones it mentions —
 * powers Lead.stones AND the day-1 stone-mention capture (F13).
 * Contract: extractStones(text) → string[]; buildMentions(text, ctx) → StoneMention[].
 * Deps: none (pure). Side effects: none.
 */
import { STONE_KEYWORDS } from "@/contracts/stones";
import type { StoneMention } from "@/contracts/pipeline";

export function extractStones(text: string | null | undefined): string[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const found: string[] = [];
  let remaining = lower;
  for (const stone of STONE_KEYWORDS) {
    if (remaining.includes(stone)) {
      found.push(stone);
      // consume so "moss agate" doesn't also count as "agate"
      remaining = remaining.split(stone).join(" ");
    }
  }
  return found;
}

export function buildMentions(
  text: string | null | undefined,
  ctx: {
    source: "caption" | "comment";
    postId: string | null;
    hashtag: string | null;
    capturedAt: string;
    countryHint: string | null;
  },
): StoneMention[] {
  return extractStones(text).map((stone) => ({
    stone,
    source: ctx.source,
    postId: ctx.postId,
    hashtag: ctx.hashtag,
    capturedAt: ctx.capturedAt,
    countryHint: ctx.countryHint,
  }));
}
