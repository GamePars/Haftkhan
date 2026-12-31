// Sequencer: the generative brain of one music layer. It walks a musical clock bar by bar and emits timed events
// ({ t, inst, bus, hz, dur, vel, opts }) for the engine to play with its instruments. Pure: no Web Audio, so it is
// unit-tested in node. A layer owns its meter, tempo, maqam and mood plan; the engine owns the sound.
import { Melody } from './phrase.js';
import { findMeter, beatStarts, parsePattern, drumPatterns, addFill, arpFigures, secPer16 } from './rhythm.js';
import { degHz, degCents } from './maqam.js';
import { bossPlan } from './suites.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
// consonant (12-TET) degrees allowed in sustained pads/drones: 0 300 400 500 700 900 1200 cents (quarter tones stay in the melody)
const PAD_OK = [0, 300, 400, 500, 700, 900];
export function padChord(maqam, bassDeg) {
  const ok = (d) => { const c = ((degCents(maqam, d) % 1200) + 1200) % 1200; return PAD_OK.some((p) => Math.abs(c - p) <= 25); };
  const out = [bassDeg];
  for (const d of [bassDeg + 4, bassDeg + 7, bassDeg + 2, bassDeg + 3]) { if (out.length >= 4) break; if (ok(d)) out.push(d); }
  return out;
}
export const SECTION_LEN = 8; // bars per form section
export function sectionOf(bar) { return Math.floor(bar / SECTION_LEN) % 4; } // 0 A · 1 A' (octave up) · 2 break · 3 A

export class MusicLayer {
  /** @param plan zonePlan() · suite makeSuite() · rng seeded stream · opts { t0, bassOct, humanise } */
  constructor(plan, suite, rng, opts = {}) {
    this.plan = plan; this.suite = suite; this.rng = rng;
    this.maqam = suite.maqam; this.root = suite.root * (plan.register || 1);
    this.meter = findMeter(plan.meter); this.bpm = plan.bpm; this.nextBpm = plan.bpm;
    this.t0 = opts.t0 ?? 0; this.bar = 0; this.barStart = this.t0;
    this.boss = 0; this.bossPlan = bossPlan(suite);
    this.pending = []; this.events = 0; this.log = []; this.maxLog = 20000;
    this.barGen = false;
    this.melody = new Melody(rng.fork('melody'), this.maqam, {
      ist: plan.ist, rangeLow: plan.rangeLow, rangeHigh: plan.rangeHigh, density: plan.density, energy: plan.energy, lilt: plan.lilt, orn: plan.orn, rest: plan.rest,
    });
    this.melody.cur = this.melody.ist + (rng.chance(0.5) ? 0 : 1);
    this.drumVariant = plan.drums.map(() => rng.int(0, 3));
    this.humanise = plan.humanise || 1;
    this.energy = plan.energy; this.density = plan.density;
    this.lastLead = null; // { t, hz } for slides
    this.stopped = false;
  }
  get sec16() { return secPer16(this.meter, this.bpm); }
  get barDur() { return this.meter.units * this.sec16; }
  /** tempo change that takes effect at the next bar boundary (no gap, no click) */
  setBpm(bpm) { this.nextBpm = bpm; }
  setEnergy(e) { this.energy = clamp01(e); this.melody.mood.energy = this.energy; this.density = clamp01(this.density * 0.5 + this.energy * 0.5); }
  setBoss(level) { this.boss = clamp01(level); }
  /** continue with a fresh bar at time t (after a pause or a hidden tab; drops anything still pending) */
  rebase(t) { this.barStart = t; this.barGen = false; this.pending = []; }
  hz(deg, oct = 1) { return degHz(this.maqam, this.root, deg) * oct; }

