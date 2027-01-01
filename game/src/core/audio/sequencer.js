// Sequencer: the generative brain of one music layer. It walks a musical clock bar by bar and emits timed events
// ({ t, inst, bus, hz, dur, vel, opts }) for the engine to play with its instruments. Pure: no Web Audio, so it is
// unit-tested in node. A layer owns its meter, tempo, maqam and mood plan; the engine owns the sound.
// 2.3: a section roadmap (textures A / A′ / B / C / D) replaces the fixed 4-section cycle so the texture never
// repeats on an obvious period; the ride is lighter (softer percussion, longer rests, hoof canter); the boss part
// takes its colour from BOSS_MOODS and escalates with bossPhase; TensionLayer is the encounter ramp.
import { Melody } from './phrase.js';
import { findMeter, beatStarts, parsePattern, drumPatterns, addFill, arpFigures, secPer16 } from './rhythm.js';
import { degHz, degCents } from './maqam.js';
import { bossPlan, TENSION } from './suites.js';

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
export function sectionOf(bar) { return Math.floor(bar / SECTION_LEN) % 4; } // legacy cycle index (0..3)

// ---- textures: how the parts are balanced per section type (multipliers on the plan levels)
//   A  full ensemble · A′ lead an octave up, lighter accompaniment · B the lead rests two bars while the
//   accompaniment answers, then a sparse melody · C break: no drums, solo over the pad · D interlude: the lead rests
//   four bars (harp / celesta / santur over the hoof canter), then answers sparsely
export const TEXTURE = {
  A: { lead: 1, silentBars: 0, sparse: 0, oct: 0, accomp: 1.0, pad: 1.0, drums: 1, celesta: 1.0, harp: 1.0, brass: 1.0 },
  A2: { lead: 1, silentBars: 0, sparse: 0, oct: 1, accomp: 0.7, pad: 1.0, drums: 1, celesta: 1.0, harp: 1.0, brass: 1.0 },
  B: { lead: 1, silentBars: 2, sparse: 0, oct: 0, accomp: 1.3, pad: 1.1, drums: 1, celesta: 0.5, harp: 1.0, brass: 0.5 },
  C: { lead: 1, silentBars: 0, sparse: 1, oct: 0, accomp: 0.5, pad: 1.2, drums: 0, celesta: 1.5, harp: 1.5, brass: 0 },
  D: { lead: 1, silentBars: 3, sparse: 1, oct: 0, accomp: 1.1, pad: 1.2, drums: 0, hoofOnly: 1, celesta: 1.2, harp: 1.8, brass: 0 },
};
export const REST_TYPES = ['C', 'D'];

/** Section roadmap: 8-bar sections drawn without a fixed cycle. Starts full; a rest (C or D) comes at the latest
 *  every third section; after a rest the ensemble returns. `solo` (codex): solo over the pad or with light accompaniment. */
export class Roadmap {
  constructor(rng, opts = {}) { this.rng = rng; this.seq = ['A']; this.solo = !!opts.solo; this.full = 0; this.noOct = !!opts.noOct; this.lastRest = 'D'; }
  type(k) { while (this.seq.length <= k) this.seq.push(this.draw()); return this.seq[k]; }
  draw() {
    const r = this.rng, last = this.seq[this.seq.length - 1];
    if (this.solo) return r.chance(0.5) ? 'C' : 'A';
    const full = () => { const x = r(); const ty = x < 0.45 ? 'A' : x < 0.75 ? 'A2' : 'B'; return ty === 'A2' && this.noOct ? 'A' : ty; }; // A′ needs register room
    if (REST_TYPES.includes(last)) return full(); // after a rest the ensemble returns
    this.full++;
    if (this.full >= 3 || r.chance(0.12 + 0.2 * this.full)) { this.full = 0; this.lastRest = this.lastRest === 'C' ? 'D' : 'C'; return this.lastRest; } // rests alternate (break → interlude → break): a true drum break is never far
    return full();
  }
}

