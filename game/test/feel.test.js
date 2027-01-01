import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEEL, GRADES, gradeTiming, gradeLabel, gradeMult, gradePoints, createFeel, startChain, tickChain, tickFeel,
  chainPhase, cancelChain, windupK, flightK, strikeK, shakeFor,
} from '../src/game/feel.js';

const run = (state, seconds, dt = 1 / 120) => { const ev = { launched: 0, impacted: 0, done: 0, phases: new Set() }; for (let t = 0; t < seconds; t += dt) { const e = tickChain(state, dt); if (e.launched) ev.launched++; if (e.impacted) ev.impacted++; if (e.done) ev.done++; if (e.phase) ev.phases.add(e.phase); } return ev; };

test('timing grades: early = عالی, middle = خوب, late inside the window = دیر, outside = miss', () => {
  assert.equal(gradeTiming(0.05, 1), 'perfect');
  assert.equal(gradeTiming(0.35, 1), 'perfect');
  assert.equal(gradeTiming(0.5, 1), 'good');
  assert.equal(gradeTiming(0.74, 1), 'good');
  assert.equal(gradeTiming(0.76, 1), 'late');
  assert.equal(gradeTiming(1.0, 1), 'late');
  assert.equal(gradeTiming(1.01, 1), 'miss');
  assert.equal(gradeTiming(-1, 1), 'miss');
  assert.equal(gradeTiming(0.1, 0), 'miss');
  assert.equal(gradeTiming(0.5, 2), 'perfect'); // relative to the window length
  assert.equal(gradeTiming(0.5, 1, 1.5), 'perfect'); // چشمِ عقاب widens the perfect band
  assert.equal(gradeTiming(0.45, 1), 'good');
  assert.equal(gradeTiming(0.55, 1, 99), 'perfect', 'widened band applies');
  assert.equal(gradeTiming(0.65, 1, 99), 'good'); // the band is capped at 60 %
  assert.equal(GRADES.perfect, 'عالی'); assert.equal(GRADES.miss, 'دیر شد!');
  assert.equal(gradeLabel('perfect'), 'عالی'); assert.equal(gradeLabel('nonsense'), 'خوب');
  assert.ok(gradeMult('perfect') > gradeMult('good') && gradeMult('good') > gradeMult('late') && gradeMult('miss') === 0);
  assert.ok(gradePoints('perfect') > gradePoints('good') && gradePoints('good') > gradePoints('late'));
});

test('an action chain runs wind-up → flight → impact → recover and fires each event exactly once', () => {
  const f = createFeel();
  const c = startChain(f, 'mace', { grade: 'perfect', meta: { event: 'clean_counter' } });
  assert.equal(f.chain, c); assert.equal(chainPhase(c), 'windup');
  assert.equal(windupK(c), 0);
  const ev = run(f, 1.0);
  assert.equal(ev.launched, 1); assert.equal(ev.impacted, 1); assert.equal(ev.done, 1);
  assert.deepEqual([...ev.phases].sort(), ['flight', 'impact', 'windup']);
  assert.equal(f.chain, null, 'the chain is cleared once recovered');
  assert.equal(f.chains, 1); assert.equal(f.impacts, 1); assert.equal(f.lastGrade, 'perfect');
  assert.equal(c.meta.event, 'clean_counter');
});

test('the impact lands at wind-up + flight and starts the hit-stop', () => {
  const f = createFeel();
  startChain(f, 'lasso');
  run(f, FEEL.WINDUP + FEEL.FLIGHT - 0.02);
  assert.equal(f.chain.impacted, false); assert.equal(f.hitStop, 0);
  run(f, 0.05);
  assert.equal(f.chain && f.chain.impacted, true);
  assert.equal(f.hitStop, FEEL.HITSTOP);
  assert.equal(tickFeel(f, 1 / 60), FEEL.TIME_SCALE, 'world slows down during the hit-stop');
  tickFeel(f, FEEL.HITSTOP + 0.01);
  assert.equal(tickFeel(f, 1 / 60), 1, 'and runs at normal speed afterwards');
});

test('hit-stop is longer for finishers and shorter under reduced motion; shake values stay moderate', () => {
  const f = createFeel();
  startChain(f, 'mace', { big: true }); run(f, FEEL.WINDUP + FEEL.FLIGHT + 0.01);
  assert.equal(f.hitStop, FEEL.HITSTOP_BIG); assert.equal(f.hitStopBig, true);
  assert.ok(FEEL.HITSTOP_BIG <= 0.09 && FEEL.HITSTOP >= 0.06);
  const r = createFeel(true);
  startChain(r, 'mace'); run(r, FEEL.WINDUP + FEEL.FLIGHT + 0.01);
  assert.equal(r.hitStop, FEEL.HITSTOP_REDUCED);
  assert.ok(shakeFor('perfect', true) < 0.5 && shakeFor('good') > 0 && shakeFor('late') < shakeFor('good'));
});

test('flight and strike progress are clamped and a chain can be cancelled (pause / death)', () => {
  const f = createFeel();
  const c = startChain(f, 'rear', { flight: 0.2 });
  assert.equal(flightK(c), 0); assert.equal(strikeK(c), 0);
  run(f, 0.3);
  assert.ok(Math.abs(flightK(c) - 0.8) < 1e-6, 'mid-flight: 80 % of the way');
  run(f, 0.2);
  assert.equal(flightK(c), 1); assert.ok(strikeK(c) > 0 && strikeK(c) <= 1);
  const g = createFeel(); startChain(g, 'dagger'); run(g, 0.05); cancelChain(g);
  assert.equal(g.chain, null);
  const none = tickChain(g, 0.1); assert.equal(none.phase, ''); assert.equal(none.impacted, false);
});
