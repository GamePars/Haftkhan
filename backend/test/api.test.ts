import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/http/app.js';
import { createDb, migrate, type Db } from '../src/db.js';
import { loadConfig } from '../src/config.js';
import { validateRun } from '../src/services/anticheat.js';
import { normalizePhone } from '../src/services/auth.js';
import type { FastifyInstance } from 'fastify';

const cfg = loadConfig({
  NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(40), OTP_SECRET: 'y'.repeat(20), DB_DRIVER: 'pglite', RATE_LIMIT: 'false', ZARINPAL_MERCHANT_ID: '11111111-2222-3333-4444-555555555555',
  BAZAAR_API_SECRET: 'test-secret', PAYMENT_CALLBACK_URL: 'http://localhost:8787/v1/payments/zarinpal/callback', PAYMENT_RESULT_URL: 'haftkhan://payment/result',
} as NodeJS.ProcessEnv);
let db: Db, app: FastifyInstance;
const origFetch = globalThis.fetch;

before(async () => {
  db = await createDb(cfg); await migrate(db);
  app = await buildApp({ db, cfg });
  await db.query(`INSERT INTO products (sku, kind, title, amount, currency, price_toman) VALUES ('coins_500','coins','۵۰۰ سکه',500,'coins',49000), ('gems_10','gems','۱۰ گوهر',10,'gems',59000)`);
});
after(async () => { globalThis.fetch = origFetch; await app.close(); await db.close(); });

const json = (r: { payload: string }) => JSON.parse(r.payload);
async function requestOtp(app: FastifyInstance, phone = '09121234567') {
  const g = await app.inject({ method: 'POST', url: '/v1/auth/guest', payload: { deviceId: 'device-abc-123' } });
  const req = await app.inject({ method: 'POST', url: '/v1/auth/otp/request', payload: { phone } });
  return { guestRes: g, guest: json(g), devCode: json(req).devCode as string };
}
async function verifyOtp(app: FastifyInstance, guest: { accessToken: string }, phone: string, code: string) {
  return app.inject({ method: 'POST', url: '/v1/auth/otp/verify', headers: { authorization: 'Bearer ' + guest.accessToken }, payload: { phone, code, deviceId: 'device-abc-123' } });
}
async function registerPhone(app: FastifyInstance, phone = '09121234567') {
  const o = await requestOtp(app, phone);
  const v = await verifyOtp(app, o.guest, phone, o.devCode);
  return { guest: o.guest, verifyRes: v, tokens: json(v) };
}

test('health & readiness', async () => {
  assert.equal((await app.inject('/health')).statusCode, 200);
  const r = await app.inject('/ready'); assert.equal(r.statusCode, 200); assert.equal(json(r).db, 'pglite');
});

test('phone normalisation accepts Persian digits, +98, 0098 and rejects junk', () => {
  assert.equal(normalizePhone('۰۹۱۲۱۲۳۴۵۶۷'), '+989121234567');
  assert.equal(normalizePhone('0912 123 4567'), '+989121234567');
  assert.equal(normalizePhone('+98 912 123 4567'), '+989121234567');
  assert.equal(normalizePhone('00989121234567'), '+989121234567');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone(''), null);
});

test('guest → OTP verify → me; wrong code rejected; guest merged into phone account', async () => {
  const o = await requestOtp(app);
  const bad = await verifyOtp(app, o.guest, '09121234567', '000000');
  assert.equal(bad.statusCode, 400); assert.equal(json(bad).error, 'bad_code');
  const v = await verifyOtp(app, o.guest, '09121234567', o.devCode);
  assert.equal(v.statusCode, 200, v.payload);
  const tokens = json(v);
  assert.equal(tokens.user.guest, false); assert.equal(tokens.user.phone, '+989121234567');
  const me = await app.inject({ method: 'GET', url: '/v1/me', headers: { authorization: 'Bearer ' + tokens.accessToken } });
  assert.equal(me.statusCode, 200); assert.equal(json(me).phone, '+989121234567');
  // the consumed code cannot be replayed
  const replay = await verifyOtp(app, o.guest, '09121234567', o.devCode);
  assert.equal(replay.statusCode, 400);
  // the guest's refresh token was revoked when the account was upgraded
  const r = await app.inject({ method: 'POST', url: '/v1/auth/refresh', payload: { refreshToken: o.guest.refreshToken } });
  assert.equal(r.statusCode, 401);
});

