import test from 'node:test';
import assert from 'node:assert/strict';
// Pure-logic modules of the generative audio engine (no Web Audio needed) + the engine class contract in node.
import { createRng, hashSeed, randomSeed, clamp } from '../src/core/audio/rng.js';
import { MAQAMS, degCents, degHz, noteLabel, findMaqam } from '../src/core/audio/maqam.js';
import { METERS, METER_IDS, DRUM_PATTERNS, parsePattern, figuresFor, arpFigures, barDur, secPer16, beatStarts, BASS_LOOPS, CHORD_TYPES, addFill } from '../src/core/audio/rhythm.js';
import { Melody } from '../src/core/audio/phrase.js';
import { MUSIC_STYLES, STYLE_IDS, normalizeStyle, makeSuite, zonePlan, ZONE_MOODS, MENU_MOOD, CODEX_MOOD, END_MOOD, bossPlan, BOSS_KINDS, BOSS_MOODS, SCENE_ZONE } from '../src/core/audio/suites.js';
import { MusicLayer, padChord, sectionOf, REST_TYPES } from '../src/core/audio/sequencer.js';
import { makeImpulse } from '../src/core/audio/reverb.js';
import { AudioEngine } from '../src/core/audio.js';
import { DEFAULT_SAVE, SAVE_VERSION } from '../src/core/storage.js';
import { VoiceTable, CATEGORY, CoinArp, CUE_RULES, POLYPHONY } from '../src/core/audio/voices.js';
import { AmbienceGen, AMBIENCE, MAX_EVENTS_PER_SEC } from '../src/core/audio/ambience.js';
import fs from 'node:fs';
import { SFX_NAMES, UI_NAMES, STINGER_NAMES, CUE_PEAK, COIN_LEVEL } from '../src/core/audio/sfx.js';
import { BUSES, MIX, ZONE_TRIM, SCENES } from '../src/core/audio.js';

test('seeded rng: a seed reproduces its stream, forks are independent', () => {
  const a = createRng(42), b = createRng(42), c = createRng(43);
  const sa = [a(), a(), a()], sb = [b(), b(), b()], sc = [c(), c(), c()];
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every((x) => x >= 0 && x < 1));
  const f1 = createRng(7).fork('melody'), f2 = createRng(7).fork('drums');
  assert.notEqual(f1(), f2());
  assert.equal(hashSeed('x', 1), hashSeed('x', 1));
  assert.notEqual(hashSeed('x', 1), hashSeed('x', 2));
  const r = createRng(5); let w = 0; for (let i = 0; i < 4000; i++) w += r.weighted([1, 3]);
  assert.ok(w / 4000 > 0.65 && w / 4000 < 0.85, 'weighted picks follow the weights (mean index 0.75)');
  assert.ok(randomSeed() >= 0 && randomSeed() <= 0xffffffff);
  assert.equal(clamp(5, 0, 1), 1);
});

test('maqam degrees wrap over the octave and keep the quarter-tone steps', () => {
  for (const m of MAQAMS) {
    assert.equal(m.cents.length, 7, m.id);
    assert.equal(m.cents[0], 0, m.id);
    assert.equal(degCents(m, 7), 1200, `${m.id}: degree 7 is the octave`);
    assert.equal(degCents(m, 14), 2400);
    assert.equal(degCents(m, -1), m.cents[6] - 1200, 'negative degrees wrap down');
    assert.ok(Math.abs(degHz(m, 220, 7) / 220 - 2) < 1e-9, 'octave doubles the frequency');
    assert.ok(m.cents.every((c, i) => i === 0 || c > m.cents[i - 1]), `${m.id} ascends`);
  }
  assert.equal(findMaqam('shur').cents[1], 150, 'Shur: half-flat (koron) second');
  assert.equal(findMaqam('segah').cents[4], 700, 'Segah: half-flat tonic and a true fifth');
  assert.equal(findMaqam('chahargah').cents[2], 400, 'Chahargah: Hijaz tetrachord (Eb, F#)');
  assert.equal(findMaqam('isfahan').cents[6], 1100, 'Esfahan: leading seventh');
  assert.equal(findMaqam('nope').id, 'shur', 'unknown id falls back to Shur');
  assert.equal(noteLabel(findMaqam('mahur'), 261.63, 7), 'C5');
  assert.match(noteLabel(findMaqam('shur'), 293.66, 1), /^(Eb4\+50|E4-50)$/, 'Shur second = E half-flat');
});

