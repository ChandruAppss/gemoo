/**
 * MODULE — update payment settings (admin only).
 * Concern: merge an admin's edits into the stored PaymentSettings and persist.
 * Two rules that make it safe to edit from a form that never sees the secret:
 *  1. A BLANK PayPal clientSecret means "keep the existing one" — the admin UI
 *     never receives the current secret, so blank must not wipe it.
 *  2. Enabling PayPal without a clientId+secret, or bank without account details,
 *     is rejected — you can't turn on a method that would then fail at checkout.
 * Contract: makeUpdatePaymentSettings(deps) → updatePaymentSettings(patch) → {ok} | error.
 * Deps: PaymentSettingsRepo (injected).
 */
import type { PaymentSettings, PaymentSettingsPatch } from "@/contracts/payment";
import type { PaymentSettingsRepo } from "@/contracts/ports";

export type UpdatePaymentSettingsResult =
  | { ok: true; settings: PaymentSettings }
  | { ok: false; error: "paypal_incomplete" | "bank_incomplete" };

export function makeUpdatePaymentSettings(deps: { paymentSettings: PaymentSettingsRepo }) {
  return async function updatePaymentSettings(
    patch: PaymentSettingsPatch,
  ): Promise<UpdatePaymentSettingsResult> {
    const current = await deps.paymentSettings.get();

    const paypal = { ...current.paypal, ...patch.paypal };
    // blank secret in the patch = keep the stored one (form never carries it)
    if (patch.paypal && (patch.paypal.clientSecret === undefined || patch.paypal.clientSecret === "")) {
      paypal.clientSecret = current.paypal.clientSecret;
    }
    const bank = { ...current.bank, ...patch.bank };

    if (paypal.enabled && (!paypal.clientId || !paypal.clientSecret)) {
      return { ok: false, error: "paypal_incomplete" };
    }
    if (bank.enabled && (!bank.accountName || !bank.accountNumber)) {
      return { ok: false, error: "bank_incomplete" };
    }

    const settings = await deps.paymentSettings.save({ paypal, bank });
    return { ok: true, settings };
  };
}
