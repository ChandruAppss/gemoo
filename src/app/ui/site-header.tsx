/**
 * APP EDGE — shared site header (server component). Session-aware nav.
 */
import Link from "next/link";
import { cookies } from "next/headers";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";
import { LogoutButton } from "./logout-button";

export async function SiteHeader() {
  const app = wire();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const customer = await app.getCurrentCustomer(token);

  return (
    <header className="site-nav">
      <Link href="/" className="brand nav-brand">💎 Gem<span>ooo</span></Link>
      <nav className="nav-links">
        <Link href="/leads">Leads</Link>
        {customer ? (
          <>
            <Link href="/dashboard">Dashboard</Link>
            <span className="nav-credits"><b>{customer.credits}</b> credits</span>
            <LogoutButton />
          </>
        ) : (
          <>
            <Link href="/login">Log in</Link>
            <Link href="/register" className="nav-cta">Start free</Link>
          </>
        )}
      </nav>
    </header>
  );
}