test('rhythm cycles: patterns fit their meters, figures fill their pulses', () => {
  for (const id of METER_IDS) {
    const m = METERS[id];
    assert.equal(m.beats.reduce((a, b) => a + b, 0), m.units, `${id} pulses sum to the bar`);
    const starts = beatStarts(m);
    assert.equal(starts[0], 0);
    assert.equal(barDur(m, 60), m.units * secPer16(m, 60));
    for (const kind in DRUM_PATTERNS) {
      const pats = DRUM_PATTERNS[kind][id];
      assert.ok(pats && pats.length, `${kind} has ${id}`);
      for (const str of pats) { const ev = parsePattern(str, m); assert.equal(str.length, m.units); assert.ok(ev.length > 0); }
    }
  }
  assert.throws(() => parsePattern('D.T', METERS['6/8']));
  // every tombak pattern starts with a heavy stroke on the downbeat
  for (const id of METER_IDS) for (const str of DRUM_PATTERNS.tombak[id]) assert.equal(str[0], 'D', `${id} downbeat`);
  const r = createRng(3);
  for (const id of ['6/8', '7/8', '4/4', '2/4', '10/8', '3/4', '5/8']) {
    const m = METERS[id];
    for (let k = 0; k < 40; k++) {
      const figs = figuresFor(r, m, 0, m.units, 0.5, 0.5);
      assert.equal(figs.reduce((a, b) => a + b, 0), m.units, `${id} figures fill the bar`);
      const half = figuresFor(r, m, 0, m.units / 2, 0.9, 0.2);
      assert.equal(half.reduce((a, b) => a + b, 0), m.units / 2);
      const arp = arpFigures(r, m.beats[0], 0.8);
      assert.equal(arp.reduce((a, b) => a + b, 0), m.beats[0]);
    }
  }
  assert.equal(addFill(r, [], METERS['6/8'], 0).length, 0);
  assert.ok(addFill(r, [], METERS['6/8'], 1).length > 0);
  for (const l of BASS_LOOPS) assert.equal(l.length, 4);
  for (const c of CHORD_TYPES) assert.equal(c[0], 0);
});

test('styles and settings: three music styles, random by default, save schema unchanged', () => {
  assert.deepEqual(STYLE_IDS, ['random', 'epic', 'calm']);
  assert.deepEqual(MUSIC_STYLES.map((s) => s.id), STYLE_IDS);
  assert.equal(MUSIC_STYLES[0].label, 'تصادفی — هر سفر یک سوئیت تازه');
  assert.equal(MUSIC_STYLES[1].label, 'حماسی');
  assert.equal(MUSIC_STYLES[2].label, 'آرام');
  assert.equal(normalizeStyle('epic'), 'epic');
  assert.equal(normalizeStyle('whatever'), 'random');
  assert.equal(SAVE_VERSION, 4);
  assert.equal(DEFAULT_SAVE().settings.musicStyle, 'random');
  assert.equal(DEFAULT_SAVE().settings.music, 0.6);
  assert.equal(DEFAULT_SAVE().settings.sfx, 0.9);
  assert.equal(ZONE_MOODS.length, 7);
  assert.deepEqual(ZONE_MOODS.map((z) => z.id), ['lion', 'desert', 'dragon', 'witch', 'olad', 'arjang', 'div']);
  assert.equal(MENU_MOOD.id, 'menu');
  assert.ok(MENU_MOOD.energy < 0.5 && MENU_MOOD.drums[0].level < 0.3, 'the menu is calm');
  assert.equal(DEFAULT_SAVE().settings.ambient, 0.6); assert.equal(DEFAULT_SAVE().settings.ui, 0.8, '2.3 audio defaults (additive)');
  assert.equal(CODEX_MOOD.id, 'codex'); assert.deepEqual(CODEX_MOOD.drums, [], 'the codex has no drums'); assert.equal(CODEX_MOOD.bass, 0);
  assert.equal(END_MOOD.id, 'end'); assert.deepEqual(BOSS_KINDS, ['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div']);
  for (const z of [0, 1, 2, 3, 4, 5, 6]) assert.ok(ZONE_MOODS[z].drums.some((d) => d.kind === 'hoof') && ZONE_MOODS[z].drums.filter((d) => d.kind !== 'hoof').every((d) => d.level <= 0.5), `zone ${z}: canter bed + soft ride percussion`);
  assert.ok(BOSS_MOODS.thirst.dry < 0.5 && BOSS_MOODS.thirst.wind > 0, 'thirst: dry with wind'); assert.ok(BOSS_MOODS.witch.celesta > 0.4 && BOSS_MOODS.witch.timpani === 0, 'witch: eerie, no timpani'); assert.ok(BOSS_MOODS.div.choir > 0.3, 'div: dark choir');
  assert.deepEqual(SCENE_ZONE, { menu: -1, codex: -2, end: -3 });
});

