/** Pure run-level systems. Kept independent from Three.js and the DOM for deterministic tests. */
export const COMBO_ACTIONS = Object.freeze({
  jump: { points: 80 },
  duck: { points: 80 },
  dodge: { points: 100 },
  counter: { points: 150 },
  water: { points: 60 },
  reveal: { points: 120 },
  lasso: { points: 130 },
});

export const BLESSING_CATEGORIES = Object.freeze(['defense', 'skill', 'exploration', 'rakhsh', 'survival']);

/** Temporary run modifiers (roguelite layer). `effect` keys are read by Game.selectBlessing(). */
export const BLESSINGS = Object.freeze([
  { id: 'divine_guard', name: 'پناه ایزدی', category: 'defense', description: 'یک برخورد خطرناک را در این سفر بی‌اثر می‌کند.', icon: 'shield-check', effect: { guardCharges: 1 } },
  { id: 'keen_eye', name: 'چشم تیزبین', category: 'skill', description: 'نشانهٔ حملهٔ دشمن را زودتر نشان می‌دهد.', icon: 'eye', effect: { warningSeconds: 0.65 } },
  { id: 'treasure_path', name: 'راه گنج', category: 'exploration', description: 'ارزش سکه‌های این سفر ۱۵٪ بیشتر می‌شود.', icon: 'coin', effect: { coinMultiplier: 1.15 } },
  { id: 'rakhsh_instinct', name: 'غریزهٔ رخش', category: 'rakhsh', description: 'رخش خطرهای نزدیک را زودتر هشدار می‌دهد.', icon: 'horse', effect: { warningSeconds: 1.1 } },
  { id: 'flowing_wind', name: 'بادِ روان', category: 'skill', description: 'زنجیرهٔ پیاپی کمی دیرتر می‌شکند.', icon: 'wind', effect: { comboWindow: 1.0 } },
  { id: 'cooling_shadow', name: 'سایهٔ خنک', category: 'survival', description: 'گرمای خان دوم آهسته‌تر بالا می‌رود.', icon: 'shade', effect: { thirstResistance: 0.2 } },
  { id: 'second_wind', name: 'جانِ دوم', category: 'survival', description: 'یک برخوردِ سخت را بدون زمین‌خوردن رد می‌کنی.', icon: 'heart', effect: { guardCharges: 1 } },
  { id: 'eagle_eye', name: 'شاهین‌چشم', category: 'skill', description: 'فرصتِ ضربه‌های زمان‌بندی‌شده ۳۰٪ بلندتر می‌شود.', icon: 'falcon', effect: { windowBonus: 0.3 } },
  { id: 'magnet_rod', name: 'جامِ آغازین', category: 'exploration', description: 'در آغازِ هر خان، جام جم ۴ ثانیه سکه‌ها را می‌کشد.', icon: 'magnet', effect: { khanMagnet: 4 } },
  { id: 'phoenix', name: 'پرِ سیمرغ', category: 'rakhsh', description: 'یک بار در این سفر، رخش از زمین برمی‌خیزد.', icon: 'feather', effect: { freeRevive: 1 } },
  { id: 'far_sight', name: 'نگاه دور', category: 'defense', description: 'در راه‌های سخت، مسیرِ امن را نشانه می‌دهد.', icon: 'compass', effect: { safeLaneHint: 1 } },
  { id: 'long_breath', name: 'نفسِ بلند', category: 'rakhsh', description: 'پرش‌ها کمی بلندتر می‌مانند و فاصله‌ها آسان‌تر می‌شوند.', icon: 'wind', effect: { jumpBonus: 0.08 } },
  // ---- 2.3 (GAMEPLAY_2.3 §5): four more blessings tied to the new systems
  { id: 'cypress_shade', name: 'سایهٔ سرو', category: 'survival', description: 'گرما ۳۵٪ آهسته‌تر بالا می‌رود و سایه‌های سرو رخش را خنک‌تر می‌کنند.', icon: 'tree', effect: { thirstResistance: 0.35 } },
  { id: 'falcon_eye', name: 'چشمِ عقاب', category: 'skill', description: 'فرصتِ «عالی» ۱٫۵ برابر پهن‌تر می‌شود و فرصت‌های ضربه ۰٫۱۵ ثانیه بلندترند.', icon: 'target', effect: { perfectBonus: 0.5, windowBonus: 0.15 } },
  { id: 'pattern_secret', name: 'رازِ نقش‌ونگار', category: 'exploration', description: 'یادگارهای پنهان و هدفِ معماها از دور روشن می‌شوند.', icon: 'pattern', effect: { reveal: 1 } },
  { id: 'hunt_fire', name: 'آتشِ شکار', category: 'rakhsh', description: 'فرصتِ «یاریِ رخش» ۰٫۳ ثانیه بلندتر می‌شود.', icon: 'flame', effect: { aidBonus: 0.3 } },
]);

export const COMBO_WINDOW_SECONDS = 2.35;
export const MAX_COMBO_MULTIPLIER = 5;

export function createComboState() {
  return { count: 0, best: 0, timer: 0, uniqueActions: [], multiplier: 1, points: 0 };
}

export function registerComboAction(state, action, windowBonus = 0) {
  const definition = COMBO_ACTIONS[action];
  if (!definition) return { points: 0, multiplier: state.multiplier || 1, count: state.count || 0, accepted: false };
  if (state.timer <= 0) {
    state.count = 0;
    state.uniqueActions = [];
  }
  state.count += 1;
  if (!state.uniqueActions.includes(action)) state.uniqueActions.push(action);
  state.best = Math.max(state.best, state.count);
  state.multiplier = Math.min(MAX_COMBO_MULTIPLIER, 1 + Math.floor(state.count / 2) + Math.floor(state.uniqueActions.length / 2));
  state.timer = COMBO_WINDOW_SECONDS + Math.max(0, windowBonus);
  const points = definition.points * state.multiplier;
  state.points = (state.points || 0) + points;
  return { points, multiplier: state.multiplier, count: state.count, accepted: true };
}

