// End-to-end scenarios driven headlessly: a bot that actually dodges (grace alone would smash obstacles and
// hide progress bugs). Returns a JSON report. Run via hk_harness.py.
(() => {
  const R = { errors: [], checks: [], info: {} };
  const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok, extra }); if (!ok) R.errors.push('CHECK FAILED: ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); };
  const origErr = console.error; console.error = (...a) => { R.errors.push('console.error: ' + a.map(String).join(' ').slice(0, 300)); };
  window.addEventListener('error', (e) => R.errors.push('window: ' + e.message));
  const G = game;
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn && fn() === false) return i / 60; G.t += 1 / 60; G.update(1 / 60); } return sec; };
  const want = (n) => !window.__only || window.__only === n; // optional single-section run (window.__only)

  // ---------- a bot that plays properly: dodge, jump, duck, steer to water, tap windows
  const fairness = { impossible: 0, samples: [] };
  function bot() {
    if (G.state !== 'running') return;
    if (G.windowPrompt) { G.tap(); return; }
    const solid = G.slots.filter((s) => s.active && !s.ghost && !s.timed && !s.hitPlayer && !s.ignore); // banner gates (ignore) are pass-through bonus arches
    const softLanes = solid.filter((q) => q.soft && q.z > -70 && q.z < 3).map((q) => q.lane); // 2.3 fire whirls only stumble, but a player steers around them
    const blocking = (l, from, to) => solid.some((s) => s.kind === 'full' && !s.soft && s.lane === l && (s.z + s.len / 2) > from && (s.z - s.len / 2) < to);
    const ttc = (o) => (-o.z - o.len / 2 - 0.75) / Math.max(1, G.speed + (o.vz || 0));
    // ---- witch trial: step out of the real lane into an adjacent illusion (both other lanes are illusions)
    if (G.boss?.zone === 3) {
      const reals = solid.filter((s) => s.challengeEvent === 'real_obstacle' && s.z > -44 && s.z < 0);
      if (reals.some((r) => r.lane === G.lane)) { const adj = [G.lane - 1, G.lane + 1].filter((l) => l >= 0 && l <= 2); const safe = adj.filter((l) => !reals.some((r) => r.lane === l)); const t = (safe.length ? safe : adj)[0]; if (t < G.lane) G.left(); else G.right(); }
      return;
    }
    // ---- lane planner: cluster blocking obstacles into rows; choose a lane that is passable in the nearest rows
    //      (lookahead 3 rows, |Δlane| ≤ 1 between consecutive rows — the spawner's own fairness contract) and reachable in time.
    const rows = [];
    for (const s of solid) if (s.kind === 'full' && !s.soft && s.z > -200 && s.z < 6) { // a soft fire column only stumbles: preferred around (softLanes), never a wall
      let r = rows.find((q) => Math.abs(q.z - s.z) < 6);
      if (!r) { r = { z: s.z, len: s.len, blocked: [false, false, false] }; rows.push(r); }
      r.blocked[s.lane] = true; r.z = Math.max(r.z, s.z); r.len = Math.max(r.len, s.len);
    }
    rows.sort((a, b) => b.z - a.z);
    const rowTtc = (r) => (-r.z - r.len / 2 - 0.75) / Math.max(1, G.speed);
    const live = rows.filter((r) => rowTtc(r) > -(r.len + 1.5) / Math.max(1, G.speed));
    const T = live.map(rowTtc);
    { const tr = (+G.t.toFixed(2)) + ' L' + G.lane + ' x' + G.x.toFixed(1) + ' th' + (G.thirstActive ? G.thirst.toFixed(0) : '-') + ' ' + live.map((r) => r.blocked.map((b) => (b ? 'X' : '.')).join('') + '@' + r.z.toFixed(0)).join(' ') + ' w:' + G.waters.filter((w) => w.active && w.z > -40).map((w) => (w.mirage ? 'm' : 'R') + [-2.3, 0, 2.3].indexOf(w.x) + '@' + w.z.toFixed(0)).join(','); fairness.trace = fairness.trace || []; if (fairness.trace[fairness.trace.length - 1] !== tr) { fairness.trace.push(tr); if (fairness.trace.length > 80) fairness.trace.shift(); } }
    // lane steps available between consecutive blocker rows: 2 when ≥ 0.7 s apart (a double lane change takes ≈ 0.25 s), else 1
    const steps = (i) => (i > 0 && T[i - 1] - T[i] >= 0.7 ? 2 : 1);
    const within = (a, b, k) => Math.abs(a - b) <= k;
    const feasible = (lane, i) => { if (i >= live.length || i >= 3) return true; const k = steps(i); return [0, 1, 2].some((l) => within(l, lane, k) && !live[i].blocked[l] && feasible(l, i + 1)); };
    const depth = (lane, i) => { if (i >= live.length || i >= 3) return 0; const k = steps(i); let best = -1; for (const l of [0, 1, 2]) if (within(l, lane, k) && !live[i].blocked[l]) best = Math.max(best, 1 + depth(l, i + 1)); return best; };
    let target = G.lane;
    if (live.length) {
      const R0 = live[0]; const t0 = T[0];
      const reach = (l) => Math.abs(l - G.lane) <= Math.max(0, Math.floor((t0 - 0.05) / 0.2)); // lane steps available before R0 reaches the rider
      const pass0 = (l) => !R0.blocked[l] && reach(l);
      const waterLane = G.thirstActive ? (G.waters.filter((w) => w.active && !w.mirage && w.z > -56 && w.z < -2).sort((a, b) => b.z - a.z)[0]?.x ?? null) : null;
      const wl = waterLane === null ? -1 : [-2.3, 0, 2.3].indexOf(waterLane);
      const byWater = (a, b) => (wl >= 0 ? Math.abs(a - wl) - Math.abs(b - wl) : 0);
      let cands = [0, 1, 2].filter((l) => pass0(l) && feasible(l, 1)).sort((a, b) => softLanes.includes(a) - softLanes.includes(b) || Math.abs(a - G.lane) - Math.abs(b - G.lane) || byWater(a, b));
      if (!cands.length && !R0.blocked[G.lane] && reach(G.lane)) cands = [G.lane];
      if (!cands.length) cands = [0, 1, 2].filter(pass0).sort((a, b) => depth(b, 1) - depth(a, 1) || Math.abs(a - G.lane) - Math.abs(b - G.lane));
      if (cands.length) target = cands[0];
      else if (R0.blocked[G.lane] && t0 > 0 && t0 < 0.25 && G.fly <= 0 && G.y < 1 && !fairness.samples.some((x) => Math.abs(x.t - G.t) < 1)) { fairness.impossible++; if (fairness.samples.length < 5) fairness.samples.push({ trace: (fairness.trace || []).slice(-30), x: +G.x.toFixed(2), t: +G.t.toFixed(1), zone: G.khan, lane: G.lane, t0: +t0.toFixed(2), rows: live.map((r) => r.blocked.map((b) => (b ? 'X' : '.')).join('') + '@' + r.z.toFixed(0) + '/' + r.len), slots: solid.filter((s) => s.z > -60 && s.z < 8).map((s) => s.kind + '@' + s.lane + ':' + s.z.toFixed(0) + '/' + s.len) }); }
    }
    if (target === G.lane && softLanes.includes(G.lane)) { const alt = [G.lane - 1, G.lane + 1].filter((l) => l >= 0 && l <= 2 && !softLanes.includes(l) && !solid.some((q) => q.kind === 'full' && q.lane === l && q.z > -45 && q.z < 3)); if (alt.length) target = alt[0]; } // no hard row ahead: still leave the fire whirl's lane
    if (target !== G.lane) { if (target < G.lane) G.left(); else G.right(); return; }
    // ---- jump / duck for passable obstacles in the lane (time-to-contact based)
    const mine = solid.filter((s) => (s.lane === G.lane || s.halfW > 2) && s.z > -40 && s.z < 1.5).sort((a, b) => b.z - a.z);
    const jd = mine.find((o) => (o.kind === 'low' || o.kind === 'boulder') && o.z < 0.5 && ttc(o) < 0.38 && ttc(o) > 0.05);
    if (jd) { G.jump(); return; }
    const s = mine.find((o) => o.kind === 'high'); // 2.3: the nearest *high*, not the nearest slot (a soft fire whirl can sit nearer in the lane)
    if (s && s.z < 1 && ttc(s) < 0.7 && (G.grounded || !mine.some((o) => (o.kind === 'low' || o.kind === 'boulder') && o.z > -12 && o.z < 1.6))) G.duck(); // no mid-air duck over a jumpable: it fast-falls Rostam onto it (Olad's low-then-high lasso)
    // ---- thirst: steer to real water as soon as one is in reach; never step into a lane where an obstacle is about to land, never sit in a mirage's lane
    if (G.thirstActive && !mine.length) {
      const laneOf = (w) => [-2.3, 0, 2.3].indexOf(w.x);
      const freeLane = (l) => !live.some((r) => r.blocked[l] && (r.z - r.len / 2) < 1.5 && rowTtc(r) < 1.2) && !solid.some((s) => s.lane === l && !s.soft && s.z > -30 && s.z < 2);
      const step = (to) => { const nxt = to < G.lane ? G.lane - 1 : G.lane + 1; if (nxt >= 0 && nxt <= 2 && freeLane(nxt)) { if (nxt < G.lane) G.left(); else G.right(); } };
      const mir = G.waters.filter((w) => w.active && w.mirage && w.z > -34 && w.z < -3 && laneOf(w) === G.lane)[0];
      const realHere = G.waters.some((w) => w.active && !w.mirage && w.z > -34 && w.z < 2 && laneOf(w) === G.lane);
      if (mir && !realHere) { const away = [G.lane - 1, G.lane + 1].filter((l) => l >= 0 && l <= 2 && !G.waters.some((w) => w.active && w.mirage && w.z > -34 && w.z < -3 && laneOf(w) === l) && freeLane(l)); const t = away.sort((a, b) => Math.abs(a - G.lane) - Math.abs(b - G.lane))[0]; if (t !== undefined) { if (t < G.lane) G.left(); else G.right(); return; } }
      if (G.thirst < 92) {
        const w = G.waters.filter((w) => w.active && !w.mirage && w.z > -56 && w.z < -2).sort((a, b) => b.z - a.z)[0];
        if (w && laneOf(w) !== G.lane) { step(laneOf(w)); return; }
      }
    }  }
  const play = (sec, opts = {}) => step(sec, () => { if (opts.until && opts.until()) return false; if (!opts.idle) bot(); if (opts.noTraffic && G.boss) G.spawnDist = 1e6; if (opts.soft && !G.boss) G.graceT = 0.5; return true; });
  const startRun = (mode, khan) => { G.startRun(mode, khan); G.selectBlessing(G.blessingOffer[0]); };
  const pickBlessingIfAsked = () => { if (G.state === 'blessingSelect' && G.midRun) G.selectBlessing(G.blessingOffer[0]); };

  const hits = [];
  const origStumble = G.stumble.bind(G), origDie = G.die.bind(G);
  G.stumble = (sl, side) => { hits.push({ zone: G.khan, boss: G.boss?.id, phase: G.boss?.phaseIndex, kind: sl.kind, lane: sl.lane, z: +sl.z.toFixed(1), ce: sl.challengeEvent, bossAtk: !!sl.bossAttack, heroLane: G.lane, x: +G.x.toFixed(2), y: +G.y.toFixed(2), duck: +G.duckAmt.toFixed(2), halfW: sl.halfW, t: +G.t.toFixed(1) }); origStumble(sl, side); };
  G.die = (f) => { hits.push({ die: true, from: !!f, cause: G.deathCause, zone: G.khan, boss: G.boss?.id, phase: G.boss?.phaseIndex }); origDie(f); };
  try {
    document.getElementById('btn-daily-close')?.click();
    localStorage.removeItem('hk_save'); G.store.load(); // fresh profile

  if (want('campaign')) {
      // ===== 1. campaign: full clear with the bot (no grace — real dodging) =====
      startRun('campaign', 0); G.livesLeft = 99; G.spawnDist = 1e6;
      check('campaign: starts in khan 1', G.khan === 0 && G.state === 'running');
      let encounters = [], midOffers = 0, t = 0;
      while (G.state !== 'over' && t < 900) {
        pickBlessingIfAsked();
        if (G.boss && encounters[encounters.length - 1] !== G.boss) encounters.push(G.boss);
        if (G.midRun) midOffers++;
        play(1 / 60, { noTraffic: true }); G.spawnDist = 1e6;
        t += 1 / 60;
        if (G.state === 'dying') { R.info.diedAt = { dist: Math.floor(G.dist), khan: G.khan, cause: G.deathCause, zoneDist: Math.floor(G.zoneDist), boss: G.boss?.id }; break; }
        if (G.state === 'reviving') { /* keep stepping; updateDying handles it */ }

      }
      R.info.campaign = { seconds: Math.round(t), dist: Math.floor(G.dist), state: G.state, won: G.won, completed: G.completed, encounters: encounters.map((e) => e.id + ':' + e.status), bosses: G.run.bosses, blessings: G.blessings.length, midOffers, score: G.score(), bond: G.store.data.rakhsh.bond, xp: G.store.data.rakhsh.xp };
      check('campaign: all seven trials were encountered', encounters.length === 7, encounters.map((e) => e.id));
      check('campaign: run ends with the campaign completed', G.state === 'over' && G.won && G.completed, R.info.campaign);
      check('campaign: all seven trials recorded as won', G.run.bosses.every((n) => n >= 1), G.run.bosses);
      check('campaign: save marks all khans cleared and unlocked', G.store.data.campaign.cleared.every(Boolean) && G.store.data.campaign.unlocked === 7, G.store.data.campaign);
      check('campaign: seven relics in the treasure', G.store.data.treasure.length === 7, G.store.data.treasure);
      check('campaign: mid-run blessings were offered between khans', G.blessings.length >= 3, G.blessings);
      check('campaign: results screen shows completion text', document.getElementById('over-title').textContent.includes('هفت‌خان'), document.getElementById('over-title').textContent);
      check('campaign: best combo recorded', G.store.data.records.bestCombo >= 2, G.store.data.records.bestCombo);
      R.info.overDetail = document.getElementById('over-detail').textContent.slice(0, 200);
      check('campaign: run finalized exactly once', G.run.finalized === true && G.store.data.stats.runs === 1, G.store.data.stats.runs);

  }
  if (want('timeout')) {
      // ===== 2. timeout loses a trial; revive restarts the trial instead of skipping it =====
      startRun('campaign', 0); G.livesLeft = 0; G.graceT = 1e9; G.freeRevives = 0;
      G.startKhan = 2; G.khan = -1; G.zoneDist = G.trialAt(2) + 1; G.encounterDone = false;
      play(0.5);
      check('timeout: dragon trial starts', G.boss?.id === 'dragon', G.boss?.id);
      play(70, { idle: true, until: () => G.boss === null });
      check('timeout: trial fails by timeout', G.boss === null && G.encounterFailed?.reason === 'timeout', G.encounterFailed);
      check('timeout: player is sent to the result flow with cause timeout', G.deathCause === 'timeout', G.deathCause);
      play(3, { idle: true });
      check('timeout: revive offer shown', G.state === 'over' && !document.getElementById('over-revive').classList.contains('hidden'), G.state);
      check('timeout: title explains the trial', document.getElementById('over-title').textContent.includes('زمان'), document.getElementById('over-title').textContent);
      G.store.data.wallet.gems = 10;
      check('timeout: gem revive accepted', G.reviveRun('gems') === true);
      G.graceT = 1e9; play(1.5, { idle: true });
      check('timeout: trial restarts after revive', G.boss?.id === 'dragon' && G.boss.status === 'active' && G.boss.phaseIndex === 0, G.boss && { id: G.boss.id, phase: G.boss.phaseIndex });

  }
  if (want('mechanics')) {
      // ===== 3. each khan's mechanic (bot plays; idle where the mechanic needs a tap) =====
      const mechanic = {};
      for (let zone = 0; zone < 7; zone++) {
        startRun('endless', 0); G.livesLeft = 0; G.spawnDist = 1e6;
        G.startKhan = zone; G.khan = -1; G.zoneDist = G.trialAt(zone) + 1; G.encounterDone = false;
        play(0.4);
        const started = G.boss?.id;
        const t0 = G.boss ? G.boss.elapsed : 0;
        let tt = 0, maxPhase = 0;
        const thirstLog = [];
      while (G.state === 'running' && G.boss && tt < 90) { pickBlessingIfAsked(); play(1 / 60, { noTraffic: true }); tt += 1 / 60; if (G.boss) maxPhase = Math.max(maxPhase, G.boss.phaseIndex);
        if (zone === 1 && Math.floor(tt * 2) !== Math.floor((tt - 1 / 60) * 2)) thirstLog.push(+tt.toFixed(1) + ' L' + G.lane + ' x' + G.x.toFixed(1) + ' th' + G.thirst.toFixed(0) + ' ' + G.waters.filter((w) => w.active).map((w) => (w.mirage ? 'm' : 'R') + [-2.3, 0, 2.3].indexOf(w.x) + '@' + w.z.toFixed(0)).join(' ')); }
        mechanic[zone] = { thirstLog: zone === 1 ? thirstLog.slice(0, 30) : undefined, hits: hits.splice(0), started, status: G.boss ? G.boss.status : (G.encounterFailed ? 'failed:' + G.encounterFailed.reason : G.encounterDone ? 'won' : '?'), seconds: Math.round(tt * 10) / 10, maxPhase, stats: G.boss ? G.boss.stats : null, state: G.state };
        check('mechanic khan ' + (zone + 1) + ': trial started', !!started, started);
        check('mechanic khan ' + (zone + 1) + ': bot wins the trial', mechanic[zone].status === 'won' || G.won, mechanic[zone]);
        if (zone < 6) check('mechanic khan ' + (zone + 1) + ': khan holds until the trial resolves then continues', G.encounterDone === true, G.encounterDone);
      }
      R.info.mechanic = mechanic;

  }
  if (want('endless')) {
      // ===== 4. endless: laps and cycling =====
      startRun('endless', 0); G.livesLeft = 99; G.spawnDist = 1e6;
      { let tt = 0; while (tt < 420 && G.lap < 1) { pickBlessingIfAsked(); play(1 / 60, { noTraffic: true }); G.spawnDist = 1e6; tt += 1 / 60; } }
      R.info.endless = { lap: G.lap, khan: G.khan, state: G.state, victories: G.run.victories };
      check('endless: victory does not end the run', G.state === 'running' || G.state === 'blessingSelect', G.state);
      check('endless: a completed lap is counted once', G.lap === 1 && G.run.victories === 1, R.info.endless);
      check('endless: khan cycles back to khan 1', G.khan === 0 || G.encounterDone, G.khan);

  }
  if (want('traffic')) {
      // ===== 4b. regular traffic is survivable with reasonable play (no trials, no grace) =====
      const traffic = {}; const trafficHits = []; R.info.trafficHits = trafficHits;
      for (const zone of [0, 2, 3, 4, 5, 6]) {
        startRun('endless', 0); G.livesLeft = 5;
        G.startKhan = zone; G.khan = -1; G.zoneDist = 0; G.encounterDone = true; G.dist = 2500; // cruising difficulty
        // fairness diagnostics (2.3): who mutates slots near the rider, and the slot picture of the last frames before an "impossible"
        const diagMut = []; const nearS = (x) => x && x.z > -70 && x.z < 20; const note = (what, x) => { if (nearS(x)) diagMut.push({ t: +G.t.toFixed(3), what, i: G.slots.indexOf(x), k: x.kind, l: x.lane, z: +x.z.toFixed(2), heroLane: G.lane, heroX: +G.x.toFixed(2), y: +G.y.toFixed(2) }); if (diagMut.length > 300) diagMut.shift(); };
        const oSm = G.smash.bind(G), oCl = G.clearSlot.bind(G), oSp = G.spawnObstacle.bind(G);
        G.smash = (x) => { note('smash', x); return oSm(x); }; G.clearSlot = (x) => { note('clearSlot', x); return oCl(x); }; G.spawnObstacle = (kind, lane, z, o) => { const x = oSp(kind, lane, z, o); if (x && z > -70) note('spawnNear', x); return x; };
        const snapS = () => G.slots.map((x, i) => x.active ? [i, x.kind, x.lane, +x.z.toFixed(2), x.len, x.ghost ? 1 : 0, x.timed ? 1 : 0, x.hitPlayer ? 1 : 0, x.ignore ? 1 : 0, x.soft ? 1 : 0, x.event || ''] : null).filter(Boolean);
        let tt = 0, stumbles = 0, deaths = 0; let ring = []; const imp0 = fairness.impossible; const os = G.stumble.bind(G), od0 = G.die.bind(G); G.stumble = (sl, sd) => { stumbles++; note('stumble', sl); os(sl, sd); }; G.die = (f) => { deaths++; trafficHits.push({ trace: (fairness.trace || []).slice(-45), zone, t: +G.t.toFixed(1), speed: +G.speed.toFixed(1), lane: G.lane, x: +G.x.toFixed(2), near: G.slots.filter((o) => o.active && !o.ghost && o.z > -8 && o.z < 8).map((o) => o.kind + '@' + o.lane + ':' + o.z.toFixed(1) + '/' + o.len + (o.bossAttack ? '(B)' : '')) }); od0(f); };
        while ((G.state === 'running' || G.state === 'blessingSelect') && tt < 60) { if (G.state === 'blessingSelect') G.selectBlessing(G.blessingOffer[0]); G.encounterDone = true;
          const S = snapS(); ring.push({ t: +G.t.toFixed(3), lane: G.lane, x: +G.x.toFixed(2), y: +G.y.toFixed(2), speed: +G.speed.toFixed(1), S }); if (ring.length > 150) ring.shift();
          play(1 / 60); tt += 1 / 60;
          if (fairness.impossible > imp0 && !fairness.diag) { const last = ring[ring.length - 1], prev = ring[ring.length - 2]; const key = (a) => a.slice(0, 10).join('|') + '|' + a[10]; const pm = new Map(prev.S.map((a) => [a[0], a])), lm = new Map(last.S.map((a) => [a[0], a])); const changed = [];
            for (const a of last.S) { const b = pm.get(a[0]); if (!b || key(a) !== key(b)) changed.push({ before: b || null, after: a }); } for (const b of prev.S) if (!lm.has(b[0])) changed.push({ before: b, after: null });
            fairness.diag = { zone, prev: { t: prev.t, lane: prev.lane, x: prev.x, y: prev.y, speed: prev.speed }, last: { t: last.t, lane: last.lane, x: last.x, y: last.y, speed: last.speed }, changed, mut: diagMut.slice(-14), ring: ring.slice(-40).map((f) => [f.t, f.lane, f.x, f.y, f.speed, f.S.filter((a) => a[3] > -30 && a[3] < 8).map((a) => a[1] + '@' + a[2] + ':' + a[3] + (a[5] ? 'g' : '') + (a[6] ? 't' : '') + (a[7] ? 'h' : '') + (a[8] ? 'i' : '') + (a[9] ? 's' : '') + (a[10] ? 'e' : ''))]) }; } }
        G.smash = oSm; G.clearSlot = oCl; G.spawnObstacle = oSp;
        G.stumble = os; G.die = od0;
        traffic[zone] = { survived: G.state === 'running', seconds: Math.round(tt), stumbles, deaths };
        traffic[zone].ok = G.state === 'running' && deaths === 0 && stumbles <= 4;
      }
      // regression (2.3.1): a pool slot that carried a fire whirl used to keep its sideways drift (vx) and hand it to the next
      // obstacle spawned into it — regular obstacles then glided across lanes in every later khan (rows changed under the planner)
      { G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.graceT = 1e9; G.spawnDist = 1e6; G.startKhan = 2; G.khan = -1; G.encounterDone = true; G.dist = 2500; step(2 / 60); G.closeChoice();
        G.env = [{ kind: 'firewhirl', at: 0, started: false }];
        play(4, { idle: true, until: () => G.slots.some((x) => x.active && x.soft) }); // the fire column is a soft `full`
        const whirls = G.slots.filter((x) => x.active && x.soft).length;
        play(1.5, { idle: true });
        G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.graceT = 1e9; G.spawnDist = 40; G.startKhan = 5; G.khan = -1; G.encounterDone = true; G.dist = 2500; step(2 / 60); G.closeChoice();
        let drifting = 0, samples = [];
        for (let i = 0; i < 900; i++) { G.encounterDone = true; play(1 / 60); for (const x of G.slots) if (x.active && x.vx && !x.soft) { drifting++; if (samples.length < 3) samples.push(x.kind + '@' + x.lane + ':' + x.z.toFixed(0) + ' vx' + x.vx); } }
        G.graceT = 0; G.toMenu(); step(2 / 60);
        check('traffic: a fire whirl never hands its drift to later obstacles (reused pool slots reset vx)', whirls >= 1 && drifting === 0, { whirls, drifting, samples }); }
      // regression (2.3.1): a cypress shade that outlived its trial (picked up while the fight's director is still mounted but
      // the boss is gone, as during the finisher) used to throw inside the thirst director and end the run
      { G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.graceT = 1e9; G.spawnDist = 1e6; G.startKhan = 1; G.khan = -1; G.encounterDone = false; G.zoneDist = G.trialAt(1) + 1; step(2 / 60); G.closeChoice();
        const mounted = !!G.director && typeof G.director.onShade === 'function'; G.boss = null; G.encounterDone = true; G.zoneDist = 0;
        let picked = false, err = ''; try { const sh = G.spawnShade(G.lane, -6); for (let i = 0; i < 120 && !picked; i++) { play(1 / 60, { idle: true }); picked = !!sh && !sh.active; } } catch (e) { err = String((e && e.message) || e).slice(0, 120); }
        G.graceT = 0; G.toMenu(); step(2 / 60);
        check('traffic: a cypress shade picked up after its trial (director mounted, no boss) never crashes', mounted && picked && !err, { mounted, picked, err }); }
      check('traffic: at least 5 of 6 khans survive 60 s of regular patterns with zero lethal hits', Object.values(traffic).filter((x) => x.ok).length >= 5, traffic);
      check('traffic: the lane solver never faced an impossible row', fairness.impossible === 0, fairness);

  }
  if (want('ui')) {
      // ===== 5. UI flows: mode sheet, map, cancel blessing, pause/resume, settings, codex =====
      G.toMenu();
      check('menu: back at menu', G.state === 'menu' && !document.getElementById('screen-menu').classList.contains('hidden'));
      document.getElementById('btn-start').click();
      check('menu: start opens mode sheet', !document.getElementById('screen-mode').classList.contains('hidden') && !document.getElementById('screen-menu').classList.contains('hidden'));
      const modeMeta = document.getElementById('mode-campaign-meta').textContent;
      document.getElementById('btn-mode-close').click();
      check('menu: campaign card mentions progress and the sheet closes', modeMeta.length > 3 && document.getElementById('screen-mode').classList.contains('hidden'), modeMeta);
      window.UI.openMap();
      const tiles = document.querySelectorAll('.map-tile').length;
      const clearedTiles = document.querySelectorAll('.map-tile.cleared').length;
      const trail = document.querySelectorAll('#map-grid .map-trail path').length;
      check('map: seven tiles, all cleared after the campaign, joined by a 6-segment trail', tiles === 7 && clearedTiles === 7 && trail === 6, { tiles, clearedTiles, trail });
      check('map: detail has a start button', !!document.getElementById('btn-map-start'));
      window.UI.showScreen('menu');
      G.startRun('campaign', 0);
      check('blessing: initial offer shows a back button', !document.getElementById('btn-blessing-back').classList.contains('hidden'));
      check('blessing: cancel returns to menu without a run', G.cancelBlessing() && G.state === 'menu' && document.getElementById('blessing-modal').classList.contains('hidden'));
      startRun('endless', 0);
      play(2);
      G.pause(); check('pause: state paused and overlay shown', G.state === 'paused' && !document.getElementById('screen-pause').classList.contains('hidden'));
      const d0 = G.dist; play(1); check('pause: distance frozen while paused', Math.abs(G.dist - d0) < 1e-9, G.dist - d0);
      G.resume(); check('pause: resume returns to running', G.state === 'running' && document.getElementById('screen-pause').classList.contains('hidden'));
      // settings: text scale / low flash
      const s = G.store.data.settings;
      s.textScale = 1.3; window.UI.applyAccessibility(); check('settings: text scale class applied', document.body.classList.contains('text-xl') && document.documentElement.classList.contains('text-xl'));
      s.textScale = 1; window.UI.applyAccessibility();
      s.lowFlash = true; window.UI.applyAccessibility(); check('settings: low-flash class applied', document.body.classList.contains('low-flash')); s.lowFlash = false; window.UI.applyAccessibility();
      // codex tabs + bestiary
      window.UI.openMeta('codex');
      check('codex: section tabs (khans/chars/beasts/treasure present)', ['khans', 'chars', 'beasts', 'treasure'].every((k) => document.querySelector('#meta-body [data-tab="' + k + '"]')));
      document.querySelector('#meta-body [data-tab="beasts"]').click();
      check('codex: bestiary shows discovered beasts', document.querySelectorAll('#meta-body .beast:not(.locked)').length >= 6, document.querySelectorAll('#meta-body .beast:not(.locked)').length);
      document.querySelector('#meta-body [data-tab="treasure"]').click();
      check('codex: treasure lists seven relics', document.querySelectorAll('#meta-body .rel').length === 7 && document.querySelectorAll('#meta-body .rel:not(.locked)').length === 7);
      window.UI.el['screen-meta'].classList.add('hidden');
      // back button (web: no Capacitor → nothing to test beyond absence of errors)
      G.toMenu();
      check('final: back at menu with a consistent save', G.state === 'menu' && G.store.data.v === 4 && JSON.parse(localStorage.getItem('hk_save')).v === 4);
      R.info.save = { campaign: G.store.data.campaign, records: G.store.data.records, stats: G.store.data.stats, rakhsh: G.store.data.rakhsh };
  }
  } catch (e) {
    R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)));
  }
  R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass;
  return JSON.stringify(R);
})()
