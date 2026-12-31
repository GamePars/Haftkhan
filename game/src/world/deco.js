// Zone decorations (far props) and gates. All procedural, toon-shaded, pooled by the world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, mesh, ell, B, C, K, T, S, geo, outline, GLOW_EYE, WHITE } from '../gfx/materials.js';
import Tex from '../gfx/textures.js';
import { rng } from '../core/util.js';

const BARK = () => toon('#6b4528');

export function buildDeco(type, r = rng(1)) {
  const g = new THREE.Group();
  switch (type) {
    case 'cypress': { // سرو — the upright tree of Persian gardens
      const leaf = toon('#1f6a48'), leaf2 = toon('#2a8a5a');
      g.add(C(0.12, 0.16, 1.0, BARK(), 0, 0.5, 0));
      [0, 1, 2].forEach((i) => { const k = K(0.95 - i * 0.24, 2.4, i % 2 ? leaf : leaf2, 0, 1.9 + i * 1.45, 0, 0, 0, 0, 7); outline(k, 1.05); g.add(k); });
      break;
    }
    case 'acacia': {
      const leaf = toon('#7fa845');
      g.add(C(0.18, 0.26, 2.6, BARK(), 0, 1.3, 0, 0, 0, 0.12));
      const top = ell(1.9, 0.7, 1.7, leaf, 0.3, 3.2, 0); outline(top, 1.04); g.add(top);
      g.add(ell(1.2, 0.5, 1.1, leaf, -1.0, 2.9, 0.4)); g.add(C(0.08, 0.1, 1.4, BARK(), 0.5, 2.6, 0, 0, 0, -0.8));
      break;
    }
    case 'rock': {
      const m = toon('#9a8f80', { hard: true });
      const k = mesh(geo('ico', 1.0, 0), m, 0, 0.5, 0); k.scale.set(1.2, 0.7, 1); k.rotation.y = 0.4; g.add(k);
      const k2 = mesh(geo('ico', 0.6, 0), m, 0.9, 0.3, 0.3); g.add(k2);
      break;
    }
    case 'column': { // ستون
      const s = toon('#d8bd8a');
      g.add(B(1.6, 0.4, 1.6, s, 0, 0.2, 0));
      g.add(C(0.5, 0.58, 4.2, s, 0, 2.5, 0, 0, 0, 0, 12));
      g.add(B(1.5, 0.4, 1.5, s, 0, 4.8, 0)); g.add(B(1.1, 0.6, 0.9, toon('#b8945a'), -0.5, 5.3, 0)); g.add(B(1.1, 0.6, 0.9, toon('#b8945a'), 0.5, 5.3, 0));
      break;
    }
    case 'palm': {
      const leaf = toon('#4f9a3a'), leaf2 = toon('#5faa45');
      g.add(C(0.16, 0.24, 4.5, toon('#8f6f3f'), 0, 2.25, 0, 0, 0, 0.08));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const f = B(2.6, 0.08, 0.55, i % 2 ? leaf : leaf2, Math.cos(a) * 1.2, 4.65, Math.sin(a) * 1.2, 0, -a, 0.3); outline(f, 1.08); g.add(f); }
      for (let i = 0; i < 5; i++) g.add(S(0.12, toon('#7a4a22'), Math.cos(i) * 0.25, 4.35, Math.sin(i) * 0.25));
      break;
    }
    case 'arch': { // طاق
      const s = toon('#c99a62');
      g.add(B(1.0, 4.5, 1.0, s, -1.6, 2.25, 0)); g.add(B(1.0, 4.5, 1.0, s, 1.6, 2.25, 0)); g.add(B(4.2, 0.8, 1.0, s, 0, 4.7, 0));
      const top = K(1.4, 1.2, s, 0, 5.7, 0, 0, 0, 0, 4); g.add(top);
      g.add(B(4.3, 0.3, 1.05, toon('#2bb3a3'), 0, 4.35, 0));
      break;
    }
    case 'reed': {
      const gr = toon('#6fae52');
      for (let i = 0; i < 12; i++) g.add(C(0.04, 0.06, 1.6 + r() * 0.9, gr, (r() - 0.5) * 1.8, 0.9, (r() - 0.5) * 1.8, 0, 0, (r() - 0.5) * 0.3, 5));
      for (let i = 0; i < 4; i++) g.add(C(0.07, 0.07, 0.35, toon('#7a5a2a'), (r() - 0.5) * 1.6, 1.9, (r() - 0.5) * 1.6, 0, 0, (r() - 0.5) * 0.3, 5));
      break;
    }
    case 'pool': {
      const w = mesh(geo('cyl', 3, 3, 0.08, 24), new THREE.MeshToonMaterial({ color: '#3fb0d0', gradientMap: toon('#fff').gradientMap }), 0, 0.04, 0, 0, 0, 0, false);
      g.add(w);
      g.add(T(3.05, 0.22, toon('#8a8f98', { hard: true }), 0, 0.1, 0, Math.PI / 2, 0, 0, false));
      const sp = S(0.35, toon('#f0e6c8'), 0, 0.5, 0); g.add(sp); g.add(C(0.06, 0.1, 0.5, toon('#f0e6c8'), 0, 0.3, 0));
      g.userData.tick = (t) => { w.material.color.setHSL(0.53, 0.6, 0.5 + Math.sin(t * 2) * 0.04); };
      break;
    }
    case 'bush': {
      const leaf = toon('#4f9a3a');
      const a = S(0.9, leaf, 0, 0.6, 0); outline(a, 1.04); g.add(a); g.add(S(0.7, leaf, 0.7, 0.5, 0.2)); g.add(S(0.6, leaf, -0.6, 0.45, -0.1));
      for (let i = 0; i < 6; i++) g.add(S(0.06, toon('#e8484a', { em: '#a02020', ei: 0.3 }), (r() - 0.5) * 1.8, 0.5 + r() * 0.6, (r() - 0.5) * 1.2, false));
      break;
    }
    case 'deadtree': {
      const d = toon('#3a2a3a');
      g.add(C(0.18, 0.26, 3.0, d, 0, 1.5, 0)); g.add(C(0.08, 0.1, 1.6, d, 0.6, 3.0, 0, 0, 0, -0.9)); g.add(C(0.08, 0.1, 1.4, d, -0.5, 3.2, 0.2, 0.3, 0, 0.8)); g.add(C(0.06, 0.08, 1.2, d, 0.1, 3.8, -0.2, -0.4, 0, 0.2));
      break;
    }
    case 'mushroom': {
      const st = toon('#e0d6c8'); const cap = toon('#c77dff', { em: '#9a4cff', ei: 0.8 });
      g.add(C(0.2, 0.28, 1.0, st, 0, 0.5, 0)); const c = ell(0.8, 0.45, 0.8, cap, 0, 1.1, 0); outline(c, 1.05); g.add(c);
      g.add(C(0.1, 0.14, 0.6, st, 0.9, 0.3, 0.4)); g.add(ell(0.45, 0.25, 0.45, cap, 0.9, 0.65, 0.4));
      for (let i = 0; i < 5; i++) g.add(S(0.07, toon('#ffffff', { em: '#ffffff', ei: 0.5 }), (r() - 0.5) * 1.2, 1.2 + r() * 0.2, (r() - 0.5) * 1.0, false));
      break;
    }
    case 'tower': { // بادگیر
      const s = toon('#dcbf92');
      g.add(B(2.4, 5.0, 2.4, s, 0, 2.5, 0)); g.add(B(2.8, 0.4, 2.8, toon('#b8945a'), 0, 5.2, 0));
      for (let i = 0; i < 3; i++) { g.add(B(2.5, 0.5, 0.1, toon('#4a3a2a'), 0, 1.5 + i * 1.2, 1.2, 0, 0, 0, false)); g.add(B(0.1, 0.5, 2.5, toon('#4a3a2a'), 1.2, 1.5 + i * 1.2, 0, 0, 0, 0, false)); }
      g.add(B(2.6, 0.3, 2.6, toon('#2bb3a3'), 0, 4.7, 0));
      break;
    }
    case 'tent': {
      const c = toon('#6a2a5a'), c2 = toon('#2bb3a3');
      const t = K(2.4, 3.0, c, 0, 1.5, 0, 0, 0, 0, 4); outline(t, 1.04); g.add(t);
      g.add(C(0.05, 0.05, 3.8, toon('#7a5a2a'), 0, 1.9, 0)); g.add(B(0.7, 0.45, 0.05, toon('#e2b04a'), 0.35, 3.6, 0, 0, 0, 0.2, false));
      g.add(B(0.3, 1.4, 0.3, c2, 0, 0.7, 1.2));
      break;
    }
    case 'torch': {
      g.add(C(0.08, 0.1, 2.6, toon('#3b2a1c'), 0, 1.3, 0));
      const f = K(0.32, 0.9, toon('#ff8c1a', { em: '#ff6a00', ei: 2.2, hard: true }), 0, 3.0, 0, 0, 0, 0, 6, false); g.add(f);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: '#ff9a3a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
      spr.scale.set(4, 4, 1); spr.position.y = 3.0; g.add(spr);
      g.userData.tick = (t) => { f.scale.set(1 + Math.sin(t * 20) * 0.15, 1 + Math.sin(t * 17) * 0.22, 1); spr.material.opacity = 0.6 + Math.sin(t * 13) * 0.15; };
      break;
    }
    case 'pine': {
      const leaf = toon('#2f5a4a'), snow = toon('#ffffff');
      g.add(C(0.15, 0.2, 1.2, BARK(), 0, 0.6, 0));
      [0, 1, 2].forEach((i) => { const k = K(1.5 - i * 0.35, 1.8, leaf, 0, 1.6 + i * 1.2, 0, 0, 0, 0, 7); outline(k, 1.05); g.add(k); g.add(K(1.1 - i * 0.3, 0.5, snow, 0, 2.5 + i * 1.2, 0, 0, 0, 0, 7)); });
      break;
    }
    case 'crystal': {
      const ice = toon('#bfe6f7', { em: '#4a9fd8', ei: 0.25, hard: true });
      g.add(K(0.6, 2.8, ice, 0, 1.4, 0, 0, 0, 0.2, 6)); g.add(K(0.4, 1.8, ice, 0.5, 0.9, 0.2, 0, 0, -0.3, 5)); g.add(K(0.3, 1.4, ice, -0.45, 0.7, -0.1, 0.2, 0, 0.4, 5));
      break;
    }
    case 'ruin': {
      const s = toon('#c7a165');
      g.add(B(2.2, 1.2, 0.8, s, 0, 0.6, 0, 0, 0, 0.05)); g.add(B(1.0, 0.9, 0.8, s, -0.4, 1.6, 0, 0, 0, -0.15)); g.add(C(0.4, 0.45, 1.0, s, 1.3, 0.5, 0.6, 0, 0, 1.4));
      g.add(B(2.3, 0.15, 0.9, toon('#2bb3a3'), 0, 1.25, 0, 0, 0, 0.05));
      break;
    }
  }
  g.traverse((o) => { if (o.isMesh && o !== g) { o.castShadow = true; } });
  return g;
}

