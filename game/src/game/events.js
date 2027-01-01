/**
 * Campaign content for 2.3 (GAMEPLAY_2.3.md §3) — pure, seeded, unit-tested. The Game wires these to the world:
 * per-khan lengths, side objectives, environmental events (telegraphed, with their own audio cue), hidden
 * «یادگار» fragments, one narrative puzzle per khan and the «راه» choice at khan start.
 * No Three.js / DOM here: every function returns plain data or fills a reused command list.
 */
import { createSeededRandom } from './run-systems.js';

/** Ride length per khan (world units); the trial reserves the last ENC_LEN units. Rising 380 → 560. */
export const KHAN_LEN = Object.freeze([380, 410, 440, 470, 500, 530, 560]);
export const ENC_RESERVE = 150;
export const trialAt = (zone) => KHAN_LEN[Math.max(0, Math.min(6, zone | 0))] - ENC_RESERVE;

// ---------------------------------------------------------------- side objectives
/** One offered per khan (seeded). `type` is fed by game events (see progressSide). Rewards in coins. */
export const SIDE_OBJECTIVES = Object.freeze([
  [{ id: 'coins7', type: 'coins', name: 'سکه‌های بیشه', text: '۷ سکهٔ طلاییِ بیشه را جمع کن', target: 7, reward: 80, icon: 'coin' },
    { id: 'clean1', type: 'clean', name: 'تاختِ بی‌لغزش', text: 'تا نیمهٔ خان بی‌برخورد بمان', target: 1, reward: 100, icon: 'shield' },
    { id: 'jumps3', type: 'jumps', name: 'سه پرشِ دقیق', text: 'سه پرشِ دقیق پشت‌سرهم', target: 3, reward: 90, icon: 'up' }],
  [{ id: 'water3', type: 'water', name: 'قطره‌های چشمه', text: 'سه قطرهٔ راستین در راه بگیر', target: 3, reward: 80, icon: 'drop' },
    { id: 'nomirage', type: 'nomirage', name: 'سراب‌نشناس', text: 'تا آزمونِ خان، هیچ سرابی را نشناس', target: 1, reward: 110, icon: 'eye' },
    { id: 'clean2', type: 'clean', name: 'تاختِ بی‌لغزش', text: 'تا نیمهٔ خان بی‌برخورد بمان', target: 1, reward: 100, icon: 'shield' }],
  [{ id: 'dodge5', type: 'dodge', name: 'گذرِ پاک', text: '۵ گذرِ پاک از موانعِ شب', target: 5, reward: 90, icon: 'wind' },
    { id: 'frag3', type: 'fragments', name: 'یادگارِ شب', text: 'هر سه یادگارِ این خان را پیدا کن', target: 3, reward: 140, icon: 'star' },
    { id: 'coins9', type: 'coins', name: 'سکه‌های شب', text: '۹ سکه در تاریکی جمع کن', target: 9, reward: 90, icon: 'coin' }],
  [{ id: 'ducks3', type: 'ducks', name: 'خمِ بر گردنِ رخش', text: 'سه خم‌شدنِ دقیق پشت‌سرهم', target: 3, reward: 90, icon: 'down' },
    { id: 'coins8', type: 'coins', name: 'سکه‌های باغ', text: '۸ سکهٔ باغِ جادو را جمع کن', target: 8, reward: 80, icon: 'coin' },
    { id: 'clean3', type: 'clean', name: 'فریب‌ناپذیر', text: 'تا نیمهٔ خان بی‌برخورد بمان', target: 1, reward: 100, icon: 'shield' }],
  [{ id: 'dodge6', type: 'dodge', name: 'راهِ مرز', text: '۶ گذرِ پاک از موانعِ مرز', target: 6, reward: 90, icon: 'wind' },
    { id: 'jumps4', type: 'jumps', name: 'چهار پرشِ دقیق', text: 'چهار پرشِ دقیق پشت‌سرهم', target: 4, reward: 100, icon: 'up' },
    { id: 'frag3b', type: 'fragments', name: 'یادگارِ مرز', text: 'هر سه یادگارِ این خان را پیدا کن', target: 3, reward: 140, icon: 'star' }],
  [{ id: 'coins10', type: 'coins', name: 'غنیمتِ سپاه', text: '۱۰ سکه از اردوگاه جمع کن', target: 10, reward: 100, icon: 'coin' },
    { id: 'ducks4', type: 'ducks', name: 'خمِ بر گردنِ رخش', text: 'چهار خم‌شدنِ دقیق پشت‌سرهم', target: 4, reward: 100, icon: 'down' },
    { id: 'perfect1', type: 'perfect', name: 'ضربهٔ عالی', text: 'یک ضربهٔ عالی در نبرد بزن', target: 1, reward: 120, icon: 'target' }],
  [{ id: 'frag3c', type: 'fragments', name: 'یادگارِ غار', text: 'هر سه یادگارِ این خان را پیدا کن', target: 3, reward: 140, icon: 'star' },
    { id: 'torch3', type: 'torches', name: 'مشعل‌های غار', text: 'سه مشعل در غار روشن کن', target: 3, reward: 120, icon: 'flame' },
    { id: 'dodge6b', type: 'dodge', name: 'گذرِ پاک', text: '۶ گذرِ پاک از سنگ‌ها', target: 6, reward: 90, icon: 'wind' }],
]);

