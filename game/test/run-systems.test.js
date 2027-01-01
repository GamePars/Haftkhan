import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createComboState, registerComboAction, tickCombo, rollBlessingOffer, getRakhshSkill, isRakhshSkillUnlocked, createSeededRandom,
  combineEffects, addBondXp, bondForXp, BOND_XP, BLESSINGS, RAKHSH_SKILLS,
} from '../src/game/run-systems.js';
import {
  ENCOUNTER_DEFS, BOSS_OBJECTIVES, createEncounter, currentPhase, encounterFraction, tickEncounter, progressEncounter, openWindow, consumeWindow,
  failEncounter, recordMistake, canCompleteEncounter,
} from '../src/game/boss-rules.js';
import { DIRECTORS, directorFor } from '../src/game/encounters.js';
import { Spawner } from '../src/game/spawner.js';

test('combo rewards varied clean actions and expires without further input', () => {
  const combo = createComboState();
  const first = registerComboAction(combo, 'jump');
  const second = registerComboAction(combo, 'duck');
  assert.ok(second.multiplier >= first.multiplier);
  assert.ok(second.points > 0);
  assert.equal(combo.best, 2);
  tickCombo(combo, 10);
  assert.equal(combo.count, 0);
});

test('blessing offers are deterministic, distinct and skip blessings already held', () => {
  const a = rollBlessingOffer(12345);
  const b = rollBlessingOffer(12345);
  assert.deepEqual(a, b);
  assert.equal(a.length, 3);
  assert.equal(new Set(a).size, 3);
  const excluded = rollBlessingOffer(12345, 3, a);
  assert.ok(excluded.every((id) => !a.includes(id)));
  assert.equal(excluded.length, 3);
  assert.equal(rollBlessingOffer(1, 3, BLESSINGS.map((x) => x.id)).length, 0);
});

test('blessings cover at least three categories and every id is unique', () => {
  const cats = new Set(BLESSINGS.map((b) => b.category));
  assert.ok(cats.size >= 3);
  assert.equal(new Set(BLESSINGS.map((b) => b.id)).size, BLESSINGS.length);
  assert.ok(BLESSINGS.every((b) => b.effect && typeof b.effect === 'object' && Object.keys(b.effect).length > 0));
});

test('effects merge: multipliers multiply, charges take the max, timers add', () => {
  const eff = combineEffects(get('treasure_path'), get('keen_eye'));
  const merged = combineEffects(get('divine_guard'), get('rakhsh_instinct'));
  assert.ok(Math.abs(eff.coinMultiplier - 1.15) < 1e-9);
  assert.equal(eff.guardCharges, 0);
  assert.equal(merged.guardCharges, 1);
  assert.ok(Math.abs((eff.warningSeconds + merged.warningSeconds) - (0.65 + 1.1)) < 1e-9);
  const both = combineEffects(get('divine_guard'), get('second_wind'));
  assert.equal(both.guardCharges, 1);
  function get(id) { return BLESSINGS.find((b) => b.id === id); }
});

test('Rakhsh skills unlock only at their bond thresholds and fall back safely', () => {
  assert.equal(isRakhshSkillUnlocked('warning', 0), true);
  assert.equal(isRakhshSkillUnlocked('ward', 1), false);
  assert.equal(isRakhshSkillUnlocked('ward', 2), true);
  assert.equal(getRakhshSkill('ward', 1).id, 'warning');
  assert.equal(getRakhshSkill('swift', 3).id, 'swift');
  assert.equal(getRakhshSkill('track', 4).id, 'track');
  assert.equal(getRakhshSkill('track', 3).id, 'warning');
  assert.equal(RAKHSH_SKILLS.length, 8);
  assert.equal(new Set(RAKHSH_SKILLS.map((s) => s.id)).size, 8);
  assert.equal(isRakhshSkillUnlocked('trail', 3), true); assert.equal(isRakhshSkillUnlocked('neigh', 3), false);
});

test('bond XP levels up monotonically and never decreases', () => {
  const r = { bond: 0, xp: 0 };
  assert.equal(addBondXp(r, 5), 0);
  assert.equal(addBondXp(r, 20), 1);
  assert.equal(r.bond, 1);
  assert.equal(addBondXp(r, -50), 0); // negative amounts are ignored
  assert.equal(r.bond, 1);
  assert.equal(addBondXp(r, 10000), 4);
  assert.equal(r.bond, 5);
  assert.equal(bondForXp(BOND_XP[5]), 5);
  // a legacy save with bond but no xp keeps its level
  const legacy = { bond: 3 };
  assert.equal(addBondXp(legacy, 1) >= 0, true);
  assert.ok(legacy.bond >= 3);
});

