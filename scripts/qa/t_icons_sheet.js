// Icon sheet: renders every inline SVG icon of ui/icons.js at 24 px and 48 px (the sizes the UI uses) for visual QA.
// Run via hk_harness.py --w 1200 --h 1100 --shot <png>  (window.HK_ICONS is exposed by icons.js for QA).
(() => {
  const names = window.HK_ICONS.ICON_NAMES, icon = window.HK_ICONS.icon;
  const sheet = document.createElement('div');
  sheet.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:#121a3a;color:#fff8e7;font:11px Vazirmatn,sans-serif;padding:10px;display:grid;grid-template-columns:repeat(10,1fr);gap:6px;direction:ltr';
  for (const name of names) {
    const cell = document.createElement('div');
    cell.style.cssText = 'display:grid;grid-template-columns:52px 28px;align-items:center;justify-content:center;gap:4px;padding:6px 4px;border-radius:8px;background:rgba(255,255,255,.06)';
    const big = document.createElement('div'); big.style.cssText = 'color:#ffd873;display:grid;place-items:center'; big.innerHTML = icon(name, 'xxl');
    const small = document.createElement('div'); small.style.cssText = 'color:#e9dcc0;display:grid;place-items:center'; small.innerHTML = icon(name);
    const label = document.createElement('span'); label.textContent = name; label.style.cssText = 'grid-column:1/3;font-size:10px;color:#b8a98a;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    cell.append(big, small, label); sheet.appendChild(cell);
  }
  document.body.appendChild(sheet);
  sheet.querySelectorAll('svg').forEach((svg) => { svg.style.fill = 'none'; svg.style.stroke = 'currentColor'; svg.style.strokeLinecap = 'round'; svg.style.strokeLinejoin = 'round'; });
  sheet.querySelectorAll('.f').forEach((p) => { p.style.fill = 'currentColor'; p.style.stroke = 'none'; });
  return JSON.stringify({ count: names.length });
})()
