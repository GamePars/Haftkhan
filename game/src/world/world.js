// Environment: lighting rig, sky, terrain, road, curbs, fringe, instanced set dressing, gates, three parallax mountain
// layers, ambient particles, birds, debris — and ONE consistent scroll model for every surface: everything moves
// toward the rider (+z) with the same speed; far layers move at (speed / distance) as a rotation about the camera.
// API used by game.js: setZone(i, immediate), setMood(kind, amount), update(dt, speed, dist, t, camPos),
// burst(pos, n, color), ROAD_W. Extras for game.js: blob(), updateBlob(), setStreak().
import * as THREE from 'three';
import Tex from '../gfx/textures.js';
import { geo, macroMaterial, tickMaterials, SHARED_TIME, vcMaterial, vcWindMaterial } from '../gfx/materials.js';
import { Sky } from '../gfx/sky.js';
import { poolsFor, gateMesh, propGeometry } from './deco.js';
import { ZONES } from './zones.js';
import { rng, clamp } from '../core/util.js';

export const ROAD_W = 7.2;           // road width (x ∈ [-3.6, 3.6])
export const VIEW_LEN = 260;         // world length that scrolls (z ∈ [-240, 20])
const TRACK_TILE = 8;                // world units per road texture repeat
const BORDER_TILE = 2;
const GROUND_TILE = 20;              // world units per ground texture repeat
const GATE_PERIOD = 170;             // a gate every 170 m of road
const KEY_LIGHT = 1.7;               // toon materials need a strong key; zone lightI scales it
const BLEND_KEYS = ['fog', 'light', 'hemiSky', 'hemiGround', 'fill', 'track', 'curb', 'mtnFar', 'mtnMid', 'mtnNear', 'hill'];

const PARTICLES = {
  leaves: { tex: 'leaf', size: 0.28, op: 0.9, vy: [-0.9, -0.25], vz: 0.55, swirl: 1.4 },
  sand: { tex: 'dot', size: 0.11, op: 0.55, vy: [-0.25, 0.25], vz: 0.95, swirl: 0.4 },
  mist: { tex: 'mist', size: 2.4, op: 0.22, vy: [0.05, 0.25], vz: 0.3, swirl: 0.2, ground: true },
  sparkle: { tex: 'spark', size: 0.26, op: 0.9, add: true, vy: [-0.1, 0.25], vz: 0.5, swirl: 0.8 },
  dust: { tex: 'dot', size: 0.1, op: 0.5, vy: [-0.1, 0.15], vz: 0.5, swirl: 0.3 },
  embers: { tex: 'dot', size: 0.17, op: 0.9, add: true, vy: [0.8, 2.0], vz: 0.5, swirl: 0.9, ground: true },
  snow: { tex: 'dot', size: 0.22, op: 0.92, vy: [-1.3, -0.5], vz: 0.55, swirl: 0.7 },
};

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();

function groundMat(i) {
  const t = Tex.ground(i);
  return macroMaterial({ map: t.map, normalMap: t.normalMap, macroAmount: 0.6, unique: true });
}

