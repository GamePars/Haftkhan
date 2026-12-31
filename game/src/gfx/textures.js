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
  { // 0 بیشهٔ شیر — lush meadow
    a: hsl(96, 42, 36), b: hsl(80, 46, 44), c: hsl(118, 32, 28), scale: 6,
    detail(ctx, w, h) {
      const r = rng(11);
      for (let i = 0; i < 520; i++) { // grass tufts
        const x = r() * w, y = r() * h, l = 3 + r() * 5;
        wrap(ctx, w, h, () => {
          ctx.strokeStyle = r() > 0.5 ? 'rgba(40,80,30,0.45)' : 'rgba(170,210,110,0.4)'; ctx.lineWidth = 1;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (k - 1) * 2, y - l); ctx.stroke(); }
        });
      }
      for (let i = 0; i < 70; i++) { // flowers
        const x = r() * w, y = r() * h; const col = r() > 0.5 ? '#fff6d6' : r() > 0.5 ? '#ffb3c1' : '#ffd66b';
        wrap(ctx, w, h, () => { ctx.fillStyle = col; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6, 1.2, 0, TAU); ctx.fill(); } ctx.fillStyle = '#e9a23b'; ctx.beginPath(); ctx.arc(x, y, 1, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 60; i++) { // fallen leaves
        const x = r() * w, y = r() * h, a = r() * TAU;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(190,120,40,0.55)'; ctx.beginPath(); ctx.ellipse(x, y, 3.2, 1.5, a, 0, TAU); ctx.fill(); });
      }
    },
  },
  { // 1 بیابان سوزان — rippled sand
    a: hsl(42, 52, 70), b: hsl(36, 55, 76), c: hsl(38, 45, 62), scale: 5, ripple: true,
    detail(ctx, w, h) {
      const r = rng(23);
      for (let i = 0; i < 380; i++) { // pebbles
        const x = r() * w, y = r() * h, s = 0.8 + r() * 1.6;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(120,80,45,0.5)'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,240,200,0.5)'; ctx.beginPath(); ctx.arc(x - 0.5, y - 0.6, s * 0.5, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 26; i++) { // dry cracks
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(150,100,55,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 14; py += (r() - 0.5) * 14; ctx.lineTo(px, py); } ctx.stroke(); });
      }
    },
  },
  { // 2 چشمهٔ اژدها — marsh & moss
    a: hsl(165, 32, 38), b: hsl(150, 35, 46), c: hsl(190, 30, 30), scale: 6,
    detail(ctx, w, h) {
      const r = rng(37);
      for (let i = 0; i < 34; i++) { // puddles
        const x = r() * w, y = r() * h, rx = 6 + r() * 16, ry = rx * (0.5 + r() * 0.4);
        wrap(ctx, w, h, () => {
          ctx.fillStyle = 'rgba(70,120,150,0.55)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(200,235,245,0.35)'; ctx.beginPath(); ctx.ellipse(x - rx * 0.25, y - ry * 0.3, rx * 0.35, ry * 0.25, 0, 0, TAU); ctx.fill();
        });
      }
      for (let i = 0; i < 420; i++) { // reeds / moss tufts
        const x = r() * w, y = r() * h, l = 4 + r() * 7;
        wrap(ctx, w, h, () => { ctx.strokeStyle = r() > 0.5 ? 'rgba(30,70,50,0.5)' : 'rgba(120,190,140,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y - l); ctx.stroke(); });
      }
    },
  },
  { // 3 باغ جادوگر — twilight garden with glowing spores
    a: hsl(262, 26, 44), b: hsl(290, 28, 50), c: hsl(225, 25, 34), scale: 6,
    detail(ctx, w, h) {
      const r = rng(41);
      for (let i = 0; i < 300; i++) { // grass tufts
        const x = r() * w, y = r() * h, l = 3 + r() * 5;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(40,25,70,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y - l); ctx.stroke(); });
      }
      for (let i = 0; i < 90; i++) { // glowing spores
        const x = r() * w, y = r() * h; const col = r() > 0.5 ? 'rgba(255,150,240,' : 'rgba(120,255,230,';
        wrap(ctx, w, h, () => { const g = ctx.createRadialGradient(x, y, 0, x, y, 4); g.addColorStop(0, col + '0.95)'); g.addColorStop(1, col + '0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 24; i++) { // twisted roots
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(25,15,40,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 16; py += (r() - 0.5) * 16; ctx.quadraticCurveTo(px + 4, py - 4, px, py); } ctx.stroke(); });
      }
    },
  },
  { // 4 مرز اولاد — dry steppe, cracked earth
    a: hsl(33, 42, 58), b: hsl(28, 45, 64), c: hsl(35, 30, 48), scale: 5,
    detail(ctx, w, h) {
      const r = rng(53);
      for (let i = 0; i < 90; i++) { // cracks
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(90,55,30,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); let px = x, py = y; for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 18; py += (r() - 0.5) * 18; ctx.lineTo(px, py); } ctx.stroke(); });
      }
      for (let i = 0; i < 300; i++) { // dry grass
        const x = r() * w, y = r() * h, l = 3 + r() * 6;
        wrap(ctx, w, h, () => { ctx.strokeStyle = 'rgba(235,205,130,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 3, y - l); ctx.stroke(); });
      }
    },
  },
  { // 5 سپاه ارژنگ — scorched earth & embers
    a: hsl(8, 22, 28), b: hsl(20, 25, 34), c: hsl(0, 10, 18), scale: 6,
    detail(ctx, w, h) {
      const r = rng(67);
      for (let i = 0; i < 180; i++) { // ash patches
        const x = r() * w, y = r() * h, s = 2 + r() * 6;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(160,150,150,0.18)'; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); });
      }
      for (let i = 0; i < 110; i++) { // embers
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { const g = ctx.createRadialGradient(x, y, 0, x, y, 3.5); g.addColorStop(0, 'rgba(255,220,120,1)'); g.addColorStop(0.4, 'rgba(255,120,30,0.8)'); g.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill(); });
      }
    },
  },
  { // 6 کوه سپید دیو — snow with blue shadows
    a: hsl(210, 30, 93), b: hsl(212, 35, 86), c: hsl(215, 40, 76), scale: 5,
    detail(ctx, w, h) {
      const r = rng(71);
      for (let i = 0; i < 220; i++) { // sparkles
        const x = r() * w, y = r() * h;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(x, y, 1, 1); });
      }
      for (let i = 0; i < 40; i++) { // exposed rock
        const x = r() * w, y = r() * h, s = 2 + r() * 4;
        wrap(ctx, w, h, () => { ctx.fillStyle = 'rgba(70,85,110,0.5)'; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.6, r() * TAU, 0, TAU); ctx.fill(); });
      }
    },
  },
];

