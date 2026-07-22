import { describe, expect, it } from "vitest";
import { makeMemoryDb } from "@/adapters/memory-db";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "@/adapters/memory-seed";
import { makeScryptPassword } from "@/adapters/password-scrypt";
import { makeRegisterCustomer } from "@/modules/auth/register-customer";
import { makeLoginCustomer } from "@/modules/auth/login-customer";
import { makeLogoutCustomer } from "@/modules/auth/logout-customer";
import { makeGetCurrentCustomer } from "@/modules/auth/get-current-customer";

function setup(nowIso = "2026-07-15T12:00:00.000Z") {
  const db = makeMemoryDb({
    leads: seedLeads,
    customers: seedCustomers,
    admins: seedAdmins,
    hashtags: seedHashtags,
    settings: seedSettings,
  });
  const password = makeScryptPassword();
  const now = () => nowIso;
  const deps = { customers: db.customers, credentials: db.credentials, sessions: db.sessions, password, now };
  return {
    db,
    register: makeRegisterCustomer(deps),
    login: makeLoginCustomer(deps),
    logout: makeLogoutCustomer({ sessions: db.sessions }),
    current: makeGetCurrentCustomer({ sessions: db.sessions, customers: db.customers, now }),
  };
}

describe("money path — auth (register / login / session / logout)", () => {
  it("register creates a free account with 3 credits and an open session", async () => {
    const { register, current } = setup();
    const r = await register("New.Dealer@Example.COM", "supersecret1");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.customer.email).toBe("new.dealer@example.com"); // normalized
    const me = await current(r.token);
    expect(me?.credits).toBe(3);
    expect(me?.plan).toBe("free");
  });

  it("rejects weak passwords, bad emails and duplicate emails", async () => {
    const { register } = setup();
    expect((await register("a@b.co", "short")).ok).toBe(false);
    expect((await register("not-an-email", "longenough1")).ok).toBe(false);
    await register("taken@example.com", "longenough1");
    const dup = await register("taken@example.com", "different123");
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error).toBe("email_taken");
  });

  it("login works with the right password only — one generic error otherwise", async () => {
    const { register, login } = setup();
    await register("dealer2@example.com", "correcthorse");
    const good = await login("dealer2@example.com", "correcthorse");
    expect(good.ok).toBe(true);
    const bad = await login("dealer2@example.com", "wrongpass123");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toBe("wrong_credentials");
    const ghost = await login("nobody@example.com", "whatever123");
    expect(ghost.ok).toBe(false);
    if (!ghost.ok) expect(ghost.error).toBe("wrong_credentials"); // no account enumeration
  });

  it("logout kills the session; expired sessions resolve to null", async () => {
    const { register, logout, current, db } = setup();
    const r = await register("dealer3@example.com", "correcthorse");
    if (!r.ok) throw new Error("register failed");
    await logout(r.token);
    expect(await current(r.token)).toBeNull();

    // expiry: create a session that is already past its expiresAt
    await db.sessions.create({
      token: "stale-token",
      customerId: "dev-customer",
      createdAt: "2026-01-01T00:00:00.000Z",
      expiresAt: "2026-01-31T00:00:00.000Z",
    });
    expect(await current("stale-token")).toBeNull();
  });

  it("password hashes are salted — same password, different hashes", () => {
    const pw = makeScryptPassword();
    const h1 = pw.hash("samepassword");
    const h2 = pw.hash("samepassword");
    expect(h1).not.toBe(h2);
    expect(pw.verify("samepassword", h1)).toBe(true);
    expect(pw.verify("samepassword", h2)).toBe(true);
    expect(pw.verify("otherpassword", h1)).toBe(false);
  });
});
