// Blender-built bosses (assets/models/characters/*.glb) posed procedurally on their bone rigs.
// Handle contracts (game.js / encounters.js, §7.2) are unchanged; every boss is built facing +Z (toward the
// approaching hero / camera), so the encounter actors at the roadside (group.rotation.y = -π/2) face the road.
import * as THREE from 'three';
import { loadCharacter } from './actors.js';
import { sprite } from '../gfx/materials.js';

/** a boss: stylized + rigged model inside a wrapper group (the model is turned to face +Z). */
function boss(name, opts = {}) {
  const { root, rig, mats } = loadCharacter(name, { outline: 0.02, rim: 0.3, ...opts });
  const group = new THREE.Group();
  root.rotation.y = Math.PI; // rig built in the model's own frame (−Z forward); the wrapper turns it toward the hero
  group.add(root);
  const n = (k) => rig.node(k);
  group.traverse((o) => { if (o.isMesh && !o.userData.isOutline) o.castShadow = true; });
  return { group, root, rig, mats, n };
}

// ------------------------------------------------------------------ شیرِ بیشه — lion of the grove
/** L: { group, head, jaw, mane, legs[4] (bone objects with .rotation.x), tail, phase }; animateLion(L, dt, { run, crouch }) */
export function buildLion() {
  const B = boss('lion', { outline: 0.025, rim: 0.3, rimColor: '#ffe9c8' });
  const L = { group: B.group, root: B.root, rig: B.rig, phase: 0, head: B.n('head'), jaw: B.n('jaw'), neck: B.n('neck'), mane: B.n('mane'),
    tail: B.n('tail_1'), tail2: B.n('tail_2'),
    legs: [B.n('leg_FL_upper'), B.n('leg_FR_upper'), B.n('leg_BL_upper'), B.n('leg_BR_upper')],
    lowers: [B.n('leg_FL_lower'), B.n('leg_FR_lower'), B.n('leg_BL_lower'), B.n('leg_BR_lower')] };
  return L;
}
export function animateLion(L, dt, st) {
  L.phase += dt * (st.run ? 11 : 2.2);
  const ph = L.phase, R = L.rig, crouch = st.crouch ? 1 : 0, run = st.run ? 1 : 0;
  R.reset();
  const legs = [['leg_FL', 0], ['leg_FR', 0.35], ['leg_BL', Math.PI], ['leg_BR', Math.PI + 0.35]];
  for (const [k, off] of legs) {
    const p = ph + off;
    R.rot(k + '_upper', Math.sin(p) * 0.9 * run * (1 - crouch * 0.8) + crouch * (k.includes('_F') ? 0.5 : -0.6));
    R.rot(k + '_lower', -Math.max(0, -Math.cos(p)) * 0.9 * run * (1 - crouch) + crouch * (k.includes('_F') ? -0.9 : 0.9));
  }
  R.move('body', 0, -crouch * 0.18 + Math.abs(Math.sin(ph)) * 0.05 * run, 0);
  R.rot('body', 0.05 * run + crouch * 0.08);
  R.rot('neck', -0.1 * run - crouch * 0.35 + Math.sin(ph * 0.5) * 0.04);
  R.rot('head', crouch * 0.35 + Math.sin(ph * 0.5 + 1) * 0.05 - run * 0.1);
  R.rot('jaw', 0.05 + crouch * 0.45 + Math.max(0, Math.sin(ph * 0.5)) * 0.1 * run);
  R.rot('mane', Math.sin(ph * 2.1) * 0.04 * run, 0, Math.sin(ph) * 0.05 * run);
  R.rot('tail_1', Math.sin(ph) * 0.1 * run, 0, Math.sin(ph * 0.5) * 0.3);
  R.rot('tail_2', 0, 0, Math.sin(ph * 0.5 - 0.6) * 0.35);
  L.group.rotation.x = st.crouch ? -0.18 : 0;
}

