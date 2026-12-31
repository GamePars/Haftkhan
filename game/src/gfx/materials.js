// Material factory: toon-shaded (5-band ramp) materials with caching + cheap inverted-hull outlines.
import * as THREE from 'three';
import Tex from './textures.js';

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
export const GOLD = () => toon('#e2b04a', { hard: true, em: '#5a3a08', ei: 0.35 });
export function sprite(color, size = 2, op = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.glow(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op }));
  s.scale.set(size, size, 1);
  return s;
}
export function clearGroup(g) { while (g.children.length) { const c = g.children[0]; g.remove(c); } }
