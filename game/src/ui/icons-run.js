// Run-specific icons for 2.3 (gameplay stream). Never edit icons.js (UI stream owns it): this module adds glyphs to the
// shared ICONS table and maps the new blessings / Rakhsh skills, and is imported from hud.js so it runs before the UI renders.
import { ICONS, BLESSING_ICON, RAKHSH_SKILL_ICON } from './icons.js';

Object.assign(ICONS, {
  // a cypress (سرو) — the Persian garden tree, for «سایهٔ سرو» and shade spots
  tree: '<path d="M12 21v-4M12 3c-3.2 2.4-5 5.6-5 9.2 0 2.6 2.1 4.8 5 4.8s5-2.2 5-4.8C17 8.6 15.2 5.4 12 3z"/><path d="M12 9v8"/>',
  // a girih eight-point star (نقش‌ونگار) for «رازِ نقش‌ونگار» and puzzle spots
  pattern: '<path d="M12 2.5l2.4 5.1 5.6.6-4.2 3.8 1.2 5.5L12 14.7l-5 2.8 1.2-5.5L4 8.2l5.6-.6z"/><circle cx="12" cy="11" r="2.2"/>',
  // a relic shard (یادگار)
  shard: '<path d="M12 2.5l5 6-5 13-5-13z"/><path d="M7 8.5h10M12 2.5v19"/>',
  // a sheep (میش راهنما) — simplified
  sheep: '<path d="M7 11a3.5 3.5 0 0 1 .6-6.9A3.6 3.6 0 0 1 14.4 4a3.3 3.3 0 0 1 3.1 3.4A3.2 3.2 0 0 1 17.5 13c0 1.3-.8 2.4-1.9 2.9V20h-2v-3.5h-3V20h-2v-4.3C7.6 15.1 7 13.2 7 11z"/>',
});
Object.assign(BLESSING_ICON, { cypress_shade: 'tree', falcon_eye: 'target', pattern_secret: 'pattern', hunt_fire: 'flame' });
Object.assign(RAKHSH_SKILL_ICON, { trail: 'shard', neigh: 'horse' });

/** full <svg> for a glyph name (ICONS values are inner markup) — used by the in-run HUD chips */
export const runIcon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.star) + '</svg>';
