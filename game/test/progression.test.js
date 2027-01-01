import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE } from '../src/core/storage.js';
import {
  DAILY_POOL, JOURNEY, applyRunMetrics, claimMission, dayKey, recordRunCompletion, claimRunFinalization,
} from '../src/game/progression.js';

function saveForMissions() {
  const save = DEFAULT_SAVE();
  save.missions.dayKey = dayKey();
  save.missions.daily = [];
  save.missions.journey = [{ idx: 0, p: 0, claimed: false }];
  return save;
}

test('all journey goals are reachable within their declared metric range', () => {
  const lapGoal = JOURNEY.find((goal) => goal.metric === 'laps');
  assert.ok(lapGoal);
  assert.equal(lapGoal.target, 2);
  assert.match(lapGoal.text, /دو بار.*مازندران/);
  assert.ok(JOURNEY.every((goal) => goal.metric !== 'khan' || goal.target <= 7));
});

test('a completed run advances the run-count mission exactly once', () => {
  const save = saveForMissions();
  save.missions.daily = [{ id: 'd_run', p: 0, claimed: false }];
  applyRunMetrics(save, { runs: 1 });
  assert.equal(save.missions.daily[0].p, 1);
});

test('single-run mission progress keeps the best run instead of summing runs', () => {
  const save = saveForMissions();
  save.missions.daily = [{ id: 'd_score', p: 0, claimed: false }];
  applyRunMetrics(save, { bestScore: 900 });
  applyRunMetrics(save, { bestScore: 650 });
  assert.equal(save.missions.daily[0].p, 900);
});

test('invalid mission claim indices are harmless and grant no currency', () => {
  const save = saveForMissions();
  assert.equal(claimMission(save, 'daily', 99), 0);
  assert.equal(save.wallet.coins, 0);
});

test('a completed run increments both completed-run counters once', () => {
  const save = saveForMissions();
  recordRunCompletion(save);
  assert.equal(save.records.runs, 1);
  assert.equal(save.stats.runs, 1);
});


test('a run can be finalized only once, even after an optional revive', () => {
  const run = { finalized: false };
  assert.equal(claimRunFinalization(run), true);
  assert.equal(claimRunFinalization(run), false);
  assert.equal(run.finalized, true);
});

// ---------------- 2.1: campaign, results, suggestions
import { applyCampaignResult, campaignComplete, khanState, suggestNext, deathCause, DEATH_CAUSES, KHAN_COUNT } from '../src/game/progression.js';

test('campaign khans unlock in order only by winning their trial', () => {
  const save = DEFAULT_SAVE();
  assert.equal(save.campaign.unlocked, 1);
  assert.equal(khanState(save, 0), 'open'); assert.equal(khanState(save, 1), 'locked');
  assert.deepEqual(applyCampaignResult(save, 0, false), { unlockedNow: false });
  assert.equal(save.campaign.unlocked, 1);
  assert.equal(applyCampaignResult(save, 0, true).unlockedNow, true);
  assert.equal(save.campaign.unlocked, 2);
  assert.equal(khanState(save, 0), 'cleared'); assert.equal(khanState(save, 1), 'open');
  applyCampaignResult(save, 6, true); // winning a far khan never unlocks beyond the chain
  assert.equal(save.campaign.unlocked, 2);
  assert.equal(campaignComplete(save), false);
  for (let z = 1; z < KHAN_COUNT; z++) applyCampaignResult(save, z, true);
  assert.equal(save.campaign.unlocked, KHAN_COUNT);
  assert.equal(campaignComplete(save), true);
});

test('every death cause has a title and an actionable tip; unknown causes fall back safely', () => {
  for (const key of ['lion', 'thirst', 'dragon', 'witch', 'olad', 'arjang', 'div', 'boss', 'obstacle', 'stumble', 'timeout']) {
    const c = DEATH_CAUSES[key];
    assert.ok(c && c.title.length > 4, key);
    if (key !== 'quit') assert.ok(c.tip.length > 10, key + ' tip');
  }
  assert.equal(deathCause('nonsense').title, DEATH_CAUSES.obstacle.title);
});

test('next-goal suggestion follows the campaign first, then the journey, then upgrades', () => {
  const save = DEFAULT_SAVE();
  save.missions.journey = [{ idx: 0, p: 0, claimed: false }];
  assert.match(suggestNext(save).text, /هفت‌خان|سفرنامه/);
  save.campaign.cleared[0] = true; save.campaign.unlocked = 2;
  const s = suggestNext(save);
  assert.equal(s.kind, 'campaign');
  assert.match(s.text, /خان دوم/);
  save.campaign.cleared = Array.from({ length: 7 }, () => true);
  assert.equal(suggestNext(save).kind, 'mission');
  save.missions.journey = [{ idx: 0, p: 1, claimed: true }, { idx: 1, p: 2, claimed: true }];
  assert.ok(['mission', 'upgrade'].includes(suggestNext(save).kind));
});

