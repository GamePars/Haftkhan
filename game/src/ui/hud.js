// In-run HUD chrome: score, khan pips, trial strip, heat bar, combo ring, power-up chips, pause/sound.
// Transient messaging (banners, prompts, coach cards, lane cues) lives in notify.js.
import { faNum, faSplit } from '../core/util.js';
import * as THREE from 'three';
import { bossHp } from '../game/boss-rules.js';
import { NI } from './notify.js';
import { runIcon } from './icons-run.js';
import './hud.css';

const NI_SVG = NI; // inline SVG icons (no emoji) shared with the messaging layer
const _p = new THREE.Vector3();

const PW = {
  feather: { name: 'پر سیمرغ', svg: '<svg viewBox="0 0 24 24"><path d="M12 2.5c3 2 5 6 5 10 0 4-2 7-5 9-3-2-5-5-5-9 0-4 2-8 5-10z" fill="#ffc93c" stroke="#ff8c00" stroke-width="1.2"/><path d="M12 4.5v15" stroke="#fff1b5" stroke-width="1.2"/></svg>' },
  mace: { name: 'گرز گاوسر', svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4.6" fill="#e9edf3" stroke="#6a7080" stroke-width="1.2"/><path d="M8.5 4.2l-3-2M15.5 4.2l3-2M12 11.5V22" stroke="#6a7080" stroke-width="2" stroke-linecap="round"/></svg>' },
  cup: { name: 'جام جم', svg: '<svg viewBox="0 0 24 24"><path d="M5 3h14c0 5-2.5 8.5-7 8.5S5 8 5 3z" fill="#f0c24c" stroke="#9a6a12" stroke-width="1.2"/><path d="M12 11.5V17M8 21h8" stroke="#9a6a12" stroke-width="2" stroke-linecap="round"/></svg>' },
};
const COIN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="#e8b84a" stroke="#a9781a" stroke-width="1.6"/><path d="M12 5.6l1.6 3.4 3.6.8-2.6 2.6.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.6 3.6-.8z" fill="#a9781a"/></svg>';
const SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></g></svg>';
const KHAN_ORD = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم'];
const RING = '<svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="44"/><circle class="pg" cx="50" cy="50" r="44"/></svg>';
const L = 2 * Math.PI * 44;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const TEMPLATE = `
  <div class="hud-scrim hud-scrim-top"></div><div class="hud-scrim hud-scrim-bottom"></div>
  <div id="hud-top">
    <div id="hud-start"><div id="khan-chip"><div class="khan-line"><span id="khan-num"></span><span id="khan-name"></span></div><div id="khan-pips"></div></div></div>
    <div id="hud-center"><div id="score">۰</div><div id="hud-stats"><span class="hpill"><i>${COIN}</i><b id="coins">۰</b></span><span class="hpill"><b id="dist">۰</b><small>متر</small></span></div></div>
    <div id="hud-end">
      <button id="btn-pause" class="hbtn" aria-label="توقف"><svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg></button>
      <button id="btn-sound" class="hbtn" aria-label="صدا"><svg viewBox="0 0 24 24"><path id="sound-path"/></svg></button>
    </div>
  </div>
  <div id="trial" class="hidden"><div id="trial-body"><div id="trial-text"><b id="boss-name"></b><span id="boss-phase"></span></div><div id="boss-hp"></div><div id="boss-chips"></div><div id="trial-pips"></div></div><div class="ring">${RING}</div><span id="trial-time"></span></div>
  <div id="side" class="hidden"><i class="side-ico"></i><div class="side-body"><b class="side-name"></b><span class="side-prog"></span></div></div>
  <div id="hud-popups"></div>
  <div id="heat" class="hidden"><i>${SUN}</i><div class="heat-track"><div id="heat-fill"></div></div><span id="heat-label"></span></div>
  <div id="combo" class="hidden">${RING}<b id="combo-x"></b><span id="combo-n"></span></div>
  <div id="powerups"></div>
  <div id="hints">
    <span class="key-only"><kbd>→</kbd><kbd>←</kbd> جابه‌جایی</span>
    <span class="key-only"><kbd>↑</kbd> پرش</span>
    <span class="key-only"><kbd>↓</kbd> خم شدن</span>
    <span class="key-only"><kbd>F</kbd> کنش آزمون</span>
    <span class="touch-only">↑ پرش</span>
    <span class="touch-only">↓ خم شدن</span>
    <span class="touch-only">→ ← جابه‌جایی</span>
    <span class="touch-only">لمس · کنش آزمون</span>
  </div>
  <div id="haze"></div>
  <div id="choice" class="hidden"><div class="choice-title"></div><div class="choice-cards"></div></div>`;

export const HUD = {
  el: {},
  init(game) {
    this.game = game;
    const root = document.getElementById('hud');
    root.innerHTML = TEMPLATE;
    ['score', 'coins', 'dist', 'khan-num', 'khan-name', 'khan-pips', 'khan-chip', 'powerups', 'hints', 'trial', 'boss-name', 'boss-phase', 'trial-pips', 'heat', 'heat-fill', 'heat-label', 'combo', 'combo-x', 'combo-n', 'btn-pause', 'btn-sound', 'sound-path', 'boss-hp', 'boss-chips', 'trial-time', 'side']
      .forEach((id) => { this.el[id] = document.getElementById(id); });
    this.el.popups = document.getElementById('hud-popups'); this._popPool = [];
    this.el.hud = root;
    this._last = {};
    const click = (id, fn) => this.el[id].addEventListener('click', (e) => { e.stopPropagation(); game.audio.ensure(); game.audio.play('click'); fn(); });
    click('btn-pause', () => game.pause());
    click('btn-sound', () => { game.audio.setMuted(!game.audio.muted); this.soundIcon(); });
    this.soundIcon();
  },
  setVisible(v) { this.el.hud.classList.toggle('hidden', !v); },
  hasHeat(v) { this.el.hud.classList.toggle('has-heat', v); document.body.classList.toggle('has-heat', v); }, // body copy drives the toast offset below the strip
  /** tap-cooldown ring for a trial ability (witch: «نامِ یزدان»); o = null hides */
  ability(o) {
    let el = document.getElementById('hud-ability');
    if (!el) { el = document.createElement('div'); el.id = 'hud-ability'; el.innerHTML = '<div class="ab-disc">' + RING + '<i>' + SUN + '</i></div><span></span>'; this.el.hud.appendChild(el); }
    if (!o) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden'); el.classList.toggle('ready', !!o.ready);
    el.querySelector('span').textContent = o.name || '';
    const c = el.querySelector('.pg'); c.style.strokeDasharray = L.toFixed(1); c.style.strokeDashoffset = (L * (1 - clamp01(o.frac))).toFixed(1);
  },
  hintsFade(on) { this.el.hints.classList.toggle('fade', !!on); },
  soundIcon() {
    const m = this.game.audio.muted, p = this.el['sound-path'];
    p.setAttribute('d', m ? 'M4 9v6h4l5 4V5L8 9H4zm12 .5l4 4m0-4l-4 4' : 'M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zm-2.5-8v2a6 6 0 0 1 0 12v2a8 8 0 0 0 0-16z');
    p.setAttribute('fill', m ? 'none' : 'currentColor'); p.setAttribute('stroke', m ? 'currentColor' : 'none'); p.setAttribute('stroke-width', '2');
  },
  set(id, text) { if (this._last[id] !== text) { this._last[id] = text; this.el[id].textContent = text; } },

  /** o: { score, coins, dist, khanNum, khanName, khanFrac, khan (index), cleared (bool[7]) } */
  hud(o) {
    this.set('score', faSplit(o.score));
    this.set('coins', faNum(o.coins));
    this.set('dist', faSplit(o.dist));
    this.set('khan-num', o.khanNum);
    this.set('khan-name', o.khanName);
    const key = (o.cleared ? o.cleared.map((c) => (c ? 1 : 0)).join('') : '') + ':' + o.khan;
    if (this._pipsKey !== key) {
      this._pipsKey = key;
      this.el['khan-pips'].innerHTML = KHAN_ORD.map((_, i) => '<i class="' + (o.cleared && o.cleared[i] ? 'done' : i === o.khan ? 'now' : '') + '"></i>').join('');
    }
    this.el['khan-chip'].style.setProperty('--frac', Math.round((o.khanFrac ?? 0) * 100) + '%');
  },

  /** combo ring: state.count ≥ 2 while the timer runs */
  combo(state, windowSec = 2.35) {
    const el = this.el.combo;
    if (!state || state.count < 2 || state.timer <= 0) { el.classList.add('hidden'); this._comboKey = ''; return; }
    const key = state.multiplier + ':' + state.count;
    if (this._comboKey !== key) {
      this._comboKey = key; el.classList.remove('hidden');
      this.el['combo-x'].textContent = '×' + faNum(state.multiplier);
      this.el['combo-n'].textContent = faNum(state.count) + ' حرکت دقیق';
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    }
    const c = el.querySelector('.pg'); c.style.strokeDasharray = L.toFixed(1); c.style.strokeDashoffset = (L * (1 - Math.min(1, state.timer / windowSec))).toFixed(1);
  },

  /** trial strip: objective, phase, boss HP (phase segments), phase chips, pips, remaining time ring + numeric timer under 10 s */
  bossBar(b) {
    const el = this.el;
    if (!b) { if (!el.trial.classList.contains('hidden')) { el.trial.classList.add('hidden'); this._bossKey = ''; this._hpKey = ''; document.body.classList.remove('has-trial'); } this.ability(null); return; }
    el.trial.classList.remove('hidden'); document.body.classList.add('has-trial'); // toasts start below the taller strip (hud.css --hud-msg-top)
    el.trial.dataset.zone = b.zone;
    const phase = b.def.phases[b.phaseIndex];
    const key = b.zone + ':' + b.phaseIndex + ':' + b.progress;
    if (this._bossKey !== key) {
      this._bossKey = key;
      el['boss-name'].textContent = phase.label;
      el['boss-phase'].textContent = faNum(b.phaseIndex + 1) + ' از ' + faNum(b.def.phases.length);
      el['trial-pips'].innerHTML = phase.required > 1 && phase.required <= 8 ? Array.from({ length: phase.required }, (_, i) => '<i class="' + (i < b.progress ? 'on' : '') + '"></i>').join('') : '';
      el['trial-pips'].classList.toggle('hidden', !(phase.required > 1 && phase.required <= 8));
    }
    // boss HP: one segment per phase (width ∝ required); the current one drains with the phase progress (done phases are empty, later ones full)
    const hp = bossHp(b);
    const hpKey = hp.segments.map((s) => s.filled ? 1 : 0).join('') + ':' + hp.current;
    if (this._hpKey !== hpKey || !el['boss-hp'].children.length) {
      this._hpKey = hpKey;
      if (el['boss-hp'].children.length !== hp.segments.length) el['boss-hp'].innerHTML = hp.segments.map(() => '<i><b></b></i>').join('');
      hp.segments.forEach((s, i) => { const seg = el['boss-hp'].children[i]; seg.classList.toggle('now', i === hp.current); seg.style.flex = s.frac.toFixed(4); seg.firstChild.style.width = Math.round((1 - s.filled) * 100) + '%'; }); // segment width ∝ required; the fill is the boss's remaining HP in that phase (drains to 0)
      el['boss-chips'].innerHTML = hp.chips.map((c, i) => '<span class="bchip' + (i === hp.current ? ' now' : i < hp.current ? ' done' : '') + '">' + c + '</span>').join('');
      el.trial.classList.toggle('last-phase', hp.current === hp.segments.length - 1);
    }
    const c = el.trial.querySelector('.pg'); c.style.strokeDasharray = L.toFixed(1);
    c.style.strokeDashoffset = (L * (1 - Math.max(0, b.timeLeft) / b.timeLimit)).toFixed(1);
    el.trial.classList.toggle('urgent', b.timeLeft / b.timeLimit < 0.25);
    const tt = b.timeLeft < 10 ? faNum(Math.ceil(b.timeLeft)) + ' ث' : '';
    if (this._ttKey !== tt) { this._ttKey = tt; el['trial-time'].textContent = tt; el['trial-time'].classList.toggle('on', !!tt); }
  },

  /** side objective chip (bottom-start). o: null hides; { icon, name, progress: '۳ / ۷', done: bool } */
  sideObjective(o) {
    const el = this.el.side;
    if (!o) { el.classList.add('hidden'); this._sideKey = ''; return; }
    const key = o.icon + o.name + o.progress + (o.done ? 1 : 0);
    if (this._sideKey === key) return;
    this._sideKey = key; el.classList.remove('hidden'); el.classList.toggle('done', !!o.done);
    el.querySelector('.side-ico').innerHTML = runIcon(o.icon);
    el.querySelector('.side-name').textContent = o.name; el.querySelector('.side-prog').textContent = o.progress || '';
    el.classList.remove('pop'); void el.offsetWidth; if (o.done) el.classList.add('pop');
  },

  /** floating popup (damage «−۱», timing grade) at a world position projected to the screen; pooled DOM nodes */
  popup({ pos, camera, vw, vh, text, tone = 'damage', dy = 0 }) {
    const pool = this._popPool;
    let node = pool.find((n) => !n.busy);
    if (!node) {
      if (pool.length >= 10) node = pool[0]; else { const d = document.createElement('div'); d.className = 'pop'; this.el.popups.appendChild(d); node = { el: d, busy: false }; pool.push(node); d.addEventListener('animationend', () => { d.classList.remove('on'); node.busy = false; }); }
    }
    _p.set(pos.x, pos.y, pos.z).project(camera);
    const x = Math.round((_p.x * 0.5 + 0.5) * vw), y = Math.round((-_p.y * 0.5 + 0.5) * vh) - dy;
    node.busy = true; const d = node.el;
    d.textContent = text; d.dataset.tone = tone; d.style.left = x + 'px'; d.style.top = y + 'px';
    d.classList.remove('on'); void d.offsetWidth; d.classList.add('on');
  },
  popupClear() { if (!this._popPool) return; for (const n of this._popPool) { n.busy = false; n.el.classList.remove('on'); } },

  /** weather haze (sandstorm / spores): amount 0..1 hides when 0 */
  haze(amount, color = '#e0c080') {
    const el = document.getElementById('haze'); if (!el) return;
    el.style.opacity = Math.max(0, Math.min(1, amount)).toFixed(2); el.style.background = 'radial-gradient(circle at 50% 42%, rgba(0,0,0,0) 18%, ' + color + ' 95%)';
  },

  /** the «راه» choice at khan start: two cards; `onPick(id)`; null hides */
  choice(options, onPick) {
    let el = document.getElementById('choice');
    if (!options) { if (el) el.classList.add('hidden'); this._choiceKey = ''; return; }
    if (!el) return;
    const key = options.map((o) => o.id).join('|');
    if (this._choiceKey !== key) { this._choiceKey = key; el.querySelector('.choice-title').textContent = 'کدام راه؟'; el.querySelector('.choice-cards').innerHTML = options.map((o) => '<button type="button" class="choice-card" data-path="' + o.id + '"><i class="ni">' + runIcon(o.icon) + '</i><b>' + o.name + '</b><span>' + o.desc + '</span></button>').join(''); }
    el.classList.remove('hidden');
    if (!this._choiceBound) { this._choiceBound = true; el.addEventListener('click', (e) => { const b = e.target.closest('[data-path]'); if (!b) return; e.stopPropagation(); const fn = this._choicePick; this.choice(null); if (fn) fn(b.dataset.path); }); }
    this._choicePick = onPick;
  },

  /** heat bar of the second khan (null hides) */
  thirst(v) {
    const el = this.el.heat;
    if (v === null || v === undefined) { el.classList.add('hidden'); this._thirst = undefined; return; }
    el.classList.remove('hidden');
    const w = Math.round(v);
    if (this._thirst !== w) { this._thirst = w; this.el['heat-fill'].style.width = w + '%'; this.el['heat-label'].textContent = v > 60 ? 'سیراب' : v > 30 ? 'تشنه' : 'در آستانهٔ بی‌آبی'; }
    el.classList.toggle('danger', v <= 30);
  },

  /** list: [{ type: 'feather'|'mace'|'cup', frac }] */
  powerups(list) {
    const key = list.map((p) => p.type + ':' + Math.round(p.frac * 20)).join('|');
    if (key === this._pwKey) return;
    this._pwKey = key;
    this.el.powerups.innerHTML = list.map((p) => '<div class="pw" style="--f:' + p.frac.toFixed(2) + '"><div class="pw-disc">' + PW[p.type].svg + '</div><span>' + PW[p.type].name + '</span></div>').join('');
  },
};