test('suites: reproducible from a seed, every zone gets a valid plan in its tempo range', () => {
  const rngA = createRng(99), rngB = createRng(99);
  for (const style of STYLE_IDS) {
    const sa = makeSuite(rngA, style, 0), sb = makeSuite(rngB, style, 0);
    assert.deepEqual(sa, sb, `suite reproducible (${style})`);
    assert.equal(sa.style, style);
    assert.ok(MAQAMS.includes(sa.maqam));
    for (let z = -3; z < 7; z++) {
      const plan = zonePlan(sa, z, createRng(1));
      const mood = z === -2 ? CODEX_MOOD : z === -3 ? END_MOOD : z < 0 ? MENU_MOOD : ZONE_MOODS[z];
      assert.ok(METER_IDS.includes(plan.meter), `zone ${z} meter`);
      assert.ok(mood.meters.includes(plan.meter));
      assert.ok(plan.bpm >= mood.bpm[0] * 0.9 && plan.bpm <= mood.bpm[1] * 1.2, `zone ${z} bpm ${plan.bpm}`);
      assert.ok(mood.lead.includes(plan.lead), `zone ${z} lead`);
      assert.ok(plan.energy >= 0 && plan.energy <= 1);
      assert.ok(plan.levels.lead > 0);
    }
    const bp = bossPlan(sa);
    assert.ok(bp.tempo > 1 && bp.drums.length === 2 && bp.braam > 0);
  }
  const stylesSeen = new Set([makeSuite(createRng(1), 'random', 0).maqam.id, makeSuite(createRng(2), 'random', 0).maqam.id, makeSuite(createRng(3), 'random', 0).maqam.id, makeSuite(createRng(4), 'random', 0).maqam.id]);
  assert.ok(stylesSeen.size >= 2, 'different seeds pick different maqams');
});

test('phrase grammar: notes stay in range, every phrase closes on the centre', () => {
  for (const m of MAQAMS) {
    for (const zone of [ZONE_MOODS[0], ZONE_MOODS[1], ZONE_MOODS[5], MENU_MOOD]) {
      const rng = createRng(hashSeed(m.id, zone.id));
      const mel = new Melody(rng, m, { ist: zone.ist, rangeLow: zone.rangeLow, rangeHigh: zone.rangeHigh, density: zone.density, energy: zone.energy, lilt: zone.lilt, orn: zone.orn, rest: zone.rest });
      const meter = METERS['6/8'], sec16 = secPer16(meter, 80);
      const ist = m.ist + zone.ist, lo = ist - zone.rangeLow, hi = ist + zone.rangeHigh;
      let phrases = 0, lastDeg = null;
      for (let bar = 0; bar < 60; bar++) {
        const notes = mel.bar(meter, sec16, {});
        for (const n of notes) {
          assert.ok(n.deg >= lo - 1 && n.deg <= hi + 1, `${m.id} ${zone.id} degree ${n.deg} in [${lo},${hi}]`);
          assert.ok(n.u >= 0 && n.u < meter.units && n.d >= 1 && n.u + n.d <= meter.units, 'note inside the bar');
          assert.ok(n.vel > 0.2 && n.vel <= 1, 'velocity range');
        }
        if (mel.cellIdx >= mel.plan.length) { // the phrase is complete: its last sounding note must be the centre
          phrases++;
          assert.equal(notes[notes.length - 1].deg, ist, `${m.id} ${zone.id}: the phrase closes on the centre (${ist}), got ${notes[notes.length - 1].deg}`);
        }
        if (notes.length) lastDeg = notes[notes.length - 1].deg;
      }
      assert.ok(phrases >= 10, `several phrases generated (${phrases})`);
      assert.ok(mel.log.length > 80, 'notes generated');
      const ornaments = new Set(mel.log.map((n) => n.orn));
      assert.ok(ornaments.has('trill') || ornaments.has('trillS') || ornaments.has('tahrir') || ornaments.has('slide') || ornaments.has('vib'), 'ornaments occur');
    }
  }
});

