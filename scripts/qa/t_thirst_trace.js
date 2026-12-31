(() => {
  const G = game; const out = { events: [] };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load();
  G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 0; G.spawnDist = 1e6;
  G.startKhan = 1; G.khan = -1; G.zoneDist = 400 - 150 + 1; G.encounterDone = false;
  let t = 0, last = '';
  for (let i = 0; i < 30; i++) { G.t += 1 / 60; G.update(1 / 60); }
  while (G.state === 'running' && G.boss && t < 30) {
    const solid = G.slots.filter((s) => s.active && !s.ghost && !s.timed && !s.hitPlayer);
    const mine = solid.filter((s) => (s.lane === G.lane || s.halfW > 2) && s.z > -40 && s.z < 1.5);
    if (G.thirstActive && G.thirst < 80 && !mine.length) {
      const w = G.waters.filter((w) => w.active && !w.mirage && w.z > -50 && w.z < -2).sort((a, b) => b.z - a.z)[0];
      if (w) { const wl = [-2.3, 0, 2.3].indexOf(w.x); if (wl !== G.lane) { if (wl < G.lane) G.left(); else G.right(); } }
    }
    if (Math.floor(t * 2) !== Math.floor((t - 1 / 60) * 2)) {
      const ws = G.waters.filter((w) => w.active).map((w) => (w.mirage ? 'm' : 'R') + [-2.3, 0, 2.3].indexOf(w.x) + '@' + w.z.toFixed(0)).join(' ');
      out.events.push(+t.toFixed(1) + ' L' + G.lane + ' x' + G.x.toFixed(1) + ' th' + G.thirst.toFixed(0) + ' ' + ws + ' | ' + (G.boss ? G.boss.phaseIndex + '/' + JSON.stringify(G.boss.progress) : 'noboss'));
    }
    G.t += 1 / 60; G.update(1 / 60); t += 1 / 60;
  }
  out.state = G.state; out.status = G.boss ? G.boss.status : G.encounterDone ? 'won' : 'failed'; out.stats = G.boss ? G.boss.stats : null; out.progress = G.boss ? G.boss.progress : null;
  out.events = out.events.slice(-60);
  return JSON.stringify(out);
})()
