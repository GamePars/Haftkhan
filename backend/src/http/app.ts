import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import sensible from '@fastify/sensible';
import { z } from 'zod';
import type { Db } from '../db.js';
import type { Config } from '../config.js';
import { AuthService, normalizePhone } from '../services/auth.js';
import { createSmsProvider } from '../services/sms.js';
import { ZarinpalProvider, BazaarProvider } from '../services/payments.js';
import { validateRun } from '../services/anticheat.js';

export interface Deps { db: Db; cfg: Config }
declare module 'fastify' { interface FastifyRequest { auth?: { userId: string; guest: boolean } } }

const Phone = z.string().transform((v) => normalizePhone(v)).refine((v): v is string => !!v, 'invalid phone');
const Bearer = (req: FastifyRequest) => { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : null; };

export async function buildApp({ db, cfg }: Deps): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: cfg.LOG_LEVEL, redact: ['req.headers.authorization', 'req.headers.cookie'] }, bodyLimit: 256 * 1024, trustProxy: cfg.TRUST_PROXY === 'true' });
  const auth = new AuthService(db, cfg);
  const sms = createSmsProvider(cfg, app.log);
  const zarinpal = new ZarinpalProvider(cfg);
  const bazaar = new BazaarProvider(cfg);

  await app.register(helmet, { contentSecurityPolicy: cfg.isProd ? undefined : false });
  await app.register(cors, { origin: cfg.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean), methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH'], allowedHeaders: ['authorization', 'content-type', 'x-client'], credentials: false, maxAge: 86400 });
  if (cfg.RATE_LIMIT === 'true') await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });
  await app.register(sensible);

  app.addHook('onRequest', async (req) => {
    const token = Bearer(req);
    if (token) { const a = await auth.verifyAccess(token); if (a) req.auth = { userId: a.sub, guest: a.guest }; }
  });
  const requireAuth = async (req: FastifyRequest) => { if (!req.auth) throw app.httpErrors.unauthorized('login_required'); };
  const ip = (req: FastifyRequest) => (req.ip || '').slice(0, 64);
  const ua = (req: FastifyRequest) => (req.headers['user-agent'] || '').slice(0, 200);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof z.ZodError) return reply.status(400).send({ error: 'validation_error', details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
    if (err && typeof err === 'object' && 'statusCode' in err && typeof (err as { statusCode?: unknown }).statusCode === 'number') {
      const e = err as { statusCode: number; message: string; code?: string };
      if (e.statusCode === 429) return reply.status(429).send({ error: 'rate_limited', message: 'too many requests' });
      return reply.status(e.statusCode).send({ error: e.code || 'error', message: e.message });
    }
    req.log.error({ err }, 'unhandled error');
    return reply.status(500).send({ error: 'internal', message: 'internal error' });
  });

  app.get('/health', async () => ({ ok: true, ts: Date.now() }));
  app.get('/ready', async () => { await db.query('SELECT 1'); return { ok: true, db: db.kind }; });

  // ------------------------------------------------------------------ auth
  app.post('/v1/auth/guest', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const body = z.object({ deviceId: z.string().min(8).max(128).optional() }).parse(req.body ?? {});
    const userId = await auth.createGuest(body.deviceId ?? null);
    const tokens = await auth.sign(userId, true);
    await auth.storeRefresh(userId, tokens.refreshToken, { ua: ua(req), ip: ip(req) });
    return reply.send({ ...tokens, user: { id: userId, name: '', guest: true } });
  });

  app.post('/v1/auth/otp/request', { config: { rateLimit: { max: 6, timeWindow: '1 minute' } } }, async (req) => {
    const body = z.object({ phone: Phone }).parse(req.body);
    const r = await auth.issueOtp(body.phone, ip(req));
    if (!r.ok) return { ok: false, error: r.reason, retryAfterSec: r.retryAfterSec };
    await sms.sendOtp(body.phone, r.code);
    // Never expose the code in production; in dev/test the console provider already logged it and we return it for end-to-end testing.
    return { ok: true, ...(cfg.isProd ? {} : { devCode: r.code }) };
  });

  app.post('/v1/auth/otp/verify', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const body = z.object({ phone: Phone, code: z.string().regex(/^\d{6}$/), deviceId: z.string().min(8).max(128).optional(), name: z.string().trim().max(32).optional() }).parse(req.body);
    const guestId = req.auth && req.auth.guest ? req.auth.userId : null;
    const r = await auth.verifyOtp(body.phone, body.code, guestId, body.deviceId ?? null, ip(req));
    if (!r.ok) return reply.status(400).send({ error: r.reason });
    if (body.name) await db.query('UPDATE users SET display_name = $2, updated_at = now() WHERE id = $1 AND display_name = \'\'', [r.userId, body.name]);
    await auth.revokeAll(r.userId);
    const tokens = await auth.sign(r.userId, false);
    await auth.storeRefresh(r.userId, tokens.refreshToken, { ua: ua(req), ip: ip(req) });
    const u = await db.query<{ display_name: string }>('SELECT display_name FROM users WHERE id = $1', [r.userId]);
    return { ...tokens, user: { id: r.userId, name: u.rows[0]?.display_name ?? '', phone: body.phone, guest: false, isNew: r.isNew } };
  });

  app.post('/v1/auth/refresh', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const body = z.object({ refreshToken: z.string().min(20).max(200) }).parse(req.body);
    const r = await auth.rotate(body.refreshToken, { ua: ua(req), ip: ip(req) });
    if (!r) return reply.status(401).send({ error: 'invalid_refresh' });
    return r.tokens;
  });
  app.post('/v1/auth/logout', { preHandler: requireAuth }, async (req) => { await auth.revokeAll(req.auth!.userId); return { ok: true }; });

  app.get('/v1/me', { preHandler: requireAuth }, async (req) => {
    const u = await db.query<{ id: string; display_name: string; phone: string | null; is_guest: boolean; created_at: Date }>('SELECT id, display_name, phone, is_guest, created_at FROM users WHERE id = $1', [req.auth!.userId]);
    if (!u.rows.length) throw app.httpErrors.notFound('user');
    const w = await db.query<{ currency: string; sum: string }>('SELECT currency, COALESCE(SUM(delta),0)::text AS sum FROM wallet_ledger WHERE user_id = $1 GROUP BY currency', [req.auth!.userId]);
    const wallet = { gems: 0, coins: 0 };
    for (const r of w.rows) wallet[r.currency as 'gems' | 'coins'] = Number(r.sum);
    await db.query('UPDATE users SET last_seen_at = now() WHERE id = $1', [req.auth!.userId]);
    return { id: u.rows[0].id, name: u.rows[0].display_name, phone: u.rows[0].phone, guest: u.rows[0].is_guest, createdAt: u.rows[0].created_at, wallet };
  });
  app.delete('/v1/me', { preHandler: requireAuth }, async (req) => {
    // privacy: anonymise instead of hard-delete so ledger/purchase audit survives; personal data is removed
    await db.transaction(async (tx) => {
      await tx.query('UPDATE users SET phone = NULL, display_name = \'\', deleted_at = now(), is_guest = true WHERE id = $1', [req.auth!.userId]);
      await tx.query('DELETE FROM saves WHERE user_id = $1', [req.auth!.userId]);
      await tx.query('DELETE FROM devices WHERE user_id = $1', [req.auth!.userId]);
      await tx.query('DELETE FROM otp_codes WHERE phone = (SELECT phone FROM users WHERE id = $1)', [req.auth!.userId]);
      await tx.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1', [req.auth!.userId]);
    });
    return { ok: true };
  });

  // ------------------------------------------------------------------ cloud save
  const SaveBody = z.object({ revision: z.number().int().min(0), save: z.record(z.string(), z.unknown()) });
  app.put('/v1/me/save', { preHandler: requireAuth }, async (req, reply) => {
    const body = SaveBody.parse(req.body);
    const size = JSON.stringify(body.save).length;
    if (size > 200_000) return reply.status(413).send({ error: 'save_too_large' });
    const cur = await db.query<{ revision: number }>('SELECT revision FROM saves WHERE user_id = $1', [req.auth!.userId]);
    const serverRev = cur.rows[0]?.revision ?? -1;
    if (serverRev > body.revision) return reply.status(409).send({ error: 'conflict', serverRevision: serverRev });
    await db.query(`INSERT INTO saves (user_id, revision, data, updated_at) VALUES ($1, $2, $3::jsonb, now())
                     ON CONFLICT (user_id) DO UPDATE SET revision = EXCLUDED.revision, data = EXCLUDED.data, updated_at = now()`, [req.auth!.userId, body.revision + 1, JSON.stringify(body.save)]);
    return { ok: true, revision: body.revision + 1 };
  });
  app.get('/v1/me/save', { preHandler: requireAuth }, async (req) => {
    const r = await db.query<{ revision: number; data: unknown; updated_at: Date }>('SELECT revision, data, updated_at FROM saves WHERE user_id = $1', [req.auth!.userId]);
    if (!r.rows.length) return { save: null, revision: -1 };
    return { save: r.rows[0].data, revision: r.rows[0].revision, updatedAt: r.rows[0].updated_at };
  });

  // ------------------------------------------------------------------ scores & leaderboard
  const RunBody = z.object({
    // Optional for backwards compatibility with already-installed 2.0 clients.
    run_id: z.string().min(8).max(80).optional(),
    seed: z.number().int().min(0).max(4_294_967_295).optional(),
    blessing: z.string().min(1).max(64).optional(),
    app_version: z.string().min(1).max(32).optional(),
    score: z.number().int(), dist: z.number().int(), khan: z.number().int(), coins: z.number().int(), duration_s: z.number().int(), won: z.boolean().default(false), lap: z.number().int().default(0),
    inputs: z.object({ jumps: z.number().int(), ducks: z.number().int(), powerups: z.number().int(), smashed: z.number().int() }).default({ jumps: 0, ducks: 0, powerups: 0, smashed: 0 }),
  });
  app.post('/v1/scores', { preHandler: requireAuth, config: { rateLimit: { max: 6, timeWindow: '1 minute' } } }, async (req, reply) => {
    const p = RunBody.parse(req.body);
    const ban = await db.query<{ banned_until: Date | null }>('SELECT banned_until FROM users WHERE id = $1', [req.auth!.userId]);
    if (ban.rows[0]?.banned_until && new Date(ban.rows[0].banned_until).getTime() > Date.now()) return reply.status(403).send({ error: 'leaderboard_suspended' });
    const v = validateRun(p, cfg.MAX_SPEED);
    const week = await db.query<{ w: Date }>(`SELECT date_trunc('week', now())::date AS w`);
    await db.transaction(async (tx) => {
      await tx.query(`INSERT INTO scores (user_id, score, dist, khan, coins, duration_s, won, lap, week, validated, reject_reason, payload) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)`,
        [req.auth!.userId, p.score, p.dist, p.khan, p.coins, p.duration_s, p.won, p.lap, week.rows[0].w, v.ok, v.ok ? null : v.reason, JSON.stringify(p)]);
      if (!v.ok) {
        await tx.query('INSERT INTO anti_cheat_events (user_id, reason, detail) VALUES ($1,$2,$3::jsonb)', [req.auth!.userId, v.reason, JSON.stringify(p)]);
        await tx.query('UPDATE users SET strikes = strikes + 1, banned_until = CASE WHEN strikes + 1 >= 3 THEN now() + interval \'24 hours\' ELSE banned_until END WHERE id = $1', [req.auth!.userId]);
      }
    });
    if (!v.ok) return reply.status(422).send({ ok: false, error: 'run_rejected', reason: v.reason });
    return { ok: true };
  });
  app.get('/v1/leaderboard', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req) => {
    const q = z.object({ scope: z.enum(['weekly', 'all']).default('weekly'), limit: z.coerce.number().int().min(1).max(50).default(25) }).parse(req.query);
    const me = req.auth?.userId;
    const where = q.scope === 'weekly' ? `s.week = date_trunc('week', now())::date AND` : '';
    const sql = `
      WITH best AS (SELECT user_id, MAX(score) AS score FROM scores s WHERE ${where} s.validated GROUP BY user_id),
      ranked AS (SELECT b.user_id, b.score, RANK() OVER (ORDER BY b.score DESC) AS rank FROM best b JOIN users u ON u.id = b.user_id WHERE (u.banned_until IS NULL OR u.banned_until < now()) AND u.deleted_at IS NULL)
      SELECT r.rank, r.score, r.user_id, COALESCE(NULLIF(u.display_name, ''), 'پهلوان بی‌نام') AS name FROM ranked r JOIN users u ON u.id = r.user_id ORDER BY r.rank ASC LIMIT $1`;
    const { rows } = await db.query<{ rank: string; score: number; user_id: string; name: string }>(sql, [q.limit]);
    let meRow: { rank: string; score: number } | null = null;
    if (me) {
      const m = await db.query<{ rank: string; score: number }>(`
        WITH best AS (SELECT user_id, MAX(score) AS score FROM scores s WHERE ${where} s.validated GROUP BY user_id),
        ranked AS (SELECT user_id, score, RANK() OVER (ORDER BY score DESC) AS rank FROM best)
        SELECT rank, score FROM ranked WHERE user_id = $1`, [me]);
      meRow = m.rows[0] ? { rank: m.rows[0].rank, score: m.rows[0].score } : null;
    }
    return { scope: q.scope, rows: rows.map((r) => ({ rank: Number(r.rank), score: r.score, user_id: r.user_id, name: r.name })), me: meRow };
  });

  // ------------------------------------------------------------------ shop & payments
  app.get('/v1/shop/products', async () => {
    const { rows } = await db.query<{ sku: string; kind: string; title: string; amount: number; currency: string; price_toman: number }>('SELECT sku, kind, title, amount, currency, price_toman FROM products WHERE active = true ORDER BY sort_order, price_toman');
    return { currency: 'IRT', products: rows };
  });
  app.post('/v1/shop/order', { preHandler: requireAuth, config: { rateLimit: { max: 6, timeWindow: '1 minute' } } }, async (req) => {
    const body = z.object({ sku: z.string().min(1).max(64), provider: z.enum(['zarinpal', 'bazaar']).default('zarinpal'), idempotencyKey: z.string().max(128).optional() }).parse(req.body);
    const prod = await db.query<{ sku: string; title: string; price_toman: number; kind: string; amount: number; currency: string }>('SELECT sku, title, price_toman, kind, amount, currency FROM products WHERE sku = $1 AND active = true', [body.sku]);
    if (!prod.rows.length) throw app.httpErrors.notFound('product');
    const p = prod.rows[0];
    if (body.provider === 'bazaar') return { ok: false, error: 'use_in_app_billing', message: 'Bazaar purchases are verified through POST /v1/shop/verify-bazaar with the purchase token.' };
    const key = body.idempotencyKey ?? null;
    if (key) { const dup = await db.query<{ id: string; authority: string | null }>('SELECT id, authority FROM orders WHERE idempotency_key = $1 AND user_id = $2', [key, req.auth!.userId]); if (dup.rows.length && dup.rows[0].authority) return { ok: true, orderId: dup.rows[0].id, url: `${zarinpal['base']}/pg/StartPay/${dup.rows[0].authority}` }; }
    const o = await db.query<{ id: string }>(`INSERT INTO orders (user_id, sku, provider, amount_toman, idempotency_key) VALUES ($1,$2,'zarinpal',$3,$4) RETURNING id`, [req.auth!.userId, p.sku, p.price_toman, key]);
    const orderId = o.rows[0].id;
    const pay = await zarinpal.request(p.price_toman, `هفت‌خان — ${p.title}`, cfg.PAYMENT_CALLBACK_URL + '?order=' + orderId);
    await db.query('UPDATE orders SET authority = $2, payload = payload || $3::jsonb WHERE id = $1', [orderId, pay.authority, JSON.stringify({ title: p.title })]);
    return { ok: true, orderId, url: pay.url };
  });
  app.get('/v1/payments/zarinpal/callback', async (req, reply) => {
    const q = z.object({ Authority: z.string().max(200).optional(), Status: z.string().max(20).optional(), order: z.string().uuid().optional() }).parse(req.query);
    const fail = (reason: string) => reply.redirect(cfg.PAYMENT_RESULT_URL + '?status=failed&reason=' + encodeURIComponent(reason));
    if (q.Status !== 'OK' || !q.Authority) return fail('cancelled');
    const o = await db.query<{ id: string; user_id: string; sku: string; amount_toman: number; status: string }>(`SELECT id, user_id, sku, amount_toman, status FROM orders WHERE authority = $1`, [q.Authority]);
    const order = o.rows[0];
    if (!order) return fail('unknown_order');
    if (order.status === 'paid') return reply.redirect(cfg.PAYMENT_RESULT_URL + '?status=ok&order=' + order.id);
    const v = await zarinpal.verify(order.amount_toman, q.Authority);
    if (!v.ok) { await db.query('UPDATE orders SET status = $2 WHERE id = $1', [order.id, 'failed']); return fail('verify'); }
    await creditOrder(db, order.id, order.user_id, order.sku, 'zarinpal', q.Authority, { refId: v.refId, cardPan: v.cardPan });
    return reply.redirect(cfg.PAYMENT_RESULT_URL + '?status=ok&order=' + order.id + '&ref=' + encodeURIComponent(v.refId ?? ''));
  });
  app.get('/v1/shop/orders/:id', { preHandler: requireAuth }, async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const r = await db.query<{ id: string; status: string; sku: string; amount_toman: number; paid_at: Date | null }>('SELECT id, status, sku, amount_toman, paid_at FROM orders WHERE id = $1 AND user_id = $2', [id, req.auth!.userId]);
    if (!r.rows.length) throw app.httpErrors.notFound('order');
    return r.rows[0];
  });
  app.post('/v1/shop/verify-bazaar', { preHandler: requireAuth, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const body = z.object({ sku: z.string().min(1).max(64), token: z.string().min(10).max(512) }).parse(req.body);
    const dup = await db.query('SELECT 1 FROM purchases WHERE token = $1', [body.token]);
    if (dup.rows.length) return { ok: true, duplicated: true };
    const v = await bazaar.validate(body.sku, body.token);
    if (!v.ok) return { ok: false, error: 'purchase_not_valid' };
    await creditOrder(db, null, req.auth!.userId, body.sku, 'bazaar', body.token, v.payload);
    await bazaar.consume(body.token, body.sku);
    return { ok: true };
  });

  // ------------------------------------------------------------------ telemetry
  app.post('/v1/telemetry', { preHandler: requireAuth, config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req) => {
    const body = z.object({ events: z.array(z.object({ name: z.string().min(1).max(64), data: z.record(z.string(), z.unknown()).default({}), t: z.number().int().optional() })).min(1).max(50) }).parse(req.body);
    for (const e of body.events) await db.query('INSERT INTO telemetry (user_id, name, data) VALUES ($1,$2,$3::jsonb)', [req.auth!.userId, e.name, JSON.stringify(e.data).slice(0, 8000)]);
    return { ok: true, accepted: body.events.length };
  });

  return app;
}

