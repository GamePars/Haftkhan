// Screens outside the run: splash, home, sheets, campaign map, pause, results, meta screens, daily reward,
// blessing choice, snackbar (ART_UX_BIBLE_2.2 §4). The in-run HUD lives in hud.js (HUD stream) — this file only
// calls HUD.setVisible and hands in-run toasts to the HUD so the two never double-message.
import { faNum, faSplit, setDigitMode, clamp } from '../core/util.js';
import { BLESSINGS, RAKHSH_SKILLS, isRakhshSkillUnlocked, MAX_BOND, BOND_XP } from '../game/run-systems.js';
import { ZONES, KHAN_ORD } from '../world/zones.js';
import { ENCOUNTER_DEFS } from '../game/boss-rules.js';
import { UPGRADES, upgradeCost, JOURNEY, DAILY_POOL, ACHIEVEMENTS, claimMission, claimDaily, DAILY_REWARDS, ensureMissions, khanState, KHAN_COUNT, DEATH_CAUSES } from '../game/progression.js';
import { KHAN_CARDS, CHAR_CARDS, FACTS, BESTIARY, TREASURE, KHAN_MECHANICS } from './content.js';
import { icon, BLESSING_ICON, RAKHSH_SKILL_ICON, UPGRADE_ICON, KHAN_ICON, CAUSE_ICON, NEXT_ICON, FEED_ICON } from './icons.js';
import { HUD } from './hud.js';
import { Notify } from './notify.js';
import { APP_VERSION } from '../config.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = faNum, ns = faSplit;
const pct = (f) => Math.round(clamp(f, 0, 1) * 100) + '%';
const SCREENS = ['screen-menu', 'screen-mode', 'screen-map', 'screen-pause', 'screen-over', 'screen-profile'];
const SHOW = { menu: ['screen-menu'], mode: ['screen-menu', 'screen-mode'], map: ['screen-map'], pause: ['screen-pause'], over: ['screen-over'], none: [] };
const SKINS = [
  { id: 'classic', name: 'رستمِ پلنگینه', desc: 'جامهٔ ببر بیان — نمای همیشگی', price: 0, sw: '#c98b4a' },
  { id: 'gold', name: 'رستمِ زرین', desc: 'جامهٔ زرین با نقشِ خورشید', price: 25, sw: '#ffd873' },
  { id: 'simorgh', name: 'رستمِ سیمرغ', desc: 'جامهٔ فیروزه‌ای به یادِ پرِ سیمرغ', price: 40, sw: '#7be0c8' },
];
const CHAR_ICON = ['helmet', 'horse', 'skull', 'feather', 'crown', 'lasso', 'spear'];
const FEED_MAX = 5;
const META_TITLE = { rakhsh: 'رخش', upgrades: 'رستم‌نامه', missions: 'مأموریت‌ها', codex: 'شاهنامه‌نامه', shop: 'فروشگاه', leaderboard: 'جدول امتیازها', settings: 'تنظیمات', account: 'حساب کاربری' };
const CODEx_TABS = [['khans', 'هفت‌خان'], ['chars', 'داستان‌داران'], ['beasts', 'دشمن‌نامه'], ['treasure', 'گنجینه']];

