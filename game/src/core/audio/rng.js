// Deterministic PRNG (mulberry32). Every musical decision of a session is drawn from a seeded stream, so a seed
// reproduces the whole session exactly (QA renders, previews, bug reports). Pure: no Web Audio.

/** FNV-1a over numbers/strings → uint32 (mixing salts into a seed). */
export function hashSeed(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    let n;
    if (typeof p === 'number') n = p | 0;
    else { n = 0x9e3779b9; const s = String(p); for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 0x01000193) >>> 0; }
    h = Math.imul(h ^ n, 0x01000193) >>> 0;
    h ^= h >>> 13;
  }
  return h >>> 0;
}

/** Random seed for a fresh session (Math.random-based; the session seed itself is reported for reproducibility). */
export function randomSeed() {
  return ((Math.random() * 0x100000000) ^ (Date.now() * 2654435761)) >>> 0;
}

export function createRng(seed) {
  let a = (seed >>> 0) || 0x6d2b79f5;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.next = r;
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(r() * arr.length))];
  r.chance = (p) => r() < p;
  r.sign = () => (r() < 0.5 ? -1 : 1);
  /** roughly normal in [-1, 1], centred on 0 (std ≈ 0.33) — for timing/velocity humanisation */
  r.gauss = () => (r() + r() + r() - 1.5) / 0.75;
  r.weighted = (weights) => {
    let total = 0;
    for (const w of weights) total += Math.max(0, w);
    if (total <= 0) return 0;
    let x = r() * total;
    for (let i = 0; i < weights.length; i++) { x -= Math.max(0, weights[i]); if (x < 0) return i; }
    return weights.length - 1;
  };
  /** an independent child stream (so a part's draws do not shift another part's sequence) */
  r.fork = (salt) => createRng(hashSeed(a, salt));
  r.state = () => a >>> 0;
  return r;
}

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a, b, t) => a + (b - a) * t;