test('OTP throttling: a second request within 60 s is refused', async () => {
  const a = await app.inject({ method: 'POST', url: '/v1/auth/otp/request', payload: { phone: '09351112233' } });
  assert.equal(a.statusCode, 200); assert.ok(json(a).devCode);
  const b = await app.inject({ method: 'POST', url: '/v1/auth/otp/request', payload: { phone: '09351112233' } });
  assert.equal(json(b).ok, false); assert.equal(json(b).error, 'too_fast');
});

test('refresh token rotation and reuse detection', async () => {
  const { tokens } = await registerPhone(app, '09362223344');
  const r1 = await app.inject({ method: 'POST', url: '/v1/auth/refresh', payload: { refreshToken: tokens.refreshToken } });
  assert.equal(r1.statusCode, 200); const t1 = json(r1); assert.notEqual(t1.refreshToken, tokens.refreshToken);
  // reusing the old token is a theft signal → everything revoked
  const r2 = await app.inject({ method: 'POST', url: '/v1/auth/refresh', payload: { refreshToken: tokens.refreshToken } });
  assert.equal(r2.statusCode, 401);
  const r3 = await app.inject({ method: 'POST', url: '/v1/auth/refresh', payload: { refreshToken: t1.refreshToken } });
  assert.equal(r3.statusCode, 401);
});

test('cloud save round-trip and conflict detection', async () => {
  const { tokens } = await registerPhone(app, '09373334455');
  const h = { authorization: 'Bearer ' + tokens.accessToken };
  const put = await app.inject({ method: 'PUT', url: '/v1/me/save', headers: h, payload: { revision: 0, save: { wallet: { coins: 10 }, records: { best: 99 } } } });
  assert.equal(put.statusCode, 200); assert.equal(json(put).revision, 1);
  const stale = await app.inject({ method: 'PUT', url: '/v1/me/save', headers: h, payload: { revision: 0, save: { wallet: { coins: 1 } } } });
  assert.equal(stale.statusCode, 409); assert.equal(json(stale).serverRevision, 1);
  const get = await app.inject({ method: 'GET', url: '/v1/me/save', headers: h });
  assert.equal(json(get).revision, 1); assert.equal(json(get).save.records.best, 99);
  const unauth = await app.inject({ method: 'GET', url: '/v1/me/save' });
  assert.equal(unauth.statusCode, 401);
});

test('anti-cheat: plausible run accepted, impossible run rejected and repeated offences suspend the account', async () => {
  const { tokens } = await registerPhone(app, '09384445566'); const user = tokens.user;
  const h = { authorization: 'Bearer ' + tokens.accessToken };
  const ok = await app.inject({ method: 'POST', url: '/v1/scores', headers: h, payload: { run_id: 'run-test-2026-0001', seed: 4294967000, blessing: 'keen_eye', app_version: '2.1.0-preview', score: 1500, dist: 1200, khan: 4, coins: 150, duration_s: 70, won: false, lap: 0, inputs: { jumps: 20, ducks: 10, powerups: 2, smashed: 3 } } });
  assert.equal(ok.statusCode, 200, ok.payload);
  const storedRun = await db.query<{ payload: { run_id: string; seed: number; blessing: string; app_version: string } }>('SELECT payload FROM scores WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1', [user.id]);
  assert.equal(storedRun.rows[0].payload.run_id, 'run-test-2026-0001');
  assert.equal(storedRun.rows[0].payload.seed, 4294967000);
  assert.equal(storedRun.rows[0].payload.blessing, 'keen_eye');
  assert.equal(storedRun.rows[0].payload.app_version, '2.1.0-preview');
  const cheat = { score: 999999, dist: 90000, khan: 7, coins: 20000, duration_s: 10, won: true, lap: 3, inputs: { jumps: 1, ducks: 0, powerups: 0, smashed: 0 } };
  for (let i = 0; i < 3; i++) {
    const r = await app.inject({ method: 'POST', url: '/v1/scores', headers: h, payload: cheat });
    assert.equal(r.statusCode, 422); assert.equal(json(r).error, 'run_rejected');
  }
  const fourth = await app.inject({ method: 'POST', url: '/v1/scores', headers: h, payload: { score: 10, dist: 10, khan: 1, coins: 0, duration_s: 5, inputs: { jumps: 0, ducks: 0, powerups: 0, smashed: 0 } } });
  assert.equal(fourth.statusCode, 403);
  const strikes = await db.query<{ strikes: number }>('SELECT strikes FROM users WHERE id = $1', [user.id]);
  assert.equal(strikes.rows[0].strikes, 3);
  const ev = await db.query('SELECT reason FROM anti_cheat_events WHERE user_id = $1', [user.id]);
  assert.equal(ev.rows.length, 3);
});

