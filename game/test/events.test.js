import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KHAN_LEN, trialAt, SIDE_OBJECTIVES, pickSideObjective, createSideState, progressSide, sideLabel, ENV_EVENTS, KHAN_EVENTS, planEvents,
  createEvent, tickEvent, planFragments, fragmentKey, PUZZLES, createPuzzle, puzzleProgress, PATH_CHOICE, PATH_EFFECTS,
} from '../src/game/events.js';

test('khan lengths rise from 380 to 560 and every trial starts after a ride of at least 230 units', () => {
  assert.equal(KHAN_LEN.length, 7);
  assert.equal(KHAN_LEN[0], 380); assert.equal(KHAN_LEN[6], 560);
  for (let i = 1; i < 7; i++) assert.ok(KHAN_LEN[i] > KHAN_LEN[i - 1], 'rising');
  for (let z = 0; z < 7; z++) assert.ok(trialAt(z) >= 230 && trialAt(z) < KHAN_LEN[z]);
  assert.equal(trialAt(9), KHAN_LEN[6] - 150, 'out-of-range zones clamp');
});

test('every khan has three side objectives with a reward and the pick is seeded', () => {
  assert.equal(SIDE_OBJECTIVES.length, 7);
  for (const list of SIDE_OBJECTIVES) { assert.equal(list.length, 3); for (const o of list) assert.ok(o.reward >= 60 && o.target >= 1 && o.text.length > 8 && o.name.length > 2 && o.icon); }
  assert.deepEqual(pickSideObjective(3, 12345), pickSideObjective(3, 12345));
  assert.notDeepEqual([pickSideObjective(3, 1).id, pickSideObjective(3, 2).id, pickSideObjective(3, 3).id], [pickSideObjective(4, 1).id, pickSideObjective(4, 2).id, pickSideObjective(4, 3).id]);
  for (const o of SIDE_OBJECTIVES.flat()) assert.ok(SIDE_OBJECTIVES.flat().filter((x) => x.id === o.id).length === 1, 'unique ids');
});

test('side objectives progress from game events, complete at the target and fail softly', () => {
  const coins = createSideState(pickSideObjective(0, 1).id === 'coins7' ? pickSideObjective(0, 1) : SIDE_OBJECTIVES[0][0]);
  for (let i = 0; i < 6; i++) progressSide(coins, { type: 'coin' });
  assert.equal(coins.done, false); assert.equal(sideLabel(coins, (n) => String(n)).replace(/\s/g, ''), '6/7');
  progressSide(coins, { type: 'coin' });
  assert.equal(coins.done, true); assert.equal(sideLabel(coins), 'انجام شد');
  progressSide(coins, { type: 'coin' }); assert.equal(coins.progress, 7, 'no progress after done');
  const clean = createSideState(SIDE_OBJECTIVES[0][1]);
  progressSide(clean, { type: 'stumble' }); assert.equal(clean.failed, true); assert.equal(sideLabel(clean), 'از دست رفت');
  const clean2 = createSideState(SIDE_OBJECTIVES[0][1]); progressSide(clean2, { type: 'mid' }); assert.equal(clean2.done, true);
  const jumps = createSideState(SIDE_OBJECTIVES[0][2]);
  progressSide(jumps, { type: 'jump' }); progressSide(jumps, { type: 'jump' }); progressSide(jumps, { type: 'stumble' });
  assert.equal(jumps.failed, true, 'a stumble breaks a streak in progress');
  const jumps2 = createSideState(SIDE_OBJECTIVES[0][2]); for (let i = 0; i < 3; i++) progressSide(jumps2, { type: 'jump' }); assert.equal(jumps2.done, true);
  const perfect = createSideState(SIDE_OBJECTIVES[5][2]); progressSide(perfect, { type: 'window', grade: 'good' }); assert.equal(perfect.done, false);
  progressSide(perfect, { type: 'window', grade: 'perfect' }); assert.equal(perfect.done, true);
  const noMirage = createSideState(SIDE_OBJECTIVES[1][1]); progressSide(noMirage, { type: 'water' }); assert.equal(noMirage.done, false); progressSide(noMirage, { type: 'mirage' }); assert.equal(noMirage.failed, true);
  const noMirage2 = createSideState(SIDE_OBJECTIVES[1][1]); progressSide(noMirage2, { type: 'trialEnd' }); assert.equal(noMirage2.done, true);
});