// ------------------------------------------------------------------ اژدها — Persian azhdaha (flying serpent)
/** D: { group, neck, head, jaw, wings[{ w, sx }], fireGlow, phase, hitT }; animateDragon(D, dt, { open, charge }) */
export function buildDragon() {
  const B = boss('dragon', { outline: 0.03, rim: 0.35, rimColor: '#9fd8ff', lift: 0.08 });
  const D = { group: B.group, root: B.root, rig: B.rig, phase: 0, hitT: 0,
    neck: B.n('neck_2'), neckBones: ['neck_1', 'neck_2', 'neck_3', 'neck_4'].map(B.n), head: B.n('head'), jaw: B.n('jaw'),
    wings: [{ w: B.n('wing_L_inner'), o: B.n('wing_L_outer'), sx: -1 }, { w: B.n('wing_R_inner'), o: B.n('wing_R_outer'), sx: 1 }],
    tail: ['tail_1', 'tail_2', 'tail_3'].map(B.n) };
  D.fireGlow = sprite('#ff7a1a', 2.5, 0);
  D.fireGlow.position.set(0, -0.35, -1.7); D.fireGlow.scale.set(2.5, 2.5, 1); // just past the mouth (head-bone space)
  D.head.add(D.fireGlow);
  return D;
}
export function animateDragon(D, dt, st) {
  D.phase += dt * (st.charge > 0 ? 7 : 3.2);
  const ph = D.phase, R = D.rig, charge = Math.min(1, st.charge || 0), open = st.open ? 1 : 0, dive = st.dive ? 1 : 0, hurt = st.hurt ? 1 : 0;
  R.reset();
  if (hurt) { R.add('neck_1', 0.3, 0, 0.25); R.add('neck_2', 0.2, 0, 0.2); R.add('head', -0.4, 0.3, 0); R.add('jaw', 0.5, 0, 0); D.root.rotation.z = Math.sin(D.phase * 3) * 0.06; } // wounded: the neck reels, the jaw hangs open
  for (const w of D.wings) {
    R.rot(w.sx < 0 ? 'wing_L_inner' : 'wing_R_inner', 0, 0, w.sx * Math.sin(ph * 4) * (0.35 + charge * 0.15));
    R.rot(w.sx < 0 ? 'wing_L_outer' : 'wing_R_outer', 0, 0, w.sx * Math.sin(ph * 4 - 0.8) * 0.4);
  }
  // the neck rears back when charging, then strikes down toward the lane; the head bobs; the tail undulates
  for (let i = 0; i < 4; i++) {
    const k = i + 1;
    R.rot('neck_' + k, Math.sin(ph * 1.3 - i * 0.5) * 0.06 + charge * (i < 2 ? 0.18 : -0.1) + open * 0.1 * (i + 1), Math.sin(ph * 0.7 - i * 0.4) * 0.05, 0);
  }
  R.rot('head', Math.sin(ph * 1.3) * 0.08 + open * 0.2 + charge * 0.25 + dive * 0.55, Math.sin(ph * 0.6) * 0.06, 0);
  R.rot('jaw', open ? 0.55 : 0.08 + Math.sin(ph * 2) * 0.03 + dive * 0.45, 0, 0);
  D.tail.forEach((tb, i) => R.rot('tail_' + (i + 1), Math.sin(ph * 1.5 - i * 0.6) * 0.12, Math.sin(ph * 1.1 - i * 0.7) * 0.18, 0));
  D.root.position.y = Math.sin(ph * 0.9) * 0.25 - dive * 0.6;
  if (!hurt) D.root.rotation.z = Math.sin(ph * 0.5) * 0.04 + dive * Math.sin(ph * 9) * 0.05;
  D.root.rotation.x = dive * -0.55; // the dive: nose down toward the lane
  D.fireGlow.material.opacity = (open || dive ? 0.85 : 0.18) + Math.sin(ph * 6) * 0.08 * (open || dive ? 1 : 0);
  const s = (open ? 2.2 : 0.7) + Math.sin(ph * 5) * 0.25 * open;
  D.fireGlow.scale.set(s, s, 1);
}

