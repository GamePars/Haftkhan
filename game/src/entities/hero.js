// رستم بر رخش — Blender-built model (assets/models/characters/hero.glb) posed procedurally on its bone rig.
// Handle contract (game.js / encounters.js): buildHero() → H { group, armR: { up, fore, hand }, armL, mace, torso, aura },
// animateHero(H, t, dt, st), HERO_TOP_STAND, HERO_TOP_DUCK, setHeroSkin(H, id).
// Every bone of the rig has an identity rest frame (see blender/characters/common.py → Rig.upright), so a positive
// rotation.x swings a hanging limb forward and pitches an upright one back, exactly like the legacy group rigs.
import * as THREE from 'three';
import { instantiate } from '../gfx/assets.js';
import { stylize, stylized } from '../gfx/stylize.js';
import { Rig } from '../gfx/rig.js';
import { geo } from '../gfx/materials.js';
import '../gfx/models.characters.js';

const PLACEHOLDER = new THREE.MeshBasicMaterial(); // replaced by stylize() right after instantiate
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

// leg skeleton in the horse's rest frame (three.js axes: forward = -Z): pivot (shoulder / hip), knee, hoof, lengths, rest slants
function leg(k, x, front, phase, pivot, knee, hoof) {
  const l1 = Math.hypot(knee[1] - pivot[1], knee[2] - pivot[2]), l2 = Math.hypot(hoof[1] - knee[1], hoof[2] - knee[2]);
  // rest direction angles (rotation.x that makes a hanging bone point along the rest segment): forward positive
  const ru = Math.atan2(-(knee[2] - pivot[2]), pivot[1] - knee[1]), rl = Math.atan2(-(hoof[2] - knee[2]), knee[1] - hoof[1]);
  return { k, front, phase, x, l1, l2, ru, rl, pf: -pivot[2], pu: pivot[1], hf: -hoof[2] };
}
const LEGS = [
  leg('FL', -0.165, true, 0, [-0.165, 1.02, -0.46], [-0.165, 0.47, -0.462], [-0.165, 0, -0.455]),
  leg('FR', 0.165, true, 0.18, [0.165, 1.02, -0.46], [0.165, 0.47, -0.462], [0.165, 0, -0.455]),
  leg('BL', -0.175, false, Math.PI + 0.1, [-0.175, 1.02, 0.58], [-0.175, 0.47, 0.73], [-0.175, 0, 0.61]),
  leg('BR', 0.175, false, Math.PI + 0.28, [0.175, 1.02, 0.58], [0.175, 0.47, 0.73], [0.175, 0, 0.61]),
];
const REIN_SEGS = 10;
let TAIL_SWEEP = 0.5; // yaw of the tail root at a gallop (sign chosen for the chase camera)
const BODY_DROP = 0.40; // crouch: the body drops this much (the legs fold through IK so the hooves stay on the ground)

/**
 * Two-bone IK in the leg's sagittal plane (f forward, u up): returns the rig rotations (upper, lower) that put the
 * hoof on (tf, 0) when the pivot is at (0, pu). Front knees bend forward, hocks bend backward.
 */
function legIK(L, d, pu) {
  const tf = L.hf - L.pf + (L.front ? 0.42 : -0.22) * d; // hooves reach forward / trail back while sliding
  const dx = tf, dy = -pu, D = Math.min(Math.hypot(dx, dy), L.l1 + L.l2 - 0.01);
  const cosA = clamp((L.l1 * L.l1 + D * D - L.l2 * L.l2) / (2 * L.l1 * D), -1, 1), A = Math.acos(cosA);
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  const s = L.front ? 1 : -1, nf = -uy * s, nu = ux * s; // perpendicular, forward for front legs, backward for hind legs
  const kf = ux * L.l1 * cosA + nf * L.l1 * Math.sin(A), ku = uy * L.l1 * cosA + nu * L.l1 * Math.sin(A);
  const phiU = Math.atan2(kf, -ku), phiL = Math.atan2(tf - kf, ku - dy); // absolute direction angles (of the pivot→knee and knee→hoof segments)
  return [phiU - L.ru, phiL - L.rl - (phiU - L.ru)];
}

