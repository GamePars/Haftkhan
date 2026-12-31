/**
 * Server-side plausibility checks for submitted runs.
 * The client is untrusted; we bound every metric by the game's own rules:
 *  - speed(dist) = 14 + 13·(1 − e^(−dist/1500)) + lap·2.5, ×1.3 while invincible (time-limited power-ups)
 *  - score = dist + coins·5·(≤1.3) + bonuses (10/smash, 15/power-up, 250/boss, 500/lap, 1500/victory)
 *  - coins spawn at most ~1 per 1.1 m per lane (we allow 1 per 4 m to be generous with the magnet)
 */
export interface RunPayload { score: number; dist: number; khan: number; coins: number; duration_s: number; won: boolean; lap: number; inputs: { jumps: number; ducks: number; powerups: number; smashed: number } }

export function validateRun(p: RunPayload, maxSpeed = 34): { ok: true } | { ok: false; reason: string } {
  const int = (v: number) => Number.isFinite(v) && Math.abs(v - Math.round(v)) < 1e-6;
  for (const k of ['score', 'dist', 'khan', 'coins', 'duration_s', 'lap'] as const) if (!int(p[k])) return { ok: false, reason: 'not_integer:' + k };
  if (p.score < 0 || p.dist < 0 || p.coins < 0 || p.duration_s < 1 || p.lap < 0 || p.khan < 1) return { ok: false, reason: 'negative' };
  if (p.khan > 7 * (p.lap + 1)) return { ok: false, reason: 'khan_vs_lap' };
  // distance bound: integrate the speed curve analytically with the generous cap
  const maxDist = maxSpeed * p.duration_s + 60;
  if (p.dist > maxDist) return { ok: false, reason: 'dist_too_high' };
  // the hero must have travelled enough to reach that khan (320 m per khan) — lower bound on distance
  if (p.dist < 320 * (p.khan - 1) * 0.8) return { ok: false, reason: 'khan_without_distance' };
  if (p.coins > Math.floor(p.dist / 4) + 10) return { ok: false, reason: 'coins_too_high' };
  const maxBonus = 10 * p.inputs.smashed + 15 * p.inputs.powerups + 250 * p.khan + 500 * p.lap + (p.won ? 1500 : 0);
  if (p.inputs.smashed > p.duration_s / 2 || p.inputs.powerups > p.duration_s / 4) return { ok: false, reason: 'inputs_absurd' };
  const maxScore = p.dist + p.coins * 5 * 1.3 + maxBonus + 10;
  if (p.score > maxScore) return { ok: false, reason: 'score_too_high' };
  // a victory requires having crossed all seven khans
  if (p.won && p.khan < 7) return { ok: false, reason: 'won_without_khans' };
  return { ok: true };
}
