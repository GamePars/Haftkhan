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
  assert.match(suggestNext(save).text, /کمپین|سفرنامه/);
  save.campaign.cleared[0] = true; save.campaign.unlocked = 2;
  const s = suggestNext(save);
  assert.equal(s.kind, 'campaign');
  assert.match(s.text, /خان دوم/);
  save.campaign.cleared = Array.from({ length: 7 }, () => true);
  assert.equal(suggestNext(save).kind, 'mission');
  save.missions.journey = [{ idx: 0, p: 1, claimed: true }, { idx: 1, p: 2, claimed: true }];
  assert.ok(['mission', 'upgrade'].includes(suggestNext(save).kind));
});