export function pickSideObjective(zone, seed) {
  const list = SIDE_OBJECTIVES[Math.max(0, Math.min(6, zone | 0))];
  const r = createSeededRandom((seed >>> 0) ^ ((zone + 1) * 7919))();
  return list[Math.floor(r * list.length)];
}

export function createSideState(def) { return { def, progress: 0, done: false, failed: false, streak: 0, resolved: false }; }

/**
 * Feed a game event into the side objective. ev.type: coin | jump | duck | dodge | stumble | water | mirage | window (grade)
 * | fragment | torch | mid (half the khan ridden) | trialEnd. Returns the state.
 */
export function progressSide(st, ev) {
  if (!st || st.done || st.failed) return st;
  const d = st.def, t = d.type;
  switch (t) {
    case 'coins': if (ev.type === 'coin') st.progress++; break;
    case 'water': if (ev.type === 'water') st.progress++; break;
    case 'fragments': if (ev.type === 'fragment') st.progress++; break;
    case 'torches': if (ev.type === 'torch') st.progress++; break;
    case 'dodge': if (ev.type === 'dodge') st.progress++; break;
    case 'clean': if (ev.type === 'stumble') st.failed = true; else if (ev.type === 'mid') st.done = true; break;
    case 'nomirage': if (ev.type === 'mirage') st.failed = true; else if (ev.type === 'trialEnd') st.done = true; break;
    case 'perfect': if (ev.type === 'window' && ev.grade === 'perfect') st.done = true; break;
    case 'jumps': case 'ducks': {
      const want = t === 'jumps' ? 'jump' : 'duck';
      if (ev.type === want) { st.streak++; st.progress = Math.max(st.progress, st.streak); } else if (ev.type === 'stumble') { st.streak = 0; if (st.progress < d.target) st.failed = true; }
      break;
    }
    default: break;
  }
  if (!st.failed && st.progress >= d.target) st.done = true;
  return st;
}

/** text for the HUD chip: «۳ / ۷» style progress, or done / lost */
export function sideLabel(st, faNum = (n) => String(n)) {
  if (!st) return '';
  if (st.done) return 'انجام شد';
  if (st.failed) return 'از دست رفت';
  return faNum(Math.min(st.progress, st.def.target)) + ' / ' + faNum(st.def.target);
}

