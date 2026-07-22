/**
 * MODULE — payment options (customer-facing).
 * Concern: tell the customer which methods they can actually use right now, and
 * the bank details to transfer to — NEVER the PayPal secret. A method counts as
 * usable only if the admin both enabled it AND filled in the credentials/details.
 * Contract: makeGetPaymentOptions(deps) → getPaymentOptions() → PaymentOptions.
 * Deps: PaymentSettingsRepo (injected).
 */
import type { PaymentOptions } from "@/contracts/payment";
import type { PaymentSettingsRepo } from "@/contracts/ports";

export function makeGetPaymentOptions(deps: { paymentSettings: PaymentSettingsRepo }) {
  return async function getPaymentOptions(): Promise<PaymentOptions> {
    const s = await deps.paymentSettings.get();
    const paypalReady = s.paypal.enabled && !!s.paypal.clientId && !!s.paypal.clientSecret;
    const bankReady = s.bank.enabled && !!s.bank.accountName && !!s.bank.accountNumber;
    return {
      paypalEnabled: paypalReady,
      // strip the `enabled` flag's meaning down to the shown details — no secrets here to strip
      bank: bankReady
        ? {
            enabled: true,
            bankName: s.bank.bankName,
            accountName: s.bank.accountName,
            accountNumber: s.bank.accountNumber,
            swiftOrIfsc: s.bank.swiftOrIfsc,
            instructions: s.bank.instructions,
          }
        : null,
    };
  };
}
