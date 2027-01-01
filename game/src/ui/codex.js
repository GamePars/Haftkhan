// Shahnameh encyclopaedia (شاهنامه‌نامه) — presentation. Rendered inside #meta-body by the delegating methods in ui.js
// (UI.codexTabs / UI.renderCodex / UI.codexDetail), which keep their names so the rest of ui.js merges cleanly.
//
// QA contract kept: the four card sections are tabs with `data-tab` (khans / chars / beasts / treasure — t_e2e.js counts
// exactly four), khan cards carry `data-card`, every detail view has a `[data-back]` button, treasure cards carry
// `.rel` (+ `.locked`), being cards carry `.beast`. Reading sections use `data-sec` unless FLAT_NAV is on (codex-content.js).
//
// Content rules enforced here: verse text is never altered (printed as stored, Nastaliq, one line per bayt); meanings
// sit in a separate «معنی و توضیح» block; sources are links titled «متن در گنجور» (never a raw URL); tradition, modern
// reading and game adaptation are labelled; Persian digits via faNum; inline SVG only; tap targets ≥ 44 px.
import './codex.css';
import { faNum } from '../core/util.js';
import { KHAN_CARDS, TREASURE, KHAN_MECHANICS } from './content.js';
import { RELIC_PERKS } from '../game/progression.js';
import { icon, KHAN_ICON } from './icons.js';
import { cxIcon, hasCxIcon } from './codex-icons.js';
import { SECTIONS, SECTION, KIND, KHAN_LORE_BY_ID, CHARS, BEASTS, STORIES, SYMBOLS, VALUES, LANDS, FACT_ITEMS, ganjoorUrl, bookName } from './codex-content.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"' : '&quot;' }[c]));
const ic = (name, cls = '') => (hasCxIcon(name) ? cxIcon(name, cls) : icon(name, cls));
const ORD = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم'];
const ENTRIES = { chars: Object.fromEntries(CHARS.map((c) => [c.id, c])), beasts: Object.fromEntries(BEASTS.map((b) => [b.key, b])), stories: Object.fromEntries(STORIES.map((s) => [s.id, s])), symbols: Object.fromEntries(SYMBOLS.map((s) => [s.id, s])), values: Object.fromEntries(VALUES.map((v) => [v.id, v])), lands: Object.fromEntries(LANDS.map((l) => [l.id, l])) };
const LISTS = { chars: CHARS, beasts: BEASTS, stories: STORIES, symbols: SYMBOLS, values: VALUES, lands: LANDS };

const kindChip = (kind) => { const k = KIND[kind] || KIND.shahnameh; return '<span class="cx-kind k-' + k[1] + '">' + esc(k[0]) + '</span>'; };
const ganjoorLink = (slug, bn, cls = 'cx-link') => '<a class="' + cls + '" href="' + ganjoorUrl(slug, bn) + '" target="_blank" rel="noopener" aria-label="متن در گنجور، ' + esc(bookName(slug)) + '، بیت ' + faNum(bn) + '">متن در گنجور</a>';

/** A bayt (immutable text, Nastaliq, both hemistichs on one line) with its meaning on a separate surface. */
const verseHtml = (v) => '<figure class="cx-verse">' +
  '<blockquote class="cx-bayt" dir="rtl"><p>' + esc(v.t) + '</p></blockquote>' +
  '<figcaption class="cx-mean"><span class="cx-mean-h">' + ic('book-open', 'xs') + 'معنی و توضیح</span><p>' + esc(v.m) + '</p>' + ganjoorLink(v.slug, v.bn, 'cx-link cx-vsrc') + '</figcaption></figure>';
const versesHtml = (vs) => (vs && vs.length ? '<div class="cx-verses">' + vs.map(verseHtml).join('') + '</div>' : '');

const proseHtml = (paras, kinds) => (paras || []).map((p, i) => {
  const k = kinds && kinds[i];
  return (k && k !== 'shahnameh' ? '<div class="cx-pkind">' + kindChip(k) + '</div>' : '') + '<p>' + esc(p) + '</p>';
}).join('');