export const UI = {
  el: {},
  game: null,
  bestiaryName(key) { return BESTIARY[key]?.name || key; },

  // ------------------------------------------------------------------ boot
  init(game) {
    this.game = game;
    this.el = {};
    document.querySelectorAll('.ui[id], .ui [id]').forEach((e) => { this.el[e.id] = e; });
    this._last = {};
    this._bootT0 = performance.now();
    this.injectIcons();
    HUD.init(game);
    this.bindStatic();
    this.applyAccessibility();
    this.showDailyIfAvailable();
    // Safety net: never keep the player behind the splash if main.js does not call UI.bootDone().
    setTimeout(() => this.bootDone(), 2600);
  },
  /** Replace every [data-icon] placeholder (static markup) with its inline SVG. */
  injectIcons() {
    document.querySelectorAll('.ui [data-icon]').forEach((el) => {
      const svg = icon(el.dataset.icon);
      if (el.tagName === 'BUTTON' || el.hasAttribute('data-icon-wrap')) el.insertAdjacentHTML('afterbegin', svg);
      else el.outerHTML = svg.replace('class="ic', 'class="ic ' + (el.className || ''));
    });
  },
  /** The game is ready: fade the splash (kept ≥ 700 ms so the brand is never a flash). */
  bootDone() {
    if (this._booted) return; this._booted = true;
    const s = this.el['boot-splash']; if (!s) return;
    const fade = () => { s.classList.add('out'); setTimeout(() => s.classList.add('hidden'), 360); };
    const left = 700 - (performance.now() - (this._bootT0 || 0));
    if (left > 0) setTimeout(fade, left); else fade();
  },
  /** Settings that affect the whole document: digits, text scale (root), flash reduction, motion. */
  applyAccessibility() {
    const s = this.game.store.data.settings;
    setDigitMode(s.digits);
    const body = document.body, root = document.documentElement;
    body.classList.toggle('digits-en', s.digits === 'en');
    body.classList.toggle('text-lg', s.textScale === 1.15); root.classList.toggle('text-lg', s.textScale === 1.15);
    body.classList.toggle('text-xl', s.textScale === 1.3); root.classList.toggle('text-xl', s.textScale === 1.3);
    body.classList.toggle('low-flash', !!s.lowFlash);
    body.classList.toggle('reduced-motion', !!s.reducedMotion);
  },
  /** UI sound: prefers audio.ui() (audio stream) and falls back to the legacy cues. */
  sfx(name) {
    const a = this.game?.audio; if (!a) return;
    try { a.ensure(); if (typeof a.ui === 'function') a.ui(name); else a.play(name === 'error' ? 'fail' : name === 'success' || name === 'buy' ? 'power' : 'click'); } catch (e) { /* audio is optional */ }
  },
  /** Click binding: light haptic + UI sound, then the action. */
  tap(el, fn, sound = 'click') { el.addEventListener('click', (e) => { e.stopPropagation(); try { this.game.platform.haptic(6); } catch (err) { /* optional */ } this.sfx(sound); fn(e); }); },
  setText(id, text) { const el = this.el[id]; if (el && this._last[id] !== text) { this._last[id] = text; el.textContent = text; } },
  show(id, on) { this.el[id]?.classList.toggle('hidden', !on); },

  bindStatic() {
    const g = this.game;
    this.tap(this.el['btn-start'], () => this.showMode(), 'open');
    this.tap(this.el['btn-mode-campaign'], () => { this.sfx('open'); g.startRun('campaign', this.nextCampaignKhan()); });
    this.tap(this.el['btn-mode-endless'], () => { this.sfx('open'); g.startRun('endless'); });
    this.tap(this.el['btn-mode-close'], () => { this.closeSheets(); this.showScreen('menu'); }, 'close');
    this.tap(this.el['btn-map-close'], () => { this.showScreen('menu'); this.refreshMeta(); }, 'close');
    this.tap(this.el['btn-blessing-back'], () => g.cancelBlessing(), 'close');
    this.tap(this.el['btn-again'], () => { if (this._finale) g.startRun('campaign', 0); else g.startRun(); }, 'open');
    // «راه پیش رو» on the end-of-game screen: endless / a fresh campaign / the codex
    this.el['over-done'].addEventListener('click', (e) => { const b = e.target.closest('#over-feed-more'); if (!b) return; this.sfx('click'); this.el['over-done'].querySelectorAll('.feed-item.extra').forEach((x) => x.classList.remove('extra')); b.remove(); });
    this.el['finale-path'].addEventListener('click', (e) => { const b = e.target.closest('[data-fin]'); if (!b) return; this.sfx('open');
      if (b.dataset.fin === 'endless') g.startRun('endless'); else if (b.dataset.fin === 'again') g.startRun('campaign', 0); else this.openMeta('codex'); });
    this.tap(this.el['btn-menu'], () => g.toMenu(), 'close');
    this.tap(this.el['btn-menu2'], () => g.toMenu(), 'close');
    this.tap(this.el['btn-resume'], () => g.resume());
    this.tap(this.el['btn-restart'], () => g.startRun(), 'open');
    this.tap(this.el['btn-account'], () => { this.closeSheets(); this.openMeta('account'); }, 'open');
    this.tap(this.el['btn-rakhsh'], () => { this.closeSheets(); this.openMeta('rakhsh'); }, 'open');
    this.tap(this.el['btn-pause-settings'], () => this.openMeta('settings'), 'open');
    this.tap(this.el['btn-profile'], () => this.showProfile(), 'open');
    this.tap(this.el['btn-revive-ad'], async () => {
      this.el['revive-ad-label'].textContent = 'در حال پخش ویدیو…';
      const ok = await g.platform.showRewarded();
      if (ok) g.reviveRun('ad'); else { this.el['revive-ad-label'].textContent = this.reviveAdLabel(); this.toast('ویدیو کامل نشد', 'warn'); }
    });
    this.tap(this.el['btn-revive-gems'], () => { if (!g.reviveRun('gems')) this.toast('گوهر کافی نیست', 'warn'); });
    this.tap(this.el['btn-claim'], () => {
      const r = claimDaily(g.store.data);
      if (r) { g.store.save(); this.sfx('success'); this.toast('جایزهٔ روزانه: ' + n(r.coins) + ' سکه' + (r.gems ? ' و ' + n(r.gems) + ' گوهر' : ''), 'ok'); g.platform.event('daily_claim', { streak: r.streak }); }
      this.el['modal-daily'].classList.add('hidden'); this.refreshMeta();
    }, 'success');
    this.tap(this.el['btn-daily-close'], () => this.el['modal-daily'].classList.add('hidden'), 'close');
    // every element with data-open="kind" opens a meta screen / the map
    document.querySelectorAll('.ui [data-open]').forEach((b) => this.tap(b, () => { this.closeSheets(); this.openMeta(b.dataset.open); }, 'open'));
    // sheets close from their backdrop (the screen itself) or their close button
    ['screen-mode', 'screen-profile'].forEach((id) => this.el[id].addEventListener('click', (e) => { if (e.target === this.el[id]) { this.closeSheets(); this.showScreen('menu'); } }));
    document.querySelectorAll('.ui [data-close-sheet]').forEach((b) => this.tap(b, () => this.closeSheets(), 'close'));
    document.querySelectorAll('.ui [data-close]').forEach((b) => this.tap(b, () => { this.closeMeta(); }, 'close'));
    this.el['blessing-options'].addEventListener('click', (e) => { const b = e.target.closest('[data-blessing]'); if (b) { this.sfx('success'); g.selectBlessing(b.dataset.blessing); } });
    this.el['over-next'].addEventListener('click', () => { const k = this._nextKind; if (k) this.openNext(k); });
    // pause quick toggles
    document.querySelectorAll('.ui [data-quick]').forEach((b) => this.tap(b, () => this.quickToggle(b.dataset.quick)));
  },
  reviveAdLabel() { return this.game.platform.rewardedMode === 'simulated' ? 'ادامهٔ سفر (ویدیوی آزمایشی)' : 'ادامهٔ سفر با تماشای ویدیو'; },

  // ------------------------------------------------------------------ screen switching
  showScreen(name) {
    const show = SHOW[name] || [];
    SCREENS.forEach((s) => this.el[s].classList.toggle('hidden', !show.includes(s)));
    if (name !== 'meta') this.el['screen-meta'].classList.add('hidden');
    HUD.setVisible(!['menu', 'mode', 'map', 'over', 'pause'].includes(name)); // the pause dialog carries its own stats
    if (name !== 'menu') this.el['modal-daily'].classList.add('hidden');
  },
  closeSheets() { this.el['screen-mode'].classList.add('hidden'); this.el['screen-profile'].classList.add('hidden'); },
  closeMeta() {
    const wasCodex = this.el['meta-title'].textContent === META_TITLE.codex;
    this.el['screen-meta'].classList.add('hidden');
    if (this.game.state === 'menu') { if (wasCodex) this.game.audio?.setScene?.('menu'); this.refreshMeta(); }
  },
  showProfile() { this.closeSheets(); this.renderProfile(); this.el['screen-profile'].classList.remove('hidden'); },

  // ------------------------------------------------------------------ home (§4.2)
  nextCampaignKhan() {
    const c = this.game.store.data.campaign;
    const next = c.cleared.findIndex((v) => !v);
    if (next === -1) return 0; // every khan cleared: a new journey starts from khan 1
    return next < c.unlocked ? next : Math.min(KHAN_COUNT - 1, c.unlocked - 1);
  },
  pipsHtml(cleared, unlocked, extra = '') {
    return '<span class="pips ' + extra + '">' + cleared.map((v, i) => '<i class="' + (v ? 'on' : i < unlocked ? 'open' : '') + '"></i>').join('') + '</span>';
  },
  renderProfile() {
    const d = this.game.store.data, api = this.game.platform.api;
    const name = api.user?.name || this.game.api?.user?.name || (d.player.name || 'مهمان');
    this.el['profile-heading'].textContent = name;
    this.el['profile-made'].textContent = (api.loggedIn ? 'پیشرفت شما با ابر هم‌گام می‌شود' : 'ساخته‌شده با عشق به شاهنامه') + ' · نسخهٔ ' + n(APP_VERSION);
    this.el['account-state'].textContent = api.loggedIn ? 'وارد شده' : 'مهمان — ورود با شمارهٔ موبایل';
  },
  renderSkins() {
    const d = this.game.store.data;
    this.el['skin-carousel'].innerHTML = '<span class="sc-label">جامه‌ها</span>' + SKINS.map((s) => {
      const owned = d.skins.owned.includes(s.id), on = d.skins.active === s.id;
      return '<button type="button" class="skin-dot' + (on ? ' on' : '') + (owned ? '' : ' locked') + '" style="--sw:' + s.sw + '" data-skin="' + s.id + '" aria-label="' + s.name + (owned ? '' : ' — قفل') + '">' + icon('lock', 's') + '</button>';
    }).join('');
    this.el['skin-carousel'].querySelectorAll('[data-skin]').forEach((b) => this.tap(b, () => this.setSkin(b.dataset.skin)));
  },
  /** Wear an owned skin; a locked one opens the shop. */
  setSkin(id) {
    const d = this.game.store.data, g = this.game, s = SKINS.find((x) => x.id === id);
    if (!d.skins.owned.includes(id)) { this.openMeta('shop'); return; }
    d.skins.active = id; g.store.save(); g.applySkin(); this.sfx('success'); this.refreshMeta();
    this.toast('جامهٔ «' + s.name + '» پوشیده شد', 'ok');
  },
  refreshMeta() {
    const d = this.game.store.data, c = d.campaign, api = this.game.platform.api;
    const cleared = c.cleared.filter(Boolean).length, complete = cleared === KHAN_COUNT;
    this.setText('menu-coins', n(d.wallet.coins));
    this.setText('menu-gems', n(d.wallet.gems));
    this.setText('account-label', api.user?.name || d.player.name || 'مهمان');
    this.setText('profile-sub', complete ? 'هفت‌خان فتح شد' : 'در خان ' + KHAN_ORD[this.nextCampaignKhan()]);
    // campaign strip + CTA
    const next = this.nextCampaignKhan();
    this.setText('menu-campaign', complete ? 'هفت‌خان فتح شد' : 'خان ' + KHAN_ORD[next] + ' — ' + ZONES[next].name);
    this.setText('menu-campaign-progress', complete ? 'سفر تازه از خان اول' : n(cleared) + ' از ' + n(KHAN_COUNT) + ' خان');
    const pips = this.el['menu-pips'], pk = c.cleared.join('') + '|' + c.unlocked;
    if (pips.dataset.k !== pk) { pips.dataset.k = pk; pips.innerHTML = this.pipsHtml(c.cleared, c.unlocked); }
    const firstRun = !d.records.runs && !cleared;
    this.setText('cta-main', firstRun ? 'آغاز سفر' : complete ? 'سفر تازه' : 'ادامهٔ سفر');
    this.setText('cta-sub', firstRun || complete ? '' : 'خان ' + KHAN_ORD[next]);
    // profile sheet stats (kept ids)
    this.setText('menu-best', ns(d.records.best));
    this.setText('menu-khan', d.records.khanBest ? 'خان ' + KHAN_ORD[(d.records.khanBest - 1) % 7] : '—');
    this.setText('menu-wins', n(d.records.victories));
    this.setText('menu-rakhsh-bond', n(d.rakhsh?.bond || 0) + ' / ' + n(MAX_BOND));
    // badges: a claimable mission / an affordable upgrade
    ensureMissions(d);
    const claimable = d.missions.daily.some((m) => { const def = DAILY_POOL.find((x) => x.id === m.id); return def && !m.claimed && m.p >= def.target; }) || (() => { const j = d.missions.journey[d.missions.journey.length - 1]; const def = JOURNEY[j.idx]; return def && !j.claimed && j.p >= def.target; })();
    this.el['badge-missions'].classList.toggle('off', !claimable);
    this.el['badge-missions'].textContent = claimable ? '!' : '';
    const upgradable = Object.keys(UPGRADES).some((k) => { const cst = upgradeCost(d, k); return cst && d.wallet.coins >= cst; });
    this.el['badge-upgrades'].classList.toggle('off', !upgradable);
    this.el['badge-upgrades'].textContent = upgradable ? '!' : '';
    this.renderSkins();
  },
  // ------------------------------------------------------------------ mode sheet (§4.3)
  showMode() {
    const d = this.game.store.data, c = d.campaign;
    const cleared = c.cleared.filter(Boolean).length, next = this.nextCampaignKhan();
    this.el['mode-campaign-desc'].textContent = cleared === 0 ? 'هفت خان پیاپی؛ هر خان آزمونی دارد و از همان‌جا که مانده‌ای ادامه می‌دهی.' : 'از خان ' + KHAN_ORD[next] + ' ادامه بده؛ ' + n(cleared) + ' خان از ' + n(KHAN_COUNT) + ' فتح شده.';
    this.el['mode-campaign-meta'].textContent = cleared === KHAN_COUNT ? 'هفت‌خان فتح شد — سفر تازه از خان اول' : n(KHAN_COUNT - cleared) + ' خان باقی‌مانده';
    this.el['mode-campaign-pips'].innerHTML = this.pipsHtml(c.cleared, c.unlocked).replace('class="pips ', 'class="pips lg ');
    this.el['mode-endless-meta'].textContent = 'بهترین امتیاز بی‌پایان: ' + ns(d.records.best);
    this.closeSheets();
    this.showScreen('mode');
  },
  // ------------------------------------------------------------------ campaign map (§4.4)
  openMap() {
    const d = this.game.store.data, c = d.campaign;
    const sel = this._mapSel ?? this.nextCampaignKhan();
    this._mapSel = Math.min(sel, Math.max(0, c.unlocked - 1));
    const cleared = c.cleared.filter(Boolean).length;
    this.el['map-progress'].textContent = n(cleared) + ' / ' + n(KHAN_COUNT);
    this.el['map-grid'].innerHTML = ZONES.map((z, i) => {
      const st = khanState(d, i), name = st === 'locked' ? 'قفل' : z.name;
      return '<button class="map-tile ' + st + (i === this._mapSel ? ' selected' : '') + '" type="button" data-khan="' + i + '" aria-label="خان ' + KHAN_ORD[i] + ' — ' + name + '">' +
        '<span class="medal"><span class="ordinal">' + n(i + 1) + '</span><span class="beast">' + icon(st === 'locked' ? 'lock' : KHAN_ICON[i]) + '</span><span class="tick">' + icon('check') + '</span></span>' +
        '<span class="mt-label"><b>خان ' + KHAN_ORD[i] + '</b>' + name + '</span></button>';
    }).join('');
    this.el['map-grid'].querySelectorAll('[data-khan]').forEach((b) => this.tap(b, () => { this._mapSel = +b.dataset.khan; this.openMap(); }));
    this.el['map-detail'].innerHTML = this.mapDetail(this._mapSel);
    const start = document.getElementById('btn-map-start');
    if (start) this.tap(start, () => { this.sfx('open'); this.game.startRun('campaign', this._mapSel); }, 'open');
    this.closeSheets();
    this.showScreen('map');
    this.drawTrail();
    const selTile = this.el['map-grid'].querySelector('.selected');
    if (selTile && this.el['map-scroll'].scrollHeight > this.el['map-scroll'].clientHeight + 8) selTile.scrollIntoView({ block: 'center' });
  },
  mapDetail(i) {
    const d = this.game.store.data, st = khanState(d, i), z = ZONES[i], def = ENCOUNTER_DEFS[i];
    const head = '<div class="md-kicker">خان ' + KHAN_ORD[i] + (st === 'cleared' ? ' · فتح شد' : st === 'open' ? ' · گشوده' : ' · قفل') + '</div><h2 class="h1">' + esc(z.name) + '</h2>';
    if (st === 'locked') return '<div class="locked">' + head + '<div class="md-lore">با فتح خان پیشین گشوده می‌شود</div></div>';
    return head +
      '<div class="md-rows">' +
      '<div class="md-row">' + icon('alert') + '<span><b>آزمون:</b> ' + esc(def.name) + '</span></div>' +
      '<div class="md-row">' + icon('zap') + '<span><b>مکانیک:</b> ' + esc(KHAN_MECHANICS[i]) + '</span></div>' +
      '<div class="md-row">' + icon('flag') + '<span><b>شرط فتح:</b> ' + esc(def.win) + '</span></div>' +
      '</div>' +
      '<div class="md-phases">' + def.phases.map((p, k) => '<span class="chip ' + (k === 0 ? 'gold' : 'slate') + '">' + n(k + 1) + ' · ' + esc(p.label) + '</span>').join('') + '</div>' +
      '<div class="md-lore">' + esc(z.lore) + '</div>' +
      '<button class="btn primary block" type="button" id="btn-map-start">' + icon('play') + 'سفر از این خان</button>';
  },
  /** Winding dashed trail through the medallions: done stretches solid gold, the rest dashed. */
  drawTrail() {
    const grid = this.el['map-grid'], scroll = this.el['map-scroll'];
    const g0 = grid.getBoundingClientRect();
    const pts = [...grid.querySelectorAll('.medal')].map((m) => { const r = m.getBoundingClientRect(); return { x: r.left + r.width / 2 - g0.left, y: r.top + r.height / 2 - g0.top }; });
    if (pts.length < 2) return;
    const vertical = Math.abs(pts[1].y - pts[0].y) >= Math.abs(pts[1].x - pts[0].x);
    const c = this.game.store.data.campaign;
    const doneTo = c.cleared.findIndex((v) => !v) === -1 ? pts.length - 1 : c.cleared.findIndex((v) => !v);
    let svg = grid.querySelector('.map-trail');
    if (svg) svg.remove();
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'map-trail');
    svg.setAttribute('viewBox', '0 0 ' + g0.width + ' ' + g0.height);
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = pts.slice(1).map((p, k) => {
      const q = pts[k];
      const d = vertical ? `M${q.x} ${q.y}C${q.x} ${(q.y + p.y) / 2} ${p.x} ${(q.y + p.y) / 2} ${p.x} ${p.y}` : `M${q.x} ${q.y}C${(q.x + p.x) / 2} ${q.y} ${(q.x + p.x) / 2} ${p.y} ${p.x} ${p.y}`;
      return '<path class="' + (k < doneTo ? 'done' : 'todo') + '" d="' + d + '"/>';
    }).join('');
    grid.insertBefore(svg, grid.firstChild);
  },
  // ------------------------------------------------------------------ blessing choice (§4.5)
  showBlessingChoice(ids, o = {}) {
    const choices = ids.map((id) => BLESSINGS.find((b) => b.id === id)).filter(Boolean);
    const mid = !!o.midRun;
    this.el['blessing-heading'].textContent = mid ? 'خان فتح شد — برکتی برای ادامهٔ راه برگزین' : 'برکت این سفر را برگزین';
    this.el['blessing-heading'].classList.toggle('long', mid);
    this.el['blessing-sub'].textContent = mid ? 'این نیرو از اینجا تا پایان سفر همراه توست.' : 'این نیروی موقت تا پایان همین سفر همراه توست.';
    this.el['btn-blessing-back'].classList.toggle('hidden', mid);
    const held = this.game.blessings.map((id) => BLESSINGS.find((b) => b.id === id)).filter(Boolean);
    this.el['blessing-held'].classList.toggle('hidden', !held.length);
    this.el['blessing-held'].innerHTML = held.map((b) => '<span class="chip teal">' + icon(BLESSING_ICON[b.id] || 'sparkle', 's') + esc(b.name) + '</span>').join('');
    this.el['blessing-options'].innerHTML = choices.map((b, k) =>
      '<button class="blessing-card cat-' + esc(b.category) + '" type="button" data-blessing="' + esc(b.id) + '" style="--i:' + k + '">' +
      '<span class="b-icon">' + icon(BLESSING_ICON[b.id] || 'sparkle') + '</span>' +
      '<span class="b-body"><span class="b-title">' + esc(b.name) + '</span><span class="b-desc">' + esc(b.description) + '</span></span>' +
      '<span class="b-pick">' + icon('check', 's') + 'انتخاب</span></button>'
    ).join('');
    this.el['blessing-modal'].classList.remove('hidden');
    HUD.setVisible(false); // the choice is always a clean overlay (restored by showScreen('none') after a pick)
  },
  hideBlessingChoice() { this.el['blessing-modal'].classList.add('hidden'); if (this.game.state === 'running') HUD.setVisible(true); },

  // ------------------------------------------------------------------ pause (§4.6)
  /** stat cell: icon, label, big value (+ optional unit kept on the same line) */
  statHtml(label, value, ico, accent, unit) { return '<div class="stat' + (accent ? ' accent' : '') + '">' + (ico ? icon(ico) : '') + '<span>' + label + '</span><b><span>' + value + '</span>' + (unit ? '<span class="unit">' + unit + '</span>' : '') + '</b></div>'; },
  showPause() {
    const g = this.game;
    this.el['pause-stats'].innerHTML = this.statHtml('امتیاز', ns(g.score()), 'star', true) + this.statHtml('سکه', n(g.coinsRun), 'coin') + this.statHtml('مسافت', ns(Math.floor(g.dist)), 'route', false, 'متر');
    this.syncQuickToggles();
  },
  syncQuickToggles() {
    const s = this.game.store.data.settings;
    document.querySelectorAll('.ui [data-quick]').forEach((b) => {
      const k = b.dataset.quick;
      const on = k === 'motion' ? !!s.reducedMotion : (s[k] || 0) > 0;
      b.classList.toggle('on', on);
    });
  },
  quickToggle(k) {
    const g = this.game, s = g.store.data.settings;
    if (k === 'motion') { s.reducedMotion = !s.reducedMotion; g.reducedMotion = s.reducedMotion; this.applyAccessibility(); }
    else {
      const prev = '_prev_' + k;
      if ((s[k] || 0) > 0) { g[prev] = s[k]; s[k] = 0; } else s[k] = g[prev] || 0.6;
      g.audio.setVolumes(s.music, s.sfx);
    }
    g.store.save(); this.sfx('click'); this.syncQuickToggles();
  },
  // ------------------------------------------------------------------ results (§4.7)
  over(s) {
    const g = this.game, el = this.el;
    const zi = clamp(s.khan ?? 0, 0, 6), cause = s.won || s.completed ? null : (DEATH_CAUSES[s.cause] || DEATH_CAUSES.obstacle);
    const mode = s.mode || g.mode;
    el['over-done'].innerHTML = ''; el['over-stats'].classList.remove('cols-3');
    const reveal = (ids, on) => ids.forEach((id) => el[id].classList.toggle('hidden', !on));
    el['over-scroll'].classList.toggle('reviving', !!s.reviveOnly);
    if (s.completed && !s.reviveOnly) { this.finale(s); return; }
    this._finale = false;
    el['over-scroll'].classList.remove('finale-mode'); el['screen-over'].classList.remove('finale');
    reveal(['finale-stage', 'finale-trail', 'finale-verse', 'finale-beat', 'finale-journey', 'finale-unlocks', 'finale-path'], false);
    if (s.reviveOnly) {
      el['over-title'].textContent = s.causeTitle || cause?.title || 'سفر به پایان رسید';
      el['over-sub'].textContent = 'یک فرصت برای ادامهٔ سفر داری';
      this.ornament(CAUSE_ICON[s.cause] || 'alert', true);
      reveal(['over-score-box', 'over-stats', 'over-detail', 'over-tip', 'over-feed-section', 'over-next', 'over-fact', 'over-ribbon'], false);
      el['over-revive'].classList.remove('hidden');
      el['btn-again'].classList.add('hidden');
      el['btn-revive-ad'].classList.toggle('hidden', !g.platform.hasRewarded());
      el['revive-ad-label'].textContent = this.reviveAdLabel();
      this.showScreen('over');
      return;
    }
    el['btn-again'].classList.remove('hidden'); el['btn-again'].innerHTML = icon('refresh') + 'دوباره';
    el['over-revive'].classList.toggle('hidden', !s.canRevive);
    reveal(['over-score-box', 'over-stats', 'over-detail'], true);
    const score = s.score ?? g.score(), best = s.best ?? g.store.data.records.best;
    if (s.won || s.completed) {
      el['over-title'].textContent = s.completed ? 'مازندران آزاد شد — هفت‌خان فتح شد!' : 'مازندران آزاد شد!';
      el['over-sub'].textContent = s.completed ? 'کی‌کاووس بینا شد. کمپین کامل شد؛ حالت بی‌پایان و رکوردها منتظر توست.' : 'کی‌کاووس بینا شد — سفر ادامه دارد';
      this.ornament('sun', false);
      reveal(['over-tip'], false);
    } else {
      el['over-title'].textContent = s.causeTitle || cause.title;
      el['over-sub'].textContent = 'تا خان ' + KHAN_ORD[zi] + ' رفتی' + (mode === 'campaign' ? '' : ' — دور ' + n((g.lap || 0) + 1));
      this.ornament(CAUSE_ICON[s.cause] || 'alert', true);
      el['over-tip'].innerHTML = icon('alert') + '<div><b>نکتهٔ دفعهٔ بعد</b><span>' + esc(s.tip || cause.tip) + '</span></div>';
      reveal(['over-tip'], !!s.tip || !!cause.tip);
    }
    // score with count-up + new-best ribbon
    el['over-ribbon'].classList.toggle('hidden', !s.newBest);
    this.countUp(el['over-score'], score, 600);
    const a = s.actions || { jumps: 0, ducks: 0, dodges: 0, counters: 0, perfects: 0 };
    el['over-stats'].innerHTML = this.statHtml('سکه', n(s.coins ?? g.coinsRun), 'coin') + this.statHtml('مسافت', ns(s.dist ?? Math.floor(g.dist)), 'route', false, 'متر') +
      this.statHtml('بهترین کمبو', '×' + n(s.bestCombo || 0), 'zap', true) + this.statHtml('بهترین امتیاز', ns(best), 'star');
    const chips = [['arrow-up', 'پرش', a.jumps], ['arrow-down', 'خم‌شدن', a.ducks], ['arrow-left-right', 'جاخالی', a.dodges], ['mace', 'ضربهٔ دقیق', a.counters], ['star', 'حرکت‌های دقیق', a.perfects]]
      .filter((x) => x[2] > 0).map((x) => '<span class="chip slate">' + icon(x[0], 's') + x[1] + ' <b class="num">' + n(x[2]) + '</b></span>');
    (s.blessings || []).forEach((name, k) => { const b = BLESSINGS.find((x) => x.name === name); chips.push('<span class="chip teal">' + icon(b ? BLESSING_ICON[b.id] || 'sparkle' : 'sparkle', 's') + esc(name) + '</span>'); });
    if (mode === 'campaign') chips.push('<span class="chip gold">' + icon('crown', 's') + 'فتح‌شده در این سفر: ' + n((s.cleared || []).filter(Boolean).length) + ' از ' + n(KHAN_COUNT) + '</span>');
    el['over-detail'].innerHTML = chips.join('');
    // «در این سفر»: deferred unlocks (feed) + missions / achievements, de-duplicated by text
    const seen = new Set(), items = [];
    (s.feed || []).forEach((it) => { const t = String(it.text || ''); if (!t || seen.has(t)) return; seen.add(t); items.push({ icon: FEED_ICON[it.icon] || it.icon || 'sparkle', text: t, tag: it.tag || '', cls: it.kind === 'achievement' ? 'gold' : it.kind === 'bond' ? 'rose' : '' }); });
    (s.done || []).forEach((d) => { if (!d?.def || seen.has(d.def.text)) return; seen.add(d.def.text); items.push({ icon: 'scroll', text: d.def.text, tag: '+' + n(d.def.reward) + ' سکه' }); });
    (s.achievements || []).forEach((x) => { if (seen.has(x.name)) return; seen.add(x.name); items.push({ icon: 'trophy', text: 'دستاورد: ' + x.name, tag: '+' + n(x.gems) + ' گوهر', cls: 'gold' }); });
    el['over-done'].innerHTML = this.feedHtml(items);
    reveal(['over-feed-section'], items.length > 0);
    if (s.next) {
      el['over-next'].innerHTML = icon(NEXT_ICON[s.next.kind] || 'compass') + '<span class="n-body"><b>هدف بعدی</b><span>' + esc(s.next.text) + '</span></span>' + icon('chevron-left', 'chev');
      this._nextKind = s.next.kind;
    }
    reveal(['over-next'], !!s.next);
    const f = FACTS[Math.floor(Math.random() * FACTS.length)];
    el['over-fact-text'].textContent = f;
    reveal(['over-fact'], true);
    this.showScreen('over');
    this.refreshMeta();
  },
  /** «در این سفر» list: at most FEED_MAX rows are shown at once; the rest sit behind «نمایش همه». */
  feedHtml(items) {
    return items.map((it, k) => '<div class="feed-item' + (k >= FEED_MAX ? ' extra' : '') + ' ' + it.cls + '">' + icon(it.icon) + '<span>' + esc(it.text) + '</span>' + (it.tag ? '<span class="tag ' + (it.cls === 'gold' ? 'gold' : 'teal') + '">' + it.tag + '</span>' : '') + '</div>').join('') +
      (items.length > FEED_MAX ? '<button class="btn ghost block" type="button" id="over-feed-more" aria-expanded="false">' + icon('chevron-down') + 'نمایش همه (' + n(items.length) + ')</button>' : '');
  },
  /** «پایان سفر» — the campaign-complete results screen: a staged reveal (see style.css §4.7b).
   *  Stage order: brand mark → the seven-khan trail lights up → title + verse → the story beat → this run's stats →
   *  the whole journey's record → what was unlocked → the path forward. Ids over-title / over-sub / over-stats /
   *  over-detail / over-tip / over-next / over-done / btn-again / btn-menu2 keep working for the e2e suite. */
  finale(s) {
    const g = this.game, el = this.el, d = g.store.data;
    this._finale = true;
    el['over-scroll'].classList.add('finale-mode'); el['screen-over'].classList.add('finale');
    el['over-title'].textContent = 'هفت‌خان فتح شد';
    el['over-sub'].textContent = 'مازندران آزاد شد — کی‌کاووس بینا شد';
    el['over-ornament'].innerHTML = icon('crown');
    // the trail: seven medallions along a winding path; pathLength=100 keeps the draw animation scale-free
    const W = 100, H = 132, pts = ZONES.map((_, i) => ({ x: 7 + i * (86 / 6), y: i % 2 ? H - 32 : 32 }));
    const path = pts.slice(1).map((p, i) => 'M' + pts[i].x.toFixed(2) + ' ' + pts[i].y + 'C' + ((pts[i].x + p.x) / 2).toFixed(2) + ' ' + pts[i].y + ' ' + ((pts[i].x + p.x) / 2).toFixed(2) + ' ' + p.y + ' ' + p.x.toFixed(2) + ' ' + p.y).join('');
    el['finale-trail'].innerHTML = '<svg viewBox="0 0 100 132" preserveAspectRatio="none" aria-hidden="true"><path d="' + path + '" pathLength="100"/><path class="lit" d="' + path + '" pathLength="100"/></svg>' +
      ZONES.map((z, i) => '<span class="fm' + (i === 6 ? ' last' : '') + ' lit" style="left:' + pts[i].x + '%;top:' + (pts[i].y / H * 100).toFixed(1) + '%;--i:' + i + '" title="' + esc(z.name) + '">' + icon(KHAN_ICON[i]) + '<i class="fm-n">' + n(i + 1) + '</i></span>').join('');
    el['finale-verse'].textContent = (KHAN_CARDS[6].verse2 || '').replace(/\s*\|\s*/, ' | ');
    el['finale-beat'].innerHTML = icon('sun') + '<div class="fb-body"><b>کی‌کاووس بینا شد</b><span>' + esc(FACTS.find((f) => f.includes('سه قطره')) || ZONES[6].lore) + '</span></div>';
    // this run
    const a = s.actions || { jumps: 0, ducks: 0, dodges: 0, counters: 0, perfects: 0 };
    el['over-score'].textContent = ns(s.score ?? g.score());
    el['over-stats'].innerHTML = this.statHtml('امتیاز این سفر', ns(s.score ?? g.score()), 'star', true) + this.statHtml('مسافت این سفر', ns(s.dist ?? Math.floor(g.dist)), 'route', false, 'متر') + this.statHtml('سکهٔ این سفر', n(s.coins ?? g.coinsRun), 'coin') +
      this.statHtml('بهترین کمبو', '×' + n(s.bestCombo || 0), 'zap') + this.statHtml('پرش', n(a.jumps), 'arrow-up') + this.statHtml('ضربهٔ دقیق', n(a.counters), 'mace');
    el['over-stats'].classList.add('cols-3');
    // the whole journey (records + lifetime stats)
    const st = d.stats || {}, rec = d.records || {};
    el['finale-journey-stats'].innerHTML = this.statHtml('سفرها', n(rec.runs || 0), 'route') + this.statHtml('همهٔ مسافت', ns(Math.round((rec.totalDist || 0) / 1000) / 10), 'map', false, 'کیلومتر') + this.statHtml('همهٔ سکه‌ها', ns(rec.totalCoins || 0), 'coin') +
      this.statHtml('پیروزی‌ها', n(rec.victories || 0), 'trophy') + this.statHtml('مجموع پرش‌ها', ns(st.jumps || 0), 'arrow-up') + this.statHtml('پیوند رخش', n(d.rakhsh?.bond || 0), 'horse', false, 'از ' + n(MAX_BOND));
    // what was unlocked
    el['finale-relics'].innerHTML = TREASURE.map((t) => '<div class="fr' + (d.treasure.includes(t.id) ? '' : ' locked') + '" title="' + esc(t.name) + '">' + icon(d.treasure.includes(t.id) ? t.icon : 'lock') + '<span>' + (d.treasure.includes(t.id) ? t.name : 'یادگار') + '</span></div>').join('');
    const beasts = Object.keys(BESTIARY).filter((k) => d.bestiary[k]).length, ach = Object.keys(d.achievements || {}).length, cards = (d.codex || []).filter(Boolean).length;
    el['finale-codex'].innerHTML = '<span class="chip gold">' + icon('book-open', 's') + 'شاهنامه‌نامه: ' + n(cards) + ' از ' + n(KHAN_COUNT) + '</span><span class="chip teal">' + icon('paw', 's') + 'دشمن‌نامه: ' + n(beasts) + ' از ' + n(Object.keys(BESTIARY).length) + '</span><span class="chip rose">' + icon('trophy', 's') + 'دستاوردها: ' + n(ach) + ' از ' + n(ACHIEVEMENTS.length) + '</span>';
    // blessings of this run (kept id over-detail) + the deferred unlock feed (kept id over-done)
    const chips = (s.blessings || []).map((name) => { const b = BLESSINGS.find((x) => x.name === name); return '<span class="chip teal">' + icon(b ? BLESSING_ICON[b.id] || 'sparkle' : 'sparkle', 's') + esc(name) + '</span>'; });
    chips.push('<span class="chip gold">' + icon('crown', 's') + 'هر هفت خان در یک سفر</span>');
    el['over-detail'].innerHTML = chips.join('');
    const seen = new Set(), items = [];
    (s.feed || []).forEach((it) => { const t = String(it.text || ''); if (!t || seen.has(t)) return; seen.add(t); items.push({ icon: FEED_ICON[it.icon] || it.icon || 'sparkle', text: t, tag: it.tag || '', cls: it.kind === 'achievement' ? 'gold' : it.kind === 'bond' ? 'rose' : '' }); });
    (s.done || []).forEach((x) => { if (!x?.def || seen.has(x.def.text)) return; seen.add(x.def.text); items.push({ icon: 'scroll', text: x.def.text, tag: '+' + n(x.def.reward) + ' سکه' }); });
    (s.achievements || []).forEach((x) => { if (seen.has(x.name)) return; seen.add(x.name); items.push({ icon: 'trophy', text: 'دستاورد: ' + x.name, tag: '+' + n(x.gems) + ' گوهر', cls: 'gold' }); });
    el['over-done'].innerHTML = this.feedHtml(items);
    // path forward
    el['finale-path'].innerHTML = '<button class="fp" type="button" data-fin="endless">' + icon('infinity') + '<b>حالت بی‌پایان</b><small>رکوردت را بشکن</small></button>' +
      '<button class="fp gold" type="button" data-fin="again">' + icon('refresh') + '<b>سفر دوباره</b><small>از خان اول</small></button>' +
      '<button class="fp" type="button" data-fin="codex">' + icon('book-open') + '<b>شاهنامه‌نامه</b><small>داستانِ هفت‌خان</small></button>';
    el['btn-again'].classList.remove('hidden'); el['btn-again'].innerHTML = icon('refresh') + 'سفر دوباره';
    ['over-ribbon', 'over-score-box', 'over-tip', 'over-next', 'over-revive', 'over-fact'].forEach((id) => el[id].classList.add('hidden'));
    ['finale-stage', 'finale-trail', 'finale-verse', 'finale-beat', 'finale-journey', 'finale-unlocks', 'finale-path', 'over-stats', 'over-detail'].forEach((id) => el[id].classList.remove('hidden'));
    el['over-feed-section'].classList.toggle('hidden', items.length === 0);
    el['over-scroll'].scrollTop = 0;
    this.showScreen('over');
    this.refreshMeta();
    try { this.game.audio?.setScene?.('end'); this.game.audio?.stinger?.('campaignComplete'); } catch (e) { /* the end scene + stinger are optional (audio stream) */ }
  },
  ornament(name, bad) { const o = this.el['over-ornament']; o.classList.toggle('bad', !!bad); o.innerHTML = icon(name); },
  /** Count-up from 0 to `to` over `ms` (instant under reduced motion). */
  countUp(el, to, ms) {
    cancelAnimationFrame(this._cu);
    const motion = this.game.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (motion || !to) { el.textContent = ns(to); return; }
    const t0 = performance.now();
    const tick = (now) => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = ns(Math.round(to * e)); if (k < 1) this._cu = requestAnimationFrame(tick); };
    this._cu = requestAnimationFrame(tick);
  },
  openNext(kind) {
    this.sfx('open');
    if (kind === 'campaign') this.openMap();
    else if (kind === 'mission') this.openMeta('missions');
    else if (kind === 'upgrade') this.openMeta('upgrades');
    else this.showMode();
  },

  // ------------------------------------------------------------------ daily reward (§4.9)
  showDailyIfAvailable() {
    const d = this.game.store.data;
    if (d.daily.lastClaim === this.dayKey() || this._dailyShown === this.dayKey()) return;
    this._dailyShown = this.dayKey();
    const nextStreak = d.daily.lastClaim === this.yesterdayKey() ? d.daily.streak + 1 : 1;
    this.el['daily-streak'].textContent = nextStreak > 1 ? 'روز ' + n(nextStreak) + ' پیاپی — امروز را از دست نده!' : 'هر روز سر بزنید؛ پاداش‌ها بیشتر می‌شوند';
    this.el['daily-grid'].innerHTML = DAILY_REWARDS.map((r, i) =>
      '<div class="d ' + (i + 1 === nextStreak ? 'today' : i + 1 < nextStreak ? 'past' : '') + '"><span class="d-day">روز ' + n(i + 1) + '</span><span class="d-chest">' + icon('chest') + '</span><span class="d-reward"><span>' + icon('coin', 'xs') + n(r.coins) + '</span>' + (r.gems ? '<span>' + icon('gem', 'xs') + n(r.gems) + '</span>' : '') + '</span><span class="d-tick">' + icon('check', 'xs') + '</span></div>'
    ).join('');
    this.el['modal-daily'].classList.remove('hidden');
  },
  dayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },
  yesterdayKey() { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },

  // ------------------------------------------------------------------ snackbar (§4.10)
  /** Screens: one snackbar at the bottom centre, 1.8 s. In a run the HUD owns messaging. */
  toast(text, kind = 'info') {
    const inRun = ['running', 'dying', 'reviving'].includes(this.game?.state);
    if (inRun) { Notify.push({ kind: kind === 'warn' ? 'danger' : kind === 'ok' ? 'success' : 'info', text }); return; } // in a run the messaging queue owns the screen
    const el = this.el.snackbar;
    el.className = 'ui snackbar' + (kind === 'warn' ? ' warn' : '');
    el.innerHTML = icon(kind === 'warn' ? 'alert' : kind === 'ok' ? 'check' : 'info') + '<span>' + esc(text) + '</span>';
    clearTimeout(this._toastT); clearTimeout(this._toastT2);
    this._toastT = setTimeout(() => { el.classList.add('out'); this._toastT2 = setTimeout(() => el.classList.add('hidden'), 220); }, 1800);
  },
};

