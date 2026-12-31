// Offline-first API client for the Haft Khan backend (auth, cloud save, leaderboards, shop, telemetry).
import { API_BASE, APP_VERSION } from '../config.js';
const BASE_KEY = 'hk_api_base';
export class Api {
  constructor(platform) {
    this.platform = platform;
    this.base = API_BASE.replace(/\/$/, '');
    this.queue = JSON.parse(localStorage.getItem('hk_api_queue') || '[]');
    this.token = localStorage.getItem('hk_token') || null;
    this.refresh = localStorage.getItem('hk_refresh') || null;
    this.user = JSON.parse(localStorage.getItem('hk_user') || 'null');
    this.online = navigator.onLine !== false;
    addEventListener('online', () => { this.online = true; this.flush(); });
    addEventListener('offline', () => { this.online = false; });
  }
  get loggedIn() { return !!this.token; }
  setBase(u) { this.base = u.replace(/\/$/, ''); localStorage.setItem(BASE_KEY, this.base); }

  async req(method, path, body, auth = true, retry = true) {
    const headers = { 'content-type': 'application/json', 'x-client': 'haftkhan/' + APP_VERSION };
    if (auth && this.token) headers.authorization = 'Bearer ' + this.token;
    const res = await fetch(this.base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 401 && auth && retry && this.refresh) { if (await this.refreshToken()) return this.req(method, path, body, auth, false); }
    if (res.status === 401) { this.logout(); throw new Error('unauthorized'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('http ' + res.status));
    return data;
  }
  async refreshToken() {
    try {
      const res = await fetch(this.base + '/v1/auth/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken: this.refresh }) });
      const d = await res.json(); if (!res.ok) return false;
      this.token = d.accessToken; this.refresh = d.refreshToken;
      localStorage.setItem('hk_token', this.token); localStorage.setItem('hk_refresh', this.refresh);
      return true;
    } catch (e) { return false; }
  }
  logout() { this.token = this.refresh = this.user = null; ['hk_token', 'hk_refresh', 'hk_user'].forEach((k) => localStorage.removeItem(k)); }

  /** anonymous device account so cloud save / leaderboards work before phone login */
  async ensureGuest(deviceId) {
    if (this.token) return this.user;
    if (!this.online || location.protocol === 'file:') return null; // offline, or a standalone file with no backend
    if (!this.base && this.platform?.caps) return null; // native app with no API configured: do not POST to the app's own origin
    if (this._guestTriedAt && Date.now() - this._guestTriedAt < 60000) return null; // do not hammer a dead backend every launch
    this._guestTriedAt = Date.now();
    try {
      const d = await this.req('POST', '/v1/auth/guest', { deviceId }, false);
      this.token = d.accessToken; this.refresh = d.refreshToken; this.user = d.user;
      localStorage.setItem('hk_token', this.token); localStorage.setItem('hk_refresh', this.refresh); localStorage.setItem('hk_user', JSON.stringify(d.user));
      return d.user;
    } catch (e) { return null; }
  }
  /** called after every run: validate + publish the score, mirror the save */
  async publishRun(r) {
    if (!this.loggedIn) return;
    await this.submitScore({ run_id: r.runId, seed: r.seed, blessing: r.blessing || undefined, app_version: APP_VERSION, score: r.score, dist: r.dist, khan: r.khan, coins: r.coins, duration_s: Math.round(r.duration), won: !!r.won, lap: r.lap || 0, inputs: r.inputs || { jumps: 0, ducks: 0, powerups: 0, smashed: 0 } });
    await this.pushSave(r.save);
  }
  /** pull server save; returns { adopt: save|null, revision } — caller decides merge by comparing cloud.updatedAt */
  async fetchProfile() { try { return await this.req('GET', '/v1/me'); } catch (e) { return null; } }
  // ---- auth (phone OTP)
  async requestOtp(phone) { return this.req('POST', '/v1/auth/otp/request', { phone }, false); }
  async verifyOtp(phone, code, deviceId) {
    const d = await this.req('POST', '/v1/auth/otp/verify', { phone, code, deviceId, name: this.platform?.store?.data?.player?.name }, false);
    this.token = d.accessToken; this.refresh = d.refreshToken; this.user = d.user;
    localStorage.setItem('hk_token', this.token); localStorage.setItem('hk_refresh', this.refresh); localStorage.setItem('hk_user', JSON.stringify(d.user));
    return d.user;
  }
  // ---- cloud save
  async pushSave(snapshot) {
    if (!this.loggedIn) return false;
    try { await this.req('PUT', '/v1/me/save', { save: snapshot, revision: snapshot.cloud.revision }); return true; } catch (e) { return false; }
  }
  async pullSave() {
    if (!this.loggedIn) return null;
    try { const d = await this.req('GET', '/v1/me/save'); return d.save || null; } catch (e) { return null; }
  }
  // ---- leaderboards
  async leaderboard(scope = 'weekly', khan = null) {
    try { const d = await this.req('GET', '/v1/leaderboard?scope=' + scope + (khan != null ? '&khan=' + khan : ''), null, false); return d; } catch (e) { return null; }
  }
  async submitScore(payload) {
    if (!this.loggedIn) return null;
    try { return await this.req('POST', '/v1/scores', payload); } catch (e) { return null; }
  }
  // ---- shop
  async products() { try { return (await this.req('GET', '/v1/shop/products', null, false)).products; } catch (e) { return []; } }
  async purchaseWeb(sku) { try { return await this.req('POST', '/v1/shop/order', { sku, provider: 'zarinpal' }); } catch (e) { return { ok: false, error: e.message }; } }
  // ---- telemetry
  event(name, data) {
    this.queue.push({ name, data, t: Date.now() });
    if (this.queue.length > 200) this.queue.splice(0, this.queue.length - 200);
    if (this.queue.length >= 10) this.flush();
  }
  async flush() {
    if (!this.online || !this.loggedIn || !this.queue.length) return;
    const batch = this.queue.splice(0, 50);
    try { await this.req('POST', '/v1/telemetry', { events: batch }); } catch (e) { this.queue.unshift(...batch); }
  }
}