const sourcesHtml = (list, intro) => (list && list.length ? '<footer class="cx-src"><span class="cx-src-h">' + ic('scroll', 'xs') + 'منبع</span>' +
  (intro ? '<p>' + esc(intro) + '</p>' : '') +
  '<ul>' + list.map((s) => '<li>' + ganjoorLink(s.slug, s.bn) + '<span>' + esc(bookName(s.slug)) + '، بیت ' + faNum(s.bn) + '</span></li>').join('') + '</ul></footer>' : '');

const noteHtml = (note, src, kind) => (note ? '<aside class="cx-note">' + ic('info') + '<div>' + (kind && kind !== 'shahnameh' ? kindChip(kind) : '') + '<b>نکته</b><p>' + esc(note) + '</p>' + (src && src.length ? '<p class="cx-note-src">' + src.map((s) => ganjoorLink(s.slug, s.bn)).join('') + '</p>' : '') + '</div></aside>' : '');

const targetName = (ref) => {
  const i = ref.indexOf(':'), tab = ref.slice(0, i), id = ref.slice(i + 1);
  if (tab === 'khans') return KHAN_CARDS[+id]?.name;
  if (tab === 'treasure') return TREASURE.find((t) => t.id === id)?.name;
  return ENTRIES[tab]?.[id]?.name;
};
const relatedHtml = (related) => {
  const items = (related || []).map((r) => [r, targetName(r)]).filter((x) => x[1]);
  return items.length ? '<nav class="cx-related" aria-label="مطالب مرتبط"><span class="cx-related-h">مطالب مرتبط</span>' +
    items.map(([r, n]) => '<button type="button" class="cx-chip" data-go="' + r + '">' + esc(n) + '</button>').join('') + '</nav>' : '';
};

const badge = (name, cls = '') => '<span class="cx-badge ' + cls + '">' + ic(name) + '</span>';
const tagsHtml = (tags) => (tags && tags.length ? '<span class="cx-tags">' + tags.map((t) => '<i>' + esc(t) + '</i>').join('') + '</span>' : '');
const clampText = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…');

