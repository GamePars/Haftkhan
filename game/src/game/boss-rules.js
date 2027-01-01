/**
 * Encounter (boss) rules for the seven khans. Pure logic — no Three.js, no DOM — so every win/lose path is unit-testable.
 * Reaching the end of a zone is never a win condition (PRD §31/§38); an encounter ends only by completing its phases or by
 * running out of time / being abandoned.
 */
export const ENCOUNTER_DEFS = Object.freeze([
  {
    zone: 0, id: 'lion', name: 'شیرِ بیشه', timeLimit: 45, treasure: 'relic_lion', bestiary: 'lion',
    intro: 'شیرِ بیشه به راه می‌زند — رخش مسیر حمله را هشدار می‌دهد',
    phases: [
      { id: 'ambush', label: 'از یورش شیر به‌سلامت بگذر', event: 'clean_evasion', required: 3 },
      { id: 'aid', label: 'چون شیر به رخش جست، در لحظهٔ درست یاری‌اش کن', event: 'timed_aid', required: 1, window: 'aid' },
    ],
    win: 'رخش، شیرِ بیشه را از پای درآورد',
  },
  {
    zone: 1, id: 'thirst', name: 'تشنگی', timeLimit: 45, treasure: 'relic_spring', bestiary: 'mirage',
    intro: 'تشنگی بر رستم چیره شد — میش راه چشمه را نشان می‌دهد',
    phases: [
      { id: 'spring', label: 'سه قطرهٔ راستینِ چشمه را بگیر و سراب را نشناس', event: 'water_collected', required: 3 },
    ],
    loseOnThirst: true,
    win: 'چشمه یافته شد — تشنگی فرو نشست',
  },
  {
    zone: 2, id: 'dragon', name: 'اژدها', timeLimit: 55, treasure: 'relic_dragon', bestiary: 'dragon',
    intro: 'اژدها در تاریکی کمین کرده — رخش نشانه می‌دهد',
    phases: [
      { id: 'ambush', label: 'از آتشِ اژدها بگذر', event: 'clean_evasion', required: 2 },
      { id: 'fire', label: 'آتش تندتر می‌شود — باز بگذر', event: 'clean_evasion', required: 3 },
      { id: 'counter', label: 'سه ضربهٔ دقیق به نقطهٔ ضعف بزن', event: 'clean_counter', required: 3, window: 'counter' },
    ],
    win: 'رخش شانهٔ اژدها را درید و رستم او را هلاک کرد',
  },
  {
    zone: 3, id: 'witch', name: 'زنِ جادو', timeLimit: 55, treasure: 'relic_witch', bestiary: 'witch',
    intro: 'زنِ جادو دروغ‌ها می‌سازد — نشانهٔ واقعی را از توهم بشناس',
    phases: [
      { id: 'veil', label: 'فریب را بشناس — از پردهٔ توهم بگذر', event: 'true_illusion', required: 3 },
      { id: 'revealed', label: 'چهرهٔ واقعی آشکار شد — توهم‌های دوگانه را بشناس', event: 'true_illusion', required: 2 },
    ],
    win: 'جادو با نامِ یزدان شکست خورد',
  },
  {
    zone: 4, id: 'olad', name: 'اولاد', timeLimit: 55, treasure: 'relic_olad', bestiary: 'olad',
    intro: 'اولاد کمند می‌افکند — بپر یا خم شو',
    phases: [
      { id: 'lasso', label: 'از کمند اولاد رها شو', event: 'lasso_evaded', required: 3 },
      { id: 'capture', label: 'کمند رستم را در لحظهٔ درست بینداز', event: 'lasso_capture', required: 1, window: 'capture' },
    ],
    win: 'اولاد به کمندِ رستم درآمد و راه را نشان داد',
  },
  {
    zone: 5, id: 'arjang', name: 'ارژنگ دیو', timeLimit: 60, treasure: 'relic_arjang', bestiary: 'arjang',
    intro: 'سپاه ارژنگ در آرایش می‌آید — شکاف دفاعی را پیدا کن',
    phases: [
      { id: 'army', label: 'از یورش سپاه به‌سلامت بگذر', event: 'clean_charge', required: 3 },
      { id: 'duel', label: 'از یورش ارژنگ بگذر و در پنجرهٔ خستگی او را بزن', event: 'fatigue_strike', required: 2, window: 'counter' },
    ],
    win: 'ارژنگ دیو هلاک شد و سپاهش پراکنده شد',
  },
  {
    zone: 6, id: 'div', name: 'دیو سپید', timeLimit: 70, treasure: 'relic_div', bestiary: 'div',
    intro: 'دیو سپید در تعقیب است — غار تاریک است',
    phases: [
      { id: 'cave', label: 'در تاریکی غار از سنگ‌ها بگذر', event: 'clean_evasion', required: 3 },
      { id: 'guard', label: 'دفاع دیو را بشکن — از سوی آزاد بگذر', event: 'clean_evasion', required: 2 },
      { id: 'finale', label: 'گرز گاوسر را بگیر و ضربهٔ نهایی را بزن', event: 'finale_strike', required: 1, window: 'finale' },
    ],
    win: 'رستم، دیو سپید را از پای درآورد',
  },
]);

