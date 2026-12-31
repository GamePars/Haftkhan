// Menu / meta screens screenshots (software WebGL). Run via hk_harness.py --shots-dir.
(async () => {
  const G = game; const shots = []; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const snap = async (name) => { G.renderer.render(G.scene, G.camera); await wait(60); await window.__snap(name); shots.push(name); };
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
  await snap('01-menu');
  document.getElementById('btn-start').click(); await snap('02-mode'); document.getElementById('btn-mode-close').click();
  // mid-run blessing
  G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; step(2); G.graceT = 0; G.blessings = ['keen_eye']; G.offerMidRunBlessing();
  await snap('07-blessing-midrun'); G.selectBlessing(G.blessingOffer[0]);
  // results (campaign completed)
  G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6;
  for (let z = 0; z < 7; z++) { G.startKhan = z; G.khan = -1; G.zoneDist = 400 - 150 + 1; G.encounterDone = false; step(0.3); }
  G.won = true; G.completed = true; G.khan = 6; G.boss = null; G.state = 'running'; G.actions = { jumps: 14, ducks: 9, dodges: 22, counters: 5, perfects: 41 }; G.combo.best = 12; G.finalizeRun();
  await snap('08-results-won');
  // results (failed with tip)
  G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); step(1); G.deathCause = 'dragon'; G.die(); step(2.5);
  await snap('09-results-failed');
  G.toMenu();
  // map + codex + settings + rakhsh
  G.store.update((s) => { s.campaign.cleared = [true, true, true, false, false, false, false]; s.campaign.unlocked = 4; s.wallet.coins = 1250; s.wallet.gems = 7; });
  UI.openMap(); await snap('10-map'); UI.showScreen('menu');
  G.store.update((s) => { ['lion','mirage','dragon','witch','olad','arjang','div'].forEach((k) => { s.bestiary[k] = true; }); s.treasure = ['relic_lion', 'relic_spring']; });
  UI.openMeta('codex'); await snap('11-codex'); document.querySelector('#meta-body [data-tab="beasts"]').click(); await snap('12-bestiary');
  document.querySelector('#meta-body [data-tab="treasure"]').click(); await snap('13-treasure');
  UI.el['screen-meta'].classList.add('hidden');
  for (const k of ['settings', 'rakhsh', 'upgrades', 'missions', 'shop', 'leaderboard']) { UI.openMeta(k); await snap('14-' + k); UI.el['screen-meta'].classList.add('hidden'); }
  UI.showScreen('menu'); UI.refreshMeta();
  return JSON.stringify({ shots });
})()
