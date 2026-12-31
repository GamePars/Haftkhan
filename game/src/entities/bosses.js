// Boss actors for the end-of-خان encounters. Models are procedural; behaviour lives in game.js (BossEncounter).
import * as THREE from 'three';
import { toon, mesh, ell, B, C, K, T, S, geo, outline, GLOW_EYE, WHITE, STEEL, GOLD, sprite } from '../gfx/materials.js';

function glow(color, sx, sy, op = 0.6) { const s = sprite(color, 1, op); s.scale.set(sx, sy, 1); return s; }

/** شیر نر — خان اول */
export function buildLion() {
  const g = new THREE.Group();
  const fur = toon('#d9a04a', { hard: true }), drk = toon('#7a4a1c', { hard: true }), mane = toon('#8a4a1a', { hard: true });
  const body = ell(0.5, 0.5, 1.05, fur, 0, 1.05, 0.1); outline(body, 1.05); g.add(body);
  const head = new THREE.Group(); head.position.set(0, 1.35, -0.95); g.add(head);
  const hd = S(0.42, fur); outline(hd, 1.06); head.add(hd);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; head.add(S(0.22, mane, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.18)); }
  head.add(ell(0.2, 0.15, 0.22, toon('#e8c07a'), 0, -0.1, -0.38));
  head.add(S(0.055, toon('#1a1410'), -0.15, 0.08, -0.36, false)); head.add(S(0.055, toon('#1a1410'), 0.15, 0.08, -0.36, false));
  head.add(S(0.06, toon('#2a1a14'), 0, -0.04, -0.56, false));
  head.add(K(0.07, 0.16, drk, -0.2, 0.3, -0.1, -0.3, 0, 0)); head.add(K(0.07, 0.16, drk, 0.2, 0.3, -0.1, -0.3, 0, 0));
  const legs = [];
  for (const [x, z] of [[-0.32, -0.6], [0.32, -0.6], [-0.32, 0.7], [0.32, 0.7]]) { const l = new THREE.Group(); l.position.set(x, 0.95, z); g.add(l); l.add(mesh(geo('cap', 0.12, 0.6, 4, 8), fur, 0, -0.35, 0)); l.add(S(0.14, drk, 0, -0.85, -0.05)); legs.push(l); }
  const tail = new THREE.Group(); tail.position.set(0, 1.2, 1.1); g.add(tail); tail.add(C(0.04, 0.05, 0.9, fur, 0, 0.3, 0.3, 1.0, 0, 0)); tail.add(S(0.1, drk, 0, 0.7, 0.65));
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  return { group: g, head, legs, tail, phase: 0 };
}
export function animateLion(L, dt, st) {
  L.phase += dt * (st.run ? 14 : 3);
  L.legs.forEach((l, i) => { l.rotation.x = Math.sin(L.phase + (i % 2) * Math.PI + (i > 1 ? 0.3 : 0)) * (st.run ? 0.9 : 0.1); });
  L.head.rotation.x = st.crouch ? 0.35 : 0; L.group.rotation.x = st.crouch ? -0.18 : 0;
  L.tail.rotation.z = Math.sin(L.phase * 0.5) * 0.3;
}

/** اژدها — head & neck on a long body */
export function buildDragon() {
  const g = new THREE.Group(); g.scale.setScalar(1.5);
  const sc = toon('#3f8f5a', { hard: true }), scd = toon('#2b6b40', { hard: true }), belly = toon('#c9d98a', { hard: true });
  const neck = new THREE.Group(); g.add(neck);
  for (let i = 0; i < 5; i++) { const s = ell(0.45 - i * 0.04, 0.45 - i * 0.04, 0.5, sc, 0, 0, i * 0.8); outline(s, 1.05); neck.add(s); neck.add(ell(0.34, 0.2, 0.4, belly, 0, -0.3, i * 0.8)); }
  for (let i = 0; i < 5; i++) neck.add(K(0.1, 0.4, scd, 0, 0.5, i * 0.8 + 0.2, 0, 0, 0, 5));
  const head = new THREE.Group(); head.position.set(0, 0, -0.3); neck.add(head);
  const hd = ell(0.55, 0.5, 0.8, sc, 0, 0, -0.5); outline(hd, 1.05); head.add(hd);
  head.add(ell(0.4, 0.3, 0.6, scd, 0, -0.12, -1.1)); head.add(ell(0.3, 0.2, 0.5, belly, 0, -0.35, -1.0));
  for (const sx of [-1, 1]) { head.add(K(0.12, 0.5, scd, sx * 0.3, 0.55, -0.2, -0.4, 0, sx * 0.3)); head.add(S(0.12, GLOW_EYE(), sx * 0.38, 0.18, -0.85, false)); head.add(S(0.05, toon('#1a1410'), sx * 0.4, 0.18, -0.95, false)); }
  for (let i = 0; i < 6; i++) head.add(K(0.04, 0.18, WHITE(), -0.25 + i * 0.1, -0.25, -1.35, Math.PI, 0, 0, 4));
  const jaw = new THREE.Group(); jaw.position.set(0, -0.25, -0.9); head.add(jaw); jaw.add(ell(0.32, 0.12, 0.5, scd, 0, -0.1, -0.3));
  const fireGlow = glow('#ff7a1a', 2.5, 2.5, 0); fireGlow.position.set(0, -0.1, -1.5); head.add(fireGlow);
  const wings = [];
  for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * 0.4, 0.4, 2.6); g.add(w); const m = B(2.8, 0.08, 1.6, scd, sx * 1.5, 0, 0.4, 0, 0, 0); outline(m, 1.05); w.add(m); wings.push({ w, sx }); }
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = false; });
  return { group: g, neck, head, jaw, wings, fireGlow, phase: 0 };
}
export function animateDragon(D, dt, st) {
  D.phase += dt;
  D.wings.forEach((w) => { w.w.rotation.z = w.sx * Math.sin(D.phase * 4) * 0.35; });
  D.head.rotation.x = Math.sin(D.phase * 1.3) * 0.08;
  D.jaw.rotation.x = st.open ? 0.55 : 0.08 + Math.sin(D.phase * 2) * 0.03;
  D.fireGlow.material.opacity = st.charge ? 0.3 + st.charge * 0.7 : 0;
  D.fireGlow.scale.setScalar(2 + (st.charge || 0) * 2);
}

