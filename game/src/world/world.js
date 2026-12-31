// Environment: sky, terrain, road, borders, curbs, props, gates, mountains, ambient particles,
// zone colour blending, and — crucially — ONE consistent scroll model for every surface.
import * as THREE from 'three';
import Tex from '../gfx/textures.js';
import { toon, basic, geo, ell, mesh, B, sprite } from '../gfx/materials.js';
import { Sky } from '../gfx/sky.js';
import { buildDeco, buildGate, buildPropGeometry, PROP_COLORS } from './deco.js';
import { ZONES } from './zones.js';
import { rng, damp, clamp } from '../core/util.js';

export const ROAD_W = 7.2;           // road width (x ∈ [-3.6, 3.6])
export const VIEW_LEN = 260;         // world length that scrolls (z ∈ [-240, 20])
const TRACK_TILE = 8;                // world units per track texture repeat
const BORDER_TILE = 2;
const GROUND_TILE = 20;              // world units per ground texture repeat

export class World {
  constructor(scene, quality) {
    this.scene = scene;
    this.quality = quality; // 'low' | 'medium' | 'high'
    this.zone = 0;
    this.t = 0;
    this.cur = {}; this.prev = {}; this.target = {};
    this.blend = 1;

    this.sky = new Sky(scene);
    scene.fog = new THREE.Fog('#ead9b8', 70, 340);

    // lights
    this.hemi = new THREE.HemisphereLight('#b7d4ff', '#6f8f4a', 1.05);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffe6bd', 2.3);
    this.sun.castShadow = quality !== 'low';
    const sz = quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(sz, sz);
    const sc = this.sun.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 14; sc.bottom = -30; sc.near = 1; sc.far = 140;
    this.sun.shadow.bias = -0.0015; this.sun.shadow.normalBias = 0.03;
    this.sun.position.set(-14, 30, -20); this.sun.target.position.set(0, 0, -6);
    scene.add(this.sun); scene.add(this.sun.target);
    this.sunSprite = sprite('#fff0c8', 150, 0.55);
    scene.add(this.sunSprite);

    // ---- terrain (two layers for crossfade between zones)
    const mkGround = (z) => {
      const t = Tex.ground(z);
      const m = new THREE.MeshToonMaterial({ color: '#ffffff', map: t.map, normalMap: t.normalMap, gradientMap: Tex.gradient('soft') });
      const p = new THREE.Mesh(geo('pla', 1200, 1200), m);
      p.rotation.x = -Math.PI / 2; p.position.set(0, -0.02, -300); p.receiveShadow = true;
      scene.add(p);
      return p;
    };
    this.groundA = mkGround(0);
    this.groundB = mkGround(0); this.groundB.material.transparent = true; this.groundB.material.opacity = 0; this.groundB.visible = false;
    this.groundFlip = false; this.fade = 1;

    // ---- road
    const tr = Tex.track();
    this.trackMat = new THREE.MeshToonMaterial({ color: ZONES[0].track, map: tr.map, normalMap: tr.normalMap, gradientMap: Tex.gradient('soft') });
    this.trackMat.map = tr.map.clone(); this.trackMat.map.repeat.set(1, VIEW_LEN / TRACK_TILE); this.trackMat.map.needsUpdate = true;
    this.trackMat.normalMap = tr.normalMap.clone(); this.trackMat.normalMap.repeat.set(1, VIEW_LEN / TRACK_TILE); this.trackMat.normalMap.needsUpdate = true;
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

    // ---- curbs (3D stones — strong, unambiguous parallax cue)
    this.curbMat = toon('#d9c7a2');
    const nCurb = Math.floor(VIEW_LEN / 2) * 2;
    this.curb = new THREE.InstancedMesh(geo('box', 0.42, 0.2, 1.86), this.curbMat, nCurb);
    this.curb.castShadow = quality !== 'low'; this.curb.receiveShadow = true; this.curb.frustumCulled = false;
    this.curbZ = [];
    let ci = 0;
    for (const sx of [-1, 1]) for (let i = 0; i < nCurb / 2; i++) { this.curbZ.push({ z: 20 - i * 2, x: sx * (ROAD_W / 2 + 0.75) }); ci++; }
    scene.add(this.curb);

    // ---- near props (instanced, zone-specific)
    this.propMat = toon('#4f9a3a');
    this.propMesh = new THREE.InstancedMesh(buildPropGeometry('grass'), this.propMat, 170);
    this.propMesh.castShadow = quality === 'high'; this.propMesh.frustumCulled = false;
    this.props = [];
    const pr = rng(2024);
    for (let i = 0; i < 170; i++) this.props.push({ x: (pr() < 0.5 ? -1 : 1) * (4.6 + pr() * 6), z: 20 - pr() * VIEW_LEN, s: 0.7 + pr() * 0.9, r: pr() * 6.28 });
    scene.add(this.propMesh);

    // ---- far decorations (pooled groups)
    this.decos = [];
    const dr = rng(77);
    for (let i = 0; i < (quality === 'low' ? 26 : 40); i++) {
      const g = new THREE.Group();
      const far = i % 3 === 0;
      g.position.set((i % 2 ? 1 : -1) * (far ? 24 + dr() * 18 : 9.5 + dr() * 12), 0, 20 - dr() * VIEW_LEN);
      scene.add(g);
      const d = { g, type: null, tick: null, far };
      this.rebuildDeco(d);
      this.decos.push(d);
    }

    // ---- gates
    this.gates = [];
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.z = -60 - i * 130; scene.add(g); this.buildGate(g); this.gates.push(g); }

