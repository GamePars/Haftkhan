// In-run messaging service: banners, lane telegraphs (3D decals), action prompts, coach cards, one-at-a-time
// text messages and deferred unlock feed. Pure queue rules live in notify-queue.js.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import * as Q from './notify-queue.js';
import { LANES } from '../game/spawner.js';
import './notify.css';
import './fonts.css';

const DANGER = { lion: '#ff9a3c', fire: '#ff4a2a', dragon: '#ff6a2a', boulder: '#c9b0e8', lasso: '#e0b05a', wall: '#d8c8a8', army: '#ff3c5c', mirage: '#e0a0ff', veil: '#c77dff', spear: '#ff6a5a', ember: '#ff8a2a', ice: '#bfe6f7', rock: '#c9b0e8', default: '#ff6a3a' };
const SAFE = '#7be0c8';
const GEO = { thumb: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="4.6" height="16" rx="1.4"/><rect x="14.4" y="4" width="4.6" height="16" rx="1.4"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>' };
export const NI = {
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="#e8b84a" stroke="#a9781a" stroke-width="1.6"/><path d="M12 5.6l1.6 3.4 3.6.8-2.6 2.6.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.6 3.6-.8z" fill="#a9781a"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></g></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 2.8c3.6 4.6 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.4-6.4 6-11z" fill="#4fc3f7" stroke="#1e88e5" stroke-width="1.2"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 5.9L12 16.6 6.7 19.5l1.1-5.9L3.4 9.4l6-.8z" fill="#e8b84a" stroke="#a9781a" stroke-width="1.2"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H11v16.5H5.5A1.5 1.5 0 0 0 4 21zM20 4.5A1.5 1.5 0 0 0 18.5 3H13v16.5h5.5A1.5 1.5 0 0 1 20 21z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  scroll: '<svg viewBox="0 0 24 24"><path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  trophy: '<svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8M9 17h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  gem: '<svg viewBox="0 0 24 24"><path d="M12 2.5l7 7-7 12-7-12z" fill="#7be0ff" stroke="#2a8aa8" stroke-width="1.2"/></svg>',
  horse: '<svg viewBox="0 0 24 24"><path d="M5 21c0-6 1-9 4-11l2-5 3 2 1 4 4 3-2 2-4-2-1 7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.8A4 4 0 0 1 19 10c0 5.4-7 10-7 10z" fill="#e0708a"/></svg>',
  tap: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><path d="M12 3.5L22 20H2z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 9.5v5" stroke="#1a1330" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.2" fill="#1a1330"/></svg>',
  up: '<svg viewBox="0 0 64 64"><path d="M32 50V16M18 30l14-14 14 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 64 64"><path d="M32 14v34M18 34l14 14 14-14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  left: '<svg viewBox="0 0 64 64"><path d="M50 32H16M30 18L16 32l14 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 64 64"><path d="M14 32h34M34 18l14 14-14 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sides: '<svg viewBox="0 0 64 64"><path d="M22 32H6M16 20L4 32l12 12M42 32h16M48 20l12 12-12 12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
export const ni = (name, cls = '') => '<i class="ni ' + cls + '">' + (NI[name] || NI.star) + '</i>';

function chevronTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 256);
  for (let k = 0; k < 2; k++) {
    const y0 = 24 + k * 128;
    const g = x.createLinearGradient(0, y0, 0, y0 + 70);
    g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.6, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0.15)');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(14, y0); x.lineTo(64, y0 + 62); x.lineTo(114, y0); x.lineTo(114, y0 + 22); x.lineTo(64, y0 + 86); x.lineTo(14, y0 + 22); x.closePath(); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.2);
  return t;
}