export class World {
  constructor(scene, quality) {
    this.scene = scene;
    this.quality = quality; // 'low' | 'medium' | 'high'
    this.zone = 0;
    this.t = 0;
    this.cur = {}; this.prev = {}; this.target = {};
    this.blend = 1;
    this.mood = 0; this.moodTarget = 0;
    this.fog = { near: 55, far: 300 }; this.lit = { sun: KEY_LIGHT, hemi: 0.46, fill: 0.25 };

    // ---- sky + fog
    this.sky = new Sky(scene);
    scene.fog = new THREE.Fog('#ead9b8', 55, 300);

    // ---- lighting rig: hemisphere (sky tint / ground tint) + warm key with soft shadows + cool sky fill
    this.hemi = new THREE.HemisphereLight('#b7d4ff', '#6f8f4a', 0.9);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffe6bd', KEY_LIGHT);
    this.sun.castShadow = quality !== 'low';
    const sz = quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(sz, sz);
    const sc = this.sun.shadow.camera;
    sc.left = -15; sc.right = 15; sc.top = 14; sc.bottom = -28; sc.near = 1; sc.far = 140;
    this.sun.shadow.bias = -0.0015; this.sun.shadow.normalBias = 0.03;
    this.sun.position.set(-14, 30, -20); this.sun.target.position.set(0, 0, -6);
    scene.add(this.sun); scene.add(this.sun.target);
    this.fill = new THREE.DirectionalLight('#9fc0ff', 0.25);
    this.fill.castShadow = false;
    this.fill.position.set(14, 10, 6); this.fill.target.position.set(0, 1, -4);
    scene.add(this.fill); scene.add(this.fill.target);

    // ---- terrain (two layers for crossfade between zones) with macro variation
    const mkGround = () => {
      const p = new THREE.Mesh(geo('pla', 1200, 1200), groundMat(0));
      p.rotation.x = -Math.PI / 2; p.position.set(0, -0.02, -300); p.receiveShadow = true;
      scene.add(p);
      return p;
    };
    this.groundA = mkGround();
    this.groundB = mkGround(); this.groundB.material.transparent = true; this.groundB.material.opacity = 0; this.groundB.visible = false;
    this.groundFlip = false; this.fade = 1;

    // ---- road: warm flagstones, 8 m tiles; the macro layer adds wear and darker edges
    const tr = Tex.track();
    this.trackMat = macroMaterial({ map: tr.map, normalMap: tr.normalMap, macroAmount: 0.45, unique: true });
    this.trackMat.map = tr.map.clone(); this.trackMat.map.repeat.set(1, VIEW_LEN / TRACK_TILE); this.trackMat.map.needsUpdate = true;
    this.trackMat.normalMap = tr.normalMap.clone(); this.trackMat.normalMap.repeat.set(1, VIEW_LEN / 1.6); this.trackMat.normalMap.needsUpdate = true;
    this.track = new THREE.Mesh(geo('pla', ROAD_W, VIEW_LEN), this.trackMat);
    this.track.rotation.x = -Math.PI / 2; this.track.position.set(0, 0.02, -(VIEW_LEN / 2) + 20); this.track.receiveShadow = true;
    scene.add(this.track);

    // ---- girih borders (planes, same scroll convention as everything else)
    this.borderMat = new THREE.MeshToonMaterial({ color: '#ffffff', map: Tex.border().clone(), gradientMap: Tex.gradient('soft') });
    this.borderMat.map.repeat.set(1, VIEW_LEN / BORDER_TILE); this.borderMat.map.needsUpdate = true;
    this.borders = [];
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(geo('pla', 0.5, VIEW_LEN), this.borderMat);
      b.rotation.x = -Math.PI / 2; b.position.set(sx * (ROAD_W / 2 + 0.3), 0.03, -(VIEW_LEN / 2) + 20); b.receiveShadow = true;
      scene.add(b); this.borders.push(b);
    }

    // ---- curbs: bevelled stones (Blender), instanced — strong, unambiguous parallax cue
    this.curbMat = vcMaterial({ rim: 0.25 });
    this.curbSide = Math.ceil(VIEW_LEN / 1.9);
    this.curbN = this.curbSide * 2;
    this.curb = new THREE.InstancedMesh(propGeometry('de_curb'), this.curbMat, this.curbN);
    this.curb.castShadow = quality === 'high'; this.curb.receiveShadow = true; this.curb.frustumCulled = false;
    const cr = rng(4321);
    this.curbZ = [];
    let ci = 0;
    for (const sx of [-1, 1]) for (let i = 0; i < this.curbSide; i++) {
      const sh = 0.94 + cr() * 0.12;
      this.curbZ.push({ z: 20 - i * 1.9, x: sx * (ROAD_W / 2 + 0.85), yaw: (cr() - 0.5) * 0.03 });
      _c.setRGB(sh, sh * (0.985 + cr() * 0.03), sh * (0.97 + cr() * 0.04)); this.curb.setColorAt(ci, _c); ci++;
    }
    this.curb.instanceColor.needsUpdate = true;
    scene.add(this.curb);

    // ---- grass fringe / near-road plants: two instanced types per zone
    this.props = [];
    const pr = rng(2024);
    for (let i = 0; i < 240; i++) this.props.push({ x: (pr() < 0.5 ? -1 : 1) * (4.7 + pr() * 6.5), z: 20 - pr() * VIEW_LEN, s: 0.75 + pr() * 0.9, r: pr() * 6.28, tint: 0.85 + pr() * 0.3 });
    this.propMat = vcWindMaterial(0.6, 0.07, { rim: 0.4 });
    this.propMesh = new THREE.InstancedMesh(geo('tet', 0.2, 0), this.propMat, 150);
    this.propMesh.castShadow = quality === 'high'; this.propMesh.frustumCulled = false; this.propMesh.receiveShadow = false;
    this.propMesh2 = new THREE.InstancedMesh(geo('tet', 0.2, 0), this.propMat, 90);
    this.propMesh2.castShadow = false; this.propMesh2.frustumCulled = false;
    scene.add(this.propMesh); scene.add(this.propMesh2);
    for (let i = 0; i < 240; i++) { _c.setScalar(this.props[i].tint); (i < 150 ? this.propMesh : this.propMesh2).setColorAt(i < 150 ? i : i - 150, _c); }
    this.propMesh.instanceColor.needsUpdate = true; this.propMesh2.instanceColor.needsUpdate = true;

