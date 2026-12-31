import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { Db } from '../db.js';
import type { Config } from '../config.js';

export const hashToken = (secret: string, token: string) => createHmac('sha256', secret).update(token).digest('hex');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Normalise Iranian mobile numbers to E.164 (+989xxxxxxxxx). Returns null when invalid. */
export function normalizePhone(input: string): string | null {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  let s = input.split('').map((c) => { const i = fa.indexOf(c); return i >= 0 ? String(i) : c; }).join('');
  s = s.replace(/[\s\-()]/g, '');
  if (/^(\+98|0098|98)?9\d{9}$/.test(s)) {
    const local = s.replace(/^(\+98|0098|98)/, '');
    return '+98' + local;
  }
  if (/^09\d{9}$/.test(s)) return '+98' + s.slice(1);
  return null;
}

export interface Tokens { accessToken: string; refreshToken: string; expiresIn: number }
export interface AccessToken { sub: string; guest: boolean }

export class AuthService {
  constructor(private db: Db, private cfg: Config) {
    this.key = new TextEncoder().encode(cfg.JWT_SECRET);
  }
  private key: Uint8Array;

  async sign(userId: string, guest: boolean): Promise<Tokens> {
    const now = Math.floor(Date.now() / 1000);
    const accessToken = await new SignJWT({ guest })
      .setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuedAt(now).setIssuer('haftkhan').setAudience('haftkhan-app')
      .setExpirationTime(now + this.cfg.ACCESS_TTL_SEC).sign(this.key);
    const refreshToken = randomBytes(48).toString('base64url');
    return { accessToken, refreshToken, expiresIn: this.cfg.ACCESS_TTL_SEC };
  }

