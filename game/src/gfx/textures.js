// Procedural painterly textures — no external image assets. Everything is generated
// lazily (per zone) and cached. Seamless tiling is guaranteed by periodic noise +
// wrap-around drawing for vector details.
import * as THREE from 'three';
import { makeNoise, rng, TAU } from '../core/util.js';

const cache = new Map();
const N = makeNoise(1337);

function canvasTex(w, h, draw, { repeat, srgb = true, nearest = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) { t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  t._canvas = c;
  return t;
}

/** per-pixel painter; fn(u,v) -> [r,g,b] in 0..255 */
function pixels(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h); const d = img.data;
  const out = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    fn(x / w, y / h, out);
    const i = (y * w + x) * 4;
    d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { c, ctx };
}

/** draw something at 9 offsets so vector details wrap seamlessly */
function wrap(ctx, w, h, fn) {
  for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { ctx.save(); ctx.translate(ox * w, oy * h); fn(); ctx.restore(); }
}

/** HSL (deg, %, %) → sRGB bytes (textures are tagged sRGB, so no linear conversion here) */
function hsl(h, s, l) { const c = new THREE.Color(); c.setHSL(h / 360, s / 100, l / 100, THREE.LinearSRGBColorSpace); return [c.r * 255, c.g * 255, c.b * 255]; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Build a tangent-space normal map from a height function. */
function normalFromHeight(w, h, height, strength = 2.0) {
  return canvasTex(w, h, (ctx) => {
    const img = ctx.createImageData(w, h); const d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, e = 1 / w;
      const hx = height((u + e) % 1, v) - height((u - e + 1) % 1, v);
      const hy = height(u, (v + e) % 1) - height(u, (v - e + 1) % 1);
      const nx = -hx * strength, ny = -hy * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * w + x) * 4;
      d[i] = (nx / len * 0.5 + 0.5) * 255; d[i + 1] = (ny / len * 0.5 + 0.5) * 255; d[i + 2] = (nz / len * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, { srgb: false });
}

function star(ctx, cx, cy, rO, rI, n = 8) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? rI : rO, a = (i / (n * 2)) * TAU - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------- ground recipes
// each recipe: base colours + noise-driven variation + vector details
const GROUND = [
  { // 0 بیشهٔ شیر — lush dawn meadow: warm greens, yellow sunlit patches, flowers, leaves
    a: hsl(96, 44, 34), b: hsl(121, 34, 27), c: hsl(78, 52, 46), scale: 5, mid: 3,
    detail(ctx, w, h) {
      const r = rng(11);
      for (let i = 0; i < 600; i++) { // grass tufts
        const x = r() * w, y = r() * h, l = 3 + r() * 6;
        wrap(ctx, w, h, () => {
          ctx.strokeStyle = r() > 0.5 ? 'rgba(30,70,26,0.5)' : 'rgba(170,210,110,0.42)'; ctx.lineWidth = 1;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (k - 1) * 2.2, y - l); ctx.stroke(); }
        });
      }
      for (let i = 0; i < 85; i++) { // flowers
        const x = r() * w, y = r() * h; const col = r() > 0.5 ? '#fff6d6' : r() > 0.5 ? '#ffb3c1' : '#ffd66b';
        wrap(ctx, w, h, () => { ctx.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 1.7, y + Math.sin(a) * 1.7, 1.3, 0, TAU); ctx.fill(); } ctx.fillStyle = '#e9a23b'; ctx.beginPath(); ctx.arc(x, y, 1, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 70; i++) { // fallen leaves
        const x = r() * w, y = r() * h, a = r() * TAU;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(190,120,40,0.5)'; ctx.beginPath(); ctx.ellipse(x, y, 3.4, 1.6, a, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,215,140,0.35)'; ctx.beginPath(); ctx.ellipse(x - 0.6, y - 0.6, 1.6, 0.6, a, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 22; i++) { // bare earth patches
        const x = r() * w, y = r() * h, rx = 8 + r() * 18, ry = rx * (0.4 + r() * 0.4);
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(150,110,60,0.16)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, r() * TAU, 0, TAU); ctx.fill(); });
      }
    },
  },
  { // 1 کویر — bleached rippled sand with mirage haze
    a: hsl(40, 46, 74), b: hsl(34, 50, 79), c: hsl(30, 38, 60), scale: 4, mid: 2, ripple: true,
    detail(ctx, w, h) {
      const r = rng(23);
      for (let i = 0; i < 420; i++) { // pebbles
        const x = r() * w, y = r() * h, s = 0.8 + r() * 1.6;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(120,80,45,0.45)'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,245,210,0.6)'; ctx.beginPath(); ctx.arc(x - 0.5, y - 0.6, s * 0.5, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 30; i++) { // dry cracks
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(150,100,55,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 14; py += (r() - 0.5) * 14; ctx.lineTo(px, py); } ctx.stroke(); });
      }
      for (let i = 0; i < 160; i++) { // wind-combed streaks
        const x = r() * w, y = r() * h, l = 10 + r() * 30;
        wrap(ctx, w, h, () => { ctx.strokeStyle = r() > 0.5 ? 'rgba(255,245,215,0.22)' : 'rgba(170,120,70,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 4, y + l); ctx.stroke(); });
      }
    },
  },
  { // 2 شبِ اژدها — misty marsh: teal moss, dark pools that mirror the sky, reeds
    a: hsl(160, 26, 30), b: hsl(148, 28, 37), c: hsl(190, 30, 26), scale: 5, mid: 3,
    detail(ctx, w, h) {
      const r = rng(37);
      for (let i = 0; i < 30; i++) { // pools
        const x = r() * w, y = r() * h, rx = 8 + r() * 18, ry = rx * (0.45 + r() * 0.4);
        wrap(ctx, w, h, () => {
          ctx.fillStyle = 'rgba(40,70,90,0.6)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(150,200,215,0.4)'; ctx.beginPath(); ctx.ellipse(x - rx * 0.25, y - ry * 0.3, rx * 0.4, ry * 0.28, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(190,230,240,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.7, ry * 0.6, 0, 0, TAU); ctx.stroke();
        });
      }
      for (let i = 0; i < 460; i++) { // reeds / moss tufts
        const x = r() * w, y = r() * h, l = 4 + r() * 7;
        wrap(ctx, w, h, () => { ctx.strokeStyle = r() > 0.5 ? 'rgba(20,60,45,0.55)' : 'rgba(110,190,150,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y - l); ctx.stroke(); });
      }
      for (let i = 0; i < 40; i++) { // pale lichen spots
        const x = r() * w, y = r() * h, s = 2 + r() * 5;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(200,230,225,0.2)'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); });
      }
    },
  },
  { // 3 باغ جادوگر — twilight garden: violet turf, glowing spores, twisted roots
    a: hsl(266, 24, 38), b: hsl(290, 26, 46), c: hsl(225, 24, 28), scale: 5, mid: 3,
    detail(ctx, w, h) {
      const r = rng(41);
      for (let i = 0; i < 340; i++) { // grass tufts
        const x = r() * w, y = r() * h, l = 3 + r() * 5;
        wrap(ctx, w, h, () => { ctx.strokeStyle = r() > 0.5 ? 'rgba(35,20,70,0.55)' : 'rgba(170,130,220,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y - l); ctx.stroke(); });
      }
      for (let i = 0; i < 95; i++) { // glowing spores
        const x = r() * w, y = r() * h; const col = r() > 0.5 ? 'rgba(255,150,240,' : 'rgba(120,255,230,';
        wrap(ctx, w, h, () => { const g = ctx.createRadialGradient(x, y, 0, x, y, 5); g.addColorStop(0, col + '0.95)'); g.addColorStop(0.4, col + '0.5)'); g.addColorStop(1, col + '0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 24; i++) { // twisted roots
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(25,15,40,0.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 16; py += (r() - 0.5) * 16; ctx.quadraticCurveTo(px + 4, py - 4, px, py); } ctx.stroke(); });
      }
    },
  },
  { // 4 مرز اولاد — golden-hour steppe: ochre earth, cracks, dry grass, small stones
    a: hsl(33, 42, 52), b: hsl(27, 46, 60), c: hsl(36, 30, 42), scale: 4, mid: 2,
    detail(ctx, w, h) {
      const r = rng(53);
      for (let i = 0; i < 90; i++) { // cracks
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(90,55,30,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 18; py += (r() - 0.5) * 18; ctx.lineTo(px, py); } ctx.stroke(); });
      }
      for (let i = 0; i < 340; i++) { // dry grass
        const x = r() * w, y = r() * h, l = 3 + r() * 6;
        wrap(ctx, w, h, () => { ctx.strokeStyle = r() > 0.6 ? 'rgba(235,205,130,0.55)' : 'rgba(150,110,50,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y - l); ctx.stroke(); });
      }
      for (let i = 0; i < 120; i++) { // stones
        const x = r() * w, y = r() * h, s = 1 + r() * 2.2;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(110,85,60,0.5)'; ctx.beginPath(); ctx.ellipse(x, y, s * 1.3, s, r() * TAU, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,235,190,0.5)'; ctx.beginPath(); ctx.ellipse(x - s * 0.3, y - s * 0.4, s * 0.5, s * 0.3, 0, 0, TAU); ctx.fill(); });
      }
    },
  },
  { // 5 سپاه ارژنگ — scorched camp ground: ash, embers, charred wood
    a: hsl(10, 22, 26), b: hsl(20, 26, 33), c: hsl(0, 10, 16), scale: 5, mid: 2,
    detail(ctx, w, h) {
      const r = rng(67);
      for (let i = 0; i < 180; i++) { // ash patches
        const x = r() * w, y = r() * h, s = 3 + r() * 8;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(160,150,150,0.14)'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 120; i++) { // embers
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { const g = ctx.createRadialGradient(x, y, 0, x, y, 4); g.addColorStop(0, 'rgba(255,220,120,1)'); g.addColorStop(0.35, 'rgba(255,120,30,0.8)'); g.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 60; i++) { // charred beams
        const x = r() * w, y = r() * h, a = r() * TAU, l = 6 + r() * 14;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(10,6,6,0.7)'; ctx.lineWidth = 2 + r() * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); });
      }
    },
  },
  { // 6 غارِ دیو سپید — snow with blue shadows, sparkle, exposed rock
    a: hsl(210, 28, 92), b: hsl(212, 34, 86), c: hsl(216, 40, 74), scale: 4, mid: 2,
    detail(ctx, w, h) {
      const r = rng(71);
      for (let i = 0; i < 260; i++) { // sparkles
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillRect(x, y, 1, 1); });
      }
      for (let i = 0; i < 44; i++) { // exposed rock
        const x = r() * w, y = r() * h, s = 2 + r() * 5;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(70,85,110,0.55)'; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.6, r() * TAU, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(240,248,255,0.5)'; ctx.beginPath(); ctx.ellipse(x - s * 0.3, y - s * 0.35, s * 0.5, s * 0.25, 0, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 26; i++) { // wind-sculpted drifts
        const x = r() * w, y = r() * h, l = 12 + r() * 30, a = r() * TAU;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(120,150,200,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); });
      }
    },
  },
];

export const Tex = {
  /** ground albedo + normal for a zone (lazy). 20 m tiles; mid-scale patches inside the tile, large blotches come
   *  from the macro layer (see macroMaterial). */
  ground(zone) {
    if (cache.has('ground' + zone)) return cache.get('ground' + zone);
    const R = GROUND[zone]; const S = 512;
    const height = (u, v) => N.fbm(u * R.scale, v * R.scale, 4, R.scale);
    const { c } = pixels(S, S, (u, v, o) => {
      const n = height(u, v), m = N.fbm(u * R.scale * 2 + 7, v * R.scale * 2 + 3, 3, R.scale * 2);
      const mid = N.fbm(u * (R.mid || 2) + 31, v * (R.mid || 2) + 17, 2, R.mid || 2);  // 7–10 m patches
      let col = mix(R.a, R.b, n);
      col = mix(col, R.c, Math.pow(m, 2.2) * 0.7);
      col = mix(col, R.b, Math.max(0, (mid - 0.5) * 1.6));   // larger, softer drifts
      col = mix(col, R.c, Math.max(0, (0.5 - mid) * 1.2));
      if (R.ripple) { const w = Math.sin((u * 16 + m * 1.4 + n * 0.6) * TAU) * 0.5 + 0.5; col = mix(col, [255, 246, 218], w * 0.16); col = mix(col, [190, 150, 100], (1 - w) * 0.1); }
      o[0] = col[0]; o[1] = col[1]; o[2] = col[2];
    });
    const ctx = c.getContext('2d'); R.detail(ctx, S, S);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(60, 60);
    const nm = normalFromHeight(256, 256, height, 1.4); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.repeat.set(240, 240); // 5 m detail ridges, same scroll speed
    const res = { map: t, normalMap: nm };
    cache.set('ground' + zone, res);
    return res;
  },

  /** large-scale luminance/hue variation for the macro layer (80 m tiles, seamless). Centre = neutral. */
  macro() {
    if (cache.has('macro')) return cache.get('macro');
    const S = 256, { c } = pixels(S, S, (u, v, o) => {
      const n = N.fbm(u * 3, v * 3, 3, 3), m = N.fbm(u * 7 + 5, v * 7 + 2, 2, 7);
      const d = (n - 0.5) * 2 * 0.55 + (m - 0.5) * 0.25;           // -0.4..0.4
      o[0] = 128 + d * 150; o[1] = 128 + d * 140; o[2] = 128 + d * 118; // slightly warm/cool
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.repeat.set(1, 1);
    cache.set('macro', t);
    return t;
  },

  /** the road: irregular warm flagstones with bevelled edges and soft mortar seams (neutral: tinted per zone).
   *  Tile = 8 m along the road × 7.2 m across. */
  track() {
    if (cache.has('track')) return cache.get('track');
    const S = 512, r = rng(99);
    const rows = 9;                         // slab depth ≈ 0.9 m
    const off = [], wid = [], tone = [];
    for (let j = 0; j < rows; j++) {
      off[j] = r(); const cols = 6 + (j % 2); wid[j] = []; tone[j] = [];
      let sum = 0; const raw = [];
      for (let i = 0; i < cols; i++) { const x = 0.7 + r() * 0.6; raw.push(x); sum += x; }
      for (let i = 0; i < cols; i++) { wid[j].push(raw[i] / sum); tone[j].push(0.84 + r() * 0.3); }
    }
    const colOf = (u, v) => { // -> [row, col, local x in slab (0..1), local y, seam distance 0..0.5]
      const vv = v * rows, j = Math.floor(vv) % rows, fy = vv - Math.floor(vv);
      let x = (u + off[j]) % 1, i = 0; const W = wid[j];
      while (i < W.length - 1 && x > W[i]) { x -= W[i]; i++; }
      const fx = x / W[i];
      return [j, i, fx, fy, Math.min(fx, 1 - fx) * W[i], Math.min(fy, 1 - fy)];
    };
    const height = (u, v) => { const [, , , , dx, dy] = colOf(u, v); const e = Math.min(dx / 0.035, dy / 0.035, 1); return 0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - (1 - e) * (1 - e))) + N.fbm(u * 22, v * 22, 3, 22) * 0.08; };
    const { c } = pixels(S, S, (u, v, o) => {
      const [j, i, fx, fy, dx, dy] = colOf(u, v);
      const n = N.fbm(u * 28, v * 28, 3, 28);
      let g = 196 * tone[j][i] * (0.92 + n * 0.14);
      const bevel = Math.min(dx / 0.05, 1), bevelY = Math.min(dy / 0.05, 1);
      g *= 1 + 0.1 * (1 - bevel) * (fx < 0.5 ? 1 : -0.6) * 0.6;      // lit edge toward -x, shadowed toward +x
      g *= 1 + 0.08 * (1 - bevelY) * (fy < 0.5 ? 1 : -0.8) * 0.6;    // same top / bottom
      const seam = Math.min(dx / 0.012, dy / 0.012, 1);              // dark mortar
      const dark = 1 - (1 - seam) * 0.5;
      const warm = [1.0, 0.95, 0.84];
      o[0] = g * dark * warm[0] + 4; o[1] = g * dark * warm[1] + 2; o[2] = g * dark * warm[2] - 2;
    });
    const ctx = c.getContext('2d');
    for (let k = 0; k < 60; k++) { // hairline cracks and worn spots
      const x = r() * S, y = r() * S, l = 6 + r() * 16, a = r() * TAU;
      wrap(ctx, S, S, () => { ctx.strokeStyle = 'rgba(60,50,40,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let q = 0; q < 4; q++) { px += Math.cos(a) * l / 4 + (r() - 0.5) * 3; py += Math.sin(a) * l / 4 + (r() - 0.5) * 3; ctx.lineTo(px, py); } ctx.stroke(); });
    }
    for (let k = 0; k < 40; k++) { const x = r() * S, y = r() * S, rr = 4 + r() * 10; wrap(ctx, S, S, () => { const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, 'rgba(255,250,235,0.18)'); g.addColorStop(1, 'rgba(255,250,235,0)'); ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2); }); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    const nm = normalFromHeight(256, 256, height, 2.6); nm.wrapS = nm.wrapT = THREE.RepeatWrapping;
    const res = { map: t, normalMap: nm };
    cache.set('track', res);
    return res;
  },

  /** girih border band: lapis ground, a row of gold eight-point stars with turquoise hearts, gold edge lines.
   *  Tile = 0.5 m across × 2 m along the road (64 × 256 px). */
  border() {
    if (cache.has('border')) return cache.get('border');
    const W = 64, H = 256, t = canvasTex(W, H, (ctx, w, h) => {
      ctx.fillStyle = '#1b2a66'; ctx.fillRect(0, 0, w, h);
      // subtle tile variation
      const r = rng(3); for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'; ctx.fillRect(0, i * h / 8, w, h / 8); }
      ctx.strokeStyle = '#e8b84a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(3, h); ctx.moveTo(w - 3, 0); ctx.lineTo(w - 3, h); ctx.stroke();
      for (const [cx, cy, R, rI] of [[w / 2, 64, 24, 10], [w / 2, 192, 24, 10]]) {
        star(ctx, cx, cy, R, rI, 8); ctx.fillStyle = '#e8b84a'; ctx.fill(); ctx.strokeStyle = '#8a5c0c'; ctx.lineWidth = 1.2; ctx.stroke();
        star(ctx, cx, cy, R * 0.6, rI * 0.6, 8); ctx.fillStyle = '#2bb3a3'; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU); ctx.fillStyle = '#ffd873'; ctx.fill();
      }
      for (const cy of [0, 128, 256]) { ctx.fillStyle = '#7be0c8'; ctx.beginPath(); ctx.moveTo(w / 2, cy - 9); ctx.lineTo(w / 2 + 7, cy); ctx.lineTo(w / 2, cy + 9); ctx.lineTo(w / 2 - 7, cy); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#e8b84a'; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.strokeStyle = 'rgba(232,184,74,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w / 2, 64); ctx.moveTo(w, 0); ctx.lineTo(w / 2, 64); ctx.moveTo(0, 128); ctx.lineTo(w / 2, 64); ctx.moveTo(w, 128); ctx.lineTo(w / 2, 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(w / 2, 192); ctx.moveTo(w, 128); ctx.lineTo(w / 2, 192); ctx.moveTo(0, 256); ctx.lineTo(w / 2, 192); ctx.moveTo(w, 256); ctx.lineTo(w / 2, 192); ctx.stroke();
    });
    cache.set('border', t);
    return t;
  },

  /** Rakhsh coat: «بور ابرش» — fiery red with light dapples */
  rakhsh() {
    if (cache.has('rakhsh')) return cache.get('rakhsh');
    const t = canvasTex(256, 256, (ctx, w, h) => {
      const { c } = pixels(w, h, (u, v, o) => { const n = N.fbm(u * 8, v * 8, 4, 8); o[0] = 150 + n * 50; o[1] = 48 + n * 22; o[2] = 26 + n * 14; });
      ctx.drawImage(c, 0, 0);
      const r = rng(5);
      for (let i = 0; i < 220; i++) {
        const x = r() * w, y = r() * h, rad = 3 + r() * 5, a = r() * TAU;
        wrap(ctx, w, h, () => {
          ctx.fillStyle = 'rgba(255,170,120,0.26)'; ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.7, a, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,225,190,0.28)'; ctx.beginPath(); ctx.ellipse(x, y, rad * 0.5, rad * 0.35, a, 0, TAU); ctx.fill();
        });
      }
      for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h; wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(80,20,10,0.28)'; ctx.beginPath(); ctx.ellipse(x, y, 2 + r() * 3, 1 + r() * 2, r() * TAU, 0, TAU); ctx.fill(); }); }
    });
    cache.set('rakhsh', t);
    return t;
  },

  /** ببر بیان — leopard skin */
  leopard() {
    if (cache.has('leopard')) return cache.get('leopard');
    const t = canvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#d9a944'; ctx.fillRect(0, 0, w, h);
      const r = rng(11);
      for (let i = 0; i < 64; i++) {
        const x = r() * w, y = r() * h, rad = 8 + r() * 8, a0 = r() * TAU, k = 5 + Math.floor(r() * 2);
        wrap(ctx, w, h, () => {
          ctx.fillStyle = '#2e1a10';
          for (let j = 0; j < k; j++) { const a = a0 + (j / k) * TAU; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * rad * 0.8, y + Math.sin(a) * rad * 0.8, rad * 0.36, rad * 0.24, a, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#b8822a'; ctx.beginPath(); ctx.ellipse(x, y, rad * 0.4, rad * 0.32, a0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#5a3516'; ctx.beginPath(); ctx.ellipse(x, y, rad * 0.18, rad * 0.14, a0, 0, TAU); ctx.fill();
        });
      }
    });
    cache.set('leopard', t);
    return t;
  },

  /** gold sun-lion disc (شیر و خورشید): lion passant in front of a radiant sun. Maps the coin geometry's caps. */
  coin() {
    if (cache.has('coin')) return cache.get('coin');
    const S = 256, cx = S / 2, cy = S / 2, t = canvasTex(S, S, (ctx) => {
      ctx.clearRect(0, 0, S, S);
      // field
      const g = ctx.createRadialGradient(cx - 24, cy - 28, 10, cx, cy, 128);
      g.addColorStop(0, '#fff6cc'); g.addColorStop(0.5, '#f3c94f'); g.addColorStop(0.86, '#e0a93a'); g.addColorStop(1, '#b4791a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 128, 0, TAU); ctx.fill();
      // rim: dark ring + beaded edge + inner highlight
      ctx.strokeStyle = '#8a5c0c'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(cx, cy, 121, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 114, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffe68a';
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 121, cy + Math.sin(a) * 121, 2.2, 0, TAU); ctx.fill(); }
      // sun: rays behind the lion's shoulders
      ctx.fillStyle = '#c58e18';
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.2, L = i % 2 ? 74 : 86; ctx.beginPath(); ctx.moveTo(cx + 10 + Math.cos(a - 0.16) * 40, cy - 14 + Math.sin(a - 0.16) * 40); ctx.lineTo(cx + 10 + Math.cos(a) * L, cy - 14 + Math.sin(a) * L); ctx.lineTo(cx + 10 + Math.cos(a + 0.16) * 40, cy - 14 + Math.sin(a + 0.16) * 40); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#ffd873'; ctx.beginPath(); ctx.arc(cx + 10, cy - 14, 40, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx + 10, cy - 14, 40, 0, TAU); ctx.stroke();
      // sun face (tiny)
      ctx.fillStyle = '#8a5c0c'; ctx.beginPath(); ctx.arc(cx + 2, cy - 18, 2.4, 0, TAU); ctx.arc(cx + 18, cy - 18, 2.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#8a5c0c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx + 10, cy - 10, 6, 0.25, Math.PI - 0.25); ctx.stroke();
      // lion passant (walking toward the right), darker gold silhouette with a light edge
      ctx.fillStyle = '#9a6a12'; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 58, cy + 34);          // rear paw
      ctx.lineTo(cx - 46, cy + 18); ctx.quadraticCurveTo(cx - 56, cy - 6, cx - 40, cy - 12); // hind leg up
      ctx.quadraticCurveTo(cx - 10, cy - 24, cx + 18, cy - 20);    // back
      ctx.lineTo(cx + 30, cy - 40);          // mane top
      ctx.quadraticCurveTo(cx + 44, cy - 44, cx + 52, cy - 34);    // head
      ctx.lineTo(cx + 66, cy - 26);          // muzzle
      ctx.lineTo(cx + 60, cy - 18);          // jaw
      ctx.lineTo(cx + 46, cy - 6);           // chest
      ctx.lineTo(cx + 52, cy + 18);          // front leg
      ctx.lineTo(cx + 64, cy + 34);
      ctx.lineTo(cx + 52, cy + 34); ctx.lineTo(cx + 38, cy + 12);
      ctx.lineTo(cx + 28, cy + 34); ctx.lineTo(cx + 16, cy + 34); ctx.lineTo(cx + 14, cy + 10);
      ctx.lineTo(cx - 10, cy + 10); ctx.lineTo(cx - 12, cy + 34); ctx.lineTo(cx - 24, cy + 34); ctx.lineTo(cx - 26, cy + 10);
      ctx.lineTo(cx - 38, cy + 12); ctx.lineTo(cx - 46, cy + 34);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // tail curled up over the back
      ctx.strokeStyle = '#9a6a12'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 52, cy - 4); ctx.quadraticCurveTo(cx - 74, cy - 30, cx - 56, cy - 52); ctx.stroke();
      ctx.fillStyle = '#9a6a12'; ctx.beginPath(); ctx.arc(cx - 56, cy - 54, 6, 0, TAU); ctx.fill();
      // eye + ear
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx + 48, cy - 30, 2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#9a6a12'; ctx.beginPath(); ctx.arc(cx + 36, cy - 42, 4, 0, TAU); ctx.fill();
      // ground line
      ctx.strokeStyle = '#8a5c0c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 70, cy + 40); ctx.lineTo(cx + 70, cy + 40); ctx.stroke();
    });
    cache.set('coin', t);
    return t;
  },

  glow() {
    if (cache.has('glow')) return cache.get('glow');
    const t = canvasTex(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    });
    cache.set('glow', t);
    return t;
  },

  /** soft sprites for the ambient particles (alpha textures, tinted by PointsMaterial colour) */
  particle(kind = 'dot') {
    const k = 'pt' + kind; if (cache.has(k)) return cache.get(k);
    let t;
    if (kind === 'leaf') {
      t = canvasTex(64, 64, (ctx) => {
        ctx.clearRect(0, 0, 64, 64); ctx.translate(32, 32); ctx.rotate(0.6);
        const g = ctx.createLinearGradient(-22, 0, 22, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d8e8a0');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.quadraticCurveTo(0, -15, 22, 0); ctx.quadraticCurveTo(0, 15, -22, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(90,120,50,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.stroke();
      });
      t.premultiplyAlpha = false;
    } else if (kind === 'mist') {
      t = canvasTex(128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      });
    } else if (kind === 'spark') {
      t = canvasTex(64, 64, (ctx) => {
        ctx.clearRect(0, 0, 64, 64); ctx.translate(32, 32);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 9); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        star(ctx, 0, 0, 28, 3, 4); ctx.fill();
      });
    } else if (kind === 'streak') {
      t = canvasTex(64, 128, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(30, 0, 4, 128);
      });
    } else {
      t = canvasTex(64, 64, (ctx) => {
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      });
    }
    cache.set(k, t);
    return t;
  },

  /** toon ramp: 5 bands, soft shoulder */
  gradient(name = 'soft') {
    const k = 'grad' + name; if (cache.has(k)) return cache.get(k);
    const bands = name === 'hard' ? [0.25, 0.5, 0.75, 1, 1] : name === 'soft' ? [0.42, 0.62, 0.82, 0.95, 1] : [0.3, 0.6, 0.9, 1, 1];
    const data = new Uint8Array(bands.length * 4);
    bands.forEach((b, i) => { const v = b * 255; data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255; });
    const t = new THREE.DataTexture(data, bands.length, 1, THREE.RGBAFormat);
    t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    cache.set(k, t);
    return t;
  },

  /** soft round shadow blob (for cheap contact shadows when real shadows are off or for actors) */
  blob() {
    if (cache.has('blob')) return cache.get('blob');
    const t = canvasTex(128, 128, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
      g.addColorStop(0, 'rgba(20,16,28,0.62)'); g.addColorStop(0.45, 'rgba(20,16,28,0.38)'); g.addColorStop(0.8, 'rgba(20,16,28,0.1)'); g.addColorStop(1, 'rgba(20,16,28,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    });
    cache.set('blob', t);
    return t;
  },

  /** painterly mountain cards for the three parallax layers (alpha silhouettes, white = tint with material colour).
   *  'far'  — soft, hazy ridges with snow caps (the ring at 560 m)
   *  'near' — darker, sharper ridge with cliff detail (the band at ~200 m)
   *  Both tile horizontally (the first and last peaks are mirrored). */
  mountains(kind = 'far') {
    const k = 'mtn' + kind; if (cache.has(k)) return cache.get(k);
    const W = kind === 'far' ? 2048 : 2048, H = kind === 'far' ? 512 : 384;
    const t = canvasTex(W, H, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const r = rng(kind === 'far' ? 5 : 9);
      const layers = kind === 'far' ? 3 : 2;
      for (let L = 0; L < layers; L++) {
        const depth = L / (layers - 1 || 1);                 // 0 = farthest
        const baseY = h - 4 - L * 6, amp = (kind === 'far' ? 300 : 230) * (0.75 + 0.25 * depth);
        const n = kind === 'far' ? 14 : 20;                   // peaks
        const pts = []; const mirror = Math.floor(n / 2);
        for (let i = 0; i <= Math.ceil(n / 2); i++) pts.push(0.3 + r() * 0.7 * (i === 0 ? 0.6 : 1));
        const full = pts.concat(pts.slice(1, mirror + 1).reverse());   // mirror for seamless tiling
        full[0] = full[full.length - 1];
        ctx.beginPath(); ctx.moveTo(0, h);
        const step = w / n; let prevY = baseY - amp * full[0];
        ctx.lineTo(0, prevY);
        for (let i = 1; i <= n; i++) {
          const x = i * step, y = baseY - amp * full[i % n] * (1 - 0.12 * Math.abs(i - n / 2) / (n / 2));
          const mx = x - step / 2;
          // pointed peaks: sharp at the summit, concave flanks
          ctx.lineTo(mx + step * 0.22, y + (y < prevY ? step * 0.12 : 0));
          ctx.lineTo(x, y);
          prevY = y;
        }
        ctx.lineTo(w, h); ctx.closePath();
        const shade = kind === 'far' ? 0.98 - 0.12 * depth : 1.0 - 0.2 * depth;
        const g = ctx.createLinearGradient(0, baseY - amp, 0, h);
        g.addColorStop(0, `rgba(255,255,255,${shade})`);
        g.addColorStop(0.55, `rgba(255,255,255,${shade * 0.9})`);
        g.addColorStop(0.85, `rgba(255,255,255,${shade * 0.55})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fill();
        // snow caps / lit faces on the nearer ridges
        if (depth > 0.2) {
          ctx.save(); ctx.clip();
          for (let i = 0; i < n; i++) {
            if (r() < 0.35) continue;
            const x = (i + 0.5) * step, y = baseY - amp * full[i] + 10;
            const sg = ctx.createRadialGradient(x, y, 0, x, y, step * 0.6);
            sg.addColorStop(0, `rgba(255,255,255,${kind === 'far' ? 0.6 : 0.25})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x, y + step * 0.2, step * 0.5, step * 0.35, 0, 0, TAU); ctx.fill();
          }
          // cliff hatching
          ctx.strokeStyle = `rgba(0,0,0,${kind === 'far' ? 0.05 : 0.12})`; ctx.lineWidth = 2;
          for (let i = 0; i < 160 * depth; i++) { const x = r() * w, y = h - r() * amp * 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 30, y + 20 + r() * 40); ctx.stroke(); }
          ctx.restore();
        }
      }
      if (kind === 'near') { // tree fringe along the ridge foot
        const r2 = rng(21); ctx.fillStyle = 'rgba(255,255,255,0.9)';
        for (let i = 0; i < 220; i++) { const x = r2() * w, y = h - 10 - r2() * 30, s = 4 + r2() * 10; ctx.beginPath(); ctx.moveTo(x, y - s * 2.2); ctx.lineTo(x + s * 0.6, y); ctx.lineTo(x - s * 0.6, y); ctx.closePath(); ctx.fill(); }
      }
    });
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4;
    cache.set(k, t);
    return t;
  },
};
export default Tex;
