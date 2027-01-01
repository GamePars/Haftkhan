// HUD + in-run messaging behaviour (digits, heat bar, action prompt, lane cues, coach slow-motion, queue rules).
// Run via hk_harness.py (needs window.HUD / window.Notify — exposed by main.js for QA).
(() => {
  const R = { errors: [], checks: [] }; const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok, extra }); if (!ok) R.errors.push('CHECK FAILED: ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); };
  const origErr = console.error; console.error = (...a) => { R.errors.push('console.error: ' + a.map(String).join(' ').slice(0, 300)); };
  const G = game; const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn && fn() === false) return i / 60; G.t += 1 / 60; G.update(1 / 60); } return sec; };
  const vis = (sel) => { const el = document.querySelector(sel); return !!el && !el.classList.contains('hidden') && !el.classList.contains('on') === false ? el.classList.contains('on') : !el.classList.contains('hidden'); };
  try {
    document.getElementById('btn-daily-close')?.click();
    localStorage.removeItem('hk_save'); G.store.load();
    G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.graceT = 1e9; step(0.5); // HUD behaviour only: no random death
    // digits
    const s = G.store.data.settings; s.digits = 'en'; UI.applyAccessibility();
    HUD.hud({ score: 1234, coins: 5, dist: 99, khanNum: 'x', khanName: 'y', khanFrac: 0.5, khan: 0 });
    check('settings: Latin digits render in the HUD', document.getElementById('score').textContent === '1,234', document.getElementById('score').textContent);
    s.digits = 'fa'; UI.applyAccessibility();
    HUD.hud({ score: 1234, coins: 5, dist: 99, khanNum: 'x', khanName: 'y', khanFrac: 0.5, khan: 0 });
    check('settings: Persian digits render in the HUD', document.getElementById('score').textContent.includes('۱'), document.getElementById('score').textContent);
    check('hud: seven khan pips', document.querySelectorAll('#khan-pips i').length === 7);
    // heat bar
    HUD.thirst(20); HUD.hasHeat(true); check('hud: heat bar shows and flags danger', !document.getElementById('heat').classList.contains('hidden') && document.getElementById('heat').classList.contains('danger'));
    HUD.thirst(null); HUD.hasHeat(false); check('hud: heat bar hides', document.getElementById('heat').classList.contains('hidden'));
    // action prompt
    Notify.prompt('counter', 1.15, 'اکنون بزن!'); step(0.1); check('hud: window prompt visible with its label', document.getElementById('nb-prompt').classList.contains('on') && document.querySelector('#nb-prompt .pr-label').textContent.includes('بزن'));
    Notify.promptTime(0.6); step(0.05); check('hud: prompt ring follows the remaining window time', +document.querySelector('#nb-prompt .pg').style.strokeDashoffset > 0);
    Notify.clearPrompt(); check('hud: window prompt hides', !document.getElementById('nb-prompt').classList.contains('on'));
    // lane cues (3D decals on the road)
    Notify.telegraph([2], 1, 2, 'lion'); step(0.3);
    check('hud: telegraphed lane and the safe lane are marked on the road', Notify.markers[2].visible && Notify.markers[1].visible && !Notify.markers[0].visible);
    check('hud: the safe lane cue is turquoise, the attacked lane is not', Notify.markers[1].material.color.getHexString() === '7be0c8' && Notify.markers[2].material.color.getHexString() !== '7be0c8');
    step(2.5); check('hud: lane cues fade out by themselves', !Notify.markers[2].visible && !Notify.markers[1].visible);
    // coach card + slow motion
    const ok = G.coach('low', { gesture: 'up', title: 'بپر!', sub: 'x' }, 3);
    check('coach: card shows and the game slows down', ok && document.getElementById('nb-coach').classList.contains('on') && G.slowT > 0.5 && document.querySelector('#nb-coach .coach-gesture svg') !== null);
    check('coach: second coach is refused while one is active', G.coach('high', { gesture: 'down', title: 'y' }, 3) === false);
    G.coachDone('low'); check('coach: matching action dismisses the card', !document.getElementById('nb-coach').classList.contains('on') && G.slowT <= 0.25);
    const before = G.store.data.settings.hintsShown?.coach_test; check('coachOnce: persisted once', (G.coachOnce('coach_test', { gesture: 'tap', title: 'z' }, 3) === true) && G.coachOnce('coach_test', { gesture: 'tap', title: 'z' }, 3) === false && !before);
    G.coachDone();
    // queue rules in the real game
    for (let i = 0; i < 5; i++) G.toast('پیام شماره ' + i);
    R.info = { q: Notify.q.queue.length, vis: Notify.q.visible && Notify.q.visible.text, stats: Notify.q.stats };
    check('messaging: five rapid messages → one visible at a time and a capped waiting list', document.querySelectorAll('#nb-msg').length === 1 && document.getElementById('nb-msg').classList.contains('on') && Notify.q.queue.length <= 3);
    step(0.1); Notify.danger('خطر!'); check('messaging: a danger message preempts the visible one', document.querySelector('#nb-msg .nb-text').textContent === 'خطر!');
    step(3.5); // let the queue settle
    Notify.banner({ title: 'خان تازه', sub: 'x', ttl: 3 });
    check('messaging: a banner takes over the text lane (visible message hidden)', !document.getElementById('nb-msg').classList.contains('on'));
    const r0 = G.toast('منتظرِ کارت'); check('messaging: plain text waits while the banner is up', r0 === 'queued' && !document.getElementById('nb-msg').classList.contains('on'), r0);
    Notify.danger('خطرِ ناگهانی'); step(0.05);
    check('messaging: a danger interrupts the banner and shows at once', !document.getElementById('nb-banner').classList.contains('on') && document.querySelector('#nb-msg .nb-text').textContent === 'خطرِ ناگهانی');
    G.khan = 2; G.encounterDone = false; G.zoneDist = G.trialAt(2) + 1; step(0.1);
    R.info.trial = { boss: G.boss && G.boss.id, delay: G.bossBarDelay, hidden: document.getElementById('trial').classList.contains('hidden'), state: G.state, khan: G.khan };
    check('messaging: trial strip waits for the trial title card', !!G.boss && document.getElementById('trial').classList.contains('hidden'), R.info.trial);
    step(3.5); // coach slow-motion stretches game time: 2.4 s of trial + the first-encounter coach
    check('messaging: trial strip shows the objective and phase pips', !document.getElementById('trial').classList.contains('hidden') && document.getElementById('boss-name').textContent.length > 3, { boss: !!G.boss, delay: G.bossBarDelay, hidden: document.getElementById('trial').classList.contains('hidden'), name: document.getElementById('boss-name').textContent, state: G.state });
    const n = Notify.q.stats.dropped; G.toast('نایس'); check('messaging: plain text is dropped during a boss trial', Notify.q.stats.dropped === n + 1);
    const feed0 = Notify.q.feed.length; G.deferUnlock('book', 'کارت تازه'); check('messaging: unlocks are deferred to the results feed, not shown in-run', Notify.q.feed.length === feed0 + 1 && document.getElementById('nb-badge').classList.contains('on'));
    check('messaging: results feed drains once', Notify.drainFeed().length === feed0 + 1 && Notify.drainFeed().length === 0);
    G.pause(); const t0 = Notify.time; step(1); check('messaging: timers freeze while paused', Math.abs(Notify.time - t0) < 1e-6); G.resume();
    G.boss = null; G.toMenu();
  } catch (e) { R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e))); }
  R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass;
  return JSON.stringify(R);
})()
