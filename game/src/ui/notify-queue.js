/** Pure notification queue for in-run messages (no DOM) — unit-tested in node.
 * Rules (bible §5): one text message visible at a time, min gap between messages, dedupe identical text within
 * DEDUPE seconds, at most MAX_QUEUE waiting (drop lowest priority), and while a boss trial is active only
 * 'danger' and 'banner' kinds get through (unlocks are deferred to the results feed instead).
 */
export const PRIORITY = Object.freeze({ prompt: 0, danger: 1, banner: 2, telegraph: 3, coach: 4, success: 5, reward: 6, info: 7 });
export const MIN_GAP = 0.5;       // seconds between the end of one message and the start of the next
export const DEDUPE = 4;          // identical text inside this window is swallowed
export const MAX_QUEUE = 3;
export const DEFAULT_TTL = Object.freeze({ danger: 2.4, banner: 2.4, success: 1.5, reward: 1.8, info: 1.8 });
const BOSS_OK = new Set(['danger', 'banner']);
const FEED_ONLY = new Set(['unlock']);

export function createQueue() {
  return { visible: null, visibleT: 0, sinceHide: Infinity, queue: [], recent: [], feed: [], stats: { shown: 0, dropped: 0, deduped: 0, deferred: 0 } };
}

const prio = (m) => PRIORITY[m.kind] ?? PRIORITY.info;

/**
 * push(q, msg, now, ctx) → 'shown' | 'queued' | 'deduped' | 'dropped' | 'deferred'
 * msg: { kind, text, icon?, ttl? }; ctx: { boss?: boolean, blocked?: boolean (the banner owns the text lane → everything waits) }
 */
export function push(q, msg, now = 0, ctx = {}) {
  if (!msg || !msg.kind) return 'dropped';
  if (FEED_ONLY.has(msg.kind)) { q.feed.push({ icon: msg.icon || 'star', text: msg.text, tone: msg.tone || 'gold' }); q.stats.deferred++; return 'deferred'; }
  if (!msg.text) return 'dropped';
  if (ctx.boss && !BOSS_OK.has(msg.kind)) { q.stats.dropped++; return 'dropped'; }
  const last = q.recent.find((r) => r.text === msg.text);
  if (last && now - last.t < DEDUPE) { q.stats.deduped++; return 'deduped'; }
  q.recent.push({ text: msg.text, t: now });
  if (q.recent.length > 12) q.recent.shift();
  const item = { ...msg, ttl: msg.ttl ?? DEFAULT_TTL[msg.kind] ?? 1.8, prio: prio(msg) };
  if (!ctx.blocked && !q.visible && (item.kind === 'danger' || q.sinceHide >= MIN_GAP)) { show(q, item); return 'shown'; } // danger never waits for the gap
  if (q.queue.length >= MAX_QUEUE) {
    const worst = q.queue.reduce((a, b, i, arr) => (b.prio > arr[a].prio ? i : a), 0);
    if (item.prio >= q.queue[worst].prio) { q.stats.dropped++; return 'dropped'; }
    q.queue.splice(worst, 1);
  }
  q.queue.push(item);
  q.queue.sort((a, b) => a.prio - b.prio);
  return 'queued';
}

function show(q, item) { q.visible = item; q.visibleT = item.ttl; q.stats.shown++; }

/** tick(q, dt, ctx) → { hide: boolean, show: msg|null, expired: msg|null } */
export function tick(q, dt, ctx = {}) {
  const ev = { hide: false, show: null, expired: null };
  if (q.visible) {
    q.visibleT -= dt;
    if (q.visibleT <= 0) { ev.expired = q.visible; q.visible = null; q.sinceHide = 0; ev.hide = true; }
  } else {
    if (q.sinceHide < Infinity) q.sinceHide += dt;
    if (q.queue.length && !ctx.blocked && q.sinceHide >= MIN_GAP * 0.7) {
      let i = 0;
      while (i < q.queue.length && ctx.boss && !BOSS_OK.has(q.queue[i].kind)) { q.stats.dropped++; q.queue.splice(i, 1); }
      if (q.queue.length) { const item = q.queue.shift(); show(q, item); ev.show = item; }
    }
  }
  return ev;
}

/** something dangerous appeared: a pending low-priority message gives way immediately */
export function preempt(q) {
  if (q.visible && q.visible.prio > PRIORITY.danger) { q.visible = null; q.sinceHide = 0; return true; }
  return false;
}

export function clearQueue(q) { q.visible = null; q.queue.length = 0; q.sinceHide = Infinity; }
export function drainFeed(q) { const f = q.feed; q.feed = []; return f; }
export function defer(q, item) { q.feed.push({ icon: item.icon || 'star', text: item.text, tone: item.tone || 'gold' }); q.stats.deferred++; }
export function nextVisibleDelay(q) { return q.visible ? q.visibleT + MIN_GAP : Math.max(0, MIN_GAP * 0.7 - q.sinceHide); }
