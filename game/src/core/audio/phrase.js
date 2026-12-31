// Melodic phrase grammar («گوشه» style): motif → development → contrast → cadence, over a maqam's degrees.
// Cells: stepwise lines, neighbour figures, trills/«کرشمه», leaps with a turn, runs («تیز»), holds with «تحریر»,
// portamento slides, modal cadences. Pure: no Web Audio; degrees are scale indices (maqam.js maps them to cents).
import { figuresFor } from './rhythm.js';

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

export class Melody {
  /**
   * @param rng seeded stream
   * @param maqam entry of MAQAMS
   * @param mood { ist, rangeLow, rangeHigh, density, energy, lilt, orn: { trill, tahrir, slide, run, leap, hold }, rest }
   */
  constructor(rng, maqam, mood) {
    this.rng = rng; this.maqam = maqam; this.mood = mood;
    this.ist = maqam.ist + (mood.ist || 0);
    this.lo = this.ist - (mood.rangeLow ?? 3);
    this.hi = this.ist + (mood.rangeHigh ?? 8);
    this.cur = this.ist;
    this.plan = []; this.cellIdx = 0; this.phrase = 0;
    this.lastA = null; this.log = []; // every note emitted (tests / QA)
    this.newPhrase();
  }

  newPhrase() {
    const r = this.rng, o = this.mood.orn;
    // cell kinds with mood weights
    const head = ['step', 'neighbour', 'leap', 'hold'];
    const headW = [1.2, 0.9, o.leap, o.hold];
    const A = () => ({ type: head[r.weighted(headW)], dir: r.sign(), size: r.int(2, 4), dyn: r.range(0.62, 0.74) });
    const plan = [];
    const short = r.chance(0.18); // a two-cell "call" (motif + cadence)
    plan.push(A());
    if (short) { plan.push({ type: 'cadence', dyn: 0.9 }); return this.endPlan(plan); }
    const dev = r();
    const a = plan[0];
    if (dev < 0.42) plan.push({ type: 'repeat', src: 0, dyn: a.dyn - 0.12 });
    else if (dev < 0.62) plan.push({ type: 'sequence', src: 0, dir: r.sign(), dyn: a.dyn + 0.04 });
    else if (dev < 0.78) plan.push({ type: 'vary', src: 0, dyn: a.dyn + 0.06 });
    else plan.push(A());
    // contrast: leaps, runs, or a long question ending high («سؤال»)
    const q = r(), q2 = o.run * 0.9 + o.leap * 0.8, q3 = q2 + o.trill * 0.6;
    if (q < o.run * 0.9) plan.push({ type: 'run', dir: r.sign(), dyn: r.range(0.8, 0.98) });
    else if (q < q2) plan.push({ type: 'leap', dir: r.sign(), size: r.int(3, 5), dyn: r.range(0.8, 1.0) });
    else if (q < q3) plan.push({ type: 'trill', dir: r.sign(), dyn: r.range(0.78, 0.95) });
    else plan.push({ type: 'hold', soal: r.chance(0.6), dir: r.sign(), dyn: r.range(0.78, 0.95) });
    if (r.chance(0.2) && !short) plan.push({ type: 'rest', dyn: 0.7 }); // a breath before the cadence
    plan.push({ type: 'cadence', dyn: 0.92 });
    this.endPlan(plan);
  }

  endPlan(plan) {
    this.plan = plan; this.cellIdx = 0; this.phrase++;
    // start of a phrase: a rest pulse with probability mood.rest, then from near the centre
    this.leadRest = this.rng.chance(this.mood.rest ?? 0.25);
    return plan;
  }