  /** Emit all events with t <= `until` (generating bars as needed). Sorted by time.
   *  The current bar is generated as soon as it begins, so notes are available before they are due (look-ahead). */
  advance(until) {
    const out = [];
    for (;;) {
      if (!this.barGen) { this.genBar(); this.barGen = true; }
      while (this.pending.length && this.pending[0].t <= until) out.push(this.pending.shift());
      if (this.barStart + this.barDur > until + 1e-9) break; // the current bar is not over: keep its future events
      this.bar++; this.barStart += this.barDur;
      if (this.nextBpm !== this.bpm) this.bpm = this.nextBpm;
      this.barGen = false;
    }
    return out;
  }

  push(ev) {
    this.events++;
    if (this.log.length < this.maxLog) this.log.push({ t: +ev.t.toFixed(4), inst: ev.inst, bus: ev.bus, hz: ev.hz ? +ev.hz.toFixed(2) : 0, dur: ev.dur ? +ev.dur.toFixed(3) : 0, boss: !!ev.boss });
    // insert sorted by t
    let i = this.pending.length;
    while (i > 0 && this.pending[i - 1].t > ev.t) i--;
    this.pending.splice(i, 0, ev);
  }

  genBar() {
    const n = this.bar, t0 = this.barStart, m = this.meter, s16 = this.sec16, p = this.plan, r = this.rng;
    const section = sectionOf(n);
    const bass = p.bassLoop[n % p.bassLoop.length];
    const chord = p.chord.map((c) => bass + c);
    const lastBar = sectionOf(n + 1) !== section;
    // 1) melody ---------------------------------------------------------------------------------------------
    const notes = this.melody.bar(m, s16, { sparse: section === 2, octaveUp: section === 1 });
    const jit = 0.012 * this.humanise;
    for (const nt of notes) {
      const hz = this.hz(nt.deg);
      const onBeat = nt.u % m.beats[0] === 0;
      const ev = { t: t0 + nt.u * s16 + (onBeat ? 0 : r.gauss() * jit), inst: p.lead, bus: 'lead', hz, dur: nt.d * s16 * 0.94, vel: nt.vel * (section === 2 ? 0.75 : 1), opts: { orn: nt.orn || '' } };
      if (nt.orn === 'trillS' || nt.orn === 'mordent' || nt.orn === 'tahrir') ev.opts.altHz = this.hz(nt.deg + (nt.orn === 'mordent' ? -1 : 1));
      if (nt.orn === 'slide') ev.opts.fromHz = this.lastLead && this.lastLead.t > t0 - 4 * this.barDur ? this.lastLead.hz : this.hz(nt.deg - 1);
      this.push(ev);
      this.lastLead = { t: ev.t, hz: ev.hz };
    }
    // 2) accompaniment ----------------------------------------------------------------------------------------
    const accLevel = p.levels.accomp * (section === 2 ? 1.25 : 1);
    if (p.accompMode !== 'none' && accLevel > 0.01) {
      const starts = beatStarts(m), lens = m.beats;
      if (p.accompMode === 'arp') {
        for (let i = 0; i < starts.length; i++) {
          const figs = arpFigures(r, lens[i], this.density * 0.9 + 0.1);
          let u = starts[i];
          const tones = p.arpDir > 0 ? chord : [chord[0], chord[2] || chord[1], chord[1] || chord[0], chord[0]];
          const seq = figs.length >= 5 ? [tones[0], tones[1] || tones[0], tones[2] || tones[0], tones[3] || tones[0], tones[2] || tones[0], tones[1] || tones[0]] : figs.length === 4 ? [tones[0], tones[1] || tones[0], tones[2] || tones[0], tones[3] || tones[0]] : figs.length === 3 ? [tones[0], tones[2] || tones[0], tones[1] || tones[0]] : figs.length === 2 ? [tones[0], tones[1] || tones[0]] : [tones[0]];
          for (let k = 0; k < figs.length; k++) { this.push({ t: t0 + u * s16, inst: 'santur', bus: 'accomp', hz: this.hz(seq[k] ?? seq[0]), dur: figs[k] * s16, vel: accLevel * (k === 0 ? 0.85 : 0.6) * (0.94 + r.gauss() * 0.05) }); u += figs[k]; }
        }
      } else if (p.accompMode === 'sparse') {
        for (let i = 0; i < starts.length; i++) {
          if (i > 0 && r.chance(0.35)) continue;
          const d = [chord[0], chord[2] || chord[0], chord[1] || chord[0], chord[3] || chord[0]][i % 4];
          this.push({ t: t0 + starts[i] * s16, inst: 'santur', bus: 'accomp', hz: this.hz(d), dur: lens[i] * s16, vel: accLevel * (i === 0 ? 0.9 : 0.65) });
          if (i === 0 && r.chance(0.5)) this.push({ t: t0, inst: 'santur', bus: 'accomp', hz: this.hz(chord[2] || chord[0]), dur: lens[0] * s16, vel: accLevel * 0.5 });
        }
      } else if (p.accompMode === 'ostinato') {
        const per = s16 * 2 > 0.13 ? 2 : 1; // eighths at very fast tempos, sixteenths otherwise
        const fig = [chord[0], chord[2] || chord[0], chord[3] || chord[0], chord[2] || chord[0]];
        let k = 0;
        for (let u = 0; u < m.units; u += per) { if (section === 2 && r.chance(0.25)) continue; this.push({ t: t0 + u * s16, inst: 'santur', bus: 'accomp', hz: this.hz(fig[k % 4] + (lastBar && k >= 8 ? 2 : 0)), dur: per * s16 * 0.9, vel: accLevel * ((u % m.beats[0]) === 0 ? 0.75 : 0.5) }); k++; }
      } else if (p.accompMode === 'pinch') {
        for (let i = 0; i < starts.length; i++) {
          const strong = i === 0;
          this.push({ t: t0 + starts[i] * s16, inst: 'santur', bus: 'accomp', hz: this.hz(chord[0], 0.5), dur: lens[i] * s16 * 0.9, vel: accLevel * (strong ? 0.9 : 0.7) });
          this.push({ t: t0 + starts[i] * s16, inst: 'santur', bus: 'accomp', hz: this.hz(chord[2] || chord[0]), dur: lens[i] * s16 * 0.9, vel: accLevel * (strong ? 0.8 : 0.55) });
          if (lens[i] >= 4 && r.chance(0.6)) this.push({ t: t0 + (starts[i] + lens[i] - 2) * s16, inst: 'santur', bus: 'accomp', hz: this.hz(chord[1] || chord[0]), dur: 2 * s16, vel: accLevel * 0.45 });
        }
      }
    }
    // 3) pad / drone / bass ----------------------------------------------------------------------------------
    if (p.levels.pad > 0.01 && n % 2 === 0) {
      const tones = padChord(this.maqam, bass);
      const choir = p.mood.pad === 'choir';
      const inst = choir ? 'choir' : 'strings';
      for (let i = 0; i < tones.length; i++) { const d = tones[i]; this.push({ t: t0, inst, bus: 'pad', hz: this.hz(d, choir ? 0.25 : 0.5), dur: 2 * this.barDur + 0.6, vel: p.levels.pad * (i === 0 ? 1 : 0.7) * (0.9 + this.energy * 0.1), opts: { cutoff: 700 + this.energy * 900, vib: true } }); }
      if (choir && r.chance(0.5)) this.push({ t: t0, inst: 'strings', bus: 'pad', hz: this.hz(bass + 7, 0.5), dur: 2 * this.barDur + 0.6, vel: p.levels.pad * 0.5, opts: { cutoff: 600, vib: true } });
    }
    if (p.levels.drone > 0.01 && n % 8 === 0) {
      this.push({ t: t0, inst: 'drone', bus: 'drone', hz: this.hz(bass, 0.25), dur: 8 * this.barDur + 1.5, vel: p.levels.drone, opts: {} });
      this.push({ t: t0, inst: 'drone', bus: 'drone', hz: this.hz(bass, 0.5), dur: 8 * this.barDur + 1.5, vel: p.levels.drone * 0.6, opts: { bright: true } });
    }
    if (p.levels.bass > 0.01 && p.bassMode !== 'none') {
      const oct = 0.25;
      if (p.bassMode === 'pulse') {
        const per = s16 * 2 > 0.2 ? 2 : (s16 * 2 > 0.11 ? 2 : 1);
        let k = 0;
        for (let u = 0; u < m.units; u += per) { const deg = (k % 4 === 3 ? chord[2] : chord[0]); this.push({ t: t0 + u * s16, inst: 'bass', bus: 'bass', hz: this.hz(deg, oct), dur: per * s16 * 0.85, vel: p.levels.bass * ((u % m.beats[0]) === 0 ? 0.95 : 0.6) }); k++; }
      } else {
        this.push({ t: t0, inst: 'bass', bus: 'bass', hz: this.hz(chord[0], oct), dur: this.barDur * 0.95, vel: p.levels.bass * 0.9 });
        if (r.chance(0.4) && m.units >= 12) this.push({ t: t0 + m.beats[0] * s16, inst: 'bass', bus: 'bass', hz: this.hz(chord[2] || chord[0], oct), dur: (this.barDur - m.beats[0] * s16) * 0.9, vel: p.levels.bass * 0.6 });
      }
    }
    // 4) brass, celesta, harp --------------------------------------------------------------------------------
    if (p.levels.brass > 0.01) {
      if (n % 4 === 0) this.push({ t: t0, inst: 'braam', bus: 'brass', hz: this.hz(chord[0], 0.25), dur: this.barDur * 0.9, vel: p.levels.brass * 1.0 });
      if (m.units >= 12 && (n % 4 === 1 || n % 4 === 3)) { const st = m.beats[1] ?? m.beats[0]; for (const d of [chord[2] || chord[0], chord[3] || chord[0]]) this.push({ t: t0 + st * s16, inst: 'horn', bus: 'brass', hz: this.hz(d, 0.5), dur: 2 * s16 * 1.6, vel: p.levels.brass * 0.7, opts: { stab: true } }); }
    }
    if (p.levels.celesta > 0.01 && r.chance(0.4)) {
      const k = r.int(0, 1); for (let i = 0; i <= k; i++) { const d = bass + 14 + r.int(0, 4); this.push({ t: t0 + r.int(Math.floor(m.units / 2), m.units - 1) * s16, inst: 'celesta', bus: 'celesta', hz: this.hz(d), dur: 1.2, vel: p.levels.celesta * r.range(0.6, 1) }); }
    }
    if (p.levels.harp > 0.01 && n % 4 === 2 && r.chance(0.7)) {
      const up = r.chance(0.7), count = r.int(6, 9), step = 0.055; const base = bass + (up ? 7 : 14);
      for (let i = 0; i < count; i++) { const d = up ? base + i + Math.floor(i / 2) : base - i - Math.floor(i / 2); this.push({ t: t0 + (m.beats[0] + 1) * s16 + i * step, inst: 'harp', bus: 'harp', hz: this.hz(d), dur: 0.9, vel: p.levels.harp * (0.5 + 0.4 * i / count) }); }
    }
    // 5) drums -----------------------------------------------------------------------------------------------
    for (let di = 0; di < p.drums.length; di++) {
      const d = p.drums[di]; const kind = d.kind;
      const pats = drumPatterns(kind, m.id); const pat = pats[this.drumVariant[di] % pats.length];
      let strokes = parsePattern(pat, m);
      if (n % 4 === 3) strokes = addFill(r, strokes, m, this.energy * (d.kind === 'big' ? 0 : 1) * (section === 2 ? 1.4 : 1));
      const toms = d.toms && n % 2 === 1;
      for (const s of strokes) {
        let sym = s.sym;
        if (toms && (sym === 'T' || sym === 't')) sym = 'B';
        const map = kind === 'big' ? { X: 'timpani', B: 'tom', T: 'tek', D: 'dom', t: 'pel' } : { D: 'dom', T: 'tek', t: 'pel', B: 'tom', X: 'timpani' };
        const inst = kind === 'big' ? 'davul' : kind;
        const vel = ({ D: 0.95, T: 0.72, t: 0.42, B: 0.75, X: 1.0 })[s.sym] * d.level * (0.92 + r.gauss() * 0.06) * (kind === 'big' ? 1.15 : 1);
        this.push({ t: t0 + s.pos * s16 + (s.pos ? r.gauss() * 0.004 : 0), inst, bus: 'drums', hz: 0, dur: 0.3, vel, opts: { stroke: map[sym] } }); // downbeats exact
      }
    }
    // 6) boss part (same clock) ------------------------------------------------------------------------------
    if (this.boss > 0.01) this.genBoss(n, t0, chord, section);
  }