export class MusicLayer {
  /** @param plan zonePlan() · suite makeSuite() · rng seeded stream · opts { t0, bassOct, humanise } */
  constructor(plan, suite, rng, opts = {}) {
    this.plan = plan; this.suite = suite; this.rng = rng;
    this.maqam = suite.maqam; this.root = suite.root * (plan.register || 1);
    this.meter = findMeter(plan.meter); this.bpm = plan.bpm; this.nextBpm = plan.bpm;
    this.t0 = opts.t0 ?? 0; this.bar = 0; this.barStart = this.t0;
    this.boss = 0; this.bossPlan = bossPlan(suite, opts.bossKind); this.bossPhase = 0;
    this.pending = []; this.events = 0; this.log = []; this.maxLog = 20000;
    this.barGen = false;
    this.roadmap = new Roadmap(rng.fork('roadmap'), { solo: plan.solo, noOct: (plan.register || 1) >= 2 });
    this.sectionLen = plan.bpm <= 70 ? 4 : SECTION_LEN; // slow khans (bar > 3 s): four-bar sections keep the form moving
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
  /** boss colour (BOSS_KINDS id) — takes effect for the bars generated from now on */
  setBossKind(kind) { this.bossPlan = bossPlan(this.suite, kind); }
  /** 0..1 escalation of the boss part (density, fills, timpani weight) */
  setBossPhase(p) { this.bossPhase = clamp01(p); }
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
    // insert sorted by time
    let i = this.pending.length;
    while (i > 0 && this.pending[i - 1].t > ev.t) i--;
    this.pending.splice(i, 0, ev);
  }

