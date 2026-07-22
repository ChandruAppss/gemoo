/**
 * MODULE — daily volume + budget stats (PRD F12, §14).
 * Concern: report today's new-lead count, spend, and remaining budget.
 * Contract: makeGetDailyStats(deps) → getDailyStats(date) → DailyStats.
 * Deps: LeadRepo, CostRepo, SettingsRepo (injected). Side effects: none.
 */
import type { CostRepo, LeadRepo, SettingsRepo } from "@/contracts/ports";

export interface DailyStats {
  date: string;
  leadsToday: number;
  spentTodayUsd: number;
  budgetCapUsd: number;
  remainingUsd: number;
  leadsPerDayTarget: number;
}

export function makeGetDailyStats(deps: {
  leads: LeadRepo;
  costs: CostRepo;
  settings: SettingsRepo;
}) {
  return async function getDailyStats(date: string): Promise<DailyStats> {
    const [leadsToday, spentTodayUsd, settings] = await Promise.all([
      deps.leads.countScrapedOn(date),
      deps.costs.totalForDate(date),
      deps.settings.get(),
    ]);
    return {
      date,
      leadsToday,
      spentTodayUsd: Math.round(spentTodayUsd * 10000) / 10000,
      budgetCapUsd: settings.dailyBudgetCapUsd,
      remainingUsd: Math.max(0, Math.round((settings.dailyBudgetCapUsd - spentTodayUsd) * 10000) / 10000),
      leadsPerDayTarget: settings.leadsPerDay,
    };
  };
}
