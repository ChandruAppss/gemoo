import { describe, expect, it } from "vitest";
import { computeTier } from "@/modules/pipeline/compute-tier";

describe("computeTier — the pricing mechanic (PRD F4)", () => {
  it("whatsapp → gold", () => {
    expect(computeTier({ whatsapp: "wa.me/6681", phone: null, email: null, website: null })).toBe("gold");
  });
  it("phone → gold", () => {
    expect(computeTier({ whatsapp: null, phone: "904-215-2155", email: null, website: null })).toBe("gold");
  });
  it("email only → silver", () => {
    expect(computeTier({ whatsapp: null, phone: null, email: "a@b.co", website: null })).toBe("silver");
  });
  it("website only → silver (email-scrapable)", () => {
    expect(computeTier({ whatsapp: null, phone: null, email: null, website: "x.com" })).toBe("silver");
  });
  it("nothing → bronze (free — IG is public)", () => {
    expect(computeTier({ whatsapp: null, phone: null, email: null, website: null })).toBe("bronze");
  });
  it("whitespace does not count as contact", () => {
    expect(computeTier({ whatsapp: "  ", phone: null, email: null, website: null })).toBe("bronze");
  });
});
