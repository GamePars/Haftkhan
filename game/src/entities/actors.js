// سپید دیو (the chaser) and سیمرغ (flight guide).
import * as THREE from 'three';
import { toon, mesh, ell, B, C, K, T, S, geo, outline, GLOW_EYE, WHITE, sprite } from '../gfx/materials.js';

export function buildDiv() {
  const g = new THREE.Group();
  const skin = toon('#3a3230', { hard: true }), mane = toon('#e9e2d6', { hard: true }), iron = toon('#9aa0ab', { hard: true }), ironDark = toon('#4a505a', { hard: true }), stone = toon('#8d8f94', { hard: true });
  const torso = B(1.25, 1.25, 0.8, iron, 0, 2.0, 0); outline(torso, 1.04); g.add(torso);
  g.add(B(1.05, 0.55, 0.85, skin, 0, 1.22, 0));
  g.add(B(1.3, 0.18, 0.9, ironDark, 0, 1.5, 0));
  const head = new THREE.Group(); head.position.set(0, 3.05, 0); g.add(head);
  const hd = S(0.42, skin); outline(hd, 1.05); head.add(hd);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; head.add(S(0.2, mane, Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.12)); } // «چون شیر موی»
  head.add(S(0.1, GLOW_EYE(), -0.17, 0.06, -0.36, false)); head.add(S(0.1, GLOW_EYE(), 0.17, 0.06, -0.36, false));
  head.add(B(0.2, 0.05, 0.06, mane, -0.17, 0.2, -0.38, 0, 0, 0.4)); head.add(B(0.2, 0.05, 0.06, mane, 0.17, 0.2, -0.38, 0, 0, -0.4));
  head.add(B(0.34, 0.1, 0.06, WHITE(), 0, -0.22, -0.4, 0, 0, 0, false)); head.add(S(0.08, skin, 0, -0.08, -0.42));
  head.add(C(0.47, 0.47, 0.28, ironDark, 0, 0.42, 0.05, 0, 0, 0, 10)); head.add(K(0.07, 0.4, ironDark, 0, 0.75, 0.05));
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 0.78, 2.5, 0); g.add(arm);
    const a = B(0.34, 1.0, 0.34, skin, 0, -0.5, 0); outline(a, 1.06); arm.add(a); arm.add(S(0.19, skin, 0, -1.05, 0));
    g.add(S(0.3, ironDark, side * 0.72, 2.55, 0));
    arms.push(arm);
  }
  const armR = arms[1];
  const ms = C(0.6, 0.6, 0.32, stone, 0, -1.15, -0.55, Math.PI / 2, 0, 0, 14); outline(ms, 1.05); armR.add(ms); armR.add(C(0.12, 0.12, 0.4, ironDark, 0, -1.15, -0.55, Math.PI / 2, 0, 0));
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * 0.34, 1.0, 0); g.add(leg);
    leg.add(B(0.38, 0.65, 0.42, skin, 0, -0.33, 0));
    const knee = new THREE.Group(); knee.position.set(0, -0.65, 0); leg.add(knee);
    knee.add(B(0.32, 0.55, 0.36, skin, 0, -0.28, 0)); knee.add(B(0.36, 0.14, 0.55, ironDark, 0, -0.6, -0.1));
    legs.push({ leg, knee });
  }
  const aura = sprite('#ff4a3a', 5, 0.22); aura.position.y = 2.2; g.add(aura);
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  return { group: g, head, arms, legs, aura, phase: 0 };
}
export function animateDiv(D, dt, st) {
  D.phase += dt * st.cadence;
  const ph = D.phase;
  D.legs.forEach((L, i) => { const p = ph + i * Math.PI; L.leg.rotation.x = Math.sin(p) * 0.8; L.knee.rotation.x = -Math.max(0, -Math.cos(p)) * 1.1; });
  D.arms.forEach((A, i) => { A.rotation.x = Math.sin(ph + i * Math.PI + Math.PI) * 0.7 + 0.3 + (i === 1 ? st.raise : 0); A.rotation.z = (i ? -1 : 1) * 0.15; });
  D.group.position.y = Math.abs(Math.sin(ph)) * 0.12;
  D.group.rotation.x = 0.12 + Math.sin(ph * 2) * 0.03 + (st.lunge || 0);
  D.head.rotation.y = Math.sin(ph * 0.5) * 0.15;
  D.aura.material.opacity = 0.25 + Math.sin(ph * 3) * 0.1 + (st.lunge || 0) * 0.6;
}

