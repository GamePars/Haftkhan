import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, push, tick, preempt, clearQueue, drainFeed, defer, MIN_GAP, MAX_QUEUE, PRIORITY } from '../src/ui/notify-queue.js';

const adv = (q, sec, ctx) => { const all = { hide: false, show: null, expired: null }; for (let i = 0; i < Math.round(sec * 60); i++) { const ev = tick(q, 1 / 60, ctx); if (ev.hide) all.hide = true; if (ev.show) all.show = ev.show; if (ev.expired) all.expired = ev.expired; } return all; };

test('notify queue: one text message visible at a time, next one waits for the gap', () => {
  const q = createQueue();
  assert.equal(push(q, { kind: 'info', text: 'a' }, 0), 'shown');
  assert.equal(push(q, { kind: 'info', text: 'b' }, 0.1), 'queued');
  assert.equal(q.visible.text, 'a');
  const early = adv(q, 1.9);         // 'a' expires after its ttl (1.8 s) …
  assert.equal(q.visible, null); assert.equal(early.show, null); // … and 'b' still honours the gap
  const ev = adv(q, 0.4);
  assert.equal(ev.show.text, 'b');   // 'b' takes over once the min gap has passed
  assert.equal(q.stats.shown, 2);
});

test('notify queue: identical text inside the dedupe window is swallowed, outside it is shown again', () => {
  const q = createQueue();
  push(q, { kind: 'info', text: 'same' }, 0);
  assert.equal(push(q, { kind: 'info', text: 'same' }, 1), 'deduped');
  assert.equal(q.stats.deduped, 1);
  adv(q, 5);
  assert.equal(push(q, { kind: 'info', text: 'same' }, 6), 'shown');
});

test('notify queue: during a boss trial only danger/banner text gets through, unlocks are deferred', () => {
  const q = createQueue();
  const boss = { boss: true };
  assert.equal(push(q, { kind: 'success', text: 'nice' }, 0, boss), 'dropped');
  assert.equal(push(q, { kind: 'reward', text: 'power' }, 0, boss), 'dropped');
  assert.equal(push(q, { kind: 'danger', text: 'thirst!' }, 0, boss), 'shown');
  assert.equal(push(q, { kind: 'unlock', text: 'codex card', icon: 'book' }, 0, boss), 'deferred');
  assert.equal(q.feed.length, 1);
  assert.equal(q.feed[0].icon, 'book');
  adv(q, 3, boss);
  assert.equal(q.queue.length, 0);
});

test('notify queue: waiting list is capped at three and keeps the most important messages', () => {
  const q = createQueue();
  push(q, { kind: 'danger', text: 'd', ttl: 9 }, 0);
  for (const t of ['i1', 'i2', 'i3']) assert.equal(push(q, { kind: 'info', text: t }, 0.1), 'queued');
  assert.equal(push(q, { kind: 'info', text: 'i4' }, 0.2), 'dropped');   // lowest priority: dropped
  assert.equal(q.queue.length, MAX_QUEUE);
  assert.equal(push(q, { kind: 'success', text: 's' }, 0.3), 'queued');   // higher priority evicts an info
  assert.equal(q.queue.length, MAX_QUEUE);
  assert.equal(q.queue[0].text, 's');                                     // served in priority order
  assert.equal(q.queue.map((m) => m.text).includes('i1'), false); // the oldest info message was evicted
});

test('notify queue: danger preempts a visible low-priority message', () => {
  const q = createQueue();
  push(q, { kind: 'info', text: 'info', ttl: 9 }, 0);
  assert.equal(preempt(q), true);
  assert.equal(q.visible, null);
  assert.equal(push(q, { kind: 'danger', text: 'danger' }, 0.2), 'shown');
  assert.equal(preempt(q), false); // a danger message stays
});

test('notify queue: reset clears everything; the results feed survives until drained', () => {
  const q = createQueue();
  defer(q, { icon: 'scroll', text: 'mission done' });
  push(q, { kind: 'info', text: 'x', ttl: 9 }, 0);
  clearQueue(q);
  assert.equal(q.visible, null); assert.equal(q.queue.length, 0);
  assert.equal(drainFeed(q).length, 1);
  assert.equal(drainFeed(q).length, 0);
});

test('notify queue: priorities are ordered as designed and messages without text are dropped', () => {
  assert.ok(PRIORITY.prompt < PRIORITY.danger && PRIORITY.danger < PRIORITY.banner && PRIORITY.banner < PRIORITY.coach && PRIORITY.coach < PRIORITY.success && PRIORITY.success < PRIORITY.reward && PRIORITY.reward < PRIORITY.info);
  const q = createQueue();
  assert.equal(push(q, { kind: 'info' }, 0), 'dropped');
  assert.equal(push(q, null, 0), 'dropped');
  assert.ok(MIN_GAP > 0);
});

test('notify queue: while the banner owns the text lane nothing is shown until it leaves', () => {
  const q = createQueue();
  assert.equal(push(q, { kind: 'info', text: 'a' }, 0, { blocked: true }), 'queued');
  assert.equal(q.visible, null);
  const ev = adv(q, 1, { blocked: true });
  assert.equal(ev.show, null); assert.equal(q.queue.length, 1);
  assert.equal(adv(q, 1).show.text, 'a'); // the banner left: the waiting message takes over
});