// ---- 2.3 (GAMEPLAY_2.3 §5): relic perks, plain-Persian upgrade values, missions for fragments / side objectives / puzzles
import { UPGRADES, upgradeDesc, RELIC_PERKS, relicEffects } from '../src/game/progression.js';
import { ENCOUNTER_DEFS } from '../src/game/boss-rules.js';

test('relic perks: additive, tolerant of missing / unknown relics, one perk per trial treasure', () => {
  assert.deepEqual(relicEffects(), { coinMultiplier: 1, thirstResistance: 0, windowBonus: 0, captureBonus: 0, scorePerDodge: 0 });
  assert.deepEqual(relicEffects(null), relicEffects(), 'a save without a treasure list is fine');
  assert.deepEqual(relicEffects(['not_a_relic', 'relic_lion']), { ...relicEffects(), coinMultiplier: 1.05 }, 'unknown ids are ignored');
  const all = relicEffects(ENCOUNTER_DEFS.map((d) => d.treasure));
  assert.ok(Math.abs(all.coinMultiplier - 1.15) < 1e-9, 'three relics raise coins by 15 %');
  assert.ok(Math.abs(all.thirstResistance - 0.1) < 1e-9 && Math.abs(all.windowBonus - 0.1) < 1e-9 && Math.abs(all.captureBonus - 0.1) < 1e-9);
  assert.equal(all.scorePerDodge, 10);
  assert.deepEqual(Object.keys(RELIC_PERKS).sort(), ENCOUNTER_DEFS.map((d) => d.treasure).sort(), 'every trial treasure has a perk');
  for (const [id, p] of Object.entries(RELIC_PERKS)) {
    assert.ok(p.desc.length > 6 && !/[0-9]/.test(p.desc), id + ' perk text uses Persian digits');
    assert.ok(Object.values(p).some((v) => typeof v === 'number' && v > 0), id + ' has a numeric effect');
  }
});

test('upgrades: every level states its exact value in plain Persian; the description shows now / next / complete', () => {
  for (const [key, u] of Object.entries(UPGRADES)) {
    for (let lv = 0; lv <= u.max; lv++) {
      const v = u.value(lv);
      assert.equal(typeof v, 'string'); assert.ok(v.length > 3 && !/[0-9]/.test(v), key + ' value at ' + lv + ': ' + v);
    }
    const d0 = upgradeDesc(key, 0), dMax = upgradeDesc(key, u.max);
    assert.ok(d0.includes(u.desc) && d0.includes('اکنون') && d0.includes('بعدی'), key + ' level 0 shows the next value');
    assert.ok(dMax.includes('کامل') && !dMax.includes('بعدی'), key + ' at max is complete');
    assert.ok(!/[0-9]/.test(d0), 'no Latin digits in ' + key);
  }
  assert.equal(upgradeDesc('nope', 1), '', 'unknown upgrades describe nothing');
});

test('2.3 missions: fragments, side objectives and puzzles advance daily and journey missions through the run metrics', () => {
  assert.equal(new Set(DAILY_POOL.map((m) => m.id)).size, DAILY_POOL.length, 'daily ids unique');
  for (const metric of ['fragments', 'sideObjectives', 'puzzles']) {
    assert.ok(DAILY_POOL.some((m) => m.metric === metric), 'a daily mission tracks ' + metric);
    const idx = JOURNEY.findIndex((j) => j.metric === metric);
    assert.ok(idx >= 0, 'a journey goal tracks ' + metric);
    const save = saveForMissions();
    save.missions.journey = [{ idx, p: 0, claimed: false }];
    save.missions.daily = DAILY_POOL.filter((m) => m.metric === metric).map((m) => ({ id: m.id, p: 0, claimed: false }));
    const done = applyRunMetrics(save, { [metric]: 1 });
    assert.equal(save.missions.journey[0].p, 1, metric + ' journey progress from the run counter');
    assert.equal(save.missions.daily[0].p, 1, metric + ' daily progress from the run counter');
    // a run without the counter leaves the missions untouched (older callers / absence tolerated)
    const save2 = saveForMissions(); save2.missions.journey = [{ idx, p: 0, claimed: false }];
    applyRunMetrics(save2, { coins: 10 });
    assert.equal(save2.missions.journey[0].p, 0);
    assert.ok(Array.isArray(done));
  }
});
