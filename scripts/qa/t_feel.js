// The action chain on the dragon counter (the owner's bug: "tap the middle of the screen and nothing observable happens").
// Asserts every link: hero wind-up → bolt spawned → impact burst → damage popup → HP bar drains → hit-stop → shake;
// then the miss path (expired window → red ring + miss cue). Screenshots at each link. Run via hk_harness.py --shots-dir.
(async () => {
  const G = game; const R = { errors: [], checks: [], shots: [], frames: [] };
  const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok, extra }); if (!ok) R.errors.push('CHECK FAILED: ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); };
  const oe = console.error; console.error = (...a) => { const m = a.map(String).join(' '); if (!m.includes('501')) R.errors.push(m.slice(0, 300)); };
  window.addEventListener('error', (e) => R.errors.push('window: ' + e.message));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const tag = innerWidth > innerHeight ? 'land' : 'port';
  const snap = async (name) => { try { G.renderer.render(G.scene, G.camera); } catch (e) { R.errors.push('render ' + name + ': ' + String(e.message).slice(0, 200)); } await wait(60); await window.__snap(name); R.shots.push(name); };
  // hold the real rAF loop: only our steps advance the game, so frame-exact assertions and screenshots stay deterministic
  const realUpdate = G.update.bind(G); let manual = false; G.update = (dt) => { if (manual) realUpdate(dt); };
  const step = (n) => { manual = true; for (let i = 0; i < n; i++) { G.t += 1 / 60; realUpdate(1 / 60); } manual = false; };
  const popups = () => [...document.querySelectorAll('#hud-popups .pop.on')].map((d) => d.textContent);
  const hpWidth = () => { const seg = document.querySelector('#boss-hp i.now b'); return seg ? seg.style.width : null; };
  const bot = () => { // stay out of the attacked lanes, tap windows late enough to be observable (we drive the tap ourselves)
    const solid = G.slots.filter((s) => s.active && !s.ghost && !s.timed && !s.hitPlayer && s.kind === 'full' && s.z > -30 && s.z < 2);
    if (solid.some((s) => s.lane === G.lane)) { const alt = [0, 1, 2].filter((l) => l !== G.lane && !solid.some((s) => s.lane === l)); const t = alt.sort((a, b) => Math.abs(a - G.lane) - Math.abs(b - G.lane))[0]; if (t !== undefined) { if (t < G.lane) G.left(); else G.right(); } }
  };
  document.getElementById('btn-daily-close')?.click();
  localStorage.removeItem('hk_save'); G.store.load();
  try {
    G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.livesLeft = 99; G.freeRevives = 99; G.spawnDist = 1e6; G.powerDist = 1e6;
    G.startKhan = 2; G.khan = -1; G.encounterDone = false; G.zoneDist = G.trialAt(2) + 1; step(18); G.closeChoice(); G.graceT = 0;
    check('feel: dragon trial is active', G.boss?.id === 'dragon', G.boss?.id);
    // ---- ride through phases 0–1 with the bot, then stop at the first counter window
    let t = 0; while (t < 60 && G.boss && G.boss.phaseIndex < 2 && G.state === 'running') { if (G.windowPrompt) G.tap(); bot(); step(1); t += 1 / 60; }
    check('feel: the counter phase is reached by play', G.boss?.phaseIndex === 2, G.boss?.phaseIndex);
    // ---- link 0: the window opens (weak point glows, prompt ring shows, HP bar = 5/8)
    let guard = 0; while (t < 90 && !G.windowPrompt && G.state === 'running' && G.boss) { bot(); step(1); t += 1 / 60; guard++; }
    const hpBefore = hpWidth();
    check('feel: a counter window opens after a clean dive pass', !!G.windowPrompt, { windowPrompt: G.windowPrompt });
    check('feel: the weak-point marker is visible while the window is live', G.actors.dragon.weak?.visible === true, G.actors.dragon.weak?.visible);
    check('feel: the prompt ring is on screen with its label', document.getElementById('nb-prompt').classList.contains('on') && document.querySelector('#nb-prompt .pr-label').textContent.includes('بزن'));
    await snap('feel-' + tag + '-1-window');
    // ---- link 1: tap → Rostam winds up (no instant progress)
    const p0 = G.boss.progress; G.tap();
    check('feel: the tap starts the action chain (wind-up), not an instant success', G.feel.chain?.kind === 'mace' && G.boss.progress === p0 && G.windowPrompt === null, { chain: G.feel.chain?.kind, progress: G.boss.progress });
    // step into the wind-up (the first-window coach card slows time, so step by condition, not by frames)
    let w = 0; while (w < 40 && G.feel.chain && !G.feel.chain.launched && G.feel.chain.t < 0.11) { step(1); w++; }
    check('feel: the hero is in the wind-up pose (mace drawn back)', G.feel.chain && !G.feel.chain.launched, { t: G.feel.chain?.t, frames: w });
    await snap('feel-' + tag + '-2-windup');
    // ---- link 2: the bolt flies from the hand to the shoulder
    w = 0; while (w < 40 && !G.fx.bolts.some((b) => b.active)) { step(1); w++; }
    const bolt = G.fx.bolts.find((b) => b.active);
    check('feel: a glowing bolt is in flight from the hero toward the weak point', !!bolt && bolt.group.visible, { active: G.fx.bolts.filter((b) => b.active).length, chain: G.feel.chain && { t: G.feel.chain.t, launched: G.feel.chain.launched, impacted: G.feel.chain.impacted, kind: G.feel.chain.kind }, chains: G.feel.chains, impacts: G.feel.impacts, state: G.state, slowT: G.slowT, boss: !!G.boss, w });
    const k0 = bolt ? bolt.t / bolt.dur : -1; step(3); const k1 = bolt ? bolt.t / bolt.dur : -1;
    check('feel: the bolt travels (progress advances) toward the shoulder', k1 > k0 && k1 <= 1, { k0, k1, to: bolt && [bolt.to.x.toFixed(2), bolt.to.y.toFixed(2), bolt.to.z.toFixed(2)] });
    await snap('feel-' + tag + '-3-flight');
    // ---- link 3: impact — burst, flash, ring, popup, HP drains, hit-stop, shake, dragon flinch
    const bursts0 = G.world.bursts || 0; const origBurst = G.world.burst.bind(G.world); let bursts = 0; G.world.burst = (p, n, c) => { bursts++; return origBurst(p, n, c); };
    let f = 0; while (f < 30 && !(G.feel.chain && G.feel.chain.impacted)) { step(1); f++; }
    const hitStop = G.feel.hitStop, shake = G.shake, dragonHit = G.actors.dragon.hitT; step(1); const scale = G.feel.scale; // the time scale applies from the next frame on
    check('feel: the impact fires a debris burst, a flash and a ring at the weak point', bursts >= 1 && G.fx.rings.some((r) => r.active) && G.fx.flashes.some((x) => x.active), { bursts, rings: G.fx.rings.filter((r) => r.active).length, flashes: G.fx.flashes.filter((x) => x.active).length });
    check('feel: hit-stop engages (75 ms at 12 % time)', hitStop > 0 && scale < 0.2, { hitStop, scale });
    check('feel: moderate camera shake is requested (settings.shake on, no reduced motion)', shake > 0 && shake < 0.5, shake);
    check('feel: the dragon flinches (hit shake + knock-back)', dragonHit > 0, dragonHit);
    check('feel: a floating Persian damage popup «−۱» appears', popups().some((x) => x.includes('۱')), popups());
    await snap('feel-' + tag + '-4-impact');
    step(2); check('feel: the boss HP bar segment drained after the strike', parseFloat(hpWidth()) < parseFloat(hpBefore), { before: hpBefore, after: hpWidth() });
    check('feel: the strike counted as progress with a timing grade', G.boss.progress === p0 + 1 && Object.values(G.gradeCounts).some((n) => n > 0), { progress: G.boss.progress, grades: G.gradeCounts });
    G.world.burst = origBurst;
    // ---- hit-stop decays and the world resumes at full speed
    step(8); check('feel: time scale returns to 1 after the hit-stop', G.feel.scale === 1 && G.feel.hitStop === 0, { scale: G.feel.scale, hitStop: G.feel.hitStop });
    // ---- the miss path: let the next window expire
    while (t < 120 && G.boss && !G.windowPrompt && G.state === 'running') { bot(); step(1); t += 1 / 60; }
    if (G.windowPrompt) {
      const missBefore = G.gradeCounts.miss; G.boss.windows.counter = 0.02; step(3);
      check('feel: an expired window closes red (visible miss) and counts as a miss', document.getElementById('nb-prompt').classList.contains('miss') && G.gradeCounts.miss === missBefore + 1 && G.windowPrompt === null, { miss: G.gradeCounts.miss });
      await snap('feel-' + tag + '-5-miss');
      check('feel: the weak point hides when the window is gone', G.actors.dragon.weak?.visible === false);
    } else R.errors.push('no second window for the miss path');
    // ---- finish the fight for the victory shots
    while (t < 160 && G.state === 'running' && (G.boss || G.finisher)) { if (G.windowPrompt) G.tap(); bot(); step(1); t += 1 / 60; if (G.finisher && G.finisher.t > 1.0 && !R.finShot) { R.finShot = true; await snap('feel-' + tag + '-6-finisher'); } }
    step(60);
    check('feel: the dragon is defeated and the khan completes', G.run.bosses[2] === 1 && G.encounterDone === true, { bosses: G.run.bosses, done: G.encounterDone });
    await snap('feel-' + tag + '-7-victory');
    G.toMenu();
  } catch (e) { R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e))); }
  R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass;
  return JSON.stringify(R);
})()
