// Verifies every bayt in game/src/ui/codex-content.js against the Ganjoor text (cached in /tmp/ganjoor/<slug>.txt,
// produced by fetch_ganjoor.py) and every source anchor against the bayt range of its section.
// Usage: node verify_verses.mjs <path-to-codex-content.js> <ganjoor-cache-dir> [out.json]
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const [modPath, cacheDir, outPath] = process.argv.slice(2);
const m = await import(pathToFileURL(path.resolve(modPath)).href);

const verses = new Map(); // key slug#bn -> { t, where: [] }
const anchors = new Map(); // slug -> Set(bn)
const strings = [];
const walk = (o, where) => {
  if (!o || typeof o !== 'object') return;
  if (typeof o.t === 'string' && typeof o.m === 'string' && typeof o.slug === 'string' && typeof o.bn === 'number') {
    const k = o.slug + '#' + o.bn; if (!verses.has(k)) verses.set(k, { t: o.t, where: [] }); verses.get(k).where.push(where);
    return;
  }
  if (typeof o.slug === 'string' && typeof o.bn === 'number' && Object.keys(o).length <= 3) {
    if (!anchors.has(o.slug)) anchors.set(o.slug, new Set()); anchors.get(o.slug).add(o.bn); return;
  }
  for (const [k, v] of Object.entries(o)) { if (typeof v === 'string') strings.push([where + '.' + k, v]); else walk(v, where + '.' + k); }
};
for (const name of ['KHAN_LORE', 'CHARS', 'BEASTS', 'STORIES', 'SYMBOLS', 'VALUES', 'LANDS', 'FACT_ITEMS', 'RELIC_LORE']) walk(m[name], name);

const text = (slug) => {
  const f = path.join(cacheDir, slug.replace('/', '_') + '.txt');
  if (!fs.existsSync(f)) return null;
  const map = new Map();
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) { const i = line.indexOf('\t'); if (line.startsWith('bn') && i > 0) map.set(+line.slice(2, i), line.slice(i + 1).trim()); }
  return map;
};
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const report = { verses: verses.size, verseMismatches: [], anchorErrors: [], stringIssues: [], checkedSections: {} };
for (const [k, v] of verses) {
  const [slug, bn] = [k.slice(0, k.lastIndexOf('#')), +k.slice(k.lastIndexOf('#') + 1)];
  const sec = text(slug); report.checkedSections[slug] = sec ? sec.size : 'MISSING';
  if (!sec) { report.verseMismatches.push({ k, why: 'section not cached' }); continue; }
  const g = sec.get(bn);
  if (!g) { report.verseMismatches.push({ k, why: 'no such bayt' }); continue; }
  if (norm(g) !== norm(v.t)) report.verseMismatches.push({ k, ours: v.t, ganjoor: g, where: v.where });
}
for (const [slug, set] of anchors) {
  const sec = text(slug); if (!sec) { report.anchorErrors.push({ slug, why: 'section not cached' }); continue; }
  for (const bn of set) if (!sec.has(bn)) report.anchorErrors.push({ slug, bn });
}
// prose hygiene: no emoji, no stray Latin words inside Persian strings (allow none), no ASCII digits
for (const [where, s] of strings) {
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s)) report.stringIssues.push({ where, why: 'emoji', s });
  if (/[A-Za-z]{2,}/.test(s)) report.stringIssues.push({ where, why: 'latin', s });
  if (/[0-9]/.test(s)) report.stringIssues.push({ where, why: 'ascii digit', s });
  if (/\s{2,}/.test(s)) report.stringIssues.push({ where, why: 'double space', s });
}
console.log(JSON.stringify(report, null, 1));
if (outPath) fs.writeFileSync(outPath, JSON.stringify(report, null, 1));
process.exit(report.verseMismatches.length || report.anchorErrors.length ? 1 : 0);
