import type { Config } from '../config.js';

/* ------------------------------------------------------------------
   Zarinpal REST v4 (web / direct payments in Toman)
   sandbox:  https://sandbox.zarinpal.com   (any UUID as merchant_id; authorities start with "S")
   production: https://payment.zarinpal.com
   request → data.authority → redirect /pg/StartPay/{authority} → callback ?Authority=&Status=OK → verify
   amounts are Rial by default; we send currency: "IRT" so `amount` is in Toman.
   ------------------------------------------------------------------ */
export class ZarinpalProvider {
  name = 'zarinpal';
  private base: string;
  constructor(private cfg: Config) { this.base = cfg.ZARINPAL_SANDBOX === 'true' ? 'https://sandbox.zarinpal.com' : 'https://payment.zarinpal.com'; }
  startPayUrl(authority: string) { return `${this.base}/pg/StartPay/${authority}`; }
  private get merchant() { if (!this.cfg.ZARINPAL_MERCHANT_ID) throw new Error('ZARINPAL_MERCHANT_ID required'); return this.cfg.ZARINPAL_MERCHANT_ID; }

  async request(amountToman: number, description: string, callbackUrl: string, mobile?: string): Promise<{ authority: string; url: string }> {
    const res = await fetch(this.base + '/pg/v4/payment/request.json', {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ merchant_id: this.merchant, amount: amountToman, currency: 'IRT', description: description.slice(0, 250), callback_url: callbackUrl, metadata: mobile ? { mobile } : undefined }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json()) as { data?: { code: number; authority: string; message?: string }; errors?: { code: string; message: string }[] };
    if (!res.ok || !body.data || body.data.code !== 100) throw new Error('zarinpal request failed: ' + JSON.stringify(body.errors ?? body.data));
    return { authority: body.data.authority, url: `${this.base}/pg/StartPay/${body.data.authority}` };
  }

  /** code 100 = paid (first verify), 101 = already verified (idempotent) — both are success. */
  async verify(amountToman: number, authority: string): Promise<{ ok: boolean; refId?: string; cardPan?: string; alreadyVerified: boolean }> {
    const res = await fetch(this.base + '/pg/v4/payment/verify.json', {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ merchant_id: this.merchant, amount: amountToman, authority, currency: 'IRT' }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json()) as { data?: { code: number; ref_id: string | number; card_pan?: string }; errors?: { code: string; message: string }[] };
    const code = body.data?.code;
    if (code === 100 || code === 101) return { ok: true, refId: String(body.data!.ref_id), cardPan: body.data?.card_pan, alreadyVerified: code === 101 };
    return { ok: false, alreadyVerified: false };
  }
}

/* ------------------------------------------------------------------
   Cafe Bazaar in-app purchase verification (server side)
   GET {BAZAAR_VALIDATE_URL}/{package}/inapp/{sku}/purchases/{token}/
   header: CAFEBAZAAR-PISHKHAN-API-SECRET: <secret>
   Consume: POST .../consume/{package}/purchases/  { "purchaseToken": "...", "productId": "..." }
   ------------------------------------------------------------------ */
export class BazaarProvider {
  name = 'bazaar';
  constructor(private cfg: Config) {}
  async validate(sku: string, token: string): Promise<{ ok: boolean; payload: unknown }> {
    if (!this.cfg.BAZAAR_API_SECRET) throw new Error('BAZAAR_API_SECRET required');
    const url = `${this.cfg.BAZAAR_VALIDATE_URL.replace(/\/$/, '')}/${encodeURIComponent(this.cfg.BAZAAR_PACKAGE)}/inapp/${encodeURIComponent(sku)}/purchases/${encodeURIComponent(token)}/`;
    const res = await fetch(url, { headers: { 'CAFEBAZAAR-PISHKHAN-API-SECRET': this.cfg.BAZAAR_API_SECRET }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return { ok: false, payload: await res.text().catch(() => '') };
    const j = (await res.json()) as { purchaseState?: string; consumptionState?: number; developerPayload?: string };
    // Bazaar reports purchaseState "purchased" (0) for valid, unconsumed purchases
    const ok = j.purchaseState === undefined || j.purchaseState === 'purchased' || (j as { purchaseState?: number }).purchaseState === 0;
    return { ok, payload: j };
  }
  async consume(token: string, sku: string): Promise<void> {
    if (!this.cfg.BAZAAR_API_SECRET) throw new Error('BAZAAR_API_SECRET required');
    const url = `${this.cfg.BAZAAR_VALIDATE_URL.replace(/\/$/, '')}/consume/${encodeURIComponent(this.cfg.BAZAAR_PACKAGE)}/purchases/`;
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'CAFEBAZAAR-PISHKHAN-API-SECRET': this.cfg.BAZAAR_API_SECRET }, body: JSON.stringify({ purchaseToken: token, productId: sku }), signal: AbortSignal.timeout(15_000) });
  }
}
