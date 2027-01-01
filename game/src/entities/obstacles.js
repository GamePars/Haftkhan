// Obstacles per zone (Blender-built, assets/models/props/ob_*.glb) and pick-ups.
// buildObstacle(kind, zone, len, variant) → { group, u: { height | bottom/top, len, halfW, tick?, legs?, vz? } } for
// kind ∈ 'low' | 'high' | 'full'. Contract: low tops ≈ 1.0 m (jump), high keeps 2.15 m free below it (duck),
// full blocks a lane (3.2 m). Every model is one vertex-coloured mesh = one draw call (+ its shadow).
import * as THREE from 'three';
import { instantiate } from '../gfx/assets.js';
import { Rig } from '../gfx/rig.js';
import { vcMaterial, coinMaterial, toon, geo, mesh, basic, GOLD, STEEL } from '../gfx/materials.js';
import Tex from '../gfx/textures.js';
import '../gfx/models.props.js'; // registers every props/*.glb

const VC = vcMaterial({ rim: 0.36, aerial: 0.3 });   // + distance rim: silhouettes stay readable at 60 m

// [variant][model] per zone index
const LOW = [['ob_log', 'ob_thornbush'], ['ob_sandblock', 'ob_drywell'], ['ob_tailcoil', 'ob_tailcoil_b'], ['ob_cauldron', 'ob_giantmushroom'], ['ob_fence', 'ob_cart'], ['ob_weaponrack', 'ob_torchstand'], ['ob_millstone', 'ob_iceblock']];
const HIGH = [['ob_brancharch'], ['ob_lintel'], ['ob_wingsweep', 'ob_fallencolumn'], ['ob_veilframe'], ['ob_spearrack', 'ob_bannergate'], ['ob_spearwall', 'ob_torchgate'], ['ob_iciclearch', 'ob_stonebeam']];
const FULL = [['ob_greattree'], ['ob_obelisk'], ['ob_rockspire'], ['ob_crystalobelisk'], null /* zone 4: wall or chariot by length */, ['ob_soldier'], ['ob_icespire']];
// collision depth (z) per model — close to the model's footprint, same timing as 2.1
const LEN = { ob_log: 1.4, ob_thornbush: 1.4, ob_sandblock: 1.6, ob_drywell: 1.6, ob_tailcoil: 1.4, ob_tailcoil_b: 1.4, ob_cauldron: 1.6, ob_giantmushroom: 1.5, ob_fence: 1.2, ob_cart: 1.6, ob_weaponrack: 1.4, ob_torchstand: 1.2, ob_millstone: 1.4, ob_iceblock: 1.6,
  ob_brancharch: 1.0, ob_lintel: 1.0, ob_wingsweep: 1.0, ob_fallencolumn: 1.4, ob_veilframe: 1.0, ob_spearrack: 1.2, ob_bannergate: 1.0, ob_spearwall: 1.0, ob_torchgate: 1.0, ob_iciclearch: 1.0, ob_stonebeam: 1.2,
  ob_greattree: 2.2, ob_obelisk: 1.6, ob_rockspire: 1.8, ob_crystalobelisk: 1.6, ob_soldier: 1.6, ob_icespire: 1.6 };

/** fresh mesh tree of a Blender prop with the shared vertex-colour material (1 draw call) */
function prop(name) {
  const m = instantiate(name, { material: () => VC, castShadow: true, receiveShadow: false });
  return m;
}

function place(g, name, scale) {
  const m = prop(name);
  if (scale && scale !== 1) m.root.scale.setScalar(scale);
  g.add(m.root);
  return m;
}

