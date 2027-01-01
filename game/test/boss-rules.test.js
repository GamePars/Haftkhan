import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENCOUNTER_DEFS, createEncounter, bossHp, ackPhaseChange, progressEncounter, openWindow, consumeWindow,
  canCompleteEncounter, failEncounter, tickEncounter, WINDOW_KINDS,
} from '../src/game/boss-rules.js';

const IDS = ['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div'];
const finish = (enc, event, n) => { for (let i = 0; i < n; i++) assert.equal(progressEncounter(enc, event), true, event + ' #' + i); };

test('2.3 boss table: every khan has its named phases with a chip, a title and a time limit that grows across the campaign', () => {
  assert.deepEqual(ENCOUNTER_DEFS.map((d) => d.id), IDS);
  for (const d of ENCOUNTER_DEFS) {
    assert.ok(d.timeLimit >= 60 && d.timeLimit <= 85, d.id + ' time limit');
    assert.equal(d.phaseTitles.length, d.phases.length, d.id + ' one title per phase');
    assert.equal(new Set(d.phases.map((p) => p.id)).size, d.phases.length, d.id + ' phase ids unique');
    assert.equal(new Set(d.phases.map((p) => p.chip)).size, d.phases.length, d.id + ' chips unique');
    for (const p of d.phases) {
      assert.ok(p.chip && p.label && p.event && p.required >= 1, d.id + '/' + p.id);
      assert.ok(!/[0-9]/.test(p.chip), 'chips use Persian digits only: ' + p.chip);
      if (p.window) assert.ok(WINDOW_KINDS.includes(p.window), d.id + '/' + p.id + ' window kind');
    }
  }
  // the Shahnameh beats the owner asked for: the dragon's counter phase, the Div's finale, Olad's lasso capture
  const dragon = ENCOUNTER_DEFS[2], div = ENCOUNTER_DEFS[6], olad = ENCOUNTER_DEFS[4];
  assert.deepEqual(dragon.phases.map((p) => p.required), [2, 3, 3]);
  assert.equal(dragon.phases[2].window, 'counter'); assert.equal(dragon.phases[2].event, 'clean_counter');
  assert.equal(div.phases[div.phases.length - 1].window, 'finale'); assert.equal(div.phases[div.phases.length - 1].event, 'finale_strike');
  assert.equal(olad.phases[olad.phases.length - 1].window, 'capture'); assert.equal(olad.phases[olad.phases.length - 1].event, 'lasso_capture');
  // every boss reads as a separate experience: no two bosses share a phase layout
  const layouts = ENCOUNTER_DEFS.map((d) => d.phases.map((p) => p.event).join('>'));
  assert.equal(new Set(layouts).size, 7);
});

test('boss HP: one segment per phase, widths proportional to the requirement, the current segment drains with progress', () => {
  const enc = createEncounter(2); // dragon: [2, 3, 3]
  let hp = bossHp(enc);
  assert.equal(hp.total, 8); assert.equal(hp.hp, 0); assert.equal(hp.current, 0);
  assert.equal(hp.segments.length, 3);
  assert.deepEqual(hp.segments.map((s) => s.frac), [0.25, 0.375, 0.375]);
  assert.deepEqual(hp.chips, ENCOUNTER_DEFS[2].phases.map((p) => p.chip));
  assert.ok(hp.segments.every((s) => s.filled === 0));
  finish(enc, 'clean_evasion', 1);
  hp = bossHp(enc);
  assert.equal(hp.segments[0].filled, 0.5, 'first segment half drained');
  assert.equal(hp.hp, 1 / 8);
  finish(enc, 'clean_evasion', 1);
  hp = bossHp(enc);
  assert.equal(hp.segments[0].filled, 1); assert.equal(hp.current, 1); assert.equal(hp.hp, 0.25);
  finish(enc, 'clean_evasion', 3);
  hp = bossHp(enc);
  assert.equal(hp.current, 2); assert.equal(hp.segments[1].filled, 1); assert.equal(hp.segments[2].filled, 0); assert.equal(hp.hp, 0.625);
  // segment fractions always add up to the whole bar
  const fracSum = hp.segments.reduce((s, x) => s + x.frac, 0);
  assert.ok(Math.abs(fracSum - 1) < 1e-9);
  assert.equal(bossHp(null).segments.length, 0, 'no boss → empty model');
});