export const Codex = {
  // ------------------------------------------------------------------ navigation (used by UI.codexTabs)
  navHtml(tab) {
    const rows = [1, 2].map((r) => SECTIONS.filter((s) => s.row === r)).filter((r) => r.length);
    const btn = (s) => '<button type="button" role="tab" class="cx-tab' + (s.key === tab ? ' on' : '') + '" ' + (s.row === 1 ? 'data-tab' : 'data-sec') + '="' + s.key + '" aria-selected="' + (s.key === tab) + '">' + esc(s.title) + '</button>';
    if (rows.length === 1) return '<div class="cx-nav one" role="tablist" aria-label="بخش‌های شاهنامه‌نامه">' + rows[0].map(btn).join('') + '</div>';
    return '<div class="cx-nav" role="tablist" aria-label="بخش‌های شاهنامه‌نامه">' + rows[0].map(btn).join('') + '</div>' +
      '<div class="cx-nav sub" role="tablist" aria-label="خواندنی‌های شاهنامه">' + rows[1].map(btn).join('') + '</div>';
  },
  tabsHtml(tab) { return this.navHtml(tab); },

  // ------------------------------------------------------------------ entry point
  /** `ui._codexView` is a one-shot request for a detail view ({type:'khan'|'entry'|'relic'}); it is consumed here. */
  render(ui, d, tab) {
    tab = SECTION[tab] ? tab : 'khans';
    ui._codexTab = tab;
    const view = ui._codexView || null; ui._codexView = null;
    const body = ui.el['meta-body'];
    const q = view ? '' : (ui._codexQ || '');
    let html;
    if (view?.type === 'khan') html = this.khanHtml(ui, d, view.i);
    else if (view?.type === 'relic') html = this.relicHtml(ui, d, view.id);
    else if (view?.type === 'entry') html = this.entryHtml(ui, view.tab, view.id);
    else html = this.navHtml(tab) + this.searchHtml(tab, q) + '<div data-list>' + this.listInnerHtml(d, tab, q) + '</div>';
    body.innerHTML = html;
    this.fitVerses(body);
    this.bind(ui, d, body, tab);
    const active = body.querySelector('.cx-nav .on');
    if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest', inline: 'center' });
  },
  /** Keep every bayt on one line at ≥ 18 px: when a line is wider than its column, tighten letter/word spacing in two
   *  steps (never the text, never below the minimum size). Re-run after render and after text-scale changes. */
  fitVerses(root) {
    root.querySelectorAll('.cx-bayt p').forEach((p) => {
      const fig = p.closest('.cx-verse'); fig.classList.remove('tight', 'xtight');
      if (p.scrollWidth <= p.clientWidth + 1) return;
      fig.classList.add('tight');
      if (p.scrollWidth <= p.clientWidth + 1) return;
      fig.classList.add('xtight');
    });
  },
  /** Show a khan card (UI.codexDetail keeps this entry point for the QA scripts). */
  khan(ui, d, i) { ui._codexView = { type: 'khan', i }; ui.openMeta('codex'); },

  // ------------------------------------------------------------------ list views
  searchHtml(tab, q) {
    return '<label class="cx-search">' + ic('search') + '<input type="search" data-q placeholder="جست‌وجو در شاهنامه‌نامه" aria-label="جست‌وجو در شاهنامه‌نامه" value="' + esc(q) + '" autocomplete="off"></label>';
  },
  listInnerHtml(d, tab, q) {
    if (q) return this.resultsHtml(d, q);
    const sec = SECTION[tab];
    let inner = '';
    if (tab === 'khans') inner = this.khansHtml(d);
    else if (tab === 'treasure') inner = this.treasuryHtml(d);
    else if (tab === 'facts') inner = this.factsHtml();
    else if (tab === 'beasts') inner = this.beastsHtml(d);
    else inner = this.entriesHtml(tab);
    return '<p class="cx-intro">' + esc(sec.intro) + '</p>' + inner;
  },
  khanCard(d, i) {
    const c = KHAN_CARDS[i], un = !!d.codex[i], lore = KHAN_LORE_BY_ID[c.id];
    return '<button type="button" class="cx-card khan' + (un ? '' : ' locked') + '" data-card="' + i + '" aria-label="' + esc(c.title + '، ' + c.name + (un ? '' : ' — هنوز گشوده نشده')) + '">' +
      badge(un ? KHAN_ICON[i] : 'lock') + '<span class="cx-kicker">' + esc(c.title) + '</span><span class="cx-title">' + esc(c.name) + '</span>' +
      '<span class="cx-lead">' + esc(un ? clampText(lore.retell[0], 96) : lore.teaser) + '</span>' +
      '<span class="cx-state">' + (un ? 'بخوانید' + icon('chevron-left', 'xs') : 'با رسیدن به این خان گشوده می‌شود') + '</span></button>';
  },
  khansHtml(d) { return '<div class="cx-grid">' + KHAN_CARDS.map((c, i) => this.khanCard(d, i)).join('') + '</div>'; },
  entryCard(tab, e, extra = '') {
    return '<button type="button" class="cx-card entry" data-entry="' + tab + ':' + esc(e.id || e.key) + '"' + extra + '>' + badge(e.icon) +
      '<span class="cx-title">' + esc(e.name) + '</span>' + (e.epithet ? '<span class="cx-kicker">' + esc(e.epithet) + '</span>' : '') +
      '<span class="cx-lead">' + esc(e.lead) + '</span>' + tagsHtml(e.tags) + '</button>';
  },
  entriesHtml(tab) {
    const wide = tab === 'stories' || tab === 'values';
    return '<div class="cx-grid' + (wide ? ' rows' : '') + '">' + LISTS[tab].map((e) => this.entryCard(tab, e)).join('') + '</div>';
  },
  beastCard(b, d) {
    const seen = b.khan != null && d && d.bestiary && d.bestiary[b.key];
    const kicker = b.khan != null ? 'خان ' + ORD[b.khan] : 'دنیای شاهنامه';
    return '<button type="button" class="beast cx-card entry" data-key="' + b.key + '" data-entry="beasts:' + b.key + '">' + badge(b.icon) +
      '<span class="cx-kicker">' + kicker + '</span>' + (b.kind === 'game' ? kindChip('game') : '') +
      '<span class="cx-title">' + esc(b.name) + '</span><span class="cx-lead">' + esc(b.lead) + '</span>' +
      (b.khan != null && !seen ? '<span class="cx-state">' + icon('eye', 'xs') + 'در بازی هنوز ندیده‌ای</span>' : '') + '</button>';
  },
  beastsHtml(d) {
    const main = BEASTS.filter((b) => b.group !== 'other'), other = BEASTS.filter((b) => b.group === 'other');
    return '<div class="cx-grid">' + main.map((b) => this.beastCard(b, d)).join('') + '</div>' +
      (other.length ? '<h3 class="cx-sub">موجودهای دیگرِ دنیای شاهنامه</h3><div class="cx-grid">' + other.map((b) => this.beastCard(b, d)).join('') + '</div>' : '');
  },
  treasuryHtml(d) {
    const own = TREASURE.map((t) => d.treasure.includes(t.id)), n = own.filter(Boolean).length, total = TREASURE.length;
    const shelf = '<div class="cx-shelf' + (n === total ? ' full' : '') + '" role="img" aria-label="' + faNum(n) + ' یادگار از ' + faNum(total) + ' بر جای خود است">' +
      TREASURE.map((t, i) => '<span class="cx-ped' + (own[i] ? ' full' : ' empty') + '">' + (own[i] ? ic(t.icon) : icon('lock', 's')) + '</span>').join('') + '</div>';
    const status = n === total
      ? '<p class="cx-complete">' + ic('trophy', 's') + 'هر هفت یادگار بر جای خود است؛ تو هم مثل رستم راهِ هفت‌خان را تا پایان رفتی.</p>'
      : '<p class="cx-progress">' + faNum(n) + ' یادگار از ' + faNum(total) + ' بر جای خود است؛ ' + faNum(total - n) + ' جای خالی مانده است.</p>';
    const cards = '<div class="cx-grid">' + TREASURE.map((t, i) => {
      const o = own[i], perk = RELIC_PERKS[t.id]?.desc;
      return '<button type="button" class="rel cx-card relic' + (o ? '' : ' locked') + '" data-relic="' + t.id + '">' + badge(o ? t.icon : 'lock') +
        '<span class="cx-kicker">یادگارِ خان ' + ORD[t.khan] + '</span><span class="cx-title">' + esc(o ? t.name : 'یادگاری گشوده‌نشده') + '</span>' +
        '<span class="cx-lead">' + esc(o ? t.desc : t.hint) + '</span>' +
        (perk ? '<span class="cx-perk' + (o ? '' : ' locked') + '">' + icon(o ? 'star' : 'lock', 'xs') + (o ? 'نیرویش در بازی: ' : 'نیرویش خواهد بود: ') + esc(perk) + '</span>' : '') +
        '<span class="cx-state">' + (o ? 'داستانش را بخوانید' + icon('chevron-left', 'xs') : 'هنوز به دست نیامده') + '</span></button>';
    }).join('') + '</div>';
    return shelf + status + cards + '<p class="cx-caption">یادگارها ساختهٔ بازی‌اند؛ شاهنامه فهرستی از «هفت یادگار» ندارد. اما هر کدام به یک لحظهٔ راستینِ داستان وصل است و بیتِ همان لحظه با آن می‌آید.</p>';
  },
  factsHtml(list = FACT_ITEMS) {
    return '<ul class="cx-facts">' + list.map((f) => '<li>' + ic('star', 'xs') + '<div><p>' + esc(f.text) + '</p>' +
      (f.src ? '<p class="cx-fact-src">' + ganjoorLink(f.src.slug, f.src.bn) + '<span>' + esc(bookName(f.src.slug)) + '، بیت ' + faNum(f.src.bn) + '</span></p>' : '') +
      (f.link ? '<p class="cx-fact-src"><a class="cx-link" href="' + esc(f.link.url) + '" target="_blank" rel="noopener">' + esc(f.link.label) + '</a></p>' : '') +
      '</div></li>').join('') + '</ul>';
  },
  /** Cross-section search over titles, leads, tags and (for unlocked khans) retellings. */
  resultsHtml(d, q) {
    const needle = q.toLowerCase();
    const hit = (e) => [e.name, e.lead, e.epithet, (e.tags || []).join(' ')].join(' ').toLowerCase().includes(needle);
    const out = []; let count = 0;
    const khanHits = KHAN_CARDS.map((c, i) => [c, i]).filter(([c, i]) => d.codex[i] && (c.name + ' ' + KHAN_LORE_BY_ID[c.id].retell.join(' ')).toLowerCase().includes(needle));
    if (khanHits.length) { count += khanHits.length; out.push('<h3 class="cx-sub">هفت‌خان</h3><div class="cx-grid">' + khanHits.map(([, i]) => this.khanCard(d, i)).join('') + '</div>'); }
    for (const tab of ['chars', 'beasts', 'stories', 'symbols', 'values', 'lands']) {
      const hits = LISTS[tab].filter(hit);
      if (hits.length) { count += hits.length; out.push('<h3 class="cx-sub">' + esc(SECTION[tab].title) + '</h3><div class="cx-grid' + (tab === 'stories' || tab === 'values' ? ' rows' : '') + '">' + hits.map((e) => this.entryCard(tab, e)).join('') + '</div>'); }
    }
    const facts = FACT_ITEMS.filter((f) => f.text.toLowerCase().includes(needle));
    if (facts.length) { count += facts.length; out.push('<h3 class="cx-sub">' + esc(SECTION.facts.title) + '</h3>' + this.factsHtml(facts)); }
    return out.length ? '<p class="cx-intro">' + faNum(count) + ' نوشته برای «' + esc(q) + '» پیدا شد.</p>' + out.join('') :
      '<div class="empty">' + ic('search', 'l') + 'چیزی برای «' + esc(q) + '» پیدا نشد. واژهٔ دیگری بیازما؛ مثلاً «رخش»، «سیمرغ» یا «کمند».</div>';
  },

  // ------------------------------------------------------------------ detail views
  backHtml(label) { return '<button class="btn ghost cx-back" type="button" data-back>' + icon('back') + 'بازگشت' + (label ? ' به ' + esc(label) : '') + '</button>'; },
  headHtml(e, sectionTitle) {
    return '<div class="cx-head">' + badge(e.icon, 'lg') + '<div class="cx-head-text">' + (sectionTitle ? '<div class="cx-kicker">' + esc(sectionTitle) + '</div>' : '') +
      '<h2 class="h1">' + esc(e.name) + '</h2>' + (e.epithet ? '<p class="cx-epithet">' + esc(e.epithet) + '</p>' : '') + '</div>' +
      (e.kind && e.kind !== 'shahnameh' ? kindChip(e.kind) : '') + '</div>';
  },
  entryHtml(ui, tab, id) {
    const e = ENTRIES[tab]?.[id];
    if (!e) return this.backHtml() + '<div class="empty">این نوشته پیدا نشد.</div>';
    const sec = SECTION[tab];
    let html = this.backHtml(sec.title) + '<article class="cx-detail">' + this.headHtml(e, sec.title) +
      (e.lead ? '<p class="cx-lead-text">' + esc(e.lead) + '</p>' : '') + tagsHtml(e.tags);
    if (tab === 'values') {
      html += '<section class="cx-block"><h3 class="h3">' + ic('scroll', 'xs') + 'در داستان</h3><div class="cx-prose"><p>' + esc(e.moment) + '</p></div></section>' + versesHtml(e.verses) +
        '<section class="cx-block cx-reflect">' + kindChip('reading') + '<h3 class="h3">' + ic('sparkle', 'xs') + 'برای اندیشیدن</h3><div class="cx-prose"><p>' + esc(e.reflect) + '</p></div></section>';
    } else if (tab === 'stories') {
      html += e.parts.map((p) => '<section class="cx-block"><h3 class="h3">' + esc(p.h) + '</h3><div class="cx-prose">' + p.p.map((t) => '<p>' + esc(t) + '</p>').join('') + '</div>' + versesHtml(p.verses) +
        (p.link != null ? '<button type="button" class="cx-chip cx-linkchip" data-go="khans:' + p.link + '">' + icon('book-open', 'xs') + 'بیت‌ها و معنیِ ' + esc(KHAN_CARDS[p.link].name) + '</button>' : '') + '</section>').join('');
    } else {
      html += '<div class="cx-prose">' + proseHtml(e.paras || e.text, e.parasKind) + '</div>' + versesHtml(e.verses);
      if (e.culture) html += '<section class="cx-block cx-reflect">' + kindChip('reading') + '<h3 class="h3">' + ic('sparkle', 'xs') + 'نگاهِ امروزی</h3><div class="cx-prose"><p>' + esc(e.culture) + '</p></div></section>';
      if (e.game) html += '<aside class="cx-game">' + kindChip('game') + '<p>' + esc(e.game) + '</p></aside>';
    }
    html += noteHtml(e.note, e.noteSrc, e.noteKind) + sourcesHtml(e.sources, 'روایت و بیت‌ها از شاهنامهٔ فردوسی.') + relatedHtml(e.related) + '</article>';
    return html;
  },
  khanHtml(ui, d, i) {
    const c = KHAN_CARDS[i], lore = KHAN_LORE_BY_ID[c.id];
    if (!c) return this.backHtml() + '<div class="empty">این خان پیدا نشد.</div>';
    const other = KHAN_CARDS.map((k, j) => [k, j]).filter(([, j]) => j !== i && d.codex[j]);
    return this.backHtml('هفت‌خان') + '<article class="cx-detail khan">' +
      '<div class="cx-head">' + badge(KHAN_ICON[i], 'lg') + '<div class="cx-head-text"><div class="cx-kicker">' + esc(c.title) + ' از هفت</div><h2 class="h1">' + esc(c.name) + '</h2></div>' + kindChip('shahnameh') + '</div>' +
      '<p class="cx-lead-text">' + esc(c.setting) + '</p>' +
      '<section class="cx-block"><h3 class="h3">' + ic('book-open', 'xs') + 'روایت</h3><div class="cx-prose">' + lore.retell.map((p) => '<p>' + esc(p) + '</p>').join('') + '</div></section>' +
      versesHtml(lore.verses) + noteHtml(lore.note, lore.noteSrc) +
      (KHAN_MECHANICS[i] ? '<aside class="cx-game">' + kindChip('game') + '<p>آزمونِ این خان در بازی: ' + esc(KHAN_MECHANICS[i]) + '. این بخش ساختهٔ بازی است، نه متن شاهنامه.</p></aside>' : '') +
      sourcesHtml(lore.sources, 'روایت و بیت‌ها از شاهنامهٔ فردوسی.') + relatedHtml(lore.related) +
      (other.length ? '<nav class="cx-related" aria-label="خان‌های گشوده‌شده"><span class="cx-related-h">خان‌های دیگر</span>' + other.map(([k, j]) => '<button type="button" class="cx-chip" data-go="khans:' + j + '">' + esc(k.title + '، ' + k.name) + '</button>').join('') + '</nav>' : '') +
      '</article>';
  },
  relicHtml(ui, d, id) {
    const t = TREASURE.find((x) => x.id === id);
    if (!t) return this.backHtml() + '<div class="empty">این یادگار پیدا نشد.</div>';
    const own = d.treasure.includes(id);
    let html = this.backHtml('گنجینه') + '<article class="cx-detail relic' + (own ? ' owned' : ' locked') + '">' +
      '<div class="cx-head">' + badge(own ? t.icon : 'lock', 'lg') + '<div class="cx-head-text"><div class="cx-kicker">یادگارِ خان ' + ORD[t.khan] + '</div><h2 class="h1">' + esc(own ? t.name : 'یادگاری گشوده‌نشده') + '</h2></div>' +
      '<span class="cx-kind ' + (own ? 'k-gold' : 'k-slate') + '">' + (own ? 'بر جای خود است' : 'هنوز به دست نیامده') + '</span></div>';
    const perk = RELIC_PERKS[id]?.desc;
    if (own) {
      html += '<section class="cx-block"><h3 class="h3">' + ic('book-open', 'xs') + 'در شاهنامه</h3><div class="cx-prose"><p>' + esc(t.story) + '</p></div></section>' + versesHtml(t.verses) +
        '<section class="cx-block cx-reflect">' + kindChip('reading') + '<h3 class="h3">' + ic('sparkle', 'xs') + 'این یادگار چه می‌گوید؟</h3><div class="cx-prose"><p>' + esc(t.symbol) + '</p></div></section>' +
        (perk ? '<aside class="cx-game">' + kindChip('game') + '<p>نیرویش در بازی: ' + esc(perk) + '.</p></aside>' : '') +
        sourcesHtml([], 'روایت و بیت از شاهنامهٔ فردوسی (پیوندِ هر بیت بالای آن). یادگارِ فیزیکی ساختهٔ بازی است.');
    } else {
      html += '<div class="cx-prose"><p>' + esc(t.hint) + '</p></div>' +
        '<aside class="cx-game">' + kindChip('game') + '<p>در بازی، این یادگار با فتحِ ' + esc(t.unlock) + ' به دست می‌آید' + (perk ? ' و نیرویش این است: ' + esc(perk) : '') + '.</p></aside>';
    }
    return html + relatedHtml(['khans:' + t.khan, 'treasure:' + id]) + '</article>';
  },

  // ------------------------------------------------------------------ binding
  bind(ui, d, body, tab) {
    body.querySelectorAll('[data-tab],[data-sec]').forEach((b) => ui.tap(b, () => {
      ui._codexTab = b.dataset.tab || b.dataset.sec; ui._codexQ = ''; ui.openMeta('codex');
    }, 'click'));
    const back = body.querySelector('[data-back]');
    if (back) ui.tap(back, () => ui.openMeta('codex'), 'close');
    this.bindCards(ui, d, body);
    const input = body.querySelector('[data-q]');
    if (input) {
      input.addEventListener('input', () => {
        ui._codexQ = input.value.trim();
        const list = body.querySelector('[data-list]');
        if (list) { list.innerHTML = this.listInnerHtml(d, tab, ui._codexQ); this.bindCards(ui, d, list); }
      });
      // keyboard: submit does nothing (search is live); prevent the page from scrolling on Enter
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    }
  },
  bindCards(ui, d, root) {
    root.querySelectorAll('[data-card]').forEach((el) => ui.tap(el, () => {
      const i = +el.dataset.card;
      if (!d.codex[i]) { ui.toast('این خان هنوز گشوده نشده؛ در بازی به آن که برسی، خوانده می‌شود.', 'warn'); return; }
      this.khan(ui, d, i);
    }, 'open'));
    root.querySelectorAll('[data-entry]').forEach((el) => ui.tap(el, () => {
      const i = el.dataset.entry.indexOf(':');
      ui._codexView = { type: 'entry', tab: el.dataset.entry.slice(0, i), id: el.dataset.entry.slice(i + 1) }; ui.openMeta('codex');
    }, 'open'));
    root.querySelectorAll('[data-relic]').forEach((el) => ui.tap(el, () => { ui._codexView = { type: 'relic', id: el.dataset.relic }; ui.openMeta('codex'); }, 'open'));
    root.querySelectorAll('[data-go]').forEach((el) => ui.tap(el, () => {
      const ref = el.dataset.go, i = ref.indexOf(':'), t = ref.slice(0, i), id = ref.slice(i + 1);
      if (t === 'khans') { if (d.codex[+id]) this.khan(ui, d, +id); else ui.toast('این خان هنوز گشوده نشده است.', 'warn'); return; }
      ui._codexTab = t; ui._codexView = t === 'treasure' ? { type: 'relic', id } : { type: 'entry', tab: t, id }; ui.openMeta('codex');
    }, 'open'));
  },
};