/** walking cycle for the div soldier (bones leg_L/R, arm_L/R, head, root — see blender/world/obstacles.py) */
function soldierTick(rig) {
  return (t) => {
    const w = t * 11;
    rig.rot('leg_L', 0.55 * Math.sin(w), 0, 0); rig.rot('leg_R', -0.55 * Math.sin(w), 0, 0);
    rig.rot('arm_L', -0.45 * Math.sin(w), 0, 0.12); rig.rot('arm_R', 0.3 * Math.sin(w), 0, -0.12);
    rig.rot('head', 0.08 * Math.sin(w * 2), 0.2 * Math.sin(t * 0.7), 0.05 * Math.sin(t * 1.3));
    rig.rot('spine', 0.05 * Math.sin(w * 2), 0, 0.03 * Math.sin(w));
    rig.move('root', 0, 0.05 * Math.abs(Math.sin(w)), 0);
  };
}

/** waving banner (bones flag_1..3 hang from the crossbar) */
function bannerTick(rig) {
  return (t) => {
    rig.rot('flag_1', 0.11 * Math.sin(t * 2.2) + 0.03, 0, 0.035 * Math.sin(t * 1.3));
    rig.rot('flag_2', 0.15 * Math.sin(t * 2.2 + 1.3), 0, -0.03 * Math.sin(t * 1.7 + 0.4));
    rig.rot('flag_3', 0.1 * Math.sin(t * 2.2 + 2.6) - 0.02, 0, 0.035 * Math.sin(t * 1.1 + 1));
  };
}

const after = (m, name, fn) => { const rig = new Rig(m.root); if (rig.has(name)) return fn(rig); return null; };

/**
 * returns { group, u: { height | bottom/top, len, halfW, tick, legs } }
 */
export function buildObstacle(kind, zone, len = 2, variant = 0) {
  const g = new THREE.Group();
  const u = { halfW: 1.05, len, tick: null, legs: null, vz: 0 };
  zone = Math.max(0, Math.min(6, zone | 0));
  if (kind === 'low') {
    u.height = 1.0;
    const list = LOW[zone], name = list[variant % list.length];
    const m = place(g, name);
    u.len = LEN[name] || 1.4; u.halfW = 1.05;
    if (name === 'ob_tailcoil_b' || name === 'ob_giantmushroom') u.len = 1.5;
    return { group: g, u, model: m };
  }
  if (kind === 'high') {
    u.bottom = 2.15; u.top = 3.1; u.halfW = 1.35;
    const list = HIGH[zone], name = list[variant % list.length];
    const m = place(g, name);
    u.len = LEN[name] || 1.0;
    if (name === 'ob_bannergate') u.tick = after(m, 'flag_1', bannerTick);
    return { group: g, u, model: m };
  }
  // full
  u.height = 3.2; u.len = len || 2.0; u.halfW = 1.1;
  const L = len || 2;
  if (L > 4) { // long walls (the trials' 'wall' waves): 4 m sections tiled along the lane, scaled to the exact length
    const name = zone === 4 ? 'ob_warwall' : zone === 6 ? 'ob_icewall' : null;
    if (name) {
      const n = Math.max(1, Math.round(L / 4)), sc = L / (n * 4);
      for (let i = 0; i < n; i++) { const m = place(g, name, 1); m.root.scale.set(1, 1, sc); m.root.position.z = -L / 2 + (i + 0.5) * 4 * sc; }
      u.len = L; u.halfW = 1.15;
      return { group: g, u };
    }
  }
  if (zone === 4) { place(g, 'ob_chariot'); u.len = 1.8; return { group: g, u }; }
  const name = FULL[zone][0];
  const m = place(g, name);
  u.len = LEN[name] || 1.8;
  if (name === 'ob_soldier') u.tick = after(m, 'leg_L', soldierTick);
  return { group: g, u, model: m };
}

/**
 * any Blender prop as a standalone object (for game.js's procedural set pieces: boulder → 'de_rock2', fire →
 * 'ob_torchstand', lasso pole → 'de_brokencolumn', finale target → 'ob_crystalobelisk'); shared prop material.
 */
