// Suites: a run-wide random { maqam, tonic register, tempo, meter per zone, accompaniment style, drum variants }
// combined with the musical contexts of 2.3: the seven khan ride moods (zone 0..6), the menu, the codex and the end
// scenes, the boss colours (one per boss) and the encounter-ramp plan. Pure: no Web Audio.
import { MAQAMS, REGISTER } from './maqam.js';
import { METER_IDS, BASS_LOOPS, CHORD_TYPES } from './rhythm.js';

export const MUSIC_STYLES = [
  { id: 'random', label: 'تصادفی — هر سفر یک سوئیت تازه' },
  { id: 'epic', label: 'حماسی' },
  { id: 'calm', label: 'آرام' },
];
export const STYLE_IDS = MUSIC_STYLES.map((s) => s.id);
export const normalizeStyle = (id) => (STYLE_IDS.includes(id) ? id : 'random');

// per-style bias on maqam tags and musical parameters
const STYLE_BIAS = {
  random: { tags: {}, tempo: 1, energy: 0, drums: 1, pad: 1, density: 0, brass: 0 },
  epic: { tags: { heroic: 1.9, epic: 1.6, war: 1.8, golden: 1.4, dark: 1.1 }, tempo: 1.06, energy: 0.18, drums: 1.2, pad: 1.1, density: 0.05, brass: 0.2 },
  calm: { tags: { mystic: 1.5, sad: 1.4, warm: 1.3, pastoral: 1.4, desert: 1.2 }, tempo: 0.94, energy: -0.18, drums: 0.6, pad: 1.25, density: -0.12, brass: -0.1 },
};

