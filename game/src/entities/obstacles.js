// Obstacles per zone: 'low' (jump), 'high' (duck), 'full' (change lane / wall / charger).
import * as THREE from 'three';
import { toon, mesh, ell, B, C, K, T, S, geo, outline, GLOW_EYE, WHITE, GOLD, STEEL } from '../gfx/materials.js';
import Tex from '../gfx/textures.js';

const wallMats = new Map();
function wallMatFor(L) {
  const q = Math.max(1, Math.round(L / 2));
  if (!wallMats.has(q)) {
    const map = Tex.border().clone(); map.needsUpdate = true; map.repeat.set(q, 1.15);
    wallMats.set(q, toon('#ffffff', { map }));
  }
  return wallMats.get(q);
}
const ice = () => toon('#bfe6f7', { em: '#4a9fd8', ei: 0.25, hard: true });
const SC = () => toon('#3f8f5a', { hard: true }); const SCD = () => toon('#2b6b40', { hard: true });

/** shared decor for 'high' obstacles: two posts + a beam; `bottom` is the clearance height */
function gantry(g, postMat, beamMat, bottom, w = 1.3, top = 3.0, detail) {
  for (const sx of [-1, 1]) { const p = B(0.28, top, 0.28, postMat, sx * w, top / 2, 0); outline(p, 1.05); g.add(p); }
  const beam = B(2 * w + 0.5, top - bottom, 0.42, beamMat, 0, (top + bottom) / 2, 0); outline(beam, 1.04); g.add(beam);
  if (detail) detail(g, bottom, top, w);
}

/**
 * returns { group, u:{ height | bottom/top, len, halfW, tick, legs } }
 */
