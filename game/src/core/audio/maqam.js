// Persian modal pitch material (dastgah / gah). Pure: no Web Audio.
// Degrees are given in cents above the tonic so the quarter-tone steps (koron «نیم‌پایین» / sori «نیم‌بالا») of Persian
// practice are real microtones (150 cents, not a rounded semitone). A degree d wraps over the octave:
//   cents(d) = 1200 * floor(d / n) + scale[((d % n) + n) % n]
// where n is the number of degrees per octave. Degree 0 = tonic («ارک/شاهدگاه» base).

export const MAQAMS = [
  // شور — D, E koron, F, G, A, Bb, C. The three-quarter-tone second is the colour of Shur.
  { id: 'shur', name: 'شور', cents: [0, 150, 300, 500, 700, 800, 1000], root: 293.66, ist: 0, shahed: 3, upper: 4,
    cadence: [3, 2, 1, 0], tags: ['warm', 'dark', 'sad', 'epic'], note: 'koron 2nd (E half-flat), forud through the 4th (G)' },
  // نوا — Shur's pitch set rooted on G (the Nava region of Shur); pastoral.
  { id: 'nava', name: 'نوا', cents: [0, 150, 300, 500, 700, 800, 1000], root: 196.0, ist: 0, shahed: 3, upper: 4,
    cadence: [3, 2, 1, 0], tags: ['pastoral', 'warm', 'bright'], note: 'Shur on G, centred on the 4th (C)' },
  // افشاری — Shur's pitch set with the melodic centre on the 3rd (Dashti / Afshari region).
  { id: 'afshari', name: 'افشاری', cents: [0, 150, 300, 500, 700, 800, 1000], root: 293.66, ist: 2, shahed: 3, upper: 4,
    cadence: [3, 2, 1, 0], tags: ['desert', 'sad', 'warm'], note: 'Shur pitch set, hovering on the 3rd (F)' },
  // همایون — Shur's lower tetrachord, Buselik upper (B natural). Deep, solemn.
  { id: 'homayun', name: 'همایون', cents: [0, 150, 300, 500, 700, 900, 1000], root: 293.66, ist: 0, shahed: 3, upper: 4,
    cadence: [3, 2, 1, 0], tags: ['dark', 'deep', 'epic'], note: 'koron 2nd, natural 6th (B)' },
  // سه‌گاه — E half-flat tonic, three-quarter tone above it; half-flat 5th. Unstable, leans on its 3rd.
  { id: 'segah', name: 'سه‌گاه', cents: [0, 150, 350, 550, 700, 850, 1050], root: 320.3, ist: 0, shahed: 2, upper: 4,
    cadence: [3, 2, 1, 0], tags: ['mystic', 'tense', 'mystic-garden'], note: '150-cent first interval, cadence slides into the tonic' },
  // ایران (Iraq) — Segah family, flat 5th, centred on the 4th. Desert, ancient.
  { id: 'iraq', name: 'ایران', cents: [0, 150, 350, 550, 650, 850, 1050], root: 320.3, ist: 3, shahed: 4, upper: 3,
    cadence: [4, 3, 2, 1, 0], tags: ['desert', 'mystic', 'warm'], note: 'Segah pentachord with a flat 5th, hovering on the 4th' },
  // ماهور — the major-like mode, bright and heroic.
  { id: 'mahur', name: 'ماهور', cents: [0, 200, 400, 500, 700, 900, 1100], root: 261.63, ist: 0, shahed: 4, upper: 4,
    cadence: [4, 3, 2, 1, 0], tags: ['bright', 'heroic', 'epic', 'golden'], note: 'major; cadence from the 5th' },
  // اصفهان — Nahoft-like lower tetrachord + Hijaz upper (the Western harmonic-minor shape): dark, mystical.
  { id: 'isfahan', name: 'اصفهان', cents: [0, 100, 300, 500, 700, 800, 1100], root: 293.66, ist: 0, shahed: 3, upper: 4,
    cadence: [6, 5, 4, 1, 0], tags: ['dark', 'mystic', 'cave', 'tense'], note: 'augmented 2nd between the 6th and the leading 7th' },
  // چهارگاه — two Hijaz tetrachords: the heroic mode of the Shahnameh.
  { id: 'chahargah', name: 'چهارگاه', cents: [0, 100, 400, 500, 700, 800, 1100], root: 293.66, ist: 0, shahed: 3, upper: 4,
    cadence: [3, 2, 1, 0], tags: ['heroic', 'epic', 'war', 'golden'], note: 'Hijaz tetrachords (Eb, F#)' },
];
export const MAQAM_BY_ID = Object.fromEntries(MAQAMS.map((m) => [m.id, m]));
export const findMaqam = (id) => MAQAM_BY_ID[id] || MAQAMS[0];

export const degCount = (m) => m.cents.length;
export const octaveCents = (m, d) => degCount(m) * 1200; // cents covered by one "octave" of the mode (= 1200)
export function degCents(m, d) {
  const n = degCount(m);
  const k = ((d % n) + n) % n;
  return 1200 * Math.floor(d / n) + m.cents[k];
}
export function degHz(m, rootHz, d) { return rootHz * Math.pow(2, degCents(m, d) / 1200); }
/** Degree (may be fractional) → nearest scale degree below/at it. */
export function degreeBelow(m, cents) { let d = 0; while (degCents(m, d + 1) <= cents + 1e-6) d++; return d; }

// Tonic register per zone mood: the same pitch class, one/two octaves down for dark zones.
export const REGISTER = { low: 0.25, midlow: 0.5, mid: 1, high: 2 };

// Rough note name for logs/tests (nearest 12-TET name + cent offset).
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function noteLabel(m, rootHz, d) {
  const hz = degHz(m, rootHz, d);
  const midi = 69 + 12 * Math.log2(hz / 440);
  const n = Math.round(midi); const cents = Math.round((midi - n) * 100);
  const name = NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
  return name + (cents ? (cents > 0 ? '+' : '') + cents : '');
}