/** زن جادو — خان چهارم */
export function buildWitch() {
  const g = new THREE.Group();
  const robe = toon('#7a2a8a', { hard: true }), robe2 = toon('#5a1a6a', { hard: true }), skin = toon('#e8c8b8'), hair = toon('#1a0a1a');
  const body = mesh(geo('cone', 0.9, 2.4, 10), robe, 0, 1.2, 0); outline(body, 1.05); g.add(body);
  g.add(T(0.86, 0.06, GOLD(), 0, 0.3, 0, Math.PI / 2, 0, 0));
  const torso = ell(0.42, 0.5, 0.35, robe2, 0, 2.2, 0); g.add(torso);
  const head = new THREE.Group(); head.position.set(0, 2.9, 0); g.add(head);
  head.add(S(0.3, skin)); head.add(ell(0.42, 0.5, 0.42, hair, 0, 0.1, 0.1));
  head.add(S(0.04, toon('#6a1a8a', { em: '#c060ff', ei: 1.5 }), -0.11, 0.03, -0.26, false)); head.add(S(0.04, toon('#6a1a8a', { em: '#c060ff', ei: 1.5 }), 0.11, 0.03, -0.26, false));
  head.add(K(0.5, 0.8, robe2, 0, 0.55, 0.05, 0, 0, 0, 8)); // pointed hat
  const arm = new THREE.Group(); arm.position.set(0.5, 2.3, 0); g.add(arm); arm.add(mesh(geo('cap', 0.09, 0.7, 4, 8), robe2, 0.25, 0.05, -0.2, 0, 0, 1.2));
  arm.add(C(0.03, 0.03, 1.2, toon('#4a2a1a'), 0.7, 0.1, -0.4, 0, 0, 1.2)); const orb = S(0.14, toon('#ff6aff', { em: '#ff3aff', ei: 2 }), 0.95, 0.2, -0.5, false); arm.add(orb);
  const aura = glow('#c060ff', 3.5, 4.5, 0.22); aura.position.y = 1.8; g.add(aura);
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  return { group: g, head, arm, orb, aura, phase: 0 };
}
export function animateWitch(W, dt, st) {
  W.phase += dt;
  W.group.position.y = Math.sin(W.phase * 1.5) * 0.15;
  W.arm.rotation.x = st.cast ? -1.4 : -0.3 + Math.sin(W.phase * 1.2) * 0.1;
  W.orb.scale.setScalar(st.cast ? 1.8 : 1 + Math.sin(W.phase * 4) * 0.15);
  W.aura.material.opacity = 0.25 + Math.sin(W.phase * 2) * 0.08 + (st.cast ? 0.4 : 0);
  // once revealed (phase 2) her aura turns from violet to a cold, menacing crimson
  W.aura.material.color.set(st.revealed ? '#ff2a5a' : '#c060ff');
  W.aura.scale.set(3.5, st.revealed ? 5.2 : 4.5, 1);
}

