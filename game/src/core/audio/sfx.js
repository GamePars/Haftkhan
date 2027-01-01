// Sound effects (2.3): every cue of 2.1/2.2 (same names) re-levelled and re-voiced where needed, the UI set, the new
// 2.3 cues (hit hitBig weakpoint miss phase collect puzzleOk puzzleBad event chestOpen equip shield) and the musical
// stingers. All layered, pitch-randomised (±4 %), with a short reverb send. Jingles and stingers follow the current
// maqam (setScale) so rewards sound "in key". The coin is a soft two-partial chime (instruments.chime) with a gentle
// high-shelf, merged / rate-limited by the engine's voice table (voices.js) and stepping up a 4-note arpeggio on runs.
// Levels (measured with scripts/audio_render.py at the default volumes): heavy impacts peak ≈ −8 dBFS, light feedback
// −12…−16, pickups −14…−16, the coin ≈ −22, UI ≤ −12.
import { degHz, findMaqam } from './maqam.js';
import { COIN } from './voices.js';

export const SFX_NAMES = ['coin', 'coin2', 'jump', 'land', 'duck', 'lane', 'stumble', 'caught', 'power', 'khan', 'click', 'smash', 'flight', 'win',
  'roar', 'fire', 'water', 'whoosh', 'magic', 'revive', 'fail', 'snort', 'reveal', 'capture',
  'hit', 'hitBig', 'weakpoint', 'miss', 'phase', 'collect', 'puzzleOk', 'puzzleBad', 'event', 'chestOpen', 'equip', 'shield'];
export const UI_NAMES = ['click', 'open', 'close', 'success', 'error', 'buy', 'tab'];
export const STINGER_NAMES = ['victory', 'defeat', 'bossDown', 'campaignComplete', 'revive'];
/** nominal peak (0..1, relative) used by the voice table to steal "the quietest" voice first */
export const CUE_PEAK = { coin: 0.1, coin2: 0.1, click: 0.2, tab: 0.15, lane: 0.2, miss: 0.2, hit: 0.4, land: 0.5, jump: 0.5, duck: 0.3, hitBig: 1, smash: 1, caught: 1, khan: 1, win: 0.9, fail: 0.7, roar: 0.9, fire: 0.8, phase: 0.9, shield: 0.6, event: 0.6, equip: 0.4, collect: 0.4, chestOpen: 0.6, puzzleOk: 0.4, puzzleBad: 0.3, weakpoint: 0.3, power: 0.6, flight: 0.5, revive: 0.5, reveal: 0.6, water: 0.4, magic: 0.4, capture: 0.4, whoosh: 0.5, snort: 0.4, stumble: 0.7,
  victory: 0.9, bossDown: 1, defeat: 0.5, campaignComplete: 0.9, revive: 0.5 };
export const COIN_LEVEL = 0.4; // cue gain of the coin chime (peak ≈ −22 dBFS at the default volumes)