test('validateRun bounds', () => {
  const base = { score: 500, dist: 400, khan: 2, coins: 60, duration_s: 30, won: false, lap: 0, inputs: { jumps: 5, ducks: 2, powerups: 1, smashed: 1 } };
  assert.equal(validateRun(base).ok, true);
  assert.equal((validateRun({ ...base, dist: 400 * 10 }) as { reason: string }).reason, 'dist_too_high');
  assert.equal((validateRun({ ...base, coins: 5000 }) as { reason: string }).reason, 'coins_too_high');
  assert.equal((validateRun({ ...base, score: 500000 }) as { reason: string }).reason, 'score_too_high');
  assert.equal((validateRun({ ...base, won: true }) as { reason: string }).reason, 'won_without_khans');
  assert.equal((validateRun({ ...base, khan: 7 }) as { reason: string }).reason, 'khan_without_distance');
});

test('leaderboard ranks best validated scores per user and reports my rank', async () => {
  const a = await registerPhone(app, '09395556677'); const b = await registerPhone(app, '09416667788');
  const post = (h: Record<string, string>, score: number, dist: number) => app.inject({ method: 'POST', url: '/v1/scores', headers: h, payload: { score, dist, khan: 2, coins: 0, duration_s: Math.ceil(dist / 25), inputs: { jumps: 0, ducks: 0, powerups: 0, smashed: 0 } } });
  await post({ authorization: 'Bearer ' + a.tokens.accessToken }, 800, 700);
  await post({ authorization: 'Bearer ' + b.tokens.accessToken }, 1200, 1000);
  await post({ authorization: 'Bearer ' + a.tokens.accessToken }, 900, 800);
  const lb = await app.inject({ method: 'GET', url: '/v1/leaderboard?scope=weekly', headers: { authorization: 'Bearer ' + a.tokens.accessToken } });
  const body = json(lb);
  const aRows = body.rows.filter((r: { user_id: string }) => r.user_id === a.tokens.user.id);
  assert.equal(aRows.length, 1); assert.equal(aRows[0].score, 900);
  assert.equal(body.rows[0].score, 1200);
  assert.equal(body.me.score, 900);
  assert.equal(typeof body.rows[0].name, 'string');
});

