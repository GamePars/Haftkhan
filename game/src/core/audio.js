// Web Audio for Haft Khan 2.3: generative Persian-modal music (audio/sequencer.js drives audio/instruments.js), sound
// effects (audio/sfx.js), ambience beds (audio/ambience.js) on four independent buses. No audio files. The 2.1/2.2 API
// is kept (ensure/resume/suspend/play/startMusic/stopMusic/setMuted/setVolumes/muted/intensity/setZone/setBoss/
// setScene/ui/MUSIC_STYLES); new: BUSES, setVolumes({music,sfx,ambient,ui}), setScene('codex'|'end'), setBossKind,
// setBossPhase, setEncounterNear, setAmbience, stinger(), new cue names. The engine can be built on an
// OfflineAudioContext (new AudioEngine(settings, { context, seed })) for QA renders and WAV previews.
import { createRng, hashSeed, randomSeed, clamp } from './audio/rng.js';
import { MUSIC_STYLES, normalizeStyle, makeSuite, zonePlan, normalizeBossKind, BOSS_KINDS, SCENE_ZONE } from './audio/suites.js';
import { MusicLayer, TensionLayer } from './audio/sequencer.js';
import { createKit } from './audio/instruments.js';
import { impulseBuffer } from './audio/reverb.js';
import { createSfx, CUE_PEAK } from './audio/sfx.js';
import { VoiceTable } from './audio/voices.js';
import { AmbienceGen, createAmbience } from './audio/ambience.js';

const TICK_MS = 60; // scheduler period
const LOOKAHEAD = 0.3; // seconds scheduled ahead of the clock
const STALE = 0.03; // events later than this after a stall are dropped instead of bursting
const FADE = { zone: 1.8, scene: 2.2, boss: 1.2, in: 0.8, stop: 0.6, ambience: 2.0, tension: 1.5, pause: 0.2, unpause: 0.3 }; // crossfades (≥ 1.5 s between suites / zones)
export const SCENES = ['menu', 'run', 'codex', 'end'];
export const BUSES = ['music', 'sfx', 'ambient', 'ui'];
const BUS_SEND = { lead: 0.28, accomp: 0.22, pad: 0.45, drone: 0.08, bass: 0.05, brass: 0.45, celesta: 0.4, harp: 0.35, drums: 0.12, boss: 0.3, tension: 0.5 }; // reverb send per bus
const DRUM_TRIM = { tombak: 1, def: 0.75, davul: 1, hoof: 1 };
// stereo placement: one panner per (layer × bus) — per-voice panners cost more than the oscillators
const BUS_PAN = { lead: -0.08, accomp: 0.22, pad: 0, drone: 0, bass: 0, brass: 0.1, celesta: -0.3, harp: 0.35, drums: 0, boss: 0, tension: 0 };
const LEAD_PAN = { ney: -0.1, santur: -0.12, tar: -0.22, strings: 0, horn: 0.12, celesta: -0.3 };
// Loudness trim per scene (zone −1 menu, −2 codex, −3 end) so every context sits at the same loudness, then the
// global gain. Peaks: the DynamicsCompressor is a gentle limiter (Chromium adds ≈ +1 dB makeup at these settings); a
// soft-clip shaper after it keeps the true peak below −1 dBTP for any input.
export const ZONE_TRIM = { '-3': 3.5, '-2': 2.6, '-1': 2.75, 0: 2.0, 1: 1.52, 2: 2.3, 3: 2.15, 4: 1.26, 5: 1.5, 6: 1.9 };
export const MIX = { music: 1.12, sfx: 0.7, ui: 0.9, ambient: 1.0, revMusic: 0.5, revSfx: 0.4, revAmb: 0.5, limit: { threshold: -4, knee: 6, ratio: 12, attack: 0.002, release: 0.12 }, ceiling: 0.84, duckDb: 3, boss: 0.6 };

