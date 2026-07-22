import { describe, expect, it } from "vitest";
import { formatCountry } from "@/modules/leads/format-country";

/**
 * The PRD's promise: "Unknown means unknown — never a guess."
 * The board used to render `IN · high` — two internal fields, unreadable.
 * Making it readable is easy; making it readable AND honest is the actual job:
 * a low-confidence guess must not read as a fact.
 */
describe("country, said in English without overclaiming", () => {
  it("high confidence states the country plainly and marks it verified", () => {
    const c = formatCountry("IN", "high", "business_address");
    expect(c.text).toBe("India");
    expect(c.flag).toBe("🇮🇳");
    expect(c.verified).toBe(true);
    expect(c.why).toBe("From their public business address");
  });

  it("THE PROMISE — a low-confidence country is hedged in the WORDS, not just a missing tick", () => {
    const c = formatCountry("CN", "low", "tld");
    expect(c.text).toBe("possibly China"); // never a bare "China"
    expect(c.verified).toBe(false);
    expect(c.why).toContain("not confirmed");
  });

  it("medium confidence says 'likely', not a fact", () => {
    const c = formatCountry("TH", "medium", "bio_city");
    expect(c.text).toBe("likely Thailand");
    expect(c.verified).toBe(false);
  });

  it("no country → says so; never invents one", () => {
    const c = formatCountry(null, "unknown", "none");
    expect(c.text).toBe("an unknown country");
    expect(c.flag).toBe("");
    expect(c.verified).toBe(false);
    expect(c.why).toContain("don't claim");
  });

  it("only 'high' ever earns the verified tick", () => {
    for (const conf of ["medium", "low", "unknown"] as const) {
      expect(formatCountry("US", conf, "phone").verified).toBe(false);
    }
    expect(formatCountry("US", "high", "phone").verified).toBe(true);
  });

  it("an ISO we have no name for still renders, never blank", () => {
    const c = formatCountry("ZZ", "high", "business_address");
    expect(c.text).toBe("ZZ");
  });
});
