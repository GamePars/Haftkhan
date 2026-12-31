// رستم بر رخش — procedural rig with a proper pose system (gallop / leap / crouch / flight / stumble).
import * as THREE from 'three';
import { toon, mesh, ell, B, C, K, T, S, geo, outline, GOLD, STEEL } from '../gfx/materials.js';
import Tex from '../gfx/textures.js';

const SKIN = () => toon('#d9a977');
const HAIR = () => toon('#241610');

export function buildHero() {
  const g = new THREE.Group();
  const horse = new THREE.Group(); g.add(horse);
  const coat = toon('#ffffff', { map: Tex.rakhsh() });
  const dark = toon('#2b1810'); const hoof = toon('#1b1411');
  const H = { group: g, horse, legs: [], phase: 0, air: 0 };

  // ---- body
  const body = ell(0.34, 0.36, 0.86, coat, 0, 1.32, 0.08); outline(body, 1.05); horse.add(body);
  horse.add(ell(0.32, 0.37, 0.48, coat, 0, 1.32, -0.6));
  horse.add(ell(0.34, 0.36, 0.46, coat, 0, 1.34, 0.64));
  // ---- neck & head
  const neck = new THREE.Group(); neck.position.set(0, 1.56, -0.72); neck.rotation.x = -0.95; horse.add(neck); H.neck = neck;
  const neckM = ell(0.21, 0.78, 0.26, coat, 0, 0.34, 0.02); outline(neckM, 1.06); neck.add(neckM);
  H.mane = [];
  for (let i = 0; i < 8; i++) { const m = B(0.1, 0.17, 0.14, dark, 0, 0.1 + i * 0.1, 0.27 - i * 0.012, 0, 0, 0); neck.add(m); H.mane.push(m); }
  const head = new THREE.Group(); head.position.set(0, 0.72, 0); head.rotation.x = 0.6; neck.add(head); H.head = head;
  const skull = ell(0.2, 0.24, 0.34, coat, 0, 0.03, -0.1); outline(skull, 1.06); head.add(skull);
  head.add(ell(0.15, 0.15, 0.3, coat, 0, -0.06, -0.42));
  head.add(ell(0.12, 0.08, 0.12, dark, 0, -0.1, -0.64)); // nose
  head.add(K(0.06, 0.2, dark, -0.11, 0.3, 0.02, -0.35, 0, 0)); head.add(K(0.06, 0.2, dark, 0.11, 0.3, 0.02, -0.35, 0, 0));
  head.add(S(0.055, toon('#1a1410'), -0.17, 0.12, -0.2, false)); head.add(S(0.055, toon('#1a1410'), 0.17, 0.12, -0.2, false));
  head.add(S(0.02, toon('#ffffff'), -0.18, 0.14, -0.24, false)); head.add(S(0.02, toon('#ffffff'), 0.18, 0.14, -0.24, false));
  head.add(B(0.2, 0.24, 0.12, dark, 0, 0.26, -0.04, 0.45, 0, 0)); // forelock
  // ---- legs
  const mkLeg = (x, z, front, phase) => {
    const hip = new THREE.Group(); hip.position.set(x, 1.24, z); horse.add(hip);
    const up = mesh(geo('cap', 0.11, 0.46, 4, 10), coat, 0, -0.28, 0); outline(up, 1.09); hip.add(up);
    const knee = new THREE.Group(); knee.position.set(0, -0.56, 0); hip.add(knee);
    knee.add(mesh(geo('cap', 0.08, 0.4, 4, 8), coat, 0, -0.22, 0));
    knee.add(C(0.11, 0.13, 0.13, hoof, 0, -0.48, 0.03, 0, 0, 0, 8));
    H.legs.push({ hip, knee, front, phase });
  };
  mkLeg(-0.26, -0.58, true, 0); mkLeg(0.26, -0.58, true, 0.18); mkLeg(-0.27, 0.62, false, Math.PI + 0.1); mkLeg(0.27, 0.62, false, Math.PI + 0.28);
  // ---- tail
  const tail = new THREE.Group(); tail.position.set(0, 1.62, 1.0); tail.rotation.x = 0.55; horse.add(tail); H.tail = tail;
  tail.add(ell(0.07, 0.3, 0.07, coat, 0, -0.2, 0)); tail.add(ell(0.1, 0.46, 0.1, dark, 0, -0.68, 0.06)); tail.add(ell(0.12, 0.5, 0.12, dark, 0, -1.18, 0.16)); tail.add(ell(0.13, 0.34, 0.13, dark, 0, -1.6, 0.28));
  // ---- saddle & blanket
  horse.add(B(0.66, 0.05, 0.95, toon('#ffffff', { map: Tex.border() }), 0, 1.7, 0.12, 0, 0, 0, false));
  const saddle = ell(0.32, 0.1, 0.45, toon('#8e2b2b'), 0, 1.76, 0.12); horse.add(saddle);
  horse.add(T(0.06, 0.015, GOLD(), -0.42, 1.42, 0.1, 0, 0, 0, false)); horse.add(T(0.06, 0.015, GOLD(), 0.42, 1.42, 0.1, 0, 0, 0, false));
  // ---- rider
  const rider = new THREE.Group(); rider.position.set(0, 1.8, 0.14); g.add(rider); H.rider = rider;
  const leo = toon('#ffffff', { map: Tex.leopard() });
  const pants = toon('#5a3a26'), boot = toon('#2a1a12'), skin = SKIN(), hair = HAIR();
  rider.add(B(0.34, 0.2, 0.3, pants, 0, 0, 0));
  rider.add(B(0.16, 0.56, 0.2, pants, -0.25, -0.1, 0.03, 0.12, 0, 0.3)); rider.add(B(0.16, 0.56, 0.2, pants, 0.25, -0.1, 0.03, 0.12, 0, -0.3));
  rider.add(B(0.17, 0.22, 0.3, boot, -0.36, -0.42, -0.06)); rider.add(B(0.17, 0.22, 0.3, boot, 0.36, -0.42, -0.06));
  const torso = new THREE.Group(); torso.position.set(0, 0.08, 0); rider.add(torso); H.torso = torso;
  const chest = ell(0.28, 0.36, 0.22, leo, 0, 0.36, 0); outline(chest, 1.06); torso.add(chest);
  torso.add(B(0.56, 0.08, 0.4, GOLD(), 0, 0.06, 0));
  torso.add(B(0.1, 0.72, 0.03, toon('#c0392b'), 0.12, 0.36, -0.2, 0, 0, 0.55, false));
  torso.add(S(0.12, leo, -0.3, 0.56, 0)); torso.add(S(0.12, leo, 0.3, 0.56, 0));
  const mkArm = (side) => {
    const up = new THREE.Group(); up.position.set(side * 0.31, 0.54, 0); torso.add(up);
    up.add(mesh(geo('cap', 0.075, 0.26, 4, 8), leo, 0, -0.18, 0));
    const fore = new THREE.Group(); fore.position.set(0, -0.37, 0); up.add(fore);
    fore.add(mesh(geo('cap', 0.06, 0.24, 4, 8), skin, 0, -0.16, 0));
    const hand = S(0.075, skin, 0, -0.32, 0); fore.add(hand);
    return { up, fore, hand };
  };
  const armL = mkArm(-1), armR = mkArm(1); H.armL = armL; H.armR = armR;
  const mace = new THREE.Group(); mace.position.set(0, -0.32, 0); armR.fore.add(mace); H.mace = mace;
  mace.add(C(0.03, 0.03, 0.75, toon('#7a4a22'), 0, 0.3, 0, 0, 0, 0, 8));
  mace.add(S(0.14, STEEL(), 0, 0.72, 0));
  for (let i = 0; i < 4; i++) mace.add(K(0.05, 0.22, STEEL(), Math.cos(i * 1.57) * 0.13, 0.72, Math.sin(i * 1.57) * 0.13, Math.PI / 2 * (i === 1 ? 1 : i === 3 ? -1 : 0), 0, i === 0 ? 1.3 : i === 2 ? -1.3 : 0));
  // head
  const rhead = new THREE.Group(); rhead.position.set(0, 0.74, -0.02); torso.add(rhead); H.rhead = rhead;
  rhead.add(S(0.15, skin));
  rhead.add(B(0.19, 0.15, 0.1, hair, 0, -0.1, -0.1)); // beard
  rhead.add(B(0.11, 0.03, 0.03, hair, 0, -0.03, -0.15)); // moustache
  rhead.add(ell(0.035, 0.025, 0.02, toon('#ffffff'), -0.06, 0.03, -0.14, false)); rhead.add(ell(0.035, 0.025, 0.02, toon('#ffffff'), 0.06, 0.03, -0.14, false));
  rhead.add(S(0.016, toon('#1a1410'), -0.06, 0.03, -0.155, false)); rhead.add(S(0.016, toon('#1a1410'), 0.06, 0.03, -0.155, false));
  rhead.add(B(0.05, 0.02, 0.02, hair, -0.06, 0.07, -0.145, 0, 0, 0, false)); rhead.add(B(0.05, 0.02, 0.02, hair, 0.06, 0.07, -0.145, 0, 0, 0, false));
  rhead.add(S(0.03, skin, 0, -0.01, -0.15));
  rhead.add(B(0.2, 0.16, 0.08, hair, 0, -0.06, 0.13)); // hair at the back
  const helm = ell(0.18, 0.17, 0.19, leo, 0, 0.16, 0); outline(helm, 1.08); rhead.add(helm); // کلاه پلنگین
  rhead.add(C(0.19, 0.19, 0.045, GOLD(), 0, 0.07, 0, 0, 0, 0, 14));
  rhead.add(K(0.05, 0.12, leo, -0.13, 0.3, 0, 0, 0, 0.3)); rhead.add(K(0.05, 0.12, leo, 0.13, 0.3, 0, 0, 0, -0.3)); // ears of the tiger-skin helm
  rhead.add(K(0.045, 0.2, toon('#c0392b', { hard: true }), 0, 0.36, 0.02, 0.25, 0, 0));
  // bow & quiver on the back
  const bow = T(0.5, 0.02, toon('#7a4a22', { hard: true }), 0.14, 0.36, 0.24, 0, Math.PI / 2, 0.25); bow.geometry = geo('tor', 0.5, 0.02, 6, 14, Math.PI); torso.add(bow);
  const quiver = C(0.06, 0.07, 0.6, toon('#6b2a2a', { hard: true }), -0.14, 0.38, 0.2, 0, 0, 0.35, 8); torso.add(quiver);
  for (let i = 0; i < 4; i++) torso.add(C(0.008, 0.008, 0.5, toon('#d9c9a0'), -0.2 + i * 0.03, 0.74, 0.2 + (i - 1.5) * 0.02, 0, 0, 0.35, 4, false));
  // sash flowing behind
  const sash = B(0.12, 0.03, 0.85, toon('#c0392b'), 0, 0.05, 0.42, 1.25, 0, 0, false); rider.add(sash); H.sash = sash;

  // aura (power-up glow)
  const aura = mesh(geo('cyl', 0.95, 1.1, 3.4, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffcc55', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 1.8, 0, 0, 0, 0, false);
  g.add(aura); H.aura = aura;
  g.traverse((o) => { if (o.isMesh && !o.userData.noOutline) { o.castShadow = true; } });
  aura.castShadow = false;
  return H;
}

/**
 * st: { speed, grounded, vy, duck(0..1), lean, inv, stumble(0..1), flying, dying(0..1), t, dt }
 */
export function animateHero(H, t, dt, st) {
  H.phase += dt * (2.0 + st.speed * 0.45);
  const ph = H.phase;
  const d = st.duck;
  // air amount smoothed
  H.air += ((st.grounded ? 0 : 1) - H.air) * Math.min(1, dt * 10);
  const air = H.air, gnd = 1 - air;
  const flying = st.flying ? 1 : 0;

  // ---- legs
  for (const L of H.legs) {
    const p = ph + L.phase;
    let hip, knee;
    if (L.front) {
      hip = Math.sin(p) * 0.85 * gnd; knee = -Math.max(0, -Math.cos(p)) * 1.2 * gnd;
      hip += air * (1.05 - flying * 0.5); knee += air * (-1.6 + flying * 1.1);   // leap: front legs folded forward
      hip += d * 0.55; knee += d * -1.9;                                          // crouch: fold under the chest
    } else {
      hip = Math.sin(p) * 0.9 * gnd; knee = Math.max(0, Math.cos(p)) * 1.0 * gnd;
      hip += air * (-0.95 - flying * 0.3); knee += air * (0.35 - flying * 0.2);    // leap: hind legs extended back
      hip += d * -0.75; knee += d * 1.7;                                           // crouch: fold under the rump
    }
    L.hip.rotation.x = hip; L.knee.rotation.x = knee;
  }
  // ---- body
  H.horse.position.y = -0.46 * d + Math.abs(Math.sin(ph)) * 0.07 * gnd * (1 - d * 0.6);
  const pitch = Math.sin(ph) * 0.04 * gnd + THREE.MathUtils.clamp(st.vy * 0.022, -0.22, 0.22) * air + 0.08 * flying;
  H.horse.rotation.x = pitch * (1 - d * 0.5) - 0.08 * d;
  H.tail.rotation.y = Math.sin(ph * 0.5) * 0.3; H.tail.rotation.x = 0.55 + Math.sin(ph) * 0.12 + air * -0.5 + st.speed * 0.012;
  H.neck.rotation.x = -0.95 + 0.6 * d + Math.sin(ph) * 0.03 * gnd - air * 0.12;
  H.neck.position.y = 1.56 - 0.06 * d;
  H.head.rotation.x = 0.6 - 0.25 * d;
  H.mane.forEach((m, i) => { m.rotation.x = Math.sin(ph * 2 + i) * 0.15; });

  // ---- rider
  const inv = st.inv ? 1 : 0;
  H.rider.position.y = 1.8 - 0.42 * d - 0.05 * air;
  H.rider.position.z = 0.14 + 0.1 * d;
  H.torso.rotation.x = -0.95 * d + Math.sin(ph) * 0.04 * gnd - 0.1 * air;
  H.torso.rotation.z = -st.lean * 0.08;
  // arms: forward holding reins; spread in flight; raised mace when invincible
  const spread = flying * 0.7;
  H.armL.up.rotation.x = -0.95 - 0.75 * d - 0.3 * spread; H.armL.fore.rotation.x = -0.65 - 0.4 * d;
  H.armL.up.rotation.z = 0.15 + spread;
  H.armR.up.rotation.x = THREE.MathUtils.lerp(-0.9 - 0.5 * d - 0.3 * spread, -2.6, inv); H.armR.fore.rotation.x = -0.6 - 0.3 * d;
  H.armR.up.rotation.z = -0.15 - spread;
  H.mace.rotation.x = THREE.MathUtils.lerp(0.6 + 0.3 * d, -0.4, inv);
  H.rhead.rotation.x = 0.75 * d + 0.1 * air;
  H.rhead.rotation.z = st.stumble * Math.sin(t * 40) * 0.2;
  H.sash.rotation.x = 1.25 + Math.sin(t * 9) * 0.15 - Math.min(st.speed, 32) * 0.01 + air * 0.3;

  // ---- Rakhsh reactions: warning snort (head shake), rear (both rise), strike (mace swing)
  const rk = st.reactT > 0 ? Math.min(1, st.reactT / 0.4) : 0;
  H.head.rotation.z = st.react === 'warn' && rk > 0 ? Math.sin(t * 30) * 0.28 * rk : 0;
  if (st.react === 'warn' && rk > 0) H.neck.rotation.x -= 0.2 * rk;
  if (st.react === 'strike' && rk > 0) { H.armR.up.rotation.x = THREE.MathUtils.lerp(H.armR.up.rotation.x, -2.8, rk); H.mace.rotation.x = -0.5 * rk; }

  const g = H.group;
  g.rotation.z = -st.lean * 0.07 + st.stumble * Math.sin(t * 45) * 0.1;
  g.rotation.y = -st.lean * 0.12;
  g.rotation.x = st.react === 'rear' && rk > 0 ? -0.32 * rk : 0;
  if (st.dying > 0) { g.rotation.z = -1.3 * st.dying; g.rotation.x = 0.35 * st.dying; }

  H.aura.material.opacity = st.aura * 0.28;
  H.aura.rotation.y = t * 1.5;
  H.aura.scale.set(1 + Math.sin(t * 10) * 0.05, 1, 1 + Math.sin(t * 10) * 0.05);
  if (st.aura > 0.01) H.aura.material.color.set(st.flying ? '#8fe3ff' : '#ffcc55');
}

/** collision extents (world units) */
export const HERO_TOP_STAND = 2.9;
export const HERO_TOP_DUCK = 1.9;
