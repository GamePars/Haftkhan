// Web Audio for Haft Khan 2.2: generative Persian-modal music (audio/sequencer.js drives audio/instruments.js) and
// sound effects (audio/sfx.js). No audio files. The 2.1 API is kept (ensure/resume/suspend/play/startMusic/stopMusic/
// setMuted/setVolumes/muted/intensity); new: setZone/setBoss/setScene/ui/MUSIC_STYLES. The engine can be built on an
// OfflineAudioContext (new AudioEngine(settings, { context, seed })) for QA renders and WAV previews.
import { createRng, hashSeed, randomSeed, clamp } from './audio/rng.js';
import { MUSIC_STYLES, normalizeStyle, makeSuite, zonePlan } from './audio/suites.js';
import { MusicLayer } from './audio/sequencer.js';
import { createKit } from './audio/instruments.js';
import { impulseBuffer } from './audio/reverb.js';
import { createSfx } from './audio/sfx.js';

const TICK_MS = 60; // scheduler period
const LOOKAHEAD = 0.3; // seconds scheduled ahead of the clock
const FADE = { zone: 1.8, scene: 2.2, in: 0.8, stop: 0.6 }; // crossfades (≥ 1.5 s between suites / zones)
const BUS_SEND = { lead: 0.28, accomp: 0.22, pad: 0.45, drone: 0.08, bass: 0.05, brass: 0.45, celesta: 0.4, harp: 0.35, drums: 0.12, boss: 0.3 }; // reverb send per bus
const DRUM_TRIM = { tombak: 1, def: 0.75, davul: 1 };
// stereo placement: one panner per (layer × bus) — per-voice panners cost more than the oscillators
const BUS_PAN = { lead: -0.08, accomp: 0.22, pad: 0, drone: 0, bass: 0, brass: 0.1, celesta: -0.3, harp: 0.35, drums: 0, boss: 0 };
const LEAD_PAN = { ney: -0.1, santur: -0.12, tar: -0.22, strings: 0, horn: 0.12, celesta: -0.3 };
// Loudness trim per scene (zone −1 = menu) so every khan sits at the same loudness, then the global gain. Peaks: the
// DynamicsCompressor is a gentle limiter (Chromium adds ≈ +1 dB makeup at these settings); a soft-clip shaper after it
// keeps the true peak below −1 dBTP for any input.
export const ZONE_TRIM = { '-1': 2.55, 0: 1.93, 1: 1.52, 2: 2.3, 3: 2.15, 4: 1.26, 5: 1.33, 6: 1.67 };
export const MIX = { music: 1.12, sfx: 0.7, revMusic: 0.5, revSfx: 0.4, limit: { threshold: -4, knee: 6, ratio: 12, attack: 0.002, release: 0.12 }, ceiling: 0.84 };

export class AudioEngine {
  constructor(settings = {}, opts = {}) {
    this.settings = settings || {};
    this.musicVol = this.settings.music ?? 0.6; this.sfxVol = this.settings.sfx ?? 0.9;
    this.muted = false; this.playing = false;
    this.ctx = null; this.kit = null; this.layers = []; this.timer = null;
    this.scene = 'menu'; this.zone = 0; this.boss = false; this.suite = null;
    this.style = normalizeStyle(this.settings.musicStyle);
    this.seed = opts.seed ?? randomSeed(); this.rng = createRng(hashSeed(this.seed, 'engine'));
    this.sfxRng = createRng(hashSeed(this.seed, 'sfx'));
    this._intensity = 0; this._intT = -1;
    this.offline = !!opts.context; this.offlineNow = 0; this._layerN = 0;
    this.stats = { notes: 0, log: [] };
    this._userPaused = false; this._onVis = null;
    this.MUSIC_STYLES = MUSIC_STYLES;
    if (opts.context) { this.ctx = opts.context; this._build(); }
  }

