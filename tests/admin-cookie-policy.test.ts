import { describe, expect, it } from "vitest";
import { ADMIN_COOKIE_OPTIONS } from "@/contracts/admin-auth";

/**
 * GUARD — the admin cookie policy. This exists because SameSite=strict broke
 * admin login TWICE (the cookie is withheld on the post-login navigation, so
 * /admin bounces to /admin/login = "can't log in"). If anyone sets it back to
 * strict, this fails the gate loudly instead of shipping the bug again.
 */
describe("admin cookie policy — the login-breaking setting is pinned", () => {
  it("is Lax, never Strict — Strict withholds the cookie on the login navigation", () => {
    expect(ADMIN_COOKIE_OPTIONS.sameSite).toBe("lax");
    // @ts-expect-error — proving the literal type can't be "strict"
    const _never: "strict" = ADMIN_COOKIE_OPTIONS.sameSite;
    void _never;
  });

  it("is httpOnly and root-scoped", () => {
    expect(ADMIN_COOKIE_OPTIONS.httpOnly).toBe(true);
    expect(ADMIN_COOKIE_OPTIONS.path).toBe("/");
  });
});
