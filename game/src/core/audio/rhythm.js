// Rhythm cycles («رنگ») of Persian music: meters, beat figures, drum patterns and arpeggio figures.
// All durations are in sixteenth-note units of the current tempo. Pure: no Web Audio.

// beats: lengths (in sixteenths) of the pulses of one bar; unit: the note value the BPM count refers to
// (6 = dotted quarter for 6/8 and 10/8, 4 = quarter for the simple meters).
export const METERS = {
  '6/8': { id: '6/8', units: 12, beats: [6, 6], unit: 6, compound: true, label: 'شش‌وهشت' },
  '2/4': { id: '2/4', units: 8, beats: [4, 4], unit: 4, compound: false, label: 'دو‌چهارم' },
  '3/4': { id: '3/4', units: 12, beats: [4, 4, 4], unit: 4, compound: false, label: 'سه‌چهارم' },
  '7/8': { id: '7/8', units: 14, beats: [4, 4, 6], unit: 4, compound: true, label: 'هفت‌هشتم' },
  '4/4': { id: '4/4', units: 16, beats: [4, 4, 4, 4], unit: 4, compound: false, label: 'چهارچهارم' },
  '10/8': { id: '10/8', units: 20, beats: [6, 6, 4, 4], unit: 4, compound: true, label: 'ده‌هشتم' },
  '5/8': { id: '5/8', units: 10, beats: [4, 6], unit: 4, compound: true, label: 'پنج‌هشتم' },
};
export const METER_IDS = Object.keys(METERS);
export const findMeter = (id) => METERS[id] || METERS['6/8'];

/** Seconds per sixteenth at `bpm` counted in the meter's unit. */
export const secPer16 = (meter, bpm) => 60 / bpm / meter.unit;
/** Seconds per bar. */
export const barDur = (meter, bpm) => meter.units * secPer16(meter, bpm);

export function beatStarts(meter) { const s = []; let p = 0; for (const b of meter.beats) { s.push(p); p += b; } return s; }
export const beatLengths = (meter) => meter.beats;

// ---- melodic figures: how one pulse is divided (sums to the pulse length)
const FIG4 = [[4], [2, 2], [1, 1, 2], [2, 1, 1], [1, 2, 1], [3, 1], [1, 3], [1, 1, 1, 1]];
const FIG6 = [[6], [3, 3], [2, 2, 2], [4, 2], [2, 4], [3, 2, 1], [1, 2, 3], [2, 3, 1], [1, 3, 2], [4, 1, 1], [1, 1, 4], [2, 2, 1, 1], [1, 1, 2, 2], [1, 1, 1, 1, 1, 1], [3, 1, 1, 1], [1, 1, 1, 3], [2, 1, 1, 2]];
export const FIGURES = { 4: FIG4, 6: FIG6 };

/** weight of a figure for a mood: energy (0 calm → 1 driving) and lilt (compound-meter dotted feel 0..1) */
export function figureWeight(fig, compound, energy, lilt) {
  const n = fig.length, last = fig[n - 1], first = fig[0];
  const dotted = compound && (first === 4 || last === 4 || (first === 3 && n === 3 && fig[1] === 2) || (last === 3 && n === 3 && fig[1] === 2));
  const even2 = n === 2 && fig[0] === fig[1];
  let w = 1;
  if (n === 1) w = 1.1 - 0.7 * energy; // held pulse
  else if (even2) w = 1.3;
  else if (dotted) w = 0.6 + 0.9 * lilt;
  else if (n >= 3 && fig.every((x) => x === 1)) w = 0.15 + 1.3 * energy; // running sixteenths
  else if (n >= 3) w = 0.45 + 0.6 * energy; // syncopated / mixed
  return Math.max(0.05, w);
}

/** Choose figures for a span (a whole bar or a half bar) respecting the pulse grid inside it. */
export function figuresFor(rng, meter, spanStart, spanLen, energy, lilt) {
  const starts = beatStarts(meter), figs = [];
  let pos = spanStart; const end = spanStart + spanLen;
  while (pos < end) {
    // length up to the next pulse boundary or the span end
    let len = end - pos;
    for (const s of starts) if (s > pos) { len = Math.min(len, s - pos); break; }
    if (len >= 6) len = 6; else if (len >= 4) len = 4; else if (len >= 3) len = 3; else if (len >= 2) len = 2; else len = 1;
    const pool = FIGURES[len] || [[len]];
    const w = pool.map((f) => figureWeight(f, meter.compound, energy, lilt));
    figs.push(...pool[rng.weighted(w)]);
    pos += len;
  }
  return figs;
}

