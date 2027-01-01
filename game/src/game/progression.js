// Meta progression: upgrades, missions (daily + journey), achievements, daily rewards, codex.
import { KHAN_ORD } from '../world/zones.js';
import { faNum } from '../core/util.js';

/** Rostam's upgrades (رستم‌نامه). `desc(level)` = plain-Persian value at that level (2.3: every upgrade states its exact value). */
export const UPGRADES = {
  feather: { name: 'پر سیمرغ', desc: 'مدت پرواز را افزایش می‌دهد', max: 3, costs: [300, 800, 1800], value: (lv) => faNum(6 + lv) + ' ثانیه پرواز' },
  mace: { name: 'گرز گاوسر', desc: 'مدت شکست‌ناپذیری را افزایش می‌دهد', max: 3, costs: [300, 800, 1800], value: (lv) => faNum(5 + lv) + ' ثانیه شکست‌ناپذیری و درهم‌کوبیدن موانع' },
  magnet: { name: 'جام جم', desc: 'مدت جذب سکه را افزایش می‌دهد', max: 3, costs: [250, 700, 1500], value: (lv) => faNum(8 + lv * 2) + ' ثانیه جذب سکه‌های اطراف' },
  headstart: { name: 'تیزش تاخت', desc: 'در آغاز سفر، چند ثانیه شکست‌ناپذیر می‌شوید', max: 3, costs: [400, 1000, 2200], value: (lv) => 'نخستین ' + faNum(Math.round(3 + lv * 2.5)) + ' ثانیهٔ سفر بی‌خطر است' },
  life: { name: 'جانِ رستم', desc: 'یک بار در هر سفر، پس از زمین خوردن برمی‌خیزید', max: 2, costs: [1500, 4000], value: (lv) => lv ? faNum(lv) + ' بار در هر سفر، پس از زمین‌خوردن برمی‌خیزید' : 'بدون برخاستنِ خودکار' },
  coinmul: { name: 'گنجینهٔ زر', desc: 'ارزش هر سکه را افزایش می‌دهد', max: 3, costs: [500, 1200, 2500], value: (lv) => '+' + faNum(lv * 10) + '٪ سکه در پایان هر سفر' },
};
export const upgradeDesc = (key, lv) => { const u = UPGRADES[key]; if (!u) return ''; const now = u.value(lv), next = lv < u.max ? u.value(lv + 1) : ''; return u.desc + ' — اکنون: ' + now + (next ? ' · بعدی: ' + next : ' · کامل'); };

/** Permanent perks of the seven treasury relics (2.3): additive, described on the relic (shown in the results feed; the
 *  codex card belongs to the content stream). Keys = treasure ids granted by the trials. */
export const RELIC_PERKS = Object.freeze({
  relic_lion: { desc: '+۵٪ سکه برای همیشه', coinMultiplier: 0.05 },
  relic_spring: { desc: 'گرما ۱۰٪ کمتر', thirstResistance: 0.10 },
  relic_dragon: { desc: 'پنجرهٔ ضدحمله ۰٫۱ ثانیه بلندتر', windowBonus: 0.1 },
  relic_witch: { desc: '+۵٪ سکه برای همیشه', coinMultiplier: 0.05 },
  relic_olad: { desc: 'پنجرهٔ کمند ۰٫۱ ثانیه بلندتر', captureBonus: 0.1 },
  relic_arjang: { desc: '+۱۰ امتیاز برای هر گذرِ پاک', scorePerDodge: 10 },
  relic_div: { desc: '+۵٪ سکه برای همیشه', coinMultiplier: 0.05 },
});
/** Sum of the perks of every relic the player owns; missing keys default to 0 / 1. */
export function relicEffects(treasure = []) {
  const out = { coinMultiplier: 1, thirstResistance: 0, windowBonus: 0, captureBonus: 0, scorePerDodge: 0 };
  for (const id of treasure || []) { const p = RELIC_PERKS[id]; if (!p) continue; if (p.coinMultiplier) out.coinMultiplier += p.coinMultiplier; for (const k of ['thirstResistance', 'windowBonus', 'captureBonus', 'scorePerDodge']) if (p[k]) out[k] += p[k]; }
  return out;
}
export const upgradeCost = (s, key) => { const lv = s.upgrades[key]; return lv >= UPGRADES[key].max ? null : UPGRADES[key].costs[lv]; };
export const upgradeValue = (s, key) => {
  const lv = s.upgrades[key] || 0;
  switch (key) {
    case 'feather': return 6 + lv;
    case 'mace': return 5 + lv;
    case 'magnet': return 8 + lv * 2;
    case 'headstart': return 3 + lv * 2.5;
    case 'life': return lv;
    case 'coinmul': return 1 + lv * 0.1;
    default: return 0;
  }
};