export class AudioEngine {
  constructor(settings = {}, opts = {}) {
    this.settings = settings || {};
    this.musicVol = this.settings.music ?? 0.6; this.sfxVol = this.settings.sfx ?? 0.9;
    this.ambientVol = this.settings.ambient ?? 0.6; this.uiVol = this.settings.ui ?? 0.8;
    this.muted = false; this.playing = false;
    this.ctx = null; this.kit = null; this.layers = []; this.timer = null;
    this.scene = 'menu'; this.zone = 0; this.boss = false; this.suite = null;
    this.bossKind = null; this.bossPhase = 0; this.encounterNear = false; this.tension = null;
    this.amb = []; this.ambZone = null; this.ambExplicit = false;
    this.voices = new VoiceTable();
    this.style = normalizeStyle(this.settings.musicStyle);
    this.seed = opts.seed ?? randomSeed(); this.rng = createRng(hashSeed(this.seed, 'engine'));
    this.sfxRng = createRng(hashSeed(this.seed, 'sfx'));
    this._intensity = 0; this._intT = -1;
    this.offline = !!opts.context; this.offlineNow = 0; this._layerN = 0;
    this.stats = { notes: 0, log: [], sfxVoices: 0, stolen: 0, dropped: 0, merged: 0 };
    this._userPaused = false; this._pauseAt = 0; this._visHidden = false; this._onVis = null; this._suspendTimer = null;
    this.MUSIC_STYLES = MUSIC_STYLES; this.BUSES = BUSES;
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
    // music path: bus → side-duck (heavy effects, 3 dB) → pause-duck (pause / hidden tab) → master
    this.pauseDuck = c.createGain(); this.pauseDuck.gain.value = 1; this.pauseDuck.connect(this.master);
    this.sideDuck = c.createGain(); this.sideDuck.gain.value = 1; this.sideDuck.connect(this.pauseDuck);
    this.music = c.createGain(); this.music.gain.value = this.musicVol * MIX.music; this.music.connect(this.sideDuck);
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol * MIX.sfx; this.sfx.connect(this.master);
    this.uiBus = c.createGain(); this.uiBus.gain.value = this.uiVol * MIX.ui; this.uiBus.connect(this.master); // (not `ui`: that name is the method)
    this.ambient = c.createGain(); this.ambient.gain.value = this.ambientVol * MIX.ambient; this.ambient.connect(this.master);
    this.kit = createKit(c);
    // reverb bus: a hall for the music (and stingers / tension), a room for the effects and UI, a longer outdoor tail for ambience
    this.revMusicIn = c.createGain(); this.revMusicIn.gain.value = this.musicVol;
    this.convMusic = c.createConvolver(); this.convMusic.buffer = impulseBuffer(c, { seconds: 2.8, decay: 2.6, seed: 11 });
    this.revMusicOut = c.createGain(); this.revMusicOut.gain.value = MIX.revMusic;
    this.revMusicIn.connect(this.convMusic); this.convMusic.connect(this.revMusicOut); this.revMusicOut.connect(this.sideDuck);
    this.revSfxIn = c.createGain(); this.revSfxIn.gain.value = this.sfxVol;
    this.convSfx = c.createConvolver(); this.convSfx.buffer = impulseBuffer(c, { seconds: 0.55, decay: 0.45, seed: 23, taps: 5 });
    this.revSfxOut = c.createGain(); this.revSfxOut.gain.value = MIX.revSfx;
    this.revSfxIn.connect(this.convSfx); this.convSfx.connect(this.revSfxOut); this.revSfxOut.connect(this.master);
    this.revUiIn = c.createGain(); this.revUiIn.gain.value = this.uiVol * 0.5; this.revUiIn.connect(this.convSfx); // UI shares the room
    this.revAmbIn = c.createGain(); this.revAmbIn.gain.value = this.ambientVol;
    this.convAmb = c.createConvolver(); this.convAmb.buffer = impulseBuffer(c, { seconds: 1.6, decay: 1.4, seed: 31, taps: 4 });
    this.revAmbOut = c.createGain(); this.revAmbOut.gain.value = MIX.revAmb;
    this.revAmbIn.connect(this.convAmb); this.convAmb.connect(this.revAmbOut); this.revAmbOut.connect(this.master);
    this.sfxUnit = createSfx(this.kit, c, { sfx: { dry: this.sfx, wet: this.revSfxIn }, ui: { dry: this.uiBus, wet: this.revUiIn }, music: { dry: this.music, wet: this.revMusicIn } }, this.sfxRng);
    this.ambUnit = createAmbience(this.kit, c, { dry: this.ambient, wet: this.revAmbIn }, this.sfxRng.fork('amb'));
    if (!this.offline && typeof document !== 'undefined') {
      this._onVis = () => {
        if (document.hidden) { this._visHidden = true; if (this.ctx.state === 'running' && !this._userPaused) { this._duck(0, FADE.pause); this._suspendSoon(); } }
        else if (!this._userPaused) { this._visHidden = false; this._cancelSuspend(); this._duck(1, FADE.unpause); if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); this._rebase(); }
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
      if (this.ambZone != null) { const z = this.ambZone; this.ambZone = null; this._setAmbience(z); } // requested before the context existed
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); // a user gesture: UI sounds may play (music stays ducked while paused)
    return true;
  }
  /** musical time: frozen while paused (the scheduler does not advance); the audio clock keeps running only for UI sounds */
  now() { return this.offline ? this.offlineNow : this._userPaused ? this._pauseAt : this.ctx ? this.ctx.currentTime : 0; }
  _real() { return this.offline ? this.offlineNow : this.ctx ? this.ctx.currentTime : 0; }