test('sequencer: events are ordered inside their bars, deterministic, boss part on demand', () => {
  const suite = makeSuite(createRng(2024), 'random', 3);
  for (const z of [0, 1, 2, 3, 4, 5, 6]) {
    const plan = zonePlan(suite, z, createRng(11));
    const L = new MusicLayer(plan, suite, createRng(5), { t0: 1 });
    const meter = L.meter, barLen = barDur(meter, plan.bpm);
    let t = 1, evs = [];
    for (let k = 0; k < 120; k++) { t += 0.25; evs.push(...L.advance(t)); }
    assert.ok(evs.length > 60, `zone ${z}: events emitted (${evs.length})`);
    for (let i = 1; i < evs.length; i++) assert.ok(evs[i].t >= evs[i - 1].t - 1e-9, 'sorted by time');
    for (const ev of evs) { assert.ok(ev.t >= 0.99 && ev.t <= t + 1e-9, `within the scheduled window (${ev.t}, ${ev.inst})`); assert.ok(ev.inst && ev.bus); }
    for (const bus of ['lead', 'accomp', 'drums']) assert.ok(evs.some((e) => e.bus === bus), `zone ${z} has ${bus} events`);
    assert.ok(!evs.some((e) => e.boss), 'no boss events before setBoss');
    // lead notes of bar n fall inside bar n
    const lead = evs.filter((e) => e.bus === 'lead');
    for (const ev of lead) { const k = Math.floor((ev.t - 1) / barLen + 1e-6); assert.ok(ev.t >= 1 + k * barLen - 0.02 && ev.t < 1 + (k + 1) * barLen, `lead note at ${ev.t} inside bar ${k}`); }
    // drums: a heavy stroke at the start of every bar that has drums (the roadmap's break sections drop the drums entirely)
    const drums = evs.filter((e) => e.bus === 'drums' && (e.opts.stroke === 'dom' || e.opts.stroke === 'timpani'));
    const drumBars = new Set(evs.filter((e) => e.bus === 'drums').map((e) => Math.floor((e.t - 1) / barLen + 1e-6)));
    for (const b of drumBars) if (1 + b * barLen < t - 0.02) assert.ok(drums.some((e) => Math.abs(e.t - (1 + b * barLen)) < 0.02), `heavy stroke on bar ${b}`);
    assert.ok(drumBars.size >= 6 && drumBars.size < 30, `some bars drop the drums for a break (${drumBars.size} of 30 bars keep them)`);
    // determinism: the same seed replays the same lead
    const L2 = new MusicLayer(zonePlan(suite, z, createRng(11)), suite, createRng(5), { t0: 1 });
    const lead2 = []; let t2 = 1; for (let k = 0; k < 20; k++) { t2 += 0.25; lead2.push(...L2.advance(t2).filter((e) => e.bus === 'lead')); }
    assert.deepEqual(lead2.map((e) => [e.t.toFixed(4), e.hz.toFixed(2)]), lead.slice(0, lead2.length).map((e) => [e.t.toFixed(4), e.hz.toFixed(2)]));
  }
  // boss part and tempo change at the bar boundary
  const plan = zonePlan(suite, 4, createRng(11)); const L = new MusicLayer(plan, suite, createRng(5), { t0: 0 });
  L.advance(1); L.setBossKind('olad'); L.setBoss(1); L.setBpm(plan.bpm * 1.06);
  const evs = []; let t = 1; for (let k = 0; k < 40; k++) { t += 0.25; evs.push(...L.advance(t)); }
  assert.ok(evs.some((e) => e.boss && e.inst === 'davul'), 'boss drums');
  assert.ok(evs.some((e) => e.boss && e.inst === 'braam'), 'boss braam');
  assert.ok(evs.some((e) => e.boss && e.inst === 'horn'), 'boss horn stabs');
  assert.ok(Math.abs(L.sec16 - secPer16(L.meter, Math.round(plan.bpm * 1.06))) < 1e-9 || L.bpm === plan.bpm * 1.06, 'tempo applied');
  const before = L.barDur; L.setBoss(0); L.setBpm(plan.bpm);
  L.advance(t + barDur(L.meter, plan.bpm) * 3);
  assert.ok(Math.abs(L.barDur - barDur(L.meter, plan.bpm)) < 1e-9, 'tempo back at the next bar');
  // rebase drops pending events and continues with a fresh bar
  const pending = L.pending.length; L.rebase(1000); assert.equal(L.pending.length, 0); assert.ok(pending >= 0);
  const next = L.advance(1000.5); assert.ok(next.length > 0 && next[0].t >= 1000);
  // pads use only consonant degrees
  for (const m of MAQAMS) for (let b = 0; b < 7; b++) { const pc = padChord(m, b); assert.equal(pc[0], b, 'the pad is built on the bass degree'); for (const d of pc.slice(1)) { const c = ((degCents(m, d) % 1200) + 1200) % 1200; assert.ok([0, 300, 400, 500, 700, 900].some((p) => Math.abs(c - p) <= 25), `${m.id} pad degree ${d} consonant (${c})`); } }
  assert.deepEqual(padChord(findMaqam('segah'), 0), [0, 4, 7], 'Segah pads are open fifths (its other degrees are quarter tones)');
  // boss colours and phases (2.3): the dragon colour adds a low ostinato and horn calls; phases escalate the tempo
  for (const kind of BOSS_KINDS) { const bp = bossPlan(suite, kind); assert.equal(bp.kind, kind); assert.equal(bp.drums.length, 2, `${kind}: two drum kits`); assert.ok(bp.braam > 0 && bp.tempo >= 1); }
  assert.equal(bossPlan(suite, 'nope').kind, 'lion', 'unknown colour → lion'); assert.equal(bossPlan(suite, 3).kind, 'witch', 'a khan index selects the colour');
  L.setBossKind('dragon'); L.setBoss(1); L.setBossPhase(1); L.setBpm(plan.bpm * 1.08 * 1.03);
  const col = L.advance(2000).filter((e) => e.boss); let tt = 2000; for (let k = 0; k < 8; k++) { tt += 0.25; col.push(...L.advance(tt).filter((e) => e.boss)); }
  assert.ok(col.some((e) => e.inst === 'horn') && col.some((e) => e.inst === 'bass'), 'dragon: low ostinato + horn'); assert.equal(L.bossPhase, 1);
  assert.ok(Math.abs(L.bpm - plan.bpm * 1.08 * 1.03) < 1e-6, 'phase tempo applied at the bar');
  assert.equal(sectionOf(0), 0); assert.equal(sectionOf(8), 1); assert.equal(sectionOf(16), 2); assert.equal(sectionOf(24), 3); assert.equal(sectionOf(32), 0);
});

