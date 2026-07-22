/**
 * The Postgres adapter's row mappers — the ONE translation layer between
 * contracts (camelCase, strict ISO "…Z") and Postgres rows (snake_case,
 * Date-or-string timestamps, numeric-as-string). A silent mapping bug here
 * would corrupt every lead on the board, so the translation is pinned.
 */
import { describe, expect, it } from "vitest";
import { leadToRow, rowToLead, rowToPayment, type PaymentRow } from "@/adapters/postgres-db";
import { seedLeads } from "@/adapters/memory-seed";

describe("postgres adapter — row mappers", () => {
  it("lead → row → lead round-trips every seed lead unchanged", () => {
    for (const lead of seedLeads) {
      expect(rowToLead(leadToRow(lead))).toEqual(lead);
    }
  });

  it("normalizes a JS Date timestamp to the strict ISO the contracts speak", () => {
    const row = leadToRow(seedLeads[0]);
    row.scraped_at = new Date("2026-07-14T09:00:00.000Z");
    row.enriched_at = new Date("2026-07-14T09:00:00.000Z");
    const lead = rowToLead(row);
    expect(lead.scrapedAt).toBe("2026-07-14T09:00:00.000Z");
    expect(lead.enrichedAt).toBe("2026-07-14T09:00:00.000Z");
  });

  it("normalizes a '+00:00' string timestamp the same way", () => {
    const row = leadToRow(seedLeads[0]);
    row.scraped_at = "2026-07-14T09:00:00+00:00";
    const lead = rowToLead(row);
    expect(lead.scrapedAt).toBe("2026-07-14T09:00:00.000Z");
  });

  it("null stones column maps to an empty array, never null", () => {
    const row = leadToRow(seedLeads[0]);
    (row as { stones: string[] | null }).stones = null;
    expect(rowToLead(row).stones).toEqual([]);
  });

  it("payment rows coerce a numeric-as-string amount", () => {
    const row: PaymentRow = {
      id: "pay_1",
      customer_id: "dev-customer",
      plan: "pro",
      amount_usd: "149.00",
      method: "bank",
      reference: "GEM-ABC123",
      status: "pending",
      created_at: "2026-07-18T10:00:00+00:00",
      confirmed_at: null,
    };
    const payment = rowToPayment(row);
    expect(payment.amountUsd).toBe(149);
    expect(payment.createdAt).toBe("2026-07-18T10:00:00.000Z");
    expect(payment.confirmedAt).toBeNull();
  });

  it("payment rows also work with Date objects for timestamps", () => {
    const row: PaymentRow = {
      id: "pay_2",
      customer_id: "dev-customer",
      plan: "starter",
      amount_usd: 49,
      method: "paypal",
      reference: "ORDER123",
      status: "paid",
      created_at: new Date("2026-07-18T10:00:00.000Z"),
      confirmed_at: new Date("2026-07-18T10:05:00.000Z"),
    };
    const payment = rowToPayment(row);
    expect(payment.amountUsd).toBe(49);
    expect(payment.createdAt).toBe("2026-07-18T10:00:00.000Z");
    expect(payment.confirmedAt).toBe("2026-07-18T10:05:00.000Z");
  });
});
