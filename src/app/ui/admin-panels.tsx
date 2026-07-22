"use client";

/**
 * APP EDGE (client) — admin interactivity: run job, hashtag add/toggle,
 * settings form. Calls admin APIs; all rules live server-side.
 *
 * Styling comes from admin.module.css ONLY — never globals.css. The customer
 * board shares those global classes, so restyling here through them would
 * silently redesign the lead board.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminSettings, HashtagRecord } from "@/contracts/pipeline";
import s from "../admin/admin.module.css";

type Note = { text: string; bad: boolean } | null;

export function AdminPanels({ hashtags, settings }: { hashtags: HashtagRecord[]; settings: AdminSettings }) {
  const router = useRouter();
  const [note, setNote] = useState<Note>(null);
  const [newTag, setNewTag] = useState("");
  const [leadsPerDay, setLeadsPerDay] = useState(settings.leadsPerDay);
  const [cap, setCap] = useState(settings.dailyBudgetCapUsd);
  const [emailOn, setEmailOn] = useState(settings.emailScraperEnabled);

  async function addTag(e: React.FormEvent) {
    e.preventDefault();
    if (!newTag.trim()) return;
    const res = await fetch("/api/admin/hashtags", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tag: newTag }),
    }).then((r) => r.json());
    setNote("error" in res ? { text: "✕ invalid tag", bad: true } : { text: `✓ #${res.tag} added`, bad: false });
    setNewTag("");
    router.refresh();
  }

  async function toggleTag(tag: string, isActive: boolean) {
    await fetch("/api/admin/hashtags", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tag, isActive }),
    });
    router.refresh();
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        leadsPerDay: Number(leadsPerDay),
        dailyBudgetCapUsd: Number(cap),
        emailScraperEnabled: emailOn,
      }),
    }).then((r) => r.json());
    setNote(res.ok ? { text: "✓ settings saved", bad: false } : { text: `✕ save failed: ${res.error}`, bad: true });
    router.refresh();
  }

  return (
    <div className={s.grid}>
      <div className={s.stack}>
        <section className={s.cell}>
          <span className={s.br1} /><span className={s.br2} />
          <div className={s.cellHead}>
            <span className={s.label}>parameters</span>
          </div>
          <form className={s.row} onSubmit={saveSettings}>
            <div className={s.field} style={{ width: 96 }}>
              <span className={s.fieldLabel}>leads/day</span>
              <input
                className={s.input}
                type="number"
                min={1}
                max={1000}
                value={leadsPerDay}
                onChange={(e) => setLeadsPerDay(Number(e.target.value))}
              />
            </div>
            <div className={s.field} style={{ width: 96 }}>
              <span className={s.fieldLabel}>cap $/day</span>
              <input
                className={s.input}
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={cap}
                onChange={(e) => setCap(Number(e.target.value))}
              />
            </div>
            <label className={s.check}>
              <input type="checkbox" checked={emailOn} onChange={(e) => setEmailOn(e.target.checked)} />
              email-scraper stage · 17%→57% reachable
            </label>
            <button className={s.ghost} type="submit">save</button>
          </form>
          {note && (
            <div className={`${s.console} ${note.bad ? s.bad : ""}`} style={{ marginTop: 10 }}>
              {note.text}
            </div>
          )}
        </section>
      </div>

      <section className={s.cell}>
        <span className={s.br1} /><span className={s.br2} />
        <div className={s.cellHead}>
          <span className={s.label}>source registry</span>
          <form className={s.row} onSubmit={addTag}>
            <input
              className={s.input}
              style={{ width: 150 }}
              placeholder="#newhashtag"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
            />
            <button className={s.ghost} type="submit">add</button>
          </form>
        </div>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>tag</th>
                <th>state</th>
                <th>yield/100</th>
                <th>last run</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {hashtags.map((h) => (
                <tr key={h.tag}>
                  <td className={s.tag}>#{h.tag}</td>
                  <td className={h.isActive ? s.stateOn : s.stateOff}>{h.isActive ? "● active" : "○ paused"}</td>
                  <td className={s.num}>{h.yieldPer100Posts ?? "—"}</td>
                  <td className={s.num}>{h.lastScrapedAt?.slice(0, 10) ?? "never"}</td>
                  <td>
                    <button className={s.ghost} onClick={() => toggleTag(h.tag, !h.isActive)}>
                      {h.isActive ? "pause" : "activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