  // ---- volume / mute / lifecycle (2.1 API + 2.3 object form) ------------------------------------------------
  /** setVolumes(music, sfx) — legacy — or setVolumes({ music, sfx, ambient, ui }) (missing keys keep their value) */
  setVolumes(a, b) {
    if (a && typeof a === 'object') {
      if (a.music != null) this.musicVol = clamp01(+a.music); if (a.sfx != null) this.sfxVol = clamp01(+a.sfx);
      if (a.ambient != null) this.ambientVol = clamp01(+a.ambient); if (a.ui != null) this.uiVol = clamp01(+a.ui);
    } else { this.musicVol = clamp01(+a || 0); this.sfxVol = clamp01(+b || 0); }
    if (this.settings && typeof this.settings === 'object') { this.settings.music = this.musicVol; this.settings.sfx = this.sfxVol; this.settings.ambient = this.ambientVol; this.settings.ui = this.uiVol; } // persisted by the store's next save
    this._applyVolumes();
  }
  setMuted(m) { this.muted = !!m; this._applyVolumes(); }
  _applyVolumes() {
    if (!this.ctx) return;
    const t = this._real(), on = this.muted ? 0 : 1;
    this.music.gain.setTargetAtTime(this.musicVol * MIX.music * on, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.sfxVol * MIX.sfx * on, t, 0.05);
    this.uiBus.gain.setTargetAtTime(this.uiVol * MIX.ui * on, t, 0.05);
    this.ambient.gain.setTargetAtTime(this.ambientVol * MIX.ambient * on, t, 0.05);
    this.revMusicIn.gain.setTargetAtTime(this.musicVol * on, t, 0.05);
    this.revSfxIn.gain.setTargetAtTime(this.sfxVol * on, t, 0.05);
    this.revUiIn.gain.setTargetAtTime(this.uiVol * 0.5 * on, t, 0.05);
    this.revAmbIn.gain.setTargetAtTime(this.ambientVol * on, t, 0.05);
  }
  /** pause: the music ducks to silence over 200 ms, then the context suspends (≈ 250 ms later) — no cut.
   *  UI sounds are still allowed after a user gesture (ensure); nothing is scheduled while paused. */
  suspend() {
    if (!this.ctx || this.offline) return;
    this._userPaused = true; this._pauseAt = this.ctx.currentTime;
    this._duck(0, FADE.pause); this._suspendSoon();
  }
  resume() {
    if (!this.ctx || this.offline) return;
    this._userPaused = false; this._cancelSuspend();
    this._duck(1, FADE.unpause); // the context resumes at silence and the music comes back over 300 ms: no burst
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    this._rebase();
  }
  _suspendSoon() {
    this._cancelSuspend();
    this._suspendTimer = setTimeout(() => { this._suspendTimer = null; if ((this._userPaused || this._visHidden) && this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }, 250);
  }
  _cancelSuspend() { if (this._suspendTimer) { clearTimeout(this._suspendTimer); this._suspendTimer = null; } }
  _duck(v, ramp) { if (!this.ctx) return; const t = this._real(), p = this.pauseDuck.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + ramp); }
  /** heavy effects duck the music by MIX.duckDb with a slow attack / release (no pumping) for the cue's length */
  _sideDuck(len) { if (!this.ctx) return; const t = this._real(), g = this.sideDuck.gain, d = Math.pow(10, -MIX.duckDb / 20); g.cancelScheduledValues(t); g.setTargetAtTime(d, t, 0.08); g.setTargetAtTime(1, t + len + 0.1, 0.45); }
  _rebase() { // after a pause/hidden tab: continue with a fresh bar instead of catching up on lost bars
    const now = this._real();
    for (const L of this.layers) if (L.seq.barStart + L.seq.barDur < now) L.seq.rebase(now + 0.05);
    if (this.tension && this.tension.seq.barStart + this.tension.seq.barDur < now) this.tension.seq.rebase(now + 0.05);
    for (const A of this.amb) A.gen.advance(now); // drop one-shots that were missed
  }

