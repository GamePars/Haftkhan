// Voice management for effects and UI (pure logic, no Web Audio — unit-tested in node). The engine asks the table
// before it starts a cue; the table applies the category priority (ui > feedback > pickup > ambient), the maximum
// polyphony per category and per name, and the coin arpeggio rules. A "voice" is one cue instance; stealing fades
// its cue gain out through the `kill` hook the engine provides.
export const CATEGORY = { ui: 4, stinger: 3, feedback: 3, pickup: 2, ambient: 1 };
export const CATEGORY_ORDER = ['ui', 'stinger', 'feedback', 'pickup', 'ambient'];
/** maximum simultaneously sounding voices per category and overall (effects + UI) */
export const POLYPHONY = { ui: 6, stinger: 3, feedback: 8, pickup: 6, ambient: 4, total: 20 };
/** coin rules: coins within `merge` s of a played coin join it; hard limit `rate` coin voices per second; a run
 *  becomes an ascending arpeggio of `steps` scale steps, reset after `reset` s without coins */
export const COIN = { merge: 0.07, rate: 8, steps: 4, reset: 0.45, bumpDb: 1.5, base: 14, ring: 0.13, send: 0.12 }; // base: degree of the first arpeggio step (two octaves above the tonic)

/** per-cue rules: category, minimum gap between two instances (s), nominal length (s, for polyphony and the
 *  music duck), whether a heavy cue ducks the music */
export const CUE_RULES = {
  // UI
  click: { cat: 'ui', gap: 0.04, len: 0.08 }, open: { cat: 'ui', gap: 0.08, len: 0.35 }, close: { cat: 'ui', gap: 0.08, len: 0.35 },
  success: { cat: 'ui', gap: 0.12, len: 0.6 }, error: { cat: 'ui', gap: 0.15, len: 0.35 }, buy: { cat: 'ui', gap: 0.15, len: 0.8 }, tab: { cat: 'ui', gap: 0.06, len: 0.08 },
  // pickups
  coin: { cat: 'pickup', gap: 1 / COIN.rate, len: 0.14, coin: true }, coin2: { cat: 'pickup', gap: 1 / COIN.rate, len: 0.14, coin: true },
  collect: { cat: 'pickup', gap: 0.1, len: 0.45 }, chestOpen: { cat: 'pickup', gap: 0.5, len: 0.9 }, equip: { cat: 'pickup', gap: 0.1, len: 0.3 },
  water: { cat: 'pickup', gap: 0.12, len: 0.5 }, magic: { cat: 'pickup', gap: 0.25, len: 0.8 }, reveal: { cat: 'pickup', gap: 0.5, len: 1.1 },
  power: { cat: 'pickup', gap: 0.2, len: 0.9 }, flight: { cat: 'pickup', gap: 0.4, len: 1.1 }, revive: { cat: 'pickup', gap: 0.6, len: 1.5 }, capture: { cat: 'pickup', gap: 0.2, len: 0.5 },
  // feedback
  jump: { cat: 'feedback', gap: 0.12, len: 0.3 }, land: { cat: 'feedback', gap: 0.06, len: 0.2 }, duck: { cat: 'feedback', gap: 0.15, len: 0.25 }, lane: { cat: 'feedback', gap: 0.06, len: 0.12 },
  hit: { cat: 'feedback', gap: 0.07, len: 0.1 }, hitBig: { cat: 'feedback', gap: 0.12, len: 0.4, duck: true }, shield: { cat: 'feedback', gap: 0.1, len: 0.7 },
  miss: { cat: 'feedback', gap: 0.1, len: 0.15 }, weakpoint: { cat: 'feedback', gap: 0.15, len: 0.5 }, phase: { cat: 'feedback', gap: 0.8, len: 0.8, duck: true },
  puzzleOk: { cat: 'feedback', gap: 0.12, len: 0.4 }, puzzleBad: { cat: 'feedback', gap: 0.12, len: 0.4 }, event: { cat: 'feedback', gap: 0.4, len: 0.7 },
  stumble: { cat: 'feedback', gap: 0.2, len: 0.4 }, smash: { cat: 'feedback', gap: 0.25, len: 0.5, duck: true }, caught: { cat: 'feedback', gap: 1.0, len: 1.5, duck: true },
  roar: { cat: 'feedback', gap: 0.5, len: 0.9, duck: true }, fire: { cat: 'feedback', gap: 0.4, len: 1.0, duck: true }, snort: { cat: 'feedback', gap: 0.3, len: 0.3 },
  whoosh: { cat: 'feedback', gap: 0.15, len: 0.35 }, khan: { cat: 'feedback', gap: 1.5, len: 1.3, duck: true }, win: { cat: 'feedback', gap: 1.5, len: 2.0 }, fail: { cat: 'feedback', gap: 1.5, len: 1.4 },
};
// musical stingers ride the music bus; they have their own (small) polyphony so a cue burst cannot silence them
for (const [n, len] of [['victory', 2.5], ['defeat', 2.5], ['bossDown', 3], ['campaignComplete', 4], ['revive', 2]]) CUE_RULES['stinger:' + n] = { cat: 'stinger', gap: 0.8, len, duck: n === 'bossDown' || n === 'campaignComplete' };
export const DEFAULT_RULE = { cat: 'feedback', gap: 0.05, len: 0.3 };
const ruleOf = (name) => CUE_RULES[name] || DEFAULT_RULE;