    // ---- set dressing: instanced pools per prop type (one draw call each)
    this.pools = []; this.oldPools = [];
    this.decos = [];

    // ---- gates: ornate iwān gate every GATE_PERIOD m (instanced ×3)
    this.gate = gateMesh(3);
    this.gates = [this.gate];
    this.gateZ = [-60, -60 - GATE_PERIOD, -60 - 2 * GATE_PERIOD];
    scene.add(this.gate);

    // ---- mountains: three parallax layers (far painted cards, mid low-poly hills, near silhouette band)
    this.mtnFar = new THREE.Mesh(new THREE.CylinderGeometry(560, 560, 260, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: Tex.mountains('far'), color: '#d8b4a6', transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.mtnFar.position.y = 126; this.mtnFar.renderOrder = -90; scene.add(this.mtnFar);
    this.mtnNear = new THREE.Mesh(new THREE.CylinderGeometry(215, 215, 92, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: Tex.mountains('near'), color: '#a9b98a', transparent: true, opacity: 0.8, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.mtnNear.position.y = 44; this.mtnNear.renderOrder = -88; scene.add(this.mtnNear);
    this.hills = this.buildHills(300, 30);
    this.hillMat = this.hills.material;
    scene.add(this.hills);

    // ---- ambient particles per zone (two-zone colours, zone sprite)
    const N = this.pN = quality === 'low' ? 120 : 240;
    this.pMode = ZONES[0].particles;
    this.pPos = new Float32Array(N * 3); this.pVel = new Float32Array(N * 3); this.pCol = new Float32Array(N * 3);
    this.pSeed = new Float32Array(N);
    for (let i = 0; i < N; i++) this.resetParticle(i, true);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.pMat = new THREE.PointsMaterial({ size: 0.28, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, vertexColors: true, map: Tex.particle('leaf') });
    this.points = new THREE.Points(pg, this.pMat); this.points.frustumCulled = false;
    scene.add(this.points);

    // ---- debris: coloured shards (burst()) + pooled dust-puff sprites
    const DN = this.dN = 64;
    this.debris = new THREE.InstancedMesh(geo('ico', 0.15, 0), new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: Tex.gradient('hard') }), DN);
    this.debris.frustumCulled = false; this.debris.castShadow = false; this.debris.receiveShadow = false; this.debris.visible = false;
    this.dData = []; this._burstCol = new THREE.Color('#c8b090');
    _m4.makeScale(0, 0, 0);
    for (let i = 0; i < DN; i++) { this.debris.setMatrixAt(i, _m4); this.debris.setColorAt(i, _c.set('#c8b090')); this.dData.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), s: 1 }); }
    scene.add(this.debris);
    this.puffs = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color: '#e8dcc4', transparent: true, opacity: 0, depthWrite: false }));
      s.visible = false; s.scale.set(1, 1, 1); scene.add(s);
      this.puffs.push({ s, life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), size: 1 });
    }

    // ---- birds: a small flock gliding far ahead (1 draw call, flapping in the vertex shader)
    this.birds = this.buildBirds(7);
    scene.add(this.birds);
    this.birdData = []; const br = rng(9);
    for (let i = 0; i < 7; i++) this.birdData.push({ x: (br() - 0.5) * 40, y: 16 + br() * 12, z: -40 - br() * 160, ph: br() * 6.28, s: 0.8 + br() * 0.5 });

    this._m4 = _m4; this._q = _q; this._e = _e; this._s = _s; this._v = _v;
    // everything added so far belongs to the world (QA can isolate the world's draw calls); pools are tagged in setZone
    for (const o of scene.children) o.userData.hkWorld = true;
    this.setZone(0, true);
    this.applyLight();
  }

  buildHills(R, n) {
    // low-poly rolling hills around the camera: merged icospheres with a neutral vertex gradient (lighter tops);
    // the zone tint (mtnMid) gives the hue. One mesh, one draw call.
    const parts = []; const r = rng(5); const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.2, h = 16 + r() * 30, w = 34 + r() * 40;
      const g = new THREE.SphereGeometry(1, 9, 6);   // indexed → smooth normals (soft toon-shaded dunes)
      const pos = g.attributes.position;
      const col = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) { const v = 0.62 + 0.38 * clamp((pos.getY(k) + 0.2) / 1.2, 0, 1); c.setScalar(v); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.scale(w, h, w * 0.9); g.computeVertexNormals(); g.rotateY(r() * 3); g.translate(Math.cos(a) * R, h * 0.22 - 6, Math.sin(a) * R);
      parts.push(g);
    }
    let total = 0; for (const p of parts) total += p.attributes.position.count;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), colr = new Float32Array(total * 3);
    let off = 0;
    const idx = [];
    for (const p of parts) {
      pos.set(p.attributes.position.array, off * 3); nor.set(p.attributes.normal.array, off * 3); colr.set(p.attributes.color.array, off * 3);
      const ix = p.index.array; for (let k = 0; k < ix.length; k++) idx.push(ix[k] + off);
      off += p.attributes.position.count;
      p.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    g.setIndex(idx); g.computeBoundingSphere();
    const hills = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: Tex.gradient('soft') }));
    hills.frustumCulled = false;
    return hills;
  }

  buildBirds(n) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, -0.9, 0.22, 0.14, -0.9, 0.22, -0.14, 0, 0, 0, 0.9, 0.22, -0.14, 0.9, 0.22, 0.14]), 3));
    g.computeVertexNormals();
    const m = new THREE.MeshBasicMaterial({ color: '#2a2430', side: THREE.DoubleSide });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = SHARED_TIME;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float hkPh = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.3;
          transformed.y += sin(uTime * 9.0 + hkPh) * abs(position.x) * 0.55;
        #endif`);
    };
    m.customProgramCacheKey = () => 'hkbird';
    const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false;
    return im;
  }

  /** swap the fringe plant models (zone change) */
  setProps(kinds) {
    this.propKinds = kinds;
    this.propMesh.geometry = propGeometry(kinds[0]);
    this.propMesh2.geometry = propGeometry(kinds[1] || kinds[0]);
  }

  resetParticle(i, initial) {
    const p = this.pPos, v = this.pVel, m = this.pMode, P = PARTICLES[m] || PARTICLES.leaves, r = Math.random;
    const spread = m === 'mist' ? 60 : 44;
    p[i * 3] = (r() - 0.5) * spread;
    p[i * 3 + 1] = initial ? r() * 16 : (P.ground ? r() * 2.5 : 7 + r() * 9);
    p[i * 3 + 2] = 10 - r() * 70;
    v[i * 3] = (r() - 0.5) * (m === 'sand' ? 6 : P.swirl);
    v[i * 3 + 1] = P.vy[0] + r() * (P.vy[1] - P.vy[0]);
    v[i * 3 + 2] = (r() - 0.5) * 0.8;
    this.pSeed[i] = r() * 6.28;
  }

  setZone(i, immediate) {
    // the blend target is a COPY of the zone table entry: rig values are written into it (never into ZONES)
    this.zone = i; const z = ZONES[i]; this.target = Object.assign({}, z);
    this.sky.apply(z, immediate);
    const col = { fog: z.fog, light: z.light, hemiSky: z.hemiSky, hemiGround: z.hemiGround, fill: z.fill || '#9fc0ff', track: z.track, curb: z.curb, mtnFar: z.mtnFar, mtnMid: z.mtnMid || z.mtnNear, mtnNear: z.mtnNear, hill: z.mtnMid || z.mtnNear };
    for (const k of BLEND_KEYS) {
      if (!this.cur[k]) this.cur[k] = new THREE.Color(col[k]);
      this.prev[k] = this.cur[k].clone();
      this.target[k + '_c'] = new THREE.Color(col[k]);
      if (immediate) this.cur[k].copy(this.target[k + '_c']);
    }
    // scalar rig values (fog range, light intensities) blend from the current values
    this.prev = this.prev || {};
    Object.assign(this.prev, { fogNear: this.fog.near, fogFar: this.fog.far, lightI: this.lit.sun, hemiI: this.lit.hemi, fillI: this.lit.fill });
    this.target.lightI = (z.lightI ?? 1) * KEY_LIGHT; this.target.hemiI = z.hemiI ?? 0.46; this.target.fillI = z.fillI ?? 0.25;
    this.blend = immediate ? 1 : 0;
    if (immediate) { // the blend loop is skipped, so the rig must jump to the target values here
      this.fog.near = z.fogNear ?? 55; this.fog.far = z.fogFar ?? 300;
      this.lit.sun = this.target.lightI; this.lit.hemi = this.target.hemiI; this.lit.fill = this.target.fillI;
    }

    // ground texture crossfade (top layer fades in over 3 s)
    if (immediate) {
      this.groundA.material.dispose(); this.groundA.material = groundMat(i);
      this.groundB.material.dispose(); this.groundB.material = groundMat(i);
      this.groundB.visible = false; this.groundB.material.opacity = 0; this.groundB.material.transparent = true; this.fade = 1;
    } else {
      this.groundFlip = !this.groundFlip;
      const top = this.groundFlip ? this.groundB : this.groundA;   // top layer gets the new texture
      top.material.dispose(); top.material = groundMat(i);
      top.material.transparent = true; top.material.opacity = 0; top.visible = true; top.renderOrder = 1;
      const under = this.groundFlip ? this.groundA : this.groundB;
      under.material.transparent = false; under.material.opacity = 1; under.renderOrder = 0;
      this.fade = 0; this.fadeTarget = top;
    }

    // near-road plants + particle colours
    this.setProps(z.prop);
    this.colourParticles(z);

    // deco pools: retire the old zone's props, bring the new ones in from the fog (immediate: swap at once)
    for (const p of this.oldPools.splice(0)) p.dispose();   // no nesting of transitions
    for (const p of this.pools) { if (!immediate && p.live > 0) { p.retire(); this.oldPools.push(p); } else p.dispose(); }
    this.pools = poolsFor(z, this.quality, 1000 + i * 31);
    for (const p of this.pools) {
      p.mesh.userData.hkWorld = true;
      this.scene.add(p.mesh);
      if (immediate) p.fill(VIEW_LEN);
      else for (let k = 0; k < p.spec.n; k++) p.spawn(-VIEW_LEN + 10 - k * 12);
    }
    this.decos = this.pools.map((p) => ({ g: p.mesh, type: p.type, pool: p }));
    if (immediate) { this.pMode = z.particles; this.applyParticleMode(); for (let k = 0; k < this.pN; k++) this.resetParticle(k, true); }
  }

  colourParticles(z) {
    const a = new THREE.Color(z.pColor), b = new THREE.Color(z.pColor2 || z.pColor), n = this.pN;
    for (let i = 0; i < n; i++) { _c.copy(a).lerp(b, Math.random()); this.pCol[i * 3] = _c.r; this.pCol[i * 3 + 1] = _c.g; this.pCol[i * 3 + 2] = _c.b; }
    if (this.points) this.points.geometry.attributes.color.needsUpdate = true;
  }

  /** Encounter mood: 'dark' (dragon night / Div Sepid's cave) dims the lights and pulls the fog in; 'normal' restores. */
  setMood(kind, amount = 0.6) { this.moodTarget = kind === 'dark' ? clamp(amount, 0, 1) : 0; }

  applyParticleMode() {
    const P = PARTICLES[this.pMode] || PARTICLES.leaves;
    this.pMat.map = Tex.particle(P.tex); this.pMat.needsUpdate = true;
    this.pMat.blending = P.add ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.pMat.size = P.size; this.pMat.opacity = P.op; this.pMat.alphaTest = 0.05;
  }

  /** speed streaks around the road's vanishing point, 0..1 (0 for reduced motion). Optional for game.js. */
  setStreak(v) { this.sky.setStreak(clamp(v, 0, 1)); }
  /** put a gate just ahead (z0) so the player rides under one when a khan opens; the others follow every GATE_PERIOD */
  resetGates(z0 = -60) { this.gateZ[0] = z0; this.gateZ[1] = z0 - GATE_PERIOD; this.gateZ[2] = z0 - 2 * GATE_PERIOD; }

  /** soft blob shadow (a Mesh) for actors: add to the scene, then call updateBlob() each frame. */
  blob(size = 2.6, opacity = 0.55) {
    const m = new THREE.Mesh(geo('pla', size, size * 0.8), new THREE.MeshBasicMaterial({ map: Tex.blob(), transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.035; m.renderOrder = 2; m.userData.blobBase = opacity;
    return m;
  }
  /** keep a blob on the ground under (x, y, z); it shrinks and fades as the actor rises */
  updateBlob(m, x, y, z) {
    const k = clamp(1 - y / 5, 0, 1);
    m.position.set(x, 0.035, z); m.scale.setScalar(0.55 + 0.45 * k); m.visible = k > 0.02;
    m.material.opacity = (m.userData.blobBase || 0.55) * k * k;
  }

  /** lights + fog from the blended rig values and the encounter mood (never compounding: always from base values) */
  applyLight() {
    const c = this.cur, dark = this.mood, f = this.scene.fog;
    f.color.copy(c.fog);
    f.near = this.fog.near + (16 - this.fog.near) * dark;
    f.far = this.fog.far + (110 - this.fog.far) * dark;
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiGround);
    this.hemi.intensity = this.lit.hemi * (1 - 0.45 * dark);
    this.sun.color.copy(c.light); this.sun.intensity = this.lit.sun * (1 - 0.6 * dark);
    this.fill.color.copy(c.fill); this.fill.intensity = this.lit.fill * (1 - 0.5 * dark);
    this.trackMat.color.copy(c.track); this.curbMat.color.copy(c.curb);
    this.mtnFar.material.color.copy(c.mtnFar); this.mtnNear.material.color.copy(c.mtnNear).lerp(c.fog, 0.35); this.hillMat.color.copy(c.hill);
    this.sky.uniforms.dark.value = dark;
    const sd = this.sky.uniforms.sunDir.value;
    this.sun.position.copy(sd).multiplyScalar(60).add(this.sun.target.position);
    this.fill.position.set(-sd.x, 0.45, -sd.z).multiplyScalar(30).add(this.fill.target.position);
    this.birds.material.color.copy(c.fog).multiplyScalar(0.32);
  }

  /** Called every frame. `speed` in units/s, `dist` total distance. */
  update(dt, speed, dist, t, camPos) {
    this.t = t;
    tickMaterials(t, dt);   // shared clock for wind, birds, coin glint
    // zone blend (colours, fog range, intensities)
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / 4);
      const k = this.blend * this.blend * (3 - 2 * this.blend), T = this.target, P = this.prev;
      for (const key of BLEND_KEYS) this.cur[key].copy(P[key]).lerp(T[key + '_c'], k);
      this.fog.near = P.fogNear + (T.fogNear - P.fogNear) * k; this.fog.far = P.fogFar + (T.fogFar - P.fogFar) * k;
      this.lit.sun = P.lightI + (T.lightI - P.lightI) * k; this.lit.hemi = P.hemiI + (T.hemiI - P.hemiI) * k; this.lit.fill = P.fillI + (T.fillI - P.fillI) * k;
      if (this.blend > 0.5 && this.pMode !== T.particles) { this.pMode = T.particles; this.applyParticleMode(); for (let i = 0; i < this.pN; i++) this.resetParticle(i, false); }
    }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / 3); this.fadeTarget.material.opacity = this.fade; if (this.fade >= 1) { this.fadeTarget.material.transparent = false; this.fadeTarget.renderOrder = 0; } }
    // mood (encounter darkness) — smoothed so a fight never flashes the screen
    this.mood += (this.moodTarget - this.mood) * Math.min(1, dt * 2.5);
    this.applyLight();
    // vanishing point for the streaks: from the camera toward the road's far end
    this.sky.uniforms.fwd.value.set(-camPos.x * 0.5, 1.2 - camPos.y, -100 - camPos.z).normalize();
    this.sky.update(dt, t);

    // ---- THE scroll: every surface pattern moves toward +z (toward the rider) as dist grows.
    // planes rotated -π/2 about X have v increasing toward -z, so a pattern moves toward +z when its
    // texture offset *increases*:  v = (T − offset)/repeat. The macro layer scales both, so it scrolls in step.
    this.trackMat.map.offset.y = (dist / TRACK_TILE) % 1; this.trackMat.normalMap.offset.y = (dist / 1.6) % 1;
    this.borderMat.map.offset.y = (dist / BORDER_TILE) % 1;
    const offGround = (dist / GROUND_TILE) % 1, offGroundN = (dist / 5) % 1;
    for (const g of [this.groundA, this.groundB]) { g.material.map.offset.y = offGround; g.material.normalMap.offset.y = offGroundN; }

    // curbs
    let n = 0;
    const wrap = this.curbSide * 1.9;
    for (const k of this.curbZ) {
      k.z += speed * dt; if (k.z > 20.95) k.z -= wrap;
      _e.set(0, k.yaw, 0); _q.setFromEuler(_e); _v.set(k.x, 0, k.z);
      _m4.compose(_v, _q, _s.set(1, 1, 1)); this.curb.setMatrixAt(n++, _m4);
    }
    this.curb.instanceMatrix.needsUpdate = true;

    // near props (fringe): the first 150 ride propMesh, the rest propMesh2
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      p.z += speed * dt; if (p.z > 22) { p.z -= VIEW_LEN + 4; p.x = (Math.random() < 0.5 ? -1 : 1) * (4.7 + Math.random() * 6.5); p.s = 0.75 + Math.random() * 0.9; p.r = Math.random() * 6.28; }
      _e.set(0, p.r, 0); _q.setFromEuler(_e); _s.setScalar(p.s); _v.set(p.x, 0, p.z);
      _m4.compose(_v, _q, _s);
      if (i < 150) this.propMesh.setMatrixAt(i, _m4); else this.propMesh2.setMatrixAt(i - 150, _m4);
    }
    this.propMesh.instanceMatrix.needsUpdate = true; this.propMesh2.instanceMatrix.needsUpdate = true;

    // set dressing
    for (const p of this.pools) p.update(dt, speed, VIEW_LEN);
    for (let i = this.oldPools.length - 1; i >= 0; i--) { const p = this.oldPools[i]; if (!p.update(dt, speed, VIEW_LEN)) { p.dispose(); this.oldPools.splice(i, 1); } }

    // gates (pass under one every GATE_PERIOD m)
    for (let i = 0; i < 3; i++) {
      this.gateZ[i] += speed * dt; if (this.gateZ[i] > 40) this.gateZ[i] -= 3 * GATE_PERIOD;
      _m4.compose(_v.set(0, 0, this.gateZ[i]), _q.identity(), _s.set(1, 1, 1)); this.gate.setMatrixAt(i, _m4);
    }
    this.gate.instanceMatrix.needsUpdate = true;

    // mountains: far layers turn about the camera at (speed / radius) — the same forward motion seen far away
    this.mtnFar.rotation.y = -dist / 560; this.mtnNear.rotation.y = -dist / 215; this.hills.rotation.y = -dist / 300;

    // particles
    const p = this.pPos, v = this.pVel, P = PARTICLES[this.pMode] || PARTICLES.leaves;
    for (let i = 0; i < this.pN; i++) {
      const s = this.pSeed[i];
      p[i * 3] += (v[i * 3] + Math.cos(t * 1.3 + s) * P.swirl) * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += (v[i * 3 + 2] + speed * P.vz) * dt;
      if (p[i * 3 + 2] > 12 || p[i * 3 + 1] < -0.5 || p[i * 3 + 1] > 22) this.resetParticle(i, false);
    }
    this.points.geometry.attributes.position.needsUpdate = true;

    // birds: glide forward slower than the rider, wrap far ahead
    for (let i = 0; i < this.birdData.length; i++) {
      const b = this.birdData[i];
      b.z += (speed * 0.6 - 7) * dt; b.y += Math.sin(t * 0.5 + b.ph) * 0.35 * dt; b.x += Math.sin(t * 0.23 + b.ph) * 0.8 * dt;
      if (b.z > -8) { b.z = -150 - Math.random() * 60; b.x = (Math.random() - 0.5) * 50; b.y = 14 + Math.random() * 12; }
      _e.set(0, 0.25 + Math.sin(t * 0.2 + b.ph) * 0.2, 0); _q.setFromEuler(_e); _s.setScalar(b.s); _v.set(b.x, b.y, b.z);
      _m4.compose(_v, _q, _s); this.birds.setMatrixAt(i, _m4);
    }
    this.birds.instanceMatrix.needsUpdate = true;

    // debris + dust
    let any = false;
    for (let i = 0; i < this.dN; i++) {
      const d = this.dData[i];
      if (d.life <= 0) continue;
      any = true;
      d.life -= dt; d.v.y -= 22 * dt; d.p.addScaledVector(d.v, dt); d.p.z += speed * dt; d.r.x += 7 * dt; d.r.y += 5 * dt;
      if (d.p.y < 0.08 && d.v.y < 0) { d.p.y = 0.08; d.v.y *= -0.35; d.v.x *= 0.6; d.v.z *= 0.6; }
      _e.set(d.r.x, d.r.y, 0); _q.setFromEuler(_e);
      _s.setScalar(d.s * clamp(d.life * 2.2, 0, 1));
      _m4.compose(d.p, _q, _s);
      this.debris.setMatrixAt(i, _m4);
      if (d.life <= 0) { _s.set(0, 0, 0); _m4.compose(d.p, _q, _s); this.debris.setMatrixAt(i, _m4); }
    }
    if (any) this.debris.instanceMatrix.needsUpdate = true;
    this.debris.visible = this.dData.some((d) => d.life > 0);
    for (const q of this.puffs) {
      if (q.life <= 0) continue;
      q.life -= dt; q.p.addScaledVector(q.v, dt); q.p.z += speed * dt; q.v.multiplyScalar(1 - dt * 2.5); q.size += dt * 1.8;
      const k = clamp(q.life / 0.6, 0, 1), sp = q.s;
      if (q.life <= 0) { sp.visible = false; continue; }
      sp.position.copy(q.p); sp.scale.set(q.size * (0.6 + 0.4 * (1 - k)), q.size * (0.6 + 0.4 * (1 - k)), 1); sp.material.opacity = 0.5 * k;
    }
  }

  /** debris burst: coloured shards fly out and bounce, plus soft dust puffs. `pos` = Vector3-like {x,y,z}. */
  burst(pos, n, color) {
    if (color) this._burstCol.set(color);
    const base = this._burstCol;
    let k = 0;
    for (let i = 0; i < this.dN && k < Math.min(n * 2, this.dN); i++) {
      const d = this.dData[i];
      if (d.life > 0) continue;
      k++;
      d.life = 0.7 + Math.random() * 0.6; d.s = 0.8 + Math.random() * 0.9;
      d.p.set(pos.x + (Math.random() - 0.5) * 1.1, Math.max(0.1, pos.y + (Math.random() - 0.4) * 1.0), pos.z + (Math.random() - 0.5) * 1.1);
      d.v.set((Math.random() - 0.5) * 9, 4 + Math.random() * 7, (Math.random() - 0.5) * 6 - 2);
      d.r.set(Math.random() * 3, Math.random() * 3, 0);
      _m4.compose(d.p, _q.identity(), _s.setScalar(d.s)); this.debris.setMatrixAt(i, _m4);
      this.debris.setColorAt(i, _c.copy(base).multiplyScalar(0.75 + Math.random() * 0.5).offsetHSL((Math.random() - 0.5) * 0.04, 0, 0));
    }
    this.debris.visible = true; this.debris.instanceMatrix.needsUpdate = true; if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;
    _c.set('#e8dcc4').lerp(base, 0.35);
    let pk = 0;
    for (const q of this.puffs) {
      if (q.life > 0) continue;
      if (pk++ >= 4) break;
      q.life = 0.45 + Math.random() * 0.3; q.size = 0.8 + Math.random() * 0.8;
      q.p.set(pos.x + (Math.random() - 0.5) * 0.8, Math.max(0.2, pos.y - 0.4 + Math.random() * 0.6), pos.z + (Math.random() - 0.5) * 0.8);
      q.v.set((Math.random() - 0.5) * 2.5, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 2.5);
      q.s.material.color.copy(_c); q.s.visible = true;
    }
  }

  /** QA helper: on → one of each deco type of the current zone lined up beside the road (z = −7 …); off → restore */
  showcase(on) {
    if (on) {
      this._saved = this.pools.map((p) => p.data.map((d) => ({ ...d })));
      this.pools.forEach((p, i) => {
        if (!this._saved[i].length) return;
        const d = { ...this._saved[i][0] };
        d.x = (i % 2 ? 1 : -1) * 6.8; d.z = -7 - i * 5.5; d.s = Math.min(d.s, 1.0);
        if (p.spec.face) d.ry = d.x > 0 ? -Math.PI / 2 : Math.PI / 2;
        p.data = [d]; p.live = 1; p.mesh.count = 1; p.mesh.visible = true; p.write();
      });
    } else {
      this.pools.forEach((p, i) => { const s = this._saved?.[i]; if (s) { p.data = s.map((d) => ({ ...d })); p.live = p.data.length; p.mesh.count = p.live; p.mesh.visible = p.live > 0; p.write(); } });
    }
  }
}