  // ---- effects ----------------------------------------------------------------------------------------
  play(name) {
    if (!this.ctx || this.muted || this.sfxVol <= 0) return;
    if (name === 'click') return this.ui('click');
    if (!this.sfxUnit.has(name)) return;
    if (!this.offline && this.ctx.state !== 'running') return; // a suspended context would queue the cue and burst on resume
    this._fire(name, this._real(), false);
  }
  /** UI sounds: click | open | close | success | error | buy | tab (unknown names fall back to click) */
  ui(name) {
    if (!this.ctx || this.muted || this.uiVol <= 0) return;
    if (!this.offline && this.ctx.state !== 'running') return;
    this._fire(this.sfxUnit.has(name) ? name : 'click', this._real(), true);
  }
  /** musical stingers in the current maqam: victory | defeat | bossDown | campaignComplete | revive (music bus) */
  stinger(name) {
    if (!this.ctx || this.muted || this.musicVol <= 0 || !this.sfxUnit.isStinger(name)) return;
    if (!this.offline && this.ctx.state !== 'running') return;
    this._fire('stinger:' + name, this._real(), false, true);
  }
  _fire(name, t, isUi, isStinger = false) {
    const req = this.voices.request(name, t, CUE_PEAK[name.replace(/^stinger:/, '')] ?? 1);
    if (!req.ok) { if (req.reason === 'coin-merged') this.sfxUnit.bumpCoin(t); this._syncStats(); return; }
    const h = isStinger ? this.sfxUnit.stinger(name.slice(8), t) : this.sfxUnit.play(name, t, req.step, isUi);
    if (!h) { this.voices.voices = this.voices.voices.filter((v) => v !== req.voice); return; }
    const v = req.voice; this.voices.arm(v, h.kill); if (h.end) { v.end = h.end; v.len = h.end - t; }
    if (!isUi && !isStinger && h.duck) this._sideDuck(v.len);
    this.stats.sfxVoices++; this._syncStats();
  }
  _syncStats() { this.stats.stolen = this.voices.stolen; this.stats.dropped = this.voices.dropped; this.stats.merged = this.voices.merged; }

