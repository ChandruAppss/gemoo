// 🛡️ SEALED — admin auth. Broke login twice. Don't restyle/rewire without
// re-running the admin-login checklist (items 68-70). See contracts/admin-auth.ts.
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";
import { AdminLoginForm } from "../../ui/admin-login-form";
import s from "../admin.module.css";

export const dynamic = "force-dynamic";

/**
 * APP EDGE — the airlock into the engine room.
 * Styled from admin.module.css, NOT the customer auth shell: the door should
 * look like the room behind it, and sharing the customer's classes meant a
 * customer restyle silently changed this page too.
 */
export default async function AdminLoginPage() {
  const app = wire();
  // already an admin → straight through
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (await app.getCurrentAdmin(token)) redirect("/admin");

  // Show the dev credentials ONLY when no real admin is configured (env unset).
  // In production you set ADMIN_EMAIL/ADMIN_PASSWORD and this hint disappears —
  // never print real admin credentials on a login page.
  const showDevHint = !app.env.adminEmail;

  return (
    <div className={`${s.airlock} ${s.nav}`}>
      <Link href="/" className={s.airlockBack}>← back to site</Link>
      <section className={`${s.cell} ${s.airlockCell}`}>
        <span className={s.br1} /><span className={s.br2} />
        <div className={s.airlockMark}>
          💎 Gem<span>ooo</span> <i>· admin</i>
        </div>
        <div className={s.cellHead}>
          <span className={s.label}>authenticate</span>
        </div>
        <AdminLoginForm />
        {showDevHint && (
          <p className={s.airlockNote}>
            › dev admin: <b>admin@gemooo.com</b> / <b>admin1234</b>
          </p>
        )}
        <p className={s.airlockNote}>
          › staff only. a customer account cannot sign in here — admin is a separate login.
        </p>
        <p className={s.airlockAlt}>
          looking for your buyer dashboard? <Link href="/login">sign in here</Link>
        </p>
      </section>
    </div>
  );
}