test('non-repetitiveness: different seeds make different melodies, a long render never loops a phrase verbatim', () => {
  const suite = makeSuite(createRng(31), 'random', 0);
  const leadOf = (seed) => { const L = new MusicLayer(zonePlan(suite, 0, createRng(seed)), suite, createRng(seed), { t0: 0 }); const out = []; let t = 0; for (let k = 0; k < 120; k++) { t += 0.25; out.push(...L.advance(t).filter((e) => e.bus === 'lead').map((e) => Math.round(e.hz * 10))); } return out; };
  const a = leadOf(1), b = leadOf(2), c = leadOf(1);
  assert.deepEqual(a, c, 'same seed → same melody');
  // phrases are compared as melodic contours: runs of equal pitch (trill cells on the centre) are collapsed
  const contour = (arr) => arr.filter((x, i) => i === 0 || x !== arr[i - 1]);
  // contours of ≥ 3 distinct pitches: the grammar shares cadence and neighbour figures by design, so the bar is
  // "well below half", not zero (the 2.2 engine measures 0.25–0.43 with this metric over three minutes)
  const grams = (arr, n = 5) => { const c = contour(arr); const s = new Set(); for (let i = 0; i + n <= c.length; i++) { const g = c.slice(i, i + n); if (new Set(g).size >= 3) s.add(g.join(',')); } return s; };
  const ga = grams(a), gb = grams(b);
  let shared = 0; for (const g of ga) if (gb.has(g)) shared++;
  assert.ok(ga.size > 10 && shared / ga.size < 0.4, `5-note contour overlap between seeds ${(shared / ga.size).toFixed(3)} (${ga.size} fragments)`);
  // within one long render, exact 12-note sequences (≈ a bar) rarely repeat: variety over time
  const L = new MusicLayer(zonePlan(suite, 3, createRng(7)), suite, createRng(7), { t0: 0 }); const out = []; let t = 0;
  for (let k = 0; k < 400; k++) { t += 0.25; out.push(...L.advance(t).filter((e) => e.bus === 'lead').map((e) => Math.round(e.hz * 10))); }
  const g12 = grams(out, 8); const ct = contour(out); const unique = g12.size; const total = Math.max(1, ct.length - 7);
  assert.ok(unique / total > 0.6, `bars do not repeat verbatim (${(unique / total).toFixed(2)} distinct)`);
});