/** One-row-per-khan summary (kept for UI/tests that only need the final objective). */
export const BOSS_OBJECTIVES = Object.freeze(ENCOUNTER_DEFS.map((d) => {
  const last = d.phases[d.phases.length - 1];
  return { zone: d.zone, event: last.event, required: last.required, label: last.label, id: d.id, name: d.name };
}));

export const WINDOW_KINDS = Object.freeze(['counter', 'finale', 'aid', 'capture']);

export function encounterDef(zone) {
  const def = ENCOUNTER_DEFS[zone];
  if (!def) throw new RangeError(`Unknown boss zone: ${zone}`);
  return def;
}

export function createEncounter(zone) {
  const def = encounterDef(zone);
  const windows = {}, authorized = {};
  for (const k of WINDOW_KINDS) { windows[k] = 0; authorized[k] = false; }
  return {
    zone, def, id: def.id, name: def.name,
    phaseIndex: 0, progress: 0, status: 'active', failReason: '',
    elapsed: 0, timeLimit: def.timeLimit, timeLeft: def.timeLimit,
    windows, authorized,
    stats: { evasions: 0, counters: 0, hits: 0, mistakes: 0, waters: 0, illusions: 0 },
    next: 1.2, warned: false, charging: false, chargeT: 0, lane: undefined, attackLane: undefined,
    extra: {},
  };
}

export const currentPhase = (enc) => (enc && enc.status === 'active' ? enc.def.phases[enc.phaseIndex] : null);

/** Fraction of the whole encounter that is complete (all phases weighted equally). */
export function encounterFraction(enc) {
  if (!enc) return 0;
  const total = enc.def.phases.reduce((s, p) => s + p.required, 0);
  let done = 0;
  enc.def.phases.forEach((p, i) => { done += i < enc.phaseIndex ? p.required : i === enc.phaseIndex ? enc.progress : 0; });
  return total ? Math.min(1, done / total) : 0;
}

/**
 * Boss HP derived from encounter progress (2.3 HUD): one segment per phase, width ∝ `required`; the current segment
 * drains with the phase progress. `chips` are the short phase names shown under the bar.
 */
export function bossHp(enc) {
  if (!enc || !enc.def) return { hp: 0, segments: [], chips: [], current: 0, total: 0 };
  const phases = enc.def.phases;
  const total = phases.reduce((s, p) => s + p.required, 0);
  let done = 0;
  const segments = phases.map((p, i) => {
    const filled = enc.status === 'completed' ? p.required : i < enc.phaseIndex ? p.required : i === enc.phaseIndex ? enc.progress : 0;
    done += Math.min(p.required, filled);
    return { frac: total ? p.required / total : 0, filled: p.required ? Math.min(1, filled / p.required) : 0, index: i, id: p.id, label: p.chip || p.id };
  });
  const current = enc.status === 'completed' ? phases.length - 1 : enc.phaseIndex;
  return { hp: total ? Math.min(1, done / total) : 0, segments, chips: phases.map((p) => p.chip || p.id), current, total };
}

const finite = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0);