// ---------------- missions
export const DAILY_POOL = [
  { id: 'd_coins', text: '۱۵۰ سکه جمع کنید', metric: 'coins', target: 150, reward: 120 },
  { id: 'd_jump', text: '۴۰ بار بپرید', metric: 'jumps', target: 40, reward: 100 },
  { id: 'd_duck', text: '۳۰ بار بر گردن رخش خم شوید', metric: 'ducks', target: 30, reward: 100 },
  { id: 'd_dist', text: 'در مجموع ۲٬۰۰۰ متر بروید', metric: 'dist', target: 2000, reward: 150 },
  { id: 'd_khan', text: 'به خان سوم یا دورتر برسید', metric: 'khan', target: 3, reward: 180, single: true },
  { id: 'd_power', text: '۵ نیروی جادویی بگیرید', metric: 'powerups', target: 5, reward: 120 },
  { id: 'd_smash', text: '۱۵ مانع را درهم بکوبید', metric: 'smashed', target: 15, reward: 120 },
  { id: 'd_run', text: '۵ سفر انجام دهید', metric: 'runs', target: 5, reward: 100 },
  { id: 'd_score', text: 'در یک سفر ۳٬۰۰۰ امتیاز بگیرید', metric: 'bestScore', target: 3000, reward: 200, single: true },
  // ---- 2.3: the new systems
  { id: 'd_frag', text: '۵ یادگارِ پنهان بیابید', metric: 'fragments', target: 5, reward: 120 },
  { id: 'd_side', text: '۲ هدفِ جانبی کامل کنید', metric: 'sideObjectives', target: 2, reward: 140 },
  { id: 'd_puzzle', text: 'یک معما بگشایید', metric: 'puzzles', target: 1, reward: 100 },
];
export const JOURNEY = [
  { text: 'نخستین سفر را آغاز کنید', metric: 'runs', target: 1, reward: 100 },
  { text: 'به خان دوم برسید', metric: 'khan', target: 2, reward: 150 },
  { text: '۵۰ سکه در یک سفر جمع کنید', metric: 'coinsSingle', target: 50, reward: 150 },
  { text: 'شیر بیشه را سه بار شکست دهید', metric: 'boss0', target: 3, reward: 250 },
  { text: 'به خان چهارم برسید', metric: 'khan', target: 4, reward: 250 },
  { text: '۳ بار با پر سیمرغ پرواز کنید', metric: 'feathers', target: 3, reward: 200 },
  { text: 'اژدها را دو بار شکست دهید', metric: 'boss2', target: 2, reward: 300 },
  { text: 'در مجموع ۱٬۰۰۰ سکه جمع کنید', metric: 'coins', target: 1000, reward: 350 },
  { text: 'به خان ششم برسید', metric: 'khan', target: 6, reward: 400 },
  { text: 'جادوگر را سه بار درهم کنید', metric: 'boss3', target: 3, reward: 400 },
  { text: 'در یک سفر ۵٬۰۰۰ امتیاز بگیرید', metric: 'bestScore', target: 5000, reward: 500 },
  { text: 'ارژنگ دیو را شکست دهید', metric: 'boss5', target: 1, reward: 500 },
  { text: 'در مجموع ۱۰٬۰۰۰ متر بروید', metric: 'dist', target: 10000, reward: 600 },
  { text: 'سپید دیو را شکست دهید و مازندران را آزاد کنید', metric: 'victories', target: 1, reward: 1000 },
  { text: 'هر هفت خان را در یک سفر فتح کنید', metric: 'khan', target: 7, reward: 1200 },
  { text: '۲۰ نیروی جادویی بگیرید', metric: 'powerups', target: 20, reward: 500 },
  { text: '۵ بار پیروز شوید', metric: 'victories', target: 5, reward: 1500 },
  { text: 'نخستین نیروی رستم‌نامه را به بیشینه برسانید', metric: 'maxedUpgrade', target: 1, reward: 600 },
  { text: 'در مجموع ۵٬۰۰۰ سکه جمع کنید', metric: 'coins', target: 5000, reward: 1500 },
  { text: 'دو بار مازندران را در یک سفر آزاد کنید', metric: 'laps', target: 2, reward: 2000, single: true },
  { text: '۵۰ بار مانع را درهم بکوبید', metric: 'smashed', target: 50, reward: 800 },
  // ---- 2.3: fragments, side objectives, puzzles
  { text: 'نخستین یادگارِ پنهان را بیابید', metric: 'fragments', target: 1, reward: 150 },
  { text: '۵ هدفِ جانبی کامل کنید', metric: 'sideObjectives', target: 5, reward: 500 },
  { text: '۷ یادگارِ پنهان بیابید', metric: 'fragments', target: 7, reward: 600 },
  { text: '۳ معما بگشایید', metric: 'puzzles', target: 3, reward: 600 },
  { text: 'هر هفت معمای راه را یک‌بار بگشایید', metric: 'puzzles', target: 7, reward: 1200 },
  { text: '۱۲ یادگارِ پنهان بیابید', metric: 'fragments', target: 12, reward: 1500 },
  { text: '۱۵ هدفِ جانبی کامل کنید', metric: 'sideObjectives', target: 15, reward: 1500 },
];