// -------------------------------------------------------------------- meta screens (§4.8)
const META = {
  openMeta(kind) {
    if (kind === 'map') { this.openMap(); return; }
    const d = this.game.store.data;
    this.el['meta-title'].textContent = META_TITLE[kind] || kind;
    this.setText('meta-coins', n(d.wallet.coins));
    this.setText('meta-gems', n(d.wallet.gems));
    const body = this.el['meta-body'];
    if (kind === 'codex') this.renderCodex(d, this._codexTab || 'khans');
    else { body.innerHTML = this['meta_' + kind](d); this['bind_' + kind]?.(d, body); }
    this.el['screen-meta'].classList.remove('hidden');
    body.scrollTop = 0;
    if (kind === 'codex') this.game.audio?.setScene?.('codex');
    HUD.setVisible(this.game.state === 'running');
    if (this.game.state === 'running') this.game.pause();
  },
  _section(iconName, title, extra = '') { return '<div class="meta-sub"><h2 class="h2">' + icon(iconName) + title + '</h2>' + extra + '</div>'; },
  _switch(key, label, sub, on) { return '<div class="setting-row"><div class="s-label"><b>' + label + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div><div class="switch' + (on ? ' on' : '') + '" data-sw="' + key + '" role="switch" aria-checked="' + (!!on) + '" tabindex="0"></div></div>'; },
  _select(key, label, sub, opts, value) { return '<div class="setting-row"><div class="s-label"><b>' + label + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div><select class="select" data-sel="' + key + '" aria-label="' + label + '">' + opts.map(([v, t]) => '<option value="' + v + '"' + (String(value) === String(v) ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>'; },
  _range(key, label, value, sub) { const pct = Math.round((value ?? 0) * 100); return '<div class="setting-row"><div class="s-label"><b>' + label + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div><span class="s-val num" data-rv="' + key + '">' + n(pct) + '٪</span><input class="range" type="range" min="0" max="1" step="0.05" value="' + (value ?? 0) + '" data-r="' + key + '" style="--v:' + pct + '%" aria-label="' + label + '"></div>'; },
  /** Push the four audio buses to the engine; the legacy engine only knows (music, sfx). */
  pushVolumes() {
    const g = this.game, s = g.store.data.settings, a = g.audio; if (!a) return;
    if (a.BUSES) a.setVolumes({ music: s.music, sfx: s.sfx, ambient: s.ambient ?? 0.6, ui: s.ui ?? 0.8 }); else a.setVolumes(s.music, s.sfx);
  },
  _bindSwitches(body) {
    const g = this.game, s = g.store.data.settings;
    body.querySelectorAll('[data-sw]').forEach((el) => {
      const flip = () => { const k = el.dataset.sw; s[k] = !s[k]; el.classList.toggle('on', s[k]); el.setAttribute('aria-checked', String(!!s[k])); g.store.save(); if (k === 'reducedMotion') g.reducedMotion = s.reducedMotion; this.applyAccessibility(); this.syncQuickToggles(); this.sfx('click'); };
      el.addEventListener('click', flip);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    });
  },
  // ---- rakhsh
  meta_rakhsh(d) {
    const bond = d.rakhsh?.bond || 0, xp = d.rakhsh?.xp || 0, active = d.rakhsh?.activeSkill || 'warning';
    const next = Math.min(MAX_BOND, bond + 1), cur = BOND_XP[bond], need = BOND_XP[next] ?? BOND_XP[MAX_BOND];
    const frac = bond >= MAX_BOND ? 1 : (xp - cur) / Math.max(1, need - cur);
    const skills = RAKHSH_SKILLS.map((sk) => {
      const un = isRakhshSkillUnlocked(sk.id, bond), sel = active === sk.id;
      return '<div class="card skill-card' + (sel ? ' selected' : '') + (un ? '' : ' locked') + '"><div class="c-icon ' + (sel ? 'cat-teal' : 'cat-gold') + '">' + icon(RAKHSH_SKILL_ICON[sk.id] || 'horse') + '</div>' +
        '<div class="c-body"><div class="c-title">' + esc(sk.name) + '</div><div class="c-desc">' + esc(sk.description) + '</div>' + (un ? '' : '<span class="tag teal">گشایش در پیوند ' + n(sk.unlockBond) + '</span>') + '</div>' +
        '<div class="c-side"><button class="btn sm ' + (sel || !un ? 'secondary' : 'primary') + '" type="button" data-skill="' + esc(sk.id) + '" ' + (!un || sel ? 'disabled' : '') + '>' + (sel ? 'انتخاب‌شده' : un ? 'انتخاب' : 'قفل') + '</button></div></div>';
    }).join('');
    return '<div class="bond-card"><div class="emblem">' + icon('horse') + '</div><div class="bc-body">' +
      '<div class="bc-title">پیوند رستم و رخش — <span class="lv">سطح ' + n(bond) + ' از ' + n(MAX_BOND) + '</span></div>' +
      '<div class="bar gold"><i style="--v:' + pct(frac) + '"></i></div>' +
      '<div class="bc-meta"><span>' + (bond >= MAX_BOND ? 'رخش و رستم یکدل شده‌اند.' : 'تا سطح بعد: ' + n(Math.ceil(need - xp)) + ' پیوند') + '</span><span class="num">' + n(xp) + ' / ' + n(need) + '</span></div></div></div>' +
      '<div class="note">پیوند با فتح آزمون خان‌ها (بی‌برخورد: بیشتر) افزایش می‌یابد و با غیبت روزانه کم نمی‌شود.</div>' +
      this._section('horse', 'توانایی همراه در سفر — یکی را برگزین') + '<div class="list-stack">' + skills + '</div>' +
      '<div class="note">توانایی انتخاب‌شده از آغاز هر سفر فعال می‌شود و با برکت‌های سفر ترکیب می‌شود.</div>';
  },
  bind_rakhsh(d, body) {
    const g = this.game, bond = d.rakhsh?.bond || 0;
    body.querySelectorAll('[data-skill]').forEach((b) => this.tap(b, () => {
      const id = b.dataset.skill; if (!isRakhshSkillUnlocked(id, bond)) return;
      d.rakhsh.activeSkill = id; g.store.save(); this.sfx('success'); this.toast('توانایی رخش تغییر کرد', 'ok'); g.platform.event('rakhsh_skill_select', { skill: id }); this.openMeta('rakhsh');
    }, 'success'));
  },
  // ---- upgrades (رستم‌نامه)
  meta_upgrades(d) {
    const cards = Object.entries(UPGRADES).map(([k, u]) => {
      const lv = d.upgrades[k] || 0, cost = upgradeCost(d, k), maxed = cost === null, ok = !maxed && d.wallet.coins >= cost;
      return '<div class="card upgrade-card"><div class="c-icon ' + (maxed ? 'cat-teal' : ok ? 'cat-gold' : 'cat-slate') + '">' + icon(UPGRADE_ICON[k] || 'zap') + '</div><div class="c-body">' +
        '<div class="c-title">' + u.name + '</div><div class="c-desc">' + u.desc + '</div><div class="c-lv">' + Array.from({ length: u.max }, (_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('') + '</div></div>' +
        '<div class="c-side"><button class="btn sm ' + (ok ? 'primary' : 'secondary') + '" type="button" data-up="' + k + '" ' + (ok ? '' : 'disabled') + '>' + (maxed ? 'کامل' : icon('coin', 's') + n(cost)) + '</button></div></div>';
    }).join('');
    return this._section('scroll', 'نیروهای رستم — با سکه ارتقا بده', '<span class="chip gold">' + icon('coin', 's') + n(d.wallet.coins) + '</span>') + '<div class="list-stack">' + cards + '</div>';
  },
  bind_upgrades(d, body) {
    const g = this.game;
    body.querySelectorAll('[data-up]').forEach((b) => this.tap(b, () => {
      const k = b.dataset.up, cost = upgradeCost(d, k); if (!cost || d.wallet.coins < cost) return;
      d.wallet.coins -= cost; d.upgrades[k]++; g.store.save(); this.sfx('buy'); g.platform.event('purchase_upgrade', { id: k, level: d.upgrades[k] }); this.toast('ارتقا انجام شد', 'ok'); this.openMeta('upgrades'); this.refreshMeta();
    }, 'buy'));
  },
  // ---- missions
  missionCard(text, p, target, reward, claimed, kind, idx, journey) {
    const done = p >= target;
    return '<div class="card mission-card' + (claimed ? ' done' : '') + '"><div class="c-icon ' + (journey ? 'cat-gold' : done ? 'cat-teal' : 'cat-slate') + '">' + icon(journey ? 'route' : 'scroll') + '</div>' +
      '<div class="c-body"><div class="c-title">' + esc(text) + '</div><div class="bar' + (journey ? ' gold' : '') + '"><i style="--v:' + pct(p / target) + '"></i></div><div class="c-desc">' + n(Math.min(p, target)) + ' / ' + n(target) + '</div></div>' +
      (claimed ? '<span class="tag slate">گرفته شد</span>' : done ? '<button class="btn sm primary" type="button" data-claim="' + kind + '" data-idx="' + idx + '">' + icon('coin', 's') + n(reward) + '</button>' : '<span class="tag">' + icon('coin', 'xs') + n(reward) + '</span>') + '</div>';
  },
  meta_missions(d) {
    ensureMissions(d);
    const daily = d.missions.daily.map((m, i) => { const def = DAILY_POOL.find((x) => x.id === m.id); return def ? this.missionCard(def.text, m.p, def.target, def.reward, m.claimed, 'daily', i) : ''; }).join('');
    const j = d.missions.journey[d.missions.journey.length - 1]; const jd = j ? JOURNEY[j.idx] : null;
    const journey = jd ? this.missionCard(jd.text, j.p, jd.target, jd.reward, j.claimed, 'journey', 0, true) : '<div class="empty">' + icon('trophy') + 'همهٔ مأموریت‌های سفرنامه کامل شد!</div>';
    return this._section('scroll', 'روزانه', '<span class="chip teal">' + n(d.missions.daily.filter((m) => !m.claimed).length) + ' بازمانده</span>') + '<div class="list-stack">' + daily + '</div>' +
      this._section('route', 'سفرنامه — گام ' + n(Math.min((j?.idx ?? 0) + 1, JOURNEY.length)) + ' از ' + n(JOURNEY.length)) + '<div class="list-stack">' + journey + '</div>';
  },
  bind_missions(d, body) {
    const g = this.game;
    body.querySelectorAll('[data-claim]').forEach((b) => this.tap(b, () => { const r = claimMission(d, b.dataset.claim, +b.dataset.idx); if (r) { g.store.save(); this.sfx('success'); this.toast('+' + n(r) + ' سکه', 'ok'); g.platform.event('mission_claim', { kind: b.dataset.claim }); this.openMeta('missions'); this.refreshMeta(); } }, 'success'));
  },
  // ---- codex
  codexTabs(tab) { return '<div class="tabs" role="tablist">' + CODEx_TABS.map(([k, t]) => '<button type="button" role="tab" class="' + (k === tab ? 'on' : '') + '" data-tab="' + k + '" aria-selected="' + (k === tab) + '">' + t + '</button>').join('') + '</div>'; },
  renderCodex(d, tab) {
    const body = this.el['meta-body'];
    let html = this.codexTabs(tab);
    if (tab === 'khans') html += '<div class="codex-grid">' + KHAN_CARDS.map((c, i) => { const un = d.codex[i]; return '<div class="codex-card' + (un ? '' : ' locked') + '" data-card="' + i + '" role="button" tabindex="0"><span class="cc-icon">' + icon(KHAN_ICON[i]) + '</span><span class="cc-kicker">' + c.title + '</span><span class="cc-name">' + (un ? c.name : 'قفل') + '</span><span class="cc-lore">' + (un ? c.summary.slice(0, 70) + '…' : 'برای گشودن، به این خان برس') + '</span>' + (un ? '<span class="cc-go">' + icon('chevron-left') + '</span>' : '') + '</div>'; }).join('') + '</div>';
    else if (tab === 'chars') html += '<div class="list-stack">' + CHAR_CARDS.map((c, i) => '<div class="char-card"><div class="cc-icon">' + icon(CHAR_ICON[i] || 'user') + '</div><div><h3 class="h3">' + c.name + '</h3><p class="literary">' + c.text + '</p></div></div>').join('') + '</div>';
    else if (tab === 'beasts') html += '<div class="bestiary-grid">' + Object.entries(BESTIARY).map(([k, b]) => { const un = !!d.bestiary[k]; return '<div class="beast' + (un ? '' : ' locked') + '"><div class="b-ico">' + icon(un ? b.icon : 'help') + '</div><div class="b-name">' + (un ? b.name : 'ناشناخته') + '</div>' + (un ? '<div class="b-khan">' + b.khan + '</div><div class="b-row">' + b.desc + '</div><div class="b-row"><b>الگوی حمله:</b> ' + b.attack + '</div><div class="b-row"><b>نقطهٔ ضعف:</b> ' + b.weakness + '</div>' : '<div class="b-row">با رسیدن به آزمونش آشکار می‌شود.</div>') + '</div>'; }).join('') + '</div>';
    else html += '<div class="treasure-list">' + TREASURE.map((t) => { const own = d.treasure.includes(t.id); return '<div class="rel' + (own ? '' : ' locked') + '"><div class="r-ico">' + icon(own ? t.icon : 'lock') + '</div><div class="r-name">' + (own ? t.name : 'یادگارِ قفل‌شده') + '</div><div class="r-desc">' + (own ? t.desc : t.hint) + '</div></div>'; }).join('') + '</div>';
    body.innerHTML = html;
    body.querySelectorAll('[data-tab]').forEach((t) => this.tap(t, () => { this._codexTab = t.dataset.tab; this.renderCodex(d, t.dataset.tab); }));
    if (tab === 'khans') body.querySelectorAll('[data-card]').forEach((el) => {
      const open = () => { const i = +el.dataset.card; if (!d.codex[i]) return; this.sfx('open'); this.codexDetail(d, i); };
      el.addEventListener('click', open);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  },
  codexDetail(d, i) {
    const body = this.el['meta-body'], c = KHAN_CARDS[i];
    body.innerHTML = '<button class="btn ghost" type="button" data-back>' + icon('back') + 'بازگشت به خان‌ها</button>' +
      '<div class="codex-detail"><div class="cd-head"><div class="cc-icon">' + icon(KHAN_ICON[i]) + '</div><div><div class="cc-kicker">' + c.title + '</div><h2 class="h1">' + c.name + '</h2></div></div>' +
      '<p class="literary">' + c.summary + '</p>' +
      (c.verse ? '<div class="verse">' + c.verse + '</div>' + (c.verse2 ? '<div class="verse">' + c.verse2 + '</div>' : '') : '') +
      '<div class="fact-row">' + icon('map') + '<span><b>صحنه:</b> ' + c.setting + '</span></div>' +
      '<div class="fact-row">' + icon('alert') + '<span><b>خطرِ خان:</b> ' + c.hazard + '</span></div>' +
      '<div class="fact-row">' + icon('zap') + '<span><b>مکانیک در بازی (اقتباس):</b> ' + KHAN_MECHANICS[i] + '</span></div>' +
      '<p class="src">روایت برگرفته از شاهنامهٔ فردوسی — <a href="' + c.source + '" target="_blank" rel="noopener">متن در گنجور</a>. مکانیک‌های بازی اقتباس‌اند، نه متن شاهنامه.</p></div>';
    body.scrollTop = 0;
    this.tap(body.querySelector('[data-back]'), () => this.openMeta('codex'), 'close');
  },
  // ---- shop
  meta_shop(d) {
    const skins = '<div class="shop-grid">' + SKINS.map((s) => { const owned = d.skins.owned.includes(s.id), on = d.skins.active === s.id; return '<div class="shop-item' + (on ? ' owned' : '') + '"><div class="s-sw" style="--sw:' + s.sw + '">' + icon(owned ? 'check' : 'lock') + '</div><div class="s-name">' + s.name + '</div><div class="s-desc">' + s.desc + '</div><button class="btn sm ' + (on ? 'secondary' : 'primary') + '" type="button" data-skinbuy="' + s.id + '" ' + (on ? 'disabled' : '') + '>' + (on ? 'پوشیده' : owned ? 'بپوش' : icon('gem', 's') + n(s.price)) + '</button></div>'; }).join('') + '</div>';
    return this._section('shirt', 'جامه‌ها — فقط تزئینی؛ هیچ مزیت رقابتی ندارند') + skins +
      this._section('coin', 'سکه‌ها و گوهرها — خرید درون‌برنامه‌ای (تومان)') + '<div id="shop-products"><div class="skeleton sk-card"></div><div class="skeleton sk-card"></div></div>' +
      '<div class="note">پرداخت در این نسخه بدون اتصال به فروشگاه فعال نیست؛ گوهر را با دستاوردها و جایزهٔ روزانه بگیر.</div>';
  },
  bind_shop(d, body) {
    const g = this.game;
    body.querySelectorAll('[data-skinbuy]').forEach((b) => this.tap(b, () => {
      const id = b.dataset.skinbuy, s = SKINS.find((x) => x.id === id);
      if (!d.skins.owned.includes(id)) { if (d.wallet.gems < s.price) { this.toast('گوهر کافی نیست', 'warn'); return; } d.wallet.gems -= s.price; d.skins.owned.push(id); g.platform.event('purchase_cosmetic', { id, price: s.price }); }
      d.skins.active = id; g.store.save(); g.applySkin(); this.sfx('buy'); this.openMeta('shop'); this.refreshMeta();
    }, 'buy'));
    g.platform.api.products().then((ps) => {
      const box = document.getElementById('shop-products'); if (!box) return;
      if (!ps || !ps.length) { box.innerHTML = '<div class="empty">' + icon('wifi-off', 'l') + 'فهرست محصولات در دسترس نیست (آفلاین).<br>سکه‌ها را با بازی و مأموریت‌ها بگیرید.</div>'; return; }
      box.innerHTML = '<div class="shop-grid">' + ps.map((p) => '<div class="shop-item' + (p.kind === 'bundle' ? ' best' : '') + '"><div class="s-ico">' + icon(p.kind === 'gems' ? 'gem' : p.kind === 'bundle' ? 'gift' : 'coin') + '</div><div class="s-name">' + esc(p.title) + '</div><div class="s-price">' + ns(p.price_toman) + ' تومان</div><button class="btn sm primary" type="button" data-buy="' + esc(p.sku) + '">خرید</button></div>').join('') + '</div>';
      box.querySelectorAll('[data-buy]').forEach((b) => this.tap(b, async () => { b.disabled = true; const r = await g.platform.purchase(b.dataset.buy); if (r.ok) { this.sfx('buy'); this.toast('خرید انجام شد', 'ok'); } else if (r.url) location.href = r.url; else this.toast(r.error || 'خرید انجام نشد', 'warn'); b.disabled = false; }, 'buy'));
    });
  },
  // ---- leaderboard
  meta_leaderboard(d) {
    const stats = '<div class="stat-grid">' + this.statHtml('بهترین امتیاز', ns(d.records.best), 'star', true) + this.statHtml('بهترین مسافت', ns(d.records.bestDist), 'route', false, 'متر') + this.statHtml('کل سکه‌ها', ns(d.records.totalCoins), 'coin') + this.statHtml('پیروزی‌ها', n(d.records.victories), 'trophy') + '</div>';
    const ach = ACHIEVEMENTS.map((a) => '<div class="card' + (d.achievements[a.id] ? '' : ' locked') + '"><div class="c-icon ' + (d.achievements[a.id] ? 'cat-gold' : 'cat-slate') + '">' + icon('trophy') + '</div><div class="c-body"><div class="c-title">' + a.name + '</div><div class="c-desc">' + a.desc + '</div></div><span class="tag">' + icon('gem', 'xs') + n(a.gems) + '</span></div>').join('');
    return '<div class="segmented"><button type="button" class="on" data-scope="weekly">هفتگی</button><button type="button" data-scope="all">همه‌ازمان</button></div>' +
      '<div class="leaderboard"><div class="lb-list" id="lb-list"><div class="skeleton sk-card"></div><div class="skeleton sk-card"></div><div class="skeleton sk-card"></div></div></div>' + stats +
      this._section('trophy', 'دستاوردها — ' + n(Object.keys(d.achievements).length) + ' از ' + n(ACHIEVEMENTS.length)) + '<div class="list-stack two">' + ach + '</div>';
  },
  bind_leaderboard(d, body) {
    const g = this.game, api = g.platform.api;
    const load = async (scope) => {
      const box = document.getElementById('lb-list'); if (!box) return;
      const r = await api.leaderboard(scope);
      if (!r || !r.rows || !r.rows.length) { box.innerHTML = '<div class="empty">' + icon('wifi-off', 'l') + 'جدول در دسترس نیست (آفلاین یا بدون حساب).</div>'; return; }
      box.innerHTML = r.rows.map((row) => '<div class="lb-row' + (api.user && row.user_id === api.user.id ? ' me' : '') + '"><span class="rank">' + (row.rank <= 3 ? icon('medal') : n(row.rank)) + '</span><span class="name">' + esc(row.name) + (api.user && row.user_id === api.user.id ? ' (شما)' : '') + '</span><span class="score">' + ns(row.score) + '</span></div>').join('');
    };
    load('weekly');
    body.querySelectorAll('[data-scope]').forEach((t) => this.tap(t, () => { body.querySelectorAll('[data-scope]').forEach((x) => x.classList.remove('on')); t.classList.add('on'); load(t.dataset.scope); }));
  },
  // ---- settings
  meta_settings(d) {
    const s = d.settings;
    const all = Array.isArray(this.game.audio?.MUSIC_STYLES) ? this.game.audio.MUSIC_STYLES.filter((x) => x && x.id && x.id !== 'random') : [];
    const styles = all.length ? all : null;
    const musicStyle = s.musicStyle ?? 'random';
    const styleOpts = [{ id: 'random', label: 'تصادفی — هر سفر تازه' }, ...all].map((x) => [x.id, x.label]);
    return '<div class="settings-grid">' +
      this._section('eye', 'دسترس‌پذیری') +
      this._switch('reducedMotion', 'کاهش حرکت', 'برای حساسیت به سرگیجه') + this._switch('shake', 'لرزش دوربین', '') + this._switch('dynFov', 'زاویهٔ دیدِ پویا', '') + this._switch('lowFlash', 'کاهش فلش و سوسو', '') +
      this._select('digits', 'ارقام', '', [['fa', 'فارسی (۰۱۲۳)'], ['en', 'لاتین (0123)']], s.digits) +
      this._select('textScale', 'اندازهٔ متن', '', [[1, 'عادی'], [1.15, 'بزرگ'], [1.3, 'خیلی بزرگ']], s.textScale) +
      this._section('pointer', 'کنترل') +
      this._switch('haptics', 'لرزش گوشی', '') + this._switch('tapJump', 'پرش با لمس', 'بیرون از آزمون‌ها') +
      this._select('swipeSens', 'حساسیت سوایپ', '', [['high', 'زیاد'], ['normal', 'معمولی'], ['low', 'کم']], s.swipeSens) +
      this._section('music', 'صدا') +
      this._range('music', 'موسیقی', s.music) + this._range('sfx', 'جلوه‌های صوتی', s.sfx) + this._range('ambient', 'صداهای محیطی', s.ambient ?? 0.6, 'باد، آب و آوای هر خان') + this._range('ui', 'صدای منوها', s.ui ?? 0.8, 'لمس دکمه‌ها و بازشدن صفحه‌ها') +
      (styles ? this._select('musicStyle', 'سبک موسیقی', 'هر سفر از این سبک‌ها برمی‌گزیند', styleOpts[0], musicStyle) : '') +
      this._section('image', 'گرافیک') +
      this._select('quality', 'کیفیت گرافیک', '', [['auto', 'خودکار'], ['low', 'کم'], ['medium', 'متوسط'], ['high', 'بالا']], s.quality) +
      '<div class="note">تغییر کیفیت گرافیک از اجرای بعدی اعمال می‌شود.</div>' +
      '<div class="note">هفت‌خان نسخهٔ ' + n(APP_VERSION) + ' · ذخیره‌سازی نسخهٔ ' + n(this.game.store.data.v) + '</div></div>';
  },
  bind_settings(d, body) {
    const g = this.game, s = d.settings;
    this._bindSwitches(body);
    body.querySelectorAll('[data-sel]').forEach((el) => el.addEventListener('change', () => {
      const k = el.dataset.sel; s[k] = k === 'textScale' ? +el.value : el.value;
      if (k === 'musicStyle' && typeof g.audio.setMusicStyle === 'function') g.audio.setMusicStyle(s.musicStyle);
      g.store.save(); this.sfx('click'); this.applyAccessibility();
      if (k === 'musicStyle') { this.toast('سبک موسیقی ذخیره شد', 'ok'); } else this.openMeta('settings');
    }));
    body.querySelectorAll('[data-r]').forEach((el) => el.addEventListener('input', () => { s[el.dataset.r] = +el.value; el.style.setProperty('--v', Math.round(+el.value * 100) + '%'); const lab = body.querySelector('[data-rv="' + el.dataset.r + '"]'); if (lab) lab.textContent = n(Math.round(+el.value * 100)) + '٪'; g.store.save(); this.pushVolumes(); this.syncQuickToggles(); }));
  },
  // ---- account
  meta_account(d) {
    const api = this.game.platform.api;
    if (api.loggedIn) return '<div class="acc-head"><div class="acc-avatar">' + icon('user') + '</div><h2 class="h2">' + esc(api.user?.name || 'بازیکن') + '</h2><p class="caption">' + esc(api.user?.phone || '') + '</p></div>' +
      '<div class="stat-grid cols-2">' + this.statHtml('گوهر در حساب', n(api.user?.gems ?? 0), 'gem') + this.statHtml('سکه‌ها', n(d.wallet.coins), 'coin') + '</div>' +
      '<div class="note">پیشرفت شما به‌صورت خودکار با ابر هم‌گام می‌شود.</div><div class="list-stack"><button class="btn primary" type="button" id="btn-sync">' + icon('cloud') + 'هم‌گام‌سازی دستی</button><button class="btn danger" type="button" id="btn-logout">' + icon('logout') + 'خروج از حساب</button></div>';
    return '<div class="acc-head"><div class="acc-avatar">' + icon('user') + '</div><h2 class="h2">ورود با شمارهٔ موبایل</h2></div>' +
      '<div class="note">با شمارهٔ موبایل وارد شوید تا پیشرفت، خریدها و امتیازهای شما در ابر ذخیره شود و در جدول امتیازها قرار بگیرید.' + (this.game.platform.caps && !api.base ? ' (در این نسخه سرور ابری تنظیم نشده است.)' : '') + '</div>' +
      '<div class="otp-row"><input class="input" id="acc-phone" type="tel" placeholder="۰۹۱۲۱۲۳۴۵۶۷" maxlength="11" inputmode="numeric" autocomplete="tel"><button class="btn primary" type="button" id="btn-otp">کد بگیر</button></div>' +
      '<div class="otp-row hidden" id="otp-row"><input class="input" id="acc-code" type="text" placeholder="کد" maxlength="6" inputmode="numeric" autocomplete="one-time-code"><button class="btn primary" type="button" id="btn-verify">ورود</button></div>' +
      '<div class="note" id="acc-msg"></div>';
  },
  bind_account(d, body) {
    const g = this.game, api = g.platform.api;
    const norm = (p) => p.replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/\D/g, '');
    if (api.loggedIn) {
      this.tap(body.querySelector('#btn-sync'), async () => {
        const remote = await api.pullSave(); const local = d.cloud.updatedAt || 0; const remoteT = remote && remote.save && remote.save.cloud ? remote.save.cloud.updatedAt || 0 : 0;
        if (remote && remote.save && remoteT > local) { Object.assign(d, remote.save); g.store.save(); this.toast('ذخیرهٔ ابری جدیدتر بود — بازیابی شد', 'ok'); this.refreshMeta(); }
        else { const ok = await api.pushSave(d.snapshot()); this.toast(ok ? 'ذخیرهٔ ابری انجام شد' : 'هم‌گام‌سازی ناموفق بود', ok ? 'ok' : 'warn'); }
        const me = await api.fetchProfile(); if (me && me.wallet) { let changed = false; if (me.wallet.gems > d.wallet.gems) { d.wallet.gems = me.wallet.gems; changed = true; } if (me.wallet.coins > d.wallet.coins) { d.wallet.coins = me.wallet.coins; changed = true; } if (changed) g.store.save(); }
      });
      this.tap(body.querySelector('#btn-logout'), () => { api.logout(); this.openMeta('account'); this.refreshMeta(); }, 'close');
      return;
    }
    this.tap(body.querySelector('#btn-otp'), async () => {
      const p = norm(body.querySelector('#acc-phone').value); if (!/^9\d{9}$/.test(p)) { body.querySelector('#acc-msg').textContent = 'شمارهٔ موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷)'; return; }
      try { const r = await api.requestOtp('0' + p); body.querySelector('#acc-msg').textContent = r.devCode ? 'کد (حالت آزمایش): ' + r.devCode : 'کد پیامک شد'; body.querySelector('#otp-row').classList.remove('hidden'); } catch (e) { body.querySelector('#acc-msg').textContent = 'خطا: ' + e.message; }
    });
    this.tap(body.querySelector('#btn-verify'), async () => {
      try { await api.verifyOtp('0' + norm(body.querySelector('#acc-phone').value), body.querySelector('#acc-code').value, d.player.deviceId || (d.player.deviceId = crypto.randomUUID())); g.store.save(); await api.pushSave(d.snapshot()); this.toast('خوش آمدید!', 'ok'); this.openMeta('account'); this.refreshMeta(); } catch (e) { body.querySelector('#acc-msg').textContent = 'کد نادرست است'; }
    });
  },
};
Object.assign(UI, META);