/** ornate Persian gate (طاق) spanning the road — marks each خان boundary */
export function buildGate(zone, zoneIdx) {
  const g = new THREE.Group();
  const colors = ['#c99a62', '#d2b07a', '#8aa0a8', '#5a3a7a', '#b9683f', '#3a2a3a', '#bfe6f7'];
  const s = toon(colors[zoneIdx % 7]);
  const trim = toon('#2bb3a3', { em: '#1a7a70', ei: 0.3 });
  const gold = toon('#e2b04a', { hard: true });
  for (const sx of [-1, 1]) {
    g.add(B(1.5, 7.5, 1.5, s, sx * 6.2, 3.75, 0));
    g.add(B(1.9, 0.5, 1.9, trim, sx * 6.2, 7.6, 0));
    const dome = ell(1.0, 0.9, 1.0, trim, sx * 6.2, 8.6, 0); outline(dome, 1.04); g.add(dome);
    g.add(C(0.06, 0.06, 1.4, gold, sx * 6.2, 9.9, 0));
    for (let i = 0; i < 3; i++) g.add(B(1.6, 0.18, 1.6, gold, sx * 6.2, 1.5 + i * 2.4, 0));
  }
  g.add(B(14.0, 1.3, 1.5, s, 0, 8.1, 0));
  g.add(B(14.0, 0.3, 1.6, trim, 0, 7.5, 0));
  const arch = K(1.8, 1.6, s, 0, 9.4, 0, 0, 0, 0, 4); g.add(arch);
  g.add(K(0.9, 1.2, s, -6.2, 8.9, 0, 0, 0, 0, 4)); g.add(K(0.9, 1.2, s, 6.2, 8.9, 0, 0, 0, 0, 4));
  g.add(T(0.9, 0.12, gold, 0, 9.0, 0.8, 0, 0, 0, false));
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

/** near-track instanced prop geometry per zone */
export function buildPropGeometry(kind) {
  const parts = [];
  const add = (geom, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { geom.scale(s, s, s); geom.rotateX(rx); geom.rotateY(ry); geom.rotateZ(rz); geom.translate(x, y, z); parts.push(geom); };
  switch (kind) {
    case 'grass': for (let i = 0; i < 9; i++) add(new THREE.ConeGeometry(0.035, 0.35 + Math.random() * 0.35, 3), (Math.random() - 0.5) * 0.6, 0.18, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.7, 0, (Math.random() - 0.5) * 0.7); break;
    case 'pebble': add(new THREE.IcosahedronGeometry(0.22, 0), 0, 0.14, 0, 0, Math.random() * 3, 0, 1); add(new THREE.IcosahedronGeometry(0.14, 0), 0.3, 0.1, 0.2); break;
    case 'reed': for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.05, 1.1 + Math.random() * 0.6, 4), (Math.random() - 0.5) * 0.6, 0.55, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3); break;
    case 'mushroom': add(new THREE.CylinderGeometry(0.08, 0.11, 0.3, 6), 0, 0.15, 0); add(new THREE.SphereGeometry(0.22, 8, 6), 0, 0.34, 0, 0, 0, 0, 1); break;
    case 'drygrass': for (let i = 0; i < 8; i++) add(new THREE.ConeGeometry(0.03, 0.3 + Math.random() * 0.3, 3), (Math.random() - 0.5) * 0.6, 0.15, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8); break;
    case 'ember': add(new THREE.IcosahedronGeometry(0.2, 0), 0, 0.12, 0, 0, 1, 0); break;
    case 'snow': add(new THREE.SphereGeometry(0.35, 8, 6), 0, 0.05, 0, 0, 0, 0, 1); add(new THREE.SphereGeometry(0.2, 8, 6), 0.3, 0.02, 0.2); break;
    default: add(new THREE.IcosahedronGeometry(0.2, 0), 0, 0.12, 0);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}
export const PROP_COLORS = { grass: '#4f9a3a', pebble: '#b89a7a', reed: '#7fae52', mushroom: '#c77dff', drygrass: '#d9b86a', ember: '#ff8a2a', snow: '#ffffff' };