test('encounter definitions: seven khans, unique final events, valid phases and windows', () => {
  assert.equal(ENCOUNTER_DEFS.length, 7);
  assert.deepEqual(ENCOUNTER_DEFS.map((d) => d.zone), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(new Set(ENCOUNTER_DEFS.map((d) => d.phases[d.phases.length - 1].event)).size, 7);
  assert.equal(new Set(ENCOUNTER_DEFS.map((d) => d.id)).size, 7);
  assert.equal(new Set(ENCOUNTER_DEFS.map((d) => d.treasure)).size, 7);
  for (const d of ENCOUNTER_DEFS) {
    assert.ok(d.phases.length >= 1 && d.timeLimit > 0 && d.win.length > 0 && d.intro.length > 0);
    for (const p of d.phases) assert.ok(p.required >= 1 && p.label.length > 5 && p.event.length > 3);
    // every timed phase declares its window and every declared window is a known kind
    for (const p of d.phases) if (p.window) assert.ok(['counter', 'finale', 'aid', 'capture'].includes(p.window));
    assert.ok(DIRECTORS[d.id] && typeof DIRECTORS[d.id].update === 'function' && typeof DIRECTORS[d.id].start === 'function' && typeof DIRECTORS[d.id].onPass === 'function');
    assert.equal(directorFor(d.zone), DIRECTORS[d.id]);
  }
  assert.equal(BOSS_OBJECTIVES.length, 7);
});

test('an encounter cannot be won by time or by reaching a boundary — only by completing its phases', () => {
  const enc = createEncounter(2);
  assert.equal(enc.status, 'active');
  tickEncounter(enc, 30);
  assert.equal(enc.status, 'active');
  assert.equal(enc.progress, 0);
  assert.equal(canCompleteEncounter(enc), false);
});

test('phases advance in order; events of a later phase are rejected early', () => {
  const enc = createEncounter(2);
  assert.equal(currentPhase(enc).id, 'ambush');
  assert.equal(progressEncounter(enc, 'clean_counter'), false); // counter before its phase
  assert.equal(progressEncounter(enc, 'clean_evasion'), true);
  assert.equal(progressEncounter(enc, 'clean_evasion'), true);
  assert.equal(currentPhase(enc).id, 'fire');
  for (let i = 0; i < 3; i++) assert.equal(progressEncounter(enc, 'clean_evasion'), true);
  assert.equal(currentPhase(enc).id, 'counter');
  assert.ok(Math.abs(encounterFraction(enc) - 5 / 8) < 1e-9);
});

test('dragon counters require a live timed window; the encounter completes the moment the last counter lands', () => {
  const enc = createEncounter(2);
  for (let i = 0; i < 5; i++) progressEncounter(enc, 'clean_evasion');
  assert.equal(progressEncounter(enc, 'clean_counter'), false, 'no window yet');
  for (let i = 0; i < 3; i++) {
    assert.equal(openWindow(enc, 'counter', 1.1), true);
    assert.equal(consumeWindow(enc, 'counter'), true);
    assert.equal(progressEncounter(enc, 'clean_counter'), true);
    assert.equal(progressEncounter(enc, 'clean_counter'), false, 'authorization is single-use');
  }
  assert.equal(enc.status, 'completed');
  assert.equal(enc.stats.counters, 3);
  assert.equal(enc.stats.evasions, 5);
});

test('an expired window cannot be consumed and a timeout fails the encounter with a reason', () => {
  const enc = createEncounter(2);
  openWindow(enc, 'counter', 0.5);
  tickEncounter(enc, 0.5);
  assert.equal(consumeWindow(enc, 'counter'), false);
  tickEncounter(enc, 1000);
  assert.equal(enc.status, 'failed');
  assert.equal(enc.failReason, 'timeout');
  assert.equal(progressEncounter(enc, 'clean_evasion'), false, 'no progress after failure');
});

test('mistakes are recorded for the summary and never auto-fail the encounter', () => {
  const enc = createEncounter(0);
  recordMistake(enc, 'hits'); recordMistake(enc, 'mistakes');
  assert.equal(enc.stats.hits, 1); assert.equal(enc.stats.mistakes, 1);
  assert.equal(enc.status, 'active');
  failEncounter(enc, 'thirst');
  assert.equal(enc.status, 'failed'); assert.equal(enc.failReason, 'thirst');
  assert.equal(failEncounter(enc, 'other'), 'failed', 'cannot re-fail');
});

test('Div Sepid finale requires a deliberate strike inside its timing window', () => {
  const enc = createEncounter(6);
  for (let i = 0; i < 5; i++) progressEncounter(enc, 'clean_evasion');
  assert.equal(currentPhase(enc).id, 'finale');
  assert.equal(progressEncounter(enc, 'finale_strike'), false);
  assert.equal(openWindow(enc, 'finale', 0.8), true);
  tickEncounter(enc, 0.25);
  assert.equal(consumeWindow(enc, 'finale'), true);
  assert.equal(progressEncounter(enc, 'finale_strike'), true);
  assert.equal(enc.status, 'completed');
  assert.equal(consumeWindow(enc, 'finale'), false);
});

test('a missed Div Sepid finale window cannot be used after it expires', () => {
  const enc = createEncounter(6);
  openWindow(enc, 'finale', 0.4);
  tickEncounter(enc, 0.4);
  assert.equal(consumeWindow(enc, 'finale'), false);
  assert.equal(progressEncounter(enc, 'finale_strike'), false);
});

test('seeded random streams are repeatable and independent', () => {
  const a = createSeededRandom(20261230);
  const b = createSeededRandom(20261230);
  const c = createSeededRandom(20261231);
  const sequenceA = Array.from({ length: 12 }, () => a());
  const sequenceB = Array.from({ length: 12 }, () => b());
  const sequenceC = Array.from({ length: 12 }, () => c());
  assert.deepEqual(sequenceA, sequenceB);
  assert.notDeepEqual(sequenceA, sequenceC);
  assert.ok(sequenceA.every((value) => value >= 0 && value < 1));
});

// ---------------- spawner with khan signature rows
function seeded(seed) {
  let state = seed >>> 0;
  return () => { state = (1664525 * state + 1013904223) >>> 0; return state / 0x100000000; };
}

test('generated rows always preserve a reachable non-blocking lane in every khan', () => {
  for (let zone = 0; zone < 7; zone++) for (let seed = 1; seed <= 40; seed++) {
    const random = seeded(seed * 7 + zone);
    const spawner = new Spawner();
    for (let rowIndex = 0; rowIndex < 200; rowIndex++) {
      const previousSafe = [...spawner.safeLanes];
      const result = spawner.nextRow(rowIndex * 22, random, zone);
      assert.ok(result.safe >= 0 && result.safe <= 2);
      assert.ok(previousSafe.some((lane) => Math.abs(lane - result.safe) <= 1));
      assert.ok(!['full', 'wall', 'charger'].includes(result.layout[result.safe]));
      assert.ok(spawner.safeLanes.length >= 1);
      assert.ok(result.layout.filter((l) => ['full', 'wall', 'charger'].includes(l)).length <= 2, 'never all three lanes blocked');
    }
  }
});

test('after two hard rows in a row a breathing row follows, and no pattern repeats three times', () => {
  const spawner = new Spawner();
  const random = seeded(99);
  let hardStreak = 0;
  for (let i = 0; i < 600; i++) {
    const r = spawner.nextRow(i * 20, random, 5);
    if (r.hard) hardStreak++; else hardStreak = 0;
    assert.ok(hardStreak <= 2, 'breathing row must follow two hard rows');
    const h = spawner.history;
    if (h.length === 2) assert.ok(!(h[0] === h[1] && h[0] === r.kind && r.kind !== 'easy' && r.kind !== 'breath'), 'pattern ' + r.kind + ' repeated thrice');
  }
});

test('every khan injects its signature obstacles over a long run', () => {
  const seen = new Set();
  const spawner = new Spawner();
  const random = seeded(5);
  for (let i = 0; i < 400; i++) seen.add(spawner.nextRow(2000, random, 3).kind);
  for (const zone of [0, 2, 3, 4, 5, 6]) {
    const s2 = new Spawner(); const r2 = seeded(zone + 11); const kinds = new Set(); const entries = new Set();
    for (let i = 0; i < 400; i++) { const row = s2.nextRow(2000, r2, zone); kinds.add(row.kind); row.layout.forEach((l) => l && entries.add(l)); }
    assert.ok(kinds.has({ 0: 'reeds', 2: 'wings', 3: 'illusion', 4: 'lasso', 5: 'formation', 6: 'boulder' }[zone]), 'zone ' + zone + ' signature missing: ' + [...kinds].join(','));
    if (zone === 3) assert.ok(entries.has('ghost'));
    if (zone === 4) assert.ok(entries.has('lassoLow') && entries.has('lassoHigh'));
    if (zone === 6) assert.ok(entries.has('boulder'));
  }
});

test('coin lanes never deliberately target a blocking obstacle', () => {
  const spawner = new Spawner();
  const layout = ['full', 'low', 'wall'];
  const lanes = spawner.coinLanes(layout, () => 0.1);
  assert.ok(lanes.every((lane) => !['full', 'wall', 'charger'].includes(layout[lane])));
});

test('the same run seed reproduces obstacle and coin-lane sequences', () => {
  const generate = (seed) => {
    const random = createSeededRandom(seed);
    const spawner = new Spawner();
    return Array.from({ length: 40 }, (_, index) => {
      const row = spawner.nextRow(index * 34, random, 4);
      return { ...row, coins: spawner.coinLanes(row.layout, random) };
    });
  };
  assert.deepEqual(generate(123456), generate(123456));
  assert.notDeepEqual(generate(123456), generate(123457));
});