// ------------------------------------------------------------------ زنِ جادو — the witch (fair / hag)
/** W: { group, head, arm, orb, aura, phase }; animateWitch(W, dt, { cast, revealed }) */
export function buildWitch() {
  const B = boss('witch', { outline: 0.022, rim: 0.35, rimColor: '#ffd0f8', lift: 0.1 });
  const forms = { fair: [], hag: [] };
  B.root.traverse((o) => { if (o.isMesh && !o.userData.isOutline) (o.name.startsWith('witch_hag') ? forms.hag : forms.fair).push(o); });
  const W = { group: B.group, root: B.root, rig: B.rig, phase: 0, forms, revealed: false, head: B.n('head'), jaw: B.n('jaw'),
    arm: B.n('arm_R_upper'), armL: B.n('arm_L_upper'), hair: [B.n('hair_1'), B.n('hair_2')], veil: ['veil_1', 'veil_2', 'veil_3'].map(B.n) };
  W.orb = sprite('#c060ff', 1.6, 0.0);
  W.orb.position.set(0.02, -0.1, 0.03); // the GLB orb sits in the right hand
  B.n('arm_R_fore').add(W.orb);
  W.aura = sprite('#b040ff', 4.5, 0.2); W.aura.position.y = 1.4; B.group.add(W.aura);
  return W;
}
export function setWitchForm(W, revealed) {
  W.revealed = revealed;
  for (const m of W.forms.fair) m.visible = !revealed;
  for (const m of W.forms.hag) m.visible = revealed;
  W.aura.material.color.set(revealed ? '#6a2a8a' : '#c060ff');
}
export function animateWitch(W, dt, st) {
  W.phase += dt * (st.cast ? 7 : 2.2);
  const ph = W.phase, R = W.rig, cast = st.cast ? 1 : 0, hag = st.revealed ? 1 : 0;
  if (!!st.revealed !== W.revealed) setWitchForm(W, !!st.revealed);
  R.reset();
  // the casting arm lifts the orb; the other arm spreads; the body sways, the train and hair float
  R.rot('arm_R_upper', 0.3 + cast * 1.1 + Math.sin(ph) * 0.08, 0, -0.12 - cast * 0.25);
  R.rot('arm_R_fore', 0.5 + cast * 0.5);
  R.rot('arm_L_upper', 0.25 + Math.sin(ph * 0.7) * 0.12, 0, 0.18 + cast * 0.35);
  R.rot('arm_L_fore', 0.45 + cast * 0.3);
  R.rot('body', 0.03 * Math.sin(ph * 0.5) + hag * 0.12, Math.sin(ph * 0.4) * 0.08, 0);
  R.rot('head', Math.sin(ph * 0.8) * 0.05 - cast * 0.1 + hag * 0.15, Math.sin(ph * 0.5) * 0.12, 0);
  R.rot('jaw', 0.02 + cast * 0.18 + Math.max(0, Math.sin(ph * 0.9)) * 0.04);
  W.hair.forEach((h, i) => R.rot(i ? 'hair_2' : 'hair_1', Math.sin(ph * 0.6 - i * 0.5) * 0.05 - 0.05 * cast, 0, Math.sin(ph * 0.4 - i * 0.7) * 0.06));
  W.veil.forEach((v, i) => R.rot('veil_' + (i + 1), Math.sin(ph * 0.5 - i * 0.8) * 0.04 * (i + 1), Math.sin(ph * 0.3 - i * 0.9) * 0.05 * (i + 1), 0));
  W.orb.material.opacity = (cast ? 0.85 : 0.3) + Math.sin(ph * 2.5) * 0.1;
  const s = 1 + Math.sin(ph * 2.5) * 0.12 + cast * 0.6;
  W.orb.scale.set(s, s, 1);
  W.aura.material.opacity = 0.12 + Math.sin(ph * 1.5) * 0.05 + cast * 0.25;
}

// ------------------------------------------------------------------ اولاد — young border lord with a lasso
/** O: { group, head, armR, rope, legs, phase }; animateOlad(O, dt, { swing }) */
export function buildOlad() {
  const B = boss('olad', { outline: 0.022, rim: 0.32, rimColor: '#ffe9c8', lift: 0.12 });
  const O = { group: B.group, root: B.root, rig: B.rig, phase: 0, head: B.n('head'), armR: B.n('arm_R_upper'), armRf: B.n('arm_R_fore'), armL: B.n('arm_L_upper'),
    rope: B.n('lasso'), plume: B.n('plume'), legs: [B.n('leg_L_upper'), B.n('leg_R_upper')], lowers: [B.n('leg_L_lower'), B.n('leg_R_lower')] };
  return O;
}
export function animateOlad(O, dt, st) {
  O.phase += dt * (st.swing ? 9 : 2);
  const ph = O.phase, R = O.rig, swing = st.swing ? 1 : 0, struggle = st.struggle ? 1 : 0, bound = st.bound ? 1 : 0;
  R.reset();
  if (struggle) { R.add('body', 0, Math.sin(O.phase * 6) * 0.25, 0); R.add('head', 0, Math.sin(O.phase * 5) * 0.2, 0.1); } // he pulls against the rope
  if (bound) { R.rot('arm_L_upper', 0.2, 0, 0.9); R.rot('arm_R_upper', 0.2, 0, -0.9); R.rot('arm_L_fore', 1.2); R.rot('arm_R_fore', 1.2); } // arms tied
  // the lasso arm rises and twirls the loop overhead; at rest the loop hangs beside the horse-less lord
  R.rot('arm_R_upper', 0.35 + swing * 1.3, 0, -0.2 - swing * 0.35);
  R.rot('arm_R_fore', 0.55 + swing * 0.5);
  R.rot('lasso', (swing ? 0.6 : 1.3) + Math.sin(ph) * 0.08, O.phase * (swing ? 9 : 2), 0);
  R.rot('arm_L_upper', 0.3 + Math.sin(ph * 0.5) * 0.08, 0, 0.15);
  R.rot('arm_L_fore', 0.6);
  O.legs.forEach((l, i) => { R.rot(i ? 'leg_R_upper' : 'leg_L_upper', Math.sin(ph + i * Math.PI) * 0.25 * (1 - swing) + swing * 0.3); R.rot(i ? 'leg_R_lower' : 'leg_L_lower', -0.3 - swing * 0.4); });
  R.move('body', 0, Math.abs(Math.sin(ph * 2)) * 0.05, 0);
  R.rot('body', 0.06 + swing * 0.08);
  R.rot('head', Math.sin(ph * 0.5) * 0.04, Math.sin(ph * 0.3) * 0.1, 0);
  R.rot('plume', Math.sin(ph * 2) * 0.1, 0, Math.sin(ph * 1.3) * 0.1);
}

