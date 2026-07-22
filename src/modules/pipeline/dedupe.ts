/**
 * MODULE — dedupe on ig_handle (PRD §4 stage 6).
 * Concern: never re-pay to scrape a handle we already hold.
 * Contract: filterNewHandles(candidates, known) → unique new handles, input order kept.
 * Deps: none (pure).
 */
export function filterNewHandles(candidates: string[], knownHandles: string[]): string[] {
  const known = new Set(knownHandles.map(normalize));
  const seen = new Set<string>();
  const fresh: string[] = [];
  for (const raw of candidates) {
    const handle = normalize(raw);
    if (!handle || known.has(handle) || seen.has(handle)) continue;
    seen.add(handle);
    fresh.push(handle);
  }
  return fresh;
}

function normalize(handle: string): string {
  return handle.trim().replace(/^@/, "").toLowerCase();
}