export function buildObstacle(kind, zone, len = 2, variant = 0) {
  const g = new THREE.Group();
  const u = { halfW: 1.05, len, tick: null, legs: null, vz: 0 };
  if (kind === 'low') {
    u.height = 1.0;
    switch (zone) {
      case 0: // بیشهٔ شیر
        if (variant % 2 === 0) { // fallen log
          const log = C(0.42, 0.48, 2.3, toon('#6b4528', { hard: true }), 0, 0.5, 0, 0, 0, Math.PI / 2, 10); outline(log, 1.05); g.add(log);
          for (let i = 0; i < 5; i++) g.add(S(0.3, toon('#3f8a4a'), -0.9 + i * 0.45, 0.8, 0.1, false));
          g.add(C(0.2, 0.26, 0.2, toon('#6b4528'), 0.7, 0.9, 0, 0.5, 0, 0.3));
        } else { // thorn bush
          const b = S(0.75, toon('#2f6b3a', { hard: true }), 0, 0.55, 0); b.scale.set(1.3, 0.7, 0.9); outline(b, 1.05); g.add(b);
          for (let i = 0; i < 9; i++) g.add(K(0.06, 0.5, toon('#8a6a2a'), (Math.random() - 0.5) * 1.8, 0.75 + Math.random() * 0.2, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2));
        }
        u.len = 1.6; break;
      case 1: // بیابان
        if (variant % 2 === 0) {
          const s = toon('#d9b77a', { hard: true });
          g.add(B(2.0, 1.0, 1.3, s, 0, 0.5, 0)); g.add(B(2.1, 0.12, 1.4, toon('#b8935a'), 0, 1.02, 0));
          for (let i = 0; i < 3; i++) g.add(B(0.08, 0.5, 0.02, toon('#8a6a3a'), -0.6 + i * 0.6, 0.5, 0.66, 0, 0, 0, false));
        } else { // dry well
          g.add(C(0.7, 0.75, 1.0, toon('#c9a572', { hard: true }), 0, 0.5, 0, 0, 0, 0, 12)); g.add(T(0.7, 0.08, toon('#8a6a3a'), 0, 1.0, 0, Math.PI / 2, 0, 0));
          g.add(C(0.55, 0.55, 0.05, toon('#2a1a10'), 0, 1.0, 0, 0, 0, 0, 12, false));
        }
        u.len = 1.6; break;
      case 2: // چشمهٔ اژدها — دُم اژدها
        [0.22, 0.6, 0.96].forEach((y, i) => { const t = T(0.55 - i * 0.06, 0.2, i % 2 ? SCD() : SC(), 0, y, 0, Math.PI / 2, 0, 0); outline(t, 1.06); g.add(t); });
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(K(0.08, 0.28, SCD(), Math.cos(a) * 0.55, 1.14, Math.sin(a) * 0.55)); }
        u.len = 1.4; break;
      case 3: // دیگ جادوگر / قارچ غول
        if (variant % 2 === 0) {
          const pot = toon('#2a2a35', { hard: true });
          g.add(C(0.65, 0.45, 0.9, pot, 0, 0.45, 0, 0, 0, 0, 12)); g.add(T(0.65, 0.08, pot, 0, 0.9, 0, Math.PI / 2, 0, 0));
          g.add(C(0.55, 0.55, 0.04, toon('#b06bff', { em: '#8a3cff', ei: 1.3 }), 0, 0.92, 0, 0, 0, 0, 12, false));
          const bubbles = [];
          for (let i = 0; i < 3; i++) { const b = S(0.09, toon('#d9b3ff', { em: '#a86bff', ei: 1 }), 0, 1, 0, false); g.add(b); bubbles.push(b); }
          u.tick = (t) => bubbles.forEach((b, i) => { const k = (t * 0.6 + i * 0.33) % 1; b.position.set(Math.sin(t * 2 + i * 2) * 0.3, 0.95 + k * 0.5, Math.cos(t * 1.7 + i) * 0.3); b.scale.setScalar(Math.max(0.1, 1 - k)); });
        } else { // giant mushroom
          g.add(C(0.3, 0.4, 0.9, toon('#e0d6c8'), 0, 0.45, 0, 0, 0, 0, 10));
          const cap = ell(1.1, 0.5, 1.0, toon('#c77dff', { em: '#9a4cff', ei: 0.6 }), 0, 1.0, 0); outline(cap, 1.05); g.add(cap);
          for (let i = 0; i < 6; i++) g.add(S(0.12, toon('#ffffff'), -0.8 + i * 0.32, 1.3 + Math.sin(i) * 0.1, 0.3 * Math.cos(i * 2), false));
        }
        u.len = 1.5; break;
      case 4: // مرز اولاد
        if (variant % 2 === 0) { // fence
          const w = toon('#8a5a2b', { hard: true });
          for (let i = -2; i <= 2; i++) g.add(C(0.08, 0.1, 1.1, w, i * 0.45, 0.55, 0, 0, 0, (Math.random() - 0.5) * 0.1, 6));
          g.add(B(2.0, 0.16, 0.1, w, 0, 0.35, 0, 0, 0, 0.03)); g.add(B(2.0, 0.16, 0.1, w, 0, 0.75, 0, 0, 0, -0.03));
        } else { // supply cart / crate stack
          g.add(B(1.6, 0.7, 1.1, toon('#9a6a3a', { hard: true }), 0, 0.35, 0)); g.add(B(1.0, 0.5, 0.8, toon('#b9854a', { hard: true }), 0.2, 0.95, 0, 0, 0.2, 0));
          for (const sx of [-1, 1]) g.add(C(0.35, 0.35, 0.12, toon('#4a2a1a'), sx * 0.8, 0.35, 0, 0, 0, Math.PI / 2, 10));
        }
        u.len = 1.5; break;
      case 5: // سپاه ارژنگ — crouching div / weapon rack
        if (variant % 2 === 0) {
          const skin = toon('#6b2d2d', { hard: true });
          g.add(B(1.3, 0.6, 0.9, skin, 0, 0.4, 0.15));
          const head = new THREE.Group(); head.position.set(0, 0.6, -0.55); g.add(head);
          const hd = S(0.36, skin); outline(hd, 1.06); head.add(hd);
          head.add(K(0.07, 0.32, WHITE(), -0.18, 0.36, 0, 0, 0, 0.3)); head.add(K(0.07, 0.32, WHITE(), 0.18, 0.36, 0, 0, 0, -0.3));
          head.add(S(0.07, GLOW_EYE(), -0.13, 0.06, -0.32, false)); head.add(S(0.07, GLOW_EYE(), 0.13, 0.06, -0.32, false)); head.add(B(0.24, 0.06, 0.05, WHITE(), 0, -0.15, -0.33));
          g.add(B(0.26, 0.26, 0.75, skin, -0.65, 0.3, -0.1)); g.add(B(0.26, 0.26, 0.75, skin, 0.65, 0.3, -0.1));
        } else {
          const w = toon('#5a3a22', { hard: true });
          g.add(B(1.9, 0.12, 0.12, w, 0, 0.9, 0)); g.add(C(0.1, 0.12, 1.0, w, -0.9, 0.5, 0)); g.add(C(0.1, 0.12, 1.0, w, 0.9, 0.5, 0));
          for (let i = 0; i < 5; i++) g.add(C(0.03, 0.03, 1.5, toon('#7a4a22'), -0.7 + i * 0.35, 0.7, 0, 0.2, 0, 0.1, 6));
        }
        u.len = 1.6; break;
      default: // غار سپید دیو — millstone / ice block
        if (variant % 2 === 0) {
          const st = toon('#8a8f98', { hard: true });
          const ms = C(0.7, 0.7, 0.5, st, 0, 0.55, 0, Math.PI / 2, 0, 0, 14); outline(ms, 1.05); g.add(ms);
          g.add(C(0.15, 0.15, 0.56, toon('#4a4a50'), 0, 0.55, 0, Math.PI / 2, 0, 0, 8));
        } else {
          g.add(B(2.0, 1.0, 1.4, ice(), 0, 0.5, 0)); g.add(B(2.1, 0.12, 1.5, toon('#ffffff', { hard: true }), 0, 1.02, 0));
          g.add(K(0.2, 0.5, ice(), -0.5, 1.3, 0, 0, 0, 0, 5)); g.add(K(0.16, 0.4, ice(), 0.6, 1.25, 0.2, 0, 0, 0, 5));
        }
        u.len = 1.6;
    }
  } else if (kind === 'high') {
    u.bottom = 2.15; u.top = 3.1; u.len = 1.0; u.halfW = 1.35;
    switch (zone) {
      case 0: // branch arch with hanging vines
        gantry(g, toon('#5a3a22', { hard: true }), toon('#5a3a22', { hard: true }), u.bottom, 1.3, u.top, (g, b, tp, w) => {
          for (let i = 0; i < 5; i++) g.add(S(0.28, toon('#2f6b3a'), -1 + i * 0.5, tp + 0.15, 0, false));
          for (let i = 0; i < 6; i++) g.add(C(0.03, 0.03, 0.3 + Math.random() * 0.25, toon('#3f8a4a'), -1.1 + i * 0.44, b - 0.2, 0.1, 0, 0, 0, 4, false));
        }); break;
      case 1: // ruined lintel
        gantry(g, toon('#cfae78', { hard: true }), toon('#b8945a', { hard: true }), u.bottom, 1.3, u.top, (g, b, tp) => { g.add(B(2.9, 0.3, 0.6, toon('#d2b07a', { hard: true }), 0, tp + 0.15, 0)); g.add(B(0.6, 0.3, 0.6, toon('#8a6a3a'), 0.6, tp + 0.45, 0)); }); break;
      case 2: // dragon wing / fallen column
        if (variant % 2 === 0) {
          gantry(g, SC(), SCD(), u.bottom, 1.3, u.top, (g, b, tp, w) => { for (let i = 0; i < 6; i++) g.add(K(0.08, 0.3, SCD(), -1.1 + i * 0.44, b - 0.15, 0.1, Math.PI, 0, 0)); });
        } else { gantry(g, toon('#9fb7a8', { hard: true }), toon('#8a9a90', { hard: true }), u.bottom, 1.3, u.top, (g, b, tp) => { const c = C(0.3, 0.3, 2.9, toon('#9fb7a8', { hard: true }), 0, tp - 0.2, 0, 0, 0, Math.PI / 2, 10); g.add(c); }); }
        break;
      case 3: // magical veil
        gantry(g, toon('#3a2a4a', { hard: true }), toon('#3a2a4a'), u.bottom, 1.3, u.top, (g, b, tp, w) => {
          const veil = mesh(geo('pla', 2.5, 0.95), new THREE.MeshBasicMaterial({ color: '#b06bff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }), 0, b + 0.45, 0, 0, 0, 0, false); g.add(veil);
          const orb = toon('#c77dff', { em: '#c77dff', ei: 1.6 });
          g.add(S(0.14, orb, -1.3, tp + 0.2, 0, false)); g.add(S(0.14, orb, 1.3, tp + 0.2, 0, false));
          u.tick = (t) => { veil.material.opacity = 0.42 + Math.sin(t * 5) * 0.14; veil.scale.x = 1 + Math.sin(t * 3) * 0.04; };
        }); break;
      case 4: // spear rack / banner gate
        if (variant % 2 === 0) { gantry(g, toon('#7a4a22', { hard: true }), toon('#7a4a22', { hard: true }), u.bottom, 1.3, u.top, (g, b, tp) => { for (let i = 0; i < 4; i++) { const y = b - 0.1 + i * 0.22; g.add(C(0.03, 0.03, 2.7, toon('#6b4a2a'), 0, y, 0, 0, 0, Math.PI / 2, 6)); g.add(K(0.06, 0.26, STEEL(), 1.4, y, 0, 0, 0, -Math.PI / 2)); } }); }
        else { gantry(g, toon('#8a5a2b', { hard: true }), toon('#c0392b'), u.bottom, 1.3, u.top, (g, b, tp) => { const fl = B(0.5, 0.9, 0.05, toon('#c0392b'), 0.6, b - 0.5, 0, 0, 0, 0, false); g.add(fl); u.tick = (t) => { fl.rotation.y = Math.sin(t * 3) * 0.25; }; }); }
        break;
      case 5: // spear wall / torch gate
        if (variant % 2 === 0) { gantry(g, toon('#2a2a2a', { hard: true }), toon('#2a2a2a'), u.bottom, 1.3, u.top, (g, b, tp) => { for (let i = 0; i < 4; i++) { const y = b - 0.1 + i * 0.22; g.add(C(0.03, 0.03, 2.7, toon('#6b4a2a'), 0, y, 0, 0, 0, Math.PI / 2, 6)); g.add(K(0.06, 0.26, STEEL(), 1.4, y, 0, 0, 0, -Math.PI / 2)); g.add(K(0.06, 0.26, STEEL(), -1.4, y, 0, 0, 0, Math.PI / 2)); } }); }
        else { gantry(g, toon('#7a4a22', { hard: true }), toon('#4e2d14', { hard: true }), u.bottom, 1.3, u.top, (g, b, tp) => { const lamp = toon('#ffd34d', { em: '#ffb300', ei: 1.6 }); g.add(S(0.13, lamp, -0.6, b - 0.2, -0.25, false)); g.add(S(0.13, lamp, 0.6, b - 0.2, -0.25, false)); }); }
        break;
      default: // icicles / stone beam
        if (variant % 2 === 0) { gantry(g, ice(), toon('#dff3fb', { hard: true }), u.bottom, 1.3, u.top, (g, b, tp) => { for (let i = 0; i < 5; i++) g.add(K(0.11, 0.45 + (i % 2) * 0.2, toon('#ffffff', { hard: true }), -1 + i * 0.5, b - 0.25, 0, Math.PI, 0, 0, 5)); }); }
        else { gantry(g, toon('#7d8a9a', { hard: true }), toon('#5a6a7a', { hard: true }), u.bottom, 1.3, u.top, (g, b, tp) => { g.add(B(2.4, 0.3, 0.6, toon('#5a6a7a', { hard: true }), 0, b - 0.15, 0)); }); }
    }
  } else { // full
    u.height = 3.2; u.len = len || 2.0; u.halfW = 1.1;
    switch (zone) {
      case 0: { // great tree
        const bark = toon('#5a3a22', { hard: true }), leaf = toon('#2f6b3a', { hard: true }), leaf2 = toon('#3f8a4a', { hard: true });
        const tr = C(0.32, 0.42, 1.8, bark, 0, 0.9, 0, 0, 0, 0, 10); outline(tr, 1.05); g.add(tr);
        for (const [x, y, z, r, m] of [[0, 2.5, 0, 0.95, leaf], [-0.6, 2.1, 0.3, 0.7, leaf2], [0.55, 2.2, -0.2, 0.7, leaf2], [0.1, 3.2, 0, 0.6, leaf]]) { const s = S(r, m, x, y, z); outline(s, 1.04); g.add(s); }
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(K(0.05, 0.35, bark, Math.cos(a) * 0.9, 1.9 + Math.sin(a) * 0.3, Math.sin(a) * 0.6, 0, 0, Math.cos(a) * 1.2)); }
        break; }
      case 1: { // obelisk / ruined pillar
        const s = toon('#d2b07a', { hard: true }), sd = toon('#b8945a', { hard: true });
        g.add(B(1.4, 0.4, 1.4, sd, 0, 0.2, 0)); const c = C(0.5, 0.55, 2.6, s, 0, 1.7, 0, 0, 0, 0, 8); outline(c, 1.05); g.add(c);
        g.add(B(1.1, 0.3, 1.1, sd, 0, 3.1, 0, 0, 0, 0.12)); g.add(K(0.5, 0.6, s, 0.2, 3.5, 0.1, 0, 0, 0.2, 4));
        for (let i = 0; i < 4; i++) g.add(B(0.5, 0.06, 0.02, toon('#8a6a3a'), 0, 0.9 + i * 0.5, 0.56, 0, 0, 0, false));
        break; }
      case 2: { // rock spire
        const r = toon('#8a8f98', { hard: true }), r2 = toon('#6f747d', { hard: true });
        const a = K(1.0, 1.8, r, 0, 0.9, 0, 0, 0.3, 0, 7); outline(a, 1.05); g.add(a); g.add(K(0.72, 1.5, r2, 0.1, 2.2, 0, 0, 0.8, 0.1, 7)); g.add(K(0.4, 1.2, r, -0.05, 3.2, 0, 0, 0.2, -0.1, 7));
        break; }
      case 3: { // crystal obelisk
        const st = toon('#4a3a5a', { hard: true }), glow = toon('#c77dff', { em: '#c77dff', ei: 1.6 });
        const p = B(0.9, 3.0, 0.7, st, 0, 1.5, 0); outline(p, 1.05); g.add(p);
        [0.8, 1.6, 2.4].forEach((y) => g.add(T(0.62, 0.05, glow, 0, y, 0, Math.PI / 2, 0, 0, false)));
        const cr = mesh(geo('oct', 0.32), glow, 0, 3.5, 0, 0, 0, 0, false); g.add(cr);
        u.tick = (t) => { cr.position.y = 3.5 + Math.sin(t * 2) * 0.12; cr.rotation.y = t * 1.5; };
        break; }
      case 4: { // war chariot / wall
        const L = u.len;
        if (L > 4) { g.add(mesh(geo('box', 2.3, 3.0, L), wallMatFor(L), 0, 1.5, 0)); for (let z = -L / 2 + 0.35; z < L / 2; z += 0.7) g.add(B(0.4, 0.4, 0.4, toon('#b9683f', { hard: true }), 0, 3.2, z)); }
        else { g.add(B(2.0, 1.2, 1.4, toon('#8a5a2b', { hard: true }), 0, 0.9, 0)); g.add(B(1.2, 1.2, 0.2, toon('#c0392b'), 0, 2.2, 0.4)); for (const sx of [-1, 1]) { const w = C(0.6, 0.6, 0.14, toon('#4a2a1a', { hard: true }), sx * 1.05, 0.6, 0, 0, 0, Math.PI / 2, 12); outline(w, 1.04); g.add(w); } g.add(C(0.05, 0.05, 2.4, toon('#7a4a22'), -0.6, 2.6, -0.9, 0.3, 0, 0)); }
        u.len = L > 4 ? L : 1.8;
        break; }
      case 5: { // div soldier
        const skin = toon('#6b2d2d', { hard: true }), clubM = toon('#3b2a1c', { hard: true });
        const b = B(1.1, 1.5, 0.7, skin, 0, 1.55, 0); outline(b, 1.04); g.add(b); g.add(B(1.2, 0.2, 0.8, toon('#2a2a2a'), 0, 0.9, 0));
        const head = new THREE.Group(); head.position.set(0, 2.65, 0); g.add(head);
        const hd = S(0.38, skin); outline(hd, 1.06); head.add(hd);
        head.add(K(0.07, 0.36, WHITE(), -0.2, 0.42, 0, 0, 0, 0.3)); head.add(K(0.07, 0.36, WHITE(), 0.2, 0.42, 0, 0, 0, -0.3));
        head.add(S(0.07, GLOW_EYE(), -0.14, 0.06, -0.34, false)); head.add(S(0.07, GLOW_EYE(), 0.14, 0.06, -0.34, false)); head.add(B(0.26, 0.07, 0.05, WHITE(), 0, -0.16, -0.36));
        const armR = new THREE.Group(); armR.position.set(0.65, 2.2, 0); g.add(armR); armR.add(B(0.3, 1.1, 0.3, skin, 0, -0.5, 0));
        armR.add(C(0.08, 0.1, 1.6, clubM, 0, -1.0, 0)); armR.add(S(0.22, clubM, 0, -1.7, 0)); armR.rotation.x = 0.5;
        g.add(B(0.3, 1.1, 0.3, skin, -0.65, 1.7, 0));
        const legL = new THREE.Group(); legL.position.set(-0.3, 0.85, 0); g.add(legL); legL.add(B(0.34, 0.85, 0.4, skin, 0, -0.42, 0));
        const legR = new THREE.Group(); legR.position.set(0.3, 0.85, 0); g.add(legR); legR.add(B(0.34, 0.85, 0.4, skin, 0, -0.42, 0));
        u.legs = [legL, legR]; u.len = 1.6;
        break; }
      default: { // ice spire
        const a = K(0.9, 2.4, ice(), 0, 1.2, 0, 0, 0, 0, 6); outline(a, 1.05); g.add(a); g.add(K(0.55, 2.0, toon('#ffffff', { hard: true }), 0.3, 2.6, 0.2, 0, 0, 0, 5)); g.add(K(0.4, 1.6, ice(), -0.4, 2.4, -0.1, 0, 0, 0, 5));
      }
    }
  }
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  return { group: g, u };
}

// ---------------- Power-ups ----------------
export function buildPowerup(type) {
  const g = new THREE.Group();
  const color = type === 'feather' ? '#ffd34d' : type === 'mace' ? '#fff2c0' : '#7be0ff';
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75 }));
  spr.scale.set(2.6, 2.6, 1); g.add(spr);
  const inner = new THREE.Group(); inner.position.y = 1.3; g.add(inner);
  if (type === 'feather') {
    const shaft = C(0.025, 0.012, 1.3, toon('#fff1b5'), 0, 0.05, 0, 0, 0, 0, 6); inner.add(shaft);
    const vane = ell(0.2, 0.55, 0.03, toon('#ffc93c', { em: '#ff9d00', ei: 0.5 }), 0, 0.3, 0); outline(vane, 1.08); inner.add(vane);
    inner.add(ell(0.12, 0.25, 0.03, toon('#ff7b00', { em: '#ff5500', ei: 0.5 }), 0, 0.6, 0.0));
  } else if (type === 'mace') {
    inner.add(C(0.05, 0.05, 1.0, toon('#7a4a22'), 0, -0.2, 0, 0, 0, 0, 8)); const hd = S(0.22, STEEL(), 0, 0.45, 0); outline(hd, 1.08); inner.add(hd);
    inner.add(K(0.07, 0.3, STEEL(), -0.2, 0.45, 0, 0, 0, 1.2)); inner.add(K(0.07, 0.3, STEEL(), 0.2, 0.45, 0, 0, 0, -1.2));
  } else {
    const gold = GOLD();
    inner.add(C(0.36, 0.14, 0.5, gold, 0, 0.2, 0, 0, 0, 0, 12)); inner.add(C(0.05, 0.05, 0.3, gold, 0, -0.2, 0)); inner.add(C(0.25, 0.25, 0.06, gold, 0, -0.37, 0, 0, 0, 0, 12));
    inner.add(T(0.36, 0.03, toon('#2bb3a3', { em: '#2bb3a3', ei: 0.6 }), 0, 0.45, 0, Math.PI / 2, 0, 0));
  }
  const ring = mesh(geo('tor', 0.7, 0.045, 8, 28), toon(color, { em: color, ei: 1.2 }), 0, 0.05, 0, Math.PI / 2, 0, 0, false); g.add(ring);
  g.userData.ring = ring;
  return { group: g, inner, ring };
}