  genBoss(n, t0, chord, section) {
    const r = this.rng, m = this.meter, s16 = this.sec16, b = this.bossPlan, L = this.boss;
    for (const d of b.drums) {
      const pats = drumPatterns(d.kind, m.id); const strokes = parsePattern(pats[(n + (d.kind === 'tombak' ? 0 : 1)) % pats.length], m);
      const fill = (n % 2 === 1) ? addFill(r, strokes, m, 0.5 * this.energy + 0.25) : strokes;
      for (const s of fill) { const inst = d.kind === 'tombak' ? 'tombak' : 'davul'; const map = { D: 'dom', T: 'tek', t: 'pel', B: 'tom', X: 'timpani' };
        this.push({ t: t0 + s.pos * s16 + (s.pos ? r.gauss() * 0.003 : 0), inst, bus: 'boss', boss: true, hz: 0, dur: 0.3, vel: ({ D: 1, T: 0.8, t: 0.45, B: 0.8, X: 1 })[s.sym] * d.level * L, opts: { stroke: map[s.sym] } }); }
    }
    // pulsing bass in eighths (sixteentths in the last bar of a 4-bar group)
    const per = (n % 4 === 3) ? 1 : 2;
    for (let u = 0; u < m.units; u += per) { const deg = (u % 8 === 6 ? chord[2] || chord[0] : chord[0]); this.push({ t: t0 + u * s16, inst: 'bass', bus: 'boss', boss: true, hz: this.hz(deg, 0.25), dur: per * s16 * 0.8, vel: b.bass * L * ((u % m.beats[0]) === 0 ? 1 : 0.65) }); }
    if (n % 4 === 0) this.push({ t: t0, inst: 'braam', bus: 'boss', boss: true, hz: this.hz(chord[0], 0.25), dur: this.barDur * 0.8, vel: b.braam * L, opts: { big: true } });
    if (m.units >= 12 && n % 2 === 1) { const st = m.beats[1] ?? m.beats[0]; for (const d of [chord[2] || chord[0], chord[3] || chord[0]]) this.push({ t: t0 + st * s16, inst: 'horn', bus: 'boss', boss: true, hz: this.hz(d, 0.5), dur: 2 * s16 * 1.5, vel: b.horn * L * 0.8, opts: { stab: true } }); }
    if (n % 2 === 0) this.push({ t: t0, inst: 'davul', bus: 'boss', boss: true, hz: 0, dur: 0.3, vel: b.timpani * L, opts: { stroke: 'timpani' } });
    if (section === 2 && n % 2 === 0 && r.chance(0.5)) this.push({ t: t0 + r.int(1, 3) * s16, inst: 'santur', bus: 'boss', boss: true, hz: this.hz(chord[0] + 14), dur: 2 * s16, vel: 0.5 * L });
  }
}