test('fatigue (2.3): over three minutes the ride breathes — rests, drum breaks, no verbatim repeat, gallop-friendly pulse', () => {
  for (const z of [0, 1, 3, 5, 6]) {
    const suite = makeSuite(createRng(77 + z), 'random', z);
    const plan = zonePlan(suite, z, createRng(5));
    const L = new MusicLayer(plan, suite, createRng(5 + z), { t0: 0 });
    const barLen = L.barDur, seconds = 180; let t = 0; const lead = [];
    while (t < seconds) { t += 0.25; for (const e of L.advance(t)) if (e.bus === 'lead') lead.push(Math.round(e.hz)); }
    const bars = L.bar, barOf = (x) => Math.floor((x - 1e-6) / barLen);
    const leadBars = new Set(L.log.filter((e) => e.bus === 'lead').map((e) => barOf(e.t))), drumBars = new Set(L.log.filter((e) => e.bus === 'drums').map((e) => barOf(e.t)));
    assert.ok(bars >= 40, `zone ${z}: ${bars} bars in three minutes`);
    assert.ok(leadBars.size / bars >= 0.6 && leadBars.size / bars <= 0.97, `zone ${z}: the lead sings in ${leadBars.size}/${bars} bars (present but with rests)`);
    assert.ok(drumBars.size / bars >= 0.45 && drumBars.size / bars <= 0.96, `zone ${z}: drums in ${drumBars.size}/${bars} bars (breaks exist)`);
    const types = new Set(L.roadmap.seq);
    assert.ok(types.size >= 3 && [...types].some((x) => REST_TYPES.includes(x)), `zone ${z}: varied sections ${[...types].join('')}`);
    // a section without any drum exists at least every six sections (≈ every 90 s): a real break, not just softer playing
    const sections = L.roadmap.seq; let last = -1, maxGap = 0;
    sections.forEach((ty, k) => { if (ty === 'C') { if (last >= 0) maxGap = Math.max(maxGap, k - last); last = k; } });
    assert.ok(last >= 0 && maxGap <= 8 && sections.length - 1 - last <= 8, `zone ${z}: drum breaks ${sections.join('')}`);
    const c = lead.filter((x, i) => i === 0 || x !== lead[i - 1]); const seen = new Set(); let distinct = 0, total = 0;
    for (let i = 0; i + 8 <= c.length; i++) { const g = c.slice(i, i + 8).join(','); total++; if (!seen.has(g)) { seen.add(g); distinct++; } }
    assert.ok(distinct / total > 0.6, `zone ${z}: ${(distinct / total).toFixed(2)} distinct 8-note contours`);
    const eighth = 1 / (2 * L.sec16); // the canter reference: eighth pulse ≈ 2.4–3.3 Hz on the riding khans
    if (z === 0 || z === 3) assert.ok(eighth >= 2.2 && eighth <= 3.6, `zone ${z}: eighth pulse ${eighth.toFixed(2)} Hz`);
  }
});

test('ambience generator: seeded, rate-limited (≤ 3 events/s), every khan has beds and one-shots', () => {
  for (let z = 0; z < 7; z++) {
    const g1 = new AmbienceGen(z, createRng(3)), g2 = new AmbienceGen(z, createRng(3));
    const run = (g) => { const out = []; let t = 0; for (let k = 0; k < 400; k++) { t += 0.25; out.push(...g.advance(t)); } return out; };
    const e1 = run(g1), e2 = run(g2);
    assert.deepEqual(e1.map((e) => [e.t, e.kind]), e2.map((e) => [e.t, e.kind]), `zone ${z}: reproducible`);
    assert.ok(e1.length >= 20 && e1.length <= 120, `zone ${z}: ${e1.length} one-shots in 100 s`);
    let maxInWindow = 0; for (const e of e1) maxInWindow = Math.max(maxInWindow, e1.filter((x) => x.t >= e.t && x.t < e.t + 1).length);
    assert.ok(maxInWindow <= MAX_EVENTS_PER_SEC, `zone ${z}: rate limit (${maxInWindow}/s)`);
    assert.ok(AMBIENCE[z].beds.length >= 1 && AMBIENCE[z].beds.length <= 3 && AMBIENCE[z].events.length >= 1, `zone ${z}: beds and events`);
    for (const e of e1) assert.ok(AMBIENCE[z].events.some(([k]) => k === e.kind) && e.vel > 0 && e.vel < 1.2);
  }
});

