// Stylized "Persian Epic" look: toon material with soft bands, rim light and a sun specular, plus
// inverted-hull outlines that follow skinning. All stylized materials share one shader program.
import * as THREE from 'three';

const ramps = new Map();
/** Lighting ramps. 'smooth' = soft two-tone terminator (default), 'cel' = 3 crisp bands, 'soft'/'hard' = legacy 5-band. */
export function ramp(name = 'smooth') {
  if (ramps.has(name)) return ramps.get(name);
  let t;
  if (name === 'smooth' || name === 'cel') {
    const n = 64, data = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      let v;
      if (name === 'smooth') v = 0.42 + 0.58 * smooth(0.44, 0.66, i / (n - 1));
      else { const x = i / (n - 1); v = x < 0.38 ? 0.36 : x < 0.62 ? 0.66 : x < 0.86 ? 0.88 : 1; }
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = Math.round(v * 255); data[i * 4 + 3] = 255;
    }
    t = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
  } else {
    const bands = name === 'hard' ? [0.25, 0.5, 0.75, 1, 1] : [0.42, 0.62, 0.82, 0.95, 1];
    const data = new Uint8Array(bands.length * 4);
    bands.forEach((b, i) => { const v = b * 255; data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; });
    t = new THREE.DataTexture(data, bands.length, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
  }
  t.generateMipmaps = false; t.needsUpdate = true;
  ramps.set(name, t);
  return t;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const cache = new Map();
/**
 * Stylized toon material.
 * o: { map, vertexColors, gradient, em, ei, trans, op, side, depthWrite, flat, rim (0..1), rimPower, rimColor, spec (0..1), specPower, specColor, fog }
 */
export function stylized(color, o = {}) {
  const key = [color instanceof THREE.Color ? color.getHexString() : color, o.map ? o.map.uuid : '', o.vertexColors ? 1 : 0, o.gradient || 'smooth', o.em || '', o.ei ?? 1, o.trans ? 1 : 0, o.op ?? 1, o.side || '', o.depthWrite === false ? 0 : 1, o.flat ? 1 : 0,
    o.rim ?? 0.3, o.rimPower ?? 2.6, o.rimColor || '#ffe9c8', o.spec ?? 0.2, o.specPower ?? 48, o.specColor || '#ffffff', o.alphaTest ?? 0].join('|');
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color, map: o.map || null, gradientMap: ramp(o.gradient || 'smooth'), vertexColors: !!o.vertexColors,
      emissive: o.em || 0x000000, emissiveIntensity: o.ei ?? 1,
      transparent: !!o.trans, opacity: o.op ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true,
      alphaTest: o.alphaTest ?? 0,
    });
    const u = {
      uRim: { value: o.rim ?? 0.3 }, uRimPower: { value: o.rimPower ?? 2.6 }, uRimColor: { value: new THREE.Color(o.rimColor || '#ffe9c8') },
      uSpec: { value: o.spec ?? 0.2 }, uSpecPower: { value: o.specPower ?? 48 }, uSpecColor: { value: new THREE.Color(o.specColor || '#ffffff') },
    };
    m.userData.style = u;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uRim; uniform float uRimPower; uniform float uSpec; uniform float uSpecPower; uniform vec3 uRimColor; uniform vec3 uSpecColor;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec3 sN = normalize( geometryNormal );
          vec3 sV = normalize( geometryViewDir );
          float sRim = pow( 1.0 - clamp( dot( sN, sV ), 0.0, 1.0 ), uRimPower ) * uRim;
          reflectedLight.directDiffuse += uRimColor * sRim;
          #if NUM_DIR_LIGHTS > 0
            vec3 sL = directionalLights[ 0 ].direction;
            vec3 sH = normalize( sL + sV );
            float sSp = pow( max( dot( sN, sH ), 0.0 ), uSpecPower ) * uSpec * smoothstep( 0.0, 0.3, dot( sN, sL ) );
            reflectedLight.directSpecular += directionalLights[ 0 ].color * uSpecColor * sSp;
          #endif
        }`);
    };
    m.customProgramCacheKey = () => 'stylized';
    cache.set(key, m);
  }
  return m;
}

const outlineCache = new Map();
/** Inverted-hull outline material; inflates along the normal before skinning so it follows deformation. */
export function outlineMaterial(color = '#1b120f', thickness = 0.025) {
  const key = color + '|' + thickness;
  let m = outlineCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    const u = { value: thickness };
    m.userData.thickness = u;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uOutline = u;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uOutline;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * uOutline;');
    };
    m.customProgramCacheKey = () => 'hk-outline';
    outlineCache.set(key, m);
  }
  return m;
}

/** Add an outline clone to a mesh (skinned or static). */
export function addOutline(m, color, thickness) {
  const mat = outlineMaterial(color, thickness);
  let ol;
  if (m.isSkinnedMesh) { ol = new THREE.SkinnedMesh(m.geometry, mat); ol.bind(m.skeleton, m.bindMatrix); ol.bindMode = m.bindMode; ol.frustumCulled = false; }
  else ol = new THREE.Mesh(m.geometry, mat);
  ol.castShadow = false; ol.receiveShadow = false; ol.userData.noOutline = true; ol.userData.isOutline = true;
  ol.renderOrder = m.renderOrder - 1;
  m.add(ol);
  return ol;
}

const isEmissive = (c) => c.r > 0.01 || c.g > 0.01 || c.b > 0.01;

/**
 * Convert a freshly built glb model (see glb.js) to the stylized look.
 * o: { outline: { color, thickness, filter(mesh) } | false, rim, rimColor, spec, gradient, flat, unique, hook(info, mesh) → overrides | Material, castShadow, receiveShadow }
 * Material-name hints from Blender: "metal" → strong specular, "emit" → boosted emissive, "glass" → transparent,
 * "flat" → faceted shading, "norim" → no rim.
 * Returns the list of materials created.
 */
export function stylize(root, o = {}) {
  const made = new Map(), out = [];
  const hasColor = (m) => !!m.geometry.getAttribute('color');
  root.traverse((m) => {
    if (m.userData.isOutline) return;
    if (!m.isMesh || m.userData.stylized) return;
    m.userData.stylized = true;
    const info = m.userData.mat || {};
    const name = (info.name || '').toLowerCase();
    const hook = o.hook ? o.hook(info, m) : null;
    let mat;
    if (hook && hook.isMaterial) mat = hook;
    else {
      const opts = {
        vertexColors: hasColor(m), gradient: o.gradient || 'smooth', flat: o.flat || name.includes('flat'),
        rim: o.rim ?? (name.includes('norim') ? 0 : 0.3), rimColor: o.rimColor, spec: o.spec ?? (name.includes('metal') ? 0.9 : 0.18), specPower: name.includes('metal') ? 90 : 40,
        em: info.emissive, ei: name.includes('emit') ? 1.8 : 1, side: info.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        ...(hook || {}),
      };
      if (info.alpha < 0.999 || name.includes('glass')) { opts.trans = true; opts.op = name.includes('glass') ? 0.55 : info.alpha; opts.depthWrite = false; }
      if (!isEmissive(info.emissive || new THREE.Color(0, 0, 0))) { opts.em = 0x000000; }
      const base = stylized(info.color || '#ffffff', opts);
      mat = o.unique ? base.clone() : base;
      if (o.unique && base.onBeforeCompile) { mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey; mat.userData.style = base.userData.style; }
    }
    m.material = mat;
    if (!made.has(mat)) { made.set(mat, true); out.push(mat); }
    m.castShadow = o.castShadow ?? true; m.receiveShadow = o.receiveShadow ?? false;
    if (o.outline !== false && (!o.outline || !o.outline.filter || o.outline.filter(m))) {
      addOutline(m, (o.outline && o.outline.color) || '#1b120f', (o.outline && o.outline.thickness) || 0.025);
    }
  });
  return out;
}

/** Keep outlines facing away in fog / far distance: fade them by scaling thickness. */
export function setOutlineThickness(mat, t) { if (mat.userData.thickness) mat.userData.thickness.value = t; }