    // ---- mountains: painterly silhouette rings + low-poly hills
    this.mtnFar = new THREE.Mesh(new THREE.CylinderGeometry(560, 560, 300, 48, 1, true), new THREE.MeshBasicMaterial({ map: Tex.mountains('far'), color: '#d8b4a6', transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.mtnFar.position.y = 145; this.mtnFar.renderOrder = -90; scene.add(this.mtnFar);
    this.mtnNear = new THREE.Mesh(new THREE.CylinderGeometry(430, 430, 260, 48, 1, true), new THREE.MeshBasicMaterial({ map: Tex.mountains('near'), color: '#a9b98a', transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.mtnNear.position.y = 125; this.mtnNear.renderOrder = -89; scene.add(this.mtnNear);
    this.hillMat = toon('#a9b98a', { hard: true });
    this.hills = new THREE.Group();
    const hr = rng(5);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + hr() * 0.2;
      const h = 14 + hr() * 26, w = 26 + hr() * 30;
      const m = ell(w, h, w * 0.8, this.hillMat, Math.cos(a) * 300, h * 0.3 - 4, Math.sin(a) * 300 - 60, false);
      m.rotation.y = hr() * 3; this.hills.add(m);
    }
    scene.add(this.hills);

    // ---- ambient particles
    const N = this.pN = quality === 'low' ? 120 : 240;
    this.pMode = ZONES[0].particles;
    this.pPos = new Float32Array(N * 3); this.pVel = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) this.resetParticle(i, true);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    this.pMat = new THREE.PointsMaterial({ size: 0.3, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, color: new THREE.Color(ZONES[0].pColor), map: Tex.glow() });
    this.points = new THREE.Points(pg, this.pMat); this.points.frustumCulled = false;
    scene.add(this.points);

    // ---- debris
    const DN = this.dN = 48;
    this.debris = new THREE.InstancedMesh(geo('box', 0.26, 0.26, 0.26), toon('#c8b090', { hard: true }), DN);
    this.debris.frustumCulled = false; this.debris.castShadow = false;
    this.dData = []; const m4 = new THREE.Matrix4(); m4.makeScale(0, 0, 0);
    for (let i = 0; i < DN; i++) { this.debris.setMatrixAt(i, m4); this.dData.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3() }); }
    scene.add(this.debris);
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3(); this._v = new THREE.Vector3();

    this.setZone(0, true);
  }

  buildGate(g) { g.clear(); g.add(buildGate(ZONES[this.zone], this.zone)); }

  rebuildDeco(d) {
    const list = ZONES[this.zone].deco;
    const type = list[Math.floor(Math.random() * list.length)];
    d.g.clear();
    const m = buildDeco(type);
    const sc = (d.far ? 1.0 : 0.75) + Math.random() * (d.far ? 0.8 : 0.5);
    m.scale.setScalar(sc); m.rotation.y = Math.random() * Math.PI * 2;
    d.g.add(m); d.type = type; d.tick = m.userData.tick || null;
    if (type === 'pool') { d.g.position.x = Math.sign(d.g.position.x) * (13 + Math.random() * 8); m.scale.setScalar(1.2); }
  }

  resetParticle(i, initial) {
    const p = this.pPos, v = this.pVel, m = this.pMode;
    p[i * 3] = (Math.random() - 0.5) * 50;
    p[i * 3 + 1] = initial ? Math.random() * 16 : (m === 'embers' ? Math.random() * 2 : 8 + Math.random() * 8);
    p[i * 3 + 2] = 10 - Math.random() * 70;
    v[i * 3] = (Math.random() - 0.5) * (m === 'sand' ? 6 : 1.2);
    v[i * 3 + 1] = m === 'snow' ? -1.2 - Math.random() : m === 'leaves' ? -0.8 - Math.random() * 0.6 : m === 'embers' ? 1.5 + Math.random() * 1.5 : m === 'sparkle' ? (Math.random() - 0.5) * 0.6 : (Math.random() - 0.5) * 0.4;
    v[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
  }

  setZone(i, immediate) {
    this.zone = i; const z = ZONES[i]; this.target = z;
    this.sky.apply(z, immediate);
    const keys = ['fog', 'light', 'hemiSky', 'hemiGround', 'track', 'curb', 'mtnFar', 'mtnNear', 'hill'];
    const col = { fog: z.fog, light: z.light, hemiSky: z.hemiSky, hemiGround: z.hemiGround, track: z.track, curb: z.curb, mtnFar: z.mtnFar, mtnNear: z.mtnNear, hill: z.mtnNear };
    for (const k of keys) {
      if (!this.cur[k]) this.cur[k] = new THREE.Color(col[k]);
      this.prev[k] = this.cur[k].clone();
      this.target[k + '_c'] = new THREE.Color(col[k]);
      if (immediate) this.cur[k].copy(this.target[k + '_c']);
    }
    this.prevFogNear = this.scene.fog.near; this.prevFogFar = this.scene.fog.far;
    this.prevLightI = this.sun.intensity; this.prevHemiI = this.hemi.intensity;
    this.blend = immediate ? 1 : 0;

    // ground texture crossfade
    if (immediate) {
      const t = Tex.ground(i);
      this.groundA.material.map = t.map; this.groundA.material.normalMap = t.normalMap; this.groundA.material.needsUpdate = true;
      this.groundB.visible = false; this.groundB.material.opacity = 0; this.fade = 1;
    } else {
      this.groundFlip = !this.groundFlip;
      const top = this.groundFlip ? this.groundB : this.groundA;   // top layer gets the new texture
      const t = Tex.ground(i);
      top.material.map = t.map; top.material.normalMap = t.normalMap; top.material.needsUpdate = true;
      top.visible = true; top.material.transparent = true; top.material.opacity = 0;
      (this.groundFlip ? this.groundA : this.groundB).material.transparent = false;
      this.fade = 0; this.fadeTarget = top;
    }

    // props (geometry per kind is cached — zone changes must not rebuild merged geometry every khan)
    const kind = z.prop;
    if (!World.propGeo) World.propGeo = {};
    if (!World.propGeo[kind]) World.propGeo[kind] = buildPropGeometry(kind);
    this.propMesh.geometry = World.propGeo[kind];
    this.propMat.color.set(PROP_COLORS[kind] || '#888');
    this.propMat.emissive.set(kind === 'ember' ? '#ff6a00' : '#000000'); this.propMat.emissiveIntensity = kind === 'ember' ? 0.8 : 0;

    if (immediate) { this.pMode = z.particles; this.applyParticleMode(); }
  }

  /** Encounter mood: 'dark' (dragon night / Div Sepid's cave) dims the lights and pulls the fog in; 'normal' restores. */
  setMood(kind, amount = 0.6) { this.moodTarget = kind === 'dark' ? clamp(amount, 0, 1) : 0; }

  applyParticleMode() {
    const add = this.pMode === 'embers' || this.pMode === 'sparkle';
    this.pMat.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; this.pMat.needsUpdate = true;
    this.pMat.size = this.pMode === 'snow' ? 0.28 : this.pMode === 'sand' ? 0.2 : this.pMode === 'sparkle' ? 0.22 : 0.3;
    this.pMat.opacity = this.pMode === 'mist' ? 0.35 : this.pMode === 'sand' ? 0.55 : 0.85;
  }

  /** Call every frame. `speed` in units/s, `dist` total distance. */
  update(dt, speed, dist, t, camPos) {
    this.t = t;
    // colour blend
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / 4);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      for (const key of ['fog', 'light', 'hemiSky', 'hemiGround', 'track', 'curb', 'mtnFar', 'mtnNear', 'hill']) this.cur[key].copy(this.prev[key]).lerp(this.target[key + '_c'], k);
      this.scene.fog.near = this.prevFogNear + (this.target.fogNear - this.prevFogNear) * k;
      this.scene.fog.far = this.prevFogFar + (this.target.fogFar - this.prevFogFar) * k;
      this.sun.intensity = this.prevLightI + (this.target.lightI - this.prevLightI) * k;
      this.hemi.intensity = this.prevHemiI + (this.target.hemiI - this.prevHemiI) * k;
      if (this.blend > 0.5 && this.pMode !== this.target.particles) { this.pMode = this.target.particles; this.applyParticleMode(); }
    }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / 3); this.fadeTarget.material.opacity = this.fade; }
    const c = this.cur, z = this.target;
    // mood (encounter darkness) — smoothed so a fight never flashes the screen
    this.mood = this.mood ?? 0; this.moodTarget = this.moodTarget ?? 0;
    this.mood += (this.moodTarget - this.mood) * Math.min(1, dt * 2.5);
    const dark = this.mood;
    this.scene.fog.color.copy(c.fog);
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiGround);
    this.sun.color.copy(c.light);
    this.sun.intensity *= (1 - 0.6 * dark); this.hemi.intensity *= (1 - 0.45 * dark);
    this.scene.fog.near = this.scene.fog.near + (16 - this.scene.fog.near) * dark;
    this.scene.fog.far = this.scene.fog.far + (110 - this.scene.fog.far) * dark;
    this.sky.uniforms.dark.value = dark;
    this.trackMat.color.copy(c.track); this.curbMat.color.copy(c.curb);
    this.mtnFar.material.color.copy(c.mtnFar); this.mtnNear.material.color.copy(c.mtnNear); this.hillMat.color.copy(c.hill);
    this.pMat.color.set(z.pColor);
    this.sky.update(dt, t);
    // sun sprite follows the sky's sun direction
    const sd = this.sky.uniforms.sunDir.value;
    this.sunSprite.position.copy(camPos).addScaledVector(sd, 520);
    this.sunSprite.material.color.copy(this.sky.uniforms.sunCol.value);
    this.sunSprite.material.opacity = (0.22 + 0.2 * (1 - this.sky.uniforms.stars.value)) * (1 - 0.7 * dark);
    // directional light direction matches the sun
    this.sun.position.copy(sd).multiplyScalar(60).add(this.sun.target.position);

    // ---- THE scroll: every surface pattern moves toward +z (toward the rider) as dist grows.
    // planes rotated -π/2 about X have v increasing toward -z, so a pattern moves toward +z when its
    // texture offset *increases*:  v = (T − offset)/repeat.
    const offTrack = (dist / TRACK_TILE) % 1;
    this.trackMat.map.offset.y = offTrack; this.trackMat.normalMap.offset.y = offTrack;
    this.borderMat.map.offset.y = (dist / BORDER_TILE) % 1;
    const offGround = (dist / GROUND_TILE) % 1;
    for (const g of [this.groundA, this.groundB]) { if (g.material.map) { g.material.map.offset.y = offGround; g.material.normalMap.offset.y = offGround; } }

    // curbs
    let n = 0;
    for (const k of this.curbZ) {
      k.z += speed * dt; if (k.z > 22) k.z -= VIEW_LEN + 2;
      this._e.set(0, 0, 0); this._q.setFromEuler(this._e); this._s.set(1, 1, 1); this._v.set(k.x, 0.1, k.z);
      this._m4.compose(this._v, this._q, this._s); this.curb.setMatrixAt(n++, this._m4);
    }
    this.curb.instanceMatrix.needsUpdate = true;

    // near props
    n = 0;
    for (const p of this.props) {
      p.z += speed * dt; if (p.z > 22) { p.z -= VIEW_LEN + 4; p.x = (Math.random() < 0.5 ? -1 : 1) * (4.6 + Math.random() * 6); p.s = 0.7 + Math.random() * 0.9; p.r = Math.random() * 6.28; }
      this._e.set(0, p.r, 0); this._q.setFromEuler(this._e); this._s.set(p.s, p.s, p.s); this._v.set(p.x, 0, p.z);
      this._m4.compose(this._v, this._q, this._s); this.propMesh.setMatrixAt(n++, this._m4);
    }
    this.propMesh.instanceMatrix.needsUpdate = true;

    // far decorations
    for (const d of this.decos) {
      d.g.position.z += speed * dt;
      if (d.tick) d.tick(t);
      if (d.g.position.z > 26) {
        d.g.position.z -= VIEW_LEN + Math.random() * 20;
        const far = d.far;
        d.g.position.x = (Math.random() < 0.5 ? -1 : 1) * (far ? 24 + Math.random() * 18 : 9.5 + Math.random() * 12);
        this.rebuildDeco(d);
      }
    }
    // gates
    for (const g of this.gates) { g.position.z += speed * dt; if (g.position.z > 30) { g.position.z -= 390; this.buildGate(g); } }

    // particles
    const p = this.pPos, v = this.pVel, m = this.pMode;
    for (let i = 0; i < this.pN; i++) {
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += (v[i * 3 + 2] + speed * (m === 'sand' ? 0.9 : 0.55)) * dt;
      if (p[i * 3 + 2] > 12 || p[i * 3 + 1] < -1 || p[i * 3 + 1] > 20) this.resetParticle(i, false);
    }
    this.points.geometry.attributes.position.needsUpdate = true;

    // debris
    let any = false;
    for (let i = 0; i < this.dN; i++) {
      const d = this.dData[i];
      if (d.life <= 0) continue;
      any = true;
      d.life -= dt; d.v.y -= 22 * dt; d.p.addScaledVector(d.v, dt); d.p.z += speed * dt; d.r.x += 5 * dt; d.r.y += 4 * dt;
      this._e.set(d.r.x, d.r.y, 0); this._q.setFromEuler(this._e);
      this._s.setScalar(Math.max(0, Math.min(1, d.life * 1.4)));
      this._m4.compose(d.p, this._q, this._s);
      this.debris.setMatrixAt(i, this._m4);
      if (d.life <= 0) { this._s.set(0, 0, 0); this._m4.compose(d.p, this._q, this._s); this.debris.setMatrixAt(i, this._m4); }
    }
    if (any) this.debris.instanceMatrix.needsUpdate = true;
  }

  burst(pos, n, color) {
    if (color) this.debris.material.color.set(color);
    let k = 0;
    for (let i = 0; i < this.dN && k < n; i++) {
      const d = this.dData[i];
      if (d.life > 0) continue;
      k++;
      d.life = 0.8 + Math.random() * 0.5;
      d.p.set(pos.x + (Math.random() - 0.5) * 1.2, pos.y + Math.random() * 1.4, pos.z + (Math.random() - 0.5) * 1.2);
      d.v.set((Math.random() - 0.5) * 9, 5 + Math.random() * 7, (Math.random() - 0.5) * 6);
      d.r.set(Math.random() * 3, Math.random() * 3, 0);
    }
    this.debris.instanceMatrix.needsUpdate = true;
  }
}
