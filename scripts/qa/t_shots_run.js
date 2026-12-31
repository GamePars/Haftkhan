// In-run HUD / messaging screenshots (software WebGL). Run via hk_harness.py --shots-dir (portrait 390×844 by default;
// pass --w 844 --h 390 for landscape). Uses the fast-forward hk.step() so real-time waits are not needed.
(async () => {
  const G = game; const shots = []; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const debug = [];
  const snap = async (name) => {
    try { G.renderer.render(G.scene, G.camera); } catch (e) {
      // bisect: which object breaks the frame?
      const culprits = [];
      for (const child of G.scene.children) { const v = child.visible; child.visible = false; let bad = false; try { G.renderer.render(G.scene, G.camera); } catch (e2) { bad = true; } child.visible = v; if (!bad) { const info = { type: child.type, name: child.name, mats: [] }; child.traverse((o) => { if ((o.isMesh || o.isSprite) && o.material) info.mats.push(o.material.type + ':' + (o.material.map ? 'map' : 'nomap') + ':' + o.material.blending); }); culprits.push(info); } }
      debug.push({ name, error: String(e.stack || e.message).split('\n').slice(0, 7).join(' | ').slice(0, 900), culprits, state: G.state, boss: G.boss && G.boss.id, slots: G.slots.filter((s) => s.active).map((s) => s.kind + '@' + s.z.toFixed(0)) });
    }
    await wait(60); await window.__snap(name); shots.push(name);
  };
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
  const run = (khan) => { G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.powerDist = 1e6; G.startKhan = khan; G.khan = -1; G.encounterDone = false; G.zoneDist = 0; step(0.5); };
  // 1. khan 1 ride: combo, power-ups, telegraph, info message
  run(0); step(3, () => { G.graceT = 0.5; }); G.graceT = 0;
  G.combo.count = 7; G.combo.multiplier = 3; G.combo.timer = 1.2;
  HUD.powerups([{ type: 'feather', frac: 0.65 }, { type: 'mace', frac: 0.3 }]);
  G.telegraph([2], 1, 6, 'lion'); Notify.push({ kind: 'info', text: 'تاختِ رخش! سکه‌ها را می‌رباید', icon: 'horse' });
  step(0.45); await snap('03-run-khan1');
  // 2. coach card (tutorial slow motion)
  G.coach('low', { gesture: 'up', title: 'بپر!', sub: 'انگشت را به بالا بکشید یا ↑' }, 8, 3);
  step(0.3); await snap('04-coach'); Notify.coachDone();
  // 3. khan 2 heat bar + thirst danger
  run(1); G.thirst = 22; HUD.thirst(22); HUD.hasHeat(true); step(0.6);
  Notify.danger('تشنگی! قطره‌های چشمه را بگیر', 'drop'); step(0.4);
  await snap('05-khan2-heat'); HUD.thirst(null); HUD.hasHeat(false);
  // 4. dragon trial: strip + telegraph + action prompt
  run(2); G.zoneDist = 400 - 150 + 1; step(0.5); step(3, () => { G.graceT = 1e9; }); G.graceT = 0;
  G.telegraph([0], null, 6, 'fire'); G.showWindowPrompt('counter'); step(0.2);
  await snap('06-dragon-trial'); G.hideWindowPrompt();
  // 5. witch trial: ability ring (cooldown → ready)
  run(3); G.zoneDist = 400 - 150 + 1; step(0.5); step(2.5, () => { G.graceT = 1e9; }); G.graceT = 0;
  step(4.1); await snap('07-witch-trial');
  // 6. khan banner + unlock badge
  run(4); step(1.5); Notify.banner({ title: 'خان پنجم', sub: 'مرزِ اولاد', tone: 'gold', icon: 'star', ttl: 6 });
  G.deferUnlock('book', 'کارت تازه در شاهنامه‌نامه: مرزِ اولاد'); step(0.35); await snap('08-banner');
  Notify.hideBanner();
  // 7. pause overlay
  G.pause(); await snap('09-pause'); G.resume();
  G.toMenu();
  if (debug.length) return JSON.stringify({ debug });
  return JSON.stringify({ shots, debug, hud: { score: document.getElementById('score').textContent, pips: document.querySelectorAll('#khan-pips i').length } });
})()
