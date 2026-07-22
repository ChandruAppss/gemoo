/**
 * APP EDGE — customer dashboard "Outreach Cockpit" (Direction A).
 * Sidebar + stat row + pipeline donut + usage sparkline + reveal-history table
 * + plan cards. Data comes from the isolated dashboard module via wire(); the
 * interactive parts (buy credits) stay in the existing client widgets.
 */
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { wire } from "@/connect";
import { SESSION_COOKIE } from "@/contracts/auth";
import type { DashboardSummary } from "@/contracts/dashboard";
import { LogoutButton } from "../ui/logout-button";
import { BuyCredits, RevealHistory } from "../ui/dashboard-widgets";
import s from "./dashboard.module.css";

export const dynamic = "force-dynamic";

const PIPE = [
  { key: "contacted", label: "Contacted", color: "var(--blue)" },
  { key: "won", label: "Won", color: "var(--green)" },
  { key: "dead", label: "Dead", color: "var(--red)" },
] as const;

function PipelineDonut({ pipeline, revealedTotal }: { pipeline: DashboardSummary["pipeline"]; revealedTotal: number }) {
  const total = pipeline.contacted + pipeline.won + pipeline.dead;
  if (total === 0) {
    return <p className={s.emptyPipe}>No leads marked yet. Reveal a buyer, message them, then mark them contacted / won / dead — it shows up here.</p>;
  }
  let acc = 0;
  const stops = PIPE.map((p) => {
    const start = (acc / total) * 100;
    acc += pipeline[p.key];
    const end = (acc / total) * 100;
    return `${p.color} ${start}% ${end}%`;
  }).join(", ");
  return (
    <div className={s.donutWrap}>
      <div className={s.donutCenter}>
        <div className={s.donut} style={{ background: `conic-gradient(${stops})` }} />
        <div className={s.donutHole}>
          <div className={s.donutBig}>{revealedTotal}</div>
          <div className={s.donutSmall}>revealed</div>
        </div>
      </div>
      <div className={s.legend}>
        {PIPE.map((p) => (
          <div className={s.legendRow} key={p.key}>
            <span className={s.dot} style={{ background: p.color }} />
            {p.label} <b>{pipeline[p.key]}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function UsageSparkline({ usage }: { usage: DashboardSummary["usage"] }) {
  const max = Math.max(1, ...usage.map((u) => u.credits));
  const pts = usage
    .map((u, i) => `${(i / (usage.length - 1)) * 100},${100 - (u.credits / max) * 100}`)
    .join(" ");
  const spent = usage.reduce((n, u) => n + u.credits, 0);
  return (
    <>
      <svg className={s.spark} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={pts} fill="none" stroke="var(--blue-bright)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className={s.sparkLabel}>{spent} credits spent in the last 14 days</div>
    </>
  );
}

export default async function DashboardPage() {
  const app = wire();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const customer = await app.getCurrentCustomer(token);
  if (!customer) redirect("/login");

  const summary = await app.getDashboardSummary(customer.id);
  if (!summary) redirect("/login");

  const reveals = await app.listReveals(customer.id);
  const revealRows = await Promise.all(
    reveals.map(async (r) => {
      const lead = await app.getLeadById(r.leadId);
      return {
        revealId: r.id,
        igHandle: lead?.igHandle ?? r.leadId,
        businessName: lead?.businessName ?? null,
        tier: r.tier,
        creditsSpent: r.creditsSpent,
        revealedAt: r.revealedAt,
      };
    }),
  );

  const wonRate = summary.pipeline.contacted + summary.pipeline.won > 0
    ? Math.round((summary.pipeline.won / (summary.pipeline.contacted + summary.pipeline.won)) * 100)
    : 0;

  return (
    <div className={s.cockpit}>
      <aside className={s.sidebar}>
        <Link href="/" className={s.brand}>💎 Gem<span>ooo</span></Link>
        <span className={`${s.navItem} ${s.active}`}><span className={s.navIcon}>▚</span> Overview</span>
        <Link href="/leads" className={s.navItem}><span className={s.navIcon}>🔍</span> Lead board</Link>
        <a href="#billing" className={s.navItem}><span className={s.navIcon}>💳</span> Billing</a>
        <span className={s.sideSpacer} />
        <div className={s.sideFoot}>
          <span className={s.sideEmail}>{customer.email}</span>
          <LogoutButton />
        </div>
      </aside>

      <main className={s.main}>
        <div className={s.today}>
          <span>⚡ <b>~100</b> new gem buyers added today — fresh people to reach.</span>
          <Link href="/leads">Browse the board →</Link>
        </div>

        <div className={s.pageHead}>
          <div>
            <div className={s.pageTitle}>Your outreach cockpit</div>
            <div className={s.pageSub}>Signed in as {customer.email}</div>
          </div>
        </div>

        <div className={s.statRow}>
          <div className={s.stat}>
            <div className={s.statLabel}>Credits</div>
            <div className={`${s.statValue} ${summary.lowCredits ? s.warn : s.gold}`}>{summary.credits}</div>
            {summary.lowCredits
              ? <span className={s.lowPill}>Running low — top up</span>
              : <div className={s.statMeta}>{summary.planLabel} plan · {summary.planCredits}/mo</div>}
          </div>
          <div className={s.stat}>
            <div className={s.statLabel}>Buyers revealed</div>
            <div className={s.statValue}>{summary.revealedTotal}</div>
            <div className={s.tierMini}>
              <span className={`${s.tierPip} ${s.g}`}>🥇 {summary.revealedByTier.gold}</span>
              <span className={`${s.tierPip} ${s.s}`}>🥈 {summary.revealedByTier.silver}</span>
            </div>
          </div>
          <div className={s.stat}>
            <div className={s.statLabel}>Pipeline</div>
            <div className={s.statValue}>{summary.pipeline.contacted}<span style={{ fontSize: 18, color: "var(--muted)" }}> → {summary.pipeline.won} won</span></div>
            <div className={s.statMeta}>{wonRate}% of contacted won</div>
          </div>
        </div>

        <div className={s.midGrid}>
          <div className={s.card}>
            <div className={s.cardHead}>Pipeline</div>
            <PipelineDonut pipeline={summary.pipeline} revealedTotal={summary.revealedTotal} />
          </div>
          <div className={s.card}>
            <div className={s.cardHead}>Credits &amp; usage</div>
            <div className={s.creditsBig}>{summary.credits}</div>
            <div className={s.creditsSub}>on your {summary.planLabel} plan</div>
            <UsageSparkline usage={summary.usage} />
            <div className={s.creditsActions}>
              <a href="#billing" className={`${s.miniBtn} ${s.primary}`}>Upgrade</a>
              <a href="#billing" className={s.miniBtn}>Top up</a>
            </div>
          </div>
        </div>

        <RevealHistory rows={revealRows} />

        <div id="billing">
          <BuyCredits currentPlan={customer.plan} customerId={customer.id} />
        </div>
      </main>
    </div>
  );
}
