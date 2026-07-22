import { describe, expect, it } from "vitest";
import { resolveCountry } from "@/modules/pipeline/resolve-country";

describe("resolveCountry — 5 signals, strict priority (PRD §10)", () => {
  it("the jackgemstonesmanufacturer gotcha: +91 WhatsApp but Bangkok address → TH high, NOT IN", () => {
    const r = resolveCountry({
      addressCity: "Bangkok",
      bio: "Loose gemstone manufacturer, Jewelry Trade Center",
      phone: "+919313566120",
    });
    expect(r).toEqual({ country: "TH", confidence: "high", source: "business_address" });
  });

  it("bio city → HIGH", () => {
    const r = resolveCountry({ bio: "Handmade in Jaipur since 1988" });
    expect(r).toEqual({ country: "IN", confidence: "high", source: "bio_city" });
  });

  it("flag emoji → MEDIUM", () => {
    const r = resolveCountry({ bio: "Fine gold & diamond 🇰🇼 DM to order" });
    expect(r).toEqual({ country: "KW", confidence: "medium", source: "flag_emoji" });
  });

  it("website ccTLD → LOW", () => {
    const r = resolveCountry({ website: "https://aurorabespoke.co.th/shop" });
    expect(r).toEqual({ country: "TH", confidence: "low", source: "tld" });
  });

  it("phone prefix alone → LOW (a prefix is NOT a location)", () => {
    const r = resolveCountry({ phone: "wa.me/66812345678" });
    expect(r.country).toBe("TH");
    expect(r.confidence).toBe("low");
    expect(r.source).toBe("phone");
  });

  it("no signals → honest UNKNOWN, never a guess", () => {
    const r = resolveCountry({ bio: "Sparkle every day ✨" });
    expect(r).toEqual({ country: null, confidence: "unknown", source: "none" });
  });

  it("generic .com TLD resolves nothing", () => {
    const r = resolveCountry({ website: "mollyjewelryus.com" });
    expect(r.source).toBe("none");
  });
});
