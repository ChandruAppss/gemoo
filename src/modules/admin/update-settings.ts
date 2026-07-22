/**
 * MODULE — budget/settings editor (PRD F12).
 * Concern: validate and apply admin setting changes (volume, cap, email stage).
 * Contract: makeUpdateSettings(deps) → updateSettings(patch) → AdminSettings | error.
 * Deps: SettingsRepo (injected).
 */
import type { AdminSettings } from "@/contracts/pipeline";
import type { SettingsRepo } from "@/contracts/ports";

export type UpdateSettingsResult = { ok: true; settings: AdminSettings } | { ok: false; error: string };

export function makeUpdateSettings(deps: { settings: SettingsRepo }) {
  return async function updateSettings(patch: Partial<AdminSettings>): Promise<UpdateSettingsResult> {
    if (patch.leadsPerDay !== undefined && (patch.leadsPerDay < 1 || patch.leadsPerDay > 1000)) {
      return { ok: false, error: "leadsPerDay must be 1–1000" };
    }
    if (patch.dailyBudgetCapUsd !== undefined && (patch.dailyBudgetCapUsd < 0 || patch.dailyBudgetCapUsd > 100)) {
      return { ok: false, error: "dailyBudgetCapUsd must be 0–100" };
    }
    const settings = await deps.settings.update(patch);
    return { ok: true, settings };
  };
}
