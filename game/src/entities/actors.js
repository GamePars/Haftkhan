// Blender-built actors (assets/models/characters/*.glb, posed procedurally on their bone rigs):
// Div Sepid (the chaser), Simorgh (flight guide), the guide sheep, and the div soldier (khan-6 charger).
// Handle contracts (game.js / encounters.js) are those of §7.2 — see each build function.
import * as THREE from 'three';
import { instantiate } from '../gfx/assets.js';
import { stylize, stylized } from '../gfx/stylize.js';
import { Rig } from '../gfx/rig.js';
import { sprite } from '../gfx/materials.js';
import '../gfx/models.characters.js';

const PLACEHOLDER = new THREE.MeshBasicMaterial(); // replaced by stylize() right after instantiate
/** load a Blender character: stylized (outline + rim) and rigged. Vertex-colour mats get a low specular unless metal;
 * `lift` (0..1) adds a faint emissive floor so dark outfits stay readable in the dim zones (night / twilight). */
export function loadCharacter(name, { outline = 0.02, rim = 0.3, rimColor, unique = false, lift = 0 } = {}) {
  const inst = instantiate(name, { material: () => PLACEHOLDER });
  const root = inst.root;
  // vertex-colour materials are rebuilt here (stylize() zeroes `em` after the hook): a low specular; `lift` adds an emissive
  // floor proportional to the vertex colour, so the dark zones (twilight / night) keep the costumes readable instead of black.
  stylize(root, { outline: { thickness: outline }, rim, rimColor, unique, hook: (info, m) => {
    const nm = (info.name || '');
    if (!nm.startsWith('VC')) return null;
    const metal = nm.includes('metal');
    return vLiftMaterial({ rim, rimColor, spec: metal ? 0.5 : 0.06, specPower: metal ? 90 : 40, lift });
  } });
  const rig = new Rig(root);
  const mats = {};
  root.traverse((m) => { if (m.isMesh && !m.userData.isOutline && m.material && m.material.isMaterial) mats[m.name.split('.')[0]] = m.material; });
  return { root, rig, mats };
}

/** stylized vertex-colour material with an albedo-proportional emissive floor (0 < lift ≤ 0.25). */
const vLiftCache = new Map();
export function vLiftMaterial({ rim = 0.3, rimColor, spec = 0.06, specPower = 40, lift = 0 }) {
  const key = [rim, rimColor, spec, specPower, lift].join('|');
  if (vLiftCache.has(key)) return vLiftCache.get(key);
  const base = stylized('#ffffff', { vertexColors: true, rim, rimColor, spec, specPower, em: new THREE.Color(lift, lift, lift) });
  const m = base.clone();
  const prev = base.onBeforeCompile.bind(base);
  m.onBeforeCompile = (shader) => {
    prev(shader);
    if (lift > 0) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb * 2.0;');
  };
  m.customProgramCacheKey = () => 'stylized-vlift' + (lift > 0 ? '' : '-0');
  m.userData.style = base.userData.style;
  vLiftCache.set(key, m);
  return m;
}