  genBar() {
    const n = this.bar, t0 = this.barStart, m = this.meter, s16 = this.sec16, p = this.plan, r = this.rng;
    const type = this.roadmap.type(Math.floor(n / this.sectionLen)), T = TEXTURE[type], barIn = n % this.sectionLen;
    const lastBar = barIn === this.sectionLen - 1;
    const bass = p.bassLoop[n % p.bassLoop.length];
    const chord = p.chord.map((c) => bass + c);
    const ride = 1 - 0.35 * this.boss; // while a trial runs, the ride layer steps back behind the boss part
    // 1) melody ---------------------------------------------------------------------------------------------
    const leadSilent = barIn < Math.round(T.silentBars * this.sectionLen / SECTION_LEN);
    const notes = leadSilent ? [] : this.melody.bar(m, s16, { sparse: !!T.sparse, octaveUp: !!T.oct });
    const jit = 0.012 * this.humanise;
    for (const nt of notes) {
      const hz = this.hz(nt.deg);
      const onBeat = nt.u % m.beats[0] === 0;
      const ev = { t: t0 + nt.u * s16 + (onBeat ? 0 : r.gauss() * jit), inst: p.lead, bus: 'lead', hz, dur: nt.d * s16 * 0.94, vel: nt.vel * (T.sparse ? 0.92 : 1), opts: { orn: nt.orn || '' } };
      if (nt.orn === 'trillS' || nt.orn === 'mordent' || nt.orn === 'tahrir') ev.opts.altHz = this.hz(nt.deg + (nt.orn === 'mordent' ? -1 : 1));
      if (nt.orn === 'slide') ev.opts.fromHz = this.lastLead && this.lastLead.t > t0 - 4 * this.barDur ? this.lastLead.hz : this.hz(nt.deg - 1);
      this.push(ev);
      this.lastLead = { t: ev.t, hz: ev.hz };
    }
    // 2) accompaniment ----------------------------------------------------------------------------------------
    const accLevel = p.levels.accomp * T.accomp * ride;
    if (p.accompMode !== 'none' && accLevel > 0.01) {
      const starts = beatStarts(m), lens = m.beats;
      const density = Math.min(1, this.density * (type === 'D' ? 1.15 : 0.85));
      if (p.accompMode === 'arp') {
        for (let i = 0; i < starts.length; i++) {
          const figs = arpFigures(r, lens[i], density * 0.9 + 0.1);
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
        const per = 2; // eighths on the ride (sixteenths belong to the boss part)
        const fig = [chord[0], chord[2] || chord[0], chord[3] || chord[0], chord[2] || chord[0]];
        let k = 0;
        for (let u = 0; u < m.units; u += per) { if (r.chance(0.15)) continue; this.push({ t: t0 + u * s16, inst: 'santur', bus: 'accomp', hz: this.hz(fig[k % 4]), dur: per * s16 * 0.9, vel: accLevel * ((u % m.beats[0]) === 0 ? 0.75 : 0.5) }); k++; }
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
    const padLevel = p.levels.pad * T.pad * (p.solo && type !== 'C' ? 0.5 : 1) * ride;
    if (padLevel > 0.01 && n % 2 === 0) {
      const tones = padChord(this.maqam, bass);
      const choir = p.mood.pad === 'choir';
      const inst = choir ? 'choir' : 'strings';
      for (let i = 0; i < tones.length; i++) { const d = tones[i]; this.push({ t: t0, inst, bus: 'pad', hz: this.hz(d, 0.5), dur: 2 * this.barDur + 0.6, vel: padLevel * (i === 0 ? 1 : 0.7) * (0.9 + this.energy * 0.1), opts: { cutoff: (p.warm ? 1100 : 700) + this.energy * 900, vib: true } }); }
      if (choir && r.chance(0.5)) this.push({ t: t0, inst: 'strings', bus: 'pad', hz: this.hz(bass + 7, 0.5), dur: 2 * this.barDur + 0.6, vel: padLevel * 0.5, opts: { cutoff: 600, vib: true } });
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
    const brassLevel = p.levels.brass * T.brass * ride;
    if (brassLevel > 0.01) {
      if (n % 4 === 0) this.push({ t: t0, inst: 'braam', bus: 'brass', hz: this.hz(chord[0], 0.25), dur: this.barDur * 0.9, vel: brassLevel * 1.0 });
      if (m.units >= 12 && (n % 4 === 1 || n % 4 === 3)) { const st = m.beats[1] ?? m.beats[0]; for (const d of [chord[2] || chord[0], chord[3] || chord[0]]) this.push({ t: t0 + st * s16, inst: 'horn', bus: 'brass', hz: this.hz(d, 0.5), dur: 2 * s16 * 1.6, vel: brassLevel * 0.7, opts: { stab: true } }); }
    }
    if (p.levels.celesta > 0.01 && T.celesta > 0 && r.chance(0.4 * T.celesta)) {
      const k = r.int(0, 1); for (let i = 0; i <= k; i++) { const d = bass + 14 + r.int(0, 4); this.push({ t: t0 + r.int(Math.floor(m.units / 2), m.units - 1) * s16, inst: 'celesta', bus: 'celesta', hz: this.hz(d), dur: 1.2, vel: p.levels.celesta * T.celesta * r.range(0.6, 1) }); }
    }
    if (p.levels.harp > 0.01 && T.harp > 0 && (n % 4 === 2 || (type === 'D' && n % 2 === 1)) && r.chance(0.7)) {
      const up = r.chance(0.7), count = r.int(6, 9), step = 0.055; const base = bass + (up ? 7 : 14);
      for (let i = 0; i < count; i++) { const d = up ? base + i + Math.floor(i / 2) : base - i - Math.floor(i / 2); this.push({ t: t0 + (m.beats[0] + 1) * s16 + i * step, inst: 'harp', bus: 'harp', hz: this.hz(d), dur: 0.9, vel: p.levels.harp * T.harp * (0.5 + 0.4 * i / count) }); }
    }
    // 5) drums (the ride: soft; breaks: off; interludes: hoof only) -----------------------------------------
    for (let di = 0; di < p.drums.length; di++) {
      const d = p.drums[di]; const kind = d.kind;
      if (d.level <= 0.01) continue;
      if (T.drums === 0 && !(T.hoofOnly && kind === 'hoof')) continue;
      const pats = drumPatterns(kind, m.id); const pat = pats[this.drumVariant[di] % pats.length];
      let strokes = parsePattern(pat, m);
      const fillAmt = this.energy * (kind === 'big' || kind === 'hoof' ? 0 : 1) * (T.drums ? 1 : 0.3);
      if (n % 4 === 3 && fillAmt > 0) strokes = addFill(r, strokes, m, fillAmt);
      const toms = d.toms && n % 2 === 1;
      for (const s of strokes) {
        if (d.sparse && (s.sym === 't' || s.sym === 'T') && r.chance(0.5)) continue; // sparse kits keep the heavy strokes and some of the light ones
        let sym = s.sym;
        if (toms && (sym === 'T' || sym === 't')) sym = 'B';
        const map = kind === 'big' ? { X: 'timpani', B: 'tom', T: 'tek', D: 'dom', t: 'pel' } : { D: 'dom', T: 'tek', t: 'pel', B: 'tom', X: 'timpani' };
        const inst = kind === 'big' ? 'davul' : kind;
        const vel = ({ D: 0.95, T: 0.72, t: 0.42, B: 0.75, X: 1.0 })[s.sym] * d.level * (0.92 + r.gauss() * 0.06) * (kind === 'big' ? 1.15 : 1);
        this.push({ t: t0 + s.pos * s16 + (s.pos ? r.gauss() * 0.004 : 0), inst, bus: 'drums', hz: 0, dur: 0.3, vel, opts: { stroke: map[sym] } }); // downbeats exact
      }
    }
    // 6) boss part (same clock, its own colour) --------------------------------------------------------------
    if (this.boss > 0.01) this.genBoss(n, t0, chord);
  }

  /** the boss part: drums, bass ostinato, low strings, brass, timpani, choir, celesta, harp, wind, ney — chosen by
   *  the boss colour (BOSS_MOODS) and escalated by bossPhase (0 → 1). */
  genBoss(n, t0, chord) {
    const r = this.rng, m = this.meter, s16 = this.sec16, b = this.bossPlan, L = this.boss, ph = this.bossPhase;
    const mk = (t, inst, hz, dur, vel, opts) => this.push({ t, inst, bus: 'boss', boss: true, hz, dur, vel, opts });
    for (const d of b.drums) {
      if (d.level <= 0.01) continue;
      const pats = drumPatterns(d.kind, m.id); const strokes = parsePattern(pats[(n + (d.kind === 'tombak' ? 0 : 1)) % pats.length], m);
      let list = d.sparse ? strokes.filter((s) => s.pos === 0 || s.pos === m.units / 2 || s.sym === 'X') : strokes;
      const fillAmt = (0.25 + 0.55 * ph) * (n % 2 === 1 ? 1 : 0.35);
      if (fillAmt > 0 && d.kind !== 'hoof') list = addFill(r, list, m, fillAmt * this.energy);
      const inst = d.kind === 'big' ? 'davul' : d.kind;
      for (const s of list) { const map = { D: 'dom', T: 'tek', t: 'pel', B: 'tom', X: 'timpani' };
        mk(t0 + s.pos * s16 + (s.pos ? r.gauss() * 0.003 : 0), inst, 0, 0.3, ({ D: 1, T: 0.8, t: 0.45, B: 0.8, X: 1 })[s.sym] * d.level * L * (1 + 0.2 * ph), { stroke: map[s.sym] }); }
    }
    // pulsing bass in eighths; sixteenths in the last bar of a 4-bar group once the second phase is reached
    if (b.bass > 0.01) {
      if (b.bassMode === 'pulse') {
        const six = ph >= 0.5 && (n % 4 === 3 || (ph >= 0.99 && n % 2 === 1));
        const per = six ? 1 : 2;
        for (let u = 0; u < m.units; u += per) { const deg = (u % 8 === 6 ? chord[2] || chord[0] : chord[0]); mk(t0 + u * s16, 'bass', this.hz(deg, 0.25), per * s16 * 0.8, b.bass * L * ((u % m.beats[0]) === 0 ? 1 : 0.65)); }
      } else mk(t0, 'bass', this.hz(chord[0], 0.25), this.barDur * 0.9, b.bass * L * 0.9);
    }
    if (b.strings > 0.01 && n % 2 === 0) mk(t0, 'strings', this.hz(chord[0], 0.5), 2 * this.barDur, b.strings * L * 0.9, { lead: true, cutoff: 900 + 600 * this.energy });
    if (b.braam > 0.01 && n % b.braamFreq === 0) mk(t0, 'braam', this.hz(chord[0], 0.25), this.barDur * 0.8, b.braam * L, { big: true });
    if (b.horn > 0.01 && m.units >= 12 && n % 2 === 1) { // calls on the second beat; a three-note fanfare every fourth bar
      const st = m.beats[1] ?? m.beats[0]; const fig = n % 4 === 3 ? [chord[2] || chord[0], chord[3] || chord[0], chord[0] + 7] : [chord[2] || chord[0], chord[3] || chord[0]];
      fig.forEach((d, i) => mk(t0 + st * s16 + i * 2 * s16, 'horn', this.hz(d, 0.5), 2 * s16 * 1.5, b.horn * L * 0.8, { stab: true }));
    }
    if (b.timpani > 0.01 && (b.timpani >= 0.45 || ph >= 0.5 || n % 2 === 0)) mk(t0, 'davul', 0, 0.3, b.timpani * L * (1 + 0.25 * ph), { stroke: 'timpani' });
    if (b.choir > 0.01 && n % 2 === 0) for (const d of padChord(this.maqam, chord[0])) mk(t0, 'choir', this.hz(d, 0.5), 2 * this.barDur + 0.6, b.choir * L * 0.9, { cutoff: 700, vib: true });
    if (b.celesta > 0.01) { const k = 1 + (r.chance(0.5 * L) ? 1 : 0); for (let i = 0; i < k; i++) mk(t0 + r.int(0, m.units - 1) * s16, 'celesta', this.hz(chord[0] + 14 + r.int(0, 4)), 1.2, b.celesta * L * r.range(0.5, 0.9)); }
    if (b.harp > 0.01 && n % 2 === 1 && r.chance(0.7)) { const base = chord[0] + 7, count = r.int(5, 8); for (let i = 0; i < count; i++) mk(t0 + m.beats[0] * s16 + i * 0.055, 'harp', this.hz(base + i), 0.9, b.harp * L * (0.45 + 0.4 * i / count)); }
    if (b.wind > 0.01 && n % 2 === 0) mk(t0, 'wind', 0, 2 * this.barDur, b.wind * L);
    if (b.ney > 0.01 && n % 4 === 1) mk(t0, 'ney', this.hz(chord[0] + 7), Math.min(2.4, this.barDur * 0.9), b.ney * L, { orn: 'tahrir', altHz: this.hz(chord[0] + 8) });
    if (n % 2 === 0 && r.chance(0.5 * L)) mk(t0 + r.int(1, 3) * s16, 'santur', this.hz(chord[0] + 14), 2 * s16, 0.5 * L);
  }
}

/** Encounter ramp: the tension layer over the ride for the seconds before a trial — a low strings swell, a
 *  heartbeat timpani and a noise riser, rising over `TENSION.bars` bars and then holding. Same event format. */
export class TensionLayer {
  constructor(plan, suite, rng, opts = {}) {
    this.plan = plan; this.suite = suite; this.rng = rng; this.maqam = suite.maqam; this.root = suite.root;
    this.barDur = opts.barDur ?? 2; this.meter = findMeter(plan.meter);
    this.t0 = opts.t0 ?? 0; this.barStart = this.t0; this.bar = 0; this.pending = []; this.barGen = false;
  }
  rebase(t) { this.barStart = t; this.barGen = false; this.pending = []; }
  hz(deg, oct = 1) { return degHz(this.maqam, this.root, deg) * oct; }
  advance(until) {
    const out = [];
    for (;;) {
      if (!this.barGen) { this.genBar(); this.barGen = true; }
      while (this.pending.length && this.pending[0].t <= until) out.push(this.pending.shift());
      if (this.barStart + this.barDur > until + 1e-9) break;
      this.bar++; this.barStart += this.barDur;
      this.barGen = false;
    }
    return out;
  }
  genBar() {
    const n = this.bar, t0 = this.barStart, k = Math.min(1, n / (TENSION.bars - 1)), T = TENSION, beat = this.barDur / this.meter.beats.length;
    const mk = (t, inst, hz, dur, vel, opts) => this.pending.push({ t, inst, bus: 'tension', hz, dur, vel, opts });
    for (const d of padChord(this.maqam, 0)) mk(t0, 'strings', this.hz(d, 0.25), this.barDur + 0.4, T.strings * (0.55 + 0.45 * k), { cutoff: 450 + 650 * k, vib: true });
    mk(t0, 'davul', 0, 0.3, T.heartbeat * (0.5 + 0.5 * k), { stroke: 'timpani' }); // heartbeat: strong-weak
    mk(t0 + beat, 'davul', 0, 0.3, T.heartbeat * (0.3 + 0.3 * k), { stroke: 'timpani' });
    if (n % 8 === 0) mk(t0, 'wind', 0, T.bars * this.barDur * 0.9, T.riser, { riser: true });
    this.pending.sort((a, b) => a.t - b.t);
  }
}