/** اولاد — مرزبان مازندران with a lasso */
export function buildOlad() {
  const g = new THREE.Group();
  const armor = toon('#b8925a', { hard: true }), armor2 = toon('#8a6a3a', { hard: true }), skin = toon('#d9a977'), hair = toon('#1a1010'), red = toon('#c0392b');
  const torso = B(0.9, 1.1, 0.6, armor, 0, 1.7, 0); outline(torso, 1.04); g.add(torso);
  g.add(B(1.0, 0.2, 0.7, armor2, 0, 1.1, 0)); g.add(B(0.4, 0.5, 0.1, GOLD(), 0, 1.8, -0.35, 0, 0, 0, false));
  const head = new THREE.Group(); head.position.set(0, 2.65, 0); g.add(head);
  const hd = S(0.3, skin); outline(hd, 1.06); head.add(hd); head.add(B(0.4, 0.3, 0.2, hair, 0, -0.1, 0.15));
  head.add(C(0.34, 0.3, 0.25, armor2, 0, 0.25, 0, 0, 0, 0, 10)); head.add(K(0.06, 0.25, red, 0, 0.5, 0));
  head.add(S(0.035, toon('#1a1410'), -0.1, 0.05, -0.27, false)); head.add(S(0.035, toon('#1a1410'), 0.1, 0.05, -0.27, false));
  const legs = [];
  for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * 0.25, 1.1, 0); g.add(l); l.add(B(0.3, 1.1, 0.35, armor2, 0, -0.55, 0)); legs.push(l); }
  const armR = new THREE.Group(); armR.position.set(0.6, 2.1, 0); g.add(armR); armR.add(mesh(geo('cap', 0.12, 0.8, 4, 8), skin, 0.1, 0.1, -0.3, 1.2, 0, 0.4));
  const rope = new THREE.Group(); rope.position.set(0.5, 0.5, -0.9); armR.add(rope);
  for (let i = 0; i < 10; i++) rope.add(S(0.045, toon('#d9c9a0'), Math.cos(i / 10 * Math.PI * 2) * 0.55, Math.sin(i / 10 * Math.PI * 2) * 0.55, 0));
  g.add(B(0.25, 0.9, 0.3, armor2, -0.6, 1.7, 0));
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  return { group: g, head, armR, rope, legs, phase: 0 };
}
export function animateOlad(O, dt, st) {
  O.phase += dt;
  O.rope.rotation.z = O.phase * (st.swing ? 9 : 2); O.rope.rotation.x = st.swing ? 0.6 : 1.3;
  O.armR.rotation.x = st.swing ? -0.9 : -0.2;
  O.group.position.y = Math.abs(Math.sin(O.phase * 6)) * 0.05;
}

/** ارژنگ دیو — general of Mazandaran's army */
export function buildArjang() {
  const g = new THREE.Group();
  const skin = toon('#5a3a6a', { hard: true }), iron = toon('#7a4a2a', { hard: true }), ironD = toon('#3a2a1a', { hard: true }), hair = toon('#e9e2d6', { hard: true });
  const torso = B(1.4, 1.5, 0.9, iron, 0, 2.3, 0); outline(torso, 1.04); g.add(torso);
  g.add(B(1.2, 0.6, 0.95, skin, 0, 1.25, 0)); g.add(B(1.5, 0.2, 1.0, ironD, 0, 1.55, 0));
  for (let i = 0; i < 4; i++) g.add(S(0.12, GOLD(), -0.6 + i * 0.4, 2.6, -0.5, false));
  const head = new THREE.Group(); head.position.set(0, 3.5, 0); g.add(head);
  const hd = S(0.48, skin); outline(hd, 1.05); head.add(hd);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; head.add(S(0.2, hair, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.14)); }
  head.add(S(0.11, GLOW_EYE(), -0.2, 0.08, -0.42, false)); head.add(S(0.11, GLOW_EYE(), 0.2, 0.08, -0.42, false));
  head.add(B(0.4, 0.1, 0.06, WHITE(), 0, -0.26, -0.46)); head.add(C(0.55, 0.55, 0.3, ironD, 0, 0.5, 0.05, 0, 0, 0, 10)); head.add(K(0.1, 0.5, ironD, 0, 0.9, 0.05));
  const arms = [];
  for (const sx of [-1, 1]) { const a = new THREE.Group(); a.position.set(sx * 0.9, 2.9, 0); g.add(a); const m = B(0.4, 1.2, 0.4, skin, 0, -0.6, 0); outline(m, 1.05); a.add(m); a.add(S(0.22, skin, 0, -1.25, 0)); arms.push(a); }
  const spear = new THREE.Group(); spear.position.set(0, -1.2, 0); arms[1].add(spear); spear.add(C(0.05, 0.05, 3.4, toon('#6b4a2a'), 0, 0, 0, 0, 0, 0, 6)); spear.add(K(0.14, 0.6, STEEL(), 0, 1.9, 0, 0, 0, 0, 6));
  const legs = [];
  for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * 0.4, 1.0, 0); g.add(l); l.add(B(0.45, 1.0, 0.5, skin, 0, -0.5, 0)); legs.push(l); }
  const aura = glow('#ff5a3a', 4, 5, 0.18); aura.position.y = 2.5; g.add(aura);
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) o.castShadow = true; });
  return { group: g, head, arms, legs, spear, aura, phase: 0 };
}
export function animateArjang(A, dt, st) {
  A.phase += dt * (st.run ? 11 : 3);
  A.legs.forEach((l, i) => { l.rotation.x = Math.sin(A.phase + i * Math.PI) * (st.run ? 0.8 : 0.05); });
  A.arms.forEach((a, i) => { a.rotation.x = Math.sin(A.phase + i * Math.PI) * (st.run ? 0.6 : 0.05) + (i === 1 ? -0.5 : 0); });
  A.group.rotation.x = st.run ? 0.2 : 0;
  A.aura.material.opacity = 0.25 + Math.sin(A.phase * 2) * 0.08;
}
