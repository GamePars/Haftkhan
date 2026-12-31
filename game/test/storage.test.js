import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE, SAVE_VERSION, Store, migrateSave } from '../src/core/storage.js';

test('version 2 local saves preserve player data and receive version 4 defaults', () => {
  const previous = globalThis.localStorage;
  const values = new Map([
    ['hk_save', JSON.stringify({
      v: 2,
      player: { name: 'Rostam' },
      wallet: { coins: 420, gems: 7 },
      records: { best: 1234 },
      rakhsh: { bond: 2 },
    })],
  ]);
  globalThis.localStorage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
  };

  try {
    const store = new Store();
    assert.equal(SAVE_VERSION, 4);
    assert.equal(store.data.v, 4);
    assert.equal(store.data.campaign.unlocked, 1);
    assert.deepEqual(store.data.campaign.cleared, [false, false, false, false, false, false, false]);
    assert.equal(store.data.rakhsh.xp, 0);
    assert.equal(store.data.player.name, 'Rostam');
    assert.equal(store.data.wallet.coins, 420);
    assert.equal(store.data.wallet.gems, 7);
    assert.equal(store.data.records.best, 1234);
    assert.equal(store.data.rakhsh.bond, 2);
    assert.equal(store.data.rakhsh.activeSkill, 'warning');
    assert.equal(store.data.stats.runs, 0);
    assert.deepEqual(store.data, { ...DEFAULT_SAVE(), ...store.data });
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});

test('version 3 saves migrate to version 4: campaign unlocks follow the khans already reached', () => {
  const v3 = { v: 3, codex: [true, true, true, false, false, false, false], rakhsh: { bond: 2, activeSkill: 'warning' }, wallet: { coins: 10, gems: 2 }, stats: { runs: 4 } };
  const d = migrateSave(v3);
  assert.equal(d.v, 4);
  assert.equal(d.campaign.unlocked, 3);
  assert.equal(d.campaign.bestKhan, 3);
  assert.equal(d.rakhsh.bond, 2);
  assert.equal(d.stats.runs, 4);
  assert.equal(d.wallet.coins, 10);
  assert.deepEqual(d.campaign.cleared, [false, false, false, false, false, false, false]);
  // malformed campaign blocks are repaired rather than crashing
  const broken = migrateSave({ v: 3, campaign: { cleared: 'nope' }, codex: [true, true, true, true, true, true, true] });
  assert.equal(broken.campaign.unlocked, 7);
  assert.equal(broken.campaign.cleared.length, 7);
  assert.equal(migrateSave(null).v, 4);
});