  async verifyAccess(token: string): Promise<AccessToken | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, { issuer: 'haftkhan', audience: 'haftkhan-app' });
      return { sub: payload.sub as string, guest: !!payload.guest };
    } catch { return null; }
  }

  /** store a refresh token (hash at rest); returns false when the parent token is unknown/revoked (reuse → revoke family) */
  async storeRefresh(userId: string, refreshToken: string, meta: { ua: string; ip: string }, parentHash?: string | null) {
    const h = hashToken(this.cfg.OTP_SECRET, refreshToken);
    const expires = new Date(Date.now() + this.cfg.REFRESH_TTL_SEC * 1000);
    await this.db.query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip, replaced_by) VALUES ($1,$2,$3,$4,$5,NULL)', [userId, h, expires, meta.ua.slice(0, 200), meta.ip]);
    if (parentHash) await this.db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1', [parentHash]);
  }

  /** rotate: returns new tokens or null if the refresh token is invalid / reused */
  async rotate(refreshToken: string, meta: { ua: string; ip: string }): Promise<{ userId: string; guest: boolean; tokens: Tokens } | null> {
    const h = hashToken(this.cfg.OTP_SECRET, refreshToken);
    const { rows } = await this.db.query<{ id: string; user_id: string; revoked_at: Date | null; expires_at: Date; replaced_by: string | null; is_guest: boolean }>(
      'SELECT r.id, r.user_id, r.revoked_at, r.expires_at, r.replaced_by, u.is_guest FROM refresh_tokens r JOIN users u ON u.id = r.user_id WHERE r.token_hash = $1', [h]);
    const row = rows[0];
    if (!row) return null;
    if (row.revoked_at) {
      // token reuse detected → revoke everything issued after this token for that user
      await this.db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND created_at >= (SELECT created_at FROM refresh_tokens WHERE id = $2) AND revoked_at IS NULL', [row.user_id, row.id]);
      return null;
    }
    if (new Date(row.expires_at).getTime() < Date.now()) return null;
    const tokens = await this.sign(row.user_id, row.is_guest);
    await this.storeRefresh(row.user_id, tokens.refreshToken, meta, h);
    return { userId: row.user_id, guest: row.is_guest, tokens };
  }

  async revokeAll(userId: string) { await this.db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]); }

  // ---------------- OTP
  async issueOtp(phone: string, ip: string): Promise<{ ok: true; code: string } | { ok: false; reason: string; retryAfterSec: number }> {
    const recent = await this.db.query<{ n: string }>(`SELECT COUNT(*)::text AS n FROM otp_codes WHERE phone = $1 AND created_at > now() - interval '24 hours'`, [phone]);
    if (Number(recent.rows[0].n) >= 5) return { ok: false, reason: 'too_many_today', retryAfterSec: 24 * 3600 };
    const last = await this.db.query<{ created_at: Date }>(`SELECT created_at FROM otp_codes WHERE phone = $1 ORDER BY created_at DESC LIMIT 1`, [phone]);
    if (last.rows[0]) {
      const elapsed = (Date.now() - new Date(last.rows[0].created_at).getTime()) / 1000;
      if (elapsed < 60) return { ok: false, reason: 'too_fast', retryAfterSec: Math.ceil(60 - elapsed) };
    }
    const code = String(randomInt(100000, 1000000));
    await this.db.query('INSERT INTO otp_codes (phone, code_hash, expires_at, ip) VALUES ($1,$2, now() + $3 * interval \'1 second\', $4)', [phone, hashToken(this.cfg.OTP_SECRET, phone + ':' + code), this.cfg.OTP_TTL_SEC, ip]);
    return { ok: true, code };
  }

  /** verifies and consumes; returns user row (created/merged) or null */
  async verifyOtp(phone: string, code: string, guestUserId: string | null, deviceId: string | null, ip: string): Promise<{ ok: true; userId: string; isNew: boolean } | { ok: false; reason: string }> {
    if (!/^\d{6}$/.test(code)) return { ok: false, reason: 'bad_code' };
    const { rows } = await this.db.query<{ id: string; code_hash: string; attempts: number; consumed_at: Date | null; expires_at: Date }>(
      'SELECT id, code_hash, attempts, consumed_at, expires_at FROM otp_codes WHERE phone = $1 ORDER BY created_at DESC LIMIT 1', [phone]);
    const row = rows[0];
    if (!row || row.consumed_at || new Date(row.expires_at).getTime() < Date.now()) return { ok: false, reason: 'expired' };
    if (row.attempts >= 5) return { ok: false, reason: 'too_many_attempts' };
    const expected = hashToken(this.cfg.OTP_SECRET, phone + ':' + code);
    const a = Buffer.from(expected), b = Buffer.from(row.code_hash);
    const valid = a.length === b.length && timingSafeEqual(a, b);
    if (!valid) { await this.db.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [row.id]); return { ok: false, reason: 'bad_code' }; }
    await this.db.query('UPDATE otp_codes SET consumed_at = now() WHERE id = $1', [row.id]);

    return this.db.transaction(async (tx) => {
      const existing = await tx.query<{ id: string }>('SELECT id FROM users WHERE phone = $1 AND deleted_at IS NULL', [phone]);
      let userId: string; let isNew = false;
      if (existing.rows.length) {
        userId = existing.rows[0].id;
        if (guestUserId && guestUserId !== userId) {
          // move the guest's device and save to the real account (guest save is kept as a backup copy in the payload)
          await tx.query('UPDATE devices SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query(`INSERT INTO saves (user_id, revision, data, checksum) SELECT $1, revision + 1, data, checksum FROM saves WHERE user_id = $2
                          ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, revision = saves.revision + 1, updated_at = now()`, [userId, guestUserId]);
          await tx.query('UPDATE scores SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query('UPDATE wallet_ledger SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query('DELETE FROM refresh_tokens WHERE user_id = $1', [guestUserId]);
          await tx.query('UPDATE users SET deleted_at = now() WHERE id = $1', [guestUserId]);
        }
        await tx.query('UPDATE users SET is_guest = false, last_seen_at = now(), updated_at = now() WHERE id = $1', [userId]);
      } else {
        const r = await tx.query<{ id: string }>(`INSERT INTO users (phone, is_guest) VALUES ($1, false) RETURNING id`, [phone]);
        userId = r.rows[0].id; isNew = true;
        if (guestUserId && guestUserId !== userId) {
          await tx.query('UPDATE devices SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query('UPDATE saves SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query('UPDATE scores SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query('UPDATE wallet_ledger SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query('UPDATE refresh_tokens SET user_id = $1 WHERE user_id = $2', [userId, guestUserId]);
          await tx.query('DELETE FROM users WHERE id = $1', [guestUserId]);
        }
      }
      if (deviceId) {
        await tx.query(`INSERT INTO devices (user_id, device_id, platform, last_seen_at) VALUES ($1, $2, 'android', now())
                        ON CONFLICT (user_id, device_id) DO UPDATE SET last_seen_at = now()`, [userId, deviceId.slice(0, 128)]);
      }
      return { ok: true, userId, isNew };
    });
  }

  async createGuest(deviceId: string | null): Promise<string> {
    const r = await this.db.query<{ id: string }>(`INSERT INTO users (is_guest) VALUES (true) RETURNING id`);
    const userId = r.rows[0].id;
    if (deviceId) await this.db.query(`INSERT INTO devices (user_id, device_id, platform) VALUES ($1, $2, 'android') ON CONFLICT DO NOTHING`, [userId, deviceId.slice(0, 128)]);
    return userId;
  }
}

