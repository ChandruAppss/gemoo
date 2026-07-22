"use client";

export function LogoutButton() {
  return (
    <button
      className="btn btn-status"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        // hard navigation on auth change (same rule as login) — no stale session UI
        window.location.assign("/");
      }}
    >
      Log out
    </button>
  );
}
