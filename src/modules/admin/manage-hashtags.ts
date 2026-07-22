/**
 * MODULE — hashtag registry (PRD F12).
 * Concern: list / add / activate / deactivate the discovery hashtags.
 * Contract: makeManageHashtags(deps) → { listHashtags, addHashtag, setHashtagActive }.
 * Deps: HashtagRepo (injected).
 */
import type { HashtagRecord } from "@/contracts/pipeline";
import type { HashtagRepo } from "@/contracts/ports";

export function makeManageHashtags(deps: { hashtags: HashtagRepo }) {
  return {
    async listHashtags(): Promise<HashtagRecord[]> {
      return deps.hashtags.list();
    },
    async addHashtag(rawTag: string): Promise<HashtagRecord | { error: "invalid_tag" }> {
      const tag = rawTag.trim().replace(/^#/, "").toLowerCase();
      if (!/^[a-z0-9_]{2,60}$/.test(tag)) return { error: "invalid_tag" };
      return deps.hashtags.add(tag);
    },
    async setHashtagActive(tag: string, isActive: boolean): Promise<void> {
      await deps.hashtags.setActive(tag.trim().replace(/^#/, "").toLowerCase(), isActive);
    },
  };
}
