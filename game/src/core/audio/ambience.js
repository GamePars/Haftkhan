// Ambience beds for the seven khans (2.3): continuous synthesised beds (filtered noise, slow LFOs) plus sparse
// one-shots (birds, drips, crackles, chimes…). Pure generator (AmbienceGen, unit-tested in node) + Web Audio
// builders (createAmbience). Beds cost 1 noise source + 2–4 nodes each (≤ 3 beds per khan); one-shots are
// rate-limited (≤ 3 per second) so the bed never becomes a second melody.
import { degHz, findMaqam } from './maqam.js';

/** per khan: beds to start and one-shot kinds with their mean interval (s) and level */
export const AMBIENCE = {
  0: { id: 'grove', beds: [['leaves', 0.5]], events: [['bird', 2.2, 0.5], ['bird', 3.1, 0.35], ['leaf', 1.3, 0.25]] },
  1: { id: 'desert', beds: [['wind', 0.7]], events: [['shimmer', 6, 0.2], ['windGust', 7, 0.5]] },
  2: { id: 'marsh', beds: [['crickets', 0.4], ['water', 0.35]], events: [['drip', 2.8, 0.5], ['drip', 4.6, 0.35]] },
  3: { id: 'garden', beds: [['air', 0.45]], events: [['chime', 2.4, 0.5], ['spore', 1.6, 0.3], ['chime', 5.5, 0.35]] },
  4: { id: 'steppe', beds: [['wind', 0.6]], events: [['banner', 3.4, 0.5], ['farHorn', 11, 0.4]] },
  5: { id: 'camp', beds: [['embers', 0.4], ['crowd', 0.45]], events: [['crackle', 1.1, 0.5], ['crackle', 2.3, 0.35]] },
  6: { id: 'ice', beds: [['rumble', 0.5], ['whistle', 0.4]], events: [['drip', 3.2, 0.55], ['drip', 5.1, 0.35]] },
};
export const MAX_EVENTS_PER_SEC = 3;
/** per-bed gain trims (measured with scripts/audio_render.py so every khan's bed sits near the −30 LUFS target) */
export const BED_TRIM = { leaves: 0.13, wind: 0.55, water: 0.17, crickets: 0.16, crowd: 0.6, embers: 0.6, rumble: 1.0, whistle: 1.1, air: 0.3 };

/** Seeded one-shot generator for one khan. advance(until) → [{ t, kind, vel, deg }] sorted by time. */
export class AmbienceGen {
  constructor(zone, rng) {
    this.zone = Math.max(0, Math.min(6, Math.round(zone))); this.rng = rng; this.def = AMBIENCE[this.zone];
    this.next = {}; this.pending = []; this.count = 0; this.window = [0, 0];
    for (const [kind] of this.def.events) this.next[kind] = rng.range(0.5, 2.5);
  }
  /** rate limit: at most MAX_EVENTS_PER_SEC inside any 1 s window */
  allowed(t) {
    if (t - this.window[0] >= 1) { this.window = [t, 0]; }
    return this.window[1] < MAX_EVENTS_PER_SEC;
  }
  advance(until, t0 = 0) {
    const out = [];
    for (;;) {
      // the earliest due event over all kinds
      let best = null;
      for (const [kind, mean, level] of this.def.events) {
        const at = Math.max(this.next[kind], t0);
        if (!best || at < best.at) best = { kind, mean, level, at };
      }
      if (!best || best.at > until) break;
      this.next[best.kind] = best.at + this.rng.range(0.5, 1.6) * best.mean;
      if (!this.allowed(best.at)) continue;
      this.window[1]++; this.count++;
      out.push({ t: best.at, kind: best.kind, vel: best.level * this.rng.range(0.7, 1.1), deg: this.rng.int(14, 21), seed: this.rng() });
    }
    out.sort((a, b) => a.t - b.t);
    for (const e of out) this.pending.push(e);
    const due = this.pending.filter((e) => e.t <= until); this.pending = this.pending.filter((e) => e.t > until);
    return due;
  }
}