// ------------------------------------------------------------------ دیو سپید — the chaser
export function buildDiv() {
  const { root, rig, mats } = loadCharacter('div_sepid', { outline: 0.025, rim: 0.16, rimColor: '#8a9ac0', lift: 0.05 });   // black skin: a light rim would wash the limbs out
  const n = (k) => rig.node(k);
  const D = { group: root, rig, mats, head: n('head'), jaw: n('jaw'), mane: n('mane'), phase: 0,
    arms: [{ up: n('arm_L_upper'), fore: n('arm_L_fore'), hand: n('arm_L_fore') }, { up: n('arm_R_upper'), fore: n('arm_R_fore'), hand: n('arm_R_fore'), club: n('club') }],
    legs: [{ leg: n('leg_L_upper'), knee: n('leg_L_lower') }, { leg: n('leg_R_upper'), knee: n('leg_R_lower') }],
    tail: [n('tail_1'), n('tail_2')] };
  D.aura = sprite('#ff4a3a', 5, 0.22); D.aura.position.y = 2.2; root.add(D.aura);
  root.traverse((o) => { if (o.isMesh && !o.userData.isOutline) o.castShadow = true; });
  return D;
}
/** st: { cadence, raise (0..1.4: the club arm), lunge (0..0.35) } */
export function animateDiv(D, dt, st) {
  D.phase += dt * st.cadence;
  const ph = D.phase, R = D.rig, raise = st.raise || 0, lunge = st.lunge || 0;
  R.reset();
  D.legs.forEach((L, i) => {
    const p = ph + i * Math.PI;
    R.rot('leg_' + (i ? 'R' : 'L') + '_upper', Math.sin(p) * 0.8);
    R.rot('leg_' + (i ? 'R' : 'L') + '_lower', -Math.max(0, -Math.cos(p)) * 1.1);
  });
  D.arms.forEach((A, i) => {
    R.rot(i ? 'arm_R_upper' : 'arm_L_upper', Math.sin(ph + i * Math.PI + Math.PI) * 0.7 + 0.3 + (i === 1 ? raise : 0), 0, (i ? -1 : 1) * 0.15);
    R.rot(i ? 'arm_R_fore' : 'arm_L_fore', 0.35 + Math.sin(ph + i * Math.PI) * 0.2 + (i === 1 ? raise * 0.5 : 0));
  });
  if (R.has('club')) R.rot('club', -0.2 - raise * 0.9);
  R.rot('head', Math.sin(ph * 2) * 0.04 + lunge * 0.4, Math.sin(ph * 0.5) * 0.15, 0);
  R.rot('jaw', 0.08 + lunge * 0.5 + Math.max(0, Math.sin(ph * 0.5)) * 0.05, 0, 0);
  R.rot('mane', Math.sin(ph * 2.3) * 0.05, 0, Math.sin(ph * 1.7) * 0.04);
  R.rot('tail_1', Math.sin(ph) * 0.15, 0, Math.sin(ph * 0.5) * 0.2);
  R.rot('tail_2', 0, 0, Math.sin(ph * 0.5 - 0.7) * 0.25);
  R.move('body', 0, Math.abs(Math.sin(ph)) * 0.06, 0);
  D.group.position.y = Math.abs(Math.sin(ph)) * 0.12;
  D.group.rotation.x = 0.12 + Math.sin(ph * 2) * 0.03 + lunge;
  D.aura.material.opacity = 0.25 + Math.sin(ph * 3) * 0.1 + lunge * 0.6;
}

// ------------------------------------------------------------------ سیمرغ — flight guide (game scales the group ×0.72)
export function buildSimorgh() {
  const { root, rig } = loadCharacter('simorgh', { outline: 0.02, rim: 0.4, rimColor: '#ffe9a8' });
  const n = (k) => rig.node(k);
  const S = { group: root, rig, body: n('body'), neck: n('neck'), head: n('head'), beak: n('beak'), crest: n('crest'), tail: [n('tail_1'), n('tail_2'), n('tail_3')],
    wings: [{ inner: n('wing_L_inner'), outer: n('wing_L_outer'), side: -1 }, { inner: n('wing_R_inner'), outer: n('wing_R_outer'), side: 1 }] };
  S.glow = sprite('#ffd27a', 8, 0.35); S.glow.scale.set(9, 6, 1); root.add(S.glow);
  return S;
}
export function animateSimorgh(S, t) {
  const R = S.rig;
  R.reset();
  const f = t * 6.5;
  for (const w of S.wings) {
    R.rot(w.side < 0 ? 'wing_L_inner' : 'wing_R_inner', 0, 0, w.side * Math.sin(f) * 0.5);
    R.rot(w.side < 0 ? 'wing_L_outer' : 'wing_R_outer', 0, 0, w.side * Math.sin(f - 0.7) * 0.45);
  }
  R.rot('neck', -0.12 + Math.sin(t * 2.3) * 0.06); R.rot('head', 0.1 + Math.sin(t * 2.3 + 0.4) * 0.05);
  R.rot('crest', Math.sin(t * 7) * 0.08, 0, 0);
  S.tail.forEach((tb, i) => R.rot('tail_' + (i + 1), Math.sin(f * 0.5 - 0.8 - i * 0.5) * 0.12, 0, Math.sin(t * 1.5 - i * 0.6) * 0.08));
  S.group.rotation.z = Math.sin(t * 1.5) * 0.05;
  S.group.rotation.x = Math.sin(t * 1.1) * 0.04;
  S.glow.material.opacity = 0.25 + Math.sin(t * 3) * 0.08;
}

