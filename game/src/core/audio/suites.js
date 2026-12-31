// Suites: a run-wide random { maqam, tonic register, tempo, meter per zone, accompaniment style, drum variants }
// combined with the seven khan moods (zone 0..6), the menu mood and the boss-intensity part. Pure: no Web Audio.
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

// The seven khan moods (zone index 0..6). Levels are relative gains inside the layer.
//   accompMode: arp (arpeggios over the modal chord) | sparse (one long note per pulse) | ostinato (16th figure) | pinch (dyads on pulses) | none
//   bassMode: pulse (eighths on the root) | long (one note per bar) | none
const ORN = (trill, tahrir, slide, run, leap, hold) => ({ trill, tahrir, slide, run, leap, hold });
export const ZONE_MOODS = [
  { // 1 بیشهٔ شیر — pastoral dawn: ney melody, santur arpeggios, soft def
    id: 'lion', name: 'بیشهٔ شیر', ist: 0, register: 1, meters: ['6/8', '6/8', '2/4'], bpm: [74, 90], tempo: 1,
    lead: ['ney', 'ney', 'santur'], leadLevel: 1.0, accomp: 'arp', accompLevel: 0.5, pad: 'strings', padLevel: 0.32,
    drone: 0, bass: 0, bassMode: 'none', brass: 0, celesta: 0, harp: 0.12, drums: [{ kind: 'def', level: 0.5 }],
    density: 0.55, energy: 0.3, lilt: 0.8, rest: 0.3, rangeLow: 3, rangeHigh: 8, orn: ORN(0.22, 0.35, 0.45, 0.15, 0.25, 0.35),
  },
  { // 2 کویرِ تشنگی — hot, sparse: low drone, distant ney wails, slow tombak
    id: 'desert', name: 'کویرِ تشنگی', ist: 2, register: 1, meters: ['10/8', '4/4', '4/4'], bpm: [60, 72], tempo: 1,
    lead: ['ney', 'ney', 'ney'], leadLevel: 1.0, accomp: 'sparse', accompLevel: 0.38, pad: 'strings', padLevel: 0.4,
    drone: 0.5, bass: 0, bassMode: 'none', brass: 0, celesta: 0.08, harp: 0, drums: [{ kind: 'tombak', level: 0.36 }],
    density: 0.32, energy: 0.15, lilt: 0.5, rest: 0.45, rangeLow: 3, rangeHigh: 7, orn: ORN(0.1, 0.4, 0.7, 0.06, 0.25, 0.6),
  },
  { // 3 شبِ اژدها — tense: low strings, pulsing bass, tom pattern
    id: 'dragon', name: 'شبِ اژدها', ist: 3, register: 0.5, meters: ['7/8', '6/8', '7/8'], bpm: [96, 116], tempo: 1,
    lead: ['santur', 'strings', 'tar'], leadLevel: 0.85, accomp: 'pinch', accompLevel: 0.45, pad: 'strings', padLevel: 0.6,
    drone: 0, bass: 0.5, bassMode: 'pulse', brass: 0, celesta: 0, harp: 0, drums: [{ kind: 'tombak', level: 0.55, toms: true }],
    density: 0.5, energy: 0.55, lilt: 0.3, rest: 0.25, rangeLow: 3, rangeHigh: 7, orn: ORN(0.35, 0.1, 0.2, 0.3, 0.3, 0.3),
  },
  { // 4 چشمهٔ جادو — mysterious: high santur/celesta, harp glissandi, 3/4
    id: 'witch', name: 'چشمهٔ جادو', ist: 1, register: 2, meters: ['3/4', '3/4', '6/8'], bpm: [92, 112], tempo: 1,
    lead: ['santur', 'celesta', 'santur'], leadLevel: 0.9, accomp: 'arp', accompLevel: 0.42, pad: 'strings', padLevel: 0.36,
    drone: 0, bass: 0.2, bassMode: 'long', brass: 0, celesta: 0.3, harp: 0.5, drums: [{ kind: 'def', level: 0.38 }],
    density: 0.5, energy: 0.5, lilt: 0.1, rest: 0.3, rangeLow: 2, rangeHigh: 9, orn: ORN(0.25, 0.1, 0.25, 0.4, 0.3, 0.25),
  },
  { // 5 مرزِ اولاد — golden hour, heroic horns
    id: 'olad', name: 'مرزِ اولاد', ist: 0, register: 1, meters: ['6/8', '4/4', '6/8'], bpm: [84, 100], tempo: 1,
    lead: ['horn', 'horn', 'strings'], leadLevel: 0.9, accomp: 'arp', accompLevel: 0.48, pad: 'strings', padLevel: 0.55,
    drone: 0, bass: 0.42, bassMode: 'long', brass: 0.12, celesta: 0, harp: 0, drums: [{ kind: 'davul', level: 0.55 }, { kind: 'tombak', level: 0.2 }],
    density: 0.62, energy: 0.45, lilt: 0.7, rest: 0.2, rangeLow: 3, rangeHigh: 8, orn: ORN(0.1, 0.05, 0.25, 0.15, 0.45, 0.3),
  },
  { // 6 سپاهِ ارژنگ — war drums, fast ostinato, brass
    id: 'arjang', name: 'سپاهِ ارژنگ', ist: 0, register: 1, meters: ['2/4', '6/8', '2/4'], bpm: [138, 158], tempo: 1,
    lead: ['santur', 'santur', 'horn'], leadLevel: 0.85, accomp: 'ostinato', accompLevel: 0.5, pad: 'strings', padLevel: 0.5,
    drone: 0, bass: 0.5, bassMode: 'pulse', brass: 0.5, celesta: 0, harp: 0, drums: [{ kind: 'davul', level: 0.7 }, { kind: 'tombak', level: 0.35, toms: true }],
    density: 0.8, energy: 0.85, lilt: 0.2, rest: 0.12, rangeLow: 3, rangeHigh: 8, orn: ORN(0.3, 0.05, 0.1, 0.5, 0.35, 0.2),
  },
  { // 7 غارِ دیو سپید — dark, heavy: low choir-like pad, big slow drums
    id: 'div', name: 'غارِ دیو سپید', ist: 0, register: 1, meters: ['4/4', '6/8', '4/4'], bpm: [54, 68], tempo: 1,
    lead: ['tar', 'strings', 'santur'], leadLevel: 1.0, accomp: 'sparse', accompLevel: 0.45, pad: 'choir', padLevel: 0.5,
    drone: 0.3, bass: 0.3, bassMode: 'long', brass: 0.2, celesta: 0.14, harp: 0, drums: [{ kind: 'big', level: 0.5 }, { kind: 'tombak', level: 0.15 }], // lead in the mid register, choir/drone/bass low, icy celesta: readable on phone speakers
    density: 0.35, energy: 0.2, lilt: 0.3, rest: 0.4, rangeLow: 4, rangeHigh: 6, orn: ORN(0.12, 0.2, 0.45, 0.08, 0.25, 0.6),
  },
];
export const MENU_MOOD = { // home: calm
  id: 'menu', name: 'خانه', ist: 0, register: 1, meters: ['6/8', '3/4', '6/8'], bpm: [60, 74], tempo: 1,
  lead: ['santur', 'ney', 'santur'], leadLevel: 0.9, accomp: 'arp', accompLevel: 0.46, pad: 'strings', padLevel: 0.42,
  drone: 0.15, bass: 0, bassMode: 'none', brass: 0, celesta: 0.1, harp: 0.2, drums: [{ kind: 'def', level: 0.25 }],
  density: 0.45, energy: 0.2, lilt: 0.85, rest: 0.35, rangeLow: 3, rangeHigh: 8, orn: ORN(0.2, 0.25, 0.4, 0.08, 0.2, 0.45),
};
export const BOSS_MOOD = { // intensity part added over any zone while a trial runs
  drums: [{ kind: 'davul', level: 0.16 }, { kind: 'tombak', level: 0.09 }], bass: 0.12, braam: 0.13, horn: 0.08, timpani: 0.12, tempo: 1.08, // the part adds energy, not loudness (scenes stay at −18 LUFS ± 2)
};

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
  for (let z = -1; z < 7; z++) {
    const mood = z < 0 ? MENU_MOOD : ZONE_MOODS[z];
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

/** Concrete layer plan for a zone (or the menu for -1) under a suite. */
export function zonePlan(suite, zone, rng) {
  const mood = zone < 0 ? MENU_MOOD : ZONE_MOODS[Math.max(0, Math.min(6, zone))];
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
  };
}

export function bossPlan(suite) {
  const b = BOSS_MOOD;
  return { drums: b.drums, bass: b.bass, braam: b.braam, horn: b.horn, timpani: b.timpani, tempo: b.tempo };
}

export const styleLabel = (id) => (MUSIC_STYLES.find((s) => s.id === id) || MUSIC_STYLES[0]).label;
export { REGISTER, MAQAMS };