export function createSfx(kit, ctx, outs, rng = Math.random) {
  const H = kit.helpers, I = kit.instruments, D = kit.drums;
  let maqam = findMaqam('mahur'), root = 523.25, base = 293.66; // root: zone register for jingles; base: unregistered tonic for the coin
  let lastCoin = null;
  const jit = () => 1 + (rng() * 2 - 1) * 0.04;
  const hz = (deg) => degHz(maqam, root, deg);
  const hzBase = (deg) => degHz(maqam, base, deg);

  // ---- a cue = destination gain (+ reverb send) with a sentinel source that disconnects everything when the cue ended
  const Cue = (send, gain, out) => { const g = H.gain(gain); g.connect(out.dry); const nodes = [g]; if (send > 0) { const s = H.gain(send); g.connect(s); s.connect(out.wet); nodes.push(s); } return { g, nodes, endT: 0, t: 0, level: gain }; };
  const seal = (c, t) => { const timer = ctx.createOscillator(); timer.frequency.value = 1; timer.start(t); timer.stop(c.endT + 0.1); H.finish(timer, c.nodes); };
  const mk = (c, nodes, end) => { c.nodes.push(...nodes); if (end > c.endT) c.endT = end; };
  const killOf = (c) => () => { const now = ctx.currentTime; c.g.gain.cancelScheduledValues(now); c.g.gain.setTargetAtTime(0, now, 0.015); };
  /** a cue: reverb send (0..1), peak trim, body, { duck, ui } → (t, step) → { end, kill, duck } */
  const cue = (send, gain, body, x = {}) => (t = ctx.currentTime, step = 0) => {
    const c = Cue(send, gain, x.ui ? outs.ui : outs.sfx); c.t = t; body(c, t, step); seal(c, t);
    return { end: c.endT, kill: killOf(c), duck: !!x.duck };
  };
  // ---- primitives (all register their nodes so the sentinel can disconnect them)
  const tone = (c, t, f0, f1, dur, amp, type = 'sine', atk = 0.004) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
    const g = H.gain(0); H.perc(g.gain, t, atk, amp, t + dur); o.connect(g); g.connect(c.g); mk(c, [o, g], t + dur + 0.05);
  };
  const sweep = (c, t, dur, f0, f1, amp, q = 1, type = 'bandpass', atk = 0.01) => {
    const n = H.noise(t, t + dur + 0.05), f = H.filter(type, f0, q), g = H.gain(0);
    if (f1 && f1 !== f0) { f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); }
    H.perc(g.gain, t, atk, amp, t + dur); H.chain(n, f, g, c.g); mk(c, [n, f, g], t + dur + 0.05);
  };
  const boom = (c, t, f0, f1, dur, amp, noiseF = 300, noiseAmp = 0.5) => { tone(c, t, f0, f1, dur, amp); sweep(c, t, dur * 0.5, noiseF, noiseF * 0.6, amp * noiseAmp, 0.7, 'lowpass', 0.002); };
  const plucks = (c, t, degs, step, dur, vel, inst = I.santur) => { for (let i = 0; i < degs.length; i++) mk(c, [], inst.play(c.g, t + i * step, hz(degs[i]) * jit(), dur, vel * (1 - i * 0.08), { short: true })); };
  const shim = (c, t, dur, amp) => sweep(c, t, dur, 3000, 9000, amp, 0.8, 'highpass', 0.05);
  const drum = (c, kind, stroke, t, vel) => mk(c, [], D[kind][stroke].play(c.g, t, vel));
  const horn = (c, t, deg, oct, dur, vel, opts) => mk(c, [], I.horn.play(c.g, t, hz(deg) * jit() * oct, dur, vel, opts));

  // ---- the coin: a soft two-partial chime in the current maqam, stepping up a capped arpeggio on runs
  const coinCue = (t = ctx.currentTime, step = 0) => {
    const c = Cue(COIN.send, COIN_LEVEL, outs.sfx); c.t = t;
    const hs = H.filter('highshelf', 5200, 0.7, -6); c.g.disconnect(); c.g.connect(hs); hs.connect(outs.sfx.dry); c.nodes.push(hs); // gentle high-shelf: never masks the lead
    const deg = COIN.base + (step || 0);
    mk(c, [], I.chime.play(c.g, t, hzBase(deg), COIN.ring, 1.0, { ring: COIN.ring }));
    lastCoin = c; seal(c, t);
    return { end: c.endT, kill: killOf(c), duck: false };
  };

  // ---- game cues (names are the 2.1 contract)
  const S = {
    coin: coinCue, coin2: coinCue,
    jump: cue(0.1, 1.1, (c, t) => { sweep(c, t, 0.22, 500, 1500, 0.18, 1.2); tone(c, t, 160, 330, 0.2, 0.2); boom(c, t, 95, 50, 0.1, 0.25, 250, 0.4); }), // weighty: hoof push-off + spring
    land: cue(0.15, 1.2, (c, t) => { boom(c, t, 110, 45, 0.14, 0.4, 250, 0.7); sweep(c, t, 0.035, 1400, 900, 0.25, 1.5); sweep(c, t + 0.035, 0.02, 1100, 800, 0.12, 1.5); }),
    duck: cue(0.08, 1.4, (c, t) => { sweep(c, t, 0.18, 1300, 400, 0.2, 0.9); sweep(c, t, 0.1, 4500, 2500, 0.07, 0.6, 'highpass'); tone(c, t, 420, 170, 0.16, 0.12); }),
    lane: cue(0.05, 2.2, (c, t) => { sweep(c, t, 0.08, 1800, 2600, 0.12, 1.5); drum(c, 'def', 'pel', t + 0.01, 0.6); }),
    stumble: cue(0.2, 1.16, (c, t) => { boom(c, t, 150, 50, 0.26, 0.42, 400, 0.8); sweep(c, t, 0.09, 800, 300, 0.3, 0.8); tone(c, t + 0.05, 220, 110, 0.2, 0.16, 'sawtooth'); tone(c, t + 0.07, 233, 118, 0.18, 0.12, 'sawtooth'); }),
    caught: cue(0.45, 0.53, (c, t) => { drum(c, 'davul', 'timpani', t, 1); sweep(c, t, 0.35, 500, 150, 0.3, 0.7); for (let i = 0; i < 4; i++) horn(c, t + 0.12 + i * 0.17, [8, 7, 6, 5][i], 1, 0.2, 0.8, { stab: true }); tone(c, t + 0.75, 73.4, 36.7, 0.9, 0.3); }, { duck: true }), // fate motif in the mode
    power: cue(0.3, 0.61, (c, t) => { plucks(c, t, [0, 2, 4, 7], 0.07, 0.6, 1.0, I.tar); shim(c, t + 0.05, 0.4, 0.08); tone(c, t, 110, 220, 0.35, 0.14); }),
    khan: cue(0.5, 0.51, (c, t) => { const f = [0, 3, 4, 7]; for (let i = 0; i < 4; i++) horn(c, t + i * (i === 3 ? 0.4 : 0.14), f[i], 0.25, i === 3 ? 0.9 : 0.16, 0.85); drum(c, 'davul', 'timpani', t, 0.9); drum(c, 'davul', 'dom', t + 0.54, 0.8); }, { duck: true }), // khan-entry call
    click: cue(0.05, 1.21, (c, t) => { tone(c, t, 1500 * jit(), 1200, 0.035, 0.14); sweep(c, t, 0.012, 3200, 2600, 0.12, 1.5); }, { ui: true }),
    smash: cue(0.25, 1.13, (c, t) => { boom(c, t, 95, 38, 0.32, 0.5, 300, 0.8); sweep(c, t, 0.14, 1200, 500, 0.35, 0.7); tone(c, t, 1310, 1300, 0.4, 0.06); tone(c, t, 2130, 2100, 0.3, 0.04); }, { duck: true }),
    flight: cue(0.3, 0.63, (c, t) => { sweep(c, t, 0.5, 400, 3200, 0.22, 0.7); plucks(c, t + 0.1, [4, 5, 7], 0.08, 0.6, 0.9); sweep(c, t + 0.25, 0.12, 900, 600, 0.12, 0.8); sweep(c, t + 0.4, 0.12, 900, 600, 0.1, 0.8); }),
    win: cue(0.5, 0.38, (c, t) => { plucks(c, t, [0, 2, 4, 7, 9, 11, 14], 0.09, 1.2, 1.0); tone(c, t, hz(0) * 0.125, null, 1.8, 0.3); drum(c, 'davul', 'timpani', t + 0.63, 0.9); shim(c, t + 0.6, 0.9, 0.1); for (const d of [0, 4, 7]) horn(c, t + 0.63, d, 0.25, 1.0, 0.6); }), // khan-cleared stinger
    roar: cue(0.3, 1.42, (c, t) => { const f = 90 * jit(); tone(c, t, f, f * 0.6, 0.75, 0.4, 'sawtooth', 0.03); tone(c, t + 0.1, f * 1.55, f * 0.8, 0.55, 0.2, 'square', 0.02);
      const n = H.noise(t, t + 0.7), bp = H.filter('bandpass', 650, 2), g = H.gain(0); H.perc(g.gain, t, 0.03, 0.3, t + 0.65); H.chain(n, bp, g, c.g);
      const l = H.sine(28, t, t + 0.7), lg = H.gain(0.14); l.connect(lg); lg.connect(g.gain); mk(c, [n, bp, g, l, lg], t + 0.75); }, { duck: true }),
    fire: cue(0.25, 1.31, (c, t) => { sweep(c, t, 0.9, 900, 600, 0.3, 0.5); sweep(c, t, 0.8, 2600, 1800, 0.18, 0.4, 'highpass');
      const n = H.noise(t, t + 0.9), lp = H.filter('lowpass', 500, 0.7), g = H.gain(0); H.perc(g.gain, t, 0.02, 0.25, t + 0.9); H.chain(n, lp, g, c.g);
      const l = H.sine(9, t, t + 0.9), lg = H.gain(0.1); l.connect(lg); lg.connect(g.gain);
      for (let i = 0; i < 6; i++) sweep(c, t + 0.05 + rng() * 0.8, 0.02, 3000 + rng() * 3000, null, 0.08, 2); mk(c, [n, lp, g, l, lg], t + 0.95); }, { duck: true }),
    water: cue(0.25, 0.73, (c, t) => { tone(c, t, 900 * jit(), 1500, 0.1, 0.2); tone(c, t + 0.08, 1400 * jit(), 2300, 0.16, 0.16); sweep(c, t, 0.06, 2000, 1200, 0.14, 1.2); plucks(c, t + 0.02, [11, 14], 0.06, 0.4, 0.6, I.celesta); }),
    whoosh: cue(0.12, 3.9, (c, t) => { sweep(c, t, 0.3, 300, 1500, 0.22, 0.6); sweep(c, t, 0.25, 180, 90, 0.1, 0.7, 'lowpass'); }),
    magic: cue(0.35, 1.3, (c, t) => { for (let i = 0; i < 5; i++) tone(c, t + i * 0.05, hz([7, 9, 11, 14, 16][i]) * jit(), null, 0.3, 0.08); shim(c, t, 0.6, 0.1); sweep(c, t, 0.3, 800, 2500, 0.1, 1.5); }),
    revive: cue(0.35, 0.64, (c, t) => { plucks(c, t, [0, 2, 4, 7, 9], 0.1, 0.9, 0.9); tone(c, t, 146.8, 146.8, 1.2, 0.14, 'triangle', 0.2); shim(c, t + 0.2, 0.5, 0.08); }),
    fail: cue(0.3, 0.62, (c, t) => { for (let i = 0; i < 4; i++) mk(c, [], I.tar.play(c.g, t + i * 0.2, hz([4, 3, 2, 1][i]) * jit(), 0.3, 0.7)); tone(c, t + 0.6, hz(1) * 0.25, null, 0.5, 0.2, 'triangle'); tone(c, t + 0.6, hz(2) * 0.25, null, 0.5, 0.12, 'triangle'); drum(c, 'davul', 'dom', t + 0.8, 0.5); }),
    snort: cue(0.1, 1.95, (c, t) => { sweep(c, t, 0.12, 1100 * jit(), 700, 0.28, 1.2); sweep(c, t + 0.16, 0.1, 900 * jit(), 600, 0.22, 1.2); sweep(c, t, 0.05, 3000, 2000, 0.05, 0.7, 'highpass'); tone(c, t, 180 * jit(), 120, 0.12, 0.1, 'sawtooth'); }), // رخش: warning snort
    reveal: cue(0.55, 0.49, (c, t) => { for (let i = 0; i < 4; i++) { tone(c, t + i * 0.04, hz([7, 9, 11, 14][i]) * jit(), null, 0.5, 0.07); tone(c, t + i * 0.04, hz([7, 9, 11, 14][i]) * jit() * 1.004, null, 0.5, 0.05); } shim(c, t, 0.5, 0.12); drum(c, 'davul', 'timpani', t, 0.5); }), // نور یزدان
    capture: cue(0.2, 1.33, (c, t) => { sweep(c, t, 0.35, 500, 200, 0.3, 0.7); tone(c, t + 0.1, 300, 150, 0.25, 0.2, 'triangle');
      const o = H.osc(kit.W.santurSoft, 400, t, t + 0.3), g = H.gain(0); o.frequency.exponentialRampToValueAtTime(180, t + 0.25); H.perc(g.gain, t, 0.003, 0.2, t + 0.3); o.connect(g); g.connect(c.g); mk(c, [o, g], t + 0.35); }), // rope twang
    // ---- 2.3 feedback ----
    hit: cue(0.08, 0.73, (c, t) => { tone(c, t, 190 * jit(), 95, 0.07, 0.5); sweep(c, t, 0.03, 2200, 1400, 0.35, 1.4); }), // light impact: mid thok + click
    hitBig: cue(0.25, 0.44, (c, t) => { drum(c, 'davul', 'timpani', t, 0.9); boom(c, t, 95, 40, 0.3, 0.5, 300, 0.8); tone(c, t, 1310, 1300, 0.35, 0.05); }, { duck: true }), // heavy impact
    weakpoint: cue(0.3, 0.85, (c, t) => { plucks(c, t, [11, 14], 0.07, 0.5, 0.7, I.celesta); shim(c, t, 0.35, 0.06); sweep(c, t, 0.3, 3000, 7000, 0.05, 0.9, 'highpass', 0.05); }), // window open
    miss: cue(0.08, 1.0, (c, t) => { tone(c, t, 230 * jit(), 150, 0.11, 0.3, 'triangle'); sweep(c, t, 0.03, 900, 600, 0.2, 1.2); }), // soft wrong
    phase: cue(0.4, 0.44, (c, t) => { drum(c, 'davul', 'timpani', t, 1); drum(c, 'davul', 'timpani', t + 0.18, 0.7); horn(c, t + 0.02, 0, 0.25, 0.5, 0.9); mk(c, [], I.wind.play(c.g, t, 0, 0.5, 0.9, { riser: true })); }, { duck: true }), // boss phase change
    puzzleOk: cue(0.2, 0.66, (c, t) => { plucks(c, t, [4, 7], 0.09, 0.5, 0.8); plucks(c, t + 0.18, [11], 0.09, 0.6, 0.6, I.celesta); }),
    puzzleBad: cue(0.12, 0.63, (c, t) => { plucks(c, t, [3, 1], 0.12, 0.35, 0.7); }), // gentle muted descent
    event: cue(0.4, 1.0, (c, t) => { sweep(c, t, 0.4, 300, 1500, 0.22, 0.6); boom(c, t + 0.3, 110, 50, 0.2, 0.4, 250, 0.5); }), // environmental event
    shield: cue(0.3, 0.66, (c, t) => { for (const [r, a] of [[1, 0.2], [2.76, 0.1], [5.4, 0.05]]) tone(c, t, 520 * r * jit(), 518 * r, 0.55, a, 'sine', 0.003); drum(c, 'tombak', 'dom', t, 0.5); }), // guard absorbs a hit
    // ---- 2.3 pickups ----
    collect: cue(0.3, 0.56, (c, t) => { plucks(c, t, [7, 11], 0.07, 0.5, 0.8); shim(c, t + 0.05, 0.3, 0.05); }), // relic fragment
    chestOpen: cue(0.3, 0.63, (c, t) => { // creak, then a bright reveal
      const o = H.osc(kit.W.saw, 150, t, t + 0.32), lp = H.filter('lowpass', 700, 1.2), g = H.gain(0); o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(210, t + 0.3);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.04); g.gain.linearRampToValueAtTime(0.06, t + 0.2); g.gain.linearRampToValueAtTime(0, t + 0.32); H.chain(o, lp, g, c.g); mk(c, [o, lp, g], t + 0.35);
      plucks(c, t + 0.3, [0, 4, 7, 11, 14], 0.07, 0.9, 0.9); plucks(c, t + 0.58, [14, 16], 0.06, 0.8, 0.6, I.celesta); shim(c, t + 0.35, 0.5, 0.06); }),
    equip: cue(0.2, 1.06, (c, t) => { tone(c, t, 2100 * jit(), 2050, 0.12, 0.18); tone(c, t, 3170 * jit(), 3100, 0.09, 0.1); sweep(c, t, 0.05, 1200, 700, 0.15, 0.8); }), // metallic clink + strap
    // ---- UI (own bus) ----
    open: cue(0.15, 1.04, (c, t) => { sweep(c, t, 0.12, 600, 1800, 0.1, 1); plucks(c, t, [7, 11], 0.05, 0.3, 0.6, I.celesta); }, { ui: true }),
    close: cue(0.15, 1.07, (c, t) => { sweep(c, t, 0.12, 1800, 600, 0.1, 1); plucks(c, t, [11, 7], 0.05, 0.3, 0.6, I.celesta); }, { ui: true }),
    success: cue(0.2, 0.82, (c, t) => { plucks(c, t, [7, 11, 14], 0.07, 0.5, 0.8, I.celesta); shim(c, t, 0.3, 0.05); }, { ui: true }),
    error: cue(0.08, 1.4, (c, t) => { tone(c, t, 180 * jit(), 170, 0.09, 0.18, 'triangle'); tone(c, t + 0.1, 150 * jit(), 140, 0.14, 0.18, 'triangle'); }, { ui: true }),
    buy: cue(0.2, 0.56, (c, t) => { plucks(c, t, [7, 11], 0.06, 0.5, 0.9, I.celesta); plucks(c, t + 0.14, [9, 12, 14], 0.05, 0.6, 0.8, I.celesta); shim(c, t + 0.1, 0.25, 0.07); }, { ui: true }),
    tab: cue(0.05, 1.87, (c, t) => { tone(c, t, 1000 * jit(), 900, 0.04, 0.09); sweep(c, t, 0.015, 2500, 2000, 0.06, 2); }, { ui: true }),
  };

  // ---- musical stingers (music bus, hall reverb, current maqam). Short; the defeat never falls into a lament.
  const STINGER_LEVEL = { victory: 0.36, bossDown: 0.19, defeat: 0.85, campaignComplete: 0.32, revive: 0.6 };
  const stinger = (name, t = ctx.currentTime) => {
    const c = Cue(0.6, STINGER_LEVEL[name] ?? 0.5, outs.music); c.t = t; const g = c.g;
    const pad = (degs, at, dur, vel) => { for (const d of degs) mk(c, [], I.strings.play(g, at, hz(d) * 0.5, dur, vel, { cutoff: 1400, vib: true })); };
    if (name === 'victory' || name === 'bossDown') {
      plucks(c, t, [0, 2, 4, 7, 9, 11, 14], 0.07, 1.2, 0.9);
      for (const d of [0, 4, 7]) mk(c, [], I.horn.play(g, t + 0.5, hz(d) * 0.5, 1.0, 0.5));
      drum(c, 'davul', 'timpani', t + 0.5, 0.8); shim(c, t + 0.45, 0.8, 0.08);
      if (name === 'bossDown') { mk(c, [], I.braam.play(g, t + 0.5, hz(0) * 0.25, 1.4, 0.6, { big: true })); drum(c, 'davul', 'timpani', t + 0.5, 1); drum(c, 'davul', 'timpani', t + 0.86, 0.9); pad([0, 4, 7], t + 0.5, 1.6, 0.5); }
    } else if (name === 'defeat') {
      plucks(c, t, [4, 3, 2, 1], 0.13, 0.9, 0.7); pad([0, 4], t + 0.45, 1.4, 0.45); tone(c, t + 0.5, hz(0) * 0.25, null, 1.2, 0.2, 'triangle', 0.05); // ends on the open fifth: warm, not sad
    } else if (name === 'campaignComplete') {
      for (let i = 0; i < 15; i++) mk(c, [], I.harp.play(g, t + i * 0.06, hz(i) * jit(), 0.9, 0.5 + 0.4 * i / 15));
      plucks(c, t + 0.9, [14, 16, 18, 21], 0.09, 1.0, 0.6, I.celesta); pad([0, 4, 7], t + 0.3, 2.4, 0.5);
      for (const d of [0, 4, 7, 11]) mk(c, [], I.horn.play(g, t + 0.95, hz(d) * 0.5, 1.2, 0.45)); drum(c, 'davul', 'timpani', t + 0.9, 0.9); shim(c, t + 0.9, 1.4, 0.07);
    } else if (name === 'revive') {
      plucks(c, t, [7, 9, 11, 14], 0.08, 0.7, 0.8, I.celesta); for (let i = 0; i < 8; i++) mk(c, [], I.harp.play(g, t + 0.1 + i * 0.05, hz(7 + i) * jit(), 0.8, 0.4 + 0.05 * i)); shim(c, t + 0.1, 0.6, 0.06);
    } else { seal(c, t); return null; }
    seal(c, t);
    return { end: c.endT, kill: killOf(c), duck: name === 'bossDown' || name === 'campaignComplete' };
  };

  return {
    /** m: maqam; rootHz: the zone register (jingles); baseHz: the unregistered tonic (the coin stays in one register) */
    setScale(m, rootHz, baseHz) { maqam = m || maqam; if (rootHz) root = rootHz; if (baseHz) base = baseHz; },
    has: (name) => !!S[name],
    isStinger: (name) => STINGER_NAMES.includes(name),
    /** play a cue at time t (defaults to now); step: the coin arpeggio step. Returns { end, kill, duck } */
    play(name, t = ctx.currentTime, step = 0, isUi = false) { const fn = S[name]; if (!fn) return null; return fn(t, step); },
    stinger: (name, t) => stinger(name, t),
    /** a coin that merged into the previous chime: the chime grows by COIN.bumpDb at most */
    bumpCoin(t) { const c = lastCoin; if (!c || t - c.t > 0.2) return; const v = Math.min(c.level * Math.pow(10, COIN.bumpDb / 20), COIN_LEVEL * Math.pow(10, COIN.bumpDb / 20)); c.level = v; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(v, t + 0.01); },
  };
}
