"use client";

/**
 * APP EDGE (client) — dashboard interactivity: plan upgrade via a chosen payment
 * method (PayPal → redirect to PayPal; Bank → show transfer details to pay to),
 * plus reveal history. Which methods appear is driven by /api/payment-options,
 * so a method the admin hasn't configured never shows.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PLANS, type PlanId } from "@/contracts/customer";
import type { PaymentOptions } from "@/contracts/payment";

interface BankOrder {
  reference: string;
  amountUsd: number;
  planLabel: string;
  bank: { bankName: string; accountName: string; accountNumber: string; swiftOrIfsc: string; instructions: string };
}

const overlay: React.CSSProperties = {
  position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", display: "grid",
  placeItems: "center", zIndex: 50, padding: 16,
};
const sheet: React.CSSProperties = {
  background: "var(--card, #fff)", color: "inherit", borderRadius: 14, padding: 24,
  maxWidth: 460, width: "100%", boxShadow: "0 20px 60px rgba(0,0,0,.35)",
};

export function BuyCredits({ currentPlan }: { currentPlan: string; customerId: string }) {
  const router = useRouter();
  const [options, setOptions] = useState<PaymentOptions | null>(null);
  const [chosen, setChosen] = useState<PlanId | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [bankInfo, setBankInfo] = useState<BankOrder | null>(null);
  const [note, setNote] = useState("");
  const [banner, setBanner] = useState("");

  useEffect(() => {
    fetch("/api/payment-options").then((r) => r.json()).then(setOptions).catch(() => setOptions({ paypalEnabled: false, bank: null }));
    // PayPal sends the buyer back with ?checkout=success|failed|cancelled
    const p = new URLSearchParams(window.location.search).get("checkout");
    if (p === "success") setBanner("✓ Payment received — your plan is upgraded.");
    else if (p === "failed") setBanner("✕ PayPal didn't complete the payment. Nothing was charged.");
    else if (p === "cancelled") setBanner("Checkout cancelled — no changes were made.");
    if (p) {
      window.history.replaceState({}, "", "/dashboard");
      router.refresh();
    }
  }, [router]);

  const noMethods = options !== null && !options.paypalEnabled && !options.bank;

  async function payPaypal(plan: PlanId) {
    setBusy("paypal");
    setNote("");
    const res = await fetch("/api/checkout/paypal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan }),
    }).then((r) => r.json());
    if (res.ok) {
      window.location.assign(res.approveUrl); // off to PayPal
      return;
    }
    setBusy(null);
    setNote(res.error === "paypal_unavailable" ? "PayPal isn't available right now." : "Couldn't start PayPal checkout.");
  }

  async function payBank(plan: PlanId) {
    setBusy("bank");
    setNote("");
    const res = await fetch("/api/checkout/bank", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan }),
    }).then((r) => r.json());
    setBusy(null);
    if (res.ok) {
      setChosen(null);
      setBankInfo(res);
    } else {
      setNote(res.error === "bank_unavailable" ? "Bank transfer isn't available right now." : "Couldn't start a bank order.");
    }
  }

  function closeAll() {
    setChosen(null);
    setBankInfo(null);
    setNote("");
  }

  return (
    <div className="panel-block">
      <h2>Plans &amp; credits</h2>
      {banner && (
        <div className="form-error" style={{ color: banner.startsWith("✓") ? "var(--green)" : undefined, marginBottom: 10 }}>
          {banner}
        </div>
      )}
      <div className="pricing">
        {(Object.entries(PLANS) as [PlanId, (typeof PLANS)[PlanId]][])
          .filter(([id]) => id !== "free")
          .map(([id, plan]) => (
            <div className={`plan${id === "pro" ? " featured" : ""}`} key={id}>
              {id === "pro" && <div className="flag">MOST POPULAR</div>}
              <h3>{plan.label}{currentPlan === id ? " · current" : ""}</h3>
              <div className="price">${plan.priceUsd}<small>/mo</small></div>
              <div className="cr">{plan.credits} credits/mo</div>
              <button className="btn btn-reveal" disabled={busy !== null} onClick={() => setChosen(id)}>
                {currentPlan === id ? "Renew now" : `Upgrade to ${plan.label}`}
              </button>
            </div>
          ))}
      </div>
      {noMethods && (
        <div className="form-error" style={{ marginTop: 8 }}>
          Payments aren&apos;t set up yet — please check back soon.
        </div>
      )}
      {note && <div className="form-error">{note}</div>}

      {/* method chooser */}
      {chosen && !bankInfo && (
        <div style={overlay} onClick={closeAll}>
          <div style={sheet} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Upgrade to {PLANS[chosen].label}</h3>
            <p className="tagline" style={{ marginTop: -6 }}>
              ${PLANS[chosen].priceUsd} · {PLANS[chosen].credits} credits/mo — choose how to pay
            </p>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              {options?.paypalEnabled && (
                <button className="btn btn-reveal" disabled={busy !== null} onClick={() => payPaypal(chosen)}>
                  {busy === "paypal" ? "Redirecting to PayPal…" : "Pay with PayPal"}
                </button>
              )}
              {options?.bank && (
                <button className="btn" disabled={busy !== null} onClick={() => payBank(chosen)}>
                  {busy === "bank" ? "Preparing…" : "Pay by bank transfer"}
                </button>
              )}
              {!options?.paypalEnabled && !options?.bank && (
                <div className="form-error">No payment methods are available right now.</div>
              )}
            </div>
            {note && <div className="form-error" style={{ marginTop: 8 }}>{note}</div>}
            <button className="btn" style={{ marginTop: 14, width: "100%" }} onClick={closeAll}>Cancel</button>
          </div>
        </div>
      )}

      {/* bank transfer details */}
      {bankInfo && (
        <div style={overlay} onClick={closeAll}>
          <div style={sheet} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Bank transfer — {bankInfo.planLabel}</h3>
            <p className="tagline" style={{ marginTop: -6 }}>
              Transfer <b>${bankInfo.amountUsd}</b> using the reference below. Your credits are added once we confirm the
              transfer (usually within a business day).
            </p>
            <div style={{ display: "grid", gap: 6, margin: "14px 0", fontSize: 14 }}>
              <Row label="Reference (important)" value={bankInfo.reference} strong />
              <Row label="Bank" value={bankInfo.bank.bankName} />
              <Row label="Account name" value={bankInfo.bank.accountName} />
              <Row label="Account number" value={bankInfo.bank.accountNumber} />
              <Row label="SWIFT / IFSC" value={bankInfo.bank.swiftOrIfsc} />
            </div>
            {bankInfo.bank.instructions && (
              <p className="tagline" style={{ fontSize: 13 }}>{bankInfo.bank.instructions}</p>
            )}
            <button className="btn btn-reveal" style={{ marginTop: 10, width: "100%" }} onClick={closeAll}>
              Done — I&apos;ll make the transfer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid rgba(128,128,128,.2)", padding: "4px 0" }}>
      <span style={{ opacity: 0.7 }}>{label}</span>
      <span style={{ fontWeight: strong ? 700 : 500, fontFamily: strong ? "monospace" : undefined, textAlign: "right" }}>
        {value || "—"}
      </span>
    </div>
  );
}

export interface RevealRow {
  revealId: string;
  igHandle: string;
  businessName: string | null;
  tier: string;
  creditsSpent: number;
  revealedAt: string;
}

export function RevealHistory({ rows }: { rows: RevealRow[] }) {
  return (
    <div className="panel-block">
      <h2>Reveal history</h2>
      {rows.length === 0 ? (
        <p className="tagline">No reveals yet — open the lead board and unlock your first contact.</p>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Lead</th><th>Tier</th><th>Credits</th><th>When</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.revealId}>
                <td>{r.businessName ?? ""} <span className="card-handle">@{r.igHandle}</span></td>
                <td><span className={`badge tier-${r.tier}`}>{r.tier}</span></td>
                <td>{r.creditsSpent}</td>
                <td>{r.revealedAt.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