export function tickCombo(state, dt) {
  state.timer = Math.max(0, state.timer - Math.max(0, dt));
  if (state.timer === 0) {
    state.count = 0;
    state.uniqueActions = [];
    state.multiplier = 1;
  }
  return state;
}

export function createSeededRandom(seed) {
  let state = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

/** Seeded, distinct blessing offer. `exclude` removes blessings the player already holds this run. */
export function rollBlessingOffer(seed, count = 3, exclude = []) {
  const random = createSeededRandom(seed);
  const pool = BLESSINGS.filter((b) => !exclude.includes(b.id));
  const result = [];
  const size = Math.min(Math.max(0, Math.floor(count)), pool.length);
  while (result.length < size) {
    const index = Math.floor(random() * pool.length);
    result.push(pool.splice(index, 1)[0].id);
  }
  return result;
}

export function getBlessing(id) {
  return BLESSINGS.find((item) => item.id === id) || null;
}

/** Rakhsh bond thresholds in XP (index = bond level 0..5). Rewards are mostly animation / reactions / quality of life. */
export const BOND_XP = Object.freeze([0, 20, 50, 90, 140, 200]);
export const MAX_BOND = 5;

export const RAKHSH_SKILLS = Object.freeze([
  { id: 'warning', name: 'گوش‌به‌زنگ', unlockBond: 0, description: 'رخش پیش از یورش دشمن زودتر هشدار می‌دهد.', effect: { warningSeconds: 0.55 } },
  { id: 'trot', name: 'تاختِ رخش', unlockBond: 1, description: 'در آغاز هر خان، رخش چند ثانیه تاخت می‌زند و سکه‌ها را می‌رباید.', effect: { khanMagnet: 3 } },
  { id: 'ward', name: 'پناه رخش', unlockBond: 2, description: 'رخش یک برخورد خطرناک را در این سفر دفع می‌کند.', effect: { guardCharges: 1 } },
  { id: 'swift', name: 'بادپا', unlockBond: 3, description: 'رخش زنجیرهٔ پیاپی را کمی نگه می‌دارد.', effect: { comboWindow: 0.75 } },
  { id: 'track', name: 'ردیاب', unlockBond: 4, description: 'رخش در راه‌های سخت، مسیرِ امن را نشانه می‌دهد.', effect: { safeLaneHint: 1 } },
  { id: 'heart', name: 'دلِ رخش', unlockBond: 5, description: 'فرصتِ ضربه‌های زمان‌بندی‌شده کمی بلندتر می‌شود.', effect: { windowBonus: 0.2 } },
  // ---- 2.3: two more skills (alternatives at bonds 3 and 4)
  { id: 'trail', name: 'ردِ رخش', unlockBond: 3, description: 'رخش یادگارهای پنهان را از دور می‌بوید و آن‌ها درخشان‌تر دیده می‌شوند.', effect: { fragmentHint: 1 } },
  { id: 'neigh', name: 'خروش', unlockBond: 4, description: 'خروشِ رخش ۰٫۴ ثانیهٔ زودتر به خطرها هشدار می‌دهد.', effect: { warningSeconds: 0.4 } },
]);

export function getRakhshSkill(id, bond = 0) {
  const skill = RAKHSH_SKILLS.find((item) => item.id === id);
  if (!skill || bond < skill.unlockBond) return RAKHSH_SKILLS[0];
  return skill;
}

export function isRakhshSkillUnlocked(id, bond = 0) {
  const skill = RAKHSH_SKILLS.find((item) => item.id === id);
  return !!skill && bond >= skill.unlockBond;
}

/** Bond level for an XP amount (monotonic; never decreases). */
export function bondForXp(xp) {
  let level = 0;
  for (let i = 0; i < BOND_XP.length; i++) if (xp >= BOND_XP[i]) level = i;
  return level;
}

/** Adds XP to the rakhsh record; returns the number of levels gained. */
export function addBondXp(rakhsh, amount) {
  if (!rakhsh) return 0;
  const before = rakhsh.bond || 0;
  rakhsh.xp = Math.max(rakhsh.xp || 0, BOND_XP[before] || 0) + Math.max(0, amount);
  rakhsh.bond = bondForXp(rakhsh.xp);
  return rakhsh.bond - before;
}

/** Merge the numeric effects of a blessing and a rakhsh skill into one modifier bag. */
export function combineEffects(blessing, skill) {
  const out = { guardCharges: 0, warningSeconds: 0, comboWindow: 0, coinMultiplier: 1, thirstResistance: 0, windowBonus: 0, khanMagnet: 0, freeRevive: 0, safeLaneHint: 0, jumpBonus: 0, perfectBonus: 0, reveal: 0, aidBonus: 0, fragmentHint: 0, scorePerDodge: 0 };
  for (const src of [blessing?.effect, skill?.effect]) {
    if (!src) continue;
    for (const k of Object.keys(src)) {
      if (k === 'coinMultiplier') out.coinMultiplier *= src[k];
      else if (k === 'guardCharges' || k === 'freeRevive' || k === 'safeLaneHint' || k === 'reveal' || k === 'fragmentHint') out[k] = Math.max(out[k], src[k]);
      else out[k] += src[k];
    }
  }
  return out;
}
