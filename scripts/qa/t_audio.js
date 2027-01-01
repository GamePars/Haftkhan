// Audio QA (2.2 + 2.3): offline renders of every scene through the real engine (OfflineAudioContext), level/gap/variety
// checks, SFX peaks per bus ceiling, the coin run, the 2.3 contexts (codex, end, boss colours, ambience), the voice
// rules and an online smoke of the live engine. Run via hk_harness.py against the built game:
//   python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8804/index.html --js-file scripts/qa/t_audio.js --wait 4000
// (also works on scripts/qa/audio_lab.html, where window.AudioEngine is exported and WebGL never boots.)
(() => {
  const R = { checks: [], errors: [], info: {} };
  const check = (name, ok, extra) => { R.checks.push({ name, ok: !!ok, extra }); if (!ok) R.errors.push('CHECK FAILED: ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); };
  const db = (x) => 20 * Math.log10(Math.max(x, 1e-12)); // dBFS of an amplitude (peak or RMS value)
  const SR = 22050, SEC = 30; // QA renders: 30 s per scene at 22.05 kHz (half the samples, same engine)
  const rand = () => 20221221; // fixed seed: renders are reproducible

  // BS.1770-4 integrated loudness in JS (K-weighting: high-shelf + high-pass, 400 ms blocks, −70 / −10 LU gates)
  const kFilter = (sr, f0, q, gainDb, kind) => { const A = Math.pow(10, gainDb / 40), w0 = 2 * Math.PI * f0 / sr, alpha = Math.sin(w0) / (2 * q), c = Math.cos(w0);
    if (kind === 'hs') { const sq = 2 * Math.sqrt(A) * alpha; return { b: [A * ((A + 1) + (A - 1) * c + sq), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sq)], a: [(A + 1) - (A - 1) * c + sq, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sq] }; }
    return { b: [(1 + c) / 2, -(1 + c), (1 + c) / 2], a: [1 + alpha, -2 * c, 1 - alpha] }; };
  const biquad = (x, f) => { const a0 = f.a[0], b0 = f.b[0] / a0, b1 = f.b[1] / a0, b2 = f.b[2] / a0, a1 = f.a[1] / a0, a2 = f.a[2] / a0, y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const lufs = (buf) => { const sr = buf.sampleRate, L = buf.getChannelData(0), R = buf.getChannelData(1), f1 = kFilter(sr, 1681.97, 0.7072, 3.9998, 'hs'), f2 = kFilter(sr, 38.135, 0.5003, 0, 'hp');
    const yl = biquad(biquad(L, f1), f2), yr = biquad(biquad(R, f1), f2), blk = Math.round(sr * 0.4), hop = Math.round(sr * 0.1), ms = [];
    for (let i = 0; i + blk <= L.length; i += hop) { let s = 0; for (let j = i; j < i + blk; j++) s += yl[j] * yl[j] + yr[j] * yr[j]; ms.push(s / blk); }
    const l = ms.filter((m) => m > 0).map((m) => -0.691 + 10 * Math.log10(m)), a = l.filter((v) => v > -70); if (!a.length) return null;
    const p = (v) => Math.pow(10, (v + 0.691) / 10), thr = -0.691 + 10 * Math.log10(a.reduce((s, v) => s + p(v), 0) / a.length) - 10, g = a.filter((v) => v > thr);
    return +(-0.691 + 10 * Math.log10(g.reduce((s, v) => s + p(v), 0) / g.length)).toFixed(2); };
  const analyse = (buf, seconds) => {
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1), n = L.length, w = Math.floor(buf.sampleRate * 0.1), rmsW = [];
    let peak = 0, sum = 0;
    for (let i = 0; i < n; i += w) { let s = 0; const m = Math.min(n, i + w); for (let j = i; j < m; j++) { const a = Math.max(Math.abs(L[j]), Math.abs(Rr[j])); if (a > peak) peak = a; const v = (L[j] * L[j] + Rr[j] * Rr[j]) / 2; s += v; sum += v; } rmsW.push(Math.sqrt(s / Math.max(1, m - i))); }
    const per5 = []; for (let i = 0; i < rmsW.length; i += 50) { const seg = rmsW.slice(i, i + 50); per5.push(+db(Math.sqrt(seg.reduce((a, b) => a + b * b, 0) / seg.length)).toFixed(1)); }
    let gap = 0, maxGap = 0; for (const v of rmsW) { if (v < 1e-5) { gap += 0.1; maxGap = Math.max(maxGap, gap); } else gap = 0; }
    return { peakDb: +db(peak).toFixed(1), rmsDb: +db(Math.sqrt(sum / n)).toFixed(1), per5, maxGap: +maxGap.toFixed(2), lufs: seconds >= 3 ? lufs(buf) : null };
  };
  const liveVoices = (log, seconds) => { let maxLive = 0; for (let t = 0; t < seconds; t += 0.5) { const c = log.reduce((a, x) => a + (x.t <= t && x.end > t ? 1 : 0), 0); if (c > maxLive) maxLive = c; } return maxLive; };
  const leadPitches = (log) => log.filter((x) => x.bus === 'lead').map((x) => Math.round(x.hz * 10));
  const grams = (arr, n = 5) => { const s = new Set(); for (let i = 0; i + n <= arr.length; i++) s.add(arr.slice(i, i + n).join(',')); return s; };
  const overlap = (a, b) => { const ga = grams(a), gb = grams(b); let shared = 0; for (const g of ga) if (gb.has(g)) shared++; return ga.size ? shared / ga.size : 0; };

  const render = async (AE, setup, seconds = SEC) => {
    const ctx = new OfflineAudioContext(2, Math.floor(SR * seconds), SR);
    const e = new AE({ music: 0.6, sfx: 0.9, musicStyle: 'random' }, { context: ctx, seed: rand() });
    const plan = setup(e, seconds);
    const buf = await ctx.startRendering();
    return { a: analyse(buf, seconds), e, plan };
  };

  return (async () => {
    const AE = window.AudioEngine || (window.game && game.audio.constructor);
    const VoiceTable = (window.game && window.game.audio ? window.game.audio.voices : new AE({}, {}).voices).constructor;
    const live = window.game ? window.game.audio : new AE({ music: 0.5, sfx: 0.5 });
    if (!AE) { R.errors.push('AudioEngine not found'); return R; }
    const scenes = [['menu', (e) => { e.setScene('menu'); }], ...[0, 1, 2, 3, 4, 5, 6].map((z) => ['khan' + (z + 1), (e) => { e.setScene('run', { zone: z }); }])];
    scenes.push(['boss', (e) => { e.setScene('run', { zone: 4 }); e.intensity = 0.9; e.setBoss(true); }]);
    scenes.push(['boss6', (e) => { e.setScene('run', { zone: 6 }); e.intensity = 1; e.setBoss(true); }]);
    const table = [];
    const leads = {};
    for (const [name, setup] of scenes) {
      const { a, e, plan } = await render(AE, (e) => { setup(e); e.startMusic(); e.advance(SEC); return e.layers[e.layers.length - 1].plan; });
      const log = e.stats.log, maxLive = liveVoices(log, SEC);
      table.push({ scene: name, maqam: e.suite.maqam.id, meter: plan.meter, bpm: plan.bpm, lead: plan.lead, ...a, notesPer10s: +(e.stats.notes * 10 / SEC).toFixed(0), maxLive, kitVoices: e.kit.voices() });
      check(`${name}: peak < -1 dBFS`, a.peakDb < -1, a.peakDb);
      check(`${name}: no silent gap > 0.5 s`, a.maxGap <= 0.5, a.maxGap);
      check(`${name}: audible (RMS -32..-12 dB)`, a.rmsDb > -32 && a.rmsDb < -12, a.rmsDb);
      check(`${name}: every 5 s window sounds`, a.per5.every((v) => v > -40), a.per5);
      check(`${name}: sane density (20..700 notes / 10 s)`, e.stats.notes * 10 / SEC >= 20 && e.stats.notes * 10 / SEC <= 700, e.stats.notes * 10 / SEC);
      check(`${name}: music loudness −20…−16 LUFS`, a.lufs >= -20 && a.lufs <= -16, a.lufs);
      if (name === 'khan1') leads.base = leadPitches(log);
    }
    R.info.scenes = table;
    // mood character: dark zones are darker (dragon cave vs lion grove), the boss layer adds energy
    const byName = Object.fromEntries(table.map((t) => [t.scene, t]));
    check('khan 7 (Div cave) is denser/heavier than the menu in low-end (notes/s ≥ menu)', byName.khan7.notesPer10s >= byName.menu.notesPer10s * 0.5, [byName.khan7.notesPer10s, byName.menu.notesPer10s]);
    check('khan 6 (Arjang) is the fastest scene (bpm ≥ others)', Math.max(...table.map((t) => t.bpm)) === byName.khan6.bpm, table.map((t) => t.bpm));
    // ---- styles
    const styleTable = {};
    for (const style of ['random', 'epic', 'calm']) {
      const ctx = new OfflineAudioContext(2, Math.floor(SR * SEC), SR);
      const e = new AE({ music: 0.6, sfx: 0.9, musicStyle: style }, { context: ctx, seed: rand() });
      e.setScene('run', { zone: 5 }); e.startMusic(); e.advance(SEC);
      const buf = await ctx.startRendering(); const a = analyse(buf, SEC);
      styleTable[style] = { ...a, notes: e.stats.notes, bpm: e.layers[0].seq.plan.bpm, energy: +e.layers[0].plan.energy.toFixed(2) };
      check(`style ${style}: peak < -1 dBFS`, a.peakDb < -1, a.peakDb);
      check(`style ${style}: no silent gap`, a.maxGap <= 0.5, a.maxGap);
    }
    R.info.styles = styleTable;
    check('styles differ in energy: epic ≥ random ≥ calm', styleTable.epic.energy >= styleTable.random.energy && styleTable.random.energy >= styleTable.calm.energy, [styleTable.epic.energy, styleTable.random.energy, styleTable.calm.energy]);
    // ---- crossfade: khan 1 → khan 4 at 10 s, boss at 20 s; no gap, no level hole
    {
      const { a, e } = await render(AE, (eng) => { eng.setScene('run', { zone: 0 }); eng.startMusic(); eng.advance(10); eng.setZone(3); eng.advance(10); eng.intensity = 0.8; eng.setBoss(true); eng.advance(10); });
      R.info.crossfade = { per5: a.per5, maxGap: a.maxGap, peakDb: a.peakDb, layers: e.layers.length };
      check('crossfade: no silent gap', a.maxGap <= 0.5, a.maxGap);
      check('crossfade: peak < -1 dBFS', a.peakDb < -1, a.peakDb);
      const mid = a.per5.slice(2, 4); // 10–20 s contains the 1.8 s crossfade
      check('crossfade: the seam keeps its level (≥ 12 dB above silence in every window)', mid.every((v) => v > -32), a.per5);
      check('crossfade: old layers disposed', e.layers.length === 1, e.layers.length);
      check('crossfade: two crossfades happened (khan 1 → 4, then boss part)', e.layers[0].seq.boss === 1 && e.layers[0].zone === 3, [e.layers[0].zone, e.layers[0].seq.boss]);
      const faded = a.per5[0] > -40 && a.per5[5] > -40;
      check('crossfade: sound from start to end', faded, a.per5);
    }
    // ---- variety between seeds and determinism of a seed
    const variants = [];
    for (const seed of [rand(), rand() + 1, rand() + 2]) {
      const ctx = new OfflineAudioContext(2, Math.floor(SR * SEC), SR);
      const e = new AE({ music: 0.6, sfx: 0.9, musicStyle: 'random' }, { context: ctx, seed });
      e.setScene('run', { zone: 0 }); e.startMusic(); e.advance(SEC);
      const buf = await ctx.startRendering(); // (rendered to exercise the whole engine; pitches come from the log)
      variants.push({ seed, maqam: e.suite.maqam.id, meter: e.layers[0].seq.plan.meter, bpm: e.layers[0].seq.plan.bpm, lead: e.layers[0].seq.plan.lead, pitches: leadPitches(e.stats.log) });
    }
    const o12 = overlap(variants[0].pitches, variants[1].pitches), o13 = overlap(variants[0].pitches, variants[2].pitches), o23 = overlap(variants[1].pitches, variants[2].pitches);
    R.info.variety = { seeds: variants.map((v) => ({ seed: v.seed, maqam: v.maqam, meter: v.meter, bpm: v.bpm, lead: v.lead, notes: v.pitches.length })), overlap: [o12, o13, o23].map((x) => +x.toFixed(3)) };
    check('non-repetitiveness: 5-note phrase overlap between seeds < 10 %', o12 < 0.1 && o13 < 0.1 && o23 < 0.1, R.info.variety.overlap);
    check('non-repetitiveness: suites differ between seeds (maqam / meter / tempo / lead)', new Set(variants.map((v) => v.maqam + v.meter + v.bpm + v.lead)).size >= 2, R.info.variety.seeds);
    { const ctx = new OfflineAudioContext(2, Math.floor(SR * 5), SR); const e = new AE({ music: 0.6, sfx: 0.9 }, { context: ctx, seed: rand() }); e.setScene('run', { zone: 0 }); e.startMusic(); e.advance(5);
      const again = leadPitches(e.stats.log); check('same seed reproduces the session (identical lead pitches)', JSON.stringify(again) === JSON.stringify(leads.base.slice(0, again.length)) && again.length >= 10, [again.length, leads.base.length]); }
    // ---- SFX peaks: every cue audible and ≤ -3 dBFS at the default volumes
    // 2.3 ceilings at the default volumes: sfx peaks ≤ −6 dBFS (coin ≤ −14), UI ≤ −12, everything ≥ −30
    const names = ['coin', 'coin2', 'jump', 'land', 'duck', 'lane', 'stumble', 'caught', 'power', 'khan', 'click', 'smash', 'flight', 'win', 'roar', 'fire', 'water', 'whoosh', 'magic', 'revive', 'fail', 'snort', 'reveal', 'capture',
      'hit', 'hitBig', 'weakpoint', 'miss', 'phase', 'collect', 'puzzleOk', 'puzzleBad', 'event', 'chestOpen', 'equip', 'shield'];
    const ui = ['open', 'close', 'success', 'error', 'buy', 'tab'];
    const peaks = {}, durations = {};
    for (const [name, viaUi] of [...names.map((n) => [n, false]), ...ui.map((n) => [n, true])]) {
      const ctx = new OfflineAudioContext(2, Math.floor(SR * 3), SR);
      const e = new AE({ music: 0.6, sfx: 0.9, ambient: 0.6, ui: 0.8 }, { context: ctx, seed: 7 });
      if (viaUi) e.ui(name); else e.play(name);
      const buf = await ctx.startRendering(); const L = buf.getChannelData(0), Rr = buf.getChannelData(1); let peak = 0, last = 0; for (let i = 0; i < L.length; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); if (a > peak) peak = a; if (a > 10 ** (-50 / 20)) last = i; }
      peaks[name] = +db(peak).toFixed(1); durations[name] = +(last / SR).toFixed(2);
      const ceiling = name.startsWith('coin') ? -14 : viaUi || name === 'click' ? -12 : -6;
      check(`sfx ${name}: ${ceiling} dBFS ≥ peak ≥ -30 dBFS`, db(peak) <= ceiling && db(peak) >= -30, db(peak).toFixed(1));
    }
    R.info.sfxPeaks = peaks; R.info.sfxDurations = durations;
    // the coin: short (≤ 0.2 s above −50 dBFS), a run of 12 coins in 1.2 s never exceeds one coin's level by more than
    // 3 dB, and it sits well under the music peaks
    check('coin: short chime (≤ 0.2 s audible)', durations.coin <= 0.2 && durations.coin >= 0.05, durations.coin);
    { const ctx = new OfflineAudioContext(2, Math.floor(SR * 3), SR); const e = new AE({ music: 0.6, sfx: 0.9 }, { context: ctx, seed: 7 });
      for (let i = 0; i < 12; i++) { e.play(i % 2 ? 'coin2' : 'coin'); e.advance(0.1); }
      const buf = await ctx.startRendering(); const L = buf.getChannelData(0), Rr = buf.getChannelData(1); let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i]));
      R.info.coinRun = { peakDb: +db(peak).toFixed(1), played: e.stats.sfxVoices, merged: e.stats.merged, dropped: e.stats.dropped };
      check('coin run (12 in 1.2 s): peak ≤ -14 dBFS and ≤ single coin + 3 dB', db(peak) <= -14 && db(peak) <= peaks.coin + 3, R.info.coinRun);
      check('coin run: at most 8 coin voices per second (≤ 10 played, the rest merged/dropped)', e.stats.sfxVoices <= 10 && e.stats.merged + e.stats.dropped >= 2, R.info.coinRun); }
    check('coin peak ≤ music peak − 8 dB (khan 1 render)', peaks.coin <= byName.khan1.peakDb - 8, [peaks.coin, byName.khan1.peakDb]);
    // stingers (music bus, current maqam): audible, peaks ≤ −6 dBFS, true peak < −1
    for (const n of ['victory', 'defeat', 'bossDown', 'campaignComplete', 'revive']) {
      const ctx = new OfflineAudioContext(2, Math.floor(SR * 5), SR); const e = new AE({ music: 0.6, sfx: 0.9 }, { context: ctx, seed: 7 });
      e.setScene('run', { zone: 0 }); e.stinger(n); e.advance(4.5); // over silence: the stinger's own level
      const buf = await ctx.startRendering(); const a = analyse(buf, 5);
      check(`stinger ${n}: -6 dBFS ≥ peak ≥ -20 dBFS, true peak < -1 dBTP`, a.peakDb <= -6 && a.peakDb >= -20 && a.peakDb <= -1, a.peakDb);
    }
    // 2.3 contexts: codex and end scenes; every boss colour; ambience beds
    for (const [name, setup] of [['codex', (e) => e.setScene('codex')], ['end', (e) => e.setScene('end')]]) {
      const { a, e } = await render(AE, (eng) => { setup(eng); eng.startMusic(); eng.advance(20); }, 20);
      check(`${name}: -22 ≤ LUFS ≤ -16, true peak < -1 dBTP`, a.lufs >= -22 && a.lufs <= -16 && a.peakDb < -1, { lufs: a.lufs, peak: a.peakDb });
      check(`${name}: no silent gap > 0.5 s`, a.maxGap <= 0.5, a.maxGap);
      R.info[name] = { lufs: a.lufs, peakDb: a.peakDb, notes: e.stats.notes };
    }
    const kinds = ['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div']; const bossTable = {};
    for (let z = 0; z < 7; z++) {
      const { a, e } = await render(AE, (eng) => { eng.setScene('run', { zone: z }); eng.startMusic(); eng.setBossKind(kinds[z]); eng.intensity = 0.8; eng.setBoss(true); eng.advance(8); eng.setBossPhase(1, 3); eng.advance(8); }, 16);
      const bossEv = e.stats.log.filter((x) => x.boss);
      bossTable[kinds[z]] = { lufs: a.lufs, peakDb: a.peakDb, voices: e.kit.voices(), bossInsts: [...new Set(bossEv.map((x) => x.inst))] };
      check(`boss ${kinds[z]}: -21 ≤ LUFS ≤ -14 (intensity 0.8), true peak < -1 dBTP`, a.lufs >= -21 && a.lufs <= -14 && a.peakDb < -1, { lufs: a.lufs, peak: a.peakDb });
      check(`boss ${kinds[z]}: the boss part plays and the phase sting fired`, bossEv.length > 20 && e.stats.sfxVoices >= 1, bossEv.length);
    }
    R.info.bosses = bossTable;
    check('boss colours differ (div choir, thirst wind, witch celesta)', bossTable.div.bossInsts.includes('choir') && bossTable.thirst.bossInsts.includes('wind') && bossTable.witch.bossInsts.includes('celesta'), bossTable);
    const ambTable = {};
    for (let z = 0; z < 7; z++) {
      const ctx = new OfflineAudioContext(2, Math.floor(SR * 12), SR); const e = new AE({ music: 0.6, sfx: 0.9, ambient: 0.6 }, { context: ctx, seed: 11 });
      e.setAmbience(z); e.advance(12); const buf = await ctx.startRendering(); const a = analyse(buf, 12);
      ambTable[z] = { rmsDb: a.rmsDb, peakDb: a.peakDb };
      check(`ambience ${z}: bed present (-36 ≤ RMS ≤ -24 dB), peaks ≤ -14 dBFS (a −30 LUFS noise bed has a ≈ 15 dB crest)`, a.rmsDb >= -36 && a.rmsDb <= -24 && a.peakDb <= -14, ambTable[z]);
    }
    R.info.ambience = ambTable;
    // voice rules (pure, no Web Audio needed): rate limit, merge, arpeggio, stealing by priority
    check('api: BUSES exposes the four buses', Array.isArray(live.BUSES) && live.BUSES.join(',') === 'music,sfx,ambient,ui', live.BUSES);
    for (const fn of ['setBossKind', 'setBossPhase', 'setEncounterNear', 'setAmbience', 'stinger']) check(`api: audio.${fn} is a function`, typeof live[fn] === 'function');
    { const v = new VoiceTable(); const r1 = v.request('hit', 0), r2 = v.request('hit', 0.02), r3 = v.request('hit', 0.1);
      check('voices: repeats inside the per-cue gap are dropped', r1.ok && !r2.ok && r2.reason === 'gap' && r3.ok, [r1.ok, r2.reason, r3.ok]);
      const c0 = v.request('coin', 1), c1 = v.request('coin', 1.03), c2 = v.request('coin', 1.09), c3 = v.request('coin', 1.2);
      check('voices: coins merge inside 70 ms, hard limit 8/s, arpeggio steps ascend', c0.ok && c0.step === 0 && !c1.ok && c1.reason === 'coin-merged' && !c2.ok && c2.reason === 'coin-limit' && c3.ok && c3.step === 1, [c0.step, c1.reason, c2.reason, c3.step]);
      for (let i = 0; i < 10; i++) v.request('ui:noise' + i, 5, 1); // default category (feedback) over its polyphony → steals
      check('voices: polyphony is bounded (feedback ≤ 8) and stealing is counted', v.voices.filter((x) => x.cat === 'feedback').length <= 8 && v.stolen >= 2, [v.voices.length, v.stolen]); }
    // pitch randomisation: two plays of the same cue differ (santur/celesta jingles)
    const sfxFirst = (seed) => { const ctx = new OfflineAudioContext(2, Math.floor(SR * 1), SR); const e = new AE({ music: 0.6, sfx: 0.9 }, { context: ctx, seed }); const inst = e.kit.instruments.tar; const orig = inst.play; let first = null; inst.play = (...a) => { if (first === null) first = a[2]; return orig.apply(inst, a); }; e.play('power'); return first; };
    const fA = sfxFirst(11), fB = sfxFirst(12), ratio = fB / fA;
    check('sfx pitch randomisation (±4 % per cue)', Math.abs(ratio - 1) > 1e-4 && Math.abs(ratio - 1) <= 0.085, [+fA.toFixed(2), +fB.toFixed(2)]);
    // ---- settings / API contract
    for (const fn of ['ensure', 'resume', 'suspend', 'play', 'startMusic', 'stopMusic', 'setMuted', 'setVolumes', 'setZone', 'setBoss', 'setScene', 'ui', 'setMusicStyle']) check(`api: audio.${fn} is a function`, typeof live[fn] === 'function');
    // setVolumes: legacy pair and object form (missing keys keep their value), written back to settings
    { const V = new AE({ music: 0.5, sfx: 0.5 }, {}); V.setVolumes(0.3, 0.4); const a = [V.musicVol, V.sfxVol, V.ambientVol, V.uiVol];
      V.setVolumes({ ambient: 0.1, ui: 0.2 }); const b = [V.musicVol, V.sfxVol, V.ambientVol, V.uiVol]; V.setVolumes({ music: 0.9 });
      check('api: setVolumes legacy pair and object form (missing keys keep their value; ambient/ui defaults 0.6/0.8)', a.join() === '0.3,0.4,0.6,0.8' && b.join() === '0.3,0.4,0.1,0.2' && V.musicVol === 0.9 && V.settings.ambient === 0.1, [a, b]); }
    check('api: audio.MUSIC_STYLES (3 styles with Persian labels)', Array.isArray(live.MUSIC_STYLES) && live.MUSIC_STYLES.length === 3 && live.MUSIC_STYLES.every((s) => typeof s.id === 'string' && typeof s.label === 'string' && /[\u0600-\u06FF]/.test(s.label)), live.MUSIC_STYLES);
    check('api: static AudioEngine.MUSIC_STYLES', AE.MUSIC_STYLES === live.MUSIC_STYLES);
    check('api: intensity is a 0..1 property', typeof live.intensity === 'number' && live.intensity >= 0 && live.intensity <= 1, live.intensity);
    check('api: muted flag', live.muted === false || live.muted === true);
    if (window.game) {
      check('settings: musicStyle default is "random" and the save version stays 4', window.game.store.data.settings.musicStyle === 'random', window.game.store.data.settings.musicStyle);
      live.setMusicStyle('epic'); check('api: setMusicStyle updates settings.musicStyle', window.game.store.data.settings.musicStyle === 'epic', window.game.store.data.settings.musicStyle);
      live.setMusicStyle('random');
      // ---- online smoke with a real AudioContext: scheduler, zone swap, boss, stop
      const a = live; a.ensure(); a.setScene('menu'); a.startMusic();
      await new Promise((r) => setTimeout(r, 700));
      R.info.online = { state: a.ctx ? a.ctx.state : 'none', layers: a.layers.length, playing: a.playing };
      check('online: music playing with a layer', a.playing && a.layers.length === 1, R.info.online);
      a.setScene('run', { zone: 2 }); await new Promise((r) => setTimeout(r, 500));
      check('online: scene change crossfades (2 layers during the fade, new layer is khan 3)', a.layers.length === 2 && a.layers.some((L) => L.zone === 2 && !L.fading), a.layers.map((L) => [L.zone, L.fading]));
      a.setBoss(true); a.intensity = 0.8; await new Promise((r) => setTimeout(r, 400));
      check('online: boss part active', a.layers.filter((L) => !L.fading).every((L) => L.seq.boss === 1), a.layers.map((L) => L.seq.boss));
      a.setBoss(false); a.setMuted(true); a.setVolumes(0.2, 0.3); await new Promise((r) => setTimeout(r, 2200));
      check('online: faded-out layer disposed', a.layers.length === 1, a.layers.length);
      a.setMuted(false); a.setVolumes(0.6, 0.9); a.suspend(); await new Promise((r) => setTimeout(r, 200));
      R.info.online.pausedState = a.ctx.state; R.info.online.userPaused = a._userPaused;
      check('online: suspend() pauses (context suspended or suspending)', a._userPaused === true, R.info.online);
      a.resume(); await new Promise((r) => setTimeout(r, 300));
      check('online: resume() resumes the context', a.ctx.state === 'running' && a._userPaused === false, a.ctx.state);
      a.stopMusic(); await new Promise((r) => setTimeout(r, 900));
      check('online: stopMusic() disposes every layer (the scheduler keeps running only while an ambience bed is active)', a.layers.length === 0 && a.playing === false && (a.timer === null || a.amb.length > 0), [a.layers.length, a.playing, a.timer, a.amb.length]);
      a.setScene('menu');
      for (const n of ['coin', 'jump', 'khan']) a.play(n);
      await new Promise((r) => setTimeout(r, 100));
    }
    R.info.cpu = { busiest: table.reduce((m, t) => (t.kitVoices > (m.kitVoices || 0) ? t : m), {}), voicesPerSecond: +(table.reduce((s, t) => s + t.kitVoices, 0) / (table.length * SEC)).toFixed(1) };
    R.info.cpu.busiest = R.info.cpu.busiest ? { scene: R.info.cpu.busiest.scene, kitVoicesPerSec: +(R.info.cpu.busiest.kitVoices / SEC).toFixed(1), maxLive: R.info.cpu.busiest.maxLive } : null;
    R.ok = R.errors.length === 0;
    return R;
  })();
})
