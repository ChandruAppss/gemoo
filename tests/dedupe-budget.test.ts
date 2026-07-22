import { describe, expect, it } from "vitest";
import { filterNewHandles } from "@/modules/pipeline/dedupe";
import { canSpend } from "@/modules/pipeline/budget-guard";

describe("filterNewHandles — never re-pay for a handle we hold (PRD §4)", () => {
  it("drops known handles, case/@ insensitive", () => {
    expect(filterNewHandles(["@NewShop", "mollyjewelryus", "newshop"], ["MollyJewelryUS"])).toEqual([
      "newshop",
    ]);
  });
  it("dedupes within the batch and keeps order", () => {
    expect(filterNewHandles(["a", "b", "a", "c"], [])).toEqual(["a", "b", "c"]);
  });
});

describe("canSpend — daily budget cap (PRD F12)", () => {
  it("allows under cap", () => {
    expect(canSpend({ spentTodayUsd: 1.0, capUsd: 3, nextCostUsd: 0.5 })).toEqual({
      allowed: true,
      remainingUsd: 2,
    });
  });
  it("blocks over cap", () => {
    expect(canSpend({ spentTodayUsd: 2.9, capUsd: 3, nextCostUsd: 0.5 }).allowed).toBe(false);
  });
  it("never reports negative remaining", () => {
    expect(canSpend({ spentTodayUsd: 5, capUsd: 3, nextCostUsd: 0.1 }).remainingUsd).toBe(0);
  });
});
