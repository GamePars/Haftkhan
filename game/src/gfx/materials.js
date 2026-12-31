// Material factory: toon-shaded materials with caching, cheap inverted-hull outlines (2.1 helpers kept) and the
// 2.2 stylized additions: vertex-coloured Blender props with HDR-emissive decode, wind sway, macro-variation
// ground/road materials and the shimmering coin.
import * as THREE from 'three';
import Tex from './textures.js';
import { stylized } from './stylize.js';

const cache = new Map();
export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x2a1512, side: THREE.BackSide });
export const OUTLINE_SOFT = new THREE.MeshBasicMaterial({ color: 0x3a2420, side: THREE.BackSide });

/** toon material. o: { map, hard, flat, em, ei, trans, op, side, depthWrite, normalMap } */
export function toon(color, o = {}) {
  const k = color + '|' + [o.map ? o.map.uuid : '', o.hard ? 1 : 0, o.flat ? 1 : 0, o.em || '', o.ei ?? '', o.trans ? 1 : 0, o.op ?? '', o.side || '', o.depthWrite === false ? 0 : 1, o.normalMap ? o.normalMap.uuid : '', o.repeat ? o.repeat.join('x') : '', o.rough ?? ''].join('|');
  let m = cache.get(k);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color, map: o.map || null, gradientMap: Tex.gradient(o.hard ? 'hard' : 'soft'),
      emissive: o.em || 0x000000, emissiveIntensity: o.ei ?? 1,
      transparent: !!o.trans, opacity: o.op ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true,
      normalMap: o.normalMap || null,
    });
    if (o.repeat && o.map) { m.map = o.map.clone(); m.map.repeat.set(o.repeat[0], o.repeat[1]); m.map.needsUpdate = true; }
    cache.set(k, m);
    if (o.map === Tex.coin()) PULSE.push({ m, base: o.ei ?? 0.35, amp: 0.45, speed: 2.2, phase: 0 });
  }
  return m;
}
export function basic(color, o = {}) {
  const k = 'b|' + color + '|' + JSON.stringify(o);
  let m = cache.get(k);
  if (!m) { m = new THREE.MeshBasicMaterial({ color, transparent: !!o.trans, opacity: o.op ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true, map: o.map || null, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: o.fog ?? true }); cache.set(k, m); }
  return m;
}
/** inverted-hull outline as a child of the mesh (inherits its transform) */
export function outline(mesh, scale = 1.06, mat = OUTLINE) {
  const o = new THREE.Mesh(mesh.geometry, mat);
  o.scale.setScalar(scale);
  o.castShadow = false; o.receiveShadow = false; o.userData.noOutline = true;
  mesh.add(o);
  return o;
}