export function buildProp(name, opts = {}) {
  const m = instantiate(name, { material: () => opts.material || VC, castShadow: opts.castShadow ?? true, receiveShadow: false });
  if (opts.scale && opts.scale !== 1) m.root.scale.setScalar(opts.scale);
  return m.root;
}

// ---------------- Power-ups ----------------
/** power-up ring that tolerates the game's `ring.rotation.x = t * k` (it counter-rotates and spins about Y) */
function powerRing(color) {
  const ring = new THREE.Group();
  const vis = new THREE.Group(); ring.add(vis);
  const glow = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  vis.add(mesh(geo('tor', 0.7, 0.04, 8, 36), glow, 0, 0.06, 0, Math.PI / 2, 0, 0, false));
  vis.add(mesh(geo('tor', 0.48, 0.022, 8, 28), glow, 0, 0.05, 0, Math.PI / 2, 0, 0, false));
  // light column (one mesh: the ring, a smaller inner ring and the column share nothing else — 4 draw calls per power-up)
  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  vis.add(mesh(geo('cyl', 0.6, 0.72, 2.2, 16, 1, true), beamMat, 0, 1.15, 0, 0, 0, 0, false));
  // The game animates `ring.rotation.x = t * 1.3`. Give the group an Euler-like rotation whose setter counter-rotates
  // the visual (stays flat) and turns it about Y — so the ring spins instead of tumbling.
  const eu = ring.rotation, cb = () => { vis.rotation.x = -eu.x; vis.rotation.y = eu.x * 0.5; };
  const rot = {
    get x() { return eu.x; }, set x(v) { eu.x = v; cb(); },
    get y() { return eu.y; }, set y(v) { eu.y = v; cb(); },
    get z() { return eu.z; }, set z(v) { eu.z = v; cb(); },
    get order() { return eu.order; }, set order(v) { eu.order = v; },
    set: (x, y, z, o) => { eu.set(x, y, z, o); cb(); return rot; }, copy: (e) => { eu.copy(e); cb(); return rot; },
  };
  Object.defineProperty(ring, 'rotation', { value: rot, writable: false, configurable: true });
  return ring;
}