// ------------------------------------------------------------------ میش راهنما — the guide sheep of the second khan (visual hint)
export function buildSheep() {
  const { root, rig } = loadCharacter('sheep', { outline: 0.02, rim: 0.35, rimColor: '#fff4dc' });
  const n = (k) => rig.node(k);
  const S = { group: root, rig, head: n('head'), neck: n('neck'), tail: n('tail'), phase: 0, legs: [n('leg_FL'), n('leg_FR'), n('leg_BL'), n('leg_BR')] };
  return S;
}
export function animateSheep(S, t) {
  S.phase = t * 14;
  const R = S.rig;
  R.reset();
  const order = ['leg_FL', 'leg_FR', 'leg_BL', 'leg_BR'];
  S.legs.forEach((l, i) => { R.rot(order[i], Math.sin(S.phase + (i % 2) * Math.PI + (i > 1 ? 0.4 : 0)) * 0.8); });
  R.rot('neck', Math.sin(t * 6) * 0.08); R.rot('head', Math.sin(t * 6 + 0.5) * 0.12);
  R.rot('tail', 0, 0, Math.sin(t * 9) * 0.3);
  R.move('body', 0, Math.abs(Math.sin(S.phase)) * 0.03, 0);
}

// ------------------------------------------------------------------ div soldier — khan-6 charger (replaces the 'full' blocker in game.js)
/** S: { group, rig, head, arms, legs, club, phase }; animateSoldier(S, dt, { run }) */
export function buildSoldier() {
  const { root, rig, mats } = loadCharacter('soldier', { outline: 0.02, rim: 0.3, rimColor: '#ffc0a0' });
  const n = (k) => rig.node(k);
  const S = { group: root, rig, mats, head: n('head'), club: n('club'), phase: Math.random() * 6,
    arms: [{ up: n('arm_L_upper'), fore: n('arm_L_fore') }, { up: n('arm_R_upper'), fore: n('arm_R_fore') }],
    legs: [n('leg_L_upper'), n('leg_R_upper')] };
  return S;
}
export function animateSoldier(S, dt, st) {
  S.phase += dt * (st.run ? 10 : 2);
  const ph = S.phase, R = S.rig, run = st.run ? 1 : 0;
  R.reset();
  R.rot('leg_L_upper', Math.sin(ph) * 0.8 * run); R.rot('leg_L_lower', -Math.max(0, -Math.cos(ph)) * 1.1 * run);
  R.rot('leg_R_upper', Math.sin(ph + Math.PI) * 0.8 * run); R.rot('leg_R_lower', -Math.max(0, Math.cos(ph)) * 1.1 * run);
  R.rot('arm_L_upper', Math.sin(ph + Math.PI) * 0.6 * run + 0.2); R.rot('arm_L_fore', 0.4 + run * 0.3);
  R.rot('arm_R_upper', Math.sin(ph) * 0.3 * run + 0.35 + run * 0.5); R.rot('arm_R_fore', 0.5 + run * 0.4);
  R.rot('club', -0.3 - run * 0.6);
  R.rot('head', Math.sin(ph * 2) * 0.05, Math.sin(ph * 0.5) * 0.1, 0);
  R.rot('jaw', 0.1 + run * 0.25 + Math.sin(ph * 2) * 0.05);
  R.rot('body', 0.08 * run);
  R.move('body', 0, Math.abs(Math.sin(ph)) * 0.06 * run, 0);
}