// shared geometry cache
const Geo = new Map();
export function geo(type, ...a) {
  const k = type + ':' + a.map((v) => (typeof v === 'number' ? +v.toFixed(3) : v)).join(',');
  let g = Geo.get(k);
  if (!g) {
    switch (type) {
      case 'box': g = new THREE.BoxGeometry(...a); break;
      case 'cyl': g = new THREE.CylinderGeometry(...a); break;
      case 'sph': g = new THREE.SphereGeometry(...a); break;
      case 'cone': g = new THREE.ConeGeometry(...a); break;
      case 'tor': g = new THREE.TorusGeometry(...a); break;
      case 'cap': g = new THREE.CapsuleGeometry(...a); break;
      case 'oct': g = new THREE.OctahedronGeometry(...a); break;
      case 'pla': g = new THREE.PlaneGeometry(...a); break;
      case 'ico': g = new THREE.IcosahedronGeometry(...a); break;
      case 'dode': g = new THREE.DodecahedronGeometry(...a); break;
      case 'lat': g = new THREE.LatheGeometry(...a); break;
      case 'tet': g = new THREE.TetrahedronGeometry(...a); break;
      default: throw new Error('geo ' + type);
    }
    Geo.set(k, g);
  }
  return g;
}
/** mesh helper: mesh(geometry, material, x,y,z, rx,ry,rz, shadows) */
export function mesh(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = shadow; o.receiveShadow = false;
  return o;
}
/** ellipsoid: sphere scaled */
export function ell(rx, ry, rz, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = mesh(geo('sph', 1, 18, 14), m, x, y, z, 0, 0, 0, shadow);
  o.scale.set(rx, ry, rz);
  return o;
}
export const B = (w, h, d, m, x, y, z, rx, ry, rz, sh) => mesh(geo('box', w, h, d), m, x, y, z, rx, ry, rz, sh);
export const C = (rt, rb, h, m, x, y, z, rx, ry, rz, seg = 10, sh) => mesh(geo('cyl', rt, rb, h, seg), m, x, y, z, rx, ry, rz, sh);
export const K = (r, h, m, x, y, z, rx, ry, rz, seg = 8, sh) => mesh(geo('cone', r, h, seg), m, x, y, z, rx, ry, rz, sh);
export const T = (r, t, m, x, y, z, rx, ry, rz, sh) => mesh(geo('tor', r, t, 8, 20), m, x, y, z, rx, ry, rz, sh);
export const S = (r, m, x, y, z, sh = true) => ell(r, r, r, m, x, y, z, sh);
export const GLOW_EYE = () => toon('#ffd34d', { em: '#ffb300', ei: 1.6, hard: true });
export const WHITE = () => toon('#f3ebdc');
export const STEEL = () => toon('#c9ced6', { hard: true });
export const GOLD = () => toon('#e8b84a', { hard: true, em: '#5a3a08', ei: 0.35 });
export function sprite(color, size = 2, op = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op }));
  s.scale.set(size, size, 1);
  return s;
}
export function clearGroup(g) { while (g.children.length) { const c = g.children[0]; g.remove(c); } }

// ---------------------------------------------------------------- 2.2 stylized materials
/** one clock uniform shared by every animated prop material (set once per frame from world.update) */
export const SHARED_TIME = { value: 0 };
const PULSE = [];
/** advance animated materials (coin glint, wind clock). Call once per frame with the game time. */
export function tickMaterials(t, dt) {
  SHARED_TIME.value = t;
  for (const p of PULSE) p.m.emissiveIntensity = p.base + p.amp * 0.5 * (1 + Math.sin(t * p.speed + p.phase));
}

/**
 * Vertex-coloured Blender prop material (see blender/world/lib.py): colours are linear vertex colours; parts whose
 * colour channels exceed 3.0 are emissive (the game decodes them as albedo + emissive). Built on stylize.js' toon
 * shader (rim + sun specular, one program for all props).
 * o: { rim, rimColor, spec, emissive, aerial }  — aerial: strength of a distance rim (0..1): beyond ~25 m the
 * silhouette edges gain a light edge that fog does not erase, so obstacles stay readable at 60 m.
 */
