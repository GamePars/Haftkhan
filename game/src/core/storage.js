// Versioned local save. Offline-first: everything lives here; the cloud is a mirror.
// Every schema bump gets an explicit, unit-tested migration step (PRD §32).
const KEY = 'hk_save';
export const SAVE_VERSION = 4;

export const DEFAULT_SAVE = () => ({
  v: SAVE_VERSION,
  player: { name: '', createdAt: Date.now(), lastLogin: 0 },
  wallet: { coins: 0, gems: 5 },
  records: { best: 0, bestDist: 0, totalCoins: 0, totalDist: 0, runs: 0, victories: 0, bossesDefeated: 0, khanBest: 0, bestCombo: 0 },
  upgrades: { feather: 0, mace: 0, magnet: 0, headstart: 0, life: 0, coinmul: 0 },
  codex: [true, false, false, false, false, false, false],
  achievements: {},
  missions: { dayKey: '', daily: [], journey: [], journeyStep: 0 },
  daily: { streak: 0, lastClaim: '', claimed: false },
  settings: {
    quality: 'auto', shake: true, reducedMotion: false, music: 0.6, sfx: 0.9, lang: 'fa', dynFov: false, tutorial: true, haptics: true,
    tapJump: true, swipeSens: 'normal', digits: 'fa', textScale: 1, lowFlash: false, musicStyle: 'random', ambient: 0.6, ui: 0.8, // 2.3 audio buses
  },
  skins: { owned: ['classic'], active: 'classic' },
  rakhsh: { bond: 0, xp: 0, activeSkill: 'warning' },
  campaign: { unlocked: 1, cleared: [false, false, false, false, false, false, false], bestKhan: 0, runs: 0 },
  bestiary: {},
  treasure: [],
  stats: { runs: 0, coins: 0, jumps: 0, ducks: 0, feathers: 0, maces: 0, magnets: 0, smashed: 0, stumbles: 0, playSeconds: 0, counters: 0, dodges: 0, perfects: 0 },
  cloud: { dirty: true, updatedAt: 0, revision: 0 },
});

function deepMerge(base, extra) {
  if (Array.isArray(base) || Array.isArray(extra) || typeof base !== 'object' || base === null || typeof extra !== 'object' || extra === null) {
    return extra === undefined ? base : extra;
  }
  const out = {};
  for (const k of Object.keys(base)) out[k] = deepMerge(base[k], extra[k]);
  for (const k of Object.keys(extra)) if (!(k in out)) out[k] = extra[k];
  return out;
}

/** v3 → v4: campaign progress is derived from the khans the player has already reached. */
export function migrateV3toV4(data) {
  const reached = Array.isArray(data.codex) ? data.codex.filter(Boolean).length : 1;
  data.campaign = data.campaign && typeof data.campaign === 'object' ? data.campaign : {};
  data.campaign.unlocked = Math.max(1, Math.min(7, data.campaign.unlocked || reached));
  data.campaign.cleared = Array.isArray(data.campaign.cleared) && data.campaign.cleared.length === 7 ? data.campaign.cleared.map(Boolean) : [false, false, false, false, false, false, false];
  data.campaign.bestKhan = data.campaign.bestKhan || reached;
  data.campaign.runs = data.campaign.runs || 0;
  if (!data.bestiary || typeof data.bestiary !== 'object') data.bestiary = {};
  if (!Array.isArray(data.treasure)) data.treasure = [];
  const st = data.stats || (data.stats = {});
  st.counters = st.counters || 0; st.dodges = st.dodges || 0; st.perfects = st.perfects || 0;
  if (!data.records || typeof data.records !== 'object') data.records = {};
  data.records.bestCombo = data.records.bestCombo || 0;
  if (!data.rakhsh || typeof data.rakhsh !== 'object') data.rakhsh = {};
  data.rakhsh.xp = data.rakhsh.xp || 0;
  data.v = 4;
  return data;
}

/** Runs every migration step needed to bring a parsed save to SAVE_VERSION. */
export function migrateSave(parsed) {
  let d = parsed && typeof parsed === 'object' ? parsed : {};
  const v = +d.v || 1;
  if (v < 4) d = migrateV3toV4(d);
  return d;
}

export class Store {
  constructor() {
    this.data = DEFAULT_SAVE();
    this.listeners = new Set();
    this.load();
  }
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') this.data = deepMerge(DEFAULT_SAVE(), migrateSave(parsed));
      } else {
        // migrate v1 keys written by the first prototype
        const best = +localStorage.getItem('hk_best') || 0;
        if (best) {
          this.data.records.best = best;
          this.data.records.bestDist = +localStorage.getItem('hk_bestdist') || 0;
          this.data.wallet.coins = +localStorage.getItem('hk_coins') || 0;
          this.data.records.totalCoins = this.data.wallet.coins;
        }
      }
    } catch (e) { /* corrupt or blocked storage: keep defaults */ }
    this.data.v = SAVE_VERSION;
    return this.data;
  }
  save() {
    this.data.cloud.dirty = true;
    this.data.cloud.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {}
    for (const fn of this.listeners) fn(this.data);
  }
  /** mutate through a function, then persist */
  update(fn) { fn(this.data); this.save(); }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  reset() { this.data = DEFAULT_SAVE(); this.save(); }
  /** snapshot for cloud upload */
  snapshot() { return JSON.parse(JSON.stringify(this.data)); }
}
