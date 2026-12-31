// Screenshots of the Blender-built characters inside the game (software WebGL): hero poses + every boss/actor in its trial.
// Run via hk_harness.py with --shots-dir (uses window.__snap). Returns a JSON report.
(async () => {
  const G = game; const shots = []; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // known baseline bug: a *ghost* of the witch-garden veil (MeshBasicMaterial) crashes the renderer (emissive assigned to a basic material) → drop ghosts
  const clearGhosts = () => { G.slots.forEach((s) => { if (s.active && s.ghost) G.clearSlot(s); }); };
  const snap = async (name) => { clearGhosts(); G.renderer.render(G.scene, G.camera); await wait(90); await window.__snap(name); shots.push(name); };
  const step = (sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { G.t += 1 / 60; G.update(1 / 60); } };
  const cam = (a) => { hk.cam(...a); };
  const pos = (o) => { const v = o.getWorldPosition(new o.position.constructor()); return [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; };
  const R = { shots, hero: {}, actors: {} };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
  try {
    // ---------- menu (live hero showcase) + close-ups
    step(1.5); await snap('01-menu-idle');
    // ---------- close-ups while standing (run started, speed ~0), then running
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; G.speed = 0.01; step(0.5);
    cam([3.4, 2.0, 2.2, 0, 1.6, 0, 38]); step(0.15); await snap('02-hero-closeup');
    cam([-3.4, 2.2, -2.6, 0, 1.6, 0, 38]); step(0.15); await snap('03-hero-closeup-left');
    cam([0.4, 2.9, -5.2, 0, 1.7, 0, 38]); step(0.15); await snap('04-hero-front');
    G.speed = 16;
    step(2.0); cam([1.35, 5.3, 8.6, 0.34, 0.9, -14, 60]); step(0.05); await snap('05-gallop-chase');
    cam([4.6, 1.9, -0.2, 0, 1.5, -0.3, 44]); step(0.05); await snap('06-gallop-side');
    cam([-4.6, 1.9, -0.2, 0, 1.5, -0.3, 44]); step(0.05); await snap('06b-gallop-left');
    R.hero.headStand = pos(G.hero.rider_head);
    G.jump(); step(0.26); cam([4.8, 2.6, 0.0, 0, 2.0, -0.3, 46]); step(0.02); await snap('07-jump');
    step(1.4);
    G.duck(); step(0.32); cam([4.4, 1.5, 0.2, 0, 1.1, -0.5, 46]); step(0.02); R.hero.headDuck = pos(G.hero.rider_head); await snap('08-duck');
    cam([1.35, 5.3, 8.6, 0.34, 0.9, -14, 60]); step(0.02); await snap('08b-duck-chase');
    step(1.0);
    G.invT = 3; step(0.45); cam([4.6, 2.6, 0.4, 0, 2.0, -0.5, 46]); step(0.05); await snap('09-invincible');
    G.invT = 0; step(0.2); G.stumbleT = 0.5; step(0.05); await snap('10-stumble'); G.stumbleT = 0;
    G.activate('feather'); step(0.7); cam([5.5, 2.8, -1.0, 0, 2.2, -1.0, 50]); step(0.05); await snap('11-flight');
    G.fly = 0; G.descending = false; G.y = 0; G.vy = 0; G.grounded = true; step(0.6);
    // ---------- Div Sepid chaser (near / catch modes: it comes up behind the rider)
    G.divMode = 'near'; step(0.8); cam([1.35, 5.3, 8.6, 0.34, 1.6, 1.5, 60]); step(0.05); await snap('12-div-near');
    G.divMode = 'catch'; step(1.0); cam([-2.5, 3.2, 6.0, 0, 2.0, 0.9, 50]); step(0.05); await snap('12b-div-catch');
    cam([3.0, 3.4, 5.5, 0, 2.0, 1.0, 44]); step(0.05); await snap('12c-div-catch-q');
    G.divMode = 'far'; step(1.0);
    // ---------- victory pose (game.js sets armR.up.rotation.x / mace.rotation.x directly)
    G.startVictory(false); step(1.2); cam([4.6, 2.8, 1.0, 0, 2.1, 0, 46]); step(0.05); await snap('13-victory');
    G.toMenu(); step(0.5);
    // ---------- lion obstacle variants (game.js sets legs[i].rotation.x / group.rotation.x itself)
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; G.speed = 0.01; step(0.3);
    G.spawnObstacle('pounce', 1, -5, { zone: 0, bossAttack: true, timed: 'aid', vz: 0 }); step(0.2);
    cam([3.5, 1.6, -8.5, 2.4, 1.6, -5.2, 46]); step(0.05); await snap('14-lion-pounce');
    G.slots.forEach((s) => { if (s.active) G.clearSlot(s); }); step(0.2);
    G.spawnObstacle('charger', 0, -6, { zone: 0, bossAttack: true, model: 'lion', vz: 0 }); step(0.35);
    cam([0, 2.0, 1.5, -2.4, 1.1, -6, 46]); step(0.05); await snap('14b-lion-charger');
    G.slots.forEach((s) => { if (s.active) G.clearSlot(s); }); step(0.2);
    // ---------- khan-6 chargers as game.js builds them today ('full' blockers) — for the integration note
    G.spawnObstacle('charger', 1, -6, { zone: 5, bossAttack: true, model: 'soldier', vz: 0 }); step(0.35);
    cam([0, 2.0, 1.5, 0, 1.4, -6, 46]); step(0.05); await snap('14c-soldier-charger-legacy');
    G.slots.forEach((s) => { if (s.active) G.clearSlot(s); }); step(0.2);
    G.toMenu(); step(0.3);
    // ---------- every boss in its trial (chase camera: how the player sees it at the start of the trial)
    const cams = [
      [0, 4.6, 6.0, 4.5, 1.0, -15, 56],      // lion: beside the road, facing the road
      [0, 5.3, 8.6, 0, 1.0, -24, 60],       // thirst: the sheep runs ahead to the drop
      [0, 6.5, 9.0, 0, 4.2, -24, 62],       // dragon: above the road ahead, facing the rider
      [0, 4.6, 5.0, 4.2, 1.4, -13, 56],     // witch: beside the road
      [0, 4.6, 4.5, 4.6, 1.2, -14, 56],     // olad
      [0, 4.8, 3.0, 4.6, 1.6, -16, 56],     // arjang
    ];
    const close = [
      [3.6, 1.6, -12.5, 7.2, 1.0, -16, 40],
      [0, 5.3, 8.6, 0, 1.0, -24, 60],
      [1.5, 4.5, -14.5, 0, 4.2, -22, 46],
      [3.0, 1.8, -10.0, 6.2, 1.4, -13, 40],
      [3.2, 1.6, -10.5, 7.2, 1.2, -14, 40],
      [3.0, 1.8, -12.0, 7.2, 1.6, -16, 40],
    ];
    const names = ['lion', 'thirst-sheep', 'dragon', 'witch', 'olad', 'arjang', 'div-sepid'];
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; G.speed = 0.01;
    for (let z = 0; z < 6; z++) {
      hk.khan(z); hk.boss(z); G.boss = null; G.encounterDone = false;
      step(0.1);
      if (z === 1) { G.spawnWater(1, -22, false); }
      step(1.2);
      cam(cams[z]); step(0.05); await snap('2' + z + '-boss-' + names[z] + '-chase');
      cam(close[z]); step(0.05); await snap('2' + z + 'b-boss-' + names[z] + '-close');
      // an "action" moment: let the director run a bit longer (charge / cast / swing)
      step(1.6); clearGhosts();
      cam(close[z]); step(0.05); clearGhosts(); await snap('2' + z + 'c-boss-' + names[z] + '-action');
      if (z === 3) { // witch revealed as the hag (form_hag)
        for (let i = 0; i < 6; i++) G.animateActor('witch', 0.1, { cast: true, revealed: true });   // the hag form (form_hag)
        cam([3.0, 1.8, -10.0, 6.2, 1.4, -13, 40]); step(0.02); await snap('23d-boss-witch-hag');
      }
      hk.camOff(); if (G.boss) { G.director.cleanup(G); G.boss = null; G.encounterDone = true; }
      G.world.setMood('normal');
    }
    G.toMenu();
    R.errors = [];
  } catch (e) { R.fatal = String(e && e.stack || e); }
  return JSON.stringify(R);
})()
