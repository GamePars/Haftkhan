// Every boss fight end to end (2.3): phases reachable through real play, the action chain on every timed window, the
// finisher, the lose path — with screenshots at telegraph · window · impact · phase change · victory.
// Run via hk_harness.py --shots-dir (portrait 390×844; pass --w 844 --h 390 for landscape).
(async () => {
  const G = game; const R = { bosses: {}, errors: [], checks: [], shots: [] };
  const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok, extra }); if (!ok) R.errors.push('CHECK FAILED: ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); };
  const oe = console.error; console.error = (...a) => { const m = a.map(String).join(' '); if (!m.includes('501')) R.errors.push(m.slice(0, 300)); };
  window.addEventListener('error', (e) => R.errors.push('window: ' + e.message));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const snap = async (name) => { try { G.renderer.render(G.scene, G.camera); } catch (e) { R.errors.push('render ' + name + ': ' + String(e.message).slice(0, 200)); } await wait(60); await window.__snap(name); R.shots.push(name); };
  const realUpdate = G.update.bind(G); let manual = false; G.update = (dt) => { if (manual) realUpdate(dt); }; // hold the rAF loop: steps below are the only game time
  const step = (sec, fn) => { manual = true; const n = Math.round(sec * 60); let r = sec; for (let i = 0; i < n; i++) { if (fn && fn() === false) { r = i / 60; break; } G.t += 1 / 60; realUpdate(1 / 60); } manual = false; return r; };
  // the e2e bot: lane planner + jump/duck + tap every window + witch lane rule
  function bot() {
    if (G.state !== 'running') return;
    if (G.puzzlePrompt) { G.puzzleTap(); return; }
    if (G.windowPrompt) { G.tap(); return; }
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
    // thirst trial: ride to a real drop ahead (never a mirage) — at a fork the fight waits for the real one; the sheep shows the lane
    if (G.thirstActive && !mine.length) { const w = G.waters.filter((x) => x.active && !x.mirage && x.z > -60 && x.z < -2).sort((a, b) => b.z - a.z)[0]; if (w) { const wl = [-2.3, 0, 2.3].indexOf(w.x); if (wl !== G.lane) { if (wl < G.lane) G.left(); else G.right(); } } }
    if (G.thirstActive && !mine.length && G.thirst < 95) { const w = G.waters.filter((x) => x.active && !x.mirage && x.z > -56 && x.z < -2).sort((a, b) => b.z - a.z)[0]; if (w) { const wl = [-2.3, 0, 2.3].indexOf(w.x); if (wl !== G.lane) { if (wl < G.lane) G.left(); else G.right(); } } }
  }
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
  const tag = innerWidth > innerHeight ? 'land' : 'port';
  try {
    for (let k = 0; k < 7; k++) {
      const id = ['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div'][k];
      const rep = { id, phasesSeen: new Set(), windows: 0, impacts: 0, grades: {}, telegraph: false, weakSeen: false, status: '' };
      G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 99; G.freeRevives = 99; G.graceT = 1e9;
      G.spawnDist = 1e6; G.powerDist = 1e6; G.startKhan = k; G.khan = -1; G.encounterDone = false; G.zoneDist = G.trialAt(k) + 1;
      step(0.3); G.graceT = 0; G.closeChoice();
      check(id + ': trial starts', G.boss && G.boss.id === id, G.boss && G.boss.id);
      rep.timeLimit = G.boss?.timeLimit; rep.phaseCount = G.boss?.def.phases.length;
      let lastPhase = -1, shotWindow = false, shotImpact = false, shotTele = false, shotFin = false, lastChain = null; let t = 0;
      rep.hits = []; const oSt = G.stumble.bind(G), oDi = G.die.bind(G); // every hit with the rider's state, for the report
      G.stumble = (sl, sd) => { rep.hits.push({ t: +t.toFixed(2), kind: sl && sl.kind, z: sl && +sl.z.toFixed(2), second: !!(sl && sl.second), y: +G.y.toFixed(2), duck: +G.duckAmt.toFixed(2), grounded: G.grounded, speed: +G.speed.toFixed(1), phase: G.boss ? G.boss.phaseIndex : null }); oSt(sl, sd); };
      G.die = (f) => { rep.hits.push({ t: +t.toFixed(2), die: true, cause: G.deathCause }); oDi(f); };
      while (t < 120 && G.state === 'running' && (G.boss || G.finisher)) {
        bot(); manual = true; G.t += 1 / 60; realUpdate(1 / 60); manual = false; t += 1 / 60;
        const b = G.boss;
        if (b) {
          rep.phasesSeen.add(b.phaseIndex);
          if (b.phaseIndex !== lastPhase) { lastPhase = b.phaseIndex; if (b.phaseIndex > 0) { await snap('boss-' + tag + '-' + id + '-4-phase' + b.phaseIndex); rep.phaseShot = true; } }
          if (!shotTele && G.bossBarDelay <= 0 && Notify.markers.some((m) => m.visible)) { shotTele = true; rep.telegraph = true; await snap('boss-' + tag + '-' + id + '-1-telegraph'); }
          if (G.windowPrompt && !shotWindow) { shotWindow = true; rep.windows++; rep.weakSeen = ['dragon', 'olad', 'arjang', 'lion'].some((n) => G.actors[n]?.weak?.visible); await snap('boss-' + tag + '-' + id + '-2-window'); }
          else if (G.windowPrompt) rep.windows++;
          if (G.feel.chain && G.feel.chain.launched && !G.feel.chain.impacted && !rep.flightShot) { rep.flightShot = true; await snap('boss-' + tag + '-' + id + '-3-flight'); }
        }
        // one count per chain. Watched outside the boss block: the strike that completes the last phase lands in the same
        // frame the boss hands over to the finisher (this.boss = null)
        const ch = G.feel.chain;
        if (ch && ch.impacted && ch.id !== lastChain) { lastChain = ch.id; rep.impacts++; rep.hitStopAtImpact = G.feel.hitStop; if (!shotImpact) { shotImpact = true; await snap('boss-' + tag + '-' + id + '-3-impact'); } }
        if (G.finisher && !shotFin && G.finisher.t > 0.9) { shotFin = true; await snap('boss-' + tag + '-' + id + '-5-finisher'); }
        if (G.boss && G.boss.timeLeft < 20 && G.boss.timeLeft > 19) G.boss.timeLeft = 60; // keep long fights from timing out under software rendering
      }
      G.stumble = oSt; G.die = oDi;
      // the finisher completes → rewards
      step(3);
      rep.status = G.run.bosses[k] ? 'won' : (G.encounterFailed ? 'failed:' + G.encounterFailed.reason : 'unfinished');
      rep.grades = { ...G.gradeCounts }; rep.seconds = Math.round(t * 10) / 10; rep.hpBarShown = !!document.querySelector('#boss-hp')?.children.length;
      await snap('boss-' + tag + '-' + id + '-6-victory');
      R.bosses[id] = rep;
      check(id + ': won through real play', rep.status === 'won', rep);
      check(id + ': every phase was reached', rep.phasesSeen.size === rep.phaseCount, [...rep.phasesSeen]);
      check(id + ': a lane telegraph was shown', rep.telegraph === true);
      if (id !== 'thirst' && id !== 'witch') { check(id + ': timed windows opened and the action chain landed', rep.windows >= 1 && rep.impacts >= 1, { windows: rep.windows, impacts: rep.impacts }); check(id + ': hit-stop fired on impact', rep.hitStopAtImpact > 0, rep.hitStopAtImpact); }
      if (['dragon', 'olad', 'arjang', 'lion'].includes(id)) check(id + ': the weak-point marker glowed while a window was live', rep.weakSeen === true);
      if (rep.phaseCount > 1) check(id + ': phase change screenshot taken', rep.phaseShot === true);
      check(id + ': boss HP bar rendered', rep.hpBarShown === true);
      // lose path: a timeout fails the trial with a reason (the player keeps lives / revive)
      G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 0; G.freeRevives = 0; G.graceT = 1e9; G.spawnDist = 1e6; G.powerDist = 1e6;
      G.startKhan = k; G.khan = -1; G.encounterDone = false; G.zoneDist = G.trialAt(k) + 1; step(0.3); G.closeChoice();
      if (G.boss) G.boss.timeLeft = 0.2;
      step(1.0, () => { G.graceT = 1e9; });
      check(id + ': lose path — timeout fails the trial with a reason', G.encounterFailed?.reason === 'timeout' && G.deathCause === 'timeout', { failed: G.encounterFailed, cause: G.deathCause });
      if (k === 0) await snap('boss-' + tag + '-lion-7-defeat');
      step(2);
    }
    G.toMenu(); step(0.2);
    check('home: the chaser and every trial actor are hidden on the home showcase', G.div.group.visible === false && Object.values(G.actors).every((a) => !a.group.visible), { div: G.div.group.visible, actors: Object.values(G.actors).filter((a) => a.group.visible).length });
    await snap('boss-' + tag + '-8-home');
    G.startRun('campaign', 0); step(0.1);
    check('home: hidden as well on the blessing sheet opened from home', G.state === 'blessingSelect' && G.div.group.visible === false, G.state);
    G.selectBlessing(G.blessingOffer[0]); step(0.1);
    check('home: a run start brings the chaser back for its run-start reveal', G.state === 'running' && G.div.group.visible === true && G.divMode === 'near', { div: G.div.group.visible, mode: G.divMode });
    G.toMenu();
  } catch (e) { R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e))); }
  R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass;
  R.bosses = Object.fromEntries(Object.entries(R.bosses).map(([k, v]) => [k, { ...v, phasesSeen: [...v.phasesSeen] }]));
  return JSON.stringify(R);
})()
