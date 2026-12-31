// World-stream visual QA: every khan mid-ride, every obstacle kind per zone, pick-ups, gate, deco showcase,
// mountains, dark mood, burst, crossfade — and renderer.info (draw calls / triangles) plus the lighting rig
// state per shot. Run via hk_harness.py with --shots-dir.
(async () => {
  const G = game; const out = { shots: [], info: {}, light: {}, errors: [] };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (id) => document.getElementById(id);
  const snap = async (name, now = false) => {
    // overlays never hide the world in these shots: resolve a pending mid-run blessing and wait out the screen fade
    // (now = true: no wait — for things that live shorter than the wait, e.g. a debris burst)
    if (G.state === 'blessingSelect') G.selectBlessing(G.blessingOffer[0]);
    UI.hideBlessingChoice?.(); UI.showScreen('none');
    $('banner')?.classList.remove('show'); $('toasts')?.replaceChildren();
    if (!now) await wait(420);
    G.renderer.render(G.scene, G.camera); await wait(80); await window.__snap(name); out.shots.push(name);
    const W = G.world, f = G.scene.fog;
    out.light[name] = [W.lit.sun, W.lit.hemi, W.lit.fill, f.near, f.far, W.mood, W.blend, W.zone].map((v) => +v.toFixed(2));
  };
  // keep the run inert while stepping: no deaths, no bosses, no khan advance (the game advances when zoneDist ≥ ZONE_LEN)
  // The game eases its speed back up toward the khan's base speed, so static shots pin it (the game's own easing
  // would move things); ride/crossfade steps set freeSpeed = true.
  let freeSpeed = false;
  const keep = () => { G.graceT = 1e9; if (G.boss) G.boss = null; G.encounterDone = true; G.zoneDist = 0; G.powerDist = 1e6; if (!freeSpeed) G.speed = 0; };
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { keep(); if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  // hide everything that is not the world's (hero, slots, coins, bosses) → the world's own draw calls / triangles
  const isolate = () => { const hidden = []; G.scene.traverse((o) => { if ((o.isMesh || o.isSprite) && o.visible && !o.userData.hkWorld && !o.parent?.userData.hkWorld) { hidden.push(o); o.visible = false; } }); return () => hidden.forEach((o) => { o.visible = true; }); };
  const origErr = console.error; console.error = (...a) => { out.errors.push('console.error: ' + a.map(String).join(' ').slice(0, 300)); };
  try {
    $('btn-daily-close')?.click();
    localStorage.removeItem('hk_save'); G.store.load(); UI.refreshMeta();
    $('hud').classList.add('hidden');
    const W = G.world;

    // ---------- 1. every khan mid-ride (with traffic + coins) and renderer.info
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]);
    G.livesLeft = 99;
    freeSpeed = true;
    for (let z = 0; z < 7; z++) {
      G.khan = z; G.encounterDone = true; W.setZone(z, true);
      for (const s of G.slots) G.clearSlot(s);
      G.spawnDist = 20;
      step(3.5);
      // let rows arrive: fast-forward until several obstacles are within view
      let guard = 0; while (G.slots.filter((s) => s.active && !s.ghost && s.z > -70).length < 3 && guard++ < 600) step(1 / 60);
      step(0.1);
      G.renderer.info.autoReset = false; G.renderer.info.reset(); G.renderer.render(G.scene, G.camera);
      const all = { ...G.renderer.info.render };
      const restore = isolate();
      G.renderer.info.reset(); G.renderer.render(G.scene, G.camera);
      const own = { ...G.renderer.info.render };
      restore(); G.renderer.info.reset(); G.renderer.render(G.scene, G.camera);
      out.info['khan' + (z + 1)] = { ...all, worldCalls: own.calls, worldTris: own.triangles, obstacles: G.slots.filter((s) => s.active).map((s) => s.kind + '@' + s.lane + ':' + s.z.toFixed(0)), propTypes: W.deco ? Object.keys(W.deco).length : 0 };
      G.renderer.info.autoReset = true;
      await snap(`khan${z + 1}-ride`);
    }
    freeSpeed = false; G.speed = 0; G.spawnDist = 1e6;
    for (const c of G.coins) c.active = false;
    W.gate.visible = false;   // gates (14 m tall, anywhere along the road) would sit in front of these cameras
    // ---------- 2. mountains / horizon per khan (camera looking far ahead)
    for (let z = 0; z < 7; z++) {
      G.khan = z; W.setZone(z, true); G.encounterDone = true;
      for (const s of G.slots) G.clearSlot(s);
      hk.cam(0, 9, 20, 0, 6, -140, 55); step(1.5);
      await snap(`khan${z + 1}-horizon`);
    }
    hk.camOff();
    // gate close-up (gates are instanced: move the first instance)
    { W.gate.visible = true; W.gateZ[0] = -34; step(0.05); hk.cam(12, 9, -2, 0, 6, -34, 58); step(0.05); await snap('gate-closeup'); hk.camOff(); W.gateZ[0] = -60; W.gate.visible = false; }
    // ---------- 3. obstacle kinds per zone: a diagonal row (low / high / full) seen from an elevated chase angle
    for (let z = 0; z < 7; z++) {
      G.khan = z; W.setZone(z, true); G.encounterDone = true;
      for (const s of G.slots) G.clearSlot(s);
      G.speed = 0;
      for (let v = 0; v < 2; v++) {
        if (v === 1) for (const s of G.slots) G.clearSlot(s);
        const rnd = G.random; G.random = () => (v ? 0.9 : 0.1); // the game picks the model variant with its own RNG
        G.spawnObstacle('low', 2, -9, { zone: z }); G.spawnObstacle('high', 1, -15, { zone: z }); G.spawnObstacle('full', 0, -27, { zone: z });
        G.random = rnd;
        hk.cam(5.5, 5.2, -2.5, -0.8, 1.6, -17, 56); step(0.05);
        await snap(`zone${z + 1}-obstacles-v${v}`);
      }
      // far-readability: 60 m away, from the real chase camera
      for (const s of G.slots) G.clearSlot(s);
      G.spawnObstacle('low', 0, -58, { zone: z }); G.spawnObstacle('high', 1, -58, { zone: z }); G.spawnObstacle('full', 2, -58, { zone: z });
      hk.cam(0, 5.3, 8.6, 0, 0.9, -14, 60); step(0.05);
      await snap(`zone${z + 1}-obstacles-60m`);
    }
    hk.camOff();
    { // the خان هفتم trial's guard wave: two lanes closed by 7 m ice walls
      for (const s of G.slots) G.clearSlot(s);
      G.spawnObstacle('wall', 0, -14, { zone: 6, len: 7 }); G.spawnObstacle('wall', 1, -14, { zone: 6, len: 7 });
      hk.cam(4.5, 4.2, -3, -1, 1.5, -16, 56); step(0.05); await snap('zone7-icewall'); hk.camOff();
    }
    // ---------- 4. pick-ups and coins
    {
      for (const s of G.slots) G.clearSlot(s);
      for (const p of G.pus) { p.active = false; p.group.visible = false; } // free the pool (rides may leave all 6 active)
      G.spawnPowerup('feather', 0, -7); G.spawnPowerup('mace', 1, -7); G.spawnPowerup('cup', 2, -7);
      for (let i = 0; i < 8; i++) G.addCoin([-2.3, 0, 2.3][i % 3], 1.0, -9.5 - i * 1.6);
      G.spawnWater(0, -6); G.spawnWater(2, -7, true);
      step(0.2);
      hk.cam(0, 5.5, -1, 0, 1.0, -7.5, 78); step(0.05); await snap('pickups-closeup');
      hk.cam(0, 5.3, 8.6, 0, 0.9, -14, 60); step(0.05); await snap('pickups-chase');
      hk.camOff();
      for (const p of G.pus) { p.active = false; p.group.visible = false; }
      for (const w of G.waters) w.active = false;
      for (const c of G.coins) c.active = false;
    }
    // ---------- 5. deco showcase (one of each prop type of the zone, in two rows beside the road)
    for (const z of [0, 1, 2, 3, 4, 5, 6]) {
      G.khan = z; W.setZone(z, true); G.encounterDone = true;
      for (const s of G.slots) G.clearSlot(s);
      W.showcase(1);
      step(0.05);
      hk.cam(0, 11, 16, 0, 2.5, -38, 68); step(0.05);
      await snap(`zone${z + 1}-deco`);
      W.showcase(0);
    }
    hk.camOff();
    // ---------- 6. dark mood (dragon night / Div Sepid's cave)
    {
      hk.khan(2); G.spawnObstacle('low', 1, -9, { zone: 2 }); G.spawnObstacle('fire', 0, -12, { zone: 2 });
      W.setMood('dark', 0.7); step(2.5); await snap('mood-dark-dragon'); W.setMood('normal'); step(2.5);
      hk.khan(6); for (const s of G.slots) G.clearSlot(s); G.spawnObstacle('high', 1, -9, { zone: 6 }); G.spawnObstacle('boulder', 0, -12, { zone: 6 });
      W.setMood('dark', 0.7); step(2.5); await snap('mood-dark-div'); W.setMood('normal'); step(2.5);
    }
    // ---------- 7. debris burst
    { hk.khan(0); for (const s of G.slots) G.clearSlot(s); W.gate.visible = false;
      hk.cam(3.5, 3.2, 2.5, 0, 1, -4, 50); step(0.05);
      W.burst({ x: 0, y: 1.2, z: -4 }, 24, '#c8b090'); step(0.22);
      out.burst = { live: W.dData.filter((d) => d.life > 0).length, visible: W.debris.visible, inScene: W.debris.parent === G.scene, puffs: W.puffs.filter((q) => q.s.visible).length, state: G.state, speed: G.speed };
      await snap('burst', true); hk.camOff(); }
    // ---------- 8. zone crossfade (khan 1 → khan 4, mid-blend and settled)
    W.gate.visible = true;
    { hk.khan(0); step(0.5); freeSpeed = true; G.speed = 14; G.khan = 3; W.setZone(3, false); step(1.6); await snap('crossfade-1to4-mid'); step(3); await snap('crossfade-1to4-end'); freeSpeed = false; G.speed = 0; }
    // ---------- 9. menu
    G.toMenu(); step(1); await snap('menu');
    out.world = { ROAD_W: W.ROAD_W, decoTypes: W.types ? W.types() : null };
  } catch (e) { out.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : String(e))); }
  console.error = origErr;
  return JSON.stringify(out);
})()
