// Small math / formatting helpers shared across the game.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent exponential smoothing. `k` = responsiveness (1/s). */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;

/** Deterministic PRNG (mulberry32). */
export function rng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  return r;
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/** Number display mode: 'fa' (default) or 'en' — accessibility option (PRD §29). */
let digitMode = 'fa';
export const setDigitMode = (mode) => { digitMode = mode === 'en' ? 'en' : 'fa'; };
export const getDigitMode = () => digitMode;
export const faNum = (n) => { const s = String(n); return digitMode === 'en' ? s : s.replace(/\d/g, (d) => FA_DIGITS[+d]); };
export const faSplit = (n) => faNum(String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, digitMode === 'en' ? ',' : '،'));
/** Persian ordinals / labels for run summaries */
export const ORDINALS = ['نخست', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم', 'نهم', 'دهم'];

export function shuffle(arr, r = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** Periodic value noise on an integer lattice of size `period` (seamless tiles). */
export function makeNoise(seed) {
  const r = rng(seed);
  const perm = new Uint8Array(512); const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const lat = (x, y, p) => vals[perm[(x % p) + perm[y % p]]];
  const fade = (t) => t * t * (3 - 2 * t);
  function noise(x, y, p = 256) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = fade(xf), v = fade(yf);
    const a = lat(xi, yi, p), b = lat(xi + 1, yi, p), c = lat(xi, yi + 1, p), d = lat(xi + 1, yi + 1, p);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  /** fractal noise in [0,1]; (x,y) in lattice units, `period` = base lattice size */
  function fbm(x, y, oct = 4, period = 8, gain = 0.5) {
    let s = 0, amp = 1, norm = 0, p = period;
    for (let i = 0; i < oct; i++) { s += amp * noise(x, y, p); norm += amp; x *= 2; y *= 2; p *= 2; amp *= gain; }
    return s / norm;
  }
  return { noise, fbm };
}

export const isCoarse = () => (typeof window !== 'undefined') && ((navigator.maxTouchPoints || 0) > 0 || matchMedia('(pointer: coarse)').matches);
