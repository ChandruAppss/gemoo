/**
 * APP EDGE — scrape run history (admin session only).
 * Lists every recorded run; ?run=<id> drills into the leads that run added.
 * All numbers come from the recorded run itself — nothing is recomputed here.
 * Styling: admin.module.css ONLY — never globals.css (the customer board shares those).
 */
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { wire } from "@/connect";
import { ADMIN_SESSION_COOKIE } from "@/contracts/admin-auth";
import { AdminHeader } from "../../ui/admin-header";
import s from "../admin.module.css";

export const dynamic = "force-dynamic";

export default async function ScrapeRunsPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string }>;
}) {
  const app = wire();
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!(await app.getCurrentAdmin(token))) redirect("/admin/login");

  const { run: runId } = await searchParams;
  const runs = await app.listScrapeRuns();
  const detail = runId ? await app.getScrapeRun(runId) : null;

  return (
    <>
      <AdminHeader />
      <div className={s.room}>
        <div className={s.head}>
          <div>
            <div className={s.title}>Run log</div>
            <div className={s.sub}>what the engine actually found, run by run</div>
          </div>
          <Link className={s.ghost} href="/admin">← engine</Link>
        </div>

        <section className={s.cell}>
          <span className={s.br1} /><span className={s.br2} />
          <div className={s.cellHead}>
            <span className={s.label}>history</span>
            <span className={s.meta}>{runs.length} run{runs.length === 1 ? "" : "s"} recorded</span>
          </div>
          {runs.length === 0 ? (
            <p className={s.empty}>
              › no runs recorded yet — trigger one from <Link className={s.tag} href="/admin">engine</Link>
            </p>
          ) : (
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>when</th><th>trigger</th><th>posts</th><th>candidates</th>
                    <th>new leads</th><th>mentions</th><th>cost</th><th>contactable</th><th />
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r.id}>
                      <td className={s.num}>{r.startedAt.slice(0, 16).replace("T", " ")}</td>
                      <td className={r.stoppedByBudget ? s.stateOff : s.stateOn}>
                        {r.trigger}{r.stoppedByBudget ? " ⚠ capped" : ""}
                      </td>
                      <td className={s.num}>{r.postsScanned}</td>
                      <td className={s.num}>{r.candidates}</td>
                      <td className={r.newLeads > 0 ? s.tag : s.num}><b>{r.newLeads}</b></td>
                      <td className={s.num}>{r.mentionsCaptured}</td>
                      <td className={s.stateOn}>${r.costUsd}</td>
                      <td className={s.num}>{Math.round(r.contactableRate * 100)}%</td>
                      <td>
                        {r.newLeads > 0 ? (
                          <Link className={s.ghost} href={`/admin/runs?run=${r.id}`}>view leads</Link>
                        ) : (
                          <span className={s.empty}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {detail && (
          <section className={s.cell} style={{ marginTop: 12 }}>
            <span className={s.br1} /><span className={s.br2} />
            <div className={s.cellHead}>
              <span className={s.label}>leads from this run</span>
              <span className={s.meta}>{detail.run.startedAt.slice(0, 16).replace("T", " ")}</span>
            </div>
            {detail.leads.length === 0 ? (
              <p className={s.empty}>› this run recorded no leads</p>
            ) : (
              <div className={s.tableWrap}>
                <table className={s.table}>
                  <thead>
                    <tr><th>business</th><th>handle</th><th>tier</th><th>type</th><th>country</th><th>followers</th><th>source</th></tr>
                  </thead>
                  <tbody>
                    {detail.leads.map((l) => (
                      <tr key={l.id}>
                        <td>{l.businessName ?? "—"}</td>
                        <td>
                          <a className={s.tag} href={`https://instagram.com/${l.igHandle}`} target="_blank" rel="noreferrer">
                            @{l.igHandle}
                          </a>
                        </td>
                        <td className={l.contactTier === "gold" ? s.stateOn : s.num}>{l.contactTier}</td>
                        <td className={s.num}>{l.businessType.replace("_", " ")}</td>
                        <td className={s.num}>{l.country ?? "unknown"}</td>
                        <td className={s.num}>{l.followers.toLocaleString()}</td>
                        <td className={s.num}>{l.sourceHashtag ? `#${l.sourceHashtag}` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p style={{ marginTop: 12 }}>
              <Link className={s.ghost} href="/admin/runs">close</Link>
            </p>
          </section>
        )}
      </div>
    </>
  );
}
