import test from 'node:test';
import assert from 'node:assert/strict';
import { Spawner } from '../src/game/spawner.js';
import { createSeededRandom } from '../src/game/run-systems.js';

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('generated rows always preserve a reachable non-blocking lane', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const random = seeded(seed);
    const spawner = new Spawner();
    for (let rowIndex = 0; rowIndex < 180; rowIndex++) {
      const previousSafe = [...spawner.safeLanes];
      const result = spawner.nextRow(rowIndex * 22, random);
      assert.ok(result.safe >= 0 && result.safe <= 2);
      assert.ok(previousSafe.some((lane) => Math.abs(lane - result.safe) <= 1));
      assert.ok(!['full', 'wall', 'charger'].includes(result.layout[result.safe]));
      assert.ok(spawner.safeLanes.length >= 1);
    }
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
      const row = spawner.nextRow(index * 34, random);
      return { ...row, coins: spawner.coinLanes(row.layout, random) };
    });
  };
  assert.deepEqual(generate(123456), generate(123456));
  assert.notDeepEqual(generate(123456), generate(123457));
});
