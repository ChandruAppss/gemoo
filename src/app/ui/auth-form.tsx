"use client";

/**
 * APP EDGE (client) — shared login/register form. Presentation only;
 * validation rules live in the auth modules server-side.
 */
import { useState } from "react";
import Link from "next/link";

const ERRORS: Record<string, string> = {
  invalid_email: "That doesn't look like a valid email.",
  weak_password: "Password must be at least 8 characters.",
  email_taken: "An account with this email already exists — log in instead.",
  wrong_credentials: "Wrong email or password.",
};

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    // guard: never leave the user on an endless spinner — 20s cap, then a real message
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 20000);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
        signal: abort.signal,
      });
      const data = await res.json();
      if (!data.ok) {
        setBusy(false);
        setError(ERRORS[data.error] ?? data.error ?? "Something went wrong.");
        return;
      }
      // hard navigation on auth change: flushes all client-side guest state and
      // shows the browser's own progress instead of a silent RSC fetch
      window.location.assign("/dashboard");
    } catch {
      setBusy(false);
      setError("The server took too long to respond. Please try again.");
    } finally {
      clearTimeout(timer);
    }
  }

  return (
    <div className="auth-card">
      <h1>{isRegister ? "Create your account" : "Welcome back"}</h1>
      <p className="hint">
        {isRegister
          ? "Free plan — 3 credits to try real reveals. No card required."
          : "Log in to reveal contacts and manage your pipeline."}
      </p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </div>
        <div className="field">
          <label htmlFor="password">Password{isRegister ? " (min 8 characters)" : ""}</label>
          <input id="password" type="password" required minLength={isRegister ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </div>
        {!isRegister && (
          <label className="remember">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Keep me signed in for 30 days
          </label>
        )}
        <div className="form-error">{error}</div>
        <button className="btn btn-reveal" disabled={busy} type="submit">
          {busy
            ? isRegister ? "Creating your account…" : "Signing in…"
            : isRegister ? "Create account — get 3 free credits" : "Log in"}
        </button>
      </form>
      <div className="auth-alt">
        {isRegister ? (
          <>Already have an account? <Link href="/login">Log in</Link></>
        ) : (
          <>New here? <Link href="/register">Start free</Link></>
        )}
      </div>
      {!isRegister && (
        <div className="demo-box">
          Demo buyer account: <b>dealer@example.com</b> / <b>demo1234</b>
          <span className="demo-note">
            Admin is a separate login — <Link href="/admin/login">/admin/login</Link>
          </span>
        </div>
      )}
    </div>
  );
}