test('shop: products, Zarinpal order → callback credits wallet exactly once (mocked gateway)', async () => {
  const { tokens } = await registerPhone(app, '09427778899');
  const h = { authorization: 'Bearer ' + tokens.accessToken };
  const prods = json(await app.inject('/v1/shop/products'));
  assert.ok(prods.products.some((p: { sku: string }) => p.sku === 'coins_500'));
  let lastBody: Record<string, unknown> = {};
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url); lastBody = init?.body ? JSON.parse(String(init.body)) : {};
    const headers = { 'content-type': 'application/json' };
    if (u.endsWith('/payment/request.json')) return new Response(JSON.stringify({ data: { code: 100, authority: 'S-TEST-AUTH' } }), { status: 200, headers });
    if (u.endsWith('/payment/verify.json')) return new Response(JSON.stringify({ data: { code: 100, ref_id: 123456789, card_pan: '6219-86**-****-1234' } }), { status: 200, headers });
    if (u.includes('/api/validate/')) return new Response(JSON.stringify({ purchaseState: 'purchased' }), { status: 200, headers });
    if (u.includes('/consume/')) return new Response('{}', { status: 200, headers });
    return new Response('{}', { status: 404, headers });
  }) as typeof fetch;
  const order = json(await app.inject({ method: 'POST', url: '/v1/shop/order', headers: h, payload: { sku: 'coins_500', provider: 'zarinpal' } }));
  assert.equal(order.ok, true); assert.ok(order.url.includes('/pg/StartPay/S-TEST-AUTH'));
  assert.equal(lastBody.currency, 'IRT'); assert.equal(lastBody.amount, 49000);
  const cb = await app.inject({ method: 'GET', url: '/v1/payments/zarinpal/callback?Authority=S-TEST-AUTH&Status=OK&order=' + order.orderId });
  assert.equal(cb.statusCode, 302); assert.ok(cb.headers.location.includes('status=ok'));
  const me1 = json(await app.inject({ method: 'GET', url: '/v1/me', headers: h }));
  assert.equal(me1.wallet.coins, 500);
  // replaying the callback must not credit again
  const cb2 = await app.inject({ method: 'GET', url: '/v1/payments/zarinpal/callback?Authority=S-TEST-AUTH&Status=OK' });
  assert.equal(cb2.statusCode, 302);
  const me2 = json(await app.inject({ method: 'GET', url: '/v1/me', headers: h }));
  assert.equal(me2.wallet.coins, 500);
  // Bazaar token verification (idempotent)
  const bz = await app.inject({ method: 'POST', url: '/v1/shop/verify-bazaar', headers: h, payload: { sku: 'gems_10', token: 'TOKEN-abc-123' } });
  assert.equal(json(bz).ok, true);
  const bz2 = await app.inject({ method: 'POST', url: '/v1/shop/verify-bazaar', headers: h, payload: { sku: 'gems_10', token: 'TOKEN-abc-123' } });
  assert.equal(json(bz2).duplicated, true);
  const me3 = json(await app.inject({ method: 'GET', url: '/v1/me', headers: h }));
  assert.equal(me3.wallet.gems, 10);
  globalThis.fetch = origFetch;
});

test('validation errors are 400 with details and never leak internals', async () => {
  const r = await app.inject({ method: 'POST', url: '/v1/auth/otp/request', payload: { phone: 'nope' } });
  assert.equal(r.statusCode, 400); assert.equal(json(r).error, 'validation_error');
  const r2 = await app.inject({ method: 'POST', url: '/v1/auth/otp/request', payload: { phone: '0912' } });
  assert.equal(r2.statusCode, 400);
});

test('telemetry batch is stored and bounded', async () => {
  const { tokens } = await registerPhone(app, '09438889900');
  const h = { authorization: 'Bearer ' + tokens.accessToken };
  const r = await app.inject({ method: 'POST', url: '/v1/telemetry', headers: h, payload: { events: [{ name: 'run_start', data: { a: 1 } }, { name: 'run_end', data: {} }] } });
  assert.equal(json(r).accepted, 2);
  const tooMany = await app.inject({ method: 'POST', url: '/v1/telemetry', headers: h, payload: { events: Array.from({ length: 51 }, (_, i) => ({ name: 'e' + i })) } });
  assert.equal(tooMany.statusCode, 400);
});

test('CORS preflight allows PUT/DELETE with authorization (cloud save + account deletion)', async () => {
  const r = await app.inject({ method: 'OPTIONS', url: '/v1/me/save', headers: { origin: 'http://localhost:5173', 'access-control-request-method': 'PUT', 'access-control-request-headers': 'authorization,content-type' } });
  assert.equal(r.statusCode, 204);
  assert.ok(String(r.headers['access-control-allow-methods']).includes('PUT'));
  assert.ok(String(r.headers['access-control-allow-methods']).includes('DELETE'));
  assert.ok(String(r.headers['access-control-allow-headers']).includes('authorization'));
});

test('account deletion removes personal data', async () => {
  const { tokens } = await registerPhone(app, '09449990011');
  const h = { authorization: 'Bearer ' + tokens.accessToken };
  await app.inject({ method: 'PUT', url: '/v1/me/save', headers: h, payload: { revision: 0, save: { x: 1 } } });
  const d = await app.inject({ method: 'DELETE', url: '/v1/me', headers: h });
  assert.equal(d.statusCode, 200);
  const row = await db.query<{ phone: string | null; deleted_at: Date | null }>('SELECT phone, deleted_at FROM users WHERE id = $1', [tokens.user.id]);
  assert.equal(row.rows[0].phone, null); assert.ok(row.rows[0].deleted_at);
  const saves = await db.query('SELECT 1 FROM saves WHERE user_id = $1', [tokens.user.id]);
  assert.equal(saves.rows.length, 0);
});