/** Web Audio builders. out: { dry, wet } destination gains; rng: seeded stream */
export function createAmbience(kit, ctx, out, rng = Math.random) {
  const H = kit.helpers, SR = ctx.sampleRate;
  let maqam = null, root = 293.66;
  const hz = (deg) => degHz(maqam || findMaqam('mahur'), root, deg);
  const lfoTo = (param, rate, depth, t, tEnd, ramp = 1) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = rate; const g = H.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(depth, t + ramp); o.connect(g); g.connect(param); o.start(t); o.stop(tEnd); return [o, g]; };
  // ---- beds: noise → filters → (LFO breathing) → envelope. stop(t) fades out over 2 s and disconnects.
  const bed = (kind, t, level) => {
    level *= BED_TRIM[kind] ?? 0.5;
    const nodes = [], env = H.gain(0); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(level, t + 2.0); nodes.push(env); env.connect(out.dry);
    const tEnd = t + 3600; // replaced by stop()
    const n = H.noise(t, tEnd); nodes.push(n);
    let last = n;
    const bp = (f, q) => { const f1 = H.filter('bandpass', f, q); nodes.push(f1); return f1; };
    const lp = (f, q = 0.7) => { const f1 = H.filter('lowpass', f, q); nodes.push(f1); return f1; };
    const hp = (f, q = 0.7) => { const f1 = H.filter('highpass', f, q); nodes.push(f1); return f1; };
    if (kind === 'leaves') { const a = hp(1800), b = lp(7000), flutter = H.gain(1); nodes.push(flutter); H.chain(n, a, b, flutter, env); const [o, g] = lfoTo(flutter.gain, 0.31, 0.35, t, tEnd, 3); nodes.push(o, g); const [o2, g2] = lfoTo(flutter.gain, 0.13, 0.25, t, tEnd, 3); nodes.push(o2, g2); last = o2; }
    else if (kind === 'wind' || kind === 'air') { const hot = kind === 'wind'; const f = hot ? lp(420, 0.9) : bp(1200, 0.6); nodes.push(f); H.chain(n, f, env); const [o, g] = lfoTo(f.frequency, hot ? 0.07 : 0.11, hot ? 260 : 300, t, tEnd, 4); nodes.push(o, g); const [o2, g2] = lfoTo(env.gain, hot ? 0.07 : 0.09, level * 0.5, t + 2, tEnd, 4); nodes.push(o2, g2); last = o2; }
    else if (kind === 'water') { const f = bp(600, 0.8); nodes.push(f); H.chain(n, f, env); const [o, g] = lfoTo(f.frequency, 0.2, 180, t, tEnd, 2); nodes.push(o, g); last = o; }
    else if (kind === 'crickets') { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 4300 + rng() * 300; const pulse = H.gain(0.5); nodes.push(o, pulse); const [p, pg] = lfoTo(pulse.gain, 24 + rng() * 4, 0.5, t, tEnd, 0.5); nodes.push(p, pg); o.connect(pulse); pulse.connect(env); o.start(t); o.stop(tEnd); const [o2, g2] = lfoTo(env.gain, 0.5, level * 0.45, t + 2, tEnd, 2); nodes.push(o2, g2); last = o2; }
    else if (kind === 'crowd') { const f = lp(300, 0.8); nodes.push(f); H.chain(n, f, env); const [o, g] = lfoTo(env.gain, 3.1, level * 0.3, t + 2, tEnd, 2); nodes.push(o, g); const [o2, g2] = lfoTo(f.frequency, 0.9, 90, t, tEnd, 2); nodes.push(o2, g2); last = o2; }
    else if (kind === 'embers') { const f = bp(2600, 1.4); nodes.push(f); H.chain(n, f, env); env.gain.cancelScheduledValues(t); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(level * 0.5, t + 2); last = n; }
    else if (kind === 'rumble') { const f = lp(120, 0.8); nodes.push(f); H.chain(n, f, env); last = n; }
    else if (kind === 'whistle') { const f = bp(1400, 12); nodes.push(f); H.chain(n, f, env); const [o, g] = lfoTo(f.frequency, 0.11, 320, t, tEnd, 3); nodes.push(o, g); const [o2, g2] = lfoTo(env.gain, 0.09, level * 0.6, t + 2, tEnd, 3); nodes.push(o2, g2); last = o2; }
    else { H.chain(n, env); }
    let stopped = false;
    return { kind, stop(tStop) { if (stopped) return; stopped = true; const te = tStop + 2.0; env.gain.cancelScheduledValues(tStop); env.gain.setValueAtTime(env.gain.value, tStop); env.gain.linearRampToValueAtTime(0, te); for (const x of nodes) if (x.stop && x !== env) { try { x.stop(te + 0.05); } catch (e) { /* already stopped */ } } const timer = ctx.createOscillator(); timer.frequency.value = 1; timer.start(tStop); timer.stop(te + 0.1); H.finish(timer, nodes); } };
  };
  // ---- one-shots
  const chirp = (t, f0, f1, dur, amp) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6); o.frequency.exponentialRampToValueAtTime(f0 * 1.05, t + dur); const g = H.gain(0); H.perc(g.gain, t, 0.004, amp, t + dur); o.connect(g); g.connect(out.dry); const w = H.gain(0.3); g.connect(w); w.connect(out.wet); o.start(t); o.stop(t + dur + 0.02); H.finish(o, [o, g, w]); };
  const event = (ev, t) => {
    const v = ev.vel;
    switch (ev.kind) {
      case 'bird': { const n = 2 + Math.floor(ev.seed * 2.9), base = 2600 + ev.seed * 1200; for (let i = 0; i < n; i++) chirp(t + i * (0.09 + ev.seed * 0.05), base, base * 1.35, 0.05 + ev.seed * 0.04, 0.05 * v); break; }
      case 'drip': { const f = 1500 + ev.seed * 900, o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.07); const g = H.gain(0); H.perc(g.gain, t, 0.002, 0.09 * v, t + 0.12); o.connect(g); g.connect(out.dry); const w = H.gain(1.2); g.connect(w); w.connect(out.wet); o.start(t); o.stop(t + 0.15); H.finish(o, [o, g, w]); break; }
      case 'chime': { const d = ev.deg, f = hz(d); kit.instruments.celesta.play(out.dry, t, Math.min(f, 3000), 1.2, 0.35 * v); const w = H.gain(0.6); const g2 = H.gain(0.35 * v); g2.connect(w); w.connect(out.wet); kit.instruments.harp.play(g2, t + 0.03, hz(d - 7), 0.9, 0.6); break; }
      case 'banner': { const n = H.noise(t, t + 0.4), f = H.filter('lowpass', 700, 0.8), g = H.gain(0); f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(220, t + 0.35); H.perc(g.gain, t, 0.03, 0.1 * v, t + 0.38); H.chain(n, f, g, out.dry); const w = H.gain(0.4); g.connect(w); w.connect(out.wet); H.finish(n, [n, f, g, w]); break; }
      case 'crackle': { const k = 3 + Math.floor(ev.seed * 5); for (let i = 0; i < k; i++) { const ti = t + i * (0.02 + ev.seed * 0.03), n = H.noise(ti, ti + 0.012), f = H.filter('bandpass', 2400 + ev.seed * 1800, 1.6), g = H.gain(0); H.perc(g.gain, ti, 0.0008, 0.12 * v * (1 - i / k), ti + 0.01); H.chain(n, f, g, out.dry); H.finish(n, [n, f, g]); } break; }
      case 'spore': { const n = H.noise(t, t + 0.05), f = H.filter('highpass', 5200, 0.7), g = H.gain(0); H.perc(g.gain, t, 0.01, 0.03 * v, t + 0.05); H.chain(n, f, g, out.dry); H.finish(n, [n, f, g]); break; }
      case 'shimmer': { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(3100 + ev.seed * 500, t); o.frequency.linearRampToValueAtTime(2900 + ev.seed * 400, t + 1.4); const g = H.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012 * v, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 1.5); o.connect(g); g.connect(out.dry); o.start(t); o.stop(t + 1.55); H.finish(o, [o, g]); break; }
      case 'windGust': { const n = H.noise(t, t + 2.2), f = H.filter('lowpass', 500, 0.7), g = H.gain(0); f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(1100, t + 1.1); f.frequency.linearRampToValueAtTime(350, t + 2.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11 * v, t + 1.0); g.gain.linearRampToValueAtTime(0, t + 2.2); H.chain(n, f, g, out.dry); H.finish(n, [n, f, g]); break; }
      case 'farHorn': { const g = H.gain(0.3 * v); g.connect(out.dry); const w = H.gain(1.5); g.connect(w); w.connect(out.wet); kit.instruments.horn.play(g, t, hz(ev.deg - 7) * 0.25, 1.2, 0.8); break; }
      default: break;
    }
  };
  return {
    setScale(m, rootHz) { maqam = m || maqam; if (rootHz) root = rootHz; },
    startBed: (kind, t, level) => bed(kind, t, level),
    play: (ev, t) => event(ev, t),
  };
}