// ---------------------------------------------------------------- environmental events
/** Per-khan environmental events. Each is telegraphed (2 s) then active for `dur` seconds. `cue` = audio cue name. */
export const ENV_EVENTS = Object.freeze({
  rockslide: { name: 'ریزشِ سنگ', cue: 'rock', dur: 5, color: '#c9b0e8', text: 'سنگ از کوه می‌ریزد — به مسیرِ باز برو' },
  sandstorm: { name: 'گردبادِ شن', cue: 'sand', dur: 8, color: '#e0c080', text: 'شن دید می‌گیرد — نشانه‌ها روشن‌تر می‌شوند' },
  firewhirl: { name: 'گردبادِ آتش', cue: 'fire', dur: 5, color: '#ff4a2a', text: 'گردبادِ آتش از راه می‌گذرد — از آن دوری کن' },
  spores: { name: 'غبارِ جادو', cue: 'spore', dur: 7, color: '#c77dff', text: 'غبارِ جادو دید را می‌گیرد — توهم بیشتر است' },
  banners: { name: 'دروازه‌های پرچم', cue: 'gate', dur: 6, color: '#ffd873', text: 'از دروازهٔ پرچم‌دار بگذر و سکه بگیر' },
  embers: { name: 'بارانِ اخگر', cue: 'ember', dur: 6, color: '#ff8a2a', text: 'اخگر می‌بارد — مسیرهای سرخ را خالی کن' },
  ice: { name: 'یخِ لغزنده', cue: 'ice', dur: 6, color: '#bfe6f7', text: 'یخ! رخش روی یخ می‌لغزد' },
});
/** which events a khan can roll (the khan's own weather / hazards) */
export const KHAN_EVENTS = Object.freeze([['rockslide'], ['sandstorm'], ['rockslide', 'firewhirl'], ['spores'], ['banners'], ['embers'], ['ice', 'rockslide']]);

/** Pick the khan's events (seeded): one, or two when `extra` (the «راهِ زر» choice). Returns [{ kind, at }] with `at` = ride fraction. */
export function planEvents(zone, seed, extra = false) {
  const r = createSeededRandom((seed >>> 0) ^ ((zone + 3) * 104729) ^ (extra ? 911 : 0));
  const pool = KHAN_EVENTS[Math.max(0, Math.min(6, zone | 0))];
  const n = extra ? 2 : (r() < 0.55 ? 1 : 2);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ kind: pool[Math.floor(r() * pool.length)], at: 0.3 + r() * 0.5 - (i ? 0.25 : 0) });
  out.sort((a, b) => a.at - b.at);
  return out;
}

export function createEvent(kind, seed) {
  const r = createSeededRandom((seed >>> 0) ^ kind.length * 31337);
  return { kind, def: ENV_EVENTS[kind], t: 0, phase: 'telegraph', next: 0, lane: Math.floor(r() * 3), dir: r() < 0.5 ? -1 : 1, sub: 0, seq: 0 };
}

const CMDS = []; // reused command list (no per-frame allocations)
/**
 * Advance an event by dt. Returns the list of commands for this frame:
 *  { cmd: 'telegraph', lanes, safe, ttl, kind } · { cmd: 'spawn', kind, lane, vz, vx } · { cmd: 'haze', amount } ·
 *  { cmd: 'slide', on } · { cmd: 'bonus', seconds } · { cmd: 'banner' } · { cmd: 'gates', lane } · { cmd: 'end' }
 */
