// Set dressing: Blender-built props (assets/models/props/de_*.glb) instanced per type — one InstancedMesh per prop
// type = one draw call, colour variation through instance colours, wind sway in the shared vertex shader. A "pool"
// owns N instances of one type that scroll toward the rider and wrap (one consistent motion model), like everything
// else. Zone changes retire the old pools while their last props scroll past and bring the new pools in from the fog.
import * as THREE from 'three';
import { instantiate } from '../gfx/assets.js';
import { vcMaterial, vcWindMaterial } from '../gfx/materials.js';
import '../gfx/models.props.js';
import { rng } from '../core/util.js';

/** per prop type: n = instance count, wind = [model height, sway metres], x = [min,max] distance from the road
 *  centre, s = scale range, shadow = casts a shadow (near, small props only), face = keeps its player-facing side
 *  toward the road (architecture), emissive = emissive boost */
export const SPECS = {
  de_cypress: { n: 8, wind: [9.5, 0.14], x: [7.5, 26], s: [0.8, 1.3] },
  de_acacia: { n: 5, wind: [6, 0.11], x: [9, 30], s: [0.8, 1.25] },
  de_palm: { n: 6, wind: [8.5, 0.2], x: [7, 24], s: [0.85, 1.2] },
  de_pine: { n: 9, wind: [7, 0.08], x: [7, 30], s: [0.8, 1.4] },
  de_deadtree: { n: 5, wind: [6, 0.05], x: [7.5, 26], s: [0.8, 1.3] },
  de_bush: { n: 12, wind: [1.2, 0.03], x: [6, 20], s: [0.8, 1.5], shadow: true },
  de_rock1: { n: 10, x: [6, 22], s: [0.7, 1.6], shadow: true },
  de_rock2: { n: 7, x: [7.5, 30], s: [0.8, 1.4] },
  de_rock3: { n: 4, x: [10, 40], s: [0.8, 1.5] },
  de_column: { n: 4, x: [8, 24], s: [0.9, 1.3], shadow: true, face: true },
  de_brokencolumn: { n: 4, x: [7, 26], s: [0.9, 1.4], shadow: true },
  de_arch: { n: 3, x: [10, 34], s: [0.9, 1.6], face: true },
  de_pool: { n: 3, x: [9, 22], s: [1.0, 1.6] },
  de_reeds: { n: 10, wind: [2.4, 0.1], x: [5.6, 16], s: [0.8, 1.5], shadow: true },
  de_mushrooms: { n: 4, wind: [2, 0.02], x: [6.5, 20], s: [0.9, 1.6], shadow: true, emissive: 1.2 },
  de_tower: { n: 3, x: [11, 36], s: [0.9, 1.4], face: true },
  de_tent: { n: 3, x: [9, 26], s: [0.9, 1.4], face: true },
  de_torch: { n: 5, x: [5.8, 14], s: [0.9, 1.3], shadow: true, emissive: 1.3 },
  de_crystal: { n: 5, x: [6.5, 22], s: [0.8, 1.6], emissive: 1.3 },
  de_ruinwall: { n: 3, x: [8, 30], s: [0.9, 1.5], face: true },
};

const geoCache = new Map();
/** geometry of a single-primitive Blender prop (shared by every instance of the type) */
export function propGeometry(name) {
  if (geoCache.has(name)) return geoCache.get(name);
  const m = instantiate(name);
  let geo = null;
  m.root.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry; });
  if (!geo) throw new Error('deco: no mesh in ' + name);
  geoCache.set(name, geo);
  return geo;
}

/** legacy helper: a fresh Group containing the prop's mesh (QA / one-off placement) */
export function buildDeco(type, material) {
  const g = new THREE.Group();
  const m = instantiate(type);
  m.root.traverse((o) => { if (o.isMesh) { o.material = material || vcMaterial(); o.castShadow = true; } });
  g.add(m.root);
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** N instances of one prop type scrolling toward the rider. */
export class Pool {
  constructor(type, spec, quality, seed) {
    this.type = type; this.spec = spec;
    this.r = rng(seed);
    this.mesh = new THREE.InstancedMesh(propGeometry(type), spec.wind ? vcWindMaterial(spec.wind[0], spec.wind[1], { emissive: spec.emissive ?? 1 }) : vcMaterial({ emissive: spec.emissive ?? 1 }), spec.n);
    this.mesh.name = type; this.mesh.frustumCulled = false; this.mesh.castShadow = quality === 'high' && !!spec.shadow; this.mesh.receiveShadow = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.data = []; this.live = 0; this.retiring = false;
    this.mesh.count = 0;
  }
  spawn(z, retiring = false) {
    const sp = this.spec, r = this.r;
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (sp.x[0] + r() * (sp.x[1] - sp.x[0]));
    const s = sp.s[0] + r() * (sp.s[1] - sp.s[0]);
    const ry = sp.face ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.9 : r() * Math.PI * 2;
    // subtle per-instance tint: ±2 % hue, 8–18 % saturation, brightness 0.9–1.1
    const hue = (r() - 0.5) * 0.04, d0 = { x, z, s, ry };
    d0.col = new THREE.Color().setHSL(hue < 0 ? 1 + hue : hue, 0.08 + r() * 0.1, 0.92).multiplyScalar(0.9 + r() * 0.2);
    const d = d0;
    this.data.push(d); this.live++;
    this.mesh.count = this.live;
    return d;
  }
  /** scatter the pool over the whole view length (zone start / immediate) */
  fill(viewLen) { this.clear(); for (let i = 0; i < this.spec.n; i++) { const d = this.spawn(0); d.z = 24 - this.r() * viewLen; } this.retiring = false; this.mesh.visible = true; this.mesh.count = this.live; this.write(); }
  clear() { this.data.length = 0; this.live = 0; this.mesh.count = 0; }
  retire() { this.retiring = true; }
  update(dt, speed, viewLen) {
    const d = this.data;
    let w = 0;
    for (let i = 0; i < d.length; i++) {
      const p = d[i];
      p.z += speed * dt;
      if (p.z > 30) { if (this.retiring) { continue; } p.z -= viewLen + this.r() * 24; p.x = (p.x < 0 ? -1 : 1) * (this.spec.x[0] + this.r() * (this.spec.x[1] - this.spec.x[0])); p.s = this.spec.s[0] + this.r() * (this.spec.s[1] - this.spec.s[0]); if (!this.spec.face) p.ry = this.r() * Math.PI * 2; }
      d[w++] = p;
    }
    d.length = w; this.live = w;
    this.mesh.visible = w > 0; this.mesh.count = w;
    this.write();
    return w > 0;
  }
  write() {
    const d = this.data;
    for (let i = 0; i < d.length; i++) {
      const p = d[i];
      _e.set(0, p.ry, 0); _q.setFromEuler(_e); _v.set(p.x, 0, p.z); _s.setScalar(p.s);
      _m.compose(_v, _q, _s); this.mesh.setMatrixAt(i, _m);
      this.mesh.setColorAt(i, p.col);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); }
}

/** pools for a zone's deco list (hidden until filled) */
export function poolsFor(zone, quality, seedBase) {
  return (zone.deco || []).map((type, i) => { const p = new Pool(type, SPECS[type] || { n: 4, x: [8, 30], s: [1, 1] }, quality, seedBase + i * 17); return p; });
}

/** the ornate Persian gate (de_gate.glb): n instances placed by the world (khan-boundary landmark) */
export function gateMesh(n = 3) {
  const m = new THREE.InstancedMesh(propGeometry('de_gate'), vcMaterial({ emissive: 1.3, rim: 0.35 }), n);
  m.name = 'gates'; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
  return m;
}
