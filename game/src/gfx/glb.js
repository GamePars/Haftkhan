// Minimal synchronous glTF-binary reader for Blender-exported models (no textures, no animations).
// Blender models are bundled as data URLs by Vite (?url + assetsInlineLimit), decoded with atob and built
// synchronously so game code keeps its synchronous build*() API.
import * as THREE from 'three';

const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

/** data: URL (base64 or percent-encoded) → ArrayBuffer */
export function decodeDataUrl(url) {
  const comma = url.indexOf(',');
  const head = url.slice(0, comma), payload = url.slice(comma + 1);
  if (/;base64$/i.test(head)) {
    const bin = atob(payload); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  return new Uint8Array(decodeURIComponent(payload)).buffer;
}

/** Synchronous fetch of a same-origin URL (Vite dev server returns paths instead of data URLs). */
export function fetchSync(url) {
  const xhr = new XMLHttpRequest();
  xhr.open('GET', url, false);
  xhr.overrideMimeType('text/plain; charset=x-user-defined'); // binary-safe in sync mode
  xhr.send();
  if (xhr.status !== 200) throw new Error('glb: failed to load ' + url + ' (' + xhr.status + ')');
  const bin = xhr.responseText; const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
  return out.buffer;
}

export function loadBinary(url) {
  if (url.startsWith('data:')) return decodeDataUrl(url);
  return fetchSync(url);
}

/** Split a .glb into its JSON and BIN chunks. */
export function parseGLB(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('glb: bad magic');
  const length = dv.getUint32(8, true);
  let off = 12, json = null, bin = null;
  while (off + 8 <= length) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, off + 8, len)));
    else if (type === 0x004E4942) bin = new Uint8Array(buffer, off + 8, len);
    off += 8 + len;
  }
  if (!json) throw new Error('glb: no JSON chunk');
  const parsed = { json, bin, base: bin ? bin.byteOffset : 0, geo: new Map() };
  return parsed;
}

function readAccessor(g, index) {
  const a = g.json.accessors[index];
  const bv = a.bufferView !== undefined ? g.json.bufferViews[a.bufferView] : null;
  const [Type, size] = COMP[a.componentType];
  const n = NCOMP[a.type], length = a.count * n;
  if (!bv) { const zero = new Type(length); zero.fill(a.componentType === 5126 ? 0 : 0); return { data: zero, n, normalized: !!a.normalized, type: a.componentType }; }
  const stride = bv.byteStride || size * n, base = g.base + (bv.byteOffset || 0) + (a.byteOffset || 0);
  let data;
  if (stride === size * n && base % size === 0) {
    data = new Type(g.bin.buffer, base, length); // zero-copy view into the glb buffer (treated read-only)
  } else {
    data = new Type(length);
    const dv = new DataView(g.bin.buffer, base, (length - 1) * stride + size);
    const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let i = 0; i < length; i++) data[i] = dv[get](Math.floor(i / n) * stride + (i % n) * size, true);
  }
  return { data, n, normalized: !!a.normalized, type: a.componentType };
}

/** Normalize a typed accessor to Float32 (for weights / colors). */
function toFloat(acc) {
  const { data, n } = acc;
  if (data instanceof Float32Array) return data;
  const out = new Float32Array(data.length);
  const max = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[acc.type] || 1;
  if (acc.normalized) for (let i = 0; i < data.length; i++) out[i] = Math.max(0, data[i] / max);
  else for (let i = 0; i < data.length; i++) out[i] = data[i];
  return out;
}