/** the coin arpeggio: returns the step to play (0..steps-1), -1 when the coin merges into the previous chime,
 *  -2 when the hard rate limit drops it. Only a *played* coin moves the clock, so a steady stream (magnet) keeps
 *  ticking at the limit instead of silencing itself. */
export class CoinArp {
  constructor(o = {}) { this.merge = o.merge ?? COIN.merge; this.rate = o.rate ?? COIN.rate; this.steps = o.steps ?? COIN.steps; this.reset = o.reset ?? COIN.reset; this.last = -1e9; this.step = 0; }
  hit(t) {
    const since = t - this.last;
    if (since < 0) return -2; // time went backwards (a rebased clock): ignore
    if (since < this.merge) return -1; // joins the previous chime
    if (since < 1 / this.rate) return -2; // inside the hard limit
    if (since > this.reset) this.step = 0;
    const s = this.step; this.step = (this.step + 1) % this.steps; this.last = t; return s;
  }
}

export class VoiceTable {
  constructor() { this.voices = []; this.last = {}; this.coin = new CoinArp(); this.stolen = 0; this.dropped = 0; this.merged = 0; this.played = 0; }
  /** remove voices that ended before t */
  prune(t) { this.voices = this.voices.filter((v) => v.end > t); }
  /** estimated current loudness of a voice (peak × linear decay over its length) — "the quietest" to steal */
  level(v, t) { const k = v.len > 0 ? 1 - Math.min(1, Math.max(0, (t - v.t) / v.len)) : 1; return v.peak * k; }
  /** the voice to steal inside a set: lowest category priority first, then quietest, then oldest */
  pick(set, t) {
    let best = null, bestKey = Infinity;
    for (const v of set) { const key = CATEGORY[v.cat] * 1e6 + this.level(v, t) * 1e3 + (t - v.t); if (key < bestKey) { bestKey = key; best = v; } }
    return best;
  }
  /**
   * Ask to start cue `name` at time t.
   * @returns {{ ok: boolean, reason?: string, step?: number, bump?: boolean, stolen?: string }}
   *  ok=false reasons: 'gap' (inside the per-name gap), 'coin-merged' (joins the previous chime → bump),
   *  'coin-limit' (hard 8/s limit)
   */
  request(name, t, peak = 1) {
    const rule = ruleOf(name), cat = rule.cat;
    let step = null;
    if (rule.coin) {
      step = this.coin.hit(t);
      if (step === -1) { this.merged++; return { ok: false, reason: 'coin-merged', bump: true }; }
      if (step === -2) { this.dropped++; return { ok: false, reason: 'coin-limit' }; }
    } else if (this.last[name] != null && t - this.last[name] < rule.gap) { this.dropped++; return { ok: false, reason: 'gap' }; }
    this.last[name] = t;
    this.prune(t);
    const inCat = this.voices.filter((v) => v.cat === cat);
    const res = { ok: true, step };
    const steal = (v) => { if (v && v.kill) v.kill(); v.end = t; v.stolen = true; this.stolen++; res.stolen = v.name; this.voices = this.voices.filter((x) => x !== v); };
    if (inCat.length >= (POLYPHONY[cat] ?? 8)) steal(this.pick(inCat, t));
    if (cat !== 'ambient' && this.voices.length >= POLYPHONY.total) steal(this.pick(this.voices, t));
    const voice = { name, cat, t, end: t + rule.len, len: rule.len, peak, kill: null };
    this.voices.push(voice); this.played++;
    return { ok: true, step, voice };
  }
  /** attach the kill hook (fade-out) once the engine built the cue */
  arm(voice, kill) { if (voice) voice.kill = kill; }
}
