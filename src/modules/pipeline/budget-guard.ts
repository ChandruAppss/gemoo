/**
 * MODULE — daily budget guard (PRD F12).
 * Concern: decide whether the next paid batch may run under the daily cap.
 * Contract: canSpend({spentTodayUsd, capUsd, nextCostUsd}) → {allowed, remainingUsd}.
 * Deps: none (pure).
 */
export function canSpend(input: {
  spentTodayUsd: number;
  capUsd: number;
  nextCostUsd: number;
}): { allowed: boolean; remainingUsd: number } {
  const remainingUsd = Math.max(0, round4(input.capUsd - input.spentTodayUsd));
  return { allowed: input.nextCostUsd <= remainingUsd, remainingUsd };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