/** Advance simulation time: windows shrink and the clock runs out → 'failed' (reason 'timeout'). */
export function tickEncounter(enc, dt) {
  if (!enc || enc.status !== 'active') return enc;
  const step = finite(dt);
  enc.elapsed += step; enc.timeLeft = Math.max(0, enc.timeLeft - step);
  for (const k of WINDOW_KINDS) enc.windows[k] = Math.max(0, enc.windows[k] - step);
  if (enc.timeLeft <= 0) failEncounter(enc, 'timeout');
  return enc;
}

export function failEncounter(enc, reason = 'abandoned') {
  if (!enc || enc.status !== 'active') return enc?.status || 'missing';
  enc.status = 'failed'; enc.failReason = reason;
  for (const k of WINDOW_KINDS) { enc.windows[k] = 0; enc.authorized[k] = false; }
  return enc.status;
}

/** Open a timed opportunity (counter / finale / aid / capture). It must be consumed before it expires. */
export function openWindow(enc, kind, seconds = 1) {
  if (!enc || enc.status !== 'active' || !(kind in enc.windows)) return false;
  const duration = finite(seconds);
  enc.windows[kind] = Math.max(enc.windows[kind], duration);
  return enc.windows[kind] > 0;
}

/** Consume a live window exactly once; authorizes one timed event. */
export function consumeWindow(enc, kind) {
  if (!enc || enc.status !== 'active' || !(kind in enc.windows) || !(enc.windows[kind] > 0)) return false;
  enc.windows[kind] = 0; enc.authorized[kind] = true;
  return true;
}

/**
 * Register a gameplay event against the current phase. Timed phases additionally require a consumed window.
 * Completing the last phase flips the encounter to 'completed' immediately (no zone-boundary auto-win).
 */
export function progressEncounter(enc, event) {
  if (!enc || enc.status !== 'active') return false;
  const phase = enc.def.phases[enc.phaseIndex];
  if (!phase || event !== phase.event) return false;
  if (phase.window) {
    if (!enc.authorized[phase.window]) return false;
    enc.authorized[phase.window] = false;
  }
  if (event === 'clean_evasion' || event === 'clean_charge') enc.stats.evasions++;
  if (event === 'clean_counter' || event === 'fatigue_strike' || event === 'finale_strike' || event === 'timed_aid' || event === 'lasso_capture') enc.stats.counters++;
  if (event === 'water_collected') enc.stats.waters++;
  if (event === 'true_illusion') enc.stats.illusions++;
  enc.progress = Math.min(phase.required, enc.progress + 1);
  if (enc.progress >= phase.required) {
    if (enc.phaseIndex + 1 >= enc.def.phases.length) { enc.status = 'completed'; enc.progress = phase.required; }
    else { enc.phaseIndex++; enc.progress = 0; }
  }
  return true;
}

/** A mistake (hit by an attack, wrong lane, mirage) is recorded for the result screen; it never auto-fails. */
export function recordMistake(enc, kind = 'hit') {
  if (!enc || enc.status !== 'active') return false;
  enc.stats[kind] = (enc.stats[kind] || 0) + 1;
  return true;
}

export const canCompleteEncounter = (enc) => !!enc && enc.status === 'active' && enc.phaseIndex === enc.def.phases.length - 1 && enc.progress >= enc.def.phases[enc.phaseIndex].required;

/** Compatibility helpers (older code paths used a single counter / finale window). */
export const openBossCounterWindow = (enc, s = 1.1) => openWindow(enc, 'counter', s);
export const tickBossCounterWindow = (enc, dt) => { if (!enc) return 0; const v = Math.max(0, enc.windows.counter - finite(dt)); enc.windows.counter = v; return v; };
export const consumeBossCounterWindow = (enc) => consumeWindow(enc, 'counter');
export const openBossFinaleWindow = (enc, s = 0.8) => openWindow(enc, 'finale', s);
export const tickBossFinaleWindow = (enc, dt) => { if (!enc) return 0; const v = Math.max(0, enc.windows.finale - finite(dt)); enc.windows.finale = v; return v; };
export const consumeBossFinaleWindow = (enc) => consumeWindow(enc, 'finale');

export const createBossEncounter = (zone) => createEncounter(zone);
export const registerBossProgress = (enc, event) => progressEncounter(enc, event);
export const resolveBossEncounter = (enc) => (enc ? enc.status : 'missing');
export const canCompleteBoss = canCompleteEncounter;
