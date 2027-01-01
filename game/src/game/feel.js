/**
 * Game-feel rules for every trial interaction — the "action chain" (pure logic, no Three.js / DOM).
 *
 *   input → hero action (wind-up, strike) → projectile / light travels → impact → enemy flinch → damage popup
 *        → hit-stop + shake → success / fail feedback
 *
 * The Game wires these numbers to the hero rig poses (hero.js), the pooled bolt / ring / flash meshes, the HUD
 * damage layer and Notify. Everything here is time-based and unit-tested (test/feel.test.js).
 */
export const FEEL = Object.freeze({
  WINDUP: 0.14,       // anticipation before the projectile leaves the hand
  FLIGHT: 0.25,       // projectile travel time to the weak point
  RECOVER: 0.30,      // follow-through after the impact
  HITSTOP: 0.075,     // seconds of slowed time on a normal hit
  HITSTOP_BIG: 0.09,  // finishers / phase breaks
  HITSTOP_REDUCED: 0.04, // reduced-motion players get a shorter stop (no shake at all, see game.js)
  TIME_SCALE: 0.12,   // world speed during the hit-stop
  SHAKE: 0.26, SHAKE_BIG: 0.42,
});

/** Timing grades (Persian labels used by the HUD popups). `perfectScale` widens the perfect band (چشمِ عقاب). */
export const GRADES = Object.freeze({ perfect: 'عالی', good: 'خوب', late: 'دیر', miss: 'دیر شد!' });
export const GRADE_MULT = Object.freeze({ perfect: 1, good: 0.7, late: 0.4, miss: 0 });
export const GRADE_POINTS = Object.freeze({ perfect: 120, good: 80, late: 40, miss: 0 });

/**
 * Grade a tap that came `t` seconds after a window of `w` seconds opened.
 * عالی = first 35 % of the window · خوب = up to 75 % · دیر = still inside (lands, reduced reward) · miss = outside.
 */
export function gradeTiming(t, w, perfectScale = 1) {
  if (!(w > 0) || !(t >= 0) || t > w) return 'miss';
  const k = t / w;
  if (k <= Math.min(0.6, 0.35 * Math.max(1, perfectScale || 1))) return 'perfect';
  if (k <= 0.75) return 'good';
  return 'late';
}

export const gradeLabel = (g) => GRADES[g] || GRADES.good;
export const gradeMult = (g) => GRADE_MULT[g] ?? 0;
export const gradePoints = (g) => GRADE_POINTS[g] ?? 0;

export function createFeel(reducedMotion = false) {
  return { hitStop: 0, hitStopBig: false, chain: null, seq: 0, reduced: !!reducedMotion, lastGrade: '', chains: 0, impacts: 0 };
}

/**
 * Start an action chain. kind: 'mace' | 'lasso' | 'rear' | 'light' | 'dagger' | 'bolt'.
 * opts: { grade, flight, windup, recover, big, meta } — `meta` is handed back on impact (event name, zone …).
 */
export function startChain(state, kind, opts = {}) {
  const chain = {
    id: ++state.seq, kind, t: 0, grade: opts.grade || 'good', big: !!opts.big,
    windup: opts.windup ?? FEEL.WINDUP, flight: opts.flight ?? FEEL.FLIGHT, recover: opts.recover ?? FEEL.RECOVER,
    launched: false, impacted: false, done: false, meta: opts.meta || null,
  };
  state.chain = chain; state.chains++; state.lastGrade = chain.grade;
  return chain;
}

/** Phase of a chain for a given age: 'windup' → 'flight' → 'impact' (the frame it lands) → 'recover'. */
export function chainPhase(chain, t = chain.t) {
  if (t < chain.windup) return 'windup';
  if (t < chain.windup + chain.flight) return 'flight';
  return 'impact';
}

/** Advance the chain by real seconds. Returns { phase, launched, impacted, done } — each flag is true once. */
export function tickChain(state, dt) {
  const c = state.chain;
  const ev = { phase: '', launched: false, impacted: false, done: false, chain: c };
  if (!c) return ev;
  c.t += Math.max(0, dt);
  if (!c.launched && c.t >= c.windup) { c.launched = true; ev.launched = true; }
  if (!c.impacted && c.t >= c.windup + c.flight) { c.impacted = true; ev.impacted = true; startHitStop(state, c.big); state.impacts++; }
  if (c.t >= c.windup + c.flight + c.recover) { c.done = true; ev.done = true; state.chain = null; }
  ev.phase = c.done ? '' : chainPhase(c);
  return ev;
}

export function cancelChain(state) { if (state.chain) { state.chain.done = true; state.chain = null; } }

export function startHitStop(state, big = false) {
  state.hitStopBig = !!big;
  state.hitStop = state.reduced ? FEEL.HITSTOP_REDUCED : (big ? FEEL.HITSTOP_BIG : FEEL.HITSTOP);
}

/**
 * Advance the hit-stop clock by real seconds and return the time scale the world should run at this frame
 * (1 = normal, TIME_SCALE while stopped). `state.scale` keeps the last value for QA.
 */
export function tickFeel(state, dt, reducedMotion = state.reduced) {
  state.reduced = !!reducedMotion;
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - Math.max(0, dt));
    state.scale = FEEL.TIME_SCALE;
  } else state.scale = 1;
  return state.scale;
}

/** 0..1 wind-up progress (for the hero pose). */
export const windupK = (c) => (c && c.windup > 0 ? Math.min(1, c.t / c.windup) : 0);
/** 0..1 flight progress (projectile position along its path). */
export const flightK = (c) => (c && c.flight > 0 ? Math.min(1, Math.max(0, (c.t - c.windup) / c.flight)) : 1);
/** 0..1 strike / follow-through progress after the launch (0 before the launch). */
export const strikeK = (c) => (c && c.launched ? Math.min(1, (c.t - c.windup) / (c.flight + c.recover)) : 0);

/** Camera shake amount for a grade ('perfect' hits shake a little more). */
export const shakeFor = (grade, big = false) => (big ? FEEL.SHAKE_BIG : FEEL.SHAKE) * (grade === 'perfect' ? 1.15 : grade === 'late' ? 0.8 : 1);

/** Damage a strike deals to the boss HP (in progress points): perfect 1, good 1, late 1 — but the score differs. Kept as a
 *  separate function so later designs can let a late strike deal less. */
export const damageFor = () => 1;