/** thin tube whose vertices are re-written every frame (reins from the hand to the bit) */
function flexTube(segs = 10, rad = 6, r = 0.007) {
  const pos = new Float32Array((segs + 1) * rad * 3), nrm = new Float32Array((segs + 1) * rad * 3), idx = [];
  for (let i = 0; i < segs; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, stylized('#3a1414', { rim: 0.1 }));
  m.frustumCulled = false;
  m.userData.update = (pts) => { // pts: array of THREE.Vector3 in the parent's space (segs + 1 points)
    const t = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const p = pts[i];
      t.subVectors(pts[Math.min(i + 1, segs)], pts[Math.max(i - 1, 0)]).normalize();
      if (Math.abs(t.y) > 0.95) up.set(0, 0, 1); else up.set(0, 1, 0);
      n.crossVectors(t, up).normalize(); b.crossVectors(t, n).normalize();
      for (let j = 0; j < rad; j++) {
        const a = j / rad * Math.PI * 2;
        tmp.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
        const o = (i * rad + j) * 3;
        nrm[o] = tmp.x; nrm[o + 1] = tmp.y; nrm[o + 2] = tmp.z;
        pos[o] = p.x + tmp.x * r; pos[o + 1] = p.y + tmp.y * r; pos[o + 2] = p.z + tmp.z * r;
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  };
  return m;
}

export const setTailSweep = (v) => { TAIL_SWEEP = v; };
export function buildHero() {
  const inst = instantiate('hero', { material: () => PLACEHOLDER });
  const root = inst.root;
  stylize(root, { outline: { thickness: 0.02 }, rim: 0.32, rimColor: '#ffe9c8', unique: true, hook: (info) => (info.name || '').startsWith('VC') && !(info.name || '').includes('metal') ? { spec: 0.06 } : null });
  const rig = new Rig(root);
  const node = (n) => rig.node(n);
  const H = { group: root, rig, phase: 0, air: 0, legs: LEGS, mats: {}, bounds: new THREE.Box3() };
  for (const n of ['root', 'body', 'neck', 'head', 'ear_L', 'ear_R', 'tail_1', 'tail_2', 'tail_3', 'hips', 'torso', 'rider_head']) H[n === 'head' ? 'head' : n] = node(n);
  H.rhead = node('rider_head');
  H.armL = { up: node('arm_L_upper'), fore: node('arm_L_fore'), hand: node('arm_L_fore') };
  H.armR = { up: node('arm_R_upper'), fore: node('arm_R_fore'), hand: node('hand_R') };
  H.mace = node('mace');
  H.sash = [node('sash_1'), node('sash_2'), node('sash_3')];
  H.tail = [node('tail_1'), node('tail_2'), node('tail_3')];
  root.traverse((m) => { if (m.isMesh && !m.userData.isOutline && m.material && m.material.isMaterial) H.mats[m.name.split('.')[0]] = m.material; });

  // attachment points for the reins: the bit rings (on the head bone) and the left hand
  H.bit = [new THREE.Object3D(), new THREE.Object3D()];
  // offsets are relative to the bone origin: head bone = poll (0, 1.94, -0.86), left fore bone = elbow (-0.255, 2.04, 0.03)
  H.bit[0].position.set(-0.088, -0.315, -0.41); H.bit[1].position.set(0.088, -0.315, -0.41);
  H.head.add(H.bit[0], H.bit[1]);
  H.handL = new THREE.Object3D(); H.handL.position.set(-0.01, -0.30, -0.05); H.armL.fore.add(H.handL);
  H.reins = [flexTube(), flexTube()];
  for (const r of H.reins) root.add(r);
  H.reinPts = [0, 1].map(() => Array.from({ length: REIN_SEGS + 1 }, () => new THREE.Vector3()));

  // aura (power-up glow)
  H.aura = new THREE.Mesh(geo('cyl', 0.95, 1.1, 3.4, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffcc55', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  H.aura.position.y = 1.8; H.aura.castShadow = false;
  root.add(H.aura);
  return H;
}

/** Skins: classic | gold | simorgh — a tint over the rider's costume (unique materials per hero). */
export function setHeroSkin(H, id) {
  const tint = id === 'gold' ? '#ffe2a0' : id === 'simorgh' ? '#c8fff2' : '#ffffff';
  if (H.mats.hero_rider) H.mats.hero_rider.color.set(tint);
  if (H.mats.hero_metal) H.mats.hero_metal.color.set(id === 'gold' ? '#fff4c8' : id === 'simorgh' ? '#c8f0ff' : '#ffffff');
  if (H.aura) H.aura.userData.skin = id;
}

/**
 * st: { speed, grounded, vy, duck(0..1), lean, inv, stumble(0..1), aura, flying, dying(0..1), react: ''|'warn'|'rear'|'strike', reactT,
 *       act?: { kind: 'mace'|'bolt'|'lasso'|'dagger'|'light'|'rear', w: 0..1 wind-up, s: 0..1 strike } }  ← the action chain (game/feel.js)
 */
export function animateHero(H, t, dt, st) {
  H.phase += dt * (2.0 + st.speed * 0.45);
  const ph = H.phase, d = st.duck || 0, R = H.rig;
  H.air += ((st.grounded ? 0 : 1) - H.air) * Math.min(1, dt * 10);
  const air = H.air, gnd = 1 - air, flying = st.flying ? 1 : 0, inv = st.inv ? 1 : 0, sp = Math.min(st.speed, 32);
  const rk = st.reactT > 0 ? Math.min(1, st.reactT / 0.4) : 0, stumble = st.stumble || 0;
  R.reset();

  // ---- legs: gallop swing blended into a two-bone IK crouch (front legs reach forward, hind legs fold back)
  const drop = BODY_DROP * d;
  const rearK = st.act && st.act.kind === 'rear' ? (st.act.s > 0 ? 1 - Math.min(1, Math.max(0, (st.act.s - 0.55) / 0.45)) : Math.min(1, st.act.w || 0)) : 0; // Rakhsh rears: up, hold, down
  const lungeK = st.act && st.act.kind === 'rear' && st.act.s > 0 ? Math.sin(Math.PI * Math.min(1, st.act.s / 0.5)) : 0; // then lunges at the target
  for (const L of H.legs) {
    const p = ph + L.phase;
    let u, l;
    if (L.front) { u = Math.sin(p) * 0.85 * gnd; l = -Math.max(0, -Math.cos(p)) * 1.2 * gnd; u += air * (1.05 - flying * 0.5); l += air * (-1.6 + flying * 1.1); }
    else { u = Math.sin(p) * 0.9 * gnd; l = Math.max(0, Math.cos(p)) * 1.0 * gnd; u += air * (-0.95 - flying * 0.3); l += air * (0.35 - flying * 0.2); }
    if (d > 0.001) { const ik = legIK(L, d, 1.02 - drop); u = lerp(u, ik[0], d); l = lerp(l, ik[1], d); }
    if (rearK > 0) { if (L.front) { u += rearK * 1.15; l -= rearK * 1.7; } else { u -= rearK * 0.25; l += rearK * 0.2; } } // rear: front legs rake the air, hind legs take the weight
    R.rot('leg_' + L.k + '_upper', u); R.rot('leg_' + L.k + '_lower', l);
  }
  // ---- body, neck, head
  const bob = Math.abs(Math.sin(ph)) * 0.07 * gnd * (1 - d * 0.6);
  R.move('body', 0, -drop + bob + rearK * 0.35, -lungeK * 1.1);
  const pitch = Math.sin(ph) * 0.04 * gnd + clamp(st.vy * 0.022, -0.22, 0.22) * air + 0.08 * flying;
  R.rot('body', pitch * (1 - d * 0.5) + 0.06 * d);
  R.rot('neck', Math.sin(ph) * 0.03 * gnd - air * 0.12 - 0.30 * d - 0.12 * rk * (st.react === 'warn' ? 1 : 0), 0, 0);
  R.rot('head', 0.10 * air - 0.06 * flying + 0.30 * d + Math.sin(t * 2.1) * 0.025 + 0.04 * Math.sin(ph) * gnd, 0, 0);
  if (st.react === 'warn' && rk > 0) R.add('head', 0, 0, Math.sin(t * 30) * 0.28 * rk);
  const flick = Math.pow(Math.max(0, Math.sin(t * 1.3 + 1)), 24) * 0.35;
  R.rot('ear_L', -flick, 0, Math.sin(t * 2.3) * 0.06); R.rot('ear_R', -flick * 0.4, 0, Math.sin(t * 2.7 + 1) * 0.06);
  // ---- tail: lifted by speed, swings and flutters
  const lift = -0.10 - sp * 0.012 - air * 0.25 - d * 0.15;
  R.rot('tail_1', lift + Math.sin(ph) * 0.08, TAIL_SWEEP * Math.min(1, sp / 8), Math.sin(ph * 0.5) * 0.22); // swept aside by the wind so the rump stays readable from the chase cam
  R.rot('tail_2', Math.sin(ph * 0.5 - 0.6) * 0.10, 0, Math.sin(ph * 0.5 - 0.9) * 0.18);
  R.rot('tail_3', Math.sin(ph * 0.5 - 1.2) * 0.12, 0, Math.sin(ph * 0.5 - 1.5) * 0.16);

  // ---- rider (hips follow the body): slides forward onto the neck when ducking
  R.move('hips', 0, -0.02 * d - 0.05 * air, -0.14 * d);
  R.rot('hips', -0.15 * d);
  R.rot('torso', -0.95 * d + Math.sin(ph) * 0.04 * gnd - 0.10 * air + 0.05 * flying + 0.28 * rearK, 0, -st.lean * 0.08);
  R.rot('rider_head', 0.75 * d + 0.1 * air - 0.08 * flying + Math.sin(t * 1.7) * 0.03 - 0.2 * rearK);
  if (stumble > 0) R.add('rider_head', 0, 0, stumble * Math.sin(t * 40) * 0.2);
  // ---- arms: forward holding the reins; spread in flight; mace raised when invincible
  const spread = flying * 0.7;
  R.rot('arm_L_upper', 0.30 + 0.3 * d - 0.3 * spread + Math.sin(ph) * 0.03 * gnd, 0, 0.10 + spread);
  R.rot('arm_L_fore', 0.55 - 0.1 * d);
  let au = lerp(0.22 + 0.3 * d - 0.3 * spread, 2.75, inv), af = lerp(0.45 - 0.1 * d, 0.15, inv), am = lerp(-0.35 - 0.2 * d, -0.6, inv);
  if (st.react === 'strike' && rk > 0) { au = lerp(au, 2.9, rk); am = lerp(am, -0.9, rk); }
  // ---- action chain (game/feel.js): anticipation (w 0..1) → strike / throw (s 0..1, fast out, held, eased back)
  const act = st.act, aw = act ? Math.min(1, act.w || 0) : 0, as = act ? Math.min(1, act.s || 0) : 0;
  const swing = as <= 0 ? 0 : as < 0.45 ? 1 - Math.pow(1 - as / 0.45, 3) : as < 0.6 ? 1 : 1 - (as - 0.6) / 0.4; // 0 → 1 → hold → 0
  const ready = aw * (1 - Math.min(1, as * 4)); // the wind-up pose gives way as soon as the strike starts
  if (act && (act.kind === 'mace' || act.kind === 'bolt')) {
    au = lerp(au, -0.75, ready); am = lerp(am, 0.6, ready); R.add('torso', -0.1 * ready, 0.42 * ready, 0.1 * ready); // mace drawn back, torso twists
    au = lerp(au, 2.6, swing); af = lerp(af, 0.12, swing); am = lerp(am, -1.3, swing); R.add('torso', -0.22 * swing, -0.3 * swing, -0.08 * swing); // overhead strike, follow-through
  } else if (act && (act.kind === 'lasso' || act.kind === 'dagger')) {
    au = lerp(au, 1.7, ready); R.add('torso', 0, -0.35 * ready, 0.12 * ready);
    au = lerp(au, 2.35, swing); af = lerp(af, 0.2, swing); R.add('torso', 0.12 * swing, 0.4 * swing, 0);
  } else if (act && act.kind === 'light') {
    R.add('arm_L_upper', -1.9 * swing, 0, -0.5 * swing); au = lerp(au, 2.2, swing); R.add('torso', -0.18 * swing, 0, 0); // both arms thrown up: «نامِ یزدان»
  }
  R.rot('arm_R_upper', au, 0, -(0.12 + spread) * (1 - inv));
  R.rot('arm_R_fore', af);
  R.rot('mace', am);
  // sash: streams back with speed, flutters
  const wind = Math.min(1, sp / 22);
  R.rot('sash_1', 0.16 - sp * 0.013 - air * 0.2 + Math.sin(t * 9) * (0.06 + 0.10 * wind), 0, Math.sin(t * 6.3) * 0.10 * wind);
  R.rot('sash_2', Math.sin(t * 11 - 1) * (0.08 + 0.14 * wind) - 0.06 * wind, 0, Math.sin(t * 8 - 1.4) * 0.12 * wind);
  R.rot('sash_3', Math.sin(t * 13 - 2) * (0.1 + 0.2 * wind) - 0.08 * wind, 0, Math.sin(t * 10 - 2.8) * 0.16 * wind);

  // ---- reins: left hand to both bit rings, with a little slack (preallocated scratch, no per-frame objects)
  H.group.updateMatrixWorld(true);
  _inv.copy(H.group.matrixWorld).invert();
  H.handL.getWorldPosition(_a).applyMatrix4(_inv);
  for (let i = 0; i < 2; i++) {
    const pts = H.reinPts[i];
    H.bit[i].getWorldPosition(_b).applyMatrix4(_inv);
    for (let s = 0; s <= REIN_SEGS; s++) {
      const k = s / REIN_SEGS;
      pts[s].lerpVectors(_a, _b, k);
      pts[s].y -= (0.10 + 0.04 * air) * Math.sin(Math.PI * k);   // slack: the rein hangs in a curve   // slack hangs down
      pts[s].x += (i === 0 ? -1 : 1) * 0.02 * Math.sin(Math.PI * k); // second rein crosses under the neck
    }
    H.reins[i].userData.update(pts);
  }

  const g = H.group;
  g.rotation.z = -st.lean * 0.07 + stumble * Math.sin(t * 45) * 0.1;
  g.rotation.y = -st.lean * 0.12;
  g.rotation.x = (st.react === 'rear' && rk > 0 ? -0.32 * rk : 0) - 0.42 * rearK;
  if (st.dying > 0) { g.rotation.z = -1.3 * st.dying; g.rotation.x = 0.35 * st.dying; }

  H.aura.material.opacity = st.aura * 0.28;
  H.aura.rotation.y = t * 1.5;
  H.aura.scale.set(1 + Math.sin(t * 10) * 0.05, 1, 1 + Math.sin(t * 10) * 0.05);
  if (st.aura > 0.01) H.aura.material.color.set(st.flying ? '#8fe3ff' : '#ffcc55');
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _inv = new THREE.Matrix4();

/** collision extents (world units) — the model matches: rider head top ≈ 2.87 m standing, ≈ 1.9 m crouched */
export const HERO_TOP_STAND = 2.9;
export const HERO_TOP_DUCK = 1.9;
