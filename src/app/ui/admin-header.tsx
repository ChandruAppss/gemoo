/**
 * APP EDGE — the admin surface's own header (server component).
 * Not SiteHeader: the admin surface must not show customer nav, credits, or a
 * customer logout. Shows WHO you are as admin, and nothing about buying.
 */
import Link from "next/link";
import { cookies } from "next/headers";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";
import { AdminLogoutButton } from "./admin-logout-button";
import s from "../admin/admin.module.css";

export async function AdminHeader() {
  const app = wire();
  const admin = await app.getCurrentAdmin((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);

  return (
    <header className={s.nav}>
      <Link href="/admin" className={s.navBrand}>
        💎 Gem<span>ooo</span> <i>· admin</i>
      </Link>
      <nav className={s.navLinks}>
        <Link href="/admin">engine</Link>
        <Link href="/admin/runs">run log</Link>
        {admin && (
          <>
            <span className={s.navWho}>{admin.email}</span>
            <AdminLogoutButton />
          </>
        )}
      </nav>
    </header>
  );
}