  /** one bar of melody. `ctx`: { sparse, octaveUp, silent } — form sections decided by the layer. */
  bar(meter, sec16, ctx = {}) {
    const notes = [], r = this.rng;
    const cpb = meter.units >= 16 ? 2 : 1, span = meter.units / cpb;
    this.phraseStart = this.cellIdx === 0;
    for (let c = 0; c < cpb; c++) {
      let spec = this.plan[this.cellIdx];
      if (!spec) { this.newPhrase(); spec = this.plan[0]; this.phraseStart = true; }
      this.cellIdx++;
      if (ctx.silent) { continue; }
      if (ctx.sparse && !['hold', 'rest', 'cadence'].includes(spec.type)) { if (r.chance(0.7)) spec = { type: r.chance(0.5) ? 'hold' : 'rest', dyn: spec.dyn }; }
      const out = this.playCell(spec, meter, c * span, span, sec16, ctx, this.leadRest && this.phraseStart && c === 0);
      notes.push(...out);
      if (spec.type !== 'rest' && spec.type !== 'repeat' && spec.type !== 'sequence' && spec.type !== 'vary' && this.phraseStart && c === 0 && this.cellIdx === 1) this.lastA = out;
      this.leadRest = false;
    }
    for (const n of notes) this.log.push(n);
    return notes;
  }

  step(dir) {
    let d = this.cur + dir;
    if (d > this.hi) d = this.hi - 1; else if (d < this.lo) d = this.lo + 1;
    this.cur = d; return d;
  }
  jump(dir, size) {
    let d = this.cur + dir * size;
    if (d > this.hi) d = this.hi - (dir > 0 ? (size === 2 ? 1 : 2) : 0);
    if (d < this.lo) d = this.lo + (dir < 0 ? (size === 2 ? 1 : 2) : 0);
    this.cur = d; return d;
  }

  /** place `degs` on the figure grid of the span, starting at `off` */
  place(notes, meter, off, len, degs, opts) {
    const durs = figuresFor(this.rng, meter, off, len, this.mood.energy, this.mood.lilt);
    const n = Math.min(durs.length, degs.length);
    let u = off;
    for (let i = 0; i < durs.length; i++) {
      if (i < n) notes.push({ u, d: durs[i], deg: degs[i], vel: opts.dyn + (i === 0 ? 0.08 : -0.03 * (i % 2)), orn: i === n - 1 && opts.endOrn ? opts.endOrn : '', ...opts.extra });
      u += durs[i];
    }
    return u - off;
  }

