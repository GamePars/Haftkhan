// Painterly sky dome: gradient + sun/moon + soft procedural clouds + stars (night zones).
import * as THREE from 'three';
import { geo } from '../gfx/materials.js';

const VERT = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
varying vec3 vDir;
uniform vec3 top, hor, bot, sunDir, sunCol, cloudCol;
uniform float clouds, stars, time, dark;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h > 0.0 ? mix(hor, top, pow(h, 0.42)) : mix(hor, bot, pow(-h, 0.5));
  // sun / moon disc with halo
  float sd = max(dot(d, normalize(sunDir)), 0.0);
  col += sunCol * (pow(sd, 1200.0) * 1.3 + pow(sd, 40.0) * 0.16 + pow(sd, 4.0) * 0.05);
  // stars
  if (stars > 0.0 && h > 0.0) {
    vec2 sp = d.xz / (h + 0.35) * 42.0; vec2 ip = floor(sp); float s = hash(ip);
    if (s > 0.982) { float tw = 0.65 + 0.35 * sin(time * 2.5 + s * 60.0); col += vec3(tw) * stars * smoothstep(0.0, 0.25, h); }
  }
  // clouds painted on a virtual plane
  if (clouds > 0.0 && h > 0.015) {
    vec2 cp = d.xz / (h + 0.18) * 1.6 + vec2(time * 0.012, time * 0.004);
    float c = fbm(cp);
    float a = smoothstep(0.50, 0.78, c) * clouds * smoothstep(0.015, 0.18, h) * (1.0 - smoothstep(0.5, 0.95, h));
    // shaded underside
    float sh = smoothstep(0.55, 0.85, fbm(cp + vec2(0.35, 0.2)));
    col = mix(col, mix(cloudCol * 0.78, cloudCol, sh), a * 0.9);
  }
  col *= (1.0 - dark * 0.7); // encounter darkness (dragon night, Div Sepid's cave)
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(scene) {
    this.uniforms = {
      top: { value: new THREE.Color('#4a8edc') }, hor: { value: new THREE.Color('#ffd9a0') }, bot: { value: new THREE.Color('#c9a77a') },
      sunDir: { value: new THREE.Vector3(-0.55, 0.42, -0.72).normalize() }, sunCol: { value: new THREE.Color('#fff0c8') },
      cloudCol: { value: new THREE.Color('#fff6ea') }, clouds: { value: 0.55 }, stars: { value: 0 }, time: { value: 0 }, dark: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
    this.mesh = new THREE.Mesh(geo('sph', 700, 32, 20), this.mat);
    this.mesh.renderOrder = -100;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.cur = {}; this.prev = {}; this.target = {};
  }
  apply(zone, immediate) {
    const z = {
      top: new THREE.Color(zone.skyTop), hor: new THREE.Color(zone.skyHor), bot: new THREE.Color(zone.skyBot),
      sunDir: new THREE.Vector3(...zone.sunPos).normalize(), sunCol: new THREE.Color(zone.sun), cloudCol: new THREE.Color(zone.cloudCol),
      clouds: zone.cloud, stars: zone.stars,
    };
    for (const k of Object.keys(z)) {
      this.prev[k] = immediate ? z[k] : (this.cur[k] ?? z[k]).clone ? (this.cur[k] ?? z[k]).clone() : (this.cur[k] ?? z[k]);
      this.target[k] = z[k];
      if (immediate) this.cur[k] = z[k].clone ? z[k].clone() : z[k];
    }
    this.blend = immediate ? 1 : 0;
  }
  update(dt, time) {
    this.uniforms.time.value = time;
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
    u.sunDir.value.copy(this.cur.sunDir); u.sunCol.value.copy(this.cur.sunCol); u.cloudCol.value.copy(this.cur.cloudCol);
    u.clouds.value = this.cur.clouds; u.stars.value = this.cur.stars;
  }
}