// ---- arpeggio figures (how an accompaniment instrument divides a pulse): same grid, denser pools
export function arpFigures(rng, pulseLen, density) {
  const pools = { 6: [[6], [3, 3], [2, 2, 2], [1, 1, 1, 1, 1, 1]], 4: [[4], [2, 2], [1, 1, 1, 1]], 3: [[3], [1, 1, 1]], 2: [[2], [1, 1]], 1: [[1]] };
  const weights = { 6: [(1 - density) * 1.2, 1.2 - 0.5 * density, 0.4 + 0.9 * density, 0.05 + 1.4 * density], 4: [(1 - density) * 1.2, 1.2 - 0.4 * density, 0.05 + 1.5 * density], 3: [1 - density, 0.2 + density], 2: [1 - density * 0.6, density], 1: [1] };
  return pools[pulseLen][rng.weighted(weights[pulseLen])];
}

// ---- drum patterns over one bar (sixteenth grid). D = heavy stroke (dom / bass), T = bright stroke (tek / beater),
//      t = soft bright, B = mid (tom), X = big (timpani), '.' = rest.
//      Written as "symbol+position" tokens so a pattern's length is guaranteed by construction.
const mk = (units, spec) => { const g = new Array(units).fill('.'); for (const tok of spec.split(' ')) g[+tok.slice(1)] = tok[0]; return g.join(''); };
export const DRUM_PATTERNS = {
  tombak: {
    '6/8': [mk(12, 'D0 T3 D6 T8 T10'), mk(12, 'D0 T2 T5 D6 T8 T10'), mk(12, 'D0 T3 T5 D6 T8 T10'), mk(12, 'D0 T2 T3 D6 T8 T10 T11')],
    '2/4': [mk(8, 'D0 T2 D4 T6'), mk(8, 'D0 T2 T3 D4 T5 T7'), mk(8, 'D0 T2 D4 T6 T7'), mk(8, 'D0 T2 T3 D4 T5 T6 T7'), mk(8, 'D0 T1 T3 D4 T6')],
    '3/4': [mk(12, 'D0 T4 T8 T10'), mk(12, 'D0 T2 T3 T8 T10 T11'), mk(12, 'D0 T4 T6 D8 T10'), mk(12, 'D0 T2 T3 T8 T10')],
    '7/8': [mk(14, 'D0 T4 D10 T12'), mk(14, 'D0 T2 T3 D10 T12'), mk(14, 'D0 T4 D7 T10 T12 T13')],
    '4/4': [mk(16, 'D0 T4 D8 T12'), mk(16, 'D0 T2 T5 D8 T10 T11 T14'), mk(16, 'D0 T4 T6 D8 T12 T14'), mk(16, 'D0 T2 T5 D8 D11 T14')],
    '10/8': [mk(20, 'D0 D6 T12 T14 T16 T18'), mk(20, 'D0 D6 T9 T12 T14 T16 T18'), mk(20, 'D0 D10 T14 T16 T18')],
    '5/8': [mk(10, 'D0 T4'), mk(10, 'D0 T4 T8'), mk(10, 'D0 T2 T6 T8')],
  },
  def: {
    '6/8': [mk(12, 'D0 t3 D6 t8 t10'), mk(12, 'D0 t4 D6 t10'), mk(12, 'D0 t2 t4 D6 t8 t10')],
    '2/4': [mk(8, 'D0 t4'), mk(8, 'D0 t2 t6'), mk(8, 'D0 t2 t4')],
    '3/4': [mk(12, 'D0 t3 D6 t9'), mk(12, 'D0 t4 t7 t10'), mk(12, 'D0 t2 D4 t8 t10')],
    '7/8': [mk(14, 'D0 t4 D10 t12'), mk(14, 'D0 t2 t5 t10 t12 t13'), mk(14, 'D0 t3 D6 t8 t11 t13')],
    '4/4': [mk(16, 'D0 t4 D8 t12'), mk(16, 'D0 t2 t5 D8 t10 t11 t14'), mk(16, 'D0 t6 D8 t14')],
    '10/8': [mk(20, 'D0 D6 t12 t14 t16'), mk(20, 'D0 t3 D6 t10 t14 t17')],
    '5/8': [mk(10, 'D0 t4'), mk(10, 'D0 t2 t6 t8')],
  },
  davul: {
    '6/8': [mk(12, 'D0 T3 D6 T8 T10'), mk(12, 'D0 T2 T4 D6 T8 T10'), mk(12, 'D0 T3 D6 T7 T8 T10 T11')],
    '2/4': [mk(8, 'D0 T2 D4 T6'), mk(8, 'D0 T2 D4 T6 T7'), mk(8, 'D0 T2 T3 D4 T5 T7'), mk(8, 'D0 T2 T3 D4 T5 T6 T7')],
    '3/4': [mk(12, 'D0 T4 T8 T10'), mk(12, 'D0 T4 T6 T8 T10 T11')],
    '7/8': [mk(14, 'D0 T4 D10 T12'), mk(14, 'D0 T2 T3 D10 T12'), mk(14, 'D0 T4 D7 T8 T10 T11 T13')],
    '4/4': [mk(16, 'D0 T4 D8 T12'), mk(16, 'D0 T2 T5 D8 T10 T11 T14 T15')],
    '10/8': [mk(20, 'D0 D6 T12 T14 T18'), mk(20, 'D0 D6 T9 T10 T12 T14 T16 T18')],
    '5/8': [mk(10, 'D0 T4'), mk(10, 'D0 T2 T6 T8')],
  },
  // big slow drums (timpani X, tom B) for the Div cave and boss layers
  big: {
    '4/4': [mk(16, 'X0 B8'), mk(16, 'X0 T4 X8'), mk(16, 'X0 B8 T12')],
    '6/8': [mk(12, 'X0 B6'), mk(12, 'X0 B3 X6'), mk(12, 'X0 B6 t8 t10')],
    '3/4': [mk(12, 'X0 B4 T8'), mk(12, 'X0 T8 T10')],
    '2/4': [mk(8, 'X0 T4'), mk(8, 'X0 X4 T6')],
    '7/8': [mk(14, 'X0 B7'), mk(14, 'X0 B5 T10 T12')],
    '10/8': [mk(20, 'X0 B10'), mk(20, 'X0 B8 T12 T14')],
    '5/8': [mk(10, 'X0 T4'), mk(10, 'X0 T6 T8')],
  },
  // hoof (2.3): Rakhsh's canter — weak-weak-STRONG per stride of four sixteenths (stride ≈ 1.8–2.6 Hz at the ride
  // tempos); two variants per metre so the bed breathes (the second drops a stride every other bar)
  hoof: {
    '6/8': [mk(12, 't0 t1 D3 t4 t5 D7 t8 t9 D11'), mk(12, 't0 t1 D3 t4 t5 D7')],
    '2/4': [mk(8, 't0 t1 D3 t4 t5 D7'), mk(8, 't0 t1 D3 t5 t6 D7')],
    '3/4': [mk(12, 't0 t1 D3 t4 t5 D7 t8 t9 D11'), mk(12, 't0 t1 D3 t4 t5 D7')],
    '7/8': [mk(14, 't0 t1 D3 t4 t5 D7 t9 t10 D12'), mk(14, 't0 t1 D3 t4 t5 D7')],
    '4/4': [mk(16, 't0 t1 D3 t4 t5 D7 t8 t9 D11 t12 t13 D15'), mk(16, 't0 t1 D3 t4 t5 D7 t8 t9 D11')],
    '10/8': [mk(20, 't0 t1 D3 t4 t5 D7 t8 t9 D11 t12 t13 D15 t16 t17 D19'), mk(20, 't0 t1 D3 t4 t5 D7 t10 t11 D13 t16 t17 D19')],
    '5/8': [mk(10, 't0 t1 D3 t4 t5 D7'), mk(10, 't0 t1 D3 t6 t7 D9')],
  },
};