// The seven khan ride moods (zone index 0..6). Levels are relative gains inside the layer. 2.3 changes: softer and
// sparser percussion on the ride (the heavy patterns belong to the boss layer), a hoof canter bed in every ride but
// the desert walk, longer rests, no continuous sixteenth figures, and tempos that keep the eighth pulse at
// ≈ 2.4–3.3 Hz so the music and Rakhsh's gallop agree (khan 6 is deliberately faster: the war camp charges).
//   accompMode: arp (arpeggios over the modal chord) | sparse (one long note per pulse) | ostinato (eighth figure) | pinch (dyads on pulses) | none
//   bassMode: pulse (eighths on the root) | long (one note per bar) | none
const ORN = (trill, tahrir, slide, run, leap, hold) => ({ trill, tahrir, slide, run, leap, hold });
export const ZONE_MOODS = [
  { // 1 بیشهٔ شیر — pastoral dawn: ney melody, santur arpeggios, soft def over the canter
    id: 'lion', name: 'بیشهٔ شیر', ist: 0, register: 1, meters: ['6/8', '6/8', '2/4'], bpm: [72, 84], tempo: 1,
    lead: ['ney', 'ney', 'santur'], leadLevel: 1.0, accomp: 'arp', accompLevel: 0.46, pad: 'strings', padLevel: 0.3,
    drone: 0, bass: 0, bassMode: 'none', brass: 0, celesta: 0, harp: 0.14, drums: [{ kind: 'hoof', level: 0.32 }, { kind: 'def', level: 0.34, sparse: true }],
    density: 0.45, energy: 0.3, lilt: 0.8, rest: 0.42, rangeLow: 3, rangeHigh: 8, orn: ORN(0.22, 0.35, 0.45, 0.1, 0.25, 0.4), send: 1,
  },
  { // 2 کویرِ تشنگی — hot, sparse, wide: low drone, distant ney wails, a slow soft tombak (a walk, no canter)
    id: 'desert', name: 'کویرِ تشنگی', ist: 2, register: 1, meters: ['10/8', '4/4', '4/4'], bpm: [56, 66], tempo: 1,
    lead: ['ney', 'ney', 'ney'], leadLevel: 1.0, accomp: 'sparse', accompLevel: 0.34, pad: 'strings', padLevel: 0.38,
    drone: 0.5, bass: 0, bassMode: 'none', brass: 0, celesta: 0.06, harp: 0, drums: [{ kind: 'tombak', level: 0.3, sparse: true }, { kind: 'hoof', level: 0 }],
    density: 0.28, energy: 0.15, lilt: 0.5, rest: 0.55, rangeLow: 3, rangeHigh: 7, orn: ORN(0.1, 0.4, 0.7, 0.04, 0.25, 0.6), send: 1.1,
  },
  { // 3 شبِ اژدها — tense: low strings, pulsing bass, light toms over the canter
    id: 'dragon', name: 'شبِ اژدها', ist: 3, register: 0.5, meters: ['7/8', '6/8', '7/8'], bpm: [84, 96], tempo: 1,
    lead: ['santur', 'strings', 'tar'], leadLevel: 0.85, accomp: 'pinch', accompLevel: 0.42, pad: 'strings', padLevel: 0.55,
    drone: 0, bass: 0.45, bassMode: 'pulse', brass: 0, celesta: 0, harp: 0, drums: [{ kind: 'hoof', level: 0.34 }, { kind: 'tombak', level: 0.4, toms: true, sparse: true }],
    density: 0.45, energy: 0.5, lilt: 0.3, rest: 0.35, rangeLow: 3, rangeHigh: 7, orn: ORN(0.35, 0.1, 0.2, 0.2, 0.3, 0.3), send: 0.9,
  },
  { // 4 چشمهٔ جادو — mysterious: high santur/celesta, harp glissandi, soft waltz
    id: 'witch', name: 'چشمهٔ جادو', ist: 1, register: 2, meters: ['3/4', '3/4', '6/8'], bpm: [84, 96], tempo: 1,
    lead: ['santur', 'celesta', 'santur'], leadLevel: 0.9, accomp: 'arp', accompLevel: 0.4, pad: 'strings', padLevel: 0.34,
    drone: 0, bass: 0.18, bassMode: 'long', brass: 0, celesta: 0.26, harp: 0.45, drums: [{ kind: 'hoof', level: 0.3 }, { kind: 'def', level: 0.3, sparse: true }],
    density: 0.45, energy: 0.45, lilt: 0.1, rest: 0.34, rangeLow: 2, rangeHigh: 9, orn: ORN(0.25, 0.1, 0.25, 0.3, 0.3, 0.3), send: 1.1,
  },
  { // 5 مرزِ اولاد — golden hour, heroic horns
    id: 'olad', name: 'مرزِ اولاد', ist: 0, register: 1, meters: ['6/8', '4/4', '6/8'], bpm: [84, 96], tempo: 1,
    lead: ['horn', 'horn', 'strings'], leadLevel: 0.9, accomp: 'arp', accompLevel: 0.44, pad: 'strings', padLevel: 0.5,
    drone: 0, bass: 0.4, bassMode: 'long', brass: 0.1, celesta: 0, harp: 0, drums: [{ kind: 'hoof', level: 0.34 }, { kind: 'davul', level: 0.38, sparse: true }],
    density: 0.55, energy: 0.45, lilt: 0.7, rest: 0.3, rangeLow: 3, rangeHigh: 8, orn: ORN(0.1, 0.05, 0.25, 0.12, 0.45, 0.3), send: 1,
  },
  { // 6 سپاهِ ارژنگ — war drums, eighth ostinato, brass (sixteenths are saved for the boss)
    id: 'arjang', name: 'سپاهِ ارژنگ', ist: 0, register: 1, meters: ['2/4', '6/8', '2/4'], bpm: [120, 132], tempo: 1,
    lead: ['santur', 'santur', 'horn'], leadLevel: 0.85, accomp: 'ostinato', accompLevel: 0.46, pad: 'strings', padLevel: 0.46,
    drone: 0, bass: 0.45, bassMode: 'pulse', brass: 0.4, celesta: 0, harp: 0, drums: [{ kind: 'hoof', level: 0.38 }, { kind: 'davul', level: 0.5, sparse: true }, { kind: 'tombak', level: 0.28, toms: true }],
    density: 0.7, energy: 0.8, lilt: 0.2, rest: 0.2, rangeLow: 3, rangeHigh: 8, orn: ORN(0.3, 0.05, 0.1, 0.3, 0.35, 0.2), send: 0.9,
  },
  { // 7 غارِ دیو سپید — dark, heavy: low choir-like pad, big slow drums; lead in the mid register for phone speakers
    id: 'div', name: 'غارِ دیو سپید', ist: 0, register: 1, meters: ['4/4', '6/8', '4/4'], bpm: [52, 62], tempo: 1,
    lead: ['tar', 'strings', 'santur'], leadLevel: 1.0, accomp: 'sparse', accompLevel: 0.42, pad: 'choir', padLevel: 0.48,
    drone: 0.3, bass: 0.3, bassMode: 'long', brass: 0.16, celesta: 0.12, harp: 0, drums: [{ kind: 'hoof', level: 0.26 }, { kind: 'big', level: 0.3, sparse: true }, { kind: 'tombak', level: 0.12 }],
    density: 0.32, energy: 0.2, lilt: 0.3, rest: 0.45, rangeLow: 4, rangeHigh: 6, orn: ORN(0.12, 0.2, 0.45, 0.06, 0.25, 0.6), send: 1.1,
  },
];
export const MENU_MOOD = { // home: calm, inviting
  id: 'menu', name: 'خانه', ist: 0, register: 1, meters: ['6/8', '3/4', '6/8'], bpm: [60, 70], tempo: 1,
  lead: ['santur', 'ney', 'santur'], leadLevel: 0.9, accomp: 'arp', accompLevel: 0.42, pad: 'strings', padLevel: 0.4,
  drone: 0.12, bass: 0, bassMode: 'none', brass: 0, celesta: 0.08, harp: 0.2, drums: [{ kind: 'def', level: 0.22, sparse: true }],
  density: 0.4, energy: 0.2, lilt: 0.85, rest: 0.4, rangeLow: 3, rangeHigh: 8, orn: ORN(0.2, 0.25, 0.4, 0.06, 0.2, 0.45), send: 1.15,
};
export const CODEX_MOOD = { // Shahnameh codex: literary, intimate — solo santur / ney, slow, no drums, no bass
  id: 'codex', name: 'شاهنامه', ist: 0, register: 1, meters: ['4/4', '3/4', '4/4'], bpm: [52, 60], tempo: 1,
  lead: ['santur', 'ney', 'santur'], leadLevel: 0.95, accomp: 'sparse', accompLevel: 0.16, pad: 'strings', padLevel: 0.14,
  drone: 0, bass: 0, bassMode: 'none', brass: 0, celesta: 0, harp: 0.06, drums: [],
  density: 0.3, energy: 0.15, lilt: 0.5, rest: 0.5, rangeLow: 3, rangeHigh: 7, orn: ORN(0.15, 0.45, 0.5, 0.05, 0.2, 0.7), send: 1.4, solo: true,
};
export const END_MOOD = { // campaign complete: warm victory afterglow
  id: 'end', name: 'پایانِ سفر', ist: 0, register: 1, meters: ['3/4', '6/8', '3/4'], bpm: [64, 70], tempo: 1,
  lead: ['santur', 'strings', 'horn'], leadLevel: 0.9, accomp: 'arp', accompLevel: 0.44, pad: 'strings', padLevel: 0.5,
  drone: 0.08, bass: 0.2, bassMode: 'long', brass: 0, celesta: 0.12, harp: 0.25, drums: [{ kind: 'def', level: 0.2, sparse: true }],
  density: 0.42, energy: 0.3, lilt: 0.8, rest: 0.38, rangeLow: 3, rangeHigh: 8, orn: ORN(0.2, 0.15, 0.4, 0.06, 0.25, 0.5), send: 1.15, warm: true,
};
/** scene → internal zone index for plans (menu −1, codex −2, end −3) */
export const SCENE_ZONE = { menu: -1, codex: -2, end: -3 };
export function moodOf(zone) { return zone === -2 ? CODEX_MOOD : zone === -3 ? END_MOOD : zone < 0 ? MENU_MOOD : ZONE_MOODS[Math.max(0, Math.min(6, zone))]; }