/** mark order paid + credit wallet exactly once (idempotent through the unique purchases.token) */
async function creditOrder(db: Db, orderId: string | null, userId: string, sku: string, provider: string, token: string, payload: unknown) {
  await db.transaction(async (tx) => {
    const ins = await tx.query('INSERT INTO purchases (user_id, provider, token, sku, payload) VALUES ($1,$2,$3,$4,$5::jsonb) ON CONFLICT (token) DO NOTHING RETURNING id', [userId, provider, token, sku, JSON.stringify(payload)]);
    if (!ins.rowCount) return; // already credited
    const p = await tx.query<{ kind: string; amount: number; currency: string; price_toman: number }>('SELECT kind, amount, currency, price_toman FROM products WHERE sku = $1', [sku]);
    const prod = p.rows[0];
    if (!prod) throw new Error('unknown product ' + sku);
    if (orderId) await tx.query('UPDATE orders SET status = $2, ref_id = $3, paid_at = now(), payload = payload || $4::jsonb WHERE id = $1', [orderId, 'paid', token, JSON.stringify(payload)]);
    if (prod.kind === 'coins') await tx.query('INSERT INTO wallet_ledger (user_id, currency, delta, reason, ref) VALUES ($1,$2,$3,$4,$5)', [userId, 'coins', prod.amount, 'purchase', token]);
    else if (prod.kind === 'gems') await tx.query('INSERT INTO wallet_ledger (user_id, currency, delta, reason, ref) VALUES ($1,$2,$3,$4,$5)', [userId, 'gems', prod.amount, 'purchase', token]);
    else if (prod.kind === 'remove_ads') await tx.query('INSERT INTO wallet_ledger (user_id, currency, delta, reason, ref) VALUES ($1,$2,$3,$4,$5)', [userId, 'perk', 1, 'remove_ads', token]);
  });
}