export function buildPowerup(type) {
  const g = new THREE.Group();
  const color = type === 'feather' ? '#ffb347' : type === 'mace' ? '#fff2c0' : type === 'torch' ? '#ff9a3c' : type === 'fragment' ? '#ffd873' : type === 'shade' ? '#7be0c8' : '#7be0ff';
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
  spr.scale.set(2.4, 2.4, 1); spr.position.y = 1.3; g.add(spr);
  const inner = new THREE.Group(); inner.position.y = 1.3; g.add(inner);
  if (type === 'torch') { // a lit torch (Div Sepid's cave): wooden handle + flame + glow
    inner.add(mesh(geo('cyl', 0.06, 0.08, 0.9, 6), toon('#6a4426', { hard: true }), 0, -0.3, 0, 0, 0, 0, false));
    inner.add(mesh(geo('cone', 0.22, 0.6, 7), toon('#ff7a1a', { em: '#ff4a00', ei: 2.2, hard: true }), 0, 0.3, 0, 0, 0, 0, false));
    inner.add(mesh(geo('cone', 0.1, 0.36, 6), toon('#ffe08a', { em: '#ffb300', ei: 2.5, hard: true }), 0, 0.28, 0, 0, 0, 0, false));
  } else if (type === 'fragment') { // a hidden «یادگار» shard: a golden octahedron that spins
    inner.add(mesh(geo('oct', 0.34), toon('#ffd873', { em: '#a9781a', ei: 0.9, hard: true }), 0, 0, 0, 0, 0, 0, false));
    spr.scale.set(1.8, 1.8, 1);
  } else if (type === 'shade') { // سایهٔ سرو: a soft turquoise dome of shade on the road
    const dome = mesh(geo('sph', 1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7be0c8', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }), 0, -1.3, 0, 0, 0, 0, false);
    g.add(dome); g.userData.dome = dome; spr.scale.set(3.2, 1.6, 1); spr.position.y = 0.8; inner.position.y = 0.6;
    inner.add(mesh(geo('cyl', 0.9, 1.1, 0.08, 16), toon('#2a6a5a', { hard: true }), 0, -0.55, 0, 0, 0, 0, false));
  } else {
  const m = instantiate(type === 'feather' ? 'pu_feather' : type === 'mace' ? 'pu_mace' : 'pu_goblet', { material: () => VC, castShadow: false, receiveShadow: false });
  if (type === 'feather') { m.root.rotation.z = -0.35; m.root.scale.setScalar(1.1); }
  inner.add(m.root);
  }
  const ring = powerRing(color);
  g.add(ring);
  g.userData.ring = ring;
  return { group: g, inner, ring };
}

// ---------------- Coin / drop geometry (for game.js InstancedMesh) ----------------
/**
 * gold sun-lion disc for InstancedMesh (axis = Y like the old cylinder, so the game's coin transform
 * `_e.set(π/2, 0, t*3 + i*0.2, 'YXZ')` keeps working). Caps are UV-mapped to Tex.coin()'s disc; the bevel and
 * edge sample the texture's rim ring. 96 triangles. Use with coinMaterial() (glint pulse included).
 */
export function coinGeometry(R = 0.36) {
  const SEG = 12, r1 = R * 0.78, h = 0.045, bevel = 0.02;
  const pos = [], nor = [], uv = [], idx = [];
  const ring = (radius, y, ny, flip) => {
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c * radius, y, s * radius); nor.push(c * 0.3 * (flip ? -1 : 1) * (radius > r1 ? 1 : 0.4), ny * (flip ? -1 : 1), s * 0.3 * (flip ? -1 : 1) * (radius > r1 ? 1 : 0.4));
      uv.push(0.5 + c * radius / (2 * R), 0.5 + s * radius / (2 * R));
    }
  };
  // front: centre fan (slightly domed) → inner ring → bevel → rim
  const centreF = pos.length / 3; pos.push(0, h + 0.012, 0); nor.push(0, 1, 0); uv.push(0.5, 0.5);
  const innerF = pos.length / 3; ring(r1, h, 1, false);
  const rimF = pos.length / 3; ring(R, h - bevel, 0.7, false);
  const rimB = pos.length / 3; ring(R, -h + bevel, -0.7, true);
  const innerB = pos.length / 3; ring(r1, -h, -1, true);
  const centreB = pos.length / 3; pos.push(0, -h - 0.012, 0); nor.push(0, -1, 0); uv.push(0.5, 0.5);
  const fan = (c, a, flip) => { for (let i = 0; i < SEG; i++) { const j = (i + 1) % SEG; if (flip) idx.push(c, a + j, a + i); else idx.push(c, a + i, a + j); } };
  const band = (a, b, flip) => { for (let i = 0; i < SEG; i++) { const j = (i + 1) % SEG; if (flip) idx.push(a + i, a + j, b + j, a + i, b + j, b + i); else idx.push(a + i, b + i, b + j, a + i, b + j, a + j); } };
  fan(centreF, innerF, false); band(innerF, rimF, false); band(rimF, rimB, false); band(rimB, innerB, false); fan(centreB, innerB, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

/** water drop (خان دوم): teardrop lathe, axis Y, ≈ 0.85 m tall — replaces the sphere for InstancedMesh */
export function buildDrop() {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; const r = 0.42 * Math.sin(t * Math.PI * 0.82 + 0.25) * (1 - t * 0.55) + 0.02 * (1 - t); pts.push(new THREE.Vector2(r, (t - 0.5) * 0.85)); }
  return geo('lat', pts, 12);
}

export const COIN_MATERIAL = () => coinMaterial();
export const GLOW = { GOLD, STEEL };