export const ACHIEVEMENTS = [
  { id: 'a_first', name: 'نخستین گام', desc: 'نخستین سفر را آغاز کنید', metric: 'runs', target: 1, gems: 1 },
  { id: 'a_1000', name: 'تاخت بلند', desc: 'در یک سفر ۱٬۰۰۰ متر بروید', metric: 'bestDist', target: 1000, gems: 1 },
  { id: 'a_3000', name: 'سوارِ راه', desc: 'در یک سفر ۳٬۰۰۰ متر بروید', metric: 'bestDist', target: 3000, gems: 2 },
  { id: 'a_coins500', name: 'گنجِ کوچک', desc: 'در مجموع ۵۰۰ سکه جمع کنید', metric: 'coins', target: 500, gems: 1 },
  { id: 'a_coins5000', name: 'گنجینهٔ زر', desc: 'در مجموع ۵٬۰۰۰ سکه جمع کنید', metric: 'coins', target: 5000, gems: 3 },
  { id: 'a_fly10', name: 'پرِ سیمرغ', desc: '۱۰ بار پرواز کنید', metric: 'feathers', target: 10, gems: 1 },
  { id: 'a_smash50', name: 'گرز گاوسر', desc: '۵۰ مانع را درهم بکوبید', metric: 'smashed', target: 50, gems: 1 },
  { id: 'a_khan7', name: 'هفت‌خان', desc: 'هر هفت خان را در یک سفر فتح کنید', metric: 'khan', target: 7, gems: 3 },
  { id: 'a_boss_lion', name: 'شیرکش', desc: 'شیر بیشه را شکست دهید', metric: 'boss0', target: 1, gems: 1 },
  { id: 'a_boss_dragon', name: 'اژدهاکش', desc: 'اژدها را شکست دهید', metric: 'boss2', target: 1, gems: 1 },
  { id: 'a_boss_witch', name: 'جادوکش', desc: 'زن جادو را شکست دهید', metric: 'boss3', target: 1, gems: 1 },
  { id: 'a_boss_arjang', name: 'سپاه‌شکن', desc: 'ارژنگ دیو را شکست دهید', metric: 'boss5', target: 1, gems: 1 },
  { id: 'a_victory', name: 'مازندران آزاد شد', desc: 'سپید دیو را شکست دهید', metric: 'victories', target: 1, gems: 5 },
  { id: 'a_victory3', name: 'رستمِ رستان', desc: 'سه بار پیروز شوید', metric: 'victories', target: 3, gems: 5 },
  { id: 'a_duck100', name: 'خمِ بر گردن رخش', desc: '۱۰۰ بار خم شوید', metric: 'ducks', target: 100, gems: 1 },
  { id: 'a_streak7', name: 'هفت‌روزه', desc: '۷ روز پیاپی جایزه بگیرید', metric: 'streak', target: 7, gems: 3 },
];

export const DAILY_REWARDS = [
  { coins: 50 }, { coins: 80 }, { coins: 120, gems: 1 }, { coins: 160 }, { coins: 220, gems: 1 }, { coins: 300 }, { coins: 500, gems: 3 },
];

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

export function ensureMissions(s) {
  const dk = dayKey();
  if (s.missions.dayKey !== dk) {
    // rotate daily missions deterministically by date
    const seed = parseInt(dk.replace(/-/g, ''), 10);
    const r = (i) => { const x = Math.sin(seed * (i + 1) * 9301 + 49297) * 233280; return x - Math.floor(x); };
    const pool = [...DAILY_POOL]; const picked = [];
    for (let i = 0; i < 3 && pool.length; i++) picked.push(pool.splice(Math.floor(r(i) * pool.length), 1)[0]);
    s.missions.dayKey = dk;
    s.missions.daily = picked.map((m) => ({ id: m.id, p: 0, claimed: false }));
  }
  if (!s.missions.journey.length) s.missions.journey = [{ idx: 0, p: 0, claimed: false }];
}