export function tickEvent(ev, dt, rnd = Math.random) {
  CMDS.length = 0;
  if (!ev || ev.phase === 'done') return CMDS;
  ev.t += dt;
  const def = ev.def;
  if (ev.phase === 'telegraph') {
    if (ev.t >= 0 && !ev.seq) { ev.seq = 1; CMDS.push({ cmd: 'banner' }); }
    if (ev.t >= 0.4 && ev.sub === 0) {
      ev.sub = 1;
      if (ev.kind === 'rockslide' || ev.kind === 'embers') { const safe = Math.floor(rnd() * 3); CMDS.push({ cmd: 'telegraph', lanes: [0, 1, 2].filter((l) => l !== safe), safe, ttl: 1.8, kind: ev.kind }); }
      else if (ev.kind === 'firewhirl') { CMDS.push({ cmd: 'telegraph', lanes: [ev.lane], safe: null, ttl: 1.8, kind: ev.kind }); }
      else if (ev.kind === 'sandstorm' || ev.kind === 'spores') CMDS.push({ cmd: 'haze', amount: ev.kind === 'sandstorm' ? 0.55 : 0.45 });
      else if (ev.kind === 'ice') CMDS.push({ cmd: 'telegraph', lanes: [0, 1, 2], safe: null, ttl: 1.8, kind: ev.kind });
      else if (ev.kind === 'banners') { const lane = ev.lane; CMDS.push({ cmd: 'telegraph', lanes: [0, 1, 2].filter((l) => l !== lane), safe: lane, ttl: 1.8, kind: ev.kind }); }
    }
    if (ev.t >= 2.0) { ev.phase = 'active'; ev.t = 0; ev.next = 0; }
    return CMDS;
  }
  // active
  ev.next -= dt;
  switch (ev.kind) {
    // boulders / embers roll with the road (vz ≤ 2) and the game places them in a lane that is clear around their arrival:
    // they never overtake regular traffic, so no lane ever asks for two jumps in a row. The lane rings ~1.4 s before contact.
    case 'rockslide': if (ev.next <= 0) { ev.next = 1.0; CMDS.push({ cmd: 'spawn', kind: 'boulder', lane: Math.floor(rnd() * 3), vz: 2 }); } break;
    case 'embers': if (ev.next <= 0) { ev.next = 1.1; CMDS.push({ cmd: 'spawn', kind: 'ember', lane: Math.floor(rnd() * 3), vz: 0 }); } break;
    // the fire column crosses lanes, so it rolls with the traffic (vz 0) and the game only spawns it into a gap that is
    // clear in every lane (game.js roadClear): it can never close the open lane of a traffic row
    case 'firewhirl': if (ev.next <= 0) { ev.next = 9; CMDS.push({ cmd: 'spawn', kind: 'firewhirl', lane: ev.lane, vz: 0, vx: ev.dir * 1.6 }); } break;
    case 'sandstorm': if (ev.next <= 0) { ev.next = 9; CMDS.push({ cmd: 'bonus', seconds: 0.4 }); } break;
    case 'spores': if (ev.next <= 0) { ev.next = 2.2; const lane = Math.floor(rnd() * 3); CMDS.push({ cmd: 'spawn', kind: 'ghost', lane, vz: 0 }); } break;
    case 'banners': if (ev.next <= 0) { ev.next = 9; CMDS.push({ cmd: 'gates', lane: ev.lane }); } break;
    case 'ice': if (ev.next <= 0) { ev.next = 9; CMDS.push({ cmd: 'slide', on: true }); } break;
    default: break;
  }
  if (ev.t >= def.dur) { ev.phase = 'done'; if (ev.kind === 'sandstorm' || ev.kind === 'spores') CMDS.push({ cmd: 'haze', amount: 0 }); if (ev.kind === 'ice') CMDS.push({ cmd: 'slide', on: false }); CMDS.push({ cmd: 'end' }); }
  return CMDS;
}

// ---------------------------------------------------------------- fragments
/** 3 hidden «یادگار» per khan: { index, lane, at (ride fraction), high (needs a jump) } — seeded. */
export function planFragments(zone, seed) {
  const r = createSeededRandom((seed >>> 0) ^ ((zone + 7) * 2654435761));
  return [0, 1, 2].map((i) => ({ index: i, lane: Math.floor(r() * 3), at: 0.16 + i * 0.28 + r() * 0.08, high: i === 2 }));
}
export const fragmentKey = (zone, i) => 'k' + zone + '-' + i;
export const fragmentCount = (save, zone) => [0, 1, 2].filter((i) => save?.fragments?.[fragmentKey(zone, i)]).length;
export const totalFragments = (save) => save?.fragments ? Object.keys(save.fragments).filter((k) => save.fragments[k]).length : 0;

