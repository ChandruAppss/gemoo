/**
 * CONTRACT — payments: how a customer pays to upgrade.
 * Two methods, ONE grant. Both PayPal and bank create a PendingPayment; credits
 * are granted exactly once when that record flips pending → paid (idempotent).
 * Admin settings hold the credentials/bank details — never hardcoded here.
 */
import type { PlanId } from "./customer";

export type PaymentMethod = "paypal" | "bank";

/** PayPal credentials + mode. Entered by the admin; secret never sent to the client. */
export interface PayPalConfig {
  enabled: boolean;
  mode: "sandbox" | "live";
  clientId: string;
  clientSecret: string;
}

/** Bank-transfer details shown to the customer. No secrets — these ARE public to the buyer. */
export interface BankConfig {
  enabled: boolean;
  bankName: string;
  accountName: string;
  accountNumber: string;
  swiftOrIfsc: string;
  instructions: string;
}

export interface PaymentSettings {
  paypal: PayPalConfig;
  bank: BankConfig;
}

/** An admin's edit to the settings — each sub-object optional/partial (blank PayPal secret = keep stored). */
export interface PaymentSettingsPatch {
  paypal?: Partial<PayPalConfig>;
  bank?: Partial<BankConfig>;
}

/** What the CUSTOMER is allowed to see — enabled methods + bank details, NO secrets. */
export interface PaymentOptions {
  paypalEnabled: boolean;
  bank: (Omit<BankConfig, "enabled"> & { enabled: true }) | null;
}

export type PaymentStatus = "pending" | "paid" | "cancelled";

/** One upgrade attempt. reference = GEM-XXXX (bank) or the PayPal order id. */
export interface PendingPayment {
  id: string;
  customerId: string;
  plan: PlanId;
  amountUsd: number;
  method: PaymentMethod;
  reference: string;
  status: PaymentStatus;
  createdAt: string;
  confirmedAt: string | null;
}

/** Just the credentials a PayPal API call needs — passed per-call since they live in the DB. */
export interface PayPalCreds {
  mode: "sandbox" | "live";
  clientId: string;
  clientSecret: string;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  paypal: { enabled: false, mode: "sandbox", clientId: "", clientSecret: "" },
  bank: { enabled: false, bankName: "", accountName: "", accountNumber: "", swiftOrIfsc: "", instructions: "" },
};
