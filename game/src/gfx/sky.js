// 2.2 sky dome: vertical gradient with a horizon haze band, sun or moon disc + halo, soft lit procedural clouds,
// twinkling stars, witch-zone aurora ribbons, encounter darkening and optional speed streaks around the road's
// vanishing point. Colours are blended from zone to zone (4 s) by the Sky itself.
import * as THREE from 'three';
import { geo } from './materials.js';

const VERT = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
varying vec3 vDir;
uniform vec3 top, hor, bot, sunDir, sunCol, cloudCol, moonCol, fwd;
uniform float clouds, stars, time, dark, moon, aurora, streak, haze;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 sd = normalize(sunDir);
  float sunDot = dot(d, sd);
  // ---- gradient (zenith → horizon) and the haze band hugging the horizon (same colour as the fog)
  vec3 col = h > 0.0 ? mix(hor, top, pow(h, 0.3)) : mix(hor, bot, pow(-h, 0.5));
  col = mix(col, hor, exp(-abs(h) * 7.0) * haze);
  col *= (1.0 - dark * 0.6); // encounter darkness (dragon night, Div Sepid's cave) — applied to the sky light only
  // ---- halo + disc (sun or moon)
  float ang = acos(clamp(sunDot, -1.0, 1.0));
  float glow = pow(max(sunDot, 0.0), 5.0) * 0.2 + pow(max(sunDot, 0.0), 24.0) * 0.32;
  col += sunCol * glow * (1.0 - moon * 0.55) * (1.0 - dark * 0.7);
  float discR = mix(0.0125, 0.021, moon);
  float disc = 1.0 - smoothstep(discR * 0.9, discR, ang);
  if (moon > 0.5) {
    vec3 mx = normalize(cross(sd, vec3(0.0, 1.0, 0.0))); vec3 my = cross(mx, sd);
    vec2 mc = vec2(dot(d, mx), dot(d, my)) / discR;
    float mar = fbm(mc * 2.1 + 3.1);
    vec3 face = mix(moonCol * 1.2, moonCol * 0.7, smoothstep(0.45, 0.72, mar) * 0.8);
    col = mix(col, face * (1.0 + 0.2 * glow / 0.3), disc * (1.0 - dark * 0.5));
  } else {
    col = mix(col, mix(sunCol * 1.6, vec3(1.0, 0.97, 0.85), 0.35), disc * (1.0 - dark * 0.75));
  }
  // ---- stars (only in night skies), grid on a virtual plane, twinkling
  if (stars > 0.001) {
    vec2 sp = d.xz / (h + 0.25) * 70.0;
    vec2 ip = floor(sp); float fp_ = 0.0; vec2 fp = fract(sp);
    float hs = hash(ip);
    if (hs > 0.955 && h > 0.0) {
      vec2 o = vec2(hash(ip + 7.3), hash(ip + 2.1));
      float dist = length(fp - o);
      float tw = 0.55 + 0.45 * sin(time * (1.5 + hs * 3.0) + hs * 40.0);
      col += vec3(1.0, 0.97, 0.9) * (1.0 - smoothstep(0.0, 0.08, dist)) * tw * stars * smoothstep(0.02, 0.3, h) * (1.0 - dark * 0.3) * 1.3;
    }
  }
  // ---- aurora ribbons (witch spring)
  if (aurora > 0.001) {
    float an = atan(d.x, -d.z);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float y0 = 0.22 + 0.13 * fi + 0.06 * sin(an * (2.0 + fi) + time * 0.13 + fi * 2.0) + 0.03 * sin(an * 7.0 - time * 0.2);
      float band = exp(-pow((h - y0) * (9.0 - fi * 1.5), 2.0));
      float n = fbm(vec2(an * 3.0 + time * 0.05 * (1.0 + fi), h * 5.0 + fi * 3.0));
      vec3 ac = mix(vec3(0.3, 0.9, 0.7), vec3(0.6, 0.35, 1.0), fi * 0.5);
      col += ac * band * smoothstep(0.35, 0.75, n) * aurora * 0.32 * (1.0 - dark * 0.5);
    }
  }
  // ---- clouds painted on a virtual plane, lit from the sun, shaded undersides
  if (clouds > 0.001) {
    vec2 cp = d.xz / (h + 0.16) * 1.1 + vec2(time * 0.011, time * 0.004);
    float c = fbm(cp);
    float c2 = fbm(cp * 2.1 + 5.0);
    float dens = smoothstep(0.52 - clouds * 0.1, 0.78, c * 0.75 + c2 * 0.25);
    float a = dens * clouds * smoothstep(0.02, 0.14, h) * (1.0 - smoothstep(0.55, 0.95, h));
    float lit = 0.62 + 0.6 * pow(max(sunDot, 0.0), 3.0);
    float sh = smoothstep(0.5, 0.85, fbm(cp + vec2(0.3, 0.18)));
    vec3 cc = mix(cloudCol * 0.62, cloudCol * lit, sh);
    cc = mix(cc, sunCol * 0.9, pow(max(sunDot, 0.0), 12.0) * 0.6);
    cc *= (1.0 - dark * 0.55);
    col = mix(col, cc, a * 0.92);
  }
  // ---- speed streaks radiating from the road's vanishing point (uniform set by the game; 0 = off)
  if (streak > 0.001) {
    vec3 f = normalize(fwd);
    vec3 r = d - f * dot(d, f);
    float dist = length(r);
    float an = atan(r.x, r.y);
    float n = noise(vec2(an * 14.0, dist * 2.0 - time * 7.0));
    float s = smoothstep(0.72, 0.95, n) * smoothstep(0.25, 0.5, dist) * (1.0 - smoothstep(0.75, 1.1, dist));
    col += vec3(1.0, 0.97, 0.92) * s * streak * 0.22;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(scene) {
    this.uniforms = {
      top: { value: new THREE.Color('#4a8edc') }, hor: { value: new THREE.Color('#ffd9a0') }, bot: { value: new THREE.Color('#c9a77a') },
      sunDir: { value: new THREE.Vector3(-0.55, 0.42, -0.72).normalize() }, sunCol: { value: new THREE.Color('#fff0c8') },
      cloudCol: { value: new THREE.Color('#fff6ea') }, moonCol: { value: new THREE.Color('#f4f1e6') }, fwd: { value: new THREE.Vector3(0, -0.2, -1) },
      clouds: { value: 0.55 }, stars: { value: 0 }, time: { value: 0 }, dark: { value: 0 }, moon: { value: 0 }, aurora: { value: 0 }, streak: { value: 0 }, haze: { value: 0.5 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
    this.mesh = new THREE.Mesh(geo('sph', 700, 32, 20), this.mat);
    this.mesh.renderOrder = -100;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.cur = {}; this.prev = {}; this.target = {};
    this.streakTarget = 0;
  }
  /** zone → target colours/scalars; `immediate` skips the 4 s blend. */
  apply(zone, immediate) {
    const z = {
      top: new THREE.Color(zone.skyTop), hor: new THREE.Color(zone.skyHor), bot: new THREE.Color(zone.skyBot),
      sunDir: new THREE.Vector3(...zone.sunPos).normalize(), sunCol: new THREE.Color(zone.sun), cloudCol: new THREE.Color(zone.cloudCol),
      moonCol: new THREE.Color(zone.moonCol || '#f4f1e6'),
      clouds: zone.cloud, stars: zone.stars, moon: zone.moon ?? 0, aurora: zone.aurora ?? 0, haze: zone.haze ?? 0.5,
    };
    for (const k of Object.keys(z)) {
      this.prev[k] = immediate ? z[k] : (this.cur[k] ?? z[k]).clone ? (this.cur[k] ?? z[k]).clone() : (this.cur[k] ?? z[k]);
      this.target[k] = z[k];
      if (immediate) this.cur[k] = z[k].clone ? z[k].clone() : z[k];
    }
    this.blend = immediate ? 1 : 0;
  }
  /** speed streaks 0..1 (the game sets this from speed; reduced-motion users get 0) */
  setStreak(v) { this.streakTarget = v; }
  update(dt, time) {
    this.uniforms.time.value = time;
    // streaks: smoothed so speed changes never pop
    this.uniforms.streak.value += (this.streakTarget - this.uniforms.streak.value) * Math.min(1, dt * 2);
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / 4);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      for (const key of Object.keys(this.target)) {
        const a = this.prev[key], b = this.target[key];
        if (!this.cur[key]) this.cur[key] = a.clone ? a.clone() : a;
        if (a && a.lerp) { this.cur[key].copy(a).lerp(b, k); } else if (typeof b === 'number') { this.cur[key] = a + (b - a) * k; }
      }
    }
    const u = this.uniforms;
    u.top.value.copy(this.cur.top); u.hor.value.copy(this.cur.hor); u.bot.value.copy(this.cur.bot);
    u.sunDir.value.copy(this.cur.sunDir); u.sunCol.value.copy(this.cur.sunCol); u.cloudCol.value.copy(this.cur.cloudCol); u.moonCol.value.copy(this.cur.moonCol);
    u.clouds.value = this.cur.clouds; u.stars.value = this.cur.stars; u.moon.value = this.cur.moon; u.aurora.value = this.cur.aurora; u.haze.value = this.cur.haze;
  }
}
