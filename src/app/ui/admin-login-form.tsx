"use client";
// 🛡️ SEALED — admin auth. Broke login twice. Don't restyle/rewire without
// re-running the admin-login checklist (items 68-70). See contracts/admin-auth.ts.

/**
 * APP EDGE (client) — the admin sign-in form.
 * Deliberately its own component, not a mode of the customer AuthForm: they
 * post to different endpoints, set different cookies, and must never be
 * refactored into sharing a "which identity am I?" flag.
 *
 * Styling: admin.module.css ONLY. It used to use .auth-card/.field/.btn-reveal
 * from globals.css — the CUSTOMER login's classes — so restyling the customer
 * button silently restyled this one too.
 */
import { useState } from "react";
import s from "../admin/admin.module.css";

export function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.ok) {
      // one generic message for both unknown email and wrong password
      setError("✕ wrong email or password");
      return;
    }
    // HARD navigation, not router.push: the admin cookie is SameSite=strict and
    // was just set by the fetch above. A soft client nav races the cookie commit
    // — the RSC request for /admin arrives without it, /admin sees "no admin" and
    // bounces back here (the "can't log in" loop). A full load always sends it.
    // Same reason the customer login + logout use window.location.
    window.location.assign("/admin");
  }

  return (
    <form onSubmit={submit} className={s.airlockForm}>
      <div className={s.field}>
        <span className={s.fieldLabel}>admin email</span>
        <input
          className={s.input}
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className={s.field}>
        <span className={s.fieldLabel}>password</span>
        <input
          className={s.input}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      {error && <div className={s.formError}>{error}</div>}
      <button className={`${s.run} ${s.airlockSubmit}`} disabled={busy} type="submit">
        {busy ? "▶ authenticating…" : "▶ sign in"}
      </button>
    </form>
  );
}