test('environmental events: every khan has at least one, plans are seeded, each event telegraphs before it acts and ends', () => {
  assert.equal(KHAN_EVENTS.length, 7);
  for (const list of KHAN_EVENTS) for (const k of list) assert.ok(ENV_EVENTS[k] && ENV_EVENTS[k].cue && ENV_EVENTS[k].dur > 0);
  assert.deepEqual(planEvents(2, 77), planEvents(2, 77));
  assert.equal(planEvents(2, 77, true).length, 2, 'راهِ زر adds an event');
  for (let z = 0; z < 7; z++) for (const e of planEvents(z, 5)) assert.ok(e.at > 0 && e.at < 0.9);
  for (const kind of Object.keys(ENV_EVENTS)) {
    const ev = createEvent(kind, 3); let banner = 0, telegraphs = 0, spawns = 0, ended = 0, firstSpawnAt = 99, firstTeleAt = 99;
    for (let t = 0; t < 12; t += 1 / 30) for (const c of tickEvent(ev, 1 / 30, () => 0.4)) {
      if (c.cmd === 'banner') banner++;
      if (c.cmd === 'telegraph') { telegraphs++; firstTeleAt = Math.min(firstTeleAt, t); }
      if (c.cmd === 'spawn' || c.cmd === 'gates') { spawns++; firstSpawnAt = Math.min(firstSpawnAt, t); }
      if (c.cmd === 'end') ended++;
    }
    assert.equal(banner, 1, kind); assert.equal(ended, 1, kind); assert.equal(ev.phase, 'done', kind);
    if (['rockslide', 'embers', 'firewhirl', 'banners', 'ice'].includes(kind)) assert.ok(telegraphs >= 1, kind + ' telegraphs');
    if (['rockslide', 'embers', 'firewhirl', 'spores', 'banners'].includes(kind)) { assert.ok(spawns >= 1, kind + ' spawns'); assert.ok(firstSpawnAt >= 1.99, kind + ' spawns only after the 2 s telegraph'); }
    if (kind === 'rockslide' || kind === 'embers') { // fairness: road spawns roll with the traffic (never overtaking it into a double jump); the game picks a clear lane
      const ev2 = createEvent(kind, 5); const spawns2 = [];
      for (let i = 0; i < 600; i++) for (const c of tickEvent(ev2, 1 / 60, () => 0.4)) if (c.cmd === 'spawn') spawns2.push(c);
      assert.ok(spawns2.length >= 1, kind + ' keeps spawning');
      for (const c of spawns2) { assert.ok(c.vz <= 2, kind + ' spawn rolls with the road'); assert.ok([0, 1, 2].includes(c.lane), kind + ' spawn lane'); }
    }
    if (kind === 'firewhirl') { // the lane-crossing fire column rolls exactly with the traffic (the game spawns it only into a gap clear in every lane)
      const ev3 = createEvent(kind, 9); const spawns3 = [];
      for (let i = 0; i < 900; i++) for (const c of tickEvent(ev3, 1 / 60, () => 0.4)) if (c.cmd === 'spawn') spawns3.push(c);
      assert.ok(spawns3.length >= 1, 'fire whirls keep spawning');
      for (const c of spawns3) { assert.equal(c.vz, 0, 'a fire whirl never overtakes the traffic'); assert.ok(Math.abs(c.vx) > 0 && Math.abs(c.vx) <= 2, 'a fire whirl drifts across lanes slowly'); }
    }
  }
});

test('fragments: three per khan, seeded positions, the third one needs a jump; save keys are additive', () => {
  const f = planFragments(4, 99);
  assert.equal(f.length, 3); assert.deepEqual(f.map((x) => x.index), [0, 1, 2]); assert.equal(f[2].high, true);
  for (const x of f) assert.ok(x.lane >= 0 && x.lane <= 2 && x.at > 0.1 && x.at < 0.8);
  assert.deepEqual(planFragments(4, 99), planFragments(4, 99));
  assert.equal(fragmentKey(4, 1), 'k4-1');
});

test('puzzles: one per khan, order / pick / tap resolve and soft-fail', () => {
  assert.equal(PUZZLES.length, 7);
  assert.deepEqual(PUZZLES.map((p) => p.type), ['order', 'order', 'tap', 'pick', 'order', 'tap', 'order']);
  const order = createPuzzle(0, 1); assert.deepEqual(order.seq.length, 3);
  for (let i = 1; i < 3; i++) assert.ok(Math.abs(order.seq[i] - order.seq[i - 1]) <= 1, 'adjacent steps');
  assert.equal(puzzleProgress(order, { type: 'spot', index: 1 }), 'failed');
  const order2 = createPuzzle(0, 1);
  assert.equal(puzzleProgress(order2, { type: 'spot', index: 0 }), 'progress'); assert.equal(puzzleProgress(order2, { type: 'spot', index: 1 }), 'progress'); assert.equal(puzzleProgress(order2, { type: 'spot', index: 2 }), 'done');
  const pick = createPuzzle(3, 2); assert.ok(pick.real >= 0 && pick.real <= 2);
  assert.equal(puzzleProgress(pick, { type: 'pick', real: false }), 'failed');
  assert.equal(puzzleProgress(createPuzzle(3, 2), { type: 'pick', real: true }), 'done');
  const tap = createPuzzle(2, 2);
  assert.equal(puzzleProgress(tap, { type: 'tap', grade: 'good' }), 'progress'); assert.equal(puzzleProgress(tap, { type: 'tap', grade: 'miss' }), 'failed');
  const tap2 = createPuzzle(2, 2); assert.equal(puzzleProgress(tap2, { type: 'tap', grade: 'late' }), 'progress'); assert.equal(puzzleProgress(tap2, { type: 'tap', grade: 'perfect' }), 'progress'); assert.equal(puzzleProgress(tap2, { type: 'tap', grade: 'good' }), 'done');
  assert.equal(puzzleProgress(createPuzzle(0, 1), { type: 'tap', grade: 'good' }), '', 'events of another puzzle type are ignored');
});

test('the «راه» choice offers two paths with distinct effects', () => {
  assert.equal(PATH_CHOICE.length, 2);
  assert.ok(PATH_EFFECTS.gold.coinMultiplier > 1 && PATH_EFFECTS.safe.warningSeconds > 0);
});
