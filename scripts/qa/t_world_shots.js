// World-stream visual QA: every khan mid-ride, every obstacle kind per zone, pick-ups, gate, mountains,
// dark mood, and renderer.info (draw calls / triangles) per khan. Run via hk_harness.py with --shots-dir.
(async () => {
  const G = game; const out = { shots: [], info: {}, errors: [] };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const snap = async (name) => {
    // overlays never hide the world in these shots: resolve a pending mid-run blessing and wait out the screen fade
    if (G.state === 'blessingSelect') G.selectBlessing(G.blessingOffer[0]);
    UI.hideBlessingChoice?.(); UI.showScreen('none');
    await wait(420);
    G.renderer.render(G.scene, G.camera); await wait(80); await window.__snap(name); out.shots.push(name);
  };
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  const measure = () => { G.renderer.render(G.scene, G.camera); const r = G.renderer.info.render; return { calls: r.calls, tris: r.triangles }; };
  const origErr = console.error; console.error = (...a) => { out.errors.push('console.error: ' + a.map(String).join(' ').slice(0, 300)); };
  try {
    document.getElementById('btn-daily-close')?.click();
    localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
    document.getElementById('hud').classList.add('hidden');
    const W = G.world;

    // ---------- 1. every khan mid-ride (with traffic + coins) and renderer.info
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]);
    G.graceT = 1e9; G.livesLeft = 99;
    for (let z = 0; z < 7; z++) {
      G.khan = z; G.zoneDist = 60; G.encounterDone = true; W.setZone(z, true);
      for (const s of G.slots) G.clearSlot(s);
      G.spawnDist = 20;
      step(3.5, () => { G.graceT = 1e9; if (G.boss) { G.boss = null; } });
      // let rows arrive: fast-forward until several obstacles are within view
      let guard = 0; while (G.slots.filter((s) => s.active && !s.ghost && s.z > -70).length < 3 && guard++ < 600) step(1 / 60, () => { G.graceT = 1e9; if (G.boss) G.boss = null; });
      step(0.1);
      G.renderer.info.autoReset = false; G.renderer.info.reset(); G.renderer.render(G.scene, G.camera);
      out.info['khan' + (z + 1)] = { ...G.renderer.info.render, obstacles: G.slots.filter((s) => s.active).map((s) => s.kind + '@' + s.lane + ':' + s.z.toFixed(0)), propTypes: W.deco ? Object.keys(W.deco) : [] };
      G.renderer.info.autoReset = true;
      await snap(`khan${z + 1}-ride`);
    }
    // ---------- 2. mountains / horizon / gate per khan (camera looking far and to the side)
    G.spawnDist = 1e6;
    for (let z = 0; z < 7; z++) {
      G.khan = z; W.setZone(z, true); G.encounterDone = true;
      for (const s of G.slots) G.clearSlot(s);
      for (const c of G.coins) c.active = false;
      hk.cam(0, 9, 20, 0, 6, -140, 55); step(1.5);
      await snap(`khan${z + 1}-horizon`);
    }
    hk.camOff();
    // gate close-up
    { const g = W.gates[0]; g.position.z = -34; step(0.05); hk.cam(3.5, 4.5, -16, 0, 6, -34, 50); step(0.05); await snap('gate-closeup'); hk.camOff(); }
    // ---------- 3. obstacle kinds per zone, close-up from the chase-cam angle
    for (let z = 0; z < 7; z++) {
      G.khan = z; W.setZone(z, true);
      for (const s of G.slots) G.clearSlot(s);
      G.spawnObstacle('low', 0, -7, { zone: z }); G.spawnObstacle('high', 1, -7, { zone: z }); G.spawnObstacle('full', 2, -7, { zone: z });
      G.spawnObstacle('low', 0, -13, { zone: z }); G.spawnObstacle('high', 1, -13, { zone: z }); G.spawnObstacle('full', 2, -13, { zone: z });
      G.spawnObstacle('low', 1, -19, { zone: z }); G.spawnObstacle('high', 0, -19, { zone: z });
      G.speed = 0;
      for (let v = 0; v < 2; v++) {
        // second pass: rebuild with the other variant
        if (v === 1) {
          for (const s of G.slots) G.clearSlot(s);
          const r = Math.random; Math.random = () => 0.9; // variant 1
          G.spawnObstacle('low', 0, -7, { zone: z }); G.spawnObstacle('high', 1, -7, { zone: z }); G.spawnObstacle('full', 2, -7, { zone: z });
          G.spawnObstacle('low', 0, -13, { zone: z }); G.spawnObstacle('high', 1, -13, { zone: z });
          G.spawnObstacle('low', 1, -19, { zone: z }); G.spawnObstacle('high', 0, -19, { zone: z });
          Math.random = r;
        }
        hk.cam(1.2, 4.6, 2.5, 0.2, 1.6, -14, 52); step(0.05);
        await snap(`zone${z + 1}-obstacles-v${v}`);
      }
      // far-readability: 60 m away, from the chase cam
      for (const s of G.slots) G.clearSlot(s);
      G.spawnObstacle('low', 0, -58, { zone: z }); G.spawnObstacle('high', 1, -58, { zone: z }); G.spawnObstacle('full', 2, -58, { zone: z });
      hk.cam(0, 5.3, 8.6, 0, 0.9, -14, 60); step(0.05);
      await snap(`zone${z + 1}-obstacles-60m`);
    }
    hk.camOff();
    // ---------- 4. pick-ups and coins
    {
      G.spawnDist = 1e6;
      G.spawnPowerup('feather', 0, -7); G.spawnPowerup('mace', 1, -7); G.spawnPowerup('cup', 2, -7);
      for (let i = 0; i < 8; i++) G.addCoin([-2.3, 0, 2.3][i % 3], 1.0, -9.5 - i * 1.6);
      G.spawnWater(0, -6); G.spawnWater(2, -7, true);
      G.speed = 0; step(0.2);
      hk.cam(0.5, 3.2, 1.5, 0, 1.5, -8, 46); step(0.05); await snap('pickups-closeup');
      hk.cam(0, 5.3, 8.6, 0, 0.9, -14, 60); step(0.05); await snap('pickups-chase');
      hk.camOff();
      for (const p of G.pus) { p.active = false; p.group.visible = false; }
      for (const w of G.waters) w.active = false;
      for (const c of G.coins) c.active = false;
    }
    // ---------- 5. deco close-up (one of each prop type of the zone, in a row beside the road)
    for (const z of [0, 1, 2, 3, 4, 5, 6]) {
      G.khan = z; W.setZone(z, true); G.speed = 0;
      for (const s of G.slots) G.clearSlot(s);
      if (W.showcase) W.showcase(1); // place one of each deco type near the road (helper, if present)
      step(0.05);
      hk.cam(0, 7, 6, 0, 3, -30, 60); step(0.05);
      await snap(`zone${z + 1}-deco`);
      if (W.showcase) W.showcase(0);
    }
    hk.camOff();
    // ---------- 6. dark mood (dragon night / Div cave encounters)
    { G.khan = 2; W.setZone(2, true); G.spawnDist = 1e6; for (const s of G.slots) G.clearSlot(s); G.spawnObstacle('low', 1, -9, { zone: 2 }); G.spawnObstacle('fire', 0, -12, { zone: 2 });
      W.setMood('dark', 0.7); step(2.5); await snap('mood-dark-dragon'); W.setMood('normal'); step(2.5);
      G.khan = 6; W.setZone(6, true); for (const s of G.slots) G.clearSlot(s); G.spawnObstacle('high', 1, -9, { zone: 6 }); G.spawnObstacle('boulder', 0, -12, { zone: 6 });
      W.setMood('dark', 0.7); step(2.5); await snap('mood-dark-div'); W.setMood('normal'); step(2.5); }
    // ---------- 7. debris burst
    { G.khan = 0; W.setZone(0, true); for (const s of G.slots) G.clearSlot(s); G.spawnDist = 1e6; G.speed = 0;
      W.burst({ x: 0, y: 1.2, z: -3 }, 20, '#c8b090'); step(0.15); await snap('burst'); }
    // ---------- 8. zone crossfade (khan 1 → khan 4 mid-blend)
    { G.speed = 14; G.khan = 3; W.setZone(3, false); step(1.6); await snap('crossfade-1to4'); G.speed = 0; }
    // ---------- 9. portrait + landscape menu
    G.toMenu(); step(1); await snap('menu');
    out.world = { ROAD_W: W.ROAD_W, decoTypes: W.types ? W.types() : null };
  } catch (e) { out.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : String(e))); }
  return JSON.stringify(out);
})()