test('engine: graph nodes never shadow API methods (regression: a `this.ui` gain node silenced audio.ui())', () => {
  const src = fs.readFileSync(new URL('../src/core/audio.js', import.meta.url), 'utf8');
  for (const m of Object.getOwnPropertyNames(AudioEngine.prototype)) if (m !== 'constructor' && typeof AudioEngine.prototype[m] === 'function') assert.ok(!new RegExp(`this\\.${m}\\s*=`).test(src), `this.${m} = … in the engine would shadow the method`);
  const e = new AudioEngine({ music: 0.4, sfx: 0.5, ambient: 0.25, ui: 0.3 });
  assert.deepEqual(e.BUSES, ['music', 'sfx', 'ambient', 'ui']); assert.deepEqual(AudioEngine.BUSES, e.BUSES);
  assert.equal(e.ambientVol, 0.25); assert.equal(e.uiVol, 0.3, 'ambient/ui are read from settings');
  const d = new AudioEngine({}); assert.equal(d.ambientVol, 0.6); assert.equal(d.uiVol, 0.8, 'defaults when the keys are missing');
  e.setVolumes({ music: 0.1 }); assert.equal(e.sfxVol, 0.5); assert.equal(e.musicVol, 0.1); assert.equal(e.settings.ambient, 0.25, 'object form keeps the other values and writes back to settings');
  e.setVolumes(0.7, 0.2); assert.equal(e.ambientVol, 0.25); assert.equal(e.settings.music, 0.7, 'legacy form also persists');
  for (const fn of ['setBossKind', 'setBossPhase', 'setEncounterNear', 'setAmbience', 'stinger']) assert.equal(typeof e[fn], 'function', fn);
  assert.doesNotThrow(() => { e.setBossKind('dragon'); e.setBossPhase(2, 3); e.setEncounterNear(true); e.setEncounterNear(false); e.setAmbience(3); e.setAmbience(null); e.stinger('victory'); e.setScene('codex'); e.setScene('end'); e.play('hitBig'); e.play('nope'); e.stinger('nope'); });
  assert.equal(e.bossKind, 'dragon'); assert.equal(e.bossPhase, 1); assert.equal(e.scene, 'end'); assert.equal(e.encounterNear, false); assert.equal(e.ambZone, null);
  e.setScene('codex'); assert.equal(e.scene, 'codex'); e.setScene('bogus'); assert.equal(e.scene, 'codex', 'unknown scenes are ignored');
  // voice table: priorities, gaps, stealing, coin arpeggio
  const v = new VoiceTable(); const a1 = v.request('hit', 0), a2 = v.request('hit', 0.02), a3 = v.request('hit', 0.1);
  assert.ok(a1.ok && !a2.ok && a2.reason === 'gap' && a3.ok, 'repeats inside the per-cue gap are dropped');
  const c0 = v.request('coin', 1), c1 = v.request('coin', 1.03), c2 = v.request('coin', 1.09), c3 = v.request('coin', 1.2), c4 = v.request('coin', 1.4), c5 = v.request('coin', 1.6), c6 = v.request('coin', 1.8), c7 = v.request('coin', 2.0);
  assert.deepEqual([c0.step, c1.reason, c2.reason, c3.step, c4.step, c5.step, c6.step, c7.step], [0, 'coin-merged', 'coin-limit', 1, 2, 3, 0, 1], 'merge < 70 ms, limit 8/s, 4-step arpeggio');
  const s1 = v.request('coin', 5); assert.equal(s1.step, 0, 'the arpeggio resets after a pause');
  const T = new VoiceTable(); const kills = [];
  ['caught', 'roar', 'fire', 'khan', 'fail', 'event', 'win', 'smash'].forEach((n, i) => { const r = T.request(n, 100 + i * 0.01); T.arm(r.voice, () => kills.push(n)); }); // 8 long feedback voices sounding together
  const r9 = T.request('hit', 100.2); // the category is full: the lowest-priority / quietest feedback voice is stolen
  assert.ok(r9.ok && r9.stolen && kills.length === 1 && kills[0] === r9.stolen, `steals one (${r9 && r9.stolen}, kills ${kills})`);
  assert.equal(T.voices.filter((x) => x.cat === 'feedback').length, POLYPHONY.feedback, 'feedback polyphony stays bounded');
  const pick = ['magic', 'reveal', 'flight', 'power'].map((n, i) => T.request(n, 100.1 + i * 0.01)); // 4 sounding pickups at a lower priority
  const before2 = T.stolen; T.request('land', 100.2); T.request('jump', 100.25);
  assert.ok(T.stolen >= before2 && T.voices.filter((x) => x.cat === 'pickup').length === 4 && T.voices.every((x) => x.cat !== 'pickup' || !x.stolen), 'stealing inside feedback never touches the pickups');
  assert.equal(pick.filter((r) => r.ok).length, 4);
  const U = new VoiceTable(); for (let i = 0; i < 3; i++) U.request('coin', 10 + i); const before = U.stolen; for (let i = 0; i < 8; i++) U.request('click', 20 + i * 0.1);
  assert.equal(U.stolen, before, 'UI voices never steal pickups (higher category, own polyphony)');
  assert.equal(POLYPHONY.ambient, 4, 'ambient one-shots have their own small polyphony (the generator also caps them at 3/s)');
  assert.ok(CATEGORY.ui > CATEGORY.feedback && CATEGORY.feedback > CATEGORY.pickup && CATEGORY.pickup > CATEGORY.ambient, 'priority order');
});

