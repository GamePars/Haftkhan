// Menu / meta screens screenshots (software WebGL). Run via hk_harness.py --shots-dir (portrait 390×844 or --w 844 --h 390).
(async () => {
  const G = game, U = UI; const shots = []; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // finish finite CSS animations (entrance states) so a capture never depends on the software renderer's frame rate
  const settle = () => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* infinite animations cannot finish */ } });
  // the game loop keeps rendering in software GL (seconds per frame on a loaded box): keep a handle and silence it,
  // rendering on demand only for the shots where the live scene is visible behind the UI
  const renderScene = G.renderer.render.bind(G.renderer); G.renderer.render = () => {};
  const SCENE = new Set(['00-splash', '01-daily', '02-home-fresh', '03-profile', '04-mode', '05-home-progress', '08-blessing', '09-blessing-midrun', '22-home-xl', '23-toast']);
  const snap = async (name) => { if (SCENE.has(name)) renderScene(G.scene, G.camera); settle(); await wait(120); await window.__snap(name); shots.push(name); };
  const hide = (id) => document.getElementById(id).classList.add('hidden');
  const step = (sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { G.t += 1 / 60; G.update(1 / 60); } };
  localStorage.removeItem('hk_save'); G.store.load(); U.refreshMeta();
  // splash (re-shown on purpose so it can be captured after the harness wait)
  U.el['boot-splash'].classList.remove('hidden', 'out'); renderScene(G.scene, G.camera); await snap('00-splash'); U._booted = false; U.bootDone(); await wait(400);
  await snap('01-daily'); document.getElementById('btn-daily-close')?.click();
  for (let i = 0; i < 6; i++) step(0.5); // let the showcase camera settle
  await snap('02-home-fresh');
  U.showProfile(); await snap('03-profile'); U.closeSheets(); U.showScreen('menu');
  document.getElementById('btn-start').click(); await snap('04-mode'); document.getElementById('btn-mode-close').click();
  G.store.update((s) => { s.campaign.cleared = [true, true, true, false, false, false, false]; s.campaign.unlocked = 4; s.wallet.coins = 1250; s.wallet.gems = 7; s.records.best = 12345; s.records.khanBest = 4; s.records.victories = 2; s.records.bestDist = 2210; s.records.totalCoins = 3300; s.rakhsh.bond = 2; s.rakhsh.xp = 70; s.codex = [true, true, true, true, false, false, false]; s.treasure = ['relic_lion', 'relic_spring', 'relic_dragon']; });
  U.refreshMeta(); await snap('05-home-progress');
  U.openMap(); await snap('06-map'); document.querySelector('.map-tile[data-khan="5"]').click(); await snap('07-map-locked'); U.showScreen('menu');
  G.startRun('campaign', 0); await snap('08-blessing'); G.cancelBlessing();
  G.startRun('endless', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6; G.graceT = 1e9; step(1); G.blessings = ['keen_eye', 'divine_guard']; G.offerMidRunBlessing();
  await snap('09-blessing-midrun'); G.selectBlessing(G.blessingOffer[0]);
  G.pause(); await snap('10-pause'); G.resume();
  G.livesLeft = 99; G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.spawnDist = 1e6;
  for (let z = 0; z < 7; z++) { G.startKhan = z; G.khan = -1; G.zoneDist = 400 - 150 + 1; G.encounterDone = false; step(0.3); }
  G.won = true; G.completed = true; G.khan = 6; G.boss = null; G.state = 'running'; G.actions = { jumps: 14, ducks: 9, dodges: 22, counters: 5, perfects: 41 }; G.combo.best = 12; G.finalizeRun();
  await wait(700); await snap('11-results-won');
  G.startRun('campaign', 0); G.selectBlessing(G.blessingOffer[0]); G.guardCharges = 0; G.freeRevives = 0; G.livesLeft = 0; G.graceT = 0; // deterministic: no guard blessing / extra life absorbs the hit
  step(1); G.deathCause = 'dragon'; G.die(); step(2.5);
  await wait(700); await snap('12-results-failed');
  // rich results with the optional summary.feed[] (deferred unlocks)
  U.over({ score: 4321, best: 12345, coins: 38, dist: 1240, newBest: false, cause: 'witch', tip: 'توهم سایه ندارد و بنفش می‌تپد؛ از میان همان یکی بگذر.', khan: 4, mode: 'campaign', bestCombo: 7, actions: { jumps: 21, ducks: 6, dodges: 14, counters: 3, perfects: 27 }, blessings: ['پناه ایزدی'], cleared: [true, true, true, false, false, false, false], next: { kind: 'mission', text: 'سفرنامه: ۵۰ سکه در یک سفر جمع کنید' },
    feed: [{ icon: 'mission', text: 'مأموریت کامل شد: ۴۰ بار بپرید', tag: '+۱۰۰ سکه' }, { icon: 'achievement', text: 'دستاورد: تاخت بلند', tag: '+۱ گوهر' }, { icon: 'codex', text: 'کارت تازه در شاهنامه‌نامه: چشمهٔ جادو' }, { icon: 'bond', text: 'پیوند رستم و رخش: سطح ۳' }],
    done: [{ def: { text: '۴۰ بار بپرید', reward: 100 } }], achievements: [{ name: 'تاخت بلند', gems: 1 }] });
  await wait(700); await snap('13-results-feed');
  U.over({ reviveOnly: true, canRevive: true, cause: 'timeout', khan: 2 }); await snap('14-revive');
  G.toMenu(); U.refreshMeta();
  G.store.update((s) => { ['lion', 'mirage', 'dragon', 'witch', 'olad', 'arjang', 'div'].forEach((k) => { s.bestiary[k] = true; }); s.achievements = { a_first: true, a_1000: true, a_boss_lion: true }; });
  U.openMeta('codex'); await snap('15-codex'); document.querySelector('#meta-body [data-card="3"]').click(); await snap('16-codex-detail');
  U.openMeta('codex'); document.querySelector('#meta-body [data-tab="chars"]').click(); await snap('17-chars');
  document.querySelector('#meta-body [data-tab="beasts"]').click(); await snap('18-bestiary');
  document.querySelector('#meta-body [data-tab="treasure"]').click(); await snap('19-treasure'); hide('screen-meta');
  for (const k of ['settings', 'rakhsh', 'upgrades', 'missions', 'shop', 'leaderboard', 'account']) { U.openMeta(k); await wait(150); await snap('20-' + k); hide('screen-meta'); }
  const s = G.store.data.settings; s.textScale = 1.3; U.applyAccessibility(); U.openMeta('settings'); await snap('21-settings-xl'); hide('screen-meta');
  U.showScreen('menu'); U.refreshMeta(); await snap('22-home-xl'); s.textScale = 1; U.applyAccessibility(); U.refreshMeta();
  U.toast('جایزهٔ روزانه: ۵۰ سکه'); await snap('23-toast');
  U.showScreen('menu'); U.refreshMeta();
  return JSON.stringify({ shots });
})()
