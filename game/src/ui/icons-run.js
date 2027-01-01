// Run-specific icons for 2.3 (gameplay stream). Never edit icons.js (UI stream owns it): this module adds glyphs to the
// shared ICONS table and maps the new blessings / Rakhsh skills, and is imported from hud.js so it runs before the UI renders.
// Family rules (icons.js): 24×24 grid, stroke-based (1.75, round caps, currentColor), at most three shapes, one `.f` accent.
import { ICONS, BLESSING_ICON, RAKHSH_SKILL_ICON } from './icons.js';

Object.assign(ICONS, {
  // a cypress (سرو) — the Persian garden tree, for «سایهٔ سرو» and shade spots: filled canopy, stroked trunk
  tree: '<path class="f" d="M12 2.5c-2.6 2.8-4 6.2-4 9.4 0 2.6 1.8 4.6 4 4.6s4-2 4-4.6c0-3.2-1.4-6.6-4-9.4z"/><path d="M12 16.5v5"/>',
  // a girih star (نقش‌ونگار) for «رازِ نقش‌ونگار» and puzzle spots: stroked star, filled centre
  pattern: '<path d="M12 2.5l2.4 5.1 5.6.6-4.2 3.8 1.2 5.5L12 14.7l-5 2.8 1.2-5.5L4 8.2l5.6-.6z"/><circle class="f" cx="12" cy="10.6" r="2"/>',
  // a relic shard (یادگار): stroked crystal with a filled inner splinter
  shard: '<path d="M12 2.5l5 6-5 13-5-13z"/><path d="M7 8.5h10"/><path class="f" d="M12 6l2.2 4.2L12 16.5l-2.2-6.3z"/>',
  // a sheep (میش راهنما): filled wool, stroked head and legs
  sheep: '<ellipse class="f" cx="10.5" cy="12" rx="6.5" ry="4.8"/><circle cx="20" cy="7.5" r="2.2"/><path d="M7.5 16v4.5M13.5 16v4.5"/>',
});
Object.assign(BLESSING_ICON, { cypress_shade: 'tree', falcon_eye: 'target', pattern_secret: 'pattern', hunt_fire: 'flame' });
Object.assign(RAKHSH_SKILL_ICON, { trail: 'shard', neigh: 'horse' });

/** inline <svg> for a glyph name (ICONS values are inner markup). No `.ic` class on purpose: the in-run HUD chips size and
 *  stroke their svg themselves (hud.css `#side .side-ico svg`, `.choice-card .ni svg`), including the `.f` accent. */
export const runIcon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || ICONS.star) + '</svg>';
