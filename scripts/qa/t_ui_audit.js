// DOM layout audit over every screen of the game (run through hk_harness.py):
//   python3 -I scripts/qa/hk_harness.py --url http://127.0.0.1:8791/index.html --js-file scripts/qa/t_ui_audit.js \
//           [--w 390 --h 844] [--shots-dir /tmp/ui-shots/audit] [--init "window.__auditSafe=34"]
// Per screen it reports:
//   tap        interactive elements smaller than 44×44 px (or partly outside the viewport)
//   clipped    boxes / text that stick out of a clipping ancestor (overflow hidden/auto) in a non-scrollable axis
//   text       text overflow (ellipsis / cut glyphs), tiny type (< 12 px), break-all, LTR on Persian text, cramped line-height
//   aligned    sibling groups that are almost (≤ 8 px) but not exactly (±1 px) aligned
//   gaps       sibling groups whose consecutive gaps differ by more than 1 px
//   overlap    visible leaf boxes that overlap each other (badges / ornaments excluded)
// Optional knobs (via --init): window.__auditSafe = 34  → test-only override of the safe-area tokens (--sat/--sab)
//                            window.__auditText = 1.3 → text scale 130 % ; window.__auditOnly = 'home' → name filter
//                            window.__auditShot = false → no screenshots
(async () => {
  const G = game, U = UI; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const SAFE = +window.__auditSafe || 0, TEXT = +window.__auditText || 0, ONLY = window.__auditOnly || '';
  const SHOT = window.__auditShot !== false && typeof window.__snap === 'function';
  const TOL = 1, MIN = 44;
  const R = { config: { w: innerWidth, h: innerHeight, safe: SAFE, text: TEXT }, screens: [], totals: {}, errors: [] };
  const origErr = console.error; console.error = (...a) => R.errors.push('console.error: ' + a.map(String).join(' ').slice(0, 300));
  // test-only override of the safe-area tokens (the design system reads --sat/--sab; a real device sets them from env())
  if (SAFE) { const st = document.createElement('style'); st.id = 'audit-safe-override'; st.textContent = ':root{--sat:' + SAFE + 'px !important;--sab:' + SAFE + 'px !important}'; document.head.appendChild(st); }
  if (TEXT) { G.store.data.settings.textScale = TEXT; U.applyAccessibility(); }
  const settle = () => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* infinite */ } });
  const renderScene = G.renderer.render.bind(G.renderer); G.renderer.render = () => {};
  const SCENE = new Set(['splash', 'daily', 'home-fresh', 'profile', 'mode', 'blessing', 'blessing-midrun', 'home-xl', 'toast']);
  const step = (sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { G.t += 1 / 60; G.update(1 / 60); } };
  const hide = (id) => document.getElementById(id).classList.add('hidden');
  const show = (id) => document.getElementById(id).classList.remove('hidden');

  // ---------------------------------------------------------------- measurement
  const cs = (el) => getComputedStyle(el);
  const vis = (el) => { const s = cs(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const desc = (el) => { const t = el.tagName.toLowerCase(); let s = t + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].filter((c) => c !== 'hidden').slice(0, 2).join('.') : ''); const d = el.dataset && Object.keys(el.dataset).find((k) => el.dataset[k] !== undefined && typeof el.dataset[k] === 'string' && el.dataset[k] !== ''); if (d && !/icon/.test(d)) s += '[' + d + '=' + el.dataset[d] + ']'; const tx = (el.textContent || '').trim().replace(/\s+/g, ' '); return s + (tx ? ' «' + tx.slice(0, 22) + (tx.length > 22 ? '…' : '') + '»' : ''); };
  const box = (r) => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(',');
  const INTERACTIVE = 'button,a[href],input,select,textarea,[role="button"],[role="switch"],[role="tab"],[data-sw],[data-open],[data-quick],[data-skin],[data-tab],[data-skill],[data-up],[data-claim],[data-skinbuy],[data-buy],[data-close],[data-close-sheet],[data-blessing],[data-khan],[data-card],[data-scope],[data-back],[data-fin]';
  const isText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
  const FA = /[\u0600-\u06FF]/;

  /** visible top-level layers, top-most first, stopping after the first opaque one (layers under it are covered) */
  function activeRoots() {
    const all = [...document.querySelectorAll('.ui, #hud')].filter((el) => !el.classList.contains('hidden') && vis(el) && !el.classList.contains('out'));
    all.sort((a, b) => (+cs(b).zIndex || 0) - (+cs(a).zIndex || 0));
    const out = [];
    for (const el of all) { out.push(el); const s = cs(el); const m = s.backgroundColor.match(/rgba?\(([^)]+)\)/); const a = m ? (m[1].split(',')[3] === undefined ? 1 : +m[1].split(',')[3]) : 0; if (a >= 0.9 || s.backgroundImage !== 'none') break; }
    return out;
  }
  const transformed = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (e === document.body) break; if (cs(e).transform !== 'none') return true; } return false; };
  const insideScroller = (el, axis) => { for (let p = el.parentElement; p; p = p.parentElement) if (scrollable(p, axis)) return true; return false; };
  /** rect of an element clipped by every clipping ancestor and the viewport */
  function visibleRect(el) {
    const r = el.getBoundingClientRect(); let l = Math.max(0, r.left), t = Math.max(0, r.top), rr = Math.min(innerWidth, r.right), b = Math.min(innerHeight, r.bottom);
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) { const s = cs(p); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue; const pr = p.getBoundingClientRect(); if (s.overflowX !== 'visible') { l = Math.max(l, pr.left); rr = Math.min(rr, pr.right); } if (s.overflowY !== 'visible') { t = Math.max(t, pr.top); b = Math.min(b, pr.bottom); } }
    return { left: l, top: t, right: rr, bottom: b, width: rr - l, height: b - t };
  }
  const SKIP = '.badge, .dialog-orn, .sheet-grab, .map-trail, .pips, .bar, .c-lv, .switch, .skin-dot .ic, .skeleton, .splash-bar i';
  function scrollable(el, axis) {
    const s = cs(el); const o = axis === 'x' ? s.overflowX : s.overflowY;
    return (o === 'auto' || o === 'scroll') && (axis === 'x' ? el.scrollWidth > el.clientWidth + 1 : el.scrollHeight > el.clientHeight + 1);
  }
  function clipAncestor(el) {
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const s = cs(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') return p;
    }
    return null;
  }
  function measure(name) {
    if (ONLY && !name.includes(ONLY)) return null;
    const roots = activeRoots();
    const S = { name, counts: {}, issues: [] };
    const add = (type, el, detail) => { S.counts[type] = (S.counts[type] || 0) + 1; if (S.issues.length < 60) S.issues.push({ type, el: el ? desc(el) : '', box: el ? box(el.getBoundingClientRect()) : '', detail }); };
    const els = []; roots.forEach((r) => r.querySelectorAll('*').forEach((e) => { if (!e.closest('.hidden') && vis(e)) els.push(e); }));
    const rootSet = new Set(roots);
    // ---- tap targets
    const seen = new Set();
    for (const el of els) {
      if (!el.matches(INTERACTIVE) || seen.has(el)) continue; seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width < MIN - 0.5 || r.height < MIN - 0.5) add('tap', el, Math.round(r.width) + '×' + Math.round(r.height));
      else { const v = visibleRect(el); const partial = v.height >= 1 && v.width >= 1 && (v.height < MIN - 0.5 || v.width < MIN - 0.5); if (partial && !insideScroller(el, 'y') && !insideScroller(el, 'x')) add('tapOffscreen', el, 'visible part ' + Math.round(v.width) + '×' + Math.round(v.height)); }
    }
    // ---- clipped boxes + text overflow
    const reported = new Set();
    for (const el of els) {
      if (el.closest('svg') || el.tagName.toLowerCase() === 'svg' || el.matches('.dialog-orn, .sheet-grab, .map-trail, .splash-bar i')) continue;
      const r = el.getBoundingClientRect();
      const c = clipAncestor(el);
      if (c) {
        const cr = c.getBoundingClientRect();
        const ox = r.right > cr.right + TOL || r.left < cr.left - TOL, oy = r.bottom > cr.bottom + TOL || r.top < cr.top - TOL;
        if ((ox && !scrollable(c, 'x')) || (oy && !scrollable(c, 'y'))) {
          // only the outermost offending descendant of that clipper is reported (children inherit the clip)
          let outer = el; for (let p = el.parentElement; p && p !== c; p = p.parentElement) { const pr = p.getBoundingClientRect(); const px = pr.right > cr.right + TOL || pr.left < cr.left - TOL, py = pr.bottom > cr.bottom + TOL || pr.top < cr.top - TOL; if ((px && !scrollable(c, 'x')) || (py && !scrollable(c, 'y'))) outer = p; else break; }
          if (!reported.has(outer)) { reported.add(outer); add('clipped', outer, 'beyond ' + desc(c) + ' ' + box(cr)); continue; }
          if (reported.has(el)) continue;
        }
      }
      if (el.matches('input, select')) continue;
      if (!isText(el)) continue;
      const s = cs(el);
      // union of the text-node rects (absolutely positioned descendants such as badges are ignored)
      let l = Infinity, rr = -Infinity, t = Infinity, b = -Infinity; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = tw.nextNode(); node; node = tw.nextNode()) {
        if (!node.textContent.trim()) continue;
        let pos = node.parentElement, abs = false; for (let p = pos; p && p !== el; p = p.parentElement) if (['absolute', 'fixed'].includes(cs(p).position)) { abs = true; break; }
        if (abs) continue;
        const rg = document.createRange(); rg.selectNodeContents(node); for (const q of rg.getClientRects()) { if (!q.width) continue; l = Math.min(l, q.left); rr = Math.max(rr, q.right); t = Math.min(t, q.top); b = Math.max(b, q.bottom); }
      }
      if (rr === -Infinity) continue;
      let over = '';
      const selfClip = s.overflowX !== 'visible' || s.overflowY !== 'visible';
      const box_ = selfClip ? r : c ? c.getBoundingClientRect() : null;
      if (box_ && (rr > box_.right + TOL || l < box_.left - TOL)) {
        if (s.textOverflow === 'ellipsis' && selfClip) add('ellipsed', el, '«' + (el.textContent || '').trim().slice(0, 20) + '»');
        else over = (s.whiteSpace === 'nowrap' ? 'nowrap text' : 'text') + ' wider than box (' + Math.round(rr - l) + '>' + Math.round(box_.width) + ')';
      }
      if (over && !reported.has(el)) { reported.add(el); add('text', el, over); }
    }
    // ---- typography
    const smallSeen = new Set();
    for (const el of els) {
      if (!isText(el) || el.closest('svg')) continue;
      const s = cs(el), fs = parseFloat(s.fontSize);
      if (fs > 0.5 && fs < 12 - 0.01 && !smallSeen.has(el.className + fs)) { smallSeen.add(el.className + fs); add('tinyText', el, fs.toFixed(1) + 'px'); }
      if (s.wordBreak === 'break-all' || s.overflowWrap === 'anywhere') add('breakAll', el, '');
      if (s.direction === 'ltr' && FA.test(el.textContent) && !el.matches('input, .num, [dir]')) add('dir', el, 'ltr on Persian');
      if (s.textAlign === 'left' && FA.test(el.textContent)) add('dir', el, 'text-align:left on Persian');
      const lh = s.lineHeight.endsWith('px') ? parseFloat(s.lineHeight) / fs : parseFloat(s.lineHeight);
      if (lh && lh < 1.45 && el.getBoundingClientRect().height > parseFloat(s.fontSize) * 1.6 && (el.textContent || '').trim().length > 24) add('lineHeight', el, lh.toFixed(2));
    }
    // ---- sibling alignment + gaps (peer groups)
    for (const el of els) {
      const s = cs(el); if (!(s.display.includes('flex') || s.display.includes('grid'))) continue;
      if (el.matches('.pips, .bar, .c-lv') || cs(el).alignItems === 'baseline') continue;
      const shown = [...el.children].filter((k) => vis(k) && !k.classList.contains('hidden') && !k.matches('svg'));
      if (shown.some((k) => ['absolute', 'fixed', 'sticky'].includes(cs(k).position) && !k.matches(SKIP))) continue; // positioned children break the reading order
      const kids = shown.filter((k) => !k.matches(SKIP) && !transformed(k));
      if (kids.length < 2 || kids.length > 8) continue;
      if (s.display.includes('grid') && s.gridTemplateColumns.split(' ').length > 1 && kids.length > +s.gridTemplateColumns.split(' ').length) continue; // wrapping grid: rows are not one group
      const rs = kids.map((k) => k.getBoundingClientRect());
      const rowOverlap = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      const colOverlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const rowish = rs.slice(1).every((r, i) => rowOverlap(rs[0], r) > Math.min(rs[0].height, r.height) * 0.5) && rs.slice(1).every((r, i) => colOverlap(rs[0], r) <= 0);
      const colish = rs.slice(1).every((r, i) => colOverlap(rs[0], r) > Math.min(rs[0].width, r.width) * 0.5) && rs.slice(1).every((r, i) => rowOverlap(rs[0], r) <= 0);
      if (!rowish && !colish) continue;
      const near = (vals) => Math.max(...vals) - Math.min(...vals);
      if (rowish) {
        const d = [near(rs.map((r) => r.top)), near(rs.map((r) => r.bottom)), near(rs.map((r) => r.top + r.height / 2))];
        if (Math.min(...d) > TOL && Math.min(...d) <= 8) add('aligned', el, 'row tops ' + rs.map((r) => Math.round(r.top * 10) / 10).join('/') + ' heights ' + rs.map((r) => Math.round(r.height)).join('/'));
        const gaps = rs.slice(1).map((r, i) => Math.round((r.left - rs[i].right) * 10) / 10);
        if (gaps.every((g) => g >= -TOL) && near(gaps) > TOL) add('gaps', el, 'row gaps ' + gaps.join('/'));
      } else {
        const d = [near(rs.map((r) => r.right)), near(rs.map((r) => r.left)), near(rs.map((r) => r.left + r.width / 2))];
        if (Math.min(...d) > TOL && Math.min(...d) <= 8) add('aligned', el, 'column starts ' + rs.map((r) => Math.round(r.right * 10) / 10).join('/'));
        const gaps = rs.slice(1).map((r, i) => Math.round((r.top - rs[i].bottom) * 10) / 10);
        if (gaps.every((g) => g >= -TOL) && near(gaps) > TOL) add('gaps', el, 'column gaps ' + gaps.join('/'));
      }
    }
    // ---- overlaps between visible leaf boxes
    const leaves = els.filter((e) => !e.closest('svg') && (e.matches(INTERACTIVE) || (e.children.length === 0 && isText(e))) && !e.matches(SKIP) && !['absolute', 'fixed', 'sticky'].includes(cs(e).position) && !e.closest('.over-actions, .sticky-ok'));
    const rootOf = (e) => { for (let p = e; p; p = p.parentElement) if (rootSet.has(p)) return p; return null; };
    const hits = [];
    for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
      const a = leaves[i], b = leaves[j]; if (a.contains(b) || b.contains(a) || rootOf(a) !== rootOf(b)) continue;
      const ra = visibleRect(a), rb = visibleRect(b);
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > TOL && h > TOL) hits.push({ a, b, area: w * h, w, h });
    }
    hits.sort((x, y) => y.area - x.area); hits.slice(0, 10).forEach((h) => add('overlap', h.a, '<-> ' + desc(h.b) + ' ' + Math.round(h.w) + '×' + Math.round(h.h)));
    R.screens.push(S); return S;
  }
  const snap = async (name) => { settle(); if (SCENE.has(name)) renderScene(G.scene, G.camera); if (ONLY && !name.includes(ONLY)) return; await wait(90); if (SHOT) await window.__snap(name); };

  try {
    document.getElementById('btn-daily-close')?.click();
    localStorage.removeItem('hk_save'); G.store.load(); U.refreshMeta();
    // splash
    U.el['boot-splash'].classList.remove('hidden', 'out'); renderScene(G.scene, G.camera); await snap('splash'); measure('splash'); U._booted = false; U.bootDone(); await wait(400);
    U._dailyShown = ''; U.showDailyIfAvailable(); await wait(80);
    await snap('daily'); measure('daily'); document.getElementById('btn-daily-close')?.click();
    for (let i = 0; i < 6; i++) step(0.5);
    await snap('home-fresh'); measure('home-fresh');
    U.showProfile(); await snap('profile'); measure('profile'); U.closeSheets(); U.showScreen('menu');
    document.getElementById('btn-start').click(); await snap('mode'); measure('mode'); document.getElementById('btn-mode-close').click();
    G.store.update((s) => { s.campaign.cleared = [true, true, true, false, false, false, false]; s.campaign.unlocked = 4; s.wallet.coins = 1250; s.wallet.gems = 7; s.records.best = 12345; s.records.khanBest = 4; s.records.victories = 2; s.records.bestDist = 2210; s.records.totalCoins = 3300; s.rakhsh.bond = 2; s.rakhsh.xp = 70; s.codex = [true, true, true, true, false, false, false]; s.treasure = ['relic_lion', 'relic_spring', 'relic_dragon']; s.upgrades = { feather: 1, mace: 0, magnet: 2, headstart: 0, life: 0, coinmul: 1 }; });
    U.refreshMeta(); await snap('home-progress'); measure('home-progress');
    U.openMap(); await snap('map'); measure('map'); document.querySelector('.map-tile[data-khan="5"]').click(); await snap('map-locked'); measure('map-locked'); U.showScreen('menu');
    G.startRun('campaign', 0); await snap('blessing'); measure('blessing'); G.cancelBlessing();
    G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; step(1); G.blessings = ['keen_eye', 'divine_guard']; G.offerMidRunBlessing();
    await snap('blessing-midrun'); measure('blessing-midrun'); G.selectBlessing(G.blessingOffer[0]);
    G.pause(); await snap('pause'); measure('pause'); G.resume();
    G.livesLeft = 99; G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6;
    for (let z = 0; z < 7; z++) { G.startKhan = z; G.khan = -1; G.zoneDist = 400 - 150 + 1; G.encounterDone = false; step(0.3); }
    G.won = true; G.completed = true; G.khan = 6; G.boss = null; G.state = 'running'; G.actions = { jumps: 14, ducks: 9, dodges: 22, counters: 5, perfects: 41 }; G.combo.best = 12; G.finalizeRun();
    await wait(700); await snap('over-complete'); measure('over-complete');
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.guardCharges = 0; G.freeRevives = 0; G.livesLeft = 0; G.graceT = 0;
    step(1); G.deathCause = 'dragon'; G.die(); step(2.5);
    await wait(700); await snap('over-failed'); measure('over-failed');
    U.over({ score: 4321, best: 12345, coins: 38, dist: 1240, newBest: true, cause: 'witch', tip: 'توهم سایه ندارد و بنفش می‌تپد؛ از میان همان یکی بگذر.', khan: 4, mode: 'campaign', bestCombo: 7, actions: { jumps: 21, ducks: 6, dodges: 14, counters: 3, perfects: 27 }, blessings: ['پناه ایزدی'], cleared: [true, true, true, false, false, false, false], next: { kind: 'mission', text: 'سفرنامه: ۵۰ سکه در یک سفر جمع کنید' },
      feed: [{ icon: 'mission', text: 'مأموریت کامل شد: ۴۰ بار بپرید', tag: '+۱۰۰ سکه' }, { icon: 'achievement', text: 'دستاورد: تاخت بلند', tag: '+۱ گوهر' }, { icon: 'codex', text: 'کارت تازه در شاهنامه‌نامه: چشمهٔ جادو' }, { icon: 'bond', text: 'پیوند رستم و رخش: سطح ۳' }],
      done: [{ def: { text: '۴۰ بار بپرید', reward: 100 } }], achievements: [{ name: 'تاخت بلند', gems: 1 }] });
    await wait(700); await snap('over-feed'); measure('over-feed');
    U.over({ reviveOnly: true, canRevive: true, cause: 'timeout', khan: 2 }); await snap('revive'); measure('revive');
    G.toMenu(); U.refreshMeta();
    G.store.update((s) => { ['lion', 'mirage', 'dragon', 'witch', 'olad', 'arjang', 'div'].forEach((k) => { s.bestiary[k] = true; }); s.achievements = { a_first: true, a_1000: true, a_boss_lion: true }; });
    for (const k of ['rakhsh', 'upgrades', 'missions', 'shop', 'leaderboard', 'account', 'settings']) { U.openMeta(k); await wait(120); await snap('meta-' + k); measure('meta-' + k); const mb = document.getElementById('meta-body'); if (mb.scrollHeight > mb.clientHeight + 4) { mb.scrollTop = mb.scrollHeight; await wait(60); measure('meta-' + k + '-end'); mb.scrollTop = 0; } hide('screen-meta'); }
    const tabs = { khans: 'codex-khans', chars: 'codex-chars', beasts: 'codex-beasts', treasure: 'codex-treasure' };
    U.openMeta('codex'); await wait(100); await snap('codex-khans'); measure('codex-khans');
    document.querySelector('#meta-body [data-card="3"]')?.click(); await wait(100); await snap('codex-detail'); measure('codex-detail'); const mb2 = document.getElementById('meta-body'); if (mb2.scrollHeight > mb2.clientHeight + 4) { mb2.scrollTop = mb2.scrollHeight; await wait(60); measure('codex-detail-end'); mb2.scrollTop = 0; }
    U.openMeta('codex');
    for (const t of ['chars', 'beasts', 'treasure']) { document.querySelector('#meta-body [data-tab="' + t + '"]')?.click(); await wait(100); await snap(tabs[t]); measure(tabs[t]); const mb = document.getElementById('meta-body'); if (mb.scrollHeight > mb.clientHeight + 4) { mb.scrollTop = mb.scrollHeight; await wait(60); measure(tabs[t] + '-end'); mb.scrollTop = 0; } }
    hide('screen-meta');
    const s = G.store.data.settings; s.textScale = TEXT || 1.3; U.applyAccessibility();
    U.openMeta('settings'); await wait(120); await snap('settings-xl'); measure('settings-xl'); hide('screen-meta');
    U.showScreen('menu'); U.refreshMeta(); await snap('home-xl'); measure('home-xl'); s.textScale = 1; U.applyAccessibility(); U.refreshMeta();
    U.toast('جایزهٔ روزانه: ۵۰ سکه و ۱ گوهر'); await snap('toast'); measure('toast');
    U.showScreen('menu'); U.refreshMeta();
  } catch (e) { R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e))); }
  if (ONLY) R.screens = R.screens.filter((s) => s.name.includes(ONLY));
  for (const s of R.screens) for (const k in s.counts) R.totals[k] = (R.totals[k] || 0) + s.counts[k];
  R.total = Object.values(R.totals).reduce((a, b) => a + b, 0);
  R.perScreen = R.screens.map((s) => s.name + ':' + Object.entries(s.counts).map(([k, v]) => k + '=' + v).join(','));
  return JSON.stringify(R);
})()
