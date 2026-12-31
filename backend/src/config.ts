import { z } from 'zod';

/** Environment configuration — every secret comes from the environment, never from code. */
const Schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.string().default('info'),
  /** "pg" (production) or "pglite" (zero-setup dev/test). */
  DB_DRIVER: z.enum(['pg', 'pglite']).default('pglite'),
  DATABASE_URL: z.string().optional(),           // postgres://user:pass@host:5432/haftkhan
  PGLITE_DIR: z.string().default('./.data/pglite'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be ≥ 32 chars'),
  ACCESS_TTL_SEC: z.coerce.number().int().default(15 * 60),
  REFRESH_TTL_SEC: z.coerce.number().int().default(30 * 24 * 3600),
  OTP_TTL_SEC: z.coerce.number().int().default(120),
  OTP_SECRET: z.string().min(16, 'OTP_SECRET must be ≥ 16 chars'),
  /** CORS: comma separated origins. "*" is rejected in production. */
  CORS_ORIGINS: z.string().default('*'),
  TRUST_PROXY: z.enum(['true', 'false']).default('true'),
  RATE_LIMIT: z.enum(['true', 'false']).default('true'),
  /** SMS provider */
  SMS_PROVIDER: z.enum(['console', 'kavenegar']).default('console'),
  KAVENEGAR_API_KEY: z.string().optional(),
  KAVENEGAR_TEMPLATE: z.string().default('haftkhan-otp'),
  /** Zarinpal */
  ZARINPAL_MERCHANT_ID: z.string().optional(),
  ZARINPAL_SANDBOX: z.enum(['true', 'false']).default('true'),
  PAYMENT_CALLBACK_URL: z.string().url().default('http://localhost:8787/v1/payments/zarinpal/callback'),
  PAYMENT_RESULT_URL: z.string().default('haftkhan://payment/result'),
  /** Cafe Bazaar */
  BAZAAR_PACKAGE: z.string().default('ir.haftkhan.app'),
  BAZAAR_API_SECRET: z.string().optional(),
  BAZAAR_VALIDATE_URL: z.string().url().default('https://pardakht.cafebazaar.ir/devapi/v2/api/validate'),
  /** Game economy constants shared with the client (anti-cheat bounds) */
  MAX_SPEED: z.coerce.number().default(34),
});

export type Config = z.infer<typeof Schema> & { isProd: boolean };

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = Schema.safeParse(env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error('Invalid configuration: ' + msg);
  }
  const cfg = parsed.data;
  if (cfg.NODE_ENV === 'production') {
    if (cfg.RATE_LIMIT === 'false') throw new Error('Invalid configuration: RATE_LIMIT cannot be disabled in production');
    if (cfg.CORS_ORIGINS.trim() === '*') throw new Error('Invalid configuration: CORS_ORIGINS must be explicit in production');
    if (cfg.SMS_PROVIDER === 'console') throw new Error('Invalid configuration: SMS_PROVIDER=console is not allowed in production');
    if (!cfg.DATABASE_URL && cfg.DB_DRIVER !== 'pglite') throw new Error('Invalid configuration: DATABASE_URL required');
  }
  return { ...cfg, isProd: cfg.NODE_ENV === 'production' };
}
