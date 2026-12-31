// In-run HUD: score, khan progress, trial bar, heat bar, combo, prompts, power-ups, banners, toasts.
// The HUD owns its DOM (built here, mounted into #hud) so index.html stays a screens-only document.
import { faNum, faSplit } from '../core/util.js';
import './hud.css';

const PW_META = {
  feather: { name: 'پر سیمرغ', icon: '<svg class="pw-icon" viewBox="0 0 24 24"><path d="M12 2c3 2 5 6 5 10 0 4-2 7-5 9-3-2-5-5-5-9 0-4 2-8 5-10z" fill="#ffc93c" stroke="#ff8c00" stroke-width="1.2"/><path d="M12 4v16" stroke="#fff1b5" stroke-width="1.2"/></svg>' },
  mace: { name: 'گرز گاوسر', icon: '<svg class="pw-icon" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4.5" fill="#d9dde5" stroke="#6a7080" stroke-width="1.2"/><path d="M8 4l-3-2M16 4l3-2" stroke="#6a7080" stroke-width="1.6" stroke-linecap="round"/><path d="M12 11v11" stroke="#7a4a22" stroke-width="2" stroke-linecap="round"/></svg>' },
  cup: { name: 'جام جم', icon: '<svg class="pw-icon" viewBox="0 0 24 24"><path d="M5 3h14c0 5-2.5 8-7 8s-7-3-7-8z" fill="#f0c24c" stroke="#9a6a12" stroke-width="1.2"/><path d="M12 11v6M8 21h8M9 17h6" stroke="#9a6a12" stroke-width="1.6" stroke-linecap="round"/></svg>' },
};

const TEMPLATE = `
    <div id="score-box">
      <div id="score">۰</div>
      <div id="substats">
        <span class="stat"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#e9b949" stroke="#9a6a12" stroke-width="1.5"/><path d="M12 5l1.8 3.6 4-.9-2.2 3.3 2.2 3.3-4-.9L12 19l-1.8-3.6-4 .9 2.2-3.3L6.2 9.7l4 .9z" fill="#9a6a12"/></svg><span id="coins">۰</span></span>
        <span class="stat" id="dist">۰ متر</span>
      </div>
    </div>
    <div id="khan-chip"><span id="khan-num">خان اول</span><span id="khan-name">شیر</span><div class="khan-bar"><div id="khan-fill"></div></div></div>
    <div id="top-buttons">
      <button id="btn-sound" class="icon-btn" aria-label="صدا"><svg viewBox="0 0 24 24"><path id="sound-path" d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" fill="currentColor"/></svg></button>
      <button id="btn-pause" class="icon-btn" aria-label="توقف"><svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg></button>
    </div>
    <div id="boss-bar" class="hidden"><div id="boss-head"><span id="boss-name"></span><span id="boss-phase"></span></div><div class="boss-track"><div id="boss-fill"></div></div><div class="boss-timer"><div id="boss-timer"></div></div></div>
    <div id="thirst-bar" class="hidden"><div class="thirst-head"><span>☀ گرما</span><span id="thirst-label">سیراب</span></div><div class="thirst-track"><div id="thirst-fill"></div></div></div>
    <div id="combo-display" class="hidden" aria-live="polite"></div>
    <div id="window-prompt" class="hidden"><b>اکنون!</b><span>لمس کن یا F</span></div>
    <div id="lane-hints"><i data-lane="0"></i><i data-lane="1"></i><i data-lane="2"></i></div>
    <div id="powerups"></div>
    <div id="banner"></div>
    <div id="toasts"></div>
    <div id="vignette"></div>
    <div id="flash"></div>
    <div id="hints">
      <span class="key-only"><kbd>→</kbd><kbd>←</kbd> جابه‌جایی</span>
      <span class="key-only"><kbd>↑</kbd> پرش</span>
      <span class="key-only"><kbd>↓</kbd> خم شدن</span>
      <span class="key-only"><kbd>F</kbd> کنش آزمون / ضربه</span>
      <span class="touch-only">انگشت را بکشید: چپ / راست / بالا (پرش) / پایین (خم شدن) — لمس: کنش آزمون</span>
    </div>`;