export function buildSimorgh() {
  const g = new THREE.Group();
  const orange = toon('#f09a35', { hard: true }), orange2 = toon('#e07a22', { hard: true }), teal = toon('#2bb3a3', { em: '#1a8a7a', ei: 0.35 }), yellow = toon('#f7cf5c', { hard: true });
  const body = ell(0.78, 0.54, 0.96, orange, 0, 0, 0); outline(body, 1.05); g.add(body);
  const hd = S(0.32, orange, 0, 0.5, -0.95); outline(hd, 1.06); g.add(hd);
  g.add(K(0.12, 0.45, yellow, 0, 0.45, -1.35, -Math.PI / 2, 0, 0, 6));
  for (let i = -1; i <= 1; i++) g.add(K(0.05, 0.5, teal, i * 0.1, 0.85, -0.8, -0.5, 0, i * 0.3, 5));
  g.add(S(0.05, toon('#1a1410'), -0.17, 0.58, -1.12, false)); g.add(S(0.05, toon('#1a1410'), 0.17, 0.58, -1.12, false));
  for (let i = -2; i <= 2; i++) { // tail feathers
    const f = new THREE.Group(); f.position.set(0, 0.1, 0.9); f.rotation.y = i * 0.22; f.rotation.x = 0.95 + Math.abs(i) * 0.12; g.add(f);
    const a = B(0.1, 0.06, 1.6, i % 2 ? orange2 : orange, 0, 0, 0.8); outline(a, 1.1); f.add(a); f.add(B(0.14, 0.07, 0.5, teal, 0, 0, 1.7));
  }
  const wings = [];
  for (const side of [-1, 1]) {
    const inner = new THREE.Group(); inner.position.set(side * 0.55, 0.25, 0); g.add(inner);
    const a = B(1.7, 0.08, 1.1, orange, side * 0.85, 0, 0); outline(a, 1.08); inner.add(a);
    const outer = new THREE.Group(); outer.position.set(side * 1.7, 0, 0); inner.add(outer);
    const b = B(1.5, 0.06, 0.85, orange2, side * 0.75, 0, -0.1); outline(b, 1.08); outer.add(b); outer.add(B(0.5, 0.07, 0.7, teal, side * 1.45, 0, -0.15));
    wings.push({ inner, outer, side });
  }
  const glow = sprite('#ffd27a', 8, 0.6); glow.scale.set(10, 7, 1); g.add(glow);
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = false; });
  return { group: g, wings, body };
}
export function animateSimorgh(SM, t) {
  for (const w of SM.wings) {
    w.inner.rotation.z = w.side * Math.sin(t * 6.5) * 0.5;
    w.outer.rotation.z = w.side * Math.sin(t * 6.5 - 0.7) * 0.45;
  }
  SM.group.rotation.z = Math.sin(t * 1.5) * 0.05;
  SM.group.rotation.x = Math.sin(t * 1.1) * 0.04;
}

/** میش راهنما — the guide sheep of the second khan (پر از آب، نیک‌رو). Purely a visual hint. */
export function buildSheep() {
  const g = new THREE.Group();
  const wool = toon('#f3ecdc', { hard: true }), face = toon('#3a2a22', { hard: true }), leg = toon('#3a2a22');
  const body = ell(0.42, 0.34, 0.6, wool, 0, 0.62, 0); outline(body, 1.05); g.add(body);
  for (let i = 0; i < 7; i++) g.add(S(0.16 + (i % 3) * 0.04, wool, Math.cos(i * 2.1) * 0.32, 0.7 + Math.sin(i * 1.3) * 0.18, Math.sin(i * 1.7) * 0.4, false));
  const head = new THREE.Group(); head.position.set(0, 0.78, -0.62); g.add(head);
  head.add(ell(0.17, 0.17, 0.24, face, 0, 0, -0.08));
  for (const sx of [-1, 1]) { const e = C(0.02, 0.06, 0.26, face, sx * 0.17, 0.1, 0, 0, 0, sx * 0.9, 6); head.add(e); }
  head.add(S(0.03, toon('#1a1410'), -0.08, 0.04, -0.3, false)); head.add(S(0.03, toon('#1a1410'), 0.08, 0.04, -0.3, false));
  const legs = [];
  for (const [x, z] of [[-0.22, -0.3], [0.22, -0.3], [-0.22, 0.34], [0.22, 0.34]]) { const l = new THREE.Group(); l.position.set(x, 0.36, z); g.add(l); l.add(C(0.05, 0.05, 0.36, leg, 0, -0.18, 0, 0, 0, 0, 6)); legs.push(l); }
  g.add(S(0.09, wool, 0, 0.78, 0.62, false));
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  return { group: g, legs, head, phase: 0 };
}
export function animateSheep(SH, t) {
  SH.phase = t * 14;
  SH.legs.forEach((l, i) => { l.rotation.x = Math.sin(SH.phase + (i % 2) * Math.PI + (i > 1 ? 0.4 : 0)) * 0.8; });
  SH.head.rotation.x = Math.sin(t * 6) * 0.12;
}
