"use client";

/**
 * APP EDGE (client) — admin payments control.
 * Two jobs: (1) configure the payment methods (PayPal credentials + mode, bank
 * details, enable toggles) and (2) confirm bank transfers that have landed,
 * which grants the customer's credits. The PayPal secret is NEVER sent to the
 * client — the server passes only `hasSecret`; leaving the field blank keeps the
 * stored secret. Styling: admin.module.css ONLY.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PendingPayment } from "@/contracts/payment";
import s from "../admin/admin.module.css";

export interface AdminPaymentSettingsView {
  paypal: { enabled: boolean; mode: "sandbox" | "live"; clientId: string; hasSecret: boolean };
  bank: { enabled: boolean; bankName: string; accountName: string; accountNumber: string; swiftOrIfsc: string; instructions: string };
}

type Note = { text: string; bad: boolean } | null;

export function PaymentsAdmin({ settings, pending }: { settings: AdminPaymentSettingsView; pending: PendingPayment[] }) {
  const router = useRouter();
  const [note, setNote] = useState<Note>(null);

  // PayPal
  const [ppEnabled, setPpEnabled] = useState(settings.paypal.enabled);
  const [ppMode, setPpMode] = useState<"sandbox" | "live">(settings.paypal.mode);
  const [ppClientId, setPpClientId] = useState(settings.paypal.clientId);
  const [ppSecret, setPpSecret] = useState(""); // blank = keep stored

  // Bank
  const [bkEnabled, setBkEnabled] = useState(settings.bank.enabled);
  const [bkBankName, setBkBankName] = useState(settings.bank.bankName);
  const [bkAccountName, setBkAccountName] = useState(settings.bank.accountName);
  const [bkAccountNumber, setBkAccountNumber] = useState(settings.bank.accountNumber);
  const [bkSwift, setBkSwift] = useState(settings.bank.swiftOrIfsc);
  const [bkInstructions, setBkInstructions] = useState(settings.bank.instructions);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/payment-settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        paypal: {
          enabled: ppEnabled,
          mode: ppMode,
          clientId: ppClientId.trim(),
          ...(ppSecret ? { clientSecret: ppSecret } : {}), // omit → server keeps stored secret
        },
        bank: {
          enabled: bkEnabled,
          bankName: bkBankName,
          accountName: bkAccountName,
          accountNumber: bkAccountNumber,
          swiftOrIfsc: bkSwift,
          instructions: bkInstructions,
        },
      }),
    }).then((r) => r.json());
    if (res.ok) {
      setNote({ text: "✓ payment settings saved", bad: false });
      setPpSecret("");
      router.refresh();
    } else {
      const msg =
        res.error === "paypal_incomplete"
          ? "✕ PayPal enabled but client id/secret missing"
          : res.error === "bank_incomplete"
            ? "✕ Bank enabled but account name/number missing"
            : "✕ save failed";
      setNote({ text: msg, bad: true });
    }
  }

  async function confirm(paymentId: string) {
    const res = await fetch("/api/admin/payments/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ paymentId }),
    }).then((r) => r.json());
    setNote(
      res.ok
        ? { text: `✓ confirmed — ${res.creditsGranted} credits granted`, bad: false }
        : { text: `✕ ${res.error}`, bad: true },
    );
    router.refresh();
  }

  const bankPending = pending.filter((p) => p.method === "bank");
  const paypalPending = pending.filter((p) => p.method === "paypal");

  return (
    <div className={s.grid} style={{ marginTop: 12 }}>
      {/* config */}
      <section className={s.cell}>
        <span className={s.br1} /><span className={s.br2} />
        <div className={s.cellHead}>
          <span className={s.label}>payment methods</span>
        </div>
        <form onSubmit={save} style={{ display: "grid", gap: 14 }}>
          {/* PayPal */}
          <div>
            <label className={s.check}>
              <input type="checkbox" checked={ppEnabled} onChange={(e) => setPpEnabled(e.target.checked)} />
              enable PayPal {settings.paypal.hasSecret ? "· secret stored ✓" : "· no secret yet"}
            </label>
            <div className={s.row} style={{ marginTop: 8, flexWrap: "wrap" }}>
              <div className={s.field}>
                <span className={s.fieldLabel}>mode</span>
                <select className={s.input} value={ppMode} onChange={(e) => setPpMode(e.target.value as "sandbox" | "live")}>
                  <option value="sandbox">sandbox (test)</option>
                  <option value="live">live (real money)</option>
                </select>
              </div>
              <div className={s.field} style={{ flex: 1, minWidth: 200 }}>
                <span className={s.fieldLabel}>client id</span>
                <input className={s.input} value={ppClientId} onChange={(e) => setPpClientId(e.target.value)} placeholder="PayPal REST client id" />
              </div>
              <div className={s.field} style={{ flex: 1, minWidth: 200 }}>
                <span className={s.fieldLabel}>client secret {settings.paypal.hasSecret ? "(blank = keep)" : ""}</span>
                <input className={s.input} type="password" value={ppSecret} onChange={(e) => setPpSecret(e.target.value)} placeholder={settings.paypal.hasSecret ? "•••••••• stored" : "paste secret"} autoComplete="off" />
              </div>
            </div>
          </div>

          {/* Bank */}
          <div>
            <label className={s.check}>
              <input type="checkbox" checked={bkEnabled} onChange={(e) => setBkEnabled(e.target.checked)} />
              enable bank transfer
            </label>
            <div className={s.row} style={{ marginTop: 8, flexWrap: "wrap" }}>
              <div className={s.field} style={{ flex: 1, minWidth: 160 }}>
                <span className={s.fieldLabel}>bank name</span>
                <input className={s.input} value={bkBankName} onChange={(e) => setBkBankName(e.target.value)} />
              </div>
              <div className={s.field} style={{ flex: 1, minWidth: 160 }}>
                <span className={s.fieldLabel}>account name</span>
                <input className={s.input} value={bkAccountName} onChange={(e) => setBkAccountName(e.target.value)} />
              </div>
              <div className={s.field} style={{ flex: 1, minWidth: 160 }}>
                <span className={s.fieldLabel}>account number</span>
                <input className={s.input} value={bkAccountNumber} onChange={(e) => setBkAccountNumber(e.target.value)} />
              </div>
              <div className={s.field} style={{ flex: 1, minWidth: 160 }}>
                <span className={s.fieldLabel}>SWIFT / IFSC</span>
                <input className={s.input} value={bkSwift} onChange={(e) => setBkSwift(e.target.value)} />
              </div>
            </div>
            <div className={s.field} style={{ marginTop: 8 }}>
              <span className={s.fieldLabel}>instructions to the buyer</span>
              <input className={s.input} value={bkInstructions} onChange={(e) => setBkInstructions(e.target.value)} placeholder="e.g. email the receipt to billing@…" />
            </div>
          </div>

          <button className={s.ghost} type="submit" style={{ justifySelf: "start" }}>save payment settings</button>
          {note && <div className={`${s.console} ${note.bad ? s.bad : ""}`}>{note.text}</div>}
        </form>
      </section>

      {/* pending queue */}
      <section className={s.cell}>
        <span className={s.br1} /><span className={s.br2} />
        <div className={s.cellHead}>
          <span className={s.label}>pending payments</span>
          <span className={s.meta}>{pending.length} awaiting</span>
        </div>
        {pending.length === 0 ? (
          <div className={s.console} style={{ marginTop: 8 }}>› no pending payments</div>
        ) : (
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr><th>method</th><th>plan</th><th>amount</th><th>reference</th><th /></tr>
              </thead>
              <tbody>
                {bankPending.map((p) => (
                  <tr key={p.id}>
                    <td className={s.tag}>bank</td>
                    <td className={s.tag}>{p.plan}</td>
                    <td className={s.num}>${p.amountUsd}</td>
                    <td className={s.num}>{p.reference}</td>
                    <td><button className={s.ghost} onClick={() => confirm(p.id)}>confirm received</button></td>
                  </tr>
                ))}
                {paypalPending.map((p) => (
                  <tr key={p.id}>
                    <td className={s.tag}>paypal</td>
                    <td className={s.tag}>{p.plan}</td>
                    <td className={s.num}>${p.amountUsd}</td>
                    <td className={s.num} style={{ opacity: 0.6 }}>{p.reference.slice(0, 12)}…</td>
                    <td className={s.stateOff}>awaiting buyer</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={s.planNote} style={{ opacity: 0.7 }}>
          › bank transfers are confirmed manually here — clicking “confirm received” grants the plan credits. PayPal grants
          automatically once the buyer approves.
        </p>
      </section>
    </div>
  );
}