  // ---- scene / zone / boss / encounter / ambience (2.3 API) ------------------------------------------------
  /** scene: 'menu' (calm) · 'run' · 'codex' (literary) · 'end' (afterglow). opts: { seed, zone }. A scene change picks a fresh suite and crossfades. */
  setScene(scene, opts = {}) {
    if (!SCENES.includes(scene)) return;
    const changed = scene !== this.scene;
    this.scene = scene;
    if (opts.seed != null && (opts.seed >>> 0) !== this.seed) { this.seed = opts.seed >>> 0; this.rng = createRng(hashSeed(this.seed, 'engine')); this.suite = null; } // a new seed = a new suite
    if (opts.zone != null) this.zone = clamp(Math.round(opts.zone), 0, 6);
    this.style = normalizeStyle(this.settings.musicStyle);
    if (scene !== 'run') { this.boss = false; if (this.encounterNear) this.setEncounterNear(false); }
    if (changed) this.suite = null; // every journey (and every return home) gets its own suite
    if (!this.ambExplicit) this._setAmbience(scene === 'run' ? this.zone : null);
    if (changed && this.playing && this.ctx) this._swap(scene === 'run' ? this.zone : SCENE_ZONE[scene], FADE.scene);
  }
  /** zone 0..6 — the khan's mood; crossfades over 1.8 s (remembered when called before the run) */
  setZone(zone) {
    zone = clamp(Math.round(zone), 0, 6);
    const prev = this.zone; this.zone = zone;
    if (!this.ambExplicit && this.scene === 'run') this._setAmbience(zone);
    if (this.scene !== 'run' || !this.playing || !this.ctx) return;
    if (zone !== prev || !this.layers.some((L) => !L.fading)) this._swap(zone, FADE.zone);
  }
  /** boss trial on/off: the boss part (colour by setBossKind / the khan) over the current layer, tempo × the colour's factor */
  setBoss(on) {
    on = !!on; if (on === this.boss) return; this.boss = on;
    if (on && this.encounterNear) this.setEncounterNear(false);
    this._applyBoss(true);
  }
  /** boss colour: 'lion' | 'thirst' | 'dragon' | 'witch' | 'olad' | 'arjang' | 'div' (or a khan index 0..6); default = the khan */
  setBossKind(kind) {
    const k = normalizeBossKind(kind); if (!k) return;
    this.bossKind = k;
    for (const L of this.layers) if (!L.disposed) { L.seq.setBossKind(k); L.buses.boss.s.gain.value = BUS_SEND.boss * L.seq.bossPlan.dry; }
    if (this.boss && this.playing) this._applyBoss(false);
  }
  /** phase n of total (0-based): density, fills, timpani weight, percussion level and tempo escalate; plays the phase sting */
  setBossPhase(n, total) {
    const p = total > 1 ? clamp(+n / (total - 1) || 0, 0, 1) : 0;
    this.bossPhase = p;
    for (const L of this.layers) if (!L.disposed) L.seq.setBossPhase(p);
    if (this.boss && this.playing) { this._applyBoss(false); if (+n > 0) this.play('phase'); }
  }
  setMusicStyle(style) {
    this.style = normalizeStyle(style); this.settings.musicStyle = this.style; this.suite = null;
    if (this.playing && this.ctx) this._swap(this.scene === 'run' ? this.zone : SCENE_ZONE[this.scene], FADE.zone);
  }
  /** 0 calm → 1 boss: follows the game's speed/boss state every frame; drives the boss part level and the energy */
  set intensity(v) {
    v = clamp(+v || 0, 0, 1);
    if (Math.abs(v - this._intensity) < 0.01) return;
    this._intensity = v;
    if (!this.ctx || !this.playing) return;
    const now = this._real(); if (now - this._intT < 0.1 && now >= this._intT) return; this._intT = now;
    for (const L of this.layers) {
      if (L.disposed) continue;
      L.seq.setEnergy(L.plan.energy * 0.75 + 0.45 * v);
      if (this.boss) L.bossGain.gain.setTargetAtTime(this._bossLevel(), now, 0.3);
    }
  }
  get intensity() { return this._intensity; }
  _bossLevel() { return this.boss ? (0.4 + 0.6 * this._intensity) * (1 + 0.2 * this.bossPhase) : 0; }
  _applyBoss(sting) {
    if (!this.ctx) return;
    const now = this._real(), kind = this.bossKind || BOSS_KINDS[this.zone];
    for (const L of this.layers) {
      if (L.disposed) continue;
      L.seq.setBossKind(kind); L.buses.boss.s.gain.value = BUS_SEND.boss * L.seq.bossPlan.dry;
      L.seq.setBossPhase(this.bossPhase);
      L.seq.setBoss(this.boss ? 1 : 0); L.seq.setBpm(L.seq.plan.bpm * (this.boss ? L.seq.bossPlan.tempo * (1 + 0.03 * this.bossPhase) : 1));
      L.bossGain.gain.setTargetAtTime(this._bossLevel(), now, 0.45);
    }
    if (sting && this.boss && this.playing) { // trial stinger: a braam and a timpani hit on the full-level brass/drums buses
      const L = this.layers[this.layers.length - 1]; if (!L) return;
      const dest = L.buses.brass.n, dz = L.buses.drums.n;
      this.kit.instruments.braam.play(dest, now + 0.02, L.seq.hz(0, 0.25), 1.6, 0.38, { big: true });
      this.kit.drums.davul.timpani.play(dz, now + 0.02, 0.42);
    }
  }
  /** the seconds before a trial: a tension layer (low strings swell, heartbeat, riser) over the ride */
  setEncounterNear(on) {
    on = !!on; if (on === this.encounterNear) return; this.encounterNear = on;
    if (on) this._startTension(); else this._stopTension();
  }
  _startTension() {
    if (!this.ctx || !this.playing) return;
    if (this.tension) return;
    const L = this.layers.find((l) => !l.fading) || this.layers[this.layers.length - 1]; if (!L) return;
    // the engine-level suite can be null right after a seed/scene change that did not swap the layers yet: use the live layer's suite
    const suite = this.suite || L.seq.suite; if (!suite) return;
    const c = this.ctx, now = this._real(), g = c.createGain(); g.gain.setValueAtTime(0, now); g.connect(this.music);
    const s = c.createGain(); s.gain.value = BUS_SEND.tension; g.connect(s); s.connect(this.revMusicIn);
    const seq = new TensionLayer(L.plan, suite, this.rng.fork('tension'), { t0: now + 0.05, barDur: L.seq.barDur });
    this._ramp(g.gain, 0, 1, now, FADE.tension);
    this.tension = { seq, gain: g, send: s, fading: false, fadeEnd: 0, tIn: now, fadeIn: FADE.tension, level: 1, disposed: false };
    this._scheduleUntil(now + LOOKAHEAD);
  }
  _stopTension() {
    const T = this.tension; if (!T || T.fading) return;
    const now = this._real(); T.fading = true; T.fadeEnd = now + FADE.tension * 0.6 + 0.05; this._ramp(T.gain.gain, this._levelOf(T, now), 0, now, FADE.tension * 0.6);
    if (this.offline) this._scheduleUntil(now + FADE.tension * 0.6 + 0.2);
  }
  /** ambience bed per khan (0..6) or null (fade out). Explicit calls stop the automatic follow-the-khan. */
  setAmbience(zone) { this.ambExplicit = true; this._setAmbience(zone == null ? null : clamp(Math.round(zone), 0, 6)); }
  _setAmbience(zone) {
    if (zone === this.ambZone) return;
    this.ambZone = zone;
    if (!this.ctx) return;
    const now = this._real();
    for (const A of this.amb) if (!A.fading) { A.fading = true; A.fadeEnd = now + FADE.ambience + 0.05; this._ramp(A.gain.gain, this._levelOf(A, now), 0, now, FADE.ambience); }
    if (zone == null) return;
    const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(0, now); g.connect(this.ambient);
    const A = { zone, gen: new AmbienceGen(zone, this.rng.fork('amb' + zone)), gain: g, beds: [], fading: false, fadeEnd: 0, tIn: now, fadeIn: FADE.ambience, disposed: false, level: 1 };
    for (const [kind, level] of A.gen.def.beds) if (level > 0) A.beds.push(this.ambUnit.startBed(kind, now, level));
    this._ramp(g.gain, 0, 1, now, FADE.ambience);
    this.amb.push(A);
    if (this.suite) this.ambUnit.setScale(this.suite.maqam, this.suite.root);
    this._ensureTimer(); this._scheduleUntil(now + LOOKAHEAD);
  }