test('mix spec invariants (2.3): every cue has a rule and a nominal peak, the coin is a pickup, buses and ceilings are declared', () => {

  assert.equal(SFX_NAMES.length, 36, '24 cues of 2.1/2.2 + 12 new');
  for (const n of SFX_NAMES) { assert.ok(CUE_RULES[n], `${n}: rule`); assert.ok(CUE_PEAK[n] > 0 && CUE_PEAK[n] <= 1, `${n}: nominal peak`); }
  for (const n of UI_NAMES) assert.equal(CUE_RULES[n].cat, 'ui', `${n}: ui category`);
  for (const n of STINGER_NAMES) assert.equal(CUE_RULES['stinger:' + n].cat, 'stinger', `${n}: stinger category`);
  assert.equal(CUE_RULES.coin.cat, 'pickup'); assert.equal(CUE_RULES.coin2.cat, 'pickup'); assert.ok(Math.abs(CUE_RULES.coin.gap - 0.125) < 1e-9, 'hard limit 8 coin voices/s');
  assert.ok(COIN_LEVEL < 0.5, 'the coin is quiet by construction');
  for (const heavy of ['roar', 'fire', 'smash', 'caught', 'hitBig']) assert.ok(CUE_RULES[heavy].duck, `${heavy} ducks the music`);
  for (const light of ['coin', 'coin2', 'click', 'tab', 'success', 'collect']) assert.ok(!CUE_RULES[light].duck, `${light} never ducks the music`);
  assert.ok(POLYPHONY.ui >= 4 && POLYPHONY.feedback >= 6 && POLYPHONY.pickup >= 4 && POLYPHONY.ambient <= 4 && POLYPHONY.total <= 24, 'polyphony bounds');
  assert.deepEqual(BUSES, ['music', 'sfx', 'ambient', 'ui']); assert.ok(MIX.duckDb <= 4 && MIX.ceiling < 1 && MIX.boss <= 0.7, 'duck depth, ceiling, boss trim');
  for (const z of [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6]) assert.ok(ZONE_TRIM[z] > 0, `trim for context ${z}`);
  assert.deepEqual(SCENES, ['menu', 'run', 'codex', 'end']);
});

test('reverb impulse: unit energy, decays, stereo', () => {
  const { left, right, sampleRate } = makeImpulse({ seconds: 2.8, decay: 2.6, sampleRate: 44100 });
  assert.equal(left.length, Math.floor(2.8 * 44100));
  const energy = (d) => { let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; return e; };
  assert.ok(Math.abs(energy(left) - 1) < 1e-3 && Math.abs(energy(right) - 1) < 1e-3, 'Σ h² = 1 per channel');
  const e1 = energy(left.subarray(0, 4410)), e2 = energy(left.subarray(left.length - 4410));
  assert.ok(e1 > e2 * 100, 'energy decays');
  assert.notDeepEqual(Array.from(left.subarray(900, 950)), Array.from(right.subarray(900, 950)), 'decorrelated channels');
  assert.ok(left.subarray(0, 790).every((x) => x === 0), 'pre-delay');
});

test('AudioEngine in node (no Web Audio): API contract, styles, safe before ensure()', () => {
  assert.deepEqual(AudioEngine.MUSIC_STYLES.map((s) => s.id), STYLE_IDS);
  const e = new AudioEngine({ music: 0.5, sfx: 0.8, musicStyle: 'calm' });
  for (const fn of ['ensure', 'resume', 'suspend', 'play', 'ui', 'startMusic', 'stopMusic', 'setMuted', 'setVolumes', 'setZone', 'setBoss', 'setScene', 'setMusicStyle']) assert.equal(typeof e[fn], 'function', fn);
  assert.equal(typeof Object.getOwnPropertyDescriptor(AudioEngine.prototype, 'intensity').set, 'function');
  assert.equal(e.ctx, null); assert.equal(e.playing, false); assert.equal(e.muted, false); assert.equal(e.intensity, 0);
  assert.equal(e.style, 'calm'); assert.deepEqual(e.MUSIC_STYLES, MUSIC_STYLES);
  assert.doesNotThrow(() => { e.play('coin'); e.ui('click'); e.startMusic(); e.stopMusic(); e.setZone(3); e.setBoss(true); e.setScene('run'); e.intensity = 0.7; e.setVolumes(0.2, 0.1); e.setMuted(true); e.resume(); e.suspend(); });
  assert.equal(e.zone, 3); assert.equal(e.boss, true); assert.equal(e.scene, 'run'); assert.equal(e.intensity, 0.7); assert.equal(e.muted, true);
  assert.equal(e.startMusic(), undefined);
  e.setScene('bogus'); assert.equal(e.scene, 'run');
});