  playCell(spec, meter, off, len, sec16, ctx, leadRest) {
    const r = this.rng, o = this.mood.orn, notes = [];
    const beat = meter.beats[0];
    let start = off, span = len;
    if (leadRest) { start += beat; span -= beat; } // a breath before the phrase
    if (span < 2) return notes;
    const dyn = spec.dyn;
    const oct = ctx.octaveUp ? 7 : 0; // one octave of the mode up
    const P = (degs, extra, endOrn) => { this.place(notes, meter, start, span, degs.map((d) => d + oct), { dyn, endOrn, extra }); };
    switch (spec.type) {
      case 'step': {
        const dir = spec.dir, n = r.int(3, 5), degs = [this.cur];
        for (let i = 1; i < n; i++) degs.push(this.step(dir));
        if (r.chance(0.35)) degs.push(this.step(-dir)); // turn back on the last note
        P(degs, {}, r.chance(o.slide) ? 'slide' : '');
        break;
      }
      case 'neighbour': {
        const pivot = this.cur, dir = spec.dir;
        P([pivot, pivot + dir, pivot], {}, r.chance(o.trill * 0.5) ? 'mordent' : 'vib');
        this.cur = pivot;
        break;
      }
      case 'trill': {
        const pivot = this.cur, dir = spec.dir;
        const per16 = Math.max(1, Math.round(0.13 / sec16));
        const nAlt = Math.max(2, Math.min(6, Math.floor((span - 3) / per16)));
        let u = start;
        for (let i = 0; i < nAlt; i++) { notes.push({ u, d: per16, deg: pivot + oct + (i % 2 ? dir : 0), vel: dyn + (i === 0 ? 0.1 : 0), orn: 'trill' }); u += per16; }
        notes.push({ u, d: start + span - u, deg: pivot + oct, vel: dyn + 0.1, orn: 'vib' });
        break;
      }
      case 'leap': {
        const dir = spec.dir, size = spec.size || r.int(2, 5);
        const top = this.jump(dir, size);
        const degs = [top, this.step(-dir), this.step(-dir)];
        if (r.chance(0.4)) degs.push(this.step(-dir));
        P(degs, {}, r.chance(o.slide) ? 'slide' : '');
        break;
      }
      case 'run': {
        const dir = spec.dir;
        const per16 = Math.max(1, Math.round(0.085 / sec16));
        const n = Math.max(3, Math.min(8, Math.floor((span - 2) / per16)));
        let u = start; const degs = [];
        for (let i = 0; i < n; i++) { degs.push(this.step(dir)); u += per16; }
        notes.push(...degs.map((deg, i) => ({ u: start + i * per16, d: per16, deg: deg + oct, vel: dyn * (0.82 + 0.12 * i / n), orn: '' })));
        notes.push({ u, d: start + span - u, deg: this.cur + oct, vel: dyn + 0.08, orn: r.chance(o.slide) ? 'slide' : 'vib' });
        break;
      }
      case 'hold': {
        let deg = this.cur;
        if (spec.soal) deg = this.jump(spec.dir, r.int(2, 4)); // rise and ask
        const orn = spec.soal ? 'vib' : (r.chance(o.tahrir) ? 'tahrir' : r.chance(o.trill) ? 'trillS' : 'vib');
        notes.push({ u: start, d: span, deg: deg + oct, vel: dyn + 0.06, orn });
        this.cur = deg;
        break;
      }
      case 'rest': break;
      case 'repeat': case 'sequence': case 'vary': {
        const src = this.lastA;
        if (!src || !src.length) { return this.playCell({ type: 'step', dir: spec.dir || r.sign(), dyn }, meter, off, len, sec16, ctx, false); }
        const shift = spec.type === 'sequence' ? spec.dir : 0;
        const vary = spec.type === 'vary' ? r.int(0, src.length - 1) : -1;
        for (let i = 0; i < src.length; i++) {
          const s = src[i];
          let deg = s.deg + shift + (i === vary ? r.sign() : 0) + oct;
          deg = clamp(deg, this.lo + oct, this.hi + oct);
          notes.push({ u: s.u, d: s.d, deg, vel: s.vel - (spec.type === 'repeat' ? 0.1 : 0.02), orn: i === src.length - 1 ? (s.orn || 'vib') : '' });
        }
        this.cur = notes[notes.length - 1].deg - oct;
        break;
      }
      case 'cadence': {
        const ist = this.ist + oct, c = this.cur + oct;
        const f = this.maqam.cadence, base = f[f.length - 1];
        const formula = f.map((d) => ist + d - base); // the maqam's landing figure, relative to the zone's centre
        let degs;
        if (c > ist + 1) {
          if (c >= formula[0] && formula.length > 1 && r.chance(0.7)) degs = formula.slice();
          else { // stepwise descent from where we are (thirds when the leap down is wide)
            degs = []; for (let d = c; d >= ist; d--) degs.push(d);
            if (degs.length > 5) degs = degs.filter((d, i) => i % 2 === 0 || d === ist);
          }
        } else if (c < ist) { degs = [ist - 1, ist]; }
        else { degs = r.chance(0.5) ? [ist + 1, ist] : [ist, ist - 1, ist]; } // upper appoggiatura or lower-neighbour close
        const per = degs.length >= 5 ? 1 : (r.chance(0.6) ? 2 : 1); // eighths or sixteenths for the approach
        let u = start + (span - degs.length * per - Math.max(2, beat)); // the close starts late: long final
        u = Math.max(start, Math.min(u, start + span - 3));
        notes.push(...degs.map((deg, i) => ({ u: u + i * per, d: per, deg, vel: dyn + (i === degs.length - 1 ? 0.1 : 0), orn: '' })));
        const last = degs[degs.length - 1];
        notes.push({ u: u + degs.length * per, d: start + span - (u + degs.length * per), deg: last, vel: dyn + 0.12, orn: r.chance(o.slide) ? 'slide' : r.chance(0.3) ? 'mordent' : 'vib' });
        this.cur = last - oct;
        break;
      }
      default: break;
    }
    // occasional «کرشمه»: a quick trill cell replaces the figure when the mood wants it
    if (spec.type !== 'trill' && notes.length >= 2 && r.chance(o.trill * 0.35)) {
      const i = r.int(0, notes.length - 1); notes[i].orn = 'trillS';
    }
    for (const n of notes) n.vel = clamp(n.vel + r.gauss() * 0.05, 0.25, 1);
    return notes;
  }
}
