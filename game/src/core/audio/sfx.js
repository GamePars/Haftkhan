// Sound effects: every cue of 2.1 (same names) rebuilt as layered, pitch-randomised (±4 %) synth events with a short
// reverb send, plus the UI set (click/open/close/success/error/buy/tab). Jingles and stingers follow the current
// maqam (setScale) so rewards sound "in key". Levels are peaks before the sfx bus; target peak ≤ −3 dBFS.
import { degHz, findMaqam } from './maqam.js';

export const SFX_NAMES = ['coin', 'coin2', 'jump', 'land', 'duck', 'lane', 'stumble', 'caught', 'power', 'khan', 'click', 'smash', 'flight', 'win', 'roar', 'fire', 'water', 'whoosh', 'magic', 'revive', 'fail', 'snort', 'reveal', 'capture'];
export const UI_NAMES = ['click', 'open', 'close', 'success', 'error', 'buy', 'tab'];

export function createSfx(kit, ctx, out, rng = Math.random) {
  const H = kit.helpers, I = kit.instruments, D = kit.drums;
  let maqam = findMaqam('mahur'), root = 523.25; // upper register for jingles until the music sets its scale
  const alt = { coin: 0, coin2: 0 };
  const jit = () => 1 + (rng() * 2 - 1) * 0.04;
  const hz = (deg) => degHz(maqam, root, deg);

  // ---- a cue = destination gain (+ reverb send) with a sentinel source that disconnects everything when the cue ended
  const Cue = (send, gain) => { const g = H.gain(gain); g.connect(out.dry); const nodes = [g]; if (send > 0) { const s = H.gain(send); g.connect(s); s.connect(out.wet); nodes.push(s); } return { g, nodes, endT: 0 }; };
  const seal = (c, t) => { const timer = ctx.createOscillator(); timer.frequency.value = 1; timer.start(t); timer.stop(c.endT + 0.1); H.finish(timer, c.nodes); };
  const mk = (c, nodes, end) => { c.nodes.push(...nodes); if (end > c.endT) c.endT = end; };
  /** a cue: reverb send (0..1), peak trim (tuned so the loudest cues peak ≈ −5 dBFS at the default sfx volume), body */
  const cue = (send, gain, body) => (t = ctx.currentTime) => { const c = Cue(send, gain); body(c, t); seal(c, t); return c.endT; };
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

  // ---- game cues (names are the 2.1 contract)
  const S = {
    coin: cue(0.18, 1.0, (c, t) => { const figs = [[7, 11], [9, 12], [7, 9, 11], [11, 14]]; const f = figs[(alt.coin = (alt.coin + 1) % figs.length)]; // jingles alternate within the scale
      plucks(c, t, f, 0.055, 0.5, 0.9, I.celesta); shim(c, t, 0.12, 0.05); }),
    coin2: cue(0.18, 1.0, (c, t) => { const figs = [[11, 14], [9, 11], [12, 14, 16], [9, 12]]; const f = figs[(alt.coin2 = (alt.coin2 + 1) % figs.length)]; plucks(c, t, f, 0.05, 0.45, 0.85, I.celesta); shim(c, t, 0.1, 0.04); }),
    jump: cue(0.1, 1.47, (c, t) => { sweep(c, t, 0.22, 500, 1500, 0.18, 1.2); tone(c, t, 160, 330, 0.2, 0.2); boom(c, t, 95, 50, 0.1, 0.25, 250, 0.4); }), // weighty: hoof push-off + spring
    land: cue(0.15, 1.7, (c, t) => { boom(c, t, 110, 45, 0.14, 0.4, 250, 0.7); sweep(c, t, 0.035, 1400, 900, 0.25, 1.5); sweep(c, t + 0.035, 0.02, 1100, 800, 0.12, 1.5); }),
    duck: cue(0.08, 1.4, (c, t) => { sweep(c, t, 0.18, 1300, 400, 0.2, 0.9); sweep(c, t, 0.1, 4500, 2500, 0.07, 0.6, 'highpass'); tone(c, t, 420, 170, 0.16, 0.12); }),
    lane: cue(0.05, 1.58, (c, t) => { sweep(c, t, 0.08, 1800, 2600, 0.12, 1.5); drum(c, 'def', 'pel', t + 0.01, 0.6); }),
    stumble: cue(0.2, 1.46, (c, t) => { boom(c, t, 150, 50, 0.26, 0.42, 400, 0.8); sweep(c, t, 0.09, 800, 300, 0.3, 0.8); tone(c, t + 0.05, 220, 110, 0.2, 0.16, 'sawtooth'); tone(c, t + 0.07, 233, 118, 0.18, 0.12, 'sawtooth'); }),
    caught: cue(0.45, 0.71, (c, t) => { drum(c, 'davul', 'timpani', t, 1); sweep(c, t, 0.35, 500, 150, 0.3, 0.7); for (let i = 0; i < 4; i++) horn(c, t + 0.12 + i * 0.17, [8, 7, 6, 5][i], 1, 0.2, 0.8, { stab: true }); tone(c, t + 0.75, 73.4, 36.7, 0.9, 0.3); }), // fate motif in the mode
    power: cue(0.3, 0.88, (c, t) => { plucks(c, t, [0, 2, 4, 7], 0.07, 0.6, 1.0, I.tar); shim(c, t + 0.05, 0.4, 0.08); tone(c, t, 110, 220, 0.35, 0.14); }),
    khan: cue(0.5, 0.66, (c, t) => { const f = [0, 3, 4, 7]; for (let i = 0; i < 4; i++) horn(c, t + i * (i === 3 ? 0.4 : 0.14), f[i], 0.25, i === 3 ? 0.9 : 0.16, 0.85); drum(c, 'davul', 'timpani', t, 0.9); drum(c, 'davul', 'dom', t + 0.54, 0.8); }), // khan-entry call
    click: cue(0.05, 1.05, (c, t) => { tone(c, t, 1500 * jit(), 1200, 0.035, 0.14); sweep(c, t, 0.012, 3200, 2600, 0.12, 1.5); }),
    smash: cue(0.25, 1.57, (c, t) => { boom(c, t, 95, 38, 0.32, 0.5, 300, 0.8); sweep(c, t, 0.14, 1200, 500, 0.35, 0.7); tone(c, t, 1310, 1300, 0.4, 0.06); tone(c, t, 2130, 2100, 0.3, 0.04); }),
    flight: cue(0.3, 0.84, (c, t) => { sweep(c, t, 0.5, 400, 3200, 0.22, 0.7); plucks(c, t + 0.1, [4, 5, 7], 0.08, 0.6, 0.9); sweep(c, t + 0.25, 0.12, 900, 600, 0.12, 0.8); sweep(c, t + 0.4, 0.12, 900, 600, 0.1, 0.8); }),
    win: cue(0.5, 0.58, (c, t) => { plucks(c, t, [0, 2, 4, 7, 9, 11, 14], 0.09, 1.2, 1.0); tone(c, t, hz(0) * 0.125, null, 1.8, 0.3); drum(c, 'davul', 'timpani', t + 0.63, 0.9); shim(c, t + 0.6, 0.9, 0.1); for (const d of [0, 4, 7]) horn(c, t + 0.63, d, 0.25, 1.0, 0.6); }), // khan-cleared stinger
    roar: cue(0.3, 1.6, (c, t) => { const f = 90 * jit(); tone(c, t, f, f * 0.6, 0.75, 0.4, 'sawtooth', 0.03); tone(c, t + 0.1, f * 1.55, f * 0.8, 0.55, 0.2, 'square', 0.02);
      const n = H.noise(t, t + 0.7), bp = H.filter('bandpass', 650, 2), g = H.gain(0); H.perc(g.gain, t, 0.03, 0.3, t + 0.65); H.chain(n, bp, g, c.g);
      const l = H.sine(28, t, t + 0.7), lg = H.gain(0.14); l.connect(lg); lg.connect(g.gain); mk(c, [n, bp, g, l, lg], t + 0.75); }),
    fire: cue(0.25, 1.47, (c, t) => { sweep(c, t, 0.9, 900, 600, 0.3, 0.5); sweep(c, t, 0.8, 2600, 1800, 0.18, 0.4, 'highpass');
      const n = H.noise(t, t + 0.9), lp = H.filter('lowpass', 500, 0.7), g = H.gain(0); H.perc(g.gain, t, 0.02, 0.25, t + 0.9); H.chain(n, lp, g, c.g);
      const l = H.sine(9, t, t + 0.9), lg = H.gain(0.1); l.connect(lg); lg.connect(g.gain);
      for (let i = 0; i < 6; i++) sweep(c, t + 0.05 + rng() * 0.8, 0.02, 3000 + rng() * 3000, null, 0.08, 2); mk(c, [n, lp, g, l, lg], t + 0.95); }),
    water: cue(0.25, 1.03, (c, t) => { tone(c, t, 900 * jit(), 1500, 0.1, 0.2); tone(c, t + 0.08, 1400 * jit(), 2300, 0.16, 0.16); sweep(c, t, 0.06, 2000, 1200, 0.14, 1.2); plucks(c, t + 0.02, [11, 14], 0.06, 0.4, 0.6, I.celesta); }),
    whoosh: cue(0.12, 2.24, (c, t) => { sweep(c, t, 0.3, 300, 1500, 0.22, 0.6); sweep(c, t, 0.25, 180, 90, 0.1, 0.7, 'lowpass'); }),
    magic: cue(0.35, 1.64, (c, t) => { for (let i = 0; i < 5; i++) tone(c, t + i * 0.05, hz([7, 9, 11, 14, 16][i]) * jit(), null, 0.3, 0.08); shim(c, t, 0.6, 0.1); sweep(c, t, 0.3, 800, 2500, 0.1, 1.5); }),
    revive: cue(0.35, 0.97, (c, t) => { plucks(c, t, [0, 2, 4, 7, 9], 0.1, 0.9, 0.9); tone(c, t, 146.8, 146.8, 1.2, 0.14, 'triangle', 0.2); shim(c, t + 0.2, 0.5, 0.08); }),
    fail: cue(0.3, 0.81, (c, t) => { for (let i = 0; i < 4; i++) mk(c, [], I.tar.play(c.g, t + i * 0.2, hz([4, 3, 2, 1][i]) * jit(), 0.3, 0.7)); tone(c, t + 0.6, hz(1) * 0.25, null, 0.5, 0.2, 'triangle'); tone(c, t + 0.6, hz(2) * 0.25, null, 0.5, 0.12, 'triangle'); drum(c, 'davul', 'dom', t + 0.8, 0.5); }),
    snort: cue(0.1, 1.74, (c, t) => { sweep(c, t, 0.12, 1100 * jit(), 700, 0.28, 1.2); sweep(c, t + 0.16, 0.1, 900 * jit(), 600, 0.22, 1.2); sweep(c, t, 0.05, 3000, 2000, 0.05, 0.7, 'highpass'); tone(c, t, 180 * jit(), 120, 0.12, 0.1, 'sawtooth'); }), // رخش: warning snort
    reveal: cue(0.55, 0.92, (c, t) => { for (let i = 0; i < 4; i++) { tone(c, t + i * 0.04, hz([7, 9, 11, 14][i]) * jit(), null, 0.5, 0.07); tone(c, t + i * 0.04, hz([7, 9, 11, 14][i]) * jit() * 1.004, null, 0.5, 0.05); } shim(c, t, 0.5, 0.12); drum(c, 'davul', 'timpani', t, 0.5); }), // نور یزدان
    capture: cue(0.2, 1.33, (c, t) => { sweep(c, t, 0.35, 500, 200, 0.3, 0.7); tone(c, t + 0.1, 300, 150, 0.25, 0.2, 'triangle');
      const o = H.osc(kit.W.santurSoft, 400, t, t + 0.3), g = H.gain(0); o.frequency.exponentialRampToValueAtTime(180, t + 0.25); H.perc(g.gain, t, 0.003, 0.2, t + 0.3); o.connect(g); g.connect(c.g); mk(c, [o, g], t + 0.35); }), // rope twang
    // ---- UI ----
    open: cue(0.15, 1.28, (c, t) => { sweep(c, t, 0.12, 600, 1800, 0.1, 1); plucks(c, t, [7, 11], 0.05, 0.3, 0.6, I.celesta); }),
    close: cue(0.15, 1.28, (c, t) => { sweep(c, t, 0.12, 1800, 600, 0.1, 1); plucks(c, t, [11, 7], 0.05, 0.3, 0.6, I.celesta); }),
    success: cue(0.2, 1.05, (c, t) => { plucks(c, t, [7, 11, 14], 0.07, 0.5, 0.8, I.celesta); shim(c, t, 0.3, 0.05); }),
    error: cue(0.08, 1.26, (c, t) => { tone(c, t, 180 * jit(), 170, 0.09, 0.18, 'triangle'); tone(c, t + 0.1, 150 * jit(), 140, 0.14, 0.18, 'triangle'); }),
    buy: cue(0.2, 0.86, (c, t) => { plucks(c, t, [7, 11], 0.06, 0.5, 0.9, I.celesta); plucks(c, t + 0.14, [9, 12, 14], 0.05, 0.6, 0.8, I.celesta); shim(c, t + 0.1, 0.25, 0.07); }),
    tab: cue(0.05, 1.18, (c, t) => { tone(c, t, 1000 * jit(), 900, 0.04, 0.09); sweep(c, t, 0.015, 2500, 2000, 0.06, 2); }),
  };
  return {
    setScale(m, rootHz) { maqam = m || maqam; if (rootHz) root = rootHz; },
    has: (name) => !!S[name],
    /** play a cue at time t (defaults to now); returns its end time */
    play(name, t = ctx.currentTime) { const fn = S[name]; if (!fn) return t; return fn(t); },
  };
}
