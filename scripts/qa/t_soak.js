// Soak: random inputs with grace, crossing all khans and trials several times. Reports exceptions, pool bounds and leaks.
(() => {
  const G = game; const out = { errors: [], frames: 0, maxSlots: 0, maxCoins: 0, maxWaters: 0, maxToasts: 0, khans: {}, trials: {}, states: {}, bless: 0 };
  const MIN = window.__soakMinutes ?? 4;
  const oe = console.error; console.error = (...a) => { out.errors.push(a.map(String).join(' ').slice(0, 300)); oe(...a); };
  window.addEventListener('error', (e) => out.errors.push('window: ' + e.message));
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load();
  G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 99; G.freeRevives = 99;
  const t0 = G.t; let i = 0; let lastBoss = null; const seenTr = new Set();
  while (G.t - t0 < MIN * 60) {
    i++;
    if (G.state === 'blessingSelect') { G.selectBlessing(G.blessingOffer[Math.floor(Math.random() * G.blessingOffer.length)]); out.bless++; }
    if (G.state === 'over') G.startRun('endless', 0);
    if (G.state === 'running') {
      G.graceT = 1e9; // stay alive; the soak is about stability, not skill
      if (i % 23 === 0) G.jump();
      if (i % 41 === 0) G.duck();
      if (i % 29 === 0) [G.left, G.right][Math.floor(Math.random() * 2)]();
      if (i % 97 === 0) G.tap();
      if (i % 1200 === 0) G.activate(['feather', 'mace', 'cup'][Math.floor(Math.random() * 3)]);
    }
    G.t += 1 / 60; G.update(1 / 60); out.frames++;
    out.states[G.state] = (out.states[G.state] || 0) + 1;
    if (G.boss && G.boss !== lastBoss) { lastBoss = G.boss; seenTr.add(G.boss.id); out.trials[G.boss.id] = (out.trials[G.boss.id] || 0) + 1; }
    if (G.khan >= 0) out.khans[G.khan] = (out.khans[G.khan] || 0) + 1;
    out.maxSlots = Math.max(out.maxSlots, G.slots.filter((s) => s.active).length);
    out.maxCoins = Math.max(out.maxCoins, G.coins.filter((c) => c.active).length);
    out.maxWaters = Math.max(out.maxWaters, G.waters.filter((w) => w.active).length);
    const msgRoot = document.getElementById('toasts') || document.getElementById('notify'); if (msgRoot) out.maxToasts = Math.max(out.maxToasts, msgRoot.children.length);
  }
  G.renderer.render(G.scene, G.camera);
  // leak checks: ghost slots own cloned materials; after a long run nothing should still reference them once cleared
  let ownedMats = 0; G.scene.traverse((o) => { if (o.isMesh && o.material && o.material.userData && o.material.userData.owned) ownedMats++; });
  out.ownedGhostMaterials = ownedMats;
  out.dist = Math.floor(G.dist); out.lap = G.lap; out.score = G.score(); out.bond = G.store.data.rakhsh.bond; out.treasure = G.store.data.treasure.length;
  out.finalizedOnce = G.run.finalized;
  return JSON.stringify(out);
})()
