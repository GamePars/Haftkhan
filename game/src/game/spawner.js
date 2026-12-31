// Pattern generation with fairness guarantees + predictive coin heights.
// Pure logic (no three.js) so it can be unit-tested in node.
import { shuffle } from '../core/util.js';

export const LANES = [-2.3, 0, 2.3];
export const SPAWN_Z = -190;
const BLOCKING = ['full', 'wall', 'charger'];

export class Spawner {
  constructor() { this.reset(); }
  reset() {
    this.safeLanes = [1];      // lanes not blocked by a 'full' obstacle in the last row
    this.row = 0;
    this.lastKind = null;
    this.hardStreak = 0;       // consecutive rows with a blocking obstacle
    this.history = [];         // short pattern history (avoids repeating the same pattern)
  }
  /** difficulty 0..1 */
  difficulty(dist) { return Math.min(1, dist / 2400); }

  /**
   * Produce a layout for the next row: array of 3 entries (null | 'low' | 'high' | 'full' | 'wall' | 'charger' | 'ghost' | 'lassoLow' | 'lassoHigh' | 'boulder').
   * Guarantees: at least one lane without a blocking obstacle, reachable (|Δlane| ≤ 1) from a safe lane of the previous row;
   * after two hard rows in a row a breathing row follows; the same pattern never appears three times in a row.
   * `zone` (0..6) injects the khan's signature obstacles (PRD §9-§15).
   */
  nextRow(dist, r = Math.random, zone = 0) {
    const d = this.difficulty(dist), lanes = [0, 1, 2];
    const prev = this.safeLanes.length ? this.safeLanes : [1];
    const reachable = new Set(); prev.forEach((s) => [s - 1, s, s + 1].forEach((l) => { if (l >= 0 && l <= 2) reachable.add(l); }));
    const reach = [...reachable];
    const safe = reach[Math.floor(r() * reach.length)];
    const others = shuffle(lanes.filter((l) => l !== safe), r);
    const layout = [null, null, null];
    const p = r();
    let extra = 0, kind = 'easy';
    const breathing = this.hardStreak >= 2;
    const special = !breathing && this.zoneSpecial(layout, safe, others, d, r, zone);
    if (special) kind = special;
    else if (breathing) { kind = 'breath'; if (r() < 0.5) { layout[0] = layout[2] = 'low'; } else layout[1] = r() < 0.5 ? 'low' : 'high'; }
    else if (p < 0.18) { kind = 'low3'; layout[0] = layout[1] = layout[2] = 'low'; }
    else if (p < 0.30 && d > 0.05) { kind = 'high3'; layout[0] = layout[1] = layout[2] = 'high'; }
    else if (p < 0.56) {
      kind = 'block';
      const nFull = d > 0.3 && r() < 0.6 ? 2 : 1;
      for (let i = 0; i < nFull; i++) layout[others[i]] = 'full';
      if (nFull === 1 && r() < 0.5) layout[others[1]] = r() < 0.5 ? 'low' : 'high';
      if (r() < 0.3) layout[safe] = r() < 0.5 ? 'low' : 'high';
    } else if (p < 0.68) { kind = 'mix'; const k = shuffle(['low', 'high', 'full'], r); layout[0] = k[0]; layout[1] = k[1]; layout[2] = k[2]; }
    else if (p < 0.80 && d > 0.2) { kind = 'wall'; layout[others[0]] = 'wall'; if (r() < 0.5) layout[others[1]] = 'low'; extra = 14; }
    else if (p < 0.90 && d > 0.35) { kind = 'charger'; layout[Math.floor(r() * 3)] = 'charger'; extra = 8; }
    else { kind = 'easy'; if (r() < 0.5) { layout[0] = layout[2] = 'low'; } else layout[1] = 'low'; }
    // fairness: the chosen safe lane must be free of blocking obstacles
    if (BLOCKING.includes(layout[safe])) layout[safe] = r() < 0.5 ? 'low' : null;
    // never repeat the same pattern three times in a row: turn the third into a breathing row
    this.history.push(kind); if (this.history.length > 2) this.history.shift();
    if (this.history.length === 2 && this.history[0] === kind && this.history[1] === kind && kind !== 'easy' && kind !== 'breath') {
      for (let i = 0; i < 3; i++) if (BLOCKING.includes(layout[i])) layout[i] = null;
      kind = 'breath';
    }
    this.safeLanes = lanes.filter((l) => !BLOCKING.includes(layout[l]));
    const hard = layout.some((l) => BLOCKING.includes(l)) || (zone === 4 && (layout.includes('lassoLow') || layout.includes('lassoHigh')));
    this.hardStreak = hard ? this.hardStreak + 1 : 0;
    this.row++;
    return { layout, safe, extra, kind, hard };
  }

  /** Khan-specific signature rows. Returns a kind string when it injected something, else ''. */
  zoneSpecial(layout, safe, others, d, r, zone) {
    const roll = r();
    switch (zone) {
      case 0: // بیشهٔ شیر — tall reeds to duck under and root tangles to jump
        if (roll < 0.22) { layout[others[0]] = 'high'; if (r() < 0.5) layout[others[1]] = 'low'; return 'reeds'; }
        return '';
      case 1: return ''; // heat/water is handled by the game, not by obstacle rows
      case 2: // شبِ اژدها — more wing sweeps (duck) and rock spires
        if (roll < 0.2) { layout[0] = layout[2] = 'high'; return 'wings'; }
        if (roll < 0.32 && d > 0.1) { layout[others[0]] = 'full'; layout[others[1]] = 'high'; return 'spire'; }
        return '';
      case 3: // چشمهٔ جادو — illusions mixed with real obstacles (ghost = passable)
        if (roll < 0.3) { layout[others[0]] = 'ghost'; if (r() < 0.5) layout[others[1]] = r() < 0.5 ? 'low' : 'high'; return 'illusion'; }
        return '';
      case 4: // مرزِ اولاد — lassos across all lanes: jump the low one, duck the high one
        if (roll < 0.26) { layout[1] = r() < 0.5 ? 'lassoLow' : 'lassoHigh'; return 'lasso'; }
        return '';
      case 5: // سپاهِ ارژنگ — formations: two lanes blocked, one open
        if (roll < 0.22 && d > 0.1) { layout[others[0]] = 'full'; if (r() < 0.6) layout[others[1]] = 'full'; return 'formation'; }
        return '';
      case 6: // غارِ دیو سپید — falling boulders
        if (roll < 0.24 && d > 0.1) { layout[Math.floor(r() * 3)] = 'boulder'; if (r() < 0.4) layout[others[1]] = 'low'; return 'boulder'; }
        return '';
      default: return '';
    }
  }

  /** coin lanes for a layout: never in a lane with a blocking obstacle; prefer the safe lane */
  coinLanes(layout, r = Math.random) {
    const free = [0, 1, 2].filter((l) => !BLOCKING.includes(layout[l]));
    return free.filter(() => r() < 0.6).concat(r() < 0.7 ? [free[Math.floor(r() * free.length)]] : []);
  }
}

/**
 * Predicted hero height when a coin that is `arrival` seconds away reaches the rider.
 * fly: remaining flight seconds, descent: seconds the descent takes.
 */
export function predictedHeroY(arrival, fly, descent = 1.4) {
  if (fly > 0) {
    if (arrival < fly) return 5.5;
    if (arrival < fly + descent) return 5.5 * (1 - (arrival - fly) / descent);
  }
  return 0;
}