/** Apply run metrics to missions & achievements; returns list of newly completed items for the UI */
export function applyRunMetrics(s, m) {
  ensureMissions(s);
  const done = [];
  for (const d of s.missions.daily) {
    const def = DAILY_POOL.find((x) => x.id === d.id); if (!def || d.claimed) continue;
    const add = def.single ? (m[def.metric] || 0) : (m[def.metric] || 0);
    if (def.single) d.p = Math.max(d.p, add); else d.p += add;
    if (d.p >= def.target && !d.doneShown) { d.doneShown = true; done.push({ kind: 'daily', def }); }
  }
  const j = s.missions.journey[s.missions.journey.length - 1];
  const jdef = JOURNEY[j.idx];
  if (jdef && !j.claimed) {
    if (jdef.single || ['khan', 'bestScore', 'coinsSingle', 'laps'].includes(jdef.metric)) j.p = Math.max(j.p, m[jdef.metric] || 0); else j.p += m[jdef.metric] || 0;
    if (j.p >= jdef.target && !j.doneShown) { j.doneShown = true; done.push({ kind: 'journey', def: jdef }); }
  }
  return done;
}

export function claimMission(s, kind, idx) {
  if (kind === 'daily') {
    const d = s.missions.daily[idx];
    if (!d) return 0;
    const def = DAILY_POOL.find((x) => x.id === d.id);
    if (!def || d.claimed || d.p < def.target) return 0;
    d.claimed = true; s.wallet.coins += def.reward; return def.reward;
  }
  const j = s.missions.journey[s.missions.journey.length - 1];
  if (!j) return 0;
  const def = JOURNEY[j.idx];
  if (!def || j.claimed || j.p < def.target) return 0;
  j.claimed = true; s.wallet.coins += def.reward;
  if (j.idx + 1 < JOURNEY.length) s.missions.journey.push({ idx: j.idx + 1, p: 0, claimed: false });
  return def.reward;
}

/** Claim the one finalization slot for a logical run, including runs continued after one revive. */
export function claimRunFinalization(run) {
  if (!run || run.finalized) return false;
  run.finalized = true;
  return true;
}

/** Count a run once, at its terminal result screen rather than when Start is pressed. */
export function recordRunCompletion(s) {
  s.records.runs = (s.records.runs || 0) + 1;
  s.stats.runs = (s.stats.runs || 0) + 1;
  return s.stats.runs;
}

/** cumulative stats → achievements; returns newly unlocked ids */
export function checkAchievements(s) {
  const st = s.stats, rec = s.records;
  const metrics = { ...st, bestDist: rec.bestDist, bestScore: rec.best, khan: rec.khanBest, victories: rec.victories, streak: s.daily.streak, boss0: st.boss0 || 0, boss1: st.boss1 || 0, boss2: st.boss2 || 0, boss3: st.boss3 || 0, boss4: st.boss4 || 0, boss5: st.boss5 || 0, boss6: st.boss6 || 0 };
  const won = [];
  for (const a of ACHIEVEMENTS) if (!s.achievements[a.id] && (metrics[a.metric] || 0) >= a.target) { s.achievements[a.id] = true; s.wallet.gems += a.gems; won.push(a); }
  return won;
}

/** daily login reward; returns the reward or null if already claimed today */
export function claimDaily(s) {
  const dk = dayKey();
  if (s.daily.lastClaim === dk) return null;
  s.daily.streak = s.daily.lastClaim === yesterdayKey() ? s.daily.streak + 1 : 1;
  s.daily.lastClaim = dk;
  const r = DAILY_REWARDS[(s.daily.streak - 1) % 7];
  s.wallet.coins += r.coins; s.wallet.gems += r.gems || 0;
  return { ...r, streak: s.daily.streak };
}

export const khanLabel = (k) => 'خان ' + KHAN_ORD[k % 7];

// ---------------- campaign (PRD §4.1: checkpoint per khan; completion requires the khan's trial)
export const KHAN_COUNT = 7;
export const khanState = (save, zone) => (save.campaign.cleared[zone] ? 'cleared' : zone < save.campaign.unlocked ? 'open' : 'locked');

