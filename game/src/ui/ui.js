// DOM UI: HUD, screens (menu / mode / map / pause / over / meta), toasts, banners, daily reward, blessing choice.
import { faNum, faSplit, setDigitMode } from '../core/util.js';
import { BLESSINGS, RAKHSH_SKILLS, isRakhshSkillUnlocked, BOND_XP, MAX_BOND } from '../game/run-systems.js';
import { ZONES, KHAN_ORD } from '../world/zones.js';
import { ENCOUNTER_DEFS } from '../game/boss-rules.js';
import { UPGRADES, upgradeCost, JOURNEY, DAILY_POOL, ACHIEVEMENTS, claimMission, claimDaily, DAILY_REWARDS, ensureMissions, khanState, KHAN_COUNT, DEATH_CAUSES } from '../game/progression.js';
import { KHAN_CARDS, CHAR_CARDS, FACTS, BESTIARY, TREASURE, KHAN_MECHANICS } from './content.js';
import { HUD } from './hud.js';

const ICONS = {
  upgrades: '<svg viewBox="0 0 24 24"><path d="M12 3v12M8 15h8M9 19h6M5 7l7-4 7 4"/></svg>',
  missions: '<svg viewBox="0 0 24 24"><path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1z"/></svg>',
  codex: '<svg viewBox="0 0 24 24"><path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><path d="M4 8h16l-1.5 12h-13zM8 8V6a4 4 0 0 1 8 0v2"/></svg>',
  leaderboard: '<svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8M9 17h6"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/></svg>',
};
const PW_META = {
  feather: { name: 'پر سیمرغ', icon: '<svg class="pw-icon" viewBox="0 0 24 24"><path d="M12 2c3 2 5 6 5 10 0 4-2 7-5 9-3-2-5-5-5-9 0-4 2-8 5-10z" fill="#ffc93c" stroke="#ff8c00" stroke-width="1.2"/><path d="M12 4v16" stroke="#fff1b5" stroke-width="1.2"/></svg>' },
  mace: { name: 'گرز گاوسر', icon: '<svg class="pw-icon" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4.5" fill="#d9dde5" stroke="#6a7080" stroke-width="1.2"/><path d="M8 4l-3-2M16 4l3-2" stroke="#6a7080" stroke-width="1.6" stroke-linecap="round"/><path d="M12 11v11" stroke="#7a4a22" stroke-width="2" stroke-linecap="round"/></svg>' },
  cup: { name: 'جام جم', icon: '<svg class="pw-icon" viewBox="0 0 24 24"><path d="M5 3h14c0 5-2.5 8-7 8s-7-3-7-8z" fill="#f0c24c" stroke="#9a6a12" stroke-width="1.2"/><path d="M12 11v6M8 21h8M9 17h6" stroke="#9a6a12" stroke-width="1.6" stroke-linecap="round"/></svg>' },
};
const IC = {
  coin: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#e9b949" stroke="#9a6a12" stroke-width="1.6"/><path d="M12 5l1.8 3.6 4-.9-2.2 3.3 2.2 3.3-4-.9L12 19l-1.8-3.6-4 .9 2.2-3.3L6.2 9.7l4 .9z" fill="#9a6a12"/></svg>',
  gem: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 2l7 7-7 13L5 9z" fill="#7be0ff" stroke="#2a8aa8" stroke-width="1.4"/><path d="M5 9h14M12 2l-3 7 3 13 3-13z" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width="1"/></svg>',
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SCREENS = ['screen-menu', 'screen-mode', 'screen-map', 'screen-pause', 'screen-over'];

export const UI = {
  el: {},
  bestiaryName(key) { return BESTIARY[key]?.name || key; },
  init(game) {
    this.game = game;
    const ids = ['screen-menu', 'screen-mode', 'screen-map', 'map-grid', 'map-detail', 'map-progress', 'screen-pause', 'screen-over', 'screen-meta', 'modal-daily', 'menu-best', 'menu-khan', 'menu-wins', 'menu-rakhsh-bond', 'btn-rakhsh', 'menu-coins', 'menu-gems', 'account-label', 'over-title', 'over-sub', 'over-stats', 'over-tip', 'over-detail', 'over-next', 'pause-stats', 'over-fact', 'over-done', 'over-revive', 'over-ornament', 'meta-title', 'meta-body', 'meta-coins', 'meta-gems', 'blessing-modal', 'blessing-options', 'blessing-held', 'blessing-heading', 'blessing-sub', 'btn-blessing-back', 'mode-campaign-desc', 'mode-campaign-meta', 'mode-endless-meta', 'btn-start', 'btn-again', 'btn-menu', 'btn-menu2', 'btn-resume', 'btn-restart', 'btn-account', 'btn-revive-ad', 'btn-revive-gems', 'btn-claim', 'btn-daily-close', 'daily-grid', 'daily-streak', 'btn-mode-campaign', 'btn-mode-endless', 'btn-mode-close', 'btn-map-close'];
    ids.forEach((id) => { this.el[id] = document.getElementById(id); });
    delete this.el['over-fact'];
    const click = (id, fn) => this.el[id].addEventListener('click', (e) => { e.stopPropagation(); game.audio.ensure(); game.audio.play('click'); fn(); });
    click('btn-start', () => this.showMode());
    click('btn-mode-campaign', () => game.startRun('campaign', this.nextCampaignKhan()));
    click('btn-mode-endless', () => game.startRun('endless'));
    click('btn-mode-close', () => this.showScreen('menu'));
    click('btn-map-close', () => { this.showScreen('menu'); this.refreshMeta(); });
    click('btn-blessing-back', () => game.cancelBlessing());
    click('btn-again', () => game.startRun());
    click('btn-menu', () => game.toMenu());
    click('btn-menu2', () => game.toMenu());
    click('btn-resume', () => game.resume());
    click('btn-restart', () => game.startRun());
    click('btn-account', () => this.openMeta('account'));
    click('btn-rakhsh', () => this.openMeta('rakhsh'));
    click('btn-revive-ad', async () => { this.el['btn-revive-ad'].textContent = 'در حال پخش ویدیو…'; const ok = await game.platform.showRewarded(); if (ok) game.reviveRun('ad'); else { this.el['btn-revive-ad'].textContent = this.reviveAdLabel(); this.toast('ویدیو کامل نشد'); } });
    click('btn-revive-gems', () => { if (!game.reviveRun('gems')) this.toast('گوهر کافی نیست'); });
    click('btn-claim', () => { const r = claimDaily(game.store.data); if (r) { game.store.save(); this.toast('جایزهٔ روزانه: ' + faNum(r.coins) + ' سکه' + (r.gems ? ' و ' + faNum(r.gems) + ' گوهر' : '')); game.audio.play('power'); game.platform.event('daily_claim', { streak: r.streak }); } this.el['modal-daily'].classList.add('hidden'); this.refreshMeta(); });
    click('btn-daily-close', () => this.el['modal-daily'].classList.add('hidden'));
    this.el['blessing-options'].addEventListener('click', (e) => { const button = e.target.closest('[data-blessing]'); if (button) { game.audio.ensure(); game.audio.play('click'); game.selectBlessing(button.dataset.blessing); } });
    document.querySelectorAll('.tile').forEach((t) => {
      const k = t.dataset.open; const ico = t.querySelector('.tile-ico'); if (ico && ICONS[k] && k !== 'map') ico.outerHTML = ICONS[k];
      t.addEventListener('click', (e) => { e.stopPropagation(); game.audio.ensure(); game.audio.play('click'); this.openMeta(k); });
    });
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { game.audio.play('click'); this.el['screen-meta'].classList.add('hidden'); if (game.state === 'menu') this.refreshMeta(); }));
    HUD.init(game);
    this._last = {};
    this.applyAccessibility();
    this.showDailyIfAvailable();
  },
  reviveAdLabel() { return this.game.platform.rewardedMode === 'simulated' ? 'ادامهٔ سفر (ویدیوی آزمایشی)' : 'ادامهٔ سفر با تماشای ویدیو'; },
  /** Settings that affect the whole document: digits, text scale, flash reduction. */
  applyAccessibility() {
    const s = this.game.store.data.settings;
    setDigitMode(s.digits);
    document.body.classList.toggle('digits-en', s.digits === 'en');
    document.body.classList.toggle('text-lg', s.textScale === 1.15);
    document.body.classList.toggle('text-xl', s.textScale === 1.3);
    document.body.classList.toggle('low-flash', !!s.lowFlash);
  },
  set(id, text) { if (this._last[id] !== text) { this._last[id] = text; this.el[id].textContent = text; } },
  showScreen(name) {
    SCREENS.forEach((s) => this.el[s].classList.toggle('hidden', s !== 'screen-' + name));
    if (name !== 'meta') this.el['screen-meta'].classList.add('hidden');
    HUD.setVisible(!['menu', 'mode', 'map'].includes(name));
    if (name !== 'menu') this.el['modal-daily'].classList.add('hidden');
  },
  // ---------------- mode select & campaign map
  nextCampaignKhan() {
    const c = this.game.store.data.campaign;
    const next = c.cleared.findIndex((v) => !v);
    return next >= 0 && next < c.unlocked ? next : Math.min(KHAN_COUNT - 1, c.unlocked - 1);
  },
  showMode() {
    const d = this.game.store.data, c = d.campaign;
    const cleared = c.cleared.filter(Boolean).length;
    const next = this.nextCampaignKhan();
    this.el['mode-campaign-desc'].textContent = cleared === 0 ? 'هفت خان پیاپی؛ هر خان آزمونی دارد و از همان‌جا که مانده‌ای ادامه می‌دهی.' : 'از خان ' + KHAN_ORD[next] + ' ادامه بده؛ ' + faNum(cleared) + ' خان از ' + faNum(KHAN_COUNT) + ' فتح شده.';
    this.el['mode-campaign-meta'].textContent = cleared === KHAN_COUNT ? '✓ کمپین کامل شد — می‌توانی دوباره سفر کنی' : 'آزمون‌ها: ' + faNum(KHAN_COUNT - cleared) + ' خان باقی‌مانده';
    this.el['mode-endless-meta'].textContent = 'بهترین امتیاز بی‌پایان: ' + faSplit(d.records.best);
    this.showScreen('mode');
  },
  openMap() {
    const d = this.game.store.data, c = d.campaign;
    const sel = this._mapSel ?? this.nextCampaignKhan();
    this._mapSel = Math.min(sel, c.unlocked - 1);
    this.el['map-progress'].textContent = faNum(c.cleared.filter(Boolean)) + ' / ' + faNum(KHAN_COUNT) + ' خان فتح‌شده';
    this.el['map-grid'].innerHTML = ZONES.map((z, i) => {
      const st = khanState(d, i);
      return '<button class="map-tile ' + st + (i === this._mapSel ? ' selected' : '') + '" data-khan="' + i + '"><div class="mt-num">خان ' + KHAN_ORD[i] + '</div><div class="mt-name">' + (st === 'locked' ? '🔒 قفل' : z.name) + '</div><div class="mt-state">' + ({ cleared: '✓ فتح شد', open: '● گشوده — آمادهٔ سفر', locked: 'با فتح خان پیشین گشوده می‌شود' })[st] + '</div><div class="mt-mechanic">' + (st === 'locked' ? '?' : KHAN_MECHANICS[i]) + '</div></button>';
    }).join('');
    this.el['map-grid'].querySelectorAll('[data-khan]').forEach((b) => b.addEventListener('click', () => { this._mapSel = +b.dataset.khan; this.game.audio.play('click'); this.openMap(); }));
    const i = this._mapSel, st = khanState(d, i), card = KHAN_CARDS[i];
    this.el['map-detail'].innerHTML = st === 'locked'
      ? '<div class="md-lore">برای گشودن این خان، آزمون خان ' + KHAN_ORD[i - 1] + ' را بگذران.</div>'
      : '<div><b>' + esc(ZONES[i].title) + '</b> — آزمون: ' + esc(ENCOUNTER_DEFS[i].name) + '</div><div class="md-lore">' + esc(card.summary.slice(0, 140)) + '…</div><div class="md-lore"><b>مکانیک:</b> ' + esc(KHAN_MECHANICS[i]) + '</div><div class="md-lore"><b>شرط فتح:</b> ' + esc(ENCOUNTER_DEFS[i].phases.map((p) => p.label).join(' ← ')) + '</div><button class="btn primary" id="btn-map-start">سفر از خان ' + KHAN_ORD[i] + '</button>';
    const start = document.getElementById('btn-map-start');
    if (start) start.addEventListener('click', () => { this.game.audio.play('click'); this.game.startRun('campaign', i); });
    this.showScreen('map');
  },
  // ---------------- blessing choice
  showBlessingChoice(ids, o = {}) {
    const choices = ids.map((id) => BLESSINGS.find((item) => item.id === id)).filter(Boolean);
    const mid = !!o.midRun;
    this.el['blessing-heading'].textContent = mid ? 'خان فتح شد — برکتی برای ادامهٔ راه برگزین' : 'برکت این سفر را برگزین';
    this.el['blessing-sub'].textContent = mid ? 'این نیرو از اینجا تا پایان سفر همراه توست.' : 'این نیروی موقت تا پایان همین سفر همراه توست.';
    this.el['btn-blessing-back'].classList.toggle('hidden', mid);
    const held = this.game.blessings.map((id) => BLESSINGS.find((b) => b.id === id)?.name || id);
    this.el['blessing-held'].classList.toggle('hidden', !held.length);
    this.el['blessing-held'].innerHTML = held.map((n) => '<span>' + esc(n) + '</span>').join('');
    this.el['blessing-options'].innerHTML = choices.map((item) =>
      '<button class="blessing-card" type="button" data-blessing="' + esc(item.id) + '"><span class="blessing-icon">' + esc(item.icon) + '</span><span class="blessing-title">' + esc(item.name) + '</span><span class="blessing-desc">' + esc(item.description) + '</span><span class="blessing-choose">انتخاب این برکت</span></button>'
    ).join('');
    this.el['blessing-modal'].classList.remove('hidden');
    if (mid) HUD.setVisible(false);
  },
  hideBlessingChoice() { this.el['blessing-modal'].classList.add('hidden'); if (this.game.state === 'running') HUD.setVisible(true); },
  // in-run HUD lives in hud.js (kept as aliases during the migration)
  combo: (st) => HUD.combo(st), hud: (o) => HUD.hud(o), banner: (k, n, l) => HUD.banner(k, n, l), toast: (t) => HUD.toast(t),
  hit: () => HUD.hit(), flash: () => HUD.flash(), powerups: (l) => HUD.powerups(l), bossBar: (b, g) => HUD.bossBar(b, g), thirst: (v) => HUD.thirst(v),
  windowPrompt: (k) => HUD.windowPrompt(k), laneHint: (l) => HUD.laneHint(l),
  stats(el, s) {
    el.innerHTML =
      '<div>امتیاز<b>' + faSplit(s.score) + '</b></div>' +
      '<div class="' + (s.newBest ? 'new-best' : '') + '">بهترین امتیاز<b>' + faSplit(s.best) + '</b></div>' +
      '<div>سکه‌ها<b>' + faNum(s.coins) + '</b></div>' +
      '<div>مسافت<b>' + faSplit(s.dist) + ' متر</b></div>';
  },
  showPause() { this.stats(this.el['pause-stats'], { score: this.game.score(), best: this.game.store.data.records.best, coins: this.game.coinsRun, dist: Math.floor(this.game.dist) }); },
  over(s) {
    const g = this.game;
    this.stats(this.el['over-stats'], { score: s.score ?? g.score(), best: s.best ?? g.store.data.records.best, coins: s.coins ?? g.coinsRun, dist: s.dist ?? Math.floor(g.dist), newBest: !!s.newBest });
    const zi = Math.max(0, Math.min(6, (s.khan ?? 0)));
    const cause = s.won || s.completed ? null : (DEATH_CAUSES[s.cause] || DEATH_CAUSES.obstacle);
    if (s.reviveOnly) {
      this.el['over-title'].textContent = cause ? cause.title : 'سفر به پایان رسید';
      this.el['over-sub'].textContent = 'یک فرصت برای ادامهٔ سفر داری';
      this.el['over-ornament'].textContent = '✦';
      this.el['over-tip'].classList.add('hidden'); this.el['over-detail'].classList.add('hidden'); this.el['over-next'].classList.add('hidden'); this.el['over-done'].innerHTML = '';
      this.el['over-revive'].classList.remove('hidden');
      this.el['btn-revive-ad'].classList.toggle('hidden', !g.platform.hasRewarded());
      this.el['btn-revive-ad'].textContent = this.reviveAdLabel();
      this.showScreen('over');
      return;
    }
    this.el['over-revive'].classList.toggle('hidden', !s.canRevive);
    if (s.won || s.completed) {
      this.el['over-title'].textContent = s.completed ? 'مازندران آزاد شد — هفت‌خان فتح شد!' : 'مازندران آزاد شد!';
      this.el['over-ornament'].textContent = '☀';
      this.el['over-sub'].textContent = s.completed ? 'کی‌کاووس بینا شد. کمپین کامل شد؛ حالت بی‌پایان و رکوردها منتظر توست.' : 'کی‌کاووس بینا شد — سفر ادامه دارد';
      this.el['over-tip'].classList.add('hidden');
    } else {
      this.el['over-title'].textContent = cause.title;
      this.el['over-ornament'].textContent = '✦';
      this.el['over-sub'].textContent = (s.newBest ? 'رکورد تازه! ' : '') + 'تا ' + ('خان ' + KHAN_ORD[zi]) + ' رفتی' + (s.mode === 'campaign' ? '' : ' — دور ' + faNum((g.lap || 0) + 1));
      this.el['over-tip'].innerHTML = '<b>چه چیزی را دفعهٔ بعد بهتر کنم؟</b>' + esc(cause.tip);
      this.el['over-tip'].classList.remove('hidden');
    }
    const a = s.actions || { jumps: 0, ducks: 0, dodges: 0, counters: 0, perfects: 0 };
    this.el['over-detail'].innerHTML =
      '<div>بهترین کمبو<b>' + faNum(s.bestCombo || 0) + '</b></div><div>پرش<b>' + faNum(a.jumps) + '</b></div><div>خم‌شدن<b>' + faNum(a.ducks) + '</b></div>' +
      '<div>جاخالی<b>' + faNum(a.dodges) + '</b></div><div>ضربهٔ دقیق<b>' + faNum(a.counters) + '</b></div><div>حرکت‌های دقیق<b>' + faNum(a.perfects) + '</b></div>' +
      (s.blessings && s.blessings.length ? '<div class="wide">برکت‌های سفر: ' + esc(s.blessings.join('، ')) + '</div>' : '') +
      (s.mode === 'campaign' ? '<div class="wide">خان‌های فتح‌شده در این سفر: ' + faNum((s.cleared || []).filter(Boolean).length) + ' از ' + faNum(KHAN_COUNT) + '</div>' : '') +
      '<div class="wide note">Seed سفر: ' + esc(String(s.seed || '')) + '</div>';
    this.el['over-detail'].classList.remove('hidden');
    this.el['over-done'].innerHTML = (s.done || []).map((d) => '<div class="done">📜 ' + esc(d.def.text) + ' <span class="tag">' + faNum(d.def.reward) + ' سکه</span></div>').join('') +
      (s.achievements || []).map((a2) => '<div class="done">🏆 ' + esc(a2.name) + ' <span class="tag">' + faNum(a2.gems) + ' گوهر</span></div>').join('');
    const f = FACTS[Math.floor(Math.random() * FACTS.length)];
    this.el['over-done'].insertAdjacentHTML('beforeend', '<div class="fact"><b>آیا می‌دانستید؟</b>' + esc(f) + '</div>');
    if (s.next) { this.el['over-next'].innerHTML = '<b>هدف بعدی</b>' + esc(s.next.text); this.el['over-next'].classList.remove('hidden'); } else this.el['over-next'].classList.add('hidden');
    this.showScreen('over');
    this.refreshMeta();
  },
  refreshMeta() {
    const d = this.game.store.data;
    this.el['menu-best'].textContent = faSplit(d.records.best);
    this.el['menu-khan'].textContent = d.records.khanBest ? 'خان ' + KHAN_ORD[(d.records.khanBest - 1) % 7] : '—';
    this.el['menu-wins'].textContent = faNum(d.records.victories);
    if (this.el['menu-rakhsh-bond']) this.el['menu-rakhsh-bond'].textContent = faNum(d.rakhsh?.bond || 0) + ' / ' + faNum(MAX_BOND);
    this.el['menu-coins'].textContent = faNum(d.wallet.coins);
    this.el['menu-gems'].textContent = faNum(d.wallet.gems);
    this.el['account-label'].textContent = this.game.api?.user?.name || this.game.platform?.api?.user?.name || 'مهمان';
    ensureMissions(d);
    const claimable = d.missions.daily.some((m) => { const def = DAILY_POOL.find((x) => x.id === m.id); return def && !m.claimed && m.p >= def.target; }) || (() => { const j = d.missions.journey[d.missions.journey.length - 1]; const def = JOURNEY[j.idx]; return def && !j.claimed && j.p >= def.target; })();
    document.getElementById('badge-missions').classList.toggle('on', !!claimable);
    const upgradable = Object.keys(UPGRADES).some((k) => { const c = upgradeCost(d, k); return c && d.wallet.coins >= c; });
    document.getElementById('badge-upgrades').classList.toggle('on', upgradable);
  },

  // ---------------- meta screens ----------------
  openMeta(kind) {
    const d = this.game.store.data;
    if (kind === 'map') { this.openMap(); return; }
    const titles = { rakhsh: 'رخش — پیوند و توانایی‌ها', upgrades: 'رستم‌نامه — نیروهای رستم', missions: 'مأموریت‌ها', codex: 'شاهنامه‌نامه', shop: 'فروشگاه', leaderboard: 'جدول امتیازها', settings: 'تنظیمات', account: 'حساب کاربری' };
    this.el['meta-title'].textContent = titles[kind];
    this.el['meta-coins'].textContent = faNum(d.wallet.coins);
    this.el['meta-gems'].textContent = faNum(d.wallet.gems);
    const body = this.el['meta-body'];
    const g = this.game;
    if (kind === 'rakhsh') {
      const bond = d.rakhsh?.bond || 0, xp = d.rakhsh?.xp || 0;
      const activeSkill = d.rakhsh?.activeSkill || 'warning';
      const next = Math.min(MAX_BOND, bond + 1), cur = BOND_XP[bond], need = BOND_XP[next] ?? BOND_XP[MAX_BOND];
      const frac = bond >= MAX_BOND ? 1 : (xp - cur) / Math.max(1, need - cur);
      body.innerHTML = '<div class="rakhsh-bond-panel"><div class="rakhsh-emblem">🐎</div><div><div class="c-title">پیوند رستم و رخش — سطح ' + faNum(bond) + ' از ' + faNum(MAX_BOND) + '</div><div class="c-desc">' + (bond >= MAX_BOND ? 'رخش و رستم یکدل شده‌اند.' : 'تا سطح بعد: ' + faNum(Math.ceil(need - xp)) + ' پیوند') + ' — با فتح آزمون خان‌ها (بی‌برخورد: بیشتر) افزایش می‌یابد و با غیبت روزانه کم نمی‌شود.</div><div class="bar gold"><i style="width:' + Math.round(frac * 100) + '%"></i></div></div></div><div class="subtitle" style="margin:14px 0 8px">توانایی همراه در سفر — یکی را برگزین</div>' + RAKHSH_SKILLS.map((skill) => {
        const unlocked = isRakhshSkillUnlocked(skill.id, bond);
        const selected = activeSkill === skill.id;
        return '<div class="card ' + (unlocked ? '' : 'locked') + '"><div class="c-ico">🐎</div><div class="c-body"><div class="c-title">' + esc(skill.name) + '</div><div class="c-desc">' + esc(skill.description) + '</div>' + (unlocked ? '' : '<div class="tag">گشایش در پیوند ' + faNum(skill.unlockBond) + '</div>') + '</div><button class="btn ' + (selected ? 'secondary' : 'primary') + '" data-rakhsh-skill="' + esc(skill.id) + '" ' + (!unlocked || selected ? 'disabled' : '') + '>' + (selected ? 'انتخاب‌شده' : unlocked ? 'انتخاب' : 'قفل') + '</button></div>';
      }).join('') + '<div class="note">توانایی انتخاب‌شده از آغاز هر سفر فعال می‌شود و با برکت‌های سفر ترکیب می‌شود.</div>';
      body.querySelectorAll('[data-rakhsh-skill]').forEach((button) => button.addEventListener('click', () => {
        const id = button.dataset.rakhshSkill;
        if (!isRakhshSkillUnlocked(id, bond)) return;
        d.rakhsh.activeSkill = id; g.store.save(); g.audio.play('power'); this.toast('توانایی رخش تغییر کرد'); g.platform.event('rakhsh_skill_select', { skill: id }); this.openMeta('rakhsh');
      }));
    } else if (kind === 'upgrades') {
      body.innerHTML = Object.entries(UPGRADES).map(([k, u]) => {
        const lv = d.upgrades[k], cost = upgradeCost(d, k), maxed = cost === null;
        return '<div class="card"><div class="c-ico">' + ICONS.upgrades + '</div><div class="c-body"><div class="c-title">' + u.name + '</div><div class="c-desc">' + u.desc + '</div><div class="c-lv">' + Array.from({ length: u.max }, (_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div></div><button class="btn ' + (maxed ? 'secondary' : 'primary') + '" data-up="' + k + '" ' + (maxed || d.wallet.coins < cost ? 'disabled' : '') + '>' + (maxed ? 'کامل' : faNum(cost) + ' ' + IC.coin) + '</button></div>';
      }).join('');
      body.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.up, cost = upgradeCost(d, k); if (!cost || d.wallet.coins < cost) return;
        d.wallet.coins -= cost; d.upgrades[k]++; g.store.save(); g.audio.play('power'); g.platform.event('purchase_upgrade', { id: k, level: d.upgrades[k] }); this.openMeta('upgrades'); this.refreshMeta();
      }));
    } else if (kind === 'missions') {
      ensureMissions(d);
      const daily = d.missions.daily.map((m, i) => { const def = DAILY_POOL.find((x) => x.id === m.id); return def ? this.missionCard(def.text, m.p, def.target, def.reward, m.claimed, 'daily', i) : ''; }).join('');
      const j = d.missions.journey[d.missions.journey.length - 1]; const jd = j ? JOURNEY[j.idx] : null;
      const journey = jd ? this.missionCard(jd.text, j.p, jd.target, jd.reward, j.claimed, 'journey', 0, true) : '<div class="note">همهٔ مأموریت‌های سفرنامه کامل شد!</div>';
      body.innerHTML = '<div class="subtitle">روزانه — ' + faNum(d.missions.daily.length) + ' مأموریت</div>' + daily + '<div class="subtitle" style="margin-top:14px">سفرنامه — گام ' + faNum(Math.min((j?.idx ?? 0) + 1, JOURNEY.length)) + ' از ' + faNum(JOURNEY.length) + '</div>' + journey;
      body.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', () => { const r = claimMission(d, b.dataset.claim, +b.dataset.idx); if (r) { g.store.save(); g.audio.play('power'); this.toast('+' + faNum(r) + ' سکه'); g.platform.event('mission_claim', { kind: b.dataset.claim }); this.openMeta('missions'); } }));
    } else if (kind === 'codex') {
      const tabs = '<div class="tabs"><button class="tab on" data-tab="khans">هفت‌خان</button><button class="tab" data-tab="chars">داستان‌داران</button><button class="tab" data-tab="beasts">Bestiary</button><button class="tab" data-tab="treasure">گنجینه</button></div>';
      const khans = '<div class="codex-grid">' + KHAN_CARDS.map((c, i) => { const un = d.codex[i]; return '<div class="codex-card ' + (un ? '' : 'locked') + '" data-card="' + i + '"><div class="cc-num">' + c.title + '</div><div class="cc-name">' + (un ? c.name : '🔒 قفل') + '</div><div class="cc-lore">' + (un ? c.summary.slice(0, 70) + '…' : 'برای گشودن، به این خان برس') + '</div></div>'; }).join('') + '</div>';
      const chars = CHAR_CARDS.map((c) => '<div class="codex-detail" style="margin-top:6px"><h3>' + c.name + '</h3>' + c.text + '</div>').join('');
      const beasts = '<div class="bestiary-grid">' + Object.entries(BESTIARY).map(([k, b]) => { const un = !!d.bestiary[k]; return '<div class="beast ' + (un ? '' : 'locked') + '"><div class="b-ico">' + (un ? b.icon : '❓') + '</div><div class="b-name">' + (un ? b.name : 'ناشناخته') + '</div>' + (un ? '<div class="b-row">' + b.desc + '</div><div class="b-row"><b>الگوی حمله:</b> ' + b.attack + '</div><div class="b-row"><b>نقطهٔ ضعف:</b> ' + b.weakness + '</div><div class="b-row"><b>خان:</b> ' + b.khan + '</div>' : '<div class="b-row">با رسیدن به آزمونش آشکار می‌شود.</div>') + '</div>'; }).join('') + '</div>';
      const treasure = '<div class="treasure-list">' + TREASURE.map((t) => { const own = d.treasure.includes(t.id); return '<div class="rel ' + (own ? '' : 'locked') + '">' + (own ? t.icon + ' <b>' + t.name + '</b><br>' + t.desc : '🔒 ' + t.hint) + '</div>'; }).join('') + '</div>';
      const render = (tab) => {
        body.innerHTML = tabs + (tab === 'khans' ? khans : tab === 'chars' ? chars : tab === 'beasts' ? beasts : treasure);
        body.querySelectorAll('[data-tab]').forEach((t) => t.addEventListener('click', () => { body.querySelectorAll('[data-tab]').forEach((x) => x.classList.remove('on')); t.classList.add('on'); render(t.dataset.tab); }));
        if (tab === 'khans') body.querySelectorAll('[data-card]').forEach((el) => el.addEventListener('click', () => {
          const c = KHAN_CARDS[+el.dataset.card]; if (!d.codex[+el.dataset.card]) return;
          body.innerHTML = '<button class="btn secondary" data-back>بازگشت</button><div class="codex-detail"><div class="cc-num">' + c.title + '</div><h3>' + c.name + '</h3><p>' + c.summary + '</p>' + (c.verse ? '<div class="verse">' + c.verse + '<br>' + (c.verse2 || '') + '</div>' : '') + '<p><b>صحنه:</b> ' + c.setting + '</p><p><b>خطرِ خان:</b> ' + c.hazard + '</p><p><b>مکانیک در بازی (اقتباس):</b> ' + KHAN_MECHANICS[+el.dataset.card] + '</p><p class="note">روایت برگرفته از شاهنامهٔ فردوسی — <a href="' + c.source + '" target="_blank" rel="noopener" style="color:var(--teal)">متن در گنجور</a>. مکانیک‌های بازی اقتباس‌اند، نه متن شاهنامه.</p></div>';
          body.querySelector('[data-back]').addEventListener('click', () => this.openMeta('codex'));
        }));
      };
      render(this._codexTab || 'khans');
    } else if (kind === 'shop') {
      const skins = [['classic', 'رستمِ پلنگینه', 'جامهٔ ببر بیان — نمای همیشگی', 0], ['gold', 'رستمِ زرین', 'جامهٔ زرین با نقشِ خورشید', 25], ['simorgh', 'رستمِ سیمرغ', 'جامهٔ فیروزه‌ای به یادِ پرِ سیمرغ', 40]];
      body.innerHTML = '<div class="subtitle">سکه‌ها (خرید درون‌برنامه‌ای — تومان)</div><div class="shop-grid" id="shop-coins"><div class="note">در حال دریافت محصولات…</div></div><div class="subtitle" style="margin-top:14px">جامه‌ها — فقط تزئینی؛ هیچ مزیت رقابتی ندارند</div><div class="shop-grid">' + skins.map(([id, n, ds, price]) => { const owned = d.skins.owned.includes(id); return '<div class="shop-item"><div class="s-name">' + n + '</div><div class="s-price" style="min-height:32px">' + ds + '</div><button class="btn ' + (owned ? 'secondary' : 'primary') + '" data-skin="' + id + '">' + (owned ? (d.skins.active === id ? 'پوشیده' : 'بپوش') : faNum(price) + '' + IC.gem + '') + '</button></div>'; }).join('') + '</div><div class="note">پرداخت در این نسخه بدون اتصال به فروشگاه فعال نیست؛ گوهر را با دستاوردها و جایزهٔ روزانه بگیر.</div>';
      body.querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.skin; const price = skins.find((s) => s[0] === id)[3];
        if (!d.skins.owned.includes(id)) { if (d.wallet.gems < price) { this.toast('گوهر کافی نیست'); return; } d.wallet.gems -= price; d.skins.owned.push(id); g.platform.event('purchase_cosmetic', { id, price }); }
        d.skins.active = id; g.store.save(); g.applySkin(); g.audio.play('power'); this.openMeta('shop');
      }));
      g.platform.api.products().then((ps) => {
        const box = document.getElementById('shop-coins'); if (!box) return;
        if (!ps || !ps.length) { box.innerHTML = '<div class="note">فهرست محصولات در دسترس نیست (آفلاین). سکه‌ها را با بازی و مأموریت‌ها بگیرید.</div>'; return; }
        box.innerHTML = ps.map((p) => '<div class="shop-item"><div class="s-ico">' + (p.kind === 'gems' ? IC.gem : IC.coin) + '</div><div class="s-name">' + esc(p.title) + '</div><div class="s-price">' + faSplit(p.price_toman) + ' تومان</div><button class="btn primary" data-buy="' + p.sku + '">خرید</button></div>').join('');
        box.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; const r = await g.platform.purchase(b.dataset.buy); if (r.ok) this.toast('خرید انجام شد'); else if (r.url) location.href = r.url; else this.toast(r.error || 'خرید انجام نشد'); b.disabled = false; }));
      });
    } else if (kind === 'leaderboard') {
      body.innerHTML = '<div class="tabs"><button class="tab on" data-scope="weekly">هفتگی</button><button class="tab" data-scope="all">همه‌ازمان</button></div><div class="leaderboard"><table><tbody id="lb-body"><tr><td colspan="3" class="note">در حال دریافت…</td></tr></tbody></table></div><div class="subtitle" style="margin-top:12px">بهترین‌های من</div><div class="stats"><div>بهترین امتیاز<b>' + faSplit(d.records.best) + '</b></div><div>بهترین مسافت<b>' + faSplit(d.records.bestDist) + ' متر</b></div><div>کل سکه‌ها<b>' + faSplit(d.records.totalCoins) + '</b></div><div>پیروزی‌ها<b>' + faNum(d.records.victories) + '</b></div></div><div class="subtitle" style="margin-top:12px">دستاوردها — ' + faNum(Object.keys(d.achievements).length) + ' از ' + faNum(ACHIEVEMENTS.length) + '</div>' + ACHIEVEMENTS.map((a) => '<div class="card ' + (d.achievements[a.id] ? '' : 'locked') + '"><div class="c-ico">' + ICONS.leaderboard + '</div><div class="c-body"><div class="c-title">' + a.name + '</div><div class="c-desc">' + a.desc + '</div></div><span class="tag">' + faNum(a.gems) + '' + IC.gem + '</span></div>').join('');
      const load = async (scope) => { const r = await g.platform.api.leaderboard(scope); const tb = document.getElementById('lb-body'); if (!tb) return; if (!r || !r.rows) { tb.innerHTML = '<tr><td colspan="3" class="note">جدول در دسترس نیست (آفلاین یا بدون حساب).</td></tr>'; return; } tb.innerHTML = r.rows.map((row) => '<tr class="' + (g.platform.api.user && row.user_id === g.platform.api.user.id ? 'me' : '') + '"><td class="rank">' + faNum(row.rank) + '</td><td>' + esc(row.name) + '</td><td class="score">' + faSplit(row.score) + '</td></tr>').join(''); };
      load('weekly');
      body.querySelectorAll('[data-scope]').forEach((t) => t.addEventListener('click', () => { body.querySelectorAll('[data-scope]').forEach((x) => x.classList.remove('on')); t.classList.add('on'); load(t.dataset.scope); }));
    } else if (kind === 'settings') {
      const s = d.settings;
      const sw = (key, label) => '<div class="setting"><span>' + label + '</span><div class="switch ' + (s[key] ? 'on' : '') + '" data-sw="' + key + '"></div></div>';
      const seg = (key, label, opts) => '<div class="setting"><span>' + label + '</span><select data-sel="' + key + '">' + opts.map(([v, t]) => '<option value="' + v + '"' + (String(s[key]) === String(v) ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>';
      body.innerHTML = '<div class="subtitle">دسترس‌پذیری</div>' + sw('reducedMotion', 'کاهش حرکت (برای حساسیت به سرگیجه)') + sw('shake', 'لرزش دوربین') + sw('dynFov', 'زاویهٔ دیدِ پویا') + sw('lowFlash', 'کاهش فلش و سوسو') +
        seg('digits', 'ارقام', [['fa', 'فارسی (۰۱۲۳)'], ['en', 'لاتین (0123)']]) + seg('textScale', 'اندازهٔ متن', [[1, 'عادی'], [1.15, 'بزرگ'], [1.3, 'خیلی بزرگ']]) +
        '<div class="subtitle" style="margin-top:12px">کنترل</div>' + sw('haptics', 'لرزش گوشی') + sw('tapJump', 'پرش با لمس (بیرون از آزمون‌ها)') + seg('swipeSens', 'حساسیت سوایپ', [['high', 'زیاد'], ['normal', 'معمولی'], ['low', 'کم']]) +
        '<div class="subtitle" style="margin-top:12px">صدا</div>' +
        '<div class="setting"><span>موسیقی</span><input type="range" min="0" max="1" step="0.05" value="' + s.music + '" data-r="music"></div>' +
        '<div class="setting"><span>جلوه‌های صوتی</span><input type="range" min="0" max="1" step="0.05" value="' + s.sfx + '" data-r="sfx"></div>' +
        '<div class="subtitle" style="margin-top:12px">گرافیک</div>' +
        '<div class="setting"><span>کیفیت گرافیک</span><select data-q><option value="auto"' + (s.quality === 'auto' ? ' selected' : '') + '>خودکار</option><option value="low"' + (s.quality === 'low' ? ' selected' : '') + '>کم</option><option value="medium"' + (s.quality === 'medium' ? ' selected' : '') + '>متوسط</option><option value="high"' + (s.quality === 'high' ? ' selected' : '') + '>بالا</option></select></div>' +
        '<div class="note">تغییر کیفیت گرافیک از اجرای بعدی اعمال می‌شود.</div>';
      body.querySelectorAll('[data-sw]').forEach((el) => el.addEventListener('click', () => { const k = el.dataset.sw; s[k] = !s[k]; el.classList.toggle('on', s[k]); g.store.save(); if (k === 'reducedMotion') g.reducedMotion = s.reducedMotion; this.applyAccessibility(); g.audio.play('click'); }));
      body.querySelectorAll('[data-sel]').forEach((el) => el.addEventListener('change', () => { const k = el.dataset.sel; s[k] = k === 'textScale' ? +el.value : el.value; g.store.save(); this.applyAccessibility(); this.openMeta('settings'); }));
      body.querySelectorAll('[data-r]').forEach((el) => el.addEventListener('input', () => { s[el.dataset.r] = +el.value; g.store.save(); g.audio.setVolumes(s.music, s.sfx); }));
      body.querySelector('[data-q]').addEventListener('change', (ev) => { s.quality = ev.target.value; g.store.save(); });
    } else if (kind === 'account') {
      const api = g.platform.api;
      if (api.loggedIn) {
        body.innerHTML = '<div class="card"><div class="c-body"><div class="c-title">' + esc(api.user.name || 'بازیکن') + '</div><div class="c-desc">' + esc(api.user.phone || '') + ' · ' + (api.user.gems ?? '') + ' گوهر در حساب</div></div></div><div class="note">پیشرفت شما به‌صورت خودکار با ابر هم‌گام می‌شود.</div><button class="btn primary" id="btn-sync">هم‌گام‌سازی دستی</button><button class="btn danger" id="btn-logout">خروج از حساب</button>';
        body.querySelector('#btn-sync').addEventListener('click', async () => {
          const remote = await api.pullSave(); const local = d.cloud.updatedAt || 0; const remoteT = remote && remote.save && remote.save.cloud ? remote.save.cloud.updatedAt || 0 : 0;
          if (remote && remote.save && remoteT > local) { Object.assign(d, remote.save); g.store.save(); this.toast('ذخیرهٔ ابری جدیدتر بود — بازیابی شد'); this.refreshMeta(); }
          else { const ok = await api.pushSave(d.snapshot()); this.toast(ok ? 'ذخیرهٔ ابری انجام شد' : 'هم‌گام‌سازی ناموفق بود'); }
          const me = await api.fetchProfile(); if (me && me.wallet) { let changed = false; if (me.wallet.gems > d.wallet.gems) { d.wallet.gems = me.wallet.gems; changed = true; } if (me.wallet.coins > d.wallet.coins) { d.wallet.coins = me.wallet.coins; changed = true; } if (changed) g.store.save(); }
        });
        body.querySelector('#btn-logout').addEventListener('click', () => { api.logout(); this.openMeta('account'); this.refreshMeta(); });
      } else {
        body.innerHTML = '<p class="note">با شمارهٔ موبایل وارد شوید تا پیشرفت، خریدها و امتیازهای شما در ابر ذخیره شود و در جدول امتیازها قرار بگیرید.' + (g.platform.caps && !api.base ? ' (در این نسخه سرور ابری تنظیم نشده است.)' : '') + '</p><div class="otp-row"><input id="acc-phone" type="tel" placeholder="۰۹۱۲…" maxlength="11" inputmode="numeric"><button class="btn primary" id="btn-otp" style="width:auto;margin:0">کد بگیر</button></div><div class="otp-row" id="otp-row" style="display:none;margin-top:8px"><input id="acc-code" type="text" placeholder="کد" maxlength="6" inputmode="numeric"><button class="btn primary" id="btn-verify" style="width:auto;margin:0">ورود</button></div><div class="note" id="acc-msg"></div>';
        const norm = (p) => p.replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/\D/g, '');
        body.querySelector('#btn-otp').addEventListener('click', async () => {
          const p = norm(body.querySelector('#acc-phone').value); if (!/^9\d{9}$/.test(p)) { body.querySelector('#acc-msg').textContent = 'شمارهٔ موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷)'; return; }
          try { const r = await api.requestOtp('0' + p); body.querySelector('#acc-msg').textContent = r.devCode ? 'کد (حالت آزمایش): ' + r.devCode : 'کد پیامک شد'; body.querySelector('#otp-row').style.display = 'flex'; } catch (e) { body.querySelector('#acc-msg').textContent = 'خطا: ' + e.message; }
        });
        body.querySelector('#btn-verify').addEventListener('click', async () => {
          try { const u = await api.verifyOtp('0' + norm(body.querySelector('#acc-phone').value), body.querySelector('#acc-code').value, d.player.deviceId || (d.player.deviceId = crypto.randomUUID())); g.store.save(); await api.pushSave(d.snapshot()); this.toast('خوش آمدید!'); this.openMeta('account'); this.refreshMeta(); } catch (e) { body.querySelector('#acc-msg').textContent = 'کد نادرست است'; }
        });
      }
    }
    this.el['screen-meta'].classList.remove('hidden');
    HUD.setVisible(this.game.state === 'running');
    if (this.game.state === 'running') this.game.pause();
  },
  missionCard(text, p, target, reward, claimed, kind, idx, journey) {
    const frac = Math.min(1, p / target);
    return '<div class="card ' + (claimed ? 'locked' : '') + '"><div class="c-body"><div class="c-title">' + esc(text) + '</div><div class="bar' + (journey ? ' gold' : '') + '"><i style="width:' + Math.round(frac * 100) + '%"></i></div><div class="c-desc">' + faNum(Math.min(p, target)) + ' / ' + faNum(target) + '</div></div>' + (claimed ? '<span class="tag">گرفته شد</span>' : frac >= 1 ? '<button class="btn primary" data-claim="' + kind + '" data-idx="' + idx + '">' + faNum(reward) + '' + IC.coin + '</button>' : '<span class="tag">' + faNum(reward) + '' + IC.coin + '</span>') + '</div>';
  },
  showDailyIfAvailable() {
    const d = this.game.store.data;
    const key = new Date().toDateString();
    if (d.daily.lastClaim === this.dayKey() || this._dailyShown === key) return;
    this._dailyShown = key;
    const nextStreak = d.daily.lastClaim === this.yesterdayKey() ? d.daily.streak + 1 : 1;
    this.el['daily-streak'].textContent = nextStreak > 1 ? 'روز ' + faNum(nextStreak) + ' پیاپی — امروز را از دست نده!' : 'هر روز سر بزنید؛ پاداش‌ها بیشتر می‌شوند';
    this.el['daily-grid'].innerHTML = DAILY_REWARDS.map((r, i) => '<div class="d ' + (i + 1 === nextStreak ? 'today' : i + 1 < nextStreak ? 'past' : '') + '"><span>روز ' + faNum(i + 1) + '</span><b>' + faNum(r.coins) + '' + IC.coin + '</b>' + (r.gems ? '<b>' + faNum(r.gems) + '' + IC.gem + '</b>' : '') + '</div>').join('');
    this.el['modal-daily'].classList.remove('hidden');
  },
  dayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },
  yesterdayKey() { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },
};