  // ---- graph ------------------------------------------------------------------------------------------
  _build() {
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 1;
    this.limiter = c.createDynamicsCompressor(); // gentle limiter on the peaks (no hard clipping)
    this.limiter.threshold.value = MIX.limit.threshold; this.limiter.knee.value = MIX.limit.knee; this.limiter.ratio.value = MIX.limit.ratio; this.limiter.attack.value = MIX.limit.attack; this.limiter.release.value = MIX.limit.release;
    this.master.connect(this.limiter);
    this.safety = c.createWaveShaper(); // soft clip: linear below 0.6, asymptotic to MIX.ceiling (≈ −1 dBFS)
    { const n = 4096, curve = new Float32Array(n), A = 0.6, B = MIX.ceiling - 0.6; for (let i = 0; i < n; i++) { const x = Math.abs((i * 2) / (n - 1) - 1) * 2; const y = x < A ? x : A + B * (1 - Math.exp(-(x - A) / B)); curve[i] = Math.sign((i * 2) / (n - 1) - 1) * y / 2; } this.safety.curve = curve; this.safety.oversample = '2x'; }
    this.masterHalf = c.createGain(); this.masterHalf.gain.value = 0.5; this.masterOut = c.createGain(); this.masterOut.gain.value = 2;
    this.master.connect(this.masterHalf); this.masterHalf.connect(this.safety); this.safety.connect(this.masterOut); this.masterOut.connect(c.destination);
    this.duck = c.createGain(); this.duck.gain.value = 1; this.duck.connect(this.master); // pause duck for the music (and its reverb)
    this.music = c.createGain(); this.music.gain.value = this.musicVol * MIX.music; this.music.connect(this.duck);
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol * MIX.sfx; this.sfx.connect(this.master);
    this.kit = createKit(c);
    // reverb bus: a hall for the music, a room for the effects (both from generated impulses)
    this.revMusicIn = c.createGain(); this.revMusicIn.gain.value = this.musicVol;
    this.convMusic = c.createConvolver(); this.convMusic.buffer = impulseBuffer(c, { seconds: 2.8, decay: 2.6, seed: 11 });
    this.revMusicOut = c.createGain(); this.revMusicOut.gain.value = MIX.revMusic;
    this.revMusicIn.connect(this.convMusic); this.convMusic.connect(this.revMusicOut); this.revMusicOut.connect(this.duck);
    this.revSfxIn = c.createGain(); this.revSfxIn.gain.value = this.sfxVol;
    this.convSfx = c.createConvolver(); this.convSfx.buffer = impulseBuffer(c, { seconds: 0.55, decay: 0.45, seed: 23, taps: 5 });
    this.revSfxOut = c.createGain(); this.revSfxOut.gain.value = MIX.revSfx;
    this.revSfxIn.connect(this.convSfx); this.convSfx.connect(this.revSfxOut); this.revSfxOut.connect(this.master);
    this.sfxUnit = createSfx(this.kit, c, { dry: this.sfx, wet: this.revSfxIn }, this.sfxRng);
    if (!this.offline && typeof document !== 'undefined') {
      this._onVis = () => {
        if (document.hidden) { if (this.ctx.state === 'running') this.ctx.suspend(); }
        else if (!this._userPaused) { if (this.ctx.state !== 'running') this.ctx.resume(); this._rebase(); }
      };
      document.addEventListener('visibilitychange', this._onVis);
    }
  }
  ensure() {
    if (this.offline) return true;
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC({ latencyHint: 'playback' });
      this._build();
    }
    if (this.ctx.state !== 'running') this.ctx.resume(); // a user gesture: UI sounds may play (music stays ducked while paused)
    return true;
  }
  now() { return this.offline ? this.offlineNow : this.ctx ? this.ctx.currentTime : 0; }

  // ---- volume / mute / lifecycle (2.1 API) -------------------------------------------------------------
  setVolumes(music, sfx) { this.musicVol = +music || 0; this.sfxVol = +sfx || 0; this._applyVolumes(); }
  setMuted(m) { this.muted = !!m; this._applyVolumes(); }
  _applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, on = this.muted ? 0 : 1;
    this.music.gain.setTargetAtTime(this.musicVol * MIX.music * on, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.sfxVol * MIX.sfx * on, t, 0.05);
    this.revMusicIn.gain.setTargetAtTime(this.musicVol * on, t, 0.05);
    this.revSfxIn.gain.setTargetAtTime(this.sfxVol * on, t, 0.05);
  }
  /** pause: music ducks out (no click) and the context suspends; UI sounds are still allowed after a user gesture (ensure) */
  suspend() { if (!this.ctx || this.offline) return; this._userPaused = true; this._duck(0); if (this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (!this.ctx || this.offline) return; this._userPaused = false; this._duck(1); if (this.ctx.state !== 'running') this.ctx.resume(); this._rebase(); }
  _duck(v) { if (!this.ctx) return; const t = this.ctx.currentTime; this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(v, t, 0.08); }
  _rebase() { // after a pause/hidden tab: continue with a fresh bar instead of catching up on lost bars
    const now = this.now();
    for (const L of this.layers) if (L.seq.barStart + L.seq.barDur < now) L.seq.rebase(now + 0.05);
  }

  // ---- effects ----------------------------------------------------------------------------------------
  play(name) {
    if (!this.ctx || this.muted || this.sfxVol <= 0) return;
    if (!this.offline && this.ctx.state !== 'running') return; // a suspended context would queue the cue and burst on resume
    if (name === 'click') return this.ui('click');
    this.sfxUnit.play(name, this.now());
  }
  /** UI sounds: click | open | close | success | error | buy | tab (unknown names fall back to click) */
  ui(name) {
    if (!this.ctx || this.muted || this.sfxVol <= 0) return;
    if (!this.offline && this.ctx.state !== 'running') return;
    this.sfxUnit.play(this.sfxUnit.has(name) ? name : 'click', this.now());
  }

  // ---- scene / zone / boss (new API) -----------------------------------------------------------------
  /** scene: 'menu' (calm) or 'run'. opts: { seed, zone }. A scene change picks a fresh suite and crossfades. */
  setScene(scene, opts = {}) {
    if (scene !== 'menu' && scene !== 'run') return;
    const changed = scene !== this.scene;
    this.scene = scene;
    if (opts.seed != null && (opts.seed >>> 0) !== this.seed) { this.seed = opts.seed >>> 0; this.rng = createRng(hashSeed(this.seed, 'engine')); this.suite = null; } // a new seed = a new suite
    if (opts.zone != null) this.zone = clamp(Math.round(opts.zone), 0, 6);
    this.style = normalizeStyle(this.settings.musicStyle);
    if (scene === 'menu') this.boss = false;
    if (changed) this.suite = null; // every journey (and every return home) gets its own suite
    if (changed && this.playing && this.ctx) this._swap(scene === 'menu' ? -1 : this.zone, FADE.scene);
  }
  /** zone 0..6 — the khan's mood; crossfades over 1.8 s (remembered when called before the run) */
  setZone(zone) {
    zone = clamp(Math.round(zone), 0, 6);
    const prev = this.zone; this.zone = zone;
    if (this.scene !== 'run' || !this.playing || !this.ctx) return;
    if (zone !== prev || !this.layers.some((L) => !L.fading)) this._swap(zone, FADE.zone);
  }
  /** boss trial on/off: the intensity part (davul/tombak patterns, braams, horn stabs, faster) over the current layer */
  setBoss(on) {
    on = !!on; if (on === this.boss) return; this.boss = on;
    this._applyBoss(false);
  }
  setMusicStyle(style) {
    this.style = normalizeStyle(style); this.settings.musicStyle = this.style; this.suite = null;
    if (this.playing && this.ctx) this._swap(this.scene === 'menu' ? -1 : this.zone, FADE.zone);
  }
  /** 0 calm → 1 boss: follows the game's speed/boss state every frame; drives the boss part level and the energy */
  set intensity(v) {
    v = clamp(+v || 0, 0, 1);
    if (Math.abs(v - this._intensity) < 0.01) return;
    this._intensity = v;
    if (!this.ctx || !this.playing) return;
    const now = this.now(); if (now - this._intT < 0.1 && now >= this._intT) return; this._intT = now;
    for (const L of this.layers) {
      if (L.disposed) continue;
      L.seq.setEnergy(L.plan.energy * 0.75 + 0.45 * v);
      if (this.boss) L.bossGain.gain.setTargetAtTime(this._bossLevel(), now, 0.3);
    }
  }
  get intensity() { return this._intensity; }
  _bossLevel() { return this.boss ? 0.4 + 0.6 * this._intensity : 0; }
  _applyBoss() {
    if (!this.ctx) return;
    const now = this.now();
    for (const L of this.layers) {
      if (L.disposed) continue;
      L.seq.setBoss(this.boss ? 1 : 0); L.seq.setBpm(L.seq.plan.bpm * (this.boss ? L.seq.bossPlan.tempo : 1));
      L.bossGain.gain.setTargetAtTime(this._bossLevel(), now, 0.45);
    }
    if (this.boss && this.playing) { // trial stinger: a braam and a timpani hit on the full-level brass/drums buses
      const L = this.layers[this.layers.length - 1]; if (!L) return;
      const dest = L.buses.brass.n, dz = L.buses.drums.n;
      this.kit.instruments.braam.play(dest, now + 0.02, L.seq.hz(0, 0.25), 1.6, 0.5, { big: true });
      this.kit.drums.davul.timpani.play(dz, now + 0.02, 0.55);
    }
  }

  // ---- music ----------------------------------------------------------------------------------------
  startMusic(seed) {
    if (!this.ensure() || this.playing) return;
    if (seed != null) { this.seed = seed >>> 0; this.rng = createRng(hashSeed(this.seed, 'engine')); this.suite = null; }
    this.style = normalizeStyle(this.settings.musicStyle);
    this.playing = true;
    const now = this.now();
    const L = this._newLayer(this.scene === 'menu' ? -1 : this.zone, now);
    L.gain.gain.setValueAtTime(0, now); this._ramp(L.gain.gain, 0, L.level, now, FADE.in);
    L.tIn = now; L.fadeIn = FADE.in;
    if (this.boss) { L.seq.setBoss(1); L.bossGain.gain.setValueAtTime(this._bossLevel(), now); }
    this.layers.push(L);
    for (const L2 of this.layers) L2.seq.setEnergy(L2.plan.energy * 0.75 + 0.45 * this._intensity);
    if (!this.offline) { clearInterval(this.timer); this.timer = setInterval(() => this._tick(), TICK_MS); this._tick(); }
  }
  stopMusic() {
    if (!this.playing) return;
    this.playing = false; // the scheduler keeps running until the last fade has been disposed (see _tick)
    const now = this.now();
    for (const L of this.layers) if (!L.fading) { L.fading = true; L.fadeEnd = now + FADE.stop; this._ramp(L.gain.gain, this._levelAt(L, now), 0, now, FADE.stop); }
    if (this.offline) this._scheduleUntil(now + FADE.stop + 0.2);
  }
  /** OfflineAudioContext QA: schedule `seconds` of the current state up front (call before startRendering). */
  advance(seconds) {
    if (!this.offline) return this.offlineNow;
    this.offlineNow += Math.max(0, +seconds || 0);
    this._scheduleUntil(this.offlineNow);
    return this.offlineNow;
  }
  _tick() {
    if (!this.ctx || this.offline || this._userPaused) return;
    if (this.ctx.state !== 'running') return;
    if (!this.playing && !this.layers.length) return;
    this._scheduleUntil(this.now() + LOOKAHEAD);
    if (!this.playing && !this.layers.length && this.timer) { clearInterval(this.timer); this.timer = null; } // stopMusic: the timer ends with the last fade
  }
  _scheduleUntil(until) {
    const now = this.now();
    for (const L of this.layers) {
      if (L.disposed) continue;
      for (const ev of L.seq.advance(until)) { if (!this.offline && ev.t < now - 0.05) continue; this._playEvent(L, ev); }
      if (L.fading && until >= L.fadeEnd) this._dispose(L);
    }
    this.layers = this.layers.filter((L) => !L.disposed);
  }
  _newLayer(zone, now) {
    if (!this.suite) this.suite = makeSuite(this.rng.fork('suite'), this.style, Math.max(0, this.zone));
    const plan = zonePlan(this.suite, zone, this.rng.fork(hashSeed('plan', zone, this._layerN)));
    const seq = new MusicLayer(plan, this.suite, this.rng.fork(hashSeed('layer', zone, this._layerN)), { t0: now + 0.05 }); this._layerN++;
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; g.connect(this.music);
    const buses = {};
    for (const b of Object.keys(BUS_SEND)) {
      const n = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
      if (n.pan) n.pan.value = b === 'lead' ? (LEAD_PAN[plan.lead] ?? BUS_PAN.lead) : BUS_PAN[b];
      const s = c.createGain(); s.gain.value = BUS_SEND[b]; n.connect(s); s.connect(this.revMusicIn); buses[b] = { n, s };
    }
    for (const b in buses) if (b !== 'boss') buses[b].n.connect(g);
    const bossGain = c.createGain(); bossGain.gain.value = 0; bossGain.connect(g); buses.boss.n.connect(bossGain);
    this.sfxUnit.setScale(this.suite.maqam, this.suite.root * (plan.register || 1));
    return { seq, plan, gain: g, buses, bossGain, zone, level: ZONE_TRIM[zone] ?? 1, fading: false, fadeEnd: 0, tIn: now, fadeIn: 1, disposed: false };
  }
  _swap(zone, fade) {
    const now = this.now();
    for (const L of this.layers) if (!L.fading) { L.fading = true; L.fadeEnd = now + fade + 0.05; this._ramp(L.gain.gain, this._levelAt(L, now), 0, now, fade); }
    const N = this._newLayer(zone, now);
    N.gain.gain.setValueAtTime(0, now); this._ramp(N.gain.gain, 0, N.level, now, fade); N.tIn = now; N.fadeIn = fade;
    if (this.boss) { N.seq.setBoss(1); N.bossGain.gain.setValueAtTime(this._bossLevel(), now); }
    for (const L of this.layers) L.seq.setEnergy(L.plan.energy * 0.75 + 0.45 * this._intensity);
    this.layers.push(N);
    if (this.offline) this._scheduleUntil(now);
  }
  _dispose(L) {
    if (L.disposed) return; L.disposed = true;
    if (this.offline) return; // an OfflineAudioContext renders after everything is scheduled: disconnecting here would erase the layer's past
    try { L.gain.disconnect(); } catch (e) { /* noop */ }
    for (const b in L.buses) { try { L.buses[b].n.disconnect(); L.buses[b].s.disconnect(); } catch (e) { /* noop */ } }
    try { L.bossGain.disconnect(); } catch (e) { /* noop */ }
    L.seq.pending = [];
  }
  _levelAt(L, t) { return L.fadeIn > 0 ? L.level * clamp((t - L.tIn) / L.fadeIn, 0, 1) : L.level; }
  /** smooth (cosine-eased) ramp on an AudioParam — equal-power-ish crossfades without clicks */
  _ramp(p, from, to, t0, dur) {
    const steps = 8; p.cancelScheduledValues(t0); p.setValueAtTime(from, t0);
    for (let i = 1; i <= steps; i++) { const x = i / steps, k = (1 - Math.cos(Math.PI * x)) / 2; p.linearRampToValueAtTime(from + (to - from) * k, t0 + dur * x); }
  }
  _playEvent(L, ev) {
    const inst = this.kit.instruments[ev.inst];
    const bus = L.buses[ev.bus] || L.buses.lead; const dest = bus.n;
    const lvl = ev.bus === 'drums' || ev.bus === 'boss' ? 1 : (L.plan.levels[ev.bus] ?? 1);
    let end;
    if (inst) { const opts = Object.assign({}, ev.opts); if (ev.inst === 'strings' && ev.bus === 'lead') opts.lead = true; if (ev.inst === 'santur' && ev.bus === 'accomp') opts.ring = ev.dur * 1.8 + 0.2; end = inst.play(dest, ev.t, ev.hz, ev.dur, clamp(ev.vel * lvl, 0, 1.3), opts); }
    else { const kit = this.kit.drums[ev.inst]; if (!kit || !kit[ev.opts.stroke]) return; end = kit[ev.opts.stroke].play(dest, ev.t, ev.vel * (DRUM_TRIM[ev.inst] ?? 1)); }
    this.stats.notes++;
    if (this.offline && this.stats.log.length < 40000) this.stats.log.push({ t: ev.t, end, inst: ev.inst, bus: ev.bus, hz: ev.hz, boss: !!ev.boss });
  }
}
AudioEngine.MUSIC_STYLES = MUSIC_STYLES;
export { MUSIC_STYLES };