function geometry(g, prim) {
  const geo = new THREE.BufferGeometry();
  const at = prim.attributes || {};
  const pos = readAccessor(g, at.POSITION);
  geo.setAttribute('position', new THREE.BufferAttribute(pos.data instanceof Float32Array ? pos.data : toFloat(pos), 3));
  if (at.NORMAL !== undefined) { const nrm = readAccessor(g, at.NORMAL); geo.setAttribute('normal', new THREE.BufferAttribute(nrm.data instanceof Float32Array ? nrm.data : toFloat(nrm), 3)); }
  if (at.COLOR_0 !== undefined) {
    const c = readAccessor(g, at.COLOR_0);
    geo.setAttribute('color', new THREE.BufferAttribute(c.data, c.n, c.normalized)); // three accepts Uint8/Uint16 normalized colors
  }
  if (at.TEXCOORD_0 !== undefined) { const u = readAccessor(g, at.TEXCOORD_0); geo.setAttribute('uv', new THREE.BufferAttribute(toFloat(u), 2)); }
  if (at.JOINTS_0 !== undefined) {
    const j = readAccessor(g, at.JOINTS_0);
    const idx = j.data instanceof Uint16Array ? j.data : Uint16Array.from(j.data);
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    const w = readAccessor(g, at.WEIGHTS_0);
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(toFloat(w), 4));
  }
  if (prim.indices !== undefined) { const i = readAccessor(g, prim.indices); geo.setIndex(new THREE.BufferAttribute(i.data, 1)); }
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function materialInfo(json, index) {
  const m = (json.materials && json.materials[index]) || {};
  const p = m.pbrMetallicRoughness || {};
  const bc = p.baseColorFactor || [1, 1, 1, 1], em = m.emissiveFactor || [0, 0, 0];
  const color = new THREE.Color().setRGB(bc[0], bc[1], bc[2], THREE.LinearSRGBColorSpace); // glTF factors are linear
  const emissive = new THREE.Color().setRGB(em[0], em[1], em[2], THREE.LinearSRGBColorSpace);
  return { name: m.name || '', color, emissive, alpha: bc[3], metallic: p.metallicFactor ?? 1, roughness: p.roughnessFactor ?? 1, doubleSided: !!m.doubleSided, alphaMode: m.alphaMode || 'OPAQUE' };
}

function setTransform(o, node) {
  if (node.matrix) { o.matrix.fromArray(node.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); }
  else {
    if (node.translation) o.position.fromArray(node.translation);
    if (node.rotation) o.quaternion.fromArray(node.rotation);
    if (node.scale) o.scale.fromArray(node.scale);
  }
}

/**
 * Build a fresh Object3D tree from a parsed glb.
 * opts: { material: (info, node, mesh) => THREE.Material, castShadow = true, receiveShadow = false, frustumCulled = true, outline }
 * Returns { root, nodes, meshes, skeletons }.
 */
export function buildModel(g, opts = {}) {
  const json = g.json, nodes = json.nodes || [];
  const jointSet = new Set();
  for (const s of json.skins || []) for (const j of s.joints) jointSet.add(j);
  const obj = new Array(nodes.length);
  nodes.forEach((node, i) => {
    const o = jointSet.has(i) ? new THREE.Bone() : new THREE.Group();
    o.name = node.name || ('node' + i);
    setTransform(o, node);
    obj[i] = o;
  });
  nodes.forEach((node, i) => { for (const c of node.children || []) obj[i].add(obj[c]); });
  const skeletons = [];
  for (const s of json.skins || []) {
    let inv = null;
    if (s.inverseBindMatrices !== undefined) {
      const a = readAccessor(g, s.inverseBindMatrices), f = a.data instanceof Float32Array ? a.data : toFloat(a), nb = s.joints.length;
      inv = []; for (let i = 0; i < nb; i++) inv.push(new THREE.Matrix4().fromArray(f, i * 16));
    }
    skeletons.push(new THREE.Skeleton(s.joints.map((j) => obj[j]), inv));
  }
  const meshes = [];
  const pending = [];
  nodes.forEach((node, i) => {
    if (node.mesh === undefined) return;
    const mesh = json.meshes[node.mesh];
    mesh.primitives.forEach((prim, pi) => {
      const key = node.mesh + ':' + pi;
      let geo = g.geo.get(key);
      if (!geo) { geo = geometry(g, prim); g.geo.set(key, geo); }
      const info = materialInfo(json, prim.material);
      const mat = opts.material ? opts.material(info, node, mesh) : new THREE.MeshToonMaterial({ color: info.color, vertexColors: !!geo.getAttribute('color'), side: info.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
      const m = node.skin !== undefined ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
      if (node.skin !== undefined) { m.bindMode = THREE.AttachedBindMode; pending.push({ m, skin: node.skin }); m.frustumCulled = false; }
      m.castShadow = opts.castShadow ?? true; m.receiveShadow = opts.receiveShadow ?? false;
      if (opts.frustumCulled === false || node.skin !== undefined) m.frustumCulled = false;
      m.name = (node.name || 'mesh') + (mesh.primitives.length > 1 ? '.' + (info.name || pi) : '');
      m.userData.mat = info;
      obj[i].add(m);
      meshes.push(m);
    });
  });
  for (const p of pending) p.m.bind(skeletons[p.skin], new THREE.Matrix4());
  const root = new THREE.Group();
  root.name = opts.name || '';
  const sceneNodes = (json.scenes && json.scenes[json.scene ?? 0].nodes) || nodes.map((_, i) => i);
  for (const i of sceneNodes) if (obj[i] && !obj[i].parent) root.add(obj[i]);
  root.updateMatrixWorld(true);
  return { root, nodes: obj, meshes, skeletons };
}
