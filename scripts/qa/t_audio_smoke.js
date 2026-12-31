// Online smoke of the audio wiring in the real game (real AudioContext, no offline render):
// menu music on the first gesture, run scene per khan, boss part with the trial, UI cues, return to the menu suite.
(() => {
  const R = { errors: [], checks: [] }; const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok }); if (!ok) R.errors.push('CHECK FAILED: ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); };
  const oe = console.error; console.error = (...a) => { const m = a.map(String).join(' '); if (!m.includes('501')) R.errors.push('console.error: ' + m.slice(0, 200)); };
  const G = game, A = G.audio; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const step = (sec, fn) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (fn) fn(); G.t += 1 / 60; G.update(1 / 60); } };
  return (async () => {
    try {
      document.getElementById('btn-daily-close')?.click();
      localStorage.removeItem('hk_save'); G.store.load(); G.toMenu();
      check('audio: nothing plays before a gesture', A.playing === false && A.layers.length === 0, { playing: A.playing, layers: A.layers.length });
      document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(300);
      check('audio: menu music starts on the first gesture', A.playing === true && A.scene === 'menu' && A.layers.length === 1 && !A.boss, { playing: A.playing, scene: A.scene, layers: A.layers.length });
      check('audio: context is running after the gesture', A.ctx && A.ctx.state === 'running', A.ctx && A.ctx.state);
      check('audio: the menu scheduler produced notes', A.stats.notes > 0, A.stats.notes);
      const n0 = A.stats.notes;
      G.startRun('campaign', 0); check('audio: still the menu suite while a blessing is chosen', A.scene === 'menu' && A.layers.length === 1);
      G.selectBlessing(G.blessingOffer[0]); await wait(150);
      check('audio: run scene with the khan 0 suite after the blessing', A.scene === 'run' && A.zone === 0 && A.layers.length >= 2 && A.layers.some((L) => L.fading), { scene: A.scene, zone: A.zone, layers: A.layers.length, fading: A.layers.filter((L) => L.fading).length });
      check('audio: the suite is seeded by the run', A.seed === G.runSeed, { seed: A.seed, run: G.runSeed });
      G.spawnDist = 1e6; G.powerDist = 1e6; step(3);
      G.encounterDone = false; G.zoneDist = 400 - 150 + 1; step(3, () => { G.graceT = 1e9; });
      check('audio: boss part is on during the trial', !!G.boss && A.boss === true, { boss: !!G.boss, audioBoss: A.boss });
      const bossLvl = A._bossLevel(); check('audio: boss part level rises with intensity', bossLvl > 0.4, bossLvl);
      G.winEncounter(); check('audio: boss part is off after the win', A.boss === false);
      G.khan = 3; G.zoneDist = 0; G.encounterDone = false;
      R.khan3 = { before: { zone: A.zone, scene: A.scene, playing: A.playing, ctx: !!A.ctx, state: A.ctx && A.ctx.state, layers: A.layers.map((L) => L.zone + (L.fading ? 'f' : '')) } };
      G.enterKhan(); R.khan3.afterSwap = A.layers.map((L) => L.zone + (L.fading ? 'f' : '')); await wait(100); R.khan3.afterWait = A.layers.map((L) => L.zone + (L.fading ? 'f' : ''));
      check('audio: a new khan crossfades to its own suite', A.zone === 3 && R.khan3.afterSwap.length >= 2, { zone: A.zone, layers: R.khan3.afterSwap }); // judged at the swap: fades run on audio time, which jumps when software GL stalls the page
      await wait(2700); // the crossfade runs on audio time
      check('audio: the previous khan layer is disposed after the crossfade', A.layers.length === 1, A.layers.length);
      const before = A.stats.notes, errBefore = R.errors.length; A.ui('tab'); A.ui('open'); A.play('click'); A.play('coin'); await wait(200);
      check('audio: UI cues and SFX play without errors', R.errors.length === errBefore, R.errors.slice(errBefore));
      G.pause(); check('audio: paused → context suspended or ducked', A._userPaused === true); step(0.5);
      const t0 = A.now(); step(1); check('audio: time does not advance while suspended', A.now() - t0 < 0.05, A.now() - t0);
      G.resume(); await wait(150); check('audio: resumed', A._userPaused === false && A.ctx.state === 'running');
      G.toMenu(); await wait(150);
      check('audio: back to the menu suite, boss part off', A.scene === 'menu' && A.boss === false && A.playing === true, { scene: A.scene, boss: A.boss });
      await wait(2700); check('audio: single menu layer after the scene crossfade', A.layers.length === 1, A.layers.length);
      const st = A.MUSIC_STYLES; check('audio: music styles are exposed for the settings UI', Array.isArray(st) && ['random', 'epic', 'calm'].every((id) => st.some((o) => o.id === id)), st.map((o) => o.id));
      A.setMusicStyle('calm'); await wait(100); check('audio: music style switch crossfades', A.style === 'calm' && A.settings.musicStyle === 'calm', { style: A.style, settings: A.settings.musicStyle }); A.setMusicStyle('random');
      A.stopMusic(); await wait(100); check('audio: stopMusic winds down', A.playing === false);
      A.setScene('menu'); A.startMusic(); await wait(100); check('audio: music restarts cleanly', A.playing === true && A.layers.length >= 1);
      R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass; R.info = { notes: A.stats.notes, layers: A.layers.length };
      return JSON.stringify(R);
    } catch (e) { R.errors.push('EXCEPTION: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e))); R.pass = R.checks.filter((c) => c.ok).length; R.fail = R.checks.length - R.pass; return JSON.stringify(R); }
  })();
})()
