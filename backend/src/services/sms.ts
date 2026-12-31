import type { Config } from '../config.js';

export interface SmsProvider {
  name: string;
  /** send an OTP code; must throw on failure */
  sendOtp(phone: string, code: string): Promise<void>;
}

/** Dev/test provider: logs the code instead of sending SMS (never enabled in production). */
export class ConsoleSmsProvider implements SmsProvider {
  name = 'console';
  constructor(private log: { info: (o: unknown, m?: string) => void}) {}
  async sendOtp(phone: string, code: string) { this.log.info({ phone, code }, 'OTP (development mode — not sent)'); }
}

/**
 * Kavenegar "verify/lookup" API.
 * GET https://api.kavenegar.com/v1/{API-KEY}/verify/lookup.json?receptor=09xxxxxxxxx&token=123456&template=name
 * The API key travels in the path — never log the URL.
 */
export class KavenegarProvider implements SmsProvider {
  name = 'kavenegar';
  constructor(private apiKey: string, private template: string) {}
  async sendOtp(phone: string, code: string) {
    const receptor = phone.startsWith('+98') ? '0' + phone.slice(3) : phone;
    const url = new URL(`https://api.kavenegar.com/v1/${encodeURIComponent(this.apiKey)}/verify/lookup.json`);
    url.searchParams.set('receptor', receptor);
    url.searchParams.set('token', code);
    url.searchParams.set('template', this.template);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      const body = (await res.json().catch(() => ({}))) as { return?: { status: number | string } };
      const status = body?.return?.status;
      if (!res.ok || (status !== undefined && Number(status) !== 200)) throw new Error(`kavenegar status ${res.status}/${status}`);
    } finally { clearTimeout(timer); }
  }
}

export function createSmsProvider(cfg: Config, log: { info: (o: unknown, m?: string) => void }): SmsProvider {
  if (cfg.SMS_PROVIDER === 'kavenegar') {
    if (!cfg.KAVENEGAR_API_KEY) throw new Error('KAVENEGAR_API_KEY required');
    return new KavenegarProvider(cfg.KAVENEGAR_API_KEY, cfg.KAVENEGAR_TEMPLATE);
  }
  return new ConsoleSmsProvider(log);
}
