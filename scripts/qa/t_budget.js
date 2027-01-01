// Frame budget probe: draw calls / triangles per khan and during a trial (software WebGL; shadow passes included).
// Run via hk_harness.py. Returns a JSON report.
(() => {
  const G = game; const R = { khans: {}, trial: null, errors: [] };
  const oe = console.error; console.error = (...a) => { const m = a.map(String).join(' '); if (!m.includes('501')) R.errors.push(m.slice(0, 200)); };
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  const measure = (label) => {
    G.renderer.info.reset(); G.renderer.render(G.scene, G.camera);
    const i = G.renderer.info.render; return { label, calls: i.calls, tris: i.triangles, geometries: G.renderer.info.memory.geometries, textures: G.renderer.info.memory.textures, programs: G.renderer.info.programs?.length };
  };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load();
  R.quality = G.quality;
  for (let k = 0; k < 7; k++) {
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.powerDist = 1e6; G.startKhan = k; G.khan = -1; G.encounterDone = true; G.zoneDist = 0; step(0.5);
    step(1.5); R.khans[k] = measure('khan ' + (k + 1));
    if (k === 0) { R.menu = (() => { G.toMenu(); step(0.5); return measure('menu'); })(); }
  }
  G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.powerDist = 1e6; G.startKhan = 2; G.khan = -1; G.encounterDone = false; G.zoneDist = G.trialAt(zone) + 1; step(0.5);
  step(0.3, () => { G.graceT = 1e9; }); G.graceT = 0; step(2.4, () => { G.graceT = 1e9; }); G.graceT = 0;
  R.trial = measure('dragon trial');
  R.heapMB = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
  G.toMenu();
  return JSON.stringify(R);
})()
