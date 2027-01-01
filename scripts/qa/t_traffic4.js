// Regular-traffic fairness probe: a planning lane solver (3-row lookahead) plays 60 s per khan with no grace.
// Reports survival, stumbles, lethal hits and any row the planner judged impossible.
(() => {
  const G = game; const out = { zones: {}, impossible: [], hits: [] };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load();
  const os = G.stumble.bind(G), od = G.die.bind(G);
  G.stumble = (sl, sd) => { out.hits.push({ stumble: true, zone: G.khan, kind: sl.kind, lane: sl.lane, z: +sl.z.toFixed(1), heroLane: G.lane, x: +G.x.toFixed(2), t: +G.t.toFixed(1) }); os(sl, sd); };
  G.die = (f) => { out.hits.push({ trace: (window.__trace || []).slice(-40), die: true, zone: G.khan, lane: G.lane, x: +G.x.toFixed(2), t: +G.t.toFixed(1), near: G.slots.filter((o) => o.active && !o.ghost && o.z > -8 && o.z < 8).map((o) => o.kind + '@' + o.lane + ':' + o.z.toFixed(1) + '/' + o.len) }); od(f); };
  const ZONES = window.__zones || [0, 1, 2, 3, 4, 5, 6];
  for (const zone of ZONES) {
    G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 0;
    G.startKhan = zone; G.khan = -1; G.zoneDist = 0; G.dist = 2500; G.encounterDone = true;
    let tt = 0, stumbles = 0, deaths = 0;
    while ((G.state === 'running' || G.state === 'blessingSelect') && tt < 60) {
      if (G.state === 'blessingSelect') { G.selectBlessing(G.blessingOffer[0]); continue; }
      G.encounterDone = true;
      const solid = G.slots.filter((s) => s.active && !s.ghost && !s.timed && !s.hitPlayer && !s.ignore); // banner gates (ignore) are pass-through bonus arches
      const softLanes = solid.filter((q) => q.soft && q.z > -70 && q.z < 3).map((q) => q.lane); // 2.3 fire whirls only stumble, but a player steers around them
      const ttc = (o) => (-o.z - o.len / 2 - 0.75) / Math.max(1, G.speed + (o.vz || 0));
      { if (softLanes.includes(G.lane) && !solid.some((q) => q.kind === 'full' && q.z > -60 && q.z < 6)) { const alt = [G.lane - 1, G.lane + 1].filter((l) => l >= 0 && l <= 2 && !softLanes.includes(l) && !solid.some((q) => (q.kind === 'full' || q.soft) && q.lane === l && q.z > -45 && q.z < 3)); if (alt.length) { if (alt[0] < G.lane) G.left(); else G.right(); continue; } } } // leave a fire whirl's lane when the road ahead has no hard row
      const rows = [];
      for (const s of solid) if (s.kind === 'full' && !s.soft && s.z > -200 && s.z < 6) { // a soft fire column only stumbles: preferred around (softLanes), never a wall
        let r = rows.find((q) => Math.abs(q.z - s.z) < 6);
        if (!r) { r = { z: s.z, len: s.len, blocked: [false, false, false] }; rows.push(r); }
        r.blocked[s.lane] = true; r.z = Math.max(r.z, s.z); r.len = Math.max(r.len, s.len);
      }
      rows.sort((a, b) => b.z - a.z);
      let moved = false;
      const rowTtc = (r) => (-r.z - r.len / 2 - 0.75) / Math.max(1, G.speed);
      const live = rows.filter((r) => rowTtc(r) > -(r.len + 1.5) / Math.max(1, G.speed));
      const T = live.map(rowTtc);
      window.__trace = window.__trace || [];
      { const tr = (+tt.toFixed(2)) + ' L' + G.lane + ' x' + G.x.toFixed(1) + ' ' + live.map((r) => r.blocked.map((b) => (b ? 'X' : '.')).join('') + '@' + r.z.toFixed(0)).join(' '); if (window.__trace[window.__trace.length - 1] !== tr) { window.__trace.push(tr); if (window.__trace.length > 60) window.__trace.shift(); } }
      const steps = (i) => (i > 0 && T[i - 1] - T[i] >= 0.7 ? 2 : 1);
      const within = (a, b, k) => Math.abs(a - b) <= k;
      const feasible = (lane, i) => { if (i >= live.length || i >= 3) return true; const k = steps(i); return [0, 1, 2].some((l) => within(l, lane, k) && !live[i].blocked[l] && feasible(l, i + 1)); };
      const depth = (lane, i) => { if (i >= live.length || i >= 3) return 0; const k = steps(i); let best = -1; for (const l of [0, 1, 2]) if (within(l, lane, k) && !live[i].blocked[l]) best = Math.max(best, 1 + depth(l, i + 1)); return best; };
      if (live.length) {
        const R0 = live[0]; const t0 = T[0];
        const reach = (l) => Math.abs(l - G.lane) <= Math.max(0, Math.floor((t0 - 0.05) / 0.2));
        const pass0 = (l) => !R0.blocked[l] && reach(l);
        let cands = [0, 1, 2].filter((l) => pass0(l) && feasible(l, 1)).sort((a, b) => softLanes.includes(a) - softLanes.includes(b) || Math.abs(a - G.lane) - Math.abs(b - G.lane));
        if (!cands.length && !R0.blocked[G.lane] && reach(G.lane)) cands = [G.lane];
        if (!cands.length) cands = [0, 1, 2].filter(pass0).sort((a, b) => depth(b, 1) - depth(a, 1) || Math.abs(a - G.lane) - Math.abs(b - G.lane));
        if (cands.length) { if (cands[0] !== G.lane) { if (cands[0] < G.lane) G.left(); else G.right(); moved = true; } }
        else if (R0.blocked[G.lane] && t0 < 0.25 && !out.impossible.some((x) => x.zone === zone && Math.abs(x.t - tt) < 1)) out.impossible.push({ zone, t: +tt.toFixed(1), lane: G.lane, t0: +t0.toFixed(2), rows: live.map((r) => r.blocked.map((b) => (b ? 'X' : '.')).join('') + '@' + r.z.toFixed(0) + '/' + r.len) });
      }
      if (!moved) {
        const mine = solid.filter((s) => (s.lane === G.lane || s.halfW > 2) && s.z > -40 && s.z < 1.5).sort((a, b) => b.z - a.z);
        const jd = mine.find((o) => (o.kind === 'low' || o.kind === 'boulder') && o.z < 0.5 && ttc(o) < 0.38 && ttc(o) > 0.05);
        if (jd) G.jump();
        else { // no mid-air duck over a jumpable: it fast-falls Rostam onto it (Olad's low-then-high lasso)
          const s = mine.find((o) => o.kind === 'high'); if (s && s.z < 1 && ttc(s) < 0.7 && (G.grounded || !mine.some((o) => (o.kind === 'low' || o.kind === 'boulder') && o.z > -12 && o.z < 1.6))) G.duck(); }
        if (G.thirstActive && G.thirst < 80 && !mine.length) {
          const w = G.waters.filter((w) => w.active && !w.mirage && w.z > -50 && w.z < -2).sort((a, b) => b.z - a.z)[0];
          if (w) { const wl = [-2.3, 0, 2.3].indexOf(w.x); const freeLane = (l) => !live.some((r) => r.blocked[l] && rowTtc(r) > -0.3 && rowTtc(r) < 1.2); const path = []; for (let l = Math.min(G.lane, wl); l <= Math.max(G.lane, wl); l++) path.push(l); if (wl !== G.lane && path.every(freeLane)) { if (wl < G.lane) G.left(); else G.right(); } } // never steer through a lane that is about to be blocked
        }
      }
      G.t += 1 / 60; G.update(1 / 60); tt += 1 / 60;
    }
    const z = out.zones[zone] = { survived: G.state === 'running' || G.state === 'blessingSelect', state: G.state, seconds: Math.round(tt), thirst: Math.round(G.thirst) };
    z.ok = z.survived;
  }
  G.stumble = os; G.die = od;
  out.ok = Object.values(out.zones).filter((z) => z.ok).length;
  return JSON.stringify(out);
})()