// ---- boss colours (one per boss, khan order). The part is added over the ride layer on the same clock (same maqam).
//   drums: [{ kind, level, sparse?, toms? }] · bass/bassMode · strings (low ostinato) · braam (every 4 bars when > 0.2,
//   every 8 below) · horn (calls every 2 bars) · timpani (every bar ≥ 0.45, else every 2 bars) · choir · celesta · harp ·
//   wind (noise swells) · ney (long wails) · dry (< 1 = less reverb) · tempo (× the ride tempo)
export const BOSS_KINDS = ['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div'];
export const BOSS_NAMES = { lion: 'شیر', thirst: 'تشنگی', dragon: 'اژدها', witch: 'جادوگر', olad: 'اولاد', arjang: 'ارژنگ', div: 'دیو سپید' };
const BOSS_BASE = { bassMode: 'pulse', strings: 0, braamFreq: 4, horn: 0, timpani: 0.3, choir: 0, celesta: 0, harp: 0, wind: 0, ney: 0, dry: 1, trim: 1 }; // trim: overall level of the part (measured so every trial sits within 2 dB of its ride)
export const BOSS_MOODS = {
  lion: { ...BOSS_BASE, tempo: 1.06, drums: [{ kind: 'davul', level: 0.35 }, { kind: 'big', level: 0.24 }], bass: 0.42, strings: 0.5, braam: 0.22, timpani: 0.24, trim: 0.8 }, // low strings + big drums
  thirst: { ...BOSS_BASE, tempo: 1.0, drums: [{ kind: 'davul', level: 0.2, sparse: true }, { kind: 'hoof', level: 0.14 }], bass: 0.12, braam: 0.05, braamFreq: 8, timpani: 0.1, wind: 0.6, ney: 0.5, dry: 0.35 }, // sparse, dry, hot, wind
  dragon: { ...BOSS_BASE, tempo: 1.08, drums: [{ kind: 'tombak', level: 0.5, toms: true }, { kind: 'davul', level: 0.24 }], bass: 0.55, strings: 0.3, braam: 0.2, horn: 0.5, timpani: 0.15 }, // low ostinato + brass
  witch: { ...BOSS_BASE, tempo: 1.02, drums: [{ kind: 'def', level: 0.36 }, { kind: 'hoof', level: 0.12 }], bass: 0.18, bassMode: 'long', strings: 0.3, braam: 0.05, braamFreq: 8, horn: 0, timpani: 0, celesta: 0.6, harp: 0.6, dry: 1.2 }, // eerie celesta / harp
  olad: { ...BOSS_BASE, tempo: 1.06, drums: [{ kind: 'hoof', level: 0.7 }, { kind: 'davul', level: 0.34 }], bass: 0.5, strings: 0.2, braam: 0.16, horn: 0.5, timpani: 0.15 }, // galloping
  arjang: { ...BOSS_BASE, tempo: 1.08, drums: [{ kind: 'davul', level: 0.38 }, { kind: 'tombak', level: 0.4, toms: true }], bass: 0.5, strings: 0.2, braam: 0.18, horn: 0.6, timpani: 0.23, trim: 0.85 }, // military
  div: { ...BOSS_BASE, tempo: 1.04, drums: [{ kind: 'big', level: 0.24 }, { kind: 'davul', level: 0.14 }], bass: 0.4, strings: 0.35, braam: 0.12, horn: 0.2, timpani: 0.14, choir: 0.75, trim: 0.55 }, // dark choir + heavy timpani
};
export function normalizeBossKind(kind) {
  if (typeof kind === 'number' && Number.isFinite(kind)) return BOSS_KINDS[Math.max(0, Math.min(6, Math.round(kind)))];
  return BOSS_KINDS.includes(kind) ? kind : null;
}
/** the intensity part added over any zone while a trial runs (legacy default: the lion colour) */
export const BOSS_MOOD = BOSS_MOODS.lion;

