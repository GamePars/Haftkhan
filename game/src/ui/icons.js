// Inline SVG icon system — 24×24 grid, stroke-based, currentColor, round caps. No emoji anywhere in the UI.
// `icon(name)` returns an <svg class="ic">; sub-shapes with class "f" are filled, everything else is stroked by CSS.
// Coloured currency glyphs (coin, gem) carry inline styles so "reward is always gold/turquoise" holds anywhere.

export const ICONS = {
  // ---- chrome
  'chevron-right': '<path d="M9 5l7 7-7 7"/>',
  'chevron-left': '<path d="M15 5l-7 7 7 7"/>',
  'chevron-down': '<path d="M5 9l7 7 7-7"/>',
  'chevron-up': '<path d="M5 15l7-7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  play: '<path class="f" d="M8 5.6v12.8a1 1 0 0 0 1.52.86l10.4-6.4a1 1 0 0 0 0-1.72L9.52 4.74A1 1 0 0 0 8 5.6z"/>',
  pause: '<rect class="f" x="6" y="5" width="4" height="14" rx="1.2"/><rect class="f" x="14" y="5" width="4" height="14" rx="1.2"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>',
  back: '<path d="M9 5l7 7-7 7"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.6 3.9-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.01"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.24c-.7.33-1.1.9-1.1 1.76M12 17v.01"/>',
  alert: '<path d="M12 3.5l9.5 16.5H2.5z"/><path d="M12 10v4M12 17.5v.01"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 3 2 3H5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  hourglass: '<path d="M7 3h10M7 21h10M8 3v3l4 4 4-4V3M8 21v-3l4-4 4 4v3"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6v.01M3 12v.01M3 18v.01"/>',
  chart: '<path d="M5 20V10M12 20V4M19 20v-6"/>',
  infinity: '<path d="M18.5 8.5a3.5 3.5 0 0 1 0 7c-3 0-4-7-6.5-7a3.5 3.5 0 0 0 0 7c2.5 0 3.5-7 6.5-7z"/>',
  crown: '<path d="M3 17.5L2 8l5.5 3L12 5l4.5 6L22 8l-1 9.5zM4 20.5h16"/>',
  route: '<circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><path d="M8 18.5h5.5a4 4 0 0 0 0-8H10a3 3 0 0 1 0-6h5.5" stroke-dasharray="2.6 2.4"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  'star-fill': '<path class="f" d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8M9.5 17h5"/>',
  medal: '<circle cx="12" cy="15" r="5"/><path d="M14.6 10.6L17 3h-4l-1 4-1-4H7l2.4 7.6"/>',
  gift: '<path d="M3 9h18v4H3zM5 13v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7M12 9v12M12 9c-2 0-4.5-.6-4.5-2.7C7.5 4.5 9 3.5 10.2 4c1.4.6 1.8 3 1.8 5zM12 9c2 0 4.5-.6 4.5-2.7 0-1.8-1.5-2.8-2.7-2.3-1.4.6-1.8 3-1.8 5z"/>',
  chest: '<path d="M3 11a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 12h18M10.5 12h3v4h-3z"/>',
  // ---- currency (fixed colours)
  coin: '<circle cx="12" cy="12" r="9.3" style="fill:#e8b84a;stroke:#9a6a12;stroke-width:1.4"/><circle cx="12" cy="12" r="6.2" style="fill:none;stroke:#fff1c2;stroke-width:1.2;opacity:.75"/><path d="M12 8.2l1.1 2.7 2.7 1.1-2.7 1.1L12 15.8l-1.1-2.7L8.2 12l2.7-1.1z" style="fill:#9a6a12;stroke:none"/>',
  gem: '<path d="M7 3h10l4 6-9 12L3 9z" style="fill:#7be0ff;stroke:#2a8aa8;stroke-width:1.3;stroke-linejoin:round"/><path d="M3 9h18M7 3l5 6 5-6M12 9v12" style="fill:none;stroke:#fff;stroke-width:1;opacity:.7"/>',
  // ---- navigation / meta
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9h8M8 13h6"/>',
  bag: '<path d="M4 8h16l-1.5 12h-13zM8 8V6a4 4 0 0 1 8 0v2"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 19V5M20 15H6a2 2 0 0 0-2 2"/>',
  'book-open': '<path d="M12 6c-1.5-1.3-3.6-2-6-2H4v14h2c2.4 0 4.5.7 6 2 1.5-1.3 3.6-2 6-2h2V4h-2c-2.4 0-4.5.7-6 2zM12 6v14"/>',
  shirt: '<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7zM8 3l4 2 4-2"/>',
  cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
  'wifi-off': '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 5.2-2.7M15.5 10.2A10 10 0 0 1 19 12.5M12 20v.01"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  smartphone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4"/>',
  // ---- rakhsh / blessings / upgrades
  horse: '<path d="M13.2 3.2l2 4.2c3.3 1.2 5 2.8 4.8 4.2-.1 1-1.2 1.5-2.4 1.3l-2.2-.6c-1.2.6-2.4 1.3-3.2 2.5-.8 1.4-1.2 3.8-1.2 6.2H6c0-5.5 1.8-9.8 4.8-12.8l.4-2z"/><circle class="f" cx="15.4" cy="9.4" r=".9"/>',
  horseshoe: '<path d="M7 21v-9a5 5 0 0 1 10 0v9M7 15h3M14 15h3"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9.5C7.2 19.8 4 16.5 4 12V6z"/>',
  'shield-check': '<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9.5C7.2 19.8 4 16.5 4 12V6z"/><path d="M8.5 12l2.5 2.5 4.5-4.5"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10.5c0 5.4-7.5 10-7.5 10z"/>',
  zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  wind: '<path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  feather: '<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5zM16 8L2 22M17.5 15H9"/>',
  magnet: '<path d="M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  sparkle: '<path d="M11 3l1.5 4.5L17 9l-4.5 1.5L11 15l-1.5-4.5L5 9l4.5-1.5zM18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  // ---- beasts / relics
  paw: '<ellipse cx="7" cy="9" rx="1.8" ry="2.4"/><ellipse cx="12" cy="7.5" rx="1.8" ry="2.4"/><ellipse cx="17" cy="9" rx="1.8" ry="2.4"/><path d="M12 12c-3 0-5 2.3-5 4.6 0 1.6 1.2 2.6 2.6 2.6 1 0 1.6-.5 2.4-.5s1.4.5 2.4.5c1.4 0 2.6-1 2.6-2.6 0-2.3-2-4.6-5-4.6z"/>',
  claw: '<path d="M5 4c2 5 2 11 0 16M12 3c2 5 2 13 0 18M19 4c-2 5-2 11 0 16"/>',
  droplet: '<path d="M12 2.5s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  drops: '<path d="M8 3s4 4.5 4 7.5a4 4 0 0 1-8 0C4 7.5 8 3 8 3zM17 11s3.5 4 3.5 6.5a3.5 3.5 0 0 1-7 0c0-2.5 3.5-6.5 3.5-6.5z"/>',
  flame: '<path d="M12 2.5c2.5 3 5 5.5 5 9.5a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .2 1.2.8 2 1.7 2.4 0-2.5.3-4.7 1.3-6.9z"/>',
  cup: '<path d="M6 3h12c0 5-2.5 8-6 8s-6-3-6-8zM12 11v6M8 21h8M9 17h6"/>',
  mace: '<circle cx="12" cy="7" r="4.3"/><path d="M12 11.3V22M8.3 4.6L6 2.3M15.7 4.6L18 2.3M6.5 10.5L4 13M17.5 10.5l2.5 2.5"/>',
  fang: '<path d="M7 3c1 5 1 12 2 18 1-2 1.5-4 3-4s2 2 3 4c1-6 1-13 2-18-2 1.5-3 2-5 2S9 4.5 7 3z"/>',
  lasso: '<circle cx="11" cy="12" r="6"/><path d="M16.5 15l4 4M14 18l2 3"/>',
  spear: '<path d="M4 20L15 9"/><path class="f" d="M14.5 3.5L21 10l-6-1z"/>',
  skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.4 1.2 4 3 5v3a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-3c1.8-1 3-2.6 3-5a7 7 0 0 0-7-7z"/><circle class="f" cx="9.5" cy="10.5" r="1.3"/><circle class="f" cx="14.5" cy="10.5" r="1.3"/><path d="M11 17v2M13 17v2"/>',
  helmet: '<path d="M5 14a7 7 0 0 1 14 0v4H5zM5 14h14M12 3v4M9 18v3M15 18v3"/>',
  sword: '<path d="M21 3l-1.2 4.2L10.5 16.5l-3-3L17 3.9zM7.5 13.5l3 3M4.5 16.5l3 3M3 21l3-3"/>',
  // ---- actions / stats
  'arrow-up': '<path d="M12 20V5M5.5 11.5L12 4.5l6.5 7"/>',
  'arrow-down': '<path d="M12 4v15M5.5 12.5L12 19.5l6.5-7"/>',
  'arrow-left-right': '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
  // ---- settings
  music: '<path d="M9 18V5l11-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 15a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9H4zM16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10"/>',
  'speaker-off': '<path d="M4 9v6h4l5 4V5L8 9H4zM16 9l5 5M21 9l-5 5"/>',
  motion: '<path d="M3 8h9M2 12h8M3 16h6M17.5 5.5a7 7 0 1 0 0 13"/>',
  vibrate: '<path d="M9 4h6a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM11 18h2M3 9v6M21 9v6"/>',
  pointer: '<path d="M5 3l14 8-6 1.5L9.5 20z"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 15l-4.5-4.5L8 19"/>',
  hash: '<path d="M9 3L7 21M17 3l-2 18M4 9h16M3 15h16"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 12l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
};

