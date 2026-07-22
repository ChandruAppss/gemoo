"use client";

import s from "../admin/admin.module.css";

/** Its own button: it must hit the ADMIN logout, leaving any customer session alone. */
export function AdminLogoutButton() {
  return (
    <button
      className={s.ghost}
      onClick={async () => {
        await fetch("/api/admin/auth/logout", { method: "POST" });
        // hard navigation on auth change — no stale session UI
        window.location.assign("/admin/login");
      }}
    >
      log out
    </button>
  );
}