// ------------------------------------------------------------------ ارژنگ دیو — div general with a spear
/** A: { group, head, arms[2], legs[2], spear, aura, phase }; animateArjang(A, dt, { run }) */
export function buildArjang() {
  const B = boss('arjang', { outline: 0.025, rim: 0.32, rimColor: '#ffc8a0', lift: 0.1 });
  const A = { group: B.group, root: B.root, rig: B.rig, phase: 0, head: B.n('head'), jaw: B.n('jaw'), mane: B.n('mane'),
    arms: [{ up: B.n('arm_L_upper'), fore: B.n('arm_L_fore') }, { up: B.n('arm_R_upper'), fore: B.n('arm_R_fore') }],
    legs: [B.n('leg_L_upper'), B.n('leg_R_upper')], lowers: [B.n('leg_L_lower'), B.n('leg_R_lower')], spear: B.n('spear') };
  A.aura = sprite('#ff6a3a', 5, 0.2); A.aura.position.y = 2.2; B.group.add(A.aura);
  return A;
}
export function animateArjang(A, dt, st) {
  A.phase += dt * (st.run ? 10 : 2);
  const ph = A.phase, R = A.rig, run = st.run ? 1 : 0, tired = st.tired ? 1 : 0;
  R.reset();
  if (tired) { R.rot('body', 0.22, 0, 0); R.rot('head', 0.18, Math.sin(ph * 0.8) * 0.08, 0); R.rot('arm_L_upper', -0.2, 0, 0.3); } // exhausted: bent forward, spear low
  A.legs.forEach((l, i) => {
    const k = i ? 'leg_R' : 'leg_L';
    R.rot(k + '_upper', Math.sin(ph + i * Math.PI) * 0.8 * run);
    R.rot(k + '_lower', -Math.max(0, -Math.cos(ph + i * Math.PI)) * 1.1 * run - 0.1);
  });
  // the spear is couched forward in the right hand, levelled when charging; the left arm swings
  R.rot('arm_R_upper', 0.5 + run * 0.5 + Math.sin(ph + Math.PI) * 0.12 * run, 0, -0.15);
  R.rot('arm_R_fore', 0.6 + run * 0.6);
  R.rot('spear', 0.2 - run * 0.25, 0, run * 0.05);
  R.rot('arm_L_upper', Math.sin(ph) * 0.6 * run + 0.2, 0, 0.12);
  R.rot('arm_L_fore', 0.5 + run * 0.3);
  R.rot('head', Math.sin(ph * 2) * 0.04 - run * 0.08, Math.sin(ph * 0.5) * 0.1, 0);
  R.rot('jaw', 0.06 + run * 0.2 + Math.max(0, Math.sin(ph * 0.5)) * 0.06 * run);
  R.rot('mane', Math.sin(ph * 2) * 0.05, 0, Math.sin(ph * 1.5) * 0.05);
  R.move('body', 0, Math.abs(Math.sin(ph)) * 0.06 * run, 0);
  R.rot('body', 0.05 * run);
  A.group.rotation.x = st.run ? 0.2 : 0;
  A.aura.material.opacity = 0.12 + Math.sin(ph * 2) * 0.05 + run * 0.2 - tired * 0.1;
}