  // ---- music ----------------------------------------------------------------------------------------
  startMusic(seed) {
    if (!this.ensure() || this.playing) return;
    if (seed != null) { this.seed = seed >>> 0; this.rng = createRng(hashSeed(this.seed, 'engine')); this.suite = null; }
    this.style = normalizeStyle(this.settings.musicStyle);
    this.playing = true;
    const now = this._real();
    const L = this._newLayer(this.scene === 'run' ? this.zone : SCENE_ZONE[this.scene], now);
    L.gain.gain.setValueAtTime(0, now); this._ramp(L.gain.gain, 0, L.level, now, FADE.in);
    L.tIn = now; L.fadeIn = FADE.in;
    if (this.boss) { L.seq.setBoss(1); L.bossGain.gain.setValueAtTime(this._bossLevel(), now); }
    this.layers.push(L);
    for (const L2 of this.layers) L2.seq.setEnergy(L2.plan.energy * 0.75 + 0.45 * this._intensity);
    if (!this.suite) this.suite = makeSuite(this.rng.fork('suite'), this.style, Math.max(0, this.zone));
    if (this.amb.length) this.ambUnit.setScale(this.suite.maqam, this.suite.root);
    this._ensureTimer(); if (!this.offline) this._tick();
  }
  stopMusic() {
    if (!this.playing) return;
    this.playing = false; // the scheduler keeps running until the last fade has been disposed (see _tick)
    const now = this._real();
    for (const L of this.layers) if (!L.fading) { L.fading = true; L.fadeEnd = now + FADE.stop; this._ramp(L.gain.gain, this._levelAt(L, now), 0, now, FADE.stop); }
    if (this.tension) this._stopTension();
    if (this.offline) this._scheduleUntil(now + FADE.stop + 0.2);
  }
  /** OfflineAudioContext QA: schedule `seconds` of the current state up front (call before startRendering). */
  advance(seconds) {
    if (!this.offline) return this.offlineNow;
    this.offlineNow += Math.max(0, +seconds || 0);
    this._scheduleUntil(this.offlineNow);
    return this.offlineNow;
  }
  _ensureTimer() { if (!this.offline && !this.timer) { this.timer = setInterval(() => this._tick(), TICK_MS); } }
  _tick() {
    if (!this.ctx || this.offline || this._userPaused) return;
    if (this.ctx.state !== 'running') return;
    const now = this._real();
    this._scheduleUntil(now + LOOKAHEAD);
    if (!this.playing && !this.layers.length && !this.amb.length && !this.tension && this.timer) { clearInterval(this.timer); this.timer = null; } // stopMusic: the timer ends with the last fade
    this.voices.prune(now);
  }
  _scheduleUntil(until) {
    const real = this._real();
    for (const L of this.layers) {
      if (L.disposed) continue;
      for (const ev of L.seq.advance(until)) { if (!this.offline && ev.t < real - STALE) continue; this._playEvent(L, ev); }
      if (L.fading && until >= L.fadeEnd) this._dispose(L);
    }
    this.layers = this.layers.filter((L) => !L.disposed);
    if (this.tension) {
      const T = this.tension;
      for (const ev of T.seq.advance(until)) if (!( !this.offline && ev.t < real - STALE)) this._playTension(T, ev);
      if (T.fading && until >= T.fadeEnd) this._disposeTension(T);
    }
    for (const A of this.amb) {
      if (A.disposed) continue;
      for (const ev of A.gen.advance(until)) if (!( !this.offline && ev.t < real - STALE)) { this.ambUnit.play(ev, ev.t); this.stats.sfxVoices++; }
      if (A.fading && until >= A.fadeEnd) this._disposeAmb(A);
    }
    this.amb = this.amb.filter((A) => !A.disposed);
  }
  _newLayer(zone, now) {
    if (!this.suite) this.suite = makeSuite(this.rng.fork('suite'), this.style, Math.max(0, this.zone));
    const plan = zonePlan(this.suite, zone, this.rng.fork(hashSeed('plan', zone, this._layerN)));
    const seq = new MusicLayer(plan, this.suite, this.rng.fork(hashSeed('layer', zone, this._layerN)), { t0: now + 0.05, bossKind: this.bossKind || BOSS_KINDS[this.zone] }); this._layerN++;
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; g.connect(this.music);
    const buses = {};
    for (const b of Object.keys(BUS_SEND)) {
      const n = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
      if (n.pan) n.pan.value = b === 'lead' ? (LEAD_PAN[plan.lead] ?? BUS_PAN.lead) : BUS_PAN[b];
      const s = c.createGain(); s.gain.value = BUS_SEND[b] * (b === 'boss' ? seq.bossPlan.dry : (plan.send ?? 1)); n.connect(s); s.connect(this.revMusicIn); buses[b] = { n, s };
    }
    for (const b in buses) if (b !== 'boss' && b !== 'tension') buses[b].n.connect(g);
    const bossGain = c.createGain(); bossGain.gain.value = 0; bossGain.connect(g); buses.boss.n.connect(bossGain);
    this.sfxUnit.setScale(this.suite.maqam, this.suite.root * (plan.register || 1), this.suite.root);
    return { seq, plan, gain: g, buses, bossGain, zone, level: ZONE_TRIM[zone] ?? 1, fading: false, fadeEnd: 0, tIn: now, fadeIn: 1, disposed: false };
  }
  _swap(zone, fade) {
    const now = this._real();
    for (const L of this.layers) if (!L.fading) { L.fading = true; L.fadeEnd = now + fade + 0.05; this._ramp(L.gain.gain, this._levelAt(L, now), 0, now, fade); }
    if (this.tension && !this.tension.fading) this._stopTension();
    const N = this._newLayer(zone, now);
    N.gain.gain.setValueAtTime(0, now); this._ramp(N.gain.gain, 0, N.level, now, fade); N.tIn = now; N.fadeIn = fade;
    if (this.boss) { N.seq.setBoss(1); N.seq.setBossPhase(this.bossPhase); N.bossGain.gain.setValueAtTime(this._bossLevel(), now); }
    for (const L of this.layers) L.seq.setEnergy(L.plan.energy * 0.75 + 0.45 * this._intensity);
    this.layers.push(N);
    if (this.offline) this._scheduleUntil(now + LOOKAHEAD);
  }
  _dispose(L) {
    if (L.disposed) return; L.disposed = true;
    if (this.offline) return; // an OfflineAudioContext renders after everything is scheduled: disconnecting here would erase the layer's past
    try { L.gain.disconnect(); } catch (e) { /* noop */ }
    for (const b in L.buses) { try { L.buses[b].n.disconnect(); L.buses[b].s.disconnect(); } catch (e) { /* noop */ } }
    try { L.bossGain.disconnect(); } catch (e) { /* noop */ }
    L.seq.pending = [];
  }
  _disposeTension(T) { T.disposed = true; if (!this.offline) { try { T.gain.disconnect(); T.send.disconnect(); } catch (e) { /* noop */ } } T.seq.pending = []; if (this.tension === T) this.tension = null; }
  _disposeAmb(A) { A.disposed = true; const now = this._real(); for (const b of A.beds) b.stop(now); if (!this.offline) { try { A.gain.disconnect(); } catch (e) { /* noop */ } } }
  _levelAt(L, t) { return L.fadeIn > 0 ? L.level * clamp((t - L.tIn) / L.fadeIn, 0, 1) : L.level; }
  _levelOf(X, t) { return X.fadeIn > 0 ? X.level * clamp((t - X.tIn) / X.fadeIn, 0, 1) : X.level; }
  /** smooth (cosine-eased) ramp on an AudioParam — equal-power-ish crossfades without clicks */
  _ramp(p, from, to, t0, dur) {
    const steps = 8; p.cancelScheduledValues(t0); p.setValueAtTime(from, t0);
    for (let i = 1; i <= steps; i++) { const x = i / steps, k = (1 - Math.cos(Math.PI * x)) / 2; p.linearRampToValueAtTime(from + (to - from) * k, t0 + dur * x); }
  }
  _playEvent(L, ev) {
    const inst = this.kit.instruments[ev.inst];
    const bus = L.buses[ev.bus] || L.buses.lead; const dest = bus.n;
    const lvl = ev.bus === 'drums' ? 1 : ev.bus === 'boss' ? MIX.boss * (L.seq.bossPlan.trim ?? 1) : (L.plan.levels[ev.bus] ?? 1); // the boss part adds energy, not loudness
    let end;
    if (inst) { const opts = Object.assign({}, ev.opts); if (ev.inst === 'strings' && ev.bus === 'lead') opts.lead = true; if (ev.inst === 'santur' && ev.bus === 'accomp') opts.ring = ev.dur * 1.8 + 0.2; end = inst.play(dest, ev.t, ev.hz, ev.dur, clamp(ev.vel * lvl, 0, 1.3), opts); }
    else { const kit = this.kit.drums[ev.inst]; if (!kit || !kit[ev.opts.stroke]) return; end = kit[ev.opts.stroke].play(dest, ev.t, ev.vel * (DRUM_TRIM[ev.inst] ?? 1)); }
    this.stats.notes++;
    if (this.offline && this.stats.log.length < 40000) this.stats.log.push({ t: ev.t, end, inst: ev.inst, bus: ev.bus, hz: ev.hz, boss: !!ev.boss });
  }
  _playTension(T, ev) {
    const inst = this.kit.instruments[ev.inst];
    let end;
    if (inst) end = inst.play(T.gain, ev.t, ev.hz, ev.dur, clamp(ev.vel, 0, 1.3), Object.assign({}, ev.opts));
    else { const kit = this.kit.drums[ev.inst]; if (!kit || !kit[ev.opts.stroke]) return; end = kit[ev.opts.stroke].play(T.gain, ev.t, ev.vel); }
    this.stats.notes++;
    if (this.offline && this.stats.log.length < 40000) this.stats.log.push({ t: ev.t, end, inst: ev.inst, bus: 'tension', hz: ev.hz, boss: false });
  }
}
const clamp01 = (x) => (Number.isFinite(x) ? (x < 0 ? 0 : x > 1 ? 1 : x) : 0);
AudioEngine.MUSIC_STYLES = MUSIC_STYLES;
AudioEngine.BUSES = BUSES;
export { MUSIC_STYLES };