/** encounter ramp (≈ 5 s before a trial): a tension layer over the ride */
export const TENSION = { strings: 0.5, heartbeat: 0.45, riser: 0.35, bars: 4 };

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** how much a zone "likes" each maqam (tags) — keeps the random suite idiomatic for the journey */
const ZONE_TAG = [
  ['pastoral', 'warm', 'bright', 'heroic'],
  ['desert', 'sad', 'warm', 'mystic'],
  ['dark', 'tense', 'mystic'],
  ['mystic', 'mystic-garden', 'tense', 'dark'],
  ['heroic', 'golden', 'epic'],
  ['war', 'heroic', 'epic'],
  ['cave', 'dark', 'mystic'],
  ['warm', 'pastoral', 'bright', 'sad'],
  ['warm', 'mystic', 'pastoral', 'deep'],
  ['warm', 'heroic', 'bright', 'golden'],
];
function tagScore(m, tags) { let s = 0; for (const t of tags) if (m.tags.includes(t)) s += 1; return s; }

/** Pick the run-wide suite. `zone`: the zone the run starts in (bias only). */
export function makeSuite(rng, style = 'random', zone = 0) {
  const bias = STYLE_BIAS[normalizeStyle(style)];
  const w = MAQAMS.map((m) => {
    let x = 1;
    for (const t of m.tags) if (bias.tags[t]) x *= bias.tags[t];
    // the journey visits every zone: sum the affinities (zone affinity slightly stronger)
    let aff = 0; for (const zt of ZONE_TAG) aff += tagScore(m, zt) * 0.12;
    aff += tagScore(m, ZONE_TAG[Math.max(0, Math.min(6, zone))]) * 0.5;
    return x * (1 + aff);
  });
  const maqam = MAQAMS[rng.weighted(w)];
  const root = maqam.root;
  const meters = {}; const drums = {};
  for (let z = -3; z < 7; z++) {
    const mood = moodOf(z);
    meters[z] = mood.meters[rng.int(0, mood.meters.length - 1)];
    drums[z] = rng.int(0, 1);
  }
  return {
    style: normalizeStyle(style), maqam, root, seed: rng.state(),
    tempo: rng.range(0.94, 1.08) * bias.tempo,
    meters, drumVariant: drums,
    bassLoop: BASS_LOOPS[rng.int(0, BASS_LOOPS.length - 1)], chord: CHORD_TYPES[rng.int(0, CHORD_TYPES.length - 1)],
    arpDir: rng.chance(0.5) ? 1 : -1, lead: {}, humanise: rng.range(0.6, 1.3), // arpDir: arpeggio direction; humanise: timing jitter strength
    maqamLabel: maqam.name,
  };
}

