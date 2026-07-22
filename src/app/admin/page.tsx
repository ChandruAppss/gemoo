/**
 * APP EDGE — admin dashboard (admin session only): daily stats, budget settings,
 * hashtag registry, manual daily-job trigger.
 * Styling: admin.module.css ONLY — never globals.css (see that file's header).
 */
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";
import { AdminHeader } from "../ui/admin-header";
import { AdminPanels } from "../ui/admin-panels";
import { PaymentsAdmin } from "../ui/payments-admin";
import { ScrapePlanner } from "../ui/scrape-planner";
import s from "./admin.module.css";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const app = wire();
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  const admin = await app.getCurrentAdmin(token);
  if (!admin) redirect("/admin/login");

  const today = new Date().toISOString().slice(0, 10);
  const [stats, hashtags, settings, paySettings, pending] = await Promise.all([
    app.getDailyStats(today),
    app.listHashtags(),
    app.getSettings(),
    app.getPaymentSettings(),
    app.listPendingPayments(),
  ]);

  // NEVER send the PayPal secret to the client — pass a boolean flag instead.
  const paymentView = {
    paypal: {
      enabled: paySettings.paypal.enabled,
      mode: paySettings.paypal.mode,
      clientId: paySettings.paypal.clientId,
      hasSecret: !!paySettings.paypal.clientSecret,
    },
    bank: { ...paySettings.bank },
  };

  const spentPct =
    stats.budgetCapUsd > 0 ? Math.min(100, Math.round((stats.spentTodayUsd / stats.budgetCapUsd) * 100)) : 0;
  const hot = spentPct >= 80; // the cap is the only thing between you and a runaway bill

  return (
    <>
      <AdminHeader />
      <div className={s.room}>
        <div className={s.head}>
          <div>
            <div className={s.title}>Engine</div>
            <div className={s.sub}>volume · budget · sources — {today}</div>
          </div>
          <Link className={s.ghost} href="/admin/runs">see what it scraped →</Link>
        </div>

        <div className={s.readouts}>
          <div className={`${s.cell} ${s.readout}`}>
            <span className={s.br1} /><span className={s.br2} />
            <span className={s.label}>leads today</span>
            <span className={s.value}>{stats.leadsToday}</span>
            <span className={s.meta}>target {stats.leadsPerDayTarget}/day</span>
          </div>

          <div className={`${s.cell} ${s.readout}`}>
            <span className={s.br1} /><span className={s.br2} />
            <span className={s.label}>spent today</span>
            <span className={`${s.value} ${s.gold}`}>${stats.spentTodayUsd}</span>
            <div className={s.gauge}>
              <div className={`${s.gaugeFill} ${hot ? s.hot : ""}`} style={{ width: `${spentPct}%` }} />
            </div>
            <span className={s.meta}>{spentPct}% of cap</span>
          </div>

          <div className={`${s.cell} ${s.readout}`}>
            <span className={s.br1} /><span className={s.br2} />
            <span className={s.label}>budget cap</span>
            <span className={`${s.value} ${s.blue}`}>${stats.budgetCapUsd}</span>
            <span className={s.meta}>hard stop per day</span>
          </div>

          <div className={`${s.cell} ${s.readout}`}>
            <span className={s.br1} /><span className={s.br2} />
            <span className={s.label}>remaining</span>
            <span className={s.value}>${stats.remainingUsd}</span>
            <span className={s.meta}>{hot ? "⚠ nearly spent" : "headroom today"}</span>
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <ScrapePlanner apifyLive={!!app.env.apifyToken} />
        </div>

        <AdminPanels hashtags={hashtags} settings={settings} />

        <div className={s.head} style={{ marginTop: 20 }}>
          <div>
            <div className={s.title}>Payments</div>
            <div className={s.sub}>methods · credentials · confirm bank transfers</div>
          </div>
        </div>
        <PaymentsAdmin settings={paymentView} pending={pending} />
      </div>
    </>
  );
}