/** Parse a grid string into stroke events (validating the length against the meter). */
export function parsePattern(str, meter) {
  if (meter && str.length !== meter.units) throw new Error(`drum pattern length ${str.length} != meter ${meter.id} (${meter.units})`);
  const ev = [];
  for (let i = 0; i < str.length; i++) if (str[i] !== '.') ev.push({ pos: i, sym: str[i] });
  return ev;
}

export function drumPatterns(kind, meterId) { return (DRUM_PATTERNS[kind] && DRUM_PATTERNS[kind][meterId]) || DRUM_PATTERNS.tombak[meterId] || DRUM_PATTERNS.tombak['6/8']; }

/** add soft extra strokes to a stroke list at the end of a phrase (a fill): returns a new list */
export function addFill(rng, strokes, meter, amount) {
  if (amount <= 0.01) return strokes;
  const busy = new Set(strokes.map((s) => s.pos));
  const out = strokes.slice();
  const fillStart = Math.floor(meter.units * 0.6);
  for (let p = fillStart; p < meter.units; p++) {
    if (busy.has(p)) continue;
    if (rng.chance(amount * 0.35)) out.push({ pos: p, sym: rng.chance(0.6) ? 't' : 'T' });
  }
  return out.sort((a, b) => a.pos - b.pos);
}

// ---- modal "harmony": the bass/pinch degree of each bar and the chord tones over it (4th/5th based, modal)
export const BASS_LOOPS = [
  [0, 0, 0, 0], [0, 0, 4, 0], [0, 4, 0, 4], [0, 3, 4, 0], [0, 4, 5, 4], [0, 0, 3, 4], [0, 2, 3, 4], [0, 5, 4, 3], [0, 3, 0, 4], [0, 4, 3, 4], [0, 0, 5, 4],
];
/** chord tones (degrees relative to the bass degree) — variants keep it modal: 5ths/4ths with or without a 3rd */
export const CHORD_TYPES = [[0, 2, 4, 7], [0, 3, 4, 7], [0, 4, 7], [0, 2, 4], [0, 4, 7, 9], [0, 3, 7]];