/** Concrete layer plan for a zone (menu −1, codex −2, end −3) under a suite. */
export function zonePlan(suite, zone, rng) {
  const mood = moodOf(zone);
  const bias = STYLE_BIAS[suite.style];
  const meter = suite.meters[zone] || mood.meters[0];
  const bpm = Math.round(((mood.bpm[0] + mood.bpm[1]) / 2) * suite.tempo * mood.tempo);
  const leadId = suite.lead[zone] || (suite.lead[zone] = mood.lead[rng.int(0, mood.lead.length - 1)]);
  const orn = {}; for (const k in mood.orn) orn[k] = clamp01(mood.orn[k] * (k === 'run' || k === 'leap' ? 1 + bias.energy : 1));
  const drums = mood.drums.map((d) => ({ ...d, variant: suite.drumVariant[zone] || 0 }));
  return {
    zone, mood, meter: METER_IDS.includes(meter) ? meter : '6/8', bpm, lead: leadId, register: mood.register,
    levels: {
      lead: mood.leadLevel, accomp: mood.accompLevel * (1 + bias.energy * 0.3), pad: mood.padLevel * bias.pad,
      drone: mood.drone, bass: mood.bass * (1 + bias.brass * 2), brass: clamp01(mood.brass + bias.brass), celesta: mood.celesta, harp: mood.harp,
    },
    drums, accompMode: mood.accomp, bassMode: mood.bassMode,
    drumsLevel: Math.min(1.2, drums.reduce((a, d) => a + d.level, 0) * bias.drums),
    density: clamp01(mood.density + bias.density), energy: clamp01(mood.energy + bias.energy), lilt: mood.lilt, rest: mood.rest,
    ist: mood.ist, rangeLow: mood.rangeLow, rangeHigh: mood.rangeHigh, orn,
    bassLoop: suite.bassLoop, chord: suite.chord, arpDir: suite.arpDir, humanise: suite.humanise,
    send: mood.send ?? 1, solo: !!mood.solo, warm: !!mood.warm,
  };
}

/** The boss part for one boss colour (default: the lion colour, kept from 2.2). */
export function bossPlan(suite, kind) {
  const k = normalizeBossKind(kind) || 'lion';
  const b = BOSS_MOODS[k];
  return { kind: k, drums: b.drums, bass: b.bass, bassMode: b.bassMode, strings: b.strings, braam: b.braam, braamFreq: b.braamFreq, horn: b.horn, timpani: b.timpani, choir: b.choir, celesta: b.celesta, harp: b.harp, wind: b.wind, ney: b.ney, dry: b.dry, tempo: b.tempo, trim: b.trim };
}

export const styleLabel = (id) => (MUSIC_STYLES.find((s) => s.id === id) || MUSIC_STYLES[0]).label;
export { REGISTER, MAQAMS };
