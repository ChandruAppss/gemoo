import { describe, expect, it } from "vitest";
import { makeMemoryDb } from "@/adapters/memory-db";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "@/adapters/memory-seed";
import { makeRevealLead } from "@/modules/credits/reveal-lead";

const now = () => "2026-07-15T12:00:00.000Z";
const CUSTOMER = "dev-customer"; // seeded with plan=free, 3 credits

function setup() {
  const db = makeMemoryDb({
    leads: seedLeads,
    customers: seedCustomers,
    admins: seedAdmins,
    hashtags: seedHashtags,
    settings: seedSettings,
  });
  return {
    db,
    revealLead: makeRevealLead({ leads: db.leads, customers: db.customers, reveals: db.reveals, now }),
  };
}

describe("money path — reveal (PRD F8)", () => {
  it("gold reveal costs 3 credits and returns the contact", async () => {
    const { revealLead } = setup();
    const r = await revealLead(CUSTOMER, "lead_greendream_emeralds");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.creditsSpent).toBe(3);
      expect(r.balance).toBe(0);
      expect(r.contact.whatsapp).toBe("wa.me/19299197311");
    }
  });

  it("is idempotent — the same lead is never charged twice", async () => {
    const { revealLead } = setup();
    await revealLead(CUSTOMER, "lead_greendream_emeralds");
    const again = await revealLead(CUSTOMER, "lead_greendream_emeralds");
    expect(again.ok).toBe(true);
    if (again.ok) {
      expect(again.creditsSpent).toBe(0);
      expect(again.balance).toBe(0);
    }
  });

  it("bronze is FREE and never recorded", async () => {
    const { revealLead, db } = setup();
    const r = await revealLead(CUSTOMER, "lead_atelier.mora.gems");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.creditsSpent).toBe(0);
      expect(r.balance).toBe(3);
      expect(r.revealId).toBeNull();
    }
    expect(await db.reveals.listForCustomer(CUSTOMER)).toHaveLength(0);
  });

  it("refuses politely when credits run out", async () => {
    const { revealLead } = setup();
    await revealLead(CUSTOMER, "lead_greendream_emeralds"); // 3 → 0
    const broke = await revealLead(CUSTOMER, "lead_marafiea.kw");
    expect(broke.ok).toBe(false);
    if (!broke.ok) expect(broke.error).toBe("insufficient_credits");
  });

});