test('phase change: advancing a phase raises one acknowledgement flag, closes open windows and is acknowledged once', () => {
  const enc = createEncounter(2);
  assert.equal(enc.phaseChanged, undefined);
  assert.equal(ackPhaseChange(enc), false, 'nothing to acknowledge');
  openWindow(enc, 'counter', 1.5);
  finish(enc, 'clean_evasion', 2); // completes phase 0
  assert.equal(enc.phaseIndex, 1);
  assert.equal(enc.phaseChanged, true, 'flag raised for the HUD banner / audio cue');
  assert.equal(enc.windows.counter, 0, 'windows do not leak across phases');
  assert.equal(ackPhaseChange(enc), true, 'acknowledged the first time');
  assert.equal(enc.phaseChanged, false);
  assert.equal(ackPhaseChange(enc), false, 'not twice');
  // progress inside a phase does not raise the flag
  progressEncounter(enc, 'clean_evasion');
  assert.equal(enc.phaseChanged, false);
});

test('a completed encounter reports a full HP bar on its last segment and cannot complete before its last phase', () => {
  const enc = createEncounter(0); // lion: 3 / 2 / 1
  assert.equal(canCompleteEncounter(enc), false);
  finish(enc, 'clean_evasion', 5);
  assert.equal(enc.phaseIndex, 2); assert.equal(canCompleteEncounter(enc), false, 'last phase not done yet');
  assert.equal(progressEncounter(enc, 'timed_aid'), false, 'the timed aid counts only inside an opened, consumed window');
  assert.equal(openWindow(enc, 'aid', 1), true); assert.equal(consumeWindow(enc, 'aid'), true);
  finish(enc, 'timed_aid', 1);
  assert.equal(enc.status, 'completed');
  assert.equal(canCompleteEncounter(enc), false, 'already completed');
  const hp = bossHp(enc);
  assert.equal(hp.hp, 1); assert.equal(hp.current, 2);
  assert.ok(hp.segments.every((s) => s.filled === 1));
});

test('lose paths: a timeout and an explicit failure both end the fight with a reason and freeze the HP model', () => {
  const enc = createEncounter(3);
  finish(enc, 'true_illusion', 2);
  const before = bossHp(enc).hp;
  enc.timeLeft = 0.05; tickEncounter(enc, 0.1);
  assert.equal(enc.status, 'failed'); assert.equal(enc.failReason, 'timeout');
  assert.equal(bossHp(enc).hp, before, 'failure never fills the bar');
  const enc2 = createEncounter(3);
  failEncounter(enc2, 'abandoned');
  assert.equal(enc2.status, 'failed'); assert.equal(enc2.failReason, 'abandoned');
  assert.equal(progressEncounter(enc2, 'true_illusion'), false, 'a finished fight takes no more progress');
  const enc3 = createEncounter(3); enc3.timeLeft = 0.05; tickEncounter(enc3, NaN);
  assert.equal(enc3.status, 'active', 'a non-finite step never times a fight out');
});

test('timed windows: opening, ticking down, single-use authorisation and expiry', () => {
  const enc = createEncounter(2);
  for (const k of WINDOW_KINDS) { openWindow(enc, k, 1); assert.ok(enc.windows[k] > 0.9); }
  assert.equal(consumeWindow(enc, 'counter'), true);
  assert.equal(consumeWindow(enc, 'counter'), false, 'authorisation is single-use');
  assert.equal(enc.windows.aid > 0, true, 'other windows stay open');
  tickEncounter(enc, 5);
  for (const k of WINDOW_KINDS) assert.equal(enc.windows[k], 0, k + ' expired');
  assert.equal(openWindow(enc, 'counter', -2), false, 'negative seconds never open a window');
  assert.equal(openWindow(enc, 'nope', 1), false, 'unknown window kinds are rejected');
  assert.equal(enc.windows.counter, 0);
});
