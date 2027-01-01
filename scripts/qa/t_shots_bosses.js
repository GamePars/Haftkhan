// Every boss trial in one pass (software WebGL): the roadside actor + the HUD strip + the first director cue.
// Run via hk_harness.py --shots-dir (portrait 390×844; pass --w 844 --h 390 for landscape).
(async () => {
  const G = game; const shots = []; const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const debug = [];
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  const snap = async (name) => {
    try { G.renderer.render(G.scene, G.camera); } catch (e) { debug.push({ name, error: String(e.stack || e.message).split('\n').slice(0, 5).join(' | ').slice(0, 600) }); }
    await wait(80); await window.__snap(name); shots.push(name);
  };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
  const ids = [];
  for (let k = 0; k < 7; k++) {
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 99; G.freeRevives = 99;
    G.spawnDist = 1e6; G.powerDist = 1e6; G.startKhan = k; G.khan = -1; G.encounterDone = false; G.zoneDist = G.trialAt(zone) + 1; step(0.5);
    step(0.3, () => { G.graceT = 1e9; }); G.graceT = 0;
    ids.push(G.boss ? G.boss.id : null);
    step(2.6, () => { G.graceT = 1e9; }); G.graceT = 0; // the title card has left, the strip is up, the first lane cues are on the road
    await snap('boss-' + String(k + 1) + '-' + (G.boss ? G.boss.id : 'none'));
  }
  G.toMenu();
  return JSON.stringify({ shots, debug, ids });
})()