export const HUD = {
  el: {},
  init(game) {
    this.game = game;
    const root = document.getElementById('hud');
    root.innerHTML = TEMPLATE;
    ['score', 'coins', 'dist', 'khan-num', 'khan-name', 'khan-fill', 'powerups', 'banner', 'toasts', 'vignette', 'flash', 'hints', 'boss-bar', 'boss-name', 'boss-phase', 'boss-fill', 'boss-timer', 'thirst-bar', 'thirst-fill', 'thirst-label', 'combo-display', 'window-prompt', 'lane-hints', 'btn-pause', 'btn-sound', 'sound-path']
      .forEach((id) => { this.el[id] = document.getElementById(id); });
    this.el.hud = root;
    this._last = {};
    const click = (id, fn) => this.el[id].addEventListener('click', (e) => { e.stopPropagation(); game.audio.ensure(); game.audio.play('click'); fn(); });
    click('btn-pause', () => game.pause());
    click('btn-sound', () => { game.audio.setMuted(!game.audio.muted); this.soundIcon(); });
    this.soundIcon();
  },
  setVisible(v) { this.el.hud.classList.toggle('hidden', !v); },
  hintsFade(on) { this.el.hints.classList.toggle('fade', !!on); },
  soundIcon() {
    const m = this.game.audio.muted;
    this.el['sound-path'].setAttribute('d', m ? 'M4 9v6h4l5 4V5L8 9H4zm12 .5l4 4m0-4l-4 4' : 'M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zm-2.5-8v2a6 6 0 0 1 0 12v2a8 8 0 0 0 0-16z');
    this.el['sound-path'].setAttribute('fill', m ? 'none' : 'currentColor');
    this.el['sound-path'].setAttribute('stroke', m ? 'currentColor' : 'none');
    this.el['sound-path'].setAttribute('stroke-width', '2');
  },
  set(id, text) { if (this._last[id] !== text) { this._last[id] = text; this.el[id].textContent = text; } },
  combo(state) {
    const el = this.el['combo-display'];
    if (!el) return;
    if (!state || state.count < 2 || state.timer <= 0) { el.classList.add('hidden'); return; }
    const key = state.multiplier + ':' + state.count;
    if (this._comboKey === key && !el.classList.contains('hidden')) return;
    this._comboKey = key;
    el.classList.remove('hidden');
    el.innerHTML = '<b>کمبو ×' + faNum(state.multiplier) + '</b><span>' + faNum(state.count) + ' حرکت دقیق</span>';
  },
  hud(o) {
    this.set('score', faSplit(o.score));
    this.set('coins', faNum(o.coins));
    this.set('dist', faSplit(o.dist) + ' متر');
    this.set('khan-num', o.khanNum);
    this.set('khan-name', o.khanName);
    const w = Math.round(o.khanFrac * 100) + '%';
    if (this._khanW !== w) { this._khanW = w; this.el['khan-fill'].style.width = w; }
  },
  banner(khan, name, lore) {
    const b = this.el.banner;
    b.innerHTML = '<div class="b-khan">' + esc(khan) + '</div><div class="b-name">' + esc(name) + '</div>' + (lore ? '<div class="b-lore">' + esc(lore) + '</div>' : '');
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },
  toast(text) {
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = text;
    this.el.toasts.appendChild(d);
    setTimeout(() => d.remove(), 2500);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
  },
  hit() { const v = this.el.vignette; v.classList.add('hit'); clearTimeout(this._vt); this._vt = setTimeout(() => v.classList.remove('hit'), 350); },
  flash() { const f = this.el.flash; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
  powerups(list) {
    const key = list.map((p) => p.type + ':' + Math.round(p.frac * 20)).join('|');
    if (key === this._pwKey) return;
    this._pwKey = key;
    this.el.powerups.innerHTML = list.map((p) => '<div class="pw">' + PW_META[p.type].icon + '<div class="pw-body"><div class="pw-name">' + PW_META[p.type].name + '</div><div class="pw-bar"><div class="pw-fill" style="transform:scaleX(' + p.frac.toFixed(2) + ')"></div></div></div></div>').join('');
  },
  /** Trial bar: objective label, phase x/y, phase progress and the remaining time. */
  bossBar(b, game) {
    const el = this.el;
    if (!b) { if (!el['boss-bar'].classList.contains('hidden')) el['boss-bar'].classList.add('hidden'); this._bossKey = ''; return; }
    el['boss-bar'].classList.remove('hidden');
    const phase = b.def.phases[b.phaseIndex];
    const key = b.zone + ':' + b.phaseIndex + ':' + b.progress;
    if (this._bossKey !== key) {
      this._bossKey = key;
      el['boss-name'].textContent = phase.label;
      el['boss-phase'].textContent = 'فاز ' + faNum(b.phaseIndex + 1) + '/' + faNum(b.def.phases.length) + (phase.required > 1 ? ' · ' + faNum(b.progress) + '/' + faNum(phase.required) : '');
      el['boss-fill'].style.width = Math.round((b.progress / Math.max(1, phase.required)) * 100) + '%';
    }
    el['boss-timer'].style.width = Math.round(Math.max(0, b.timeLeft) / b.timeLimit * 100) + '%';
  },
  /** Heat bar of the second khan (null hides). */
  thirst(v) {
    const el = this.el['thirst-bar'];
    if (v === null || v === undefined) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const w = Math.round(v) + '%';
    if (this._thirstW !== w) { this._thirstW = w; this.el['thirst-fill'].style.width = w; }
    this.el['thirst-label'].textContent = v > 60 ? 'سیراب' : v > 30 ? 'تشنه' : 'در آستانهٔ بی‌آبی!';
    el.classList.toggle('danger', v <= 30);
  },
  windowPrompt(kind) { const el = this.el['window-prompt']; if (!kind) { el.classList.add('hidden'); return; } el.querySelector('span').textContent = { counter: 'ضدحمله — لمس کن یا F', finale: 'ضربهٔ نهایی — لمس کن یا F', aid: 'یاری رخش — لمس کن یا F', capture: 'پرتاب کمند — لمس کن یا F' }[kind] || 'لمس کن یا F'; el.classList.remove('hidden'); },
  laneHint(lane) { const i = this.el['lane-hints'].querySelector('i[data-lane="' + lane + '"]'); if (!i) return; this.el['lane-hints'].querySelectorAll('i').forEach((x) => x.classList.remove('on')); void i.offsetWidth; i.classList.add('on'); },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
