"use client";

/**
 * APP EDGE (client) — the engine control: plan AND run in one place.
 * Type the EXACT number of posts to scrape; the Apify cost updates live; the
 * button then scrapes exactly that many posts (not a fixed 40/tag). Styling:
 * admin.module.css only.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ScrapePlan } from "@/contracts/scrape-plan";
import s from "../admin/admin.module.css";

function usd(n: number): string {
  return n > 0 && n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`;
}

type Note = { text: string; bad: boolean } | null;

export function ScrapePlanner({ apifyLive }: { apifyLive: boolean }) {
  const router = useRouter();
  // plain text box, not a number-stepper — the user just types how many posts.
  const [postsText, setPostsText] = useState("10");
  const posts = Math.min(10000, Number(postsText) || 0);
  const [plan, setPlan] = useState<ScrapePlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  // live cost estimate as the number changes (debounced)
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/admin/scrape-plan?posts=${posts}`);
      const data = (await res.json()) as ScrapePlan;
      if (!cancelled) setPlan(data);
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [posts]);

  // run EXACTLY `posts` posts
  async function run() {
    setBusy(true);
    setNote({ text: `› scraping ${posts} posts…`, bad: false });
    const summary = await fetch(`/api/cron/daily?posts=${posts}`).then((r) => r.json());
    setBusy(false);
    setNote(
      summary.error
        ? { text: `✕ ${summary.error}`, bad: true }
        : {
            // demo spends nothing — show $0. Only a real Apify run reports real cost.
            text: `✓ scanned ${summary.postsScanned} posts · ${summary.newLeads} new leads · ${summary.mentionsCaptured} mentions · ${apifyLive ? `$${summary.costUsd} spent` : "$0 (free demo)"}${summary.stoppedByBudget ? " · ⚠ hit budget cap" : ""}`,
            bad: false,
          },
    );
    router.refresh();
  }

  return (
    <section className={s.cell}>
      <span className={s.br1} /><span className={s.br2} />
      <div className={s.cellHead}>
        <span className={s.label}>engine · scrape</span>
        {plan && <span className={s.meta}>{plan.dbTotalLeads.toLocaleString()} leads in database</span>}
      </div>

      <div className={s.row} style={{ marginBottom: 14, alignItems: "flex-end" }}>
        <div className={s.field} style={{ width: 120 }}>
          <span className={s.fieldLabel}>posts to scrape</span>
          <input
            className={s.input}
            type="text"
            inputMode="numeric"
            placeholder="10"
            value={postsText}
            onChange={(e) => setPostsText(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        <div className={s.field}>
          <span className={s.fieldLabel}>apify cost</span>
          <div className={s.planTotal}>{plan ? usd(plan.cost.total) : "…"}</div>
        </div>
        <button className={s.run} disabled={busy || posts < 1} onClick={run} style={{ marginLeft: "auto" }}>
          {busy ? "▶ scraping…" : `▶ scrape ${posts || 0} posts now`}
        </button>
      </div>

      <div className={`${s.console} ${note ? (note.bad ? s.bad : "") : s.idle}`}>
        {note?.text ?? "› idle — enter a number and scrape, or the nightly cron runs the default"}
      </div>

      {plan && (
        <>
          <table className={s.table} style={{ marginTop: 12 }}>
            <thead>
              <tr><th>stage</th><th>work</th><th>rate</th><th>cost</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className={s.tag}>discover</td>
                <td className={s.num}>{plan.postsToScrape.toLocaleString()} posts <span style={{ opacity: 0.6 }}>(exact)</span></td>
                <td className={s.num}>{usd(plan.assumptions.pricePerPost)}/post</td>
                <td className={s.stateOn}>{usd(plan.cost.discover)}</td>
              </tr>
              <tr>
                <td className={s.tag}>enrich</td>
                <td className={s.num}>~{plan.profilesToEnrich.toLocaleString()} profiles</td>
                <td className={s.num}>{usd(plan.assumptions.pricePerProfile)}/profile</td>
                <td className={s.stateOn}>{usd(plan.cost.enrich)}</td>
              </tr>
              <tr>
                <td className={s.tag}>email</td>
                <td className={s.num}>~{plan.emailsToScrape.toLocaleString()} sites</td>
                <td className={s.num}>{usd(plan.assumptions.pricePerEmail)}/email</td>
                <td className={s.stateOn}>{usd(plan.cost.email)}</td>
              </tr>
              <tr>
                <td className={s.tag} style={{ fontWeight: 700 }}>total</td>
                <td /><td />
                <td className={s.value} style={{ fontSize: 15 }}>{usd(plan.cost.total)}</td>
              </tr>
            </tbody>
          </table>

          <p className={s.planNote}>
            {apifyLive ? (
              <>› APIFY_TOKEN set — scraping {plan.postsToScrape} posts will spend about {usd(plan.cost.total)} and
              yield ~{plan.expectedNewLeads} new leads.</>
            ) : (
              <>› free demo scraper active — this run costs <b>$0</b> and adds up to {plan.postsToScrape} demo leads
              (the demo mints one buyer per post). The {usd(plan.cost.total)} is what {plan.postsToScrape} posts
              would cost on real Apify, where ~{plan.expectedNewLeads} would be new leads (set APIFY_TOKEN).</>
            )}
          </p>
          <p className={s.planNote} style={{ opacity: 0.7 }}>
            › posts cost is EXACT; enrich/email are estimated at {plan.assumptions.yieldPer100Posts.toFixed(0)} new
            leads / 100 posts (your active hashtags) and {Math.round(plan.assumptions.emailScrapeFraction * 100)}%
            needing a website email scrape.
          </p>
        </>
      )}
    </section>
  );
}