/** Inline <svg> for an icon name. Unknown names fall back to `help` so a typo is visible, not invisible. */
export function icon(name, cls = '') {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || ICONS.help) + '</svg>';
}
export const hasIcon = (name) => !!ICONS[name];
export const ICON_NAMES = Object.keys(ICONS);

/** Colour of each blessing category (ribbon + icon tint) — see BLESSING_CATEGORIES. */
export const CATEGORY_COLOR = { defense: 'rose', skill: 'teal', exploration: 'gold', rakhsh: 'saffron', survival: 'green' };
/** SVG icon per blessing id. */
export const BLESSING_ICON = {
  divine_guard: 'shield', keen_eye: 'eye', treasure_path: 'coin', rakhsh_instinct: 'horse', flowing_wind: 'wind', cooling_shadow: 'sun',
  second_wind: 'heart', eagle_eye: 'target', magnet_rod: 'magnet', phoenix: 'feather', far_sight: 'compass', long_breath: 'wind',
};
/** SVG icon per rakhsh skill id. */
export const RAKHSH_SKILL_ICON = { warning: 'bell', trot: 'horseshoe', ward: 'shield', swift: 'wind', track: 'compass', heart: 'heart' };
/** SVG icon per upgrade key (رستم‌نامه). */
export const UPGRADE_ICON = { feather: 'feather', mace: 'mace', magnet: 'cup', headstart: 'zap', life: 'heart', coinmul: 'coin' };
/** SVG icon per khan / beast (index = khan). */
export const KHAN_ICON = ['paw', 'droplet', 'claw', 'sparkle', 'lasso', 'spear', 'skull'];
/** SVG icon per death cause. */
export const CAUSE_ICON = { lion: 'paw', thirst: 'sun', dragon: 'claw', witch: 'sparkle', olad: 'lasso', arjang: 'spear', div: 'skull', boss: 'hourglass', obstacle: 'alert', stumble: 'skull', quit: 'flag', timeout: 'hourglass' };
/** SVG icon per "next goal" kind. */
export const NEXT_ICON = { campaign: 'map', mission: 'scroll', upgrade: 'zap', endless: 'infinity' };
/** Icon shown for an unlock feed item. */
export const FEED_ICON = { mission: 'scroll', achievement: 'trophy', codex: 'book', bestiary: 'paw', treasure: 'gem', bond: 'horse' };

// QA hook (same convention as window.hk / window.UI in main.js): lets scripts/qa render an icon sheet.
if (typeof window !== 'undefined') window.HK_ICONS = { icon, ICON_NAMES };