export const Notify = {
  init(game) {
    this.game = game;
    const root = document.createElement('div'); root.id = 'notify'; root.setAttribute('aria-live', 'polite');
    root.innerHTML = `
      <div id="nb-banner"><div class="nb-rule"></div><div class="nb-medal"></div><div class="nb-body"><div class="nb-title"></div><div class="nb-sub"></div></div><div class="nb-rule"></div></div>
      <div id="nb-msg"><span class="nb-ico"></span><span class="nb-text"></span></div>
      <div id="nb-badge"></div>
      <div id="nb-coach"><div class="coach-gesture"></div><div class="coach-body"><b></b><span></span></div></div>
      <div id="nb-prompt"><svg class="pr-ring" viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="44"/><circle class="pg" cx="50" cy="50" r="44"/></svg><div class="pr-ico"></div><b class="pr-label"></b></div>
      <div id="nb-vignette"></div><div id="nb-flash"></div>`;
    document.getElementById('app').appendChild(root);
    this.root = root;
    for (const id of ['nb-banner', 'nb-msg', 'nb-badge', 'nb-coach', 'nb-prompt', 'nb-vignette', 'nb-flash']) this['_' + id] = document.getElementById(id);
    this.q = Q.createQueue();
    this.markers = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 16), new THREE.MeshBasicMaterial({ map: chevronTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.set(LANES[i], 0.07, -7.5); m.visible = false; m.renderOrder = 5;
      game.scene.add(m); return m;
    });
    this.markerT = [0, 0, 0]; this.markerOn = [false, false, false];
    this.time = 0; this.bannerT = 0; this.coachT = 0; this.badgeT = 0; this.promptT = 0; this.promptTotal = 0; this.vigT = 0; this.flashT = 0;
    this.paused = false;
  },

  reset() { if (!this.q) return; Q.clearQueue(this.q); this.hideBanner(); this.coachT = 0; this['_nb-coach'].classList.remove('on'); this['_nb-prompt'].classList.remove('miss'); this.clearPrompt(); for (let i = 0; i < 3; i++) { this.markerOn[i] = false; this.markers[i].visible = false; } this['_nb-msg'].classList.remove('on'); },

  setPaused(p) { this.paused = p; this.root.classList.toggle('paused', p); },

  /** call every rendered frame (real dt). ctx: { boss } */
  update(dt, ctx = {}) {
    dt = Math.min(dt, 0.1);
    if (this.paused) return;
    this.time += dt;
    // text queue
    const ev = Q.tick(this.q, this.paused ? 0 : dt, { boss: !!ctx.boss, blocked: this.bannerT > 0 });
    const msg = this['_nb-msg'];
    if (ev.hide) msg.classList.remove('on');
    if (ev.show) this.renderMsg(ev.show);
    // banner
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this['_nb-banner'].classList.remove('on'); }
    // coach
    if (this.coachT > 0) { this.coachT -= dt; if (this.coachT <= 0) { this['_nb-coach'].classList.remove('on'); this.root.classList.remove('coaching'); } }
    if (this.badgeT > 0) { this.badgeT -= dt; if (this.badgeT <= 0) this['_nb-badge'].classList.remove('on'); }
    // lane markers
    for (let i = 0; i < 3; i++) {
      const m = this.markers[i];
      if (!this.markerOn[i]) { if (m.visible && this.markerT[i] > 0) { this.markerT[i] -= dt; m.material.opacity = Math.min(1, this.markerT[i] / 0.3) * m.userData.op; if (this.markerT[i] <= 0) m.visible = false; } continue; }
      this.markerT[i] -= dt;
      m.material.map.offset.y += dt * 1.1;
      const k = clamp(this.markerT[i] / 0.35, 0, 1);
      m.material.opacity = m.userData.op * k * (0.85 + Math.sin(this.time * 14) * 0.15);
      if (this.markerT[i] <= 0) { this.markerOn[i] = false; this.markerT[i] = 0.3; }
    }
    // prompt ring
    if (this.promptTotal > 0 && this.promptOn) this.setRing(this.promptT / this.promptTotal);
    // vignette / flash
    if (this.vigT > 0) { this.vigT -= dt; if (this.vigT <= 0) this['_nb-vignette'].classList.remove('hit'); }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this['_nb-flash'].classList.remove('on'); }
  },

  // ---------------- messages
  push(msg) {
    const ctx = { boss: this.game.boss ? true : false };
    if (this.bannerT > 0) { // the banner owns the text lane: a danger interrupts it, everything else waits
      if (msg && msg.kind === 'danger') this.hideBanner();
      else { ctx.blocked = true; return Q.push(this.q, msg, this.time, ctx); }
    }
    const r = Q.push(this.q, msg, this.time, ctx); if (r === 'shown') this.renderMsg(this.q.visible); return r;
  },
  renderMsg(item) {
    const msg = this['_nb-msg'];
    if (!item) { msg.classList.remove('on'); return; }
    msg.querySelector('.nb-ico').innerHTML = item.icon ? ni(item.icon) : '';
    msg.querySelector('.nb-text').textContent = item.text; msg.dataset.kind = item.kind;
    msg.classList.remove('on'); void msg.offsetWidth; msg.classList.add('on');
  },
  /** something dangerous: shown at once, replacing a low-priority message */
  danger(text, icon = 'alert') { Q.preempt(this.q); return this.push({ kind: 'danger', text, icon }); },
  success(text, icon) { return this.push({ kind: 'success', text, icon }); },
  info(text, icon) { return this.push({ kind: 'info', text, icon }); },

  // ---------------- banner (khan entry / trial / victory title card)
  banner({ title, sub = '', tone = 'gold', icon = 'star', ttl = 2.4 }) {
    const b = this['_nb-banner'];
    if (this.q.visible) { this.q.visible = null; this.q.sinceHide = 0; this['_nb-msg'].classList.remove('on'); } // one text at a time
    b.dataset.tone = tone;
    b.querySelector('.nb-medal').innerHTML = ni(icon);
    b.querySelector('.nb-title').textContent = title;
    b.querySelector('.nb-sub').textContent = sub;
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    this.bannerT = ttl;
  },
  hideBanner() { this.bannerT = 0; this['_nb-banner'].classList.remove('on'); },

  // ---------------- telegraphs (decals on the attacked lanes; the open lane glows turquoise)
  telegraph(dangerLanes, safeLane, ttl = 1.4, kind = 'default') {
    for (let i = 0; i < 3; i++) {
      const isDanger = dangerLanes.includes(i), isSafe = safeLane === i && !isDanger;
      if (!isDanger && !isSafe) continue;
      const m = this.markers[i]; m.visible = true; this.markerOn[i] = true; this.markerT[i] = Math.max(this.markerOn[i] ? this.markerT[i] : 0, ttl);
      m.material.color.set(isSafe ? SAFE : (DANGER[kind] || DANGER.default)); m.userData.op = isSafe ? 0.75 : 0.95;
    }
  },
  clearTelegraph() { for (let i = 0; i < 3; i++) if (this.markerOn[i]) { this.markerOn[i] = false; this.markerT[i] = 0.3; } },

  // ---------------- action prompt (timed tap)
  prompt(kind, secs = 1.15, label = 'اکنون!') {
    const p = this['_nb-prompt']; p.dataset.kind = kind || 'counter';
    p.querySelector('.pr-label').textContent = label;
    p.querySelector('.pr-ico').innerHTML = NI.tap;
    p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
    this.promptOn = true; this.promptT = secs; this.promptTotal = secs; this.setRing(1);
  },
  promptTime(left) { if (!this.promptOn) return; this.promptT = Math.max(0, left); },
  clearPrompt() { if (!this.promptOn) return; this.promptOn = false; const p = this['_nb-prompt']; p.classList.remove('on'); p.classList.remove('miss'); },
  /** the window expired unused: the ring closes, turns red and fades — a visible miss (feel.js) */
  promptMiss() {
    if (!this.promptOn) return; this.promptOn = false;
    const p = this['_nb-prompt']; this.setRing(0); p.classList.add('miss');
    clearTimeout(this._missTimer); this._missTimer = setTimeout(() => { p.classList.remove('miss'); }, 480);
  },
  setRing(f) {
    const c = this['_nb-prompt'].querySelector('.pg'); const L = 2 * Math.PI * 44;
    c.style.strokeDasharray = L.toFixed(1); c.style.strokeDashoffset = (L * (1 - clamp(f, 0, 1))).toFixed(1);
  },

  // ---------------- coach card (first-time teaching); the game slows down while it shows
  coach({ gesture = 'up', title, sub = '', ttl = 2.8 }) {
    const c = this['_nb-coach'];
    c.dataset.gesture = gesture;
    c.querySelector('.coach-gesture').innerHTML = NI[gesture] || NI.up;
    c.querySelector('b').textContent = title; c.querySelector('span').textContent = sub;
    c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
    this.coachT = ttl; this.root.classList.add('coaching'); return ttl;
  },
  coachDone() { this.coachT = 0; this['_nb-coach'].classList.remove('on'); this.root.classList.remove('coaching'); },
  get coaching() { return this.coachT > 0; },

  // ---------------- deferred unlocks (results feed) + tiny badge pop in-run
  defer(item) { Q.defer(this.q, item); const b = this['_nb-badge']; b.innerHTML = ni(item.icon || 'star'); b.dataset.tone = item.tone || 'gold'; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); this.badgeT = 1.3; },
  drainFeed() { return Q.drainFeed(this.q); },

  // ---------------- overlays
  hit() { this.vigT = 0.35; const v = this['_nb-vignette']; v.classList.add('hit'); },
  flash() { const f = this['_nb-flash']; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); this.flashT = 0.6; },
};
