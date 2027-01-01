// Campaign content (events.js): side objectives resolve and pay, fragments are saved additively, puzzles resolve, the
// «راه» choice applies, environmental events telegraph and end — plus the pacing measurement (seconds per khan, bot).
// Run via hk_harness.py --shots-dir (optional).
(async () => {
  const G = game; const R = { errors: [], checks: [], shots: [], pacing: {} };
  const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok, extra }); if (!ok) R.errors.push('CHECK FAILED: ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); };
  const oe = console.error; console.error = (...a) => { const m = a.map(String).join(' '); if (!m.includes('501')) R.errors.push(m.slice(0, 300)); };
  window.addEventListener('error', (e) => R.errors.push('window: ' + e.message));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const snap = async (name) => { if (!window.__snap) return; try { G.renderer.render(G.scene, G.camera); } catch (e) { R.errors.push('render ' + name + ': ' + String(e.message).slice(0, 200)); } await wait(60); await window.__snap(name); R.shots.push(name); };
  const realUpdate = G.update.bind(G); let manual = false; G.update = (dt) => { if (manual) realUpdate(dt); }; // hold the rAF loop
  const step = (n, fn) => { manual = true; for (let i = 0; i < n; i++) { if (fn && fn() === false) break; G.t += 1 / 60; realUpdate(1 / 60); } manual = false; };
  const play = (sec, fn) => { const n = Math.round(sec * 60); let t = 0; for (let i = 0; i < n; i++) { if (fn && fn() === false) break; bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; t += 1 / 60; } return t; };
  // the e2e bot (lane planner, jump/duck, water, windows)
  function bot() {
    if (G.state !== 'running') return;
    if (G.puzzlePrompt) { G.puzzleTap(); return; }
    if (G.windowPrompt) { G.tap(); return; }
    if (G.choiceT > 0 && G.zoneDist > 40) G.pickPath('safe');
    const solid = G.slots.filter((s) => s.active && !s.ghost && !s.timed && !s.hitPlayer && !s.ignore);
    const softLanes = solid.filter((q) => q.soft && q.z > -70 && q.z < 3).map((q) => q.lane); // 2.3 fire whirls only stumble, but a player steers around them
    const ttc = (o) => (-o.z - o.len / 2 - 0.75) / Math.max(1, G.speed + (o.vz || 0));
    if (G.boss?.zone === 3) { const reals = solid.filter((s) => s.challengeEvent === 'real_obstacle' && s.z > -44 && s.z < 0); if (reals.some((r) => r.lane === G.lane)) { const adj = [G.lane - 1, G.lane + 1].filter((l) => l >= 0 && l <= 2); const safe = adj.filter((l) => !reals.some((r) => r.lane === l)); const t = (safe.length ? safe : adj)[0]; if (t < G.lane) G.left(); else G.right(); } if (G.boss.extra.revealCd <= 0 && reals.length) G.tap(); return; }
    const rows = [];
    // a soft fire column only stumbles: preferred around (softLanes), never a wall
    for (const s of solid) if (s.kind === 'full' && !s.soft && s.z > -200 && s.z < 6) { let r = rows.find((q) => Math.abs(q.z - s.z) < 6); if (!r) { r = { z: s.z, len: s.len, blocked: [false, false, false] }; rows.push(r); } r.blocked[s.lane] = true; r.z = Math.max(r.z, s.z); r.len = Math.max(r.len, s.len); }
    rows.sort((a, b) => b.z - a.z);
    const rowTtc = (r) => (-r.z - r.len / 2 - 0.75) / Math.max(1, G.speed);
    const live = rows.filter((r) => rowTtc(r) > -(r.len + 1.5) / Math.max(1, G.speed));
    const T = live.map(rowTtc);
    const steps = (i) => (i > 0 && T[i - 1] - T[i] >= 0.7 ? 2 : 1);
    const within = (a, b, k) => Math.abs(a - b) <= k;
    const feasible = (lane, i) => { if (i >= live.length || i >= 3) return true; const k = steps(i); return [0, 1, 2].some((l) => within(l, lane, k) && !live[i].blocked[l] && feasible(l, i + 1)); };
    let target = G.lane;
    if (live.length) { const R0 = live[0]; const t0 = T[0]; const reach = (l) => Math.abs(l - G.lane) <= Math.max(0, Math.floor((t0 - 0.05) / 0.2)); const pass0 = (l) => !R0.blocked[l] && reach(l); let cands = [0, 1, 2].filter((l) => pass0(l) && feasible(l, 1)).sort((a, b) => softLanes.includes(a) - softLanes.includes(b) || Math.abs(a - G.lane) - Math.abs(b - G.lane)); if (!cands.length && !R0.blocked[G.lane] && reach(G.lane)) cands = [G.lane]; if (!cands.length) cands = [0, 1, 2].filter(pass0); if (cands.length) target = cands[0]; }
    if (target === G.lane && softLanes.includes(G.lane)) { const alt = [G.lane - 1, G.lane + 1].filter((l) => l >= 0 && l <= 2 && !softLanes.includes(l) && !solid.some((q) => q.kind === 'full' && q.lane === l && q.z > -45 && q.z < 3)); if (alt.length) target = alt[0]; } // no hard row ahead: still leave the fire whirl's lane
    if (target !== G.lane) { if (target < G.lane) G.left(); else G.right(); return; }
    const mine = solid.filter((s) => (s.lane === G.lane || s.halfW > 2) && s.z > -40 && s.z < 1.5).sort((a, b) => b.z - a.z);
    const jd = mine.find((o) => (o.kind === 'low' || o.kind === 'boulder') && o.z < 0.5 && ttc(o) < 0.38 && ttc(o) > 0.05);
    if (jd) { G.jump(); return; }
    const s = mine.find((o) => o.kind === 'high'); // 2.3: the nearest *high*, not the nearest slot (a soft fire whirl can sit nearer in the lane)
    if (s && s.z < 1 && ttc(s) < 0.7 && (G.grounded || !mine.some((o) => (o.kind === 'low' || o.kind === 'boulder') && o.z > -12 && o.z < 1.6))) G.duck(); // no mid-air duck over a jumpable: it fast-falls Rostam onto it (Olad's low-then-high lasso)
    // always ride to a real drop ahead: at a fork the trial waits for it (the sheep / turquoise lane show the way)
    if (G.thirstActive && !mine.length) { const w = G.waters.filter((x) => x.active && !x.mirage && x.z > -56 && x.z < -2).sort((a, b) => b.z - a.z)[0]; if (w) { const wl = [-2.3, 0, 2.3].indexOf(w.x); if (wl !== G.lane) { if (wl < G.lane) G.left(); else G.right(); } } }
  }
  const startKhan = (k, mode = 'endless') => { G.startRun(mode, 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 99; G.freeRevives = 99; G.graceT = 1e9; G.startKhan = k; G.khan = -1; G.encounterDone = false; G.zoneDist = 0; step(2); };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
  const tag = innerWidth > innerHeight ? 'land' : 'port';
  try {
    // ===== 1. the «راه» choice at khan start
    startKhan(0);
    check('choice: offered at khan start while the ride is calm', G.choiceT > 0 && !document.getElementById('choice').classList.contains('hidden'), { choiceT: G.choiceT });
    await snap('events-' + tag + '-1-choice');
    G.pickPath('gold');
    check('choice: راهِ زر raises the khan coin multiplier and adds an event', G.pathChoice === 'gold' && Math.abs(G.khanCoinMul - 1.4) < 1e-9 && G.env.length === 2 && document.getElementById('choice').classList.contains('hidden'), { mul: G.khanCoinMul, events: G.env.length });
    startKhan(0); G.pickPath('safe');
    check('choice: راهِ امن lengthens telegraphs for the khan', G.pathChoice === 'safe' && G.eventWarnBonus >= 0.4, G.eventWarnBonus);
    startKhan(0); step(900); // let the timer auto-pick (choice time runs slowed)
    check('choice: auto-picks the safe path when the timer runs out', G.pathChoice === 'safe' && G.choiceT === 0, { path: G.pathChoice });
    // ===== 2. side objective: coins → done → paid on trial victory
    startKhan(0);
    G.side = { def: { id: 'coins7', type: 'coins', name: 'سکه‌های بیشه', text: '۷ سکهٔ طلاییِ بیشه را جمع کن', target: 7, reward: 80, icon: 'coin' }, progress: 0, done: false, failed: false, streak: 0, resolved: false };
    for (let i = 0; i < 6; i++) G.onEvent({ type: 'coin' }); step(1);
    check('side: the chip shows progress «۶ / ۷»', !document.getElementById('side').classList.contains('hidden') && document.querySelector('#side .side-prog').textContent.includes('۶'), document.querySelector('#side .side-prog').textContent);
    G.onEvent({ type: 'coin' });
    check('side: completes at the target', G.side.done === true, G.side);
    const coins0 = G.coinsRun;
    G.zoneDist = G.trialAt(0) + 1; step(3); G.closeChoice();
    play(90, () => G.state === 'running' && !!(G.boss || G.finisher));
    check('side: paid only when the trial is won (reward coins + run counter + resolved flag)', G.coinsRun >= coins0 + 80 && G.run.sideObjectives === 1 && G.side.resolved === true, { coins: G.coinsRun - coins0, side: G.run.sideObjectives });
    startKhan(0); G.side = { def: { id: 'clean1', type: 'clean', name: 'تاختِ بی‌لغزش', text: 'تا نیمهٔ خان بی‌برخورد بمان', target: 1, reward: 100, icon: 'shield' }, progress: 0, done: false, failed: false, streak: 0, resolved: false };
    G.onEvent({ type: 'stumble' }); step(1); check('side: a stumble fails the clean-ride objective visibly', G.side.failed === true && document.querySelector('#side .side-prog').textContent === 'از دست رفت', document.querySelector('#side .side-prog').textContent);
    // ===== 3. fragments: spawn along the ride, collected additively into save.fragments
    startKhan(0);
    let guard = 0; while (guard++ < 3000 && G.fragments.filter((f) => f.spawned).length < 1 && !G.boss) { bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; }
    const fr = G.pus.find((p) => p.active && p.type === 'fragment');
    check('fragments: a hidden «یادگار» spawns along the ride', !!fr, { spawned: G.fragments.filter((f) => f.spawned).length });
    if (fr) { G.lane = [-2.3, 0, 2.3].indexOf(fr.x); G.x = fr.x; G.y = fr.high ? 1.4 : 0; const f0 = G.run.fragments; step(900, () => !(G.run.fragments > f0)); G.y = 0;
      check('fragments: collecting records the save key additively and counts the run', G.store.data.fragments?.['k0-' + fr.frag.index] === true && G.run.fragments >= 1 && G.store.data.v === 4, { keys: Object.keys(G.store.data.fragments || {}), v: G.store.data.v }); }
    await snap('events-' + tag + '-2-fragment');
    // ===== 4. puzzle (khan 0: campfires in order)
    startKhan(0);
    guard = 0; while (guard++ < 4000 && G.puzzle.state !== 'active' && !G.boss) { bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; }
    check('puzzle: starts along the ride with its text', G.puzzle.state === 'active' && G.puzzle.def.type === 'order', { state: G.puzzle.state, type: G.puzzle.def.type });
    await snap('events-' + tag + '-3-puzzle');
    const coins1 = G.coinsRun; const spots = G.spots.filter((p) => p.active).sort((a, b) => a.spotIndex - b.spotIndex);
    for (const sp of spots) G.activate('spot', sp);
    check('puzzle: riding the spots in order solves it and pays coins + score', G.puzzle.state === 'done' && G.coinsRun === coins1 + G.puzzle.def.reward && G.run.puzzles === 1, { state: G.puzzle.state, coins: G.coinsRun - coins1 });
    startKhan(0); guard = 0; while (guard++ < 4000 && G.puzzle.state !== 'active' && !G.boss) { bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; }
    const wrong = G.spots.find((p) => p.active && p.spotIndex === 1); if (wrong) G.activate('spot', wrong);
    check('puzzle: a spot out of order fails it softly (no penalty beyond the loss)', G.puzzle.state === 'failed' && G.state === 'running', G.puzzle.state);
    // ===== 5. environmental events: sandstorm haze (khan 2) and a rockslide spawn (khan 1)
    startKhan(1);
    guard = 0; while (guard++ < 6000 && !G.envActive && !G.boss) { bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; }
    check('event: an environmental event starts along the ride (banner + cue)', !!G.envActive && G.envActive.kind === 'sandstorm', G.envActive && G.envActive.kind);
    guard = 0; while (guard++ < 600 && G.envActive && G.envActive.phase !== 'active') step(1);
    check('event: the sandstorm closes the view in (haze) after its telegraph', parseFloat(document.getElementById('haze').style.opacity) > 0.2, document.getElementById('haze').style.opacity);
    await snap('events-' + tag + '-4-sandstorm');
    guard = 0; while (guard++ < 1500 && G.envActive) { bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; }
    check('event: the storm passes and the view clears', !G.envActive && parseFloat(document.getElementById('haze').style.opacity) === 0, document.getElementById('haze').style.opacity);
    startKhan(0); G.env = [{ kind: 'rockslide', at: 0.02, started: false }];
    guard = 0; while (guard++ < 2000 && !G.slots.some((s) => s.active && s.kind === 'boulder') && !G.boss) { bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; }
    check('event: the rockslide telegraphs and drops boulders on the road', G.slots.some((s) => s.active && s.kind === 'boulder') && !G.boss, { boulders: G.slots.filter((s) => s.active && s.kind === 'boulder').length });
    // ===== 6. pacing: seconds per khan with the bot (ride → trial), all seven khans
    for (let k = 0; k < 7; k++) {
      startKhan(k); G.closeChoice(); G.pickPath('safe'); // grace stays on: pacing measures time, not skill
      const ride = play(120, () => !G.boss && G.state === 'running');
      const t1 = play(150, () => G.state === 'running' && !!(G.boss || G.finisher));
      R.pacing[k] = { ride: Math.round(ride * 10) / 10, trial: Math.round((t1) * 10) / 10, total: Math.round((ride + t1) * 10) / 10, won: !!G.run.bosses[k], state: G.state, cause: G.deathCause || '', failed: G.encounterFailed?.reason || '', phase: G.boss?.phaseIndex, side: G.side?.def?.id, sideDone: G.side?.done, events: G.env.map((e) => e.kind), puzzle: G.puzzle?.state, frags: G.fragments.filter((f) => f.spawned).length };
      step(240);
    }
    R.pacingTotal = Object.values(R.pacing).reduce((s, p) => s + (p.total || 0), 0);
    check('pacing: every khan is won by the bot with its ride content present', Object.values(R.pacing).every((p) => p.won && p.events.length >= 1), R.pacing);
    G.toMenu();
  } catch (e) { R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e))); }
  R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass;
  return JSON.stringify(R);
})()
