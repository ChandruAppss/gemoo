/**
 * ADAPTER — PayPal, via the REST Orders v2 API (production-ready).
 * Concern: implement PayPalPort by talking to PayPal. Credentials arrive per-call
 * (the admin edits them in the DB at runtime), so this adapter holds no secrets
 * and is completely inert until real client id/secret are supplied — it only ever
 * acts when a create/capture call hands it live creds.
 *
 * Flow per PayPal's docs:
 *   1. OAuth2:  POST {base}/v1/oauth2/token   (Basic clientId:secret) → access_token
 *   2. Order:   POST {base}/v2/checkout/orders (intent CAPTURE)       → id + approve link
 *   3. Capture: POST {base}/v2/checkout/orders/{id}/capture           → status COMPLETED
 *
 * base = sandbox → https://api-m.sandbox.paypal.com, live → https://api-m.paypal.com.
 * fetchImpl is injectable so the adapter is unit-testable without the network.
 */
import type { PayPalCreds } from "@/contracts/payment";
import type { PayPalPort } from "@/contracts/ports";

function apiBase(mode: PayPalCreds["mode"]): string {
  return mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

export function makePayPalRest(config?: { fetchImpl?: typeof fetch }): PayPalPort {
  const doFetch = config?.fetchImpl ?? fetch;

  async function accessToken(creds: PayPalCreds): Promise<string> {
    const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString("base64");
    const res = await doFetch(`${apiBase(creds.mode)}/v1/oauth2/token`, {
      method: "POST",
      headers: { authorization: `Basic ${basic}`, "content-type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!res.ok) throw new Error(`PayPal auth failed: ${res.status}`);
    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) throw new Error("PayPal auth: no access_token");
    return json.access_token;
  }

  return {
    async createOrder({ creds, amountUsd, reference, returnUrl, cancelUrl, description }) {
      const token = await accessToken(creds);
      const res = await doFetch(`${apiBase(creds.mode)}/v2/checkout/orders`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              custom_id: reference,
              description: description.slice(0, 127),
              amount: { currency_code: "USD", value: amountUsd.toFixed(2) },
            },
          ],
          application_context: {
            brand_name: "Gemooo",
            user_action: "PAY_NOW",
            return_url: returnUrl,
            cancel_url: cancelUrl,
          },
        }),
      });
      if (!res.ok) throw new Error(`PayPal create-order failed: ${res.status}`);
      const json = (await res.json()) as { id?: string; links?: { rel: string; href: string }[] };
      const approve = json.links?.find((l) => l.rel === "approve" || l.rel === "payer-action");
      if (!json.id || !approve) throw new Error("PayPal create-order: missing id/approve link");
      return { orderId: json.id, approveUrl: approve.href };
    },

    async captureOrder({ creds, orderId }) {
      const token = await accessToken(creds);
      const res = await doFetch(`${apiBase(creds.mode)}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      });
      if (!res.ok) return { ok: false, amountUsd: null };
      const json = (await res.json()) as {
        status?: string;
        purchase_units?: { payments?: { captures?: { amount?: { value?: string } }[] } }[];
      };
      const ok = json.status === "COMPLETED";
      const value = json.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value;
      return { ok, amountUsd: value ? Number(value) : null };
    },
  };
}
