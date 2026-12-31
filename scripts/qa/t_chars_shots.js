// Screenshots of the Blender-built characters inside the game (software WebGL): hero poses + every boss in its trial.
// Run via hk_harness.py with --shots-dir (uses window.__snap). Returns a JSON report.
(async () => {
  const G = game; const shots = []; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const snap = async (name) => { G.renderer.render(G.scene, G.camera); await wait(90); await window.__snap(name); shots.push(name); };
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  const cam = (a) => { hk.cam(...a); };
  const pos = (o) => { const v = o.getWorldPosition(new o.position.constructor()); return [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; };
  const R = { shots, hero: {} };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
  try {
    // ---------- menu (live hero showcase) + close-up
    step(1.5); await snap('01-menu-idle');
    cam([3.4, 2.0, 2.2, 0, 1.6, 0, 38]); step(0.15); await snap('02-hero-closeup');
    cam([-3.4, 2.2, -2.6, 0, 1.6, 0, 38]); step(0.15); await snap('03-hero-closeup-left');
    cam([0.4, 2.9, -5.2, 0, 1.7, 0, 38]); step(0.15); await snap('04-hero-front');
    // ---------- running
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; G.speed = 16;
    step(2.0); cam([1.35, 5.3, 8.6, 0.34, 0.9, -14, 60]); step(0.05); await snap('05-gallop-chase');
    cam([4.6, 1.9, -0.2, 0, 1.5, -0.3, 44]); step(0.05); await snap('06-gallop-side');
    cam([-4.6, 1.9, -0.2, 0, 1.5, -0.3, 44]); step(0.05); await snap('06b-gallop-left');
    R.hero.headStand = pos(G.hero.rider_head);
    // jump
    G.jump(); step(0.26); cam([4.8, 2.6, 0.0, 0, 2.0, -0.3, 46]); step(0.02); await snap('07-jump');
    step(1.4);
    // duck
    G.duck(); step(0.32); cam([4.4, 1.5, 0.2, 0, 1.1, -0.5, 46]); step(0.02); await snap('08-duck');
    cam([1.35, 5.3, 8.6, 0.34, 0.9, -14, 60]); step(0.02); await snap('08b-duck-chase');
    R.hero.headDuck = pos(G.hero.rider_head);
    step(1.0);
    // invincible (mace raised) + stumble + flight
    G.invT = 3; step(0.45); cam([4.6, 2.6, 0.4, 0, 2.0, -0.5, 46]); step(0.05); await snap('09-invincible');
    G.invT = 0; step(0.2); G.stumbleT = 0.5; step(0.05); await snap('10-stumble'); G.stumbleT = 0;
    G.activate('feather'); step(0.7); cam([5.5, 2.8, -1.0, 0, 2.2, -1.0, 50]); step(0.05); await snap('11-flight');
    G.fly = 0; G.descending = false; G.y = 0; G.vy = 0; G.grounded = true; step(0.6);
    // ---------- victory pose (game.js sets armR.up.rotation.x / mace.rotation.x directly)
    G.startVictory(false); step(1.2); cam([4.6, 2.8, 1.0, 0, 2.1, 0, 46]); step(0.05); await snap('12-victory');
    G.toMenu(); step(0.5);
    // ---------- lion obstacle variants (legs[i].rotation.x set by game.js)
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; G.speed = 0.01; step(0.3);
    G.spawnObstacle('pounce', 1, -5, { zone: 0, bossAttack: true, timed: 'aid', vz: 0 }); step(0.2);
    cam([2.6, 1.8, -2.0, 0, 1.3, -5.2, 46]); step(0.05); await snap('13-lion-pounce');
    G.toMenu(); step(0.3);
    // ---------- every boss in its trial
    const cams = [
      [3.4, 2.0, -8.5, 7.2, 1.1, -16, 46],   // lion (side of the road)
      [3.2, 3.2, -8.0, 7.2, 1.8, -13, 46],   // thirst: sheep
      [0.6, 4.4, -16.5, 0, 5.0, -24, 52],   // dragon
      [3.4, 2.4, -7.5, 6.2, 1.5, -13, 46],  // witch
      [3.4, 2.2, -8.0, 7.2, 1.3, -14, 46],  // olad
      [3.4, 2.4, -8.5, 7.2, 1.6, -16, 46],  // arjang
      [3.4, 3.2, 6.0, 0, 2.0, 2.4, 50],     // div sepids (comes up behind the hero)
    ];
    const names = ['lion', 'thirst-sheep', 'dragon', 'witch', 'olad', 'arjang', 'div-sepid'];
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; G.speed = 0.01;
    for (let z = 0; z < 7; z++) {
      hk.khan(z); hk.boss(z); G.boss = null; G.encounterDone = false;
      step(0.1);
      if (z === 1) { G.spawnWater(1, -22, false); } // the guide sheep runs to the real drop
      step(1.2);
      cam(cams[z]); step(0.05); await snap('2' + z + '-boss-' + names[z]);
      hk.camOff(); if (G.boss) { G.director.cleanup(G); G.boss = null; G.encounterDone = true; }
    }
    G.toMenu();
    R.errors = [];
  } catch (e) { R.fatal = String(e && e.stack || e); }
  return JSON.stringify(R);
})()
