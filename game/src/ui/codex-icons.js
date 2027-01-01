// Local inline SVG glyphs for the Shahnameh encyclopaedia — same 24×24 grid and stroke conventions as ui/icons.js
// (class "ic", currentColor stroke, round caps; sub-shapes with class "f" are filled). Kept here so icons.js stays
// owned by the UI stream. No emoji anywhere.
export const CX_ICONS = {
  mountain: '<path d="M3 19l6-11 4 7 3-5 5 9z"/><path d="M8.2 10.6l1.8 2.2 1.6-1.6"/>',
  wing: '<path d="M4 19c1-7.5 6-13.5 16-15.5-1 5.5-3.2 9-6.5 11l-4.5 1-2 3z"/><path d="M9 14.5l7-6.5"/>',
  flower: '<path d="M7 4v5a5 5 0 0 0 10 0V4l-2.5 2.5L12 4l-2.5 2.5z"/><path d="M12 14v7M12 17.5c-2 0-3.5-1-4-3M12 18.5c2 0 3.5-1 4-3"/>',
  ewe: '<circle cx="10.5" cy="12.5" r="5.5"/><circle cx="18" cy="10.5" r="3"/><path d="M7.5 17.5V21M11 17.5V21M14 17l.5 4M20.2 8c.8-.6 1.5-.6 2.2-.1"/>',
  horned: '<path d="M6.5 9.5C4.5 7.5 4 5 4.5 3c1.5 1 3 2.2 3.6 4.4M17.5 9.5c2-2 2.5-4.5 2-6.5-1.5 1-3 2.2-3.6 4.4"/><circle cx="12" cy="13.5" r="6"/><circle class="f" cx="9.5" cy="12.5" r="1.2"/><circle class="f" cx="14.5" cy="12.5" r="1.2"/><path d="M9.5 16.8c.8.6 1.6.9 2.5.9s1.7-.3 2.5-.9"/>',
  tiger: '<path d="M8 3l4 2 4-2 3 3-2 3 1 12H6l1-12-2-3z"/><circle class="f" cx="10" cy="11" r=".9"/><circle class="f" cx="14" cy="13.5" r=".9"/><circle class="f" cx="10.8" cy="16" r=".9"/><circle class="f" cx="13.8" cy="8.6" r=".9"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  pedestal: '<path d="M5 20h14M7 20v-3h10v3M8.5 17v-2.5h7V17"/><path d="M12 3l1.9 4 4.4.6-3.2 3.1.8 4.4L12 13l-3.9 2.1.8-4.4L5.7 7.6l4.4-.6z"/>',
  cave: '<path d="M3 20l6-11 4 7 3-5 5 9z"/><path d="M9.5 20c0-3 1.2-5.5 2.8-6.5 1.6 1 2.8 3.5 2.8 6.5"/>',
};

/** Inline <svg> for a local glyph name (same markup contract as icons.js `icon()`). */
export const cxIcon = (name, cls = '') =>
  '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (CX_ICONS[name] || '') + '</svg>';
export const hasCxIcon = (name) => Object.prototype.hasOwnProperty.call(CX_ICONS, name);