export function vcMaterial(o = {}) {
  const base = stylized('#ffffff', { vertexColors: true, rim: o.rim ?? 0.3, rimColor: o.rimColor, spec: o.spec ?? 0.12, gradient: o.gradient || 'smooth' });
  const m = base.clone();
  m.name = 'hkvc';
  const u = { uEmis: { value: o.emissive ?? 1.0 }, uTime: SHARED_TIME, uWind: { value: 0 }, uH: { value: 1 }, uAerial: { value: o.aerial ?? 0 } };
  m.onBeforeCompile = (shader) => {
    base.onBeforeCompile(shader);
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uEmis; uniform float uWind; uniform float uH; uniform float uTime; uniform float uAerial;
        #ifdef USE_FOG
          #define hkDepth(d) (d)
        #else
          #define hkDepth(d) 0.0
        #endif`)
      .replace('#include <color_fragment>', `
        vec3 hkVc = vColor; float hkF = step(1.5, max(hkVc.r, max(hkVc.g, hkVc.b)));
        vec3 hkAlbedo = hkVc - hkF * 3.0;
        diffuseColor.rgb *= hkAlbedo;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += hkAlbedo * hkF * uEmis;`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        // emissive parts stay readable through the haze: add a faint glow that fog cannot fully erase
        #ifdef USE_FOG
          gl_FragColor.rgb += hkAlbedo * hkF * uEmis * 0.12 * (1.0 - fogFactor) * smoothstep(0.35, 0.9, fogFactor);
        #endif
        // aerial rim (applied after the fog): distant silhouettes keep a light edge
        {
          vec3 hkAn = normalize( normal ); vec3 hkAv = normalize( vViewPosition );
          float hkAr = pow( 1.0 - clamp( dot( hkAn, hkAv ), 0.0, 1.0 ), 2.2 );
          float hkAd = smoothstep( 22.0, 70.0, hkDepth( vFogDepth ) );
          gl_FragColor.rgb += uRimColor * hkAr * hkAd * uAerial;
        }`);
    m.userData.style = base.userData.style;
  };
  m.customProgramCacheKey = () => 'hkvc';
  return m;
}

/** Instanced-foliage variant of vcMaterial: sways the top of the model (height-weighted) with the shared clock.
 * `height` = model height in metres, `amp` = sway amplitude in metres. */
export function vcWindMaterial(height, amp, o = {}) {
  const m = vcMaterial(o);
  const base = stylized('#ffffff', { vertexColors: true, rim: o.rim ?? 0.3, rimColor: o.rimColor, spec: o.spec ?? 0.12 });
  const u = { uEmis: { value: o.emissive ?? 1.0 }, uTime: SHARED_TIME, uWind: { value: amp }, uH: { value: Math.max(0.1, height) } };
  m.onBeforeCompile = (shader) => {
    base.onBeforeCompile(shader);
    Object.assign(shader.uniforms, u);
    shader.uniforms.uTime = SHARED_TIME;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform float uH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float hkH = clamp(position.y / uH, 0.0, 1.0); hkH *= hkH;
          float hkPh = uTime * 1.25 + instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.23;
          transformed.x += (sin(hkPh) * 0.6 + sin(hkPh * 2.3 + 1.7) * 0.25) * uWind * hkH;
          transformed.z += cos(hkPh * 0.8) * uWind * 0.45 * hkH;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uEmis;')
      .replace('#include <color_fragment>', `
        vec3 hkVc = vColor; float hkF = step(1.5, max(hkVc.r, max(hkVc.g, hkVc.b)));
        vec3 hkAlbedo = hkVc - hkF * 3.0;
        diffuseColor.rgb *= hkAlbedo;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += hkAlbedo * hkF * uEmis;`);
    m.userData.style = base.userData.style;
  };
  m.customProgramCacheKey = () => 'hkvcw';
  return m;
}

/**
 * Ground / road material: toon + albedo + normal map + a second, large-scale "macro variation" texture sampled at
 * 1/4 of the map's repeat/offset (macroUv = vMapUv * 0.25) so the terrain gets large soft blotches and the road gets
 * wear without an extra draw call. Because the offset is scaled with the same factor as the repeat, the macro layer
 * scrolls at exactly the same world speed as the albedo — one consistent motion model.
 * o: { map, normalMap, macroAmount, tint, unique }  — unique: a fresh (uncached) material, e.g. when its map/opacity are mutated
 */
export function macroMaterial(o) {
  const key = 'macro|' + o.map.uuid + '|' + (o.normalMap ? o.normalMap.uuid : '') + '|' + o.macroAmount + '|' + (o.tint || '');
  let m = o.unique ? null : cache.get(key);
  if (m) return m;
  m = new THREE.MeshToonMaterial({ color: o.tint || '#ffffff', map: o.map, normalMap: o.normalMap || null, gradientMap: Tex.gradient('soft') });
  const u = { uMacro: { value: Tex.macro() }, uMacroAmt: { value: o.macroAmount } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMacro; uniform float uMacroAmt;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 hkM = texture2D(uMacro, vMapUv * 0.25).rgb;
          diffuseColor.rgb *= mix(vec3(1.0), hkM * 2.0, uMacroAmt);
        }`);
    m.userData.macro = u;
  };
  m.customProgramCacheKey = () => 'hkmacro';
  if (!o.unique) cache.set(key, m);
  return m;
}

/** coin: gold sun-lion disc with a glint pulse */
export function coinMaterial() {
  return toon('#ffffff', { map: Tex.coin(), em: '#8a6a10', ei: 0.35 });
}