// ---------------------------------------------------------------- narrative puzzles
/** One per khan. type: 'order' (ride the marked spots in order) · 'pick' (choose the real one of three) · 'tap' (timed taps on a cue). */
export const PUZZLES = Object.freeze([
  { zone: 0, type: 'order', name: 'آتشِ شکار', text: 'سه هیزمِ خشک را به ترتیب روشن کن', reward: 80, icon: 'flame', spot: 'ember' },
  { zone: 1, type: 'order', name: 'راهِ میش', text: 'از مسیرهای نشانه‌دار، به ترتیب، بگذر', reward: 80, icon: 'star', spot: 'shade' },
  { zone: 2, type: 'tap', name: 'سه خروشِ رخش', text: 'با هر خروشِ رخش بی‌درنگ لمس کن', reward: 90, icon: 'horse', taps: 3 },
  { zone: 3, type: 'pick', name: 'جامِ راستین', text: 'جامِ راستین را برگزین — جامِ جادو بنفش است', reward: 90, icon: 'cup' },
  { zone: 4, type: 'order', name: 'راهِ پرچم‌ها', text: 'از دروازه‌های پرچم‌دار به ترتیب بگذر', reward: 90, icon: 'flag', spot: 'gate' },
  { zone: 5, type: 'tap', name: 'نعرهٔ رستم', text: 'در لحظهٔ نعره لمس کن تا دیده‌بانان بگریزند', reward: 90, icon: 'sword', taps: 3 },
  { zone: 6, type: 'order', name: 'مشعل‌های غار', text: 'سه آتشدان را به ترتیب روشن کن', reward: 100, icon: 'flame', spot: 'torch' },
]);

export function createPuzzle(zone, seed) {
  const def = PUZZLES[Math.max(0, Math.min(6, zone | 0))];
  const r = createSeededRandom((seed >>> 0) ^ ((zone + 11) * 40503));
  const pz = { def, zone, state: 'idle', step: 0, target: def.type === 'tap' ? def.taps : def.type === 'pick' ? 1 : 3, seq: [], real: 0, t: 0, next: 0 };
  if (def.type === 'order') { let lane = Math.floor(r() * 3); for (let i = 0; i < 3; i++) { pz.seq.push(lane); const opts = [lane - 1, lane, lane + 1].filter((l) => l >= 0 && l <= 2); lane = opts[Math.floor(r() * opts.length)]; } }
  else if (def.type === 'pick') pz.real = Math.floor(r() * 3);
  return pz;
}

/**
 * Puzzle progress from a game event: { type: 'spot', index } (rode over spot #index) · { type: 'pick', real } ·
 * { type: 'tap', grade }. Returns 'progress' | 'done' | 'failed' | ''.
 */
export function puzzleProgress(pz, ev) {
  if (!pz || pz.state === 'done' || pz.state === 'failed') return '';
  if (ev.type === 'spot') {
    if (pz.def.type !== 'order') return '';
    if (ev.index === pz.step) { pz.step++; if (pz.step >= pz.target) { pz.state = 'done'; return 'done'; } return 'progress'; }
    pz.state = 'failed'; return 'failed';
  }
  if (ev.type === 'pick') {
    if (pz.def.type !== 'pick') return '';
    if (ev.real) { pz.state = 'done'; return 'done'; }
    pz.state = 'failed'; return 'failed';
  }
  if (ev.type === 'tap') {
    if (pz.def.type !== 'tap') return '';
    if (ev.grade === 'miss') { pz.state = 'failed'; return 'failed'; }
    pz.step++; if (pz.step >= pz.target) { pz.state = 'done'; return 'done'; } return 'progress';
  }
  return '';
}

// ---------------------------------------------------------------- the «راه» choice at khan start
export const PATH_CHOICE = Object.freeze([
  { id: 'gold', name: 'راهِ زر', desc: 'سکه‌ها ۴۰٪ بیشتر — خطرِ تازه‌ای در راه است', icon: 'coin' },
  { id: 'safe', name: 'راهِ امن', desc: 'نشانه‌ها زودتر می‌آیند؛ یادگارها روشن‌ترند', icon: 'shield' },
]);
export const PATH_EFFECTS = Object.freeze({ gold: { coinMultiplier: 1.4, extraEvent: true }, safe: { warningSeconds: 0.4, reveal: true } });

/** Ride schedule of a khan: where the puzzle and the mid-khan mark fall (fractions of the ride). */
export const RIDE_MARKS = Object.freeze({ puzzle: 0.42, mid: 0.5 });