export const Tex = {
  /** ground albedo + normal for a zone (lazy) */
  ground(zone) {
    if (cache.has('ground' + zone)) return cache.get('ground' + zone);
    const R = GROUND[zone]; const S = 512;
    const height = (u, v) => N.fbm(u * R.scale, v * R.scale, 4, R.scale);
    const { c } = pixels(S, S, (u, v, o) => {
      const n = height(u, v), m = N.fbm(u * R.scale * 2 + 7, v * R.scale * 2 + 3, 3, R.scale * 2);
      let col = mix(R.a, R.b, n);
      col = mix(col, R.c, Math.pow(m, 2.2) * 0.75);
      if (R.ripple) { const w = Math.sin((u * 14 + m * 1.4 + n * 0.6) * TAU) * 0.5 + 0.5; col = mix(col, [255, 245, 215], w * 0.13); }
      o[0] = col[0]; o[1] = col[1]; o[2] = col[2];
    });
    const ctx = c.getContext('2d'); R.detail(ctx, S, S);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(60, 60);
    const nm = normalFromHeight(256, 256, height, 1.6); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.repeat.set(60, 60);
    const res = { map: t, normalMap: nm };
    cache.set('ground' + zone, res);
    return res;
  },

  /** stone slab road — neutral, tinted per zone by material colour */
  track() {
    if (cache.has('track')) return cache.get('track');
    const S = 512, r = rng(99);
    const rows = 10, cols = 6; // slab grid, tile = 8 world units → slabs ≈ 1.33 × 0.8 m
    const tone = []; for (let j = 0; j < rows; j++) { tone[j] = []; for (let i = 0; i < cols; i++) tone[j][i] = 0.9 + r() * 0.16; }
    const slabIndex = (u, v) => { const j = Math.floor(v * rows); const off = (j % 2) * 0.5; const i = Math.floor(((u + off / cols * 1) % 1) * cols); return [j % rows, i]; };
    const height = (u, v) => { const [j, i] = slabIndex(u, v); const fy = v * rows - Math.floor(v * rows), fx = ((u + (j % 2) * 0.5 / cols) % 1) * cols - Math.floor(((u + (j % 2) * 0.5 / cols) % 1) * cols); const edge = Math.min(fx, 1 - fx, fy, 1 - fy); return Math.min(1, edge * 10) * 0.8 + N.fbm(u * 24, v * 24, 3, 24) * 0.2; };
    const { c } = pixels(S, S, (u, v, o) => {
      const [j, i] = slabIndex(u, v);
      const n = N.fbm(u * 30, v * 30, 3, 30);
      const g = 214 * tone[j][i] * (0.93 + n * 0.12);
      const hgt = height(u, v);
      const seam = hgt < 0.35 ? (0.35 - hgt) * 0.9 : 0; // soft seams
      o[0] = g * (1 - seam * 0.35) + 6; o[1] = g * (1 - seam * 0.35) + 2; o[2] = g * (1 - seam * 0.38) - 6;
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    const nm = normalFromHeight(256, 256, height, 2.4); nm.wrapS = nm.wrapT = THREE.RepeatWrapping;
    const res = { map: t, normalMap: nm };
    cache.set('track', res);
    return res;
  },

  /** girih (eight-point star) border band, gold on lapis */
  border() {
    if (cache.has('border')) return cache.get('border');
    const t = canvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#1b2a66'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e2b04a'; ctx.lineWidth = 2;
      ctx.fillStyle = '#2bb3a3';
      for (const [cx, cy] of [[32, 32], [96, 96]]) { star(ctx, cx, cy, 22, 9); ctx.fill(); ctx.stroke(); }
      for (const [cx, cy] of [[96, 32], [32, 96]]) { star(ctx, cx, cy, 14, 6); ctx.fillStyle = '#e2b04a'; ctx.fill(); ctx.fillStyle = '#2bb3a3'; }
      ctx.strokeStyle = 'rgba(226,176,74,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(64, 0); ctx.lineTo(128, 64); ctx.lineTo(64, 128); ctx.closePath(); ctx.stroke();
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

  coin() {
    if (cache.has('coin')) return cache.get('coin');
    const t = canvasTex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(50, 44, 6, 64, 64, 70);
      g.addColorStop(0, '#fff4c2'); g.addColorStop(0.55, '#f1c44f'); g.addColorStop(1, '#b47a12');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#8a5c0c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(64, 64, 56, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(64, 64, 50, 0, TAU); ctx.stroke();
      star(ctx, 64, 64, 38, 16); ctx.fillStyle = '#c58e18'; ctx.fill(); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(64, 64, 7, 0, TAU); ctx.fillStyle = '#fff3c4'; ctx.fill();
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

  /** soft round shadow blob (for cheap contact shadows when real shadows are off) */
  blob() {
    if (cache.has('blob')) return cache.get('blob');
    const t = canvasTex(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.7, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    });
    cache.set('blob', t);
    return t;
  },

  /** painterly far mountain silhouette ring (alpha) — Persian miniature style rocks */
  mountains(kind = 'far') {
    const k = 'mtn' + kind; if (cache.has(k)) return cache.get(k);
    const t = canvasTex(1024, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const r = rng(kind === 'far' ? 5 : 9);
      const layers = kind === 'far' ? 2 : 1;
      for (let L = 0; L < layers; L++) {
        const baseY = h - 10 + L * 8, amp = (kind === 'far' ? 120 : 70) * (1 - L * 0.3);
        ctx.beginPath(); ctx.moveTo(0, h);
        const pts = []; const n = 9;
        for (let i = 0; i <= n; i++) pts.push([i / n * w + (r() - 0.5) * 30, baseY - amp * (0.35 + r() * 0.65)]);
        pts[0][0] = 0; pts[n][0] = w;
        // periodic: mirror the first peaks at the end so the ring tiles
        pts[n][1] = pts[0][1];
        ctx.lineTo(0, pts[0][1]);
        for (let i = 1; i <= n; i++) { const [x, y] = pts[i]; const [px, py] = pts[i - 1]; const cx = (px + x) / 2; ctx.bezierCurveTo(cx, py, cx, y, x, y); }
        ctx.lineTo(w, h); ctx.closePath();
        const g = ctx.createLinearGradient(0, baseY - amp, 0, h);
        g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0.55)');
        ctx.fillStyle = g; ctx.fill();
      }
    });
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    cache.set(k, t);
    return t;
  },
};
export default Tex;
