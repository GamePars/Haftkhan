// Platform bridge: Capacitor/Android plugins when present, graceful web fallbacks (dev/stubs).
import { Api } from './api.js';

export class Platform {
  constructor() {
    this.caps = typeof window !== 'undefined' && !!window.Capacitor && !!window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
    this.android = this.caps && window.Capacitor.getPlatform() === 'android';
    this.api = new Api(this);
    this.session = null;
    // 'sdk' = a real ad SDK answered, 'simulated' = dev stub (web build or AdBridge without SDK), 'none' = unavailable
    this.rewardedMode = 'simulated';
    this.ready = this.api.ensureGuest(this.deviceId()).then((u) => { this.session = u; return this.probeRewarded(); });
  }
  deviceId() {
    let id = localStorage.getItem('hk_device');
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : 'd-' + Date.now() + '-' + Math.random().toString(36).slice(2)); localStorage.setItem('hk_device', id); }
    return id;
  }
  async probeRewarded() {
    if (this.caps && window.Capacitor.Plugins.AdBridge?.isRewardedReady) {
      try { const r = await window.Capacitor.Plugins.AdBridge.isRewardedReady(); this.rewardedMode = r?.ready ? (r.simulated ? 'simulated' : 'sdk') : 'none'; }
      catch (e) { this.rewardedMode = 'none'; }
    } else if (this.caps) this.rewardedMode = 'none'; // native app without the bridge → never promise an ad
    return this.rewardedMode;
  }
  /** rewarded video availability */
  hasRewarded() { return this.rewardedMode !== 'none'; }
  /** resolves true if the user completed the video */
  async showRewarded() {
    if (this.caps && window.Capacitor.Plugins.AdBridge) {
      try { const r = await window.Capacitor.Plugins.AdBridge.showRewarded(); return !!r.completed; } catch (e) { return false; }
    }
    // web fallback: simulate a 2.5 s "ad" so the flow can be tested end-to-end
    await new Promise((r) => setTimeout(r, 2500));
    return true;
  }
  haptic(ms = 8) {
    if (!this.caps || !window.Capacitor.Plugins.Haptics) return;
    try { window.Capacitor.Plugins.Haptics.impact({ style: ms >= 16 ? 'medium' : 'light' }); } catch (e) {}
  }
  /** analytics / telemetry hook (queued offline by the API client) */
  event(name, data = {}) { this.api.event(name, data); }
  /** in-app purchase → returns { ok, orderId } */
  async purchase(sku) {
    if (this.caps && window.Capacitor.Plugins.AdBridge && window.Capacitor.Plugins.AdBridge.purchase) {
      try { return await window.Capacitor.Plugins.AdBridge.purchase({ sku }); } catch (e) { return { ok: false, error: String(e) }; }
    }
    return this.api.purchaseWeb(sku); // web: payment-gateway checkout
  }
}
