/**
 * MODULE — business-type classifier.
 * Concern: map IG category + bio text to the PRD's business_type enum.
 * Contract: classifyBusinessType(category, bio) → BusinessType. Deps: none (pure).
 */
import type { BusinessType } from "@/contracts/lead";

const RULES: Array<[BusinessType, RegExp]> = [
  ["wholesaler", /wholesal|b2b|bulk|supplier|oem|reseller/i],
  ["manufacturer", /manufactur|factory|casting|production/i],
  ["custom_jeweler", /custom|bespoke|made.to.order|commission/i],
  ["designer", /design/i],
  ["marketplace", /marketplace|platform/i],
  ["retailer", /retail|boutique|store|shop|jewel/i],
];

export function classifyBusinessType(
  businessCategory: string | null,
  bio: string | null,
): BusinessType {
  const text = `${businessCategory ?? ""} ${bio ?? ""}`;
  for (const [type, pattern] of RULES) {
    if (pattern.test(text)) return type;
  }
  return "unknown";
}
