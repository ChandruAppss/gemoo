import { describe, expect, it } from "vitest";
import { makeMemoryDb } from "@/adapters/memory-db";
import { seedAdmins, seedCustomers, seedHashtags, seedLeads, seedSettings } from "@/adapters/memory-seed";
import { makeScryptPassword } from "@/adapters/password-scrypt";
import { makeLoginAdmin } from "@/modules/admin-auth/login-admin";
import { makeLogoutAdmin } from "@/modules/admin-auth/logout-admin";
import { makeGetCurrentAdmin } from "@/modules/admin-auth/get-current-admin";
import { makeLoginCustomer } from "@/modules/auth/login-customer";

const ADMIN_EMAIL = "admin@gemooo.com";
const ADMIN_PW = "admin1234";

function setup(nowIso = "2026-07-16T12:00:00.000Z") {
  const db = makeMemoryDb({
    leads: seedLeads,
    customers: seedCustomers,
    admins: seedAdmins,
    hashtags: seedHashtags,
    settings: seedSettings,
  });
  const password = makeScryptPassword();
  const now = () => nowIso;
  // same bootstrap connect.ts does for dev
  void db.adminCredentials.setPasswordHash("dev-admin", password.hash(ADMIN_PW));
  void db.credentials.setPasswordHash("dev-customer", password.hash("demo1234"));
  return {
    db,
    loginAdmin: makeLoginAdmin({
      admins: db.admins,
      adminCredentials: db.adminCredentials,
      adminSessions: db.adminSessions,
      password,
      now,
    }),
    logoutAdmin: makeLogoutAdmin({ adminSessions: db.adminSessions }),
    currentAdmin: makeGetCurrentAdmin({ adminSessions: db.adminSessions, admins: db.admins, now }),
    loginCustomer: makeLoginCustomer({
      customers: db.customers,
      credentials: db.credentials,
      sessions: db.sessions,
      password,
      now,
    }),
  };
}

describe("admin identity — separate from customers", () => {
  it("admin logs in with admin credentials and resolves from the admin session", async () => {
    const { loginAdmin, currentAdmin } = setup();
    const r = await loginAdmin(ADMIN_EMAIL, ADMIN_PW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const me = await currentAdmin(r.token);
    expect(me?.email).toBe(ADMIN_EMAIL);
  });

  it("THE GUARANTEE — a customer session token is not an admin session", async () => {
    const { loginCustomer, currentAdmin } = setup();
    const c = await loginCustomer("dealer@example.com", "demo1234", true);
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    // the customer's own token, handed to the admin resolver
    expect(await currentAdmin(c.token)).toBeNull();
  });

  it("customer credentials cannot open an admin session", async () => {
    const { loginAdmin } = setup();
    const stolen = await loginAdmin("dealer@example.com", "demo1234");
    expect(stolen.ok).toBe(false);
  });

  it("admin credentials cannot open a customer session", async () => {
    const { loginCustomer } = setup();
    const wrong = await loginCustomer(ADMIN_EMAIL, ADMIN_PW, false);
    expect(wrong.ok).toBe(false);
  });

  it("wrong password is refused with the same generic error (no enumeration)", async () => {
    const { loginAdmin } = setup();
    const bad = await loginAdmin(ADMIN_EMAIL, "not-the-password");
    const missing = await loginAdmin("nobody@gemooo.com", "whatever");
    expect(bad.ok).toBe(false);
    expect(missing.ok).toBe(false);
    if (!bad.ok && !missing.ok) expect(bad.error).toBe(missing.error);
  });

  it("logout kills the admin session", async () => {
    const { loginAdmin, logoutAdmin, currentAdmin } = setup();
    const r = await loginAdmin(ADMIN_EMAIL, ADMIN_PW);
    if (!r.ok) throw new Error("login failed");
    await logoutAdmin(r.token);
    expect(await currentAdmin(r.token)).toBeNull();
  });

  it("an expired admin session resolves to null", async () => {
    const { loginAdmin } = setup();
    const r = await loginAdmin(ADMIN_EMAIL, ADMIN_PW);
    if (!r.ok) throw new Error("login failed");
    const db = setup().db; // fresh clock: resolve far in the future
    void db;
    const later = makeGetCurrentAdmin({
      adminSessions: setupSessionsFrom(r.token),
      admins: { getById: async () => ({ id: "dev-admin", email: ADMIN_EMAIL, createdAt: "" }), getByEmail: async () => null, create: async (a) => a },
      now: () => "2030-01-01T00:00:00.000Z",
    });
    expect(await later(r.token)).toBeNull();
  });
});

/** Minimal stand-in session store holding one already-expired session. */
function setupSessionsFrom(token: string) {
  const store = new Map([
    [token, { token, adminId: "dev-admin", createdAt: "2026-07-16T12:00:00.000Z", expiresAt: "2026-07-17T12:00:00.000Z" }],
  ]);
  return {
    async create() {},
    async getByToken(t: string) {
      return store.get(t) ?? null;
    },
    async deleteByToken(t: string) {
      store.delete(t);
    },
  };
}
