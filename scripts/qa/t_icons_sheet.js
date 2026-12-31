// Icon sheet: renders every inline SVG icon of ui/icons.js on a grid for visual QA. Run via hk_harness.py --shot.
(() => {
  const sheet = document.createElement('div');
  sheet.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;background:#131a3a;color:#fff8e7;font:12px Vazirmatn,sans-serif;padding:12px;display:grid;grid-template-columns:repeat(12,1fr);gap:6px;direction:ltr';
  const names = window.HK_ICONS.ICON_NAMES, icon = window.HK_ICONS.icon;
  for (const name of names) {
    const cell = document.createElement('div');
    cell.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 2px;border-radius:8px;background:rgba(255,255,255,.06)';
    const box = document.createElement('div');
    box.style.cssText = 'color:#ffd873';
    box.innerHTML = icon(name, 'l');
    const label = document.createElement('span'); label.textContent = name; label.style.cssText = 'font-size:9px;color:#e9dcc0;text-align:center;word-break:break-all';
    cell.appendChild(box); cell.appendChild(label); sheet.appendChild(cell);
  }
  document.body.appendChild(sheet);
  sheet.querySelectorAll('svg').forEach((svg) => { svg.style.fill = 'none'; svg.style.stroke = '#ffd873'; svg.style.strokeWidth = '1.75'; svg.style.strokeLinecap = 'round'; svg.style.strokeLinejoin = 'round'; });
  sheet.querySelectorAll('.f').forEach((p) => { p.style.fill = '#ffd873'; p.style.stroke = 'none'; });
  return JSON.stringify({ count: names.length });
})()