/** Apply the outcome of a khan to the campaign record. Returns { unlockedNow: boolean }. */
export function applyCampaignResult(save, zone, won) {
  const c = save.campaign;
  if (!Array.isArray(c.cleared) || c.cleared.length !== KHAN_COUNT) c.cleared = Array.from({ length: KHAN_COUNT }, () => false);
  c.bestKhan = Math.max(c.bestKhan || 0, zone + 1);
  if (!won) return { unlockedNow: false };
  c.cleared[zone] = true;
  // the next khan unlocks only when every earlier khan is cleared (the campaign is a chain)
  const chainIntact = c.cleared.slice(0, zone).every(Boolean);
  const next = chainIntact ? Math.min(KHAN_COUNT, zone + 2) : c.unlocked || 1;
  const unlockedNow = next > (c.unlocked || 1);
  c.unlocked = Math.max(c.unlocked || 1, next);
  return { unlockedNow };
}

export const campaignComplete = (save) => save.campaign.cleared.every(Boolean);

// ---------------- result summary (PRD §7: score, distance, khan, cause of death, best combo, precise actions, next goal)
export const DEATH_CAUSES = Object.freeze({
  lion: { title: 'شیرِ بیشه تو را گرفت', tip: 'نشانهٔ رخش را بخوان: مسیری که هشدار می‌دهد را خالی بگذار.' },
  thirst: { title: 'تشنگی بر تو چیره شد', tip: 'گرما را با قطره‌های راستینِ چشمه کم کن؛ سرابِ لرزان را نگیر.' },
  dragon: { title: 'آتشِ اژدها تو را گرفت', tip: 'پس از هر گذرِ پاک، پنجرهٔ ضدحمله کوتاه است — بی‌درنگ لمس کن.' },
  witch: { title: 'جادو تو را فریفت', tip: 'توهم سایه ندارد و بنفش می‌تپد؛ از میان همان یکی بگذر.' },
  olad: { title: 'کمند اولاد تو را گرفت', tip: 'کمندِ پایین را با پرش و کمندِ بالا را با خم‌شدن رد کن.' },
  arjang: { title: 'سپاه ارژنگ تو را درهم کوفت', tip: 'همیشه یک مسیر باز می‌ماند؛ از همان مسیر بگذر و در خستگی ارژنگ بزن.' },
  div: { title: 'سپید دیو تو را گرفت', tip: 'گرز گاوسر را بگیر و هنگام بازشدن پنجره، ضربهٔ نهایی را بزن.' },
  boss: { title: 'آزمون این خان کامل نشد', tip: 'زمان آزمون محدود است؛ هر بار که نشانه را بهتر بخوانی، یک گام به پیروزی نزدیک‌تری.' },
  obstacle: { title: 'رخش بر زمین افتاد', tip: 'برای عبورِ پاک از موانع، پرش و خم‌شدن را در لحظهٔ درست انجام بده.' },
  stumble: { title: 'سپید دیو به رخش رسید', tip: 'دو شکستِ پیاپی، فاصله را از بین می‌برد؛ پس از اولین لغزش، محکم‌تر بمان.' },
  quit: { title: 'سفر نیمه‌کاره ماند', tip: '' },
  timeout: { title: 'زمان آزمون به سر آمد', tip: 'سریع‌تر تصمیم بگیر؛ آزمون هر خان زمانِ محدودی دارد.' },
});

export const deathCause = (key) => DEATH_CAUSES[key] || DEATH_CAUSES.obstacle;

/** One clear suggestion for the next run, derived from the player's actual progress. */
export function suggestNext(save, run = {}) {
  const j = save.missions.journey[save.missions.journey.length - 1];
  const jdef = j ? JOURNEY[j.idx] : null;
  const c = save.campaign;
  if (c && !c.cleared.every(Boolean)) {
    const nextZone = c.cleared.findIndex((v) => !v);
    if (nextZone >= 0 && nextZone < c.unlocked) return { kind: 'campaign', text: 'کمپین: خان ' + KHAN_ORD[nextZone] + ' را فتح کن' };
  }
  if (jdef && j.p < jdef.target) return { kind: 'mission', text: 'سفرنامه: ' + jdef.text };
  const upgradable = Object.keys(UPGRADES).find((k) => upgradeCost(save, k) !== null);
  if (upgradable) return { kind: 'upgrade', text: 'رستم‌نامه: «' + UPGRADES[upgradable].name + '» را ارتقا بده' };
  if (c && c.unlocked < KHAN_COUNT) return { kind: 'campaign', text: 'به خان ' + KHAN_ORD[c.unlocked] + ' برس' };
  return { kind: 'endless', text: 'در حالت بی‌پایان رکوردت را بشکن' };
}
