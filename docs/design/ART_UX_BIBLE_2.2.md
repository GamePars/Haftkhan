# Haft Khan 2.2.0 — Art & UX Bible (single source of truth for the rebuild)

Persian 3D endless runner «هفت‌خان — رستم و رخش در راه مازندران». Stack: three.js r170 + Vite 7 (single-file
`dist/index.html`, used by Capacitor 9 Android). This document is the shared brief for every work stream of 2.2.0.
Read §0, §1, §8, §9 fully; then your own section.

---

## 0. Goals, constraints, non-negotiables

**Goal of 2.2.0.** Move the game from "functional but generic" to a modern, polished, SOTA mobile runner:
(a) UI/UX — layouts, flows, typography and components at the level of top runners (Subway Surfers 2023+, Temple Run 2,
Sonic Dash, Disney/Aarger-studio polish), (b) 3D art rebuilt in Blender (characters, props, obstacles, environment),
(c) readable, calm in-run messaging, (d) epic, varied music.

**Non-negotiables**
- Persian, RTL everywhere. Persian numerals by default (`faNum`/`faSplit`, digit mode option kept).
- Offline-first. No network assets. Everything is bundled (single-file build).
- Shahnameh text is verified scholarship (`docs/research/haft-khan-shahnameh.md`): never edit verses/lore wording.
- Game logic contracts stay intact: spawner fairness, boss rules, save schema, telemetry event names, tests.
- Target device: mid-range Android WebView, portrait phone first (390×844 reference), landscape phone (844×390) and
  tablet must also look right. 30–60 fps. Draw calls ≤ ~120 and ≤ ~250k triangles on `medium`.
- No emoji in UI (inconsistent on Android WebView and reads as cheap). Use inline SVG icons.
- Accessibility kept: reduced motion, shake toggle, text scale (100/115/130 %), low-flash, Persian/Latin digits.

**Performance rules for 3D**: share materials/geometry, instance repeated props, no per-frame allocations in hot loops,
shadow map 2048 on high / 1024 medium, frustum-culled objects, pooled obstacles/coins (already there).

---

## 1. Art direction — «Stylized Persian Epic»

A painterly, saturated, storybook 3D look: clean stylized shapes with smooth shading, two-tone soft lighting bands,
warm key light + cool sky fill, bright rim light on heroes, soft real shadows + blob shadows for grounding,
atmospheric fog with a tinted horizon, Persian architecture and flora as set dressing, miniature-painting palette.

- **Palette anchors**: lapis night (`#131a3a`, `#1b2a66`), gold (`#e8b84a`, `#ffd873`), turquoise (`#2bb3a3`,
  `#7be0c8`), saffron (`#f09a35`), rose (`#e0708a`), ivory (`#fff8e7`, `#e9dcc0`). Danger is always rose/red-orange;
  reward is always gold/turquoise — never swapped.
- **Lighting** (world): HemisphereLight (sky tint / ground tint per zone) + one DirectionalLight key with shadows
  (warm), rim light + sun specular in the shared toon shader (`gfx/stylize.js`). Soft ramp `smooth` by default.
- **Outlines**: thin inverted-hull outlines on the hero and bosses only (thickness ≈ 0.02 world units).
- **Camera**: portrait three-quarter chase cam, lower and closer than 2.1 so the hero fills the lower third and the
  road vanishing point sits high; subtle lane-lean, FOV easing with speed, landing dip, speed streaks.
- **Composition**: the middle column of the screen stays clear for the road; UI lives in the top 18 % and bottom 22 %
  "dead zones", plus the sides.
- **Motion**: eased, springy micro-animations (buttons 120 ms, cards 220 ms, screens 320 ms); staggered reveals;
  nothing flashes more than 3 times a second (low-flash mode removes flashes).
- **Zone palettes** (`src/world/zones.js`) stay the source of truth per khan; each khan must be identifiable in
  1 second of gameplay: (1) lion grove — dawn meadow, warm green/gold, reeds & cypresses; (2) thirst desert —
  noon sand, bleached light, mirage haze; (3) dragon night — teal dusk → dark indigo, mist, fire glow; (4) witch
  spring — violet/pink twilight garden, glowing spores; (5) Olad border — ochre steppe at golden hour, banners;
  (6) Arjang camp — scorched night camp, embers, torches; (7) Div Sepid's cave — icy blue-white, snow, crystals.

---

## 2. Typography

Files (OFL, bundled in `game/src/assets/fonts/`, already subset):

| Family | File | Weights | Role |
|---|---|---|---|
| **Lalezar** | Lalezar.woff2 | 400 | Display: game logo, screen titles, CTA labels, big numbers (score), khan names |
| **Estedad** | Estedad.woff2 (variable) | 100–900 (use 600/700/800) | Headings, labels, buttons, tabs, card titles |
| **Vazirmatn** | Vazirmatn-Variable.woff2 (variable) | 100–900 (400/500/700) | Body copy, descriptions, numbers (tabular), captions |
| **Markazi Text** | Markazi.woff2 (variable) | 400–700 (500/600) | Literary prose: lore, codex summaries, tips |
| **Noto Nastaliq Urdu** | Nastaliq.woff2 (variable) | 400–700 | Shahnameh verses and the app tagline only; line-height ≥ 2.3, centered, never below 18 px |

`@font-face` with `font-display: block` (bundled fonts must not flash a fallback). Root stack:
`--font-display: "Lalezar"; --font-head: "Estedad"; --font-body: "Vazirmatn"; --font-literary: "Markazi"; --font-nastaliq: "Nastaliq"`.

Type scale (rem; root scales with the text-size accessibility option):

| Token | Size | Family / weight | Use |
|---|---|---|---|
| display-xl | 3.25rem | Lalezar | logo |
| display | 2.5rem | Lalezar | primary CTA, result title, HUD score |
| h1 | 1.625rem | Estedad 800 | screen titles |
| h2 | 1.25rem | Estedad 700 | section titles |
| h3 | 1.0625rem | Estedad 700 | card titles |
| body | 0.9375rem (lh 1.7) | Vazirmatn 400 | descriptions |
| label | 0.8125rem | Estedad 700 | buttons, tabs, chips |
| caption | 0.75rem | Vazirmatn 500 | meta, hints |
| numerals | — | Vazirmatn 800, `font-variant-numeric: tabular-nums` | counters, prices |

Line lengths: ≤ 42 characters for in-run messages; labels ≤ 24 characters.

---

## 3. Design tokens (CSS custom properties in `style.css`)

```css
:root {
  /* surfaces */
  --night-900:#0c1026; --night-800:#131a3a; --lapis-700:#1b2a66; --lapis-500:#2a4191; --lapis-300:#5f7fd6;
  --gold-700:#a9781a; --gold-500:#e8b84a; --gold-300:#ffd873; --gold-100:#fff1c2;
  --teal-700:#1f8a7e; --teal-500:#2bb3a3; --teal-300:#7be0c8;
  --saffron-500:#f09a35; --rose-500:#e0708a; --rose-300:#ffb0c0; --red-500:#e8484a;
  --ivory-100:#fff8e7; --ivory-300:#e9dcc0; --ivory-500:#b8a98a; --ink:#1a1330;
  /* glass + lines */
  --glass: rgba(18,24,56,.62); --glass-2: rgba(28,38,84,.72); --line: rgba(255,216,115,.28); --line-soft: rgba(255,255,255,.12);
  /* type */
  --font-display:"Lalezar"; --font-head:"Estedad"; --font-body:"Vazirmatn"; --font-literary:"Markazi"; --font-nastaliq:"Nastaliq";
  /* shape, spacing, elevation, motion */
  --r-sm:10px; --r-md:16px; --r-lg:24px; --r-pill:999px; --s1:4px; --s2:8px; --s3:12px; --s4:16px; --s5:24px; --s6:32px;
  --shadow-1:0 2px 8px rgba(0,0,0,.25); --shadow-2:0 10px 28px rgba(0,0,0,.38);
  --t-fast:120ms; --t-base:220ms; --t-slow:360ms; --ease:cubic-bezier(.2,.8,.2,1); --ease-back:cubic-bezier(.34,1.56,.64,1);
  --tap:44px; /* minimum tap target */
}
```
Gradients: primary button `linear-gradient(180deg,#ffe08a,#e8b84a 55%,#c8922a)` with a `#7d5710` 4 px bottom edge
(pressed = translate 2 px + edge 1 px); teal button `#7be0c8→#2bb3a3` (text `#062a26`); danger text `#ffb0c0`.
Backgrounds: radial/linear night gradients + a faint girih (eight-point star) SVG pattern at 6–10 % opacity.
Scrims over the 3D scene: top `linear-gradient(180deg, rgba(12,16,38,.55), transparent)` 18 % height; bottom
`linear-gradient(0deg, rgba(12,16,38,.78), transparent)` 30 % height — text never relies on text-shadow alone.

---

## 4. Screen specs (owner: UI streams)

General rules: safe-area padding (`env(safe-area-inset-*)`), tap targets ≥ 44 px, primary action always in the thumb
zone (bottom third), max 2 levels of hierarchy visible at once, one primary button per screen, every list scrolls
inside its own container (never the whole page), empty/loading/error states designed (e.g. «آفلاین» states for
leaderboard/shop), state feedback within 100 ms, consistent header: back chevron (right side in RTL) + title + wallet.

Shared components (all in `style.css`, class-based): `.btn` (primary/teal/secondary/ghost/danger; sm/md/lg; disabled),
`.icon-btn`, `.pill` (currency with icon + value + optional `+`), `.badge`, `.card` (surface variants), `.bar`
(linear, segmented `.pips` for 7 khans), `.switch`, `.tabs`/`.segmented`, `.range`, `.sheet` (bottom sheet),
`.dialog`, `.snackbar`, `.chip`, `.tag`, `.tabbar`, `.carousel`, `.stat`, `.empty`, `.skeleton`. States: hover,
pressed (`:active` scale .97), focus-visible outline, disabled (opacity .45, grayscale).

### 4.1 Boot splash (static in `index.html`, hidden by `UI.bootDone()`)
Centered SVG logo mark + «هفت‌خان» (Lalezar, gold gradient text) + tagline in Nastaliq «رستم و رخش در راه مازندران» +
thin progress bar (indeterminate). Full-screen night gradient + girih. Fades out 320 ms when the game is ready;
`main.js` calls `UI.bootDone?.()`.

### 4.2 Home (`#screen-menu`)
Portrait wireframe:
```
┌────────────────────────────────────────┐
│ (avatar) نام  ·  سطح      ● ۹۲⁺  ◆ ۷⁺   ⚙   │  top bar (48 px + safe area), pills open the shop
│                                        │
│            3D hero showcase             │  the live scene: Rostam & Rakhsh idle (camera orbit handled by the game)
│      ‹  جامه‌ها  ›   ● ○ ○              │  skin carousel (owned/locked skins from save.skins) — optional
│                                        │
│  ┌──────────────────────────────────┐  │
│  │ خان چهارم            ● ● ● ○ ○ ○ ○ │  │  campaign strip: next khan + 7 pips (cleared gold / open teal pulse / locked)
│  └──────────────────────────────────┘  │
│  ┌──────────────────────────────────┐  │
│  │        ادامهٔ سفر  ▶ (Lalezar 24)   │  │  primary CTA: «آغاز سفر» first time, else «ادامهٔ سفر — خان چهارم»
│  └──────────────────────────────────┘  │
│   [رستم‌نامه ⟳]   [نقشهٔ خان‌ها]           │  two secondary buttons with icons
│ ┌────────┬────────┬────────┬────────┬────────┐
│ │  نقشه  │  رخش   │ مأموریت │ فروشگاه │ شاهنامه │  bottom tab bar (5), badge dots when something is claimable
│ └────────┴────────┴────────┴────────┴────────┘
└────────────────────────────────────────┘
```
- CTA starts campaign at the next uncleared khan (existing `nextCampaignKhan()`), through the mode sheet? No —
  one tap → blessing choice directly (campaign). Long-press/secondary «حالت‌ها» opens mode sheet (campaign/endless).
  Keep `#btn-start` id on the CTA; the e2e expects a tap to open the mode sheet — keep that behaviour (`#screen-mode`)
  but make the sheet a compact bottom sheet, not a full screen.
- Stats (best score / best khan / victories) move to the profile sheet; `#menu-best`, `#menu-khan`, `#menu-wins`,
  `#menu-rakhsh-bond`, `#menu-coins`, `#menu-gems`, `#account-label` ids are kept (wherever they live).
- Landscape: showcase centre, CTA bottom-right (start side), tab bar as a vertical dock on the start side.

### 4.3 Mode sheet (`#screen-mode`) — bottom sheet: two cards «سفر هفت‌خان» (gold, progress pips, «از خان چهارم ادامه بده»)
and «بی‌پایان» (teal, best score). Close by backdrop tap or `#btn-mode-close`.

### 4.4 Campaign map (`#screen-map`)
A vertical winding path (SVG dashed trail) on parchment-night background with terrain silhouettes; seven medallions
alternate left/right. Medallion = ring + ordinal in Lalezar + beast icon; states: cleared (gold, check), open (teal,
pulsing ring), locked (slate, lock). Selected medallion → detail card at the bottom: title (h1), mechanic, win
condition (phase labels), lore line in Markazi, CTA «سفر از این خان» (`#btn-map-start`). Locked: «با فتح خان پیشین
گشوده می‌شود». Keep `.map-tile` × 7 (class `cleared`/`open`/`locked`, `data-khan`), `#map-progress`, `#btn-map-close`.

### 4.5 Blessing choice (`#blessing-modal`)
Three cards; each: category ribbon color (defense rose, skill turquoise, exploration gold, rakhsh saffron,
survival green), large SVG icon, name (h3), description (body), «انتخاب» affordance. Held blessings as icon chips
(`#blessing-held`). Mid-run variant: heading «خان فتح شد — برکتی برای ادامهٔ راه برگزین», no back button. Cards
stagger in (60 ms apart, `--ease-back`). `#blessing-options [data-blessing]`, `#btn-blessing-back` ids kept.

### 4.6 Pause (`#screen-pause`)
Centered dialog: «سفر متوقف شد» (h1), stat row (score / coins / distance), big resume, row [از نو] [منو], quick
toggles (music, sfx, reduced motion) and a «تنظیمات» link that opens the settings sheet above the pause.

### 4.7 Results (`#screen-over`)
Data: `UI.over(summary)` with `score, best, coins, dist, newBest, done[], achievements[], reviveOnly, canRevive,
cause, causeTitle, tip, khan, won, completed, mode, bestCombo, comboPoints, actions{jumps,ducks,dodges,counters,perfects},
blessings[] (names), next{text, kind}, cleared[], seed` and (new, optional) `feed[]` of `{icon, text}` — the run's
"unlock" events that were deferred from the HUD (missions, achievements, codex/bestiary/treasure unlocks, bond level-ups).
Layout (scrolls if needed): outcome header (Lalezar) + ornament → hero line («تا خان چهارم رفتی — دور ۲») →
big score with count-up animation (600 ms) and «رکورد تازه!» ribbon → stat grid (coins, distance, best combo, best)
→ action chips row with icons (jumps, ducks, dodges, counters) → «نکتهٔ دفعهٔ بعد» tip card (rose accent) →
«در این سفر» feed list (icons + text; missions with reward tags, achievements with gem tags, unlocks) →
blessings chips → «هدف بعدی» card (gold accent; tapping opens the relevant screen by `next.kind`) →
[دوباره] primary, [منو] secondary. Revive-only variant: cause title, cause icon, «ادامهٔ سفر با تماشای ویدیو» (teal) and
«ادامه با ۳ گوهر» (secondary), no stats. Keep ids `over-title, over-sub, over-stats, over-tip, over-detail, over-next,
over-done, over-revive, btn-revive-ad, btn-revive-gems, btn-again, btn-menu2`.

### 4.8 Meta screens (`#screen-meta`, `UI.openMeta(kind)`)
Header: back, title, wallet pills; content scrolls in `#meta-body` (max-height 70 vh). Styles:
- **rakhsh**: bond header (emblem, level 0–5, progress bar), skill cards (icon, name, description, state: selected /
  locked with «پیوند ۲» tag), select buttons.
- **upgrades** (رستم‌نامه): upgrade cards with icon, name, description, level pips (filled/empty), price button with
  coin icon; disabled when unaffordable; «کامل» when maxed.
- **missions**: daily cards (progress bar + claim button), journey card (gold bar), counters «۱۲ / ۴۰».
- **codex**: tabs هفت‌خان / داستان‌داران / دشمن‌نامه / گنجینه; khan cards (title, name, 70-char summary; locked
  «برای گشودن، به این خان برس»); detail view with verses in Nastaliq (both hemistichs on one line separated by « | »),
  prose in Markazi, «متن در گنجور» link (never show raw URLs); bestiary cards (icon, name, attack, weakness, khan);
  treasure grid (icon, name, description / hint).
- **shop**: gem skins (رستمِ پلنگینه/زرین/سیمرغ) with preview swatch, price in gems; coin packs with Toman price;
  offline state «فهرست محصولات در دسترس نیست (آفلاین)».
- **leaderboard**: segmented هفتگی / همه‌ازمان; ranked list (rank, name, score; own row highlighted);
  stats row; achievements list with gem tags.
- **settings**: groups دسترس‌پذیری / کنترل / صدا / گرافیک; switches and selects; **music style select** rendered from
  `game.audio.MUSIC_STYLES` (array of `{id, label}`) → `settings.musicStyle` (default `'random'`).
- **account**: logged-in card (name, phone, gems, sync now, logout) or OTP form (phone → code).

### 4.9 Daily reward (`#modal-daily`) — 7-day streak chests, today highlighted, «دریافت جایزه» / «بعداً» (`#btn-claim`, `#btn-daily-close` — the latter is used by every QA script, keep the id).

### 4.10 Feedback on screens
`UI.toast(text)`: a snackbar at the bottom centre above the tab bar, one at a time, 1.8 s, max 1 line + icon. Never a
modal for minor feedback.

---

## 5. In-run HUD and messaging (owner: HUD stream — summary for alignment)

The HUD owns `#hud` (DOM built in `ui/hud.js`, CSS in `ui/hud.css`) and an app-level `ui/notify.js` service:
- **Priority lanes**: 1 action prompt (timed tap) — world-anchored ring + large tap glyph near the thumb zone;
  2 danger (thirst/heat) — thin bar top + one-word cue on thresholds; 3 telegraph — in-world lane markers (decal
  chevrons on the attacked lane, colored by attack kind) + Rakhsh's reaction + audio cue, text only on first encounter;
  4 coach (first-time tutorial) — bottom-third card with animated swipe illustration, shown in a guaranteed safe
  window, 1 at a time; 5 success — small icon pop-ups; 6 unlocks (codex/bestiary/treasure/mission/bond) — deferred to
  the results screen (`summary.feed`), only a tiny badge pop in the HUD.
- **Rules**: max one text message visible; min 700 ms between messages; dedupe identical text within 4 s; queue cap 3
  (drop lowest priority); nothing new while a boss trial is active except telegraphs/prompts/danger; pause-safe timers;
  ≤ 42 characters; font ≥ 15 px; never in the road's middle column; low-flash & reduced-motion respected.
- **HUD layout (portrait)**: top scrim → score (Lalezar, top-centre) with coins & distance pills either side;
  khan progress (7 pips) + khan name chip top-start; pause/sound icon buttons top-end; trial objective bar directly
  under the khan chip (phase, progress pips, timer ring); heat bar replaces the khan chip in khan 2; combo counter
  on the start side at mid-height; power-up chips bottom-start; coach card bottom-centre; banner title card slides in
  at the top third for 2.2 s on khan entry (no lore text in-run).

---

## 6. Audio direction (owner: audio stream)

**Music**: generative, Persian-modal (dastgah-gah pitch sets: Shur, Homayun, Segah, Mahur, Isfahan, Iraq …) with
**random suites**: every run picks a random combination of maqam + tempo + instrumentation, so sessions rarely repeat;
a settings option `musicStyle: 'random' | 'epic' | 'calm'`. Each khan has a mood (see §1) that selects scale register,
instrumentation and density; boss trials add an intensity layer (tombak/davul patterns, low braams); menu is calm.
All synthesized with Web Audio — no audio files. Quality bar: a reverb bus (generated impulse response via
ConvolverNode), a master compressor/limiter, no clipping (peak < −1 dBFS), smooth crossfades (≥ 1.5 s) on zone changes,
no clicks (every voice has proper gain envelopes), stereo placement.
**Instruments**: santur (two slightly detuned additive strings, bright attack, long decay), tar/setar pluck,
ney (breathy flute: sine + filtered noise + vibrato + portamento), strings pad (detuned saws through a lowpass with
slow attack), tombak (dom/tek), dayereh/def (frame drum), davul (bass drum), tympanic hits for bosses, braam/horn stabs.
**SFX**: keep every existing `play(name)` cue and improve: layered, short pitch-randomised variants, reverb sends,
UI sounds (`ui('click'|'open'|'close'|'success'|'error'|'buy')`).
**Loudness target**: music ≈ −18 LUFS integrated, SFX peaks ≤ −3 dBFS; `setVolumes(music, sfx)` and mute kept.

---

## 7. 3D assets (owners: characters / world streams)

### 7.1 Pipeline
1. Model procedurally in Blender 4.5 LTS via bpy scripts (`blender --background --factory-startup --python-exit-code 1
   --python script.py -- <out.glb>`). Rendering inside Blender is impossible here (no GPU) — preview in-engine.
2. Export GLB: `bpy.ops.export_scene.gltf(export_format='GLB', export_apply=True, export_yup=True, export_animations=False,
   export_vertex_color='ACTIVE', export_texcoords=False, export_normals=True, export_skins=True, export_materials='EXPORT')`.
   Apply all transforms before export; armature and meshes at the origin; **the model faces +Y in Blender**, which is
   **−Z in three.js (the game's forward direction)**; +X is the model's right side; 1 unit = 1 m.
3. Materials: Principled BSDF with a plain base colour (sRGB values). Name hints consumed by `gfx/stylize.js`:
   `metal_*` → strong specular; `emit_*` → boosted emissive; `glass_*` → transparent; `norim_*` → no rim.
   Use **vertex colours for patterns** (dapples, rosettes, ornaments): give the mesh a colour attribute and link it
   to Base Color through a Vertex Color node (material name `VC…`) — this exports COLOR_0.
4. Rig: an armature with **clearly named bones**; skin with automatic weights (`ARMATURE_AUTO`) or rigid parts for
   props. No animation clips: the game poses bones procedurally.
5. Register in the registry module of your stream (`import x from '…/x.glb?url'` → `register('x', x)`), instantiate
   with `instantiate('x')`, then `stylize(root, opts)`, then build `new Rig(root)` and animate with
   `rig.rot('bone', pitchAboutParentX, yawAboutY, rollAboutZ)`, `rig.add(...)`, `rig.move('bone', dx, dy, dz)`, `rig.reset()`.
6. QA with `python3 scripts/preview_glb.py --glb game/src/assets/models/<dir>/<file>.glb --views front,back,game,side
   [--pose '{"bone":[x,y,z]}'] [--start-server]` → contact sheet; look at it (Read the PNG) and iterate until the
   silhouette reads at gameplay distance (the «game» view is the real chase-camera angle).

### 7.2 Technical contracts
- `gfx/glb.js` (sync reader: POSITION/NORMAL/COLOR_0/JOINTS_0/WEIGHTS_0/index; skins with inverse bind matrices),
  `gfx/assets.js` (`register`, `instantiate`, `triCount`, `describe`), `gfx/stylize.js` (`stylize`, `stylized`,
  `ramp`, `addOutline`), `gfx/rig.js` (`Rig`, `deg`). Read them before use; do not edit them (message `main` if a change
  is needed). `gfx/materials.js` keeps its helpers (`toon, geo, mesh, ell, B, C, K, T, S, sprite, outline, GLOW_EYE,
  WHITE, STEEL, GOLD, basic, clearGroup`) for legacy code.
- Every exported model: ≤ its triangle budget, one skin (characters), bones named `<part>_<side>` (e.g. `arm_L_upper`),
  rest pose = neutral standing/gallop-neutral with legs straight, origin on the ground between the feet (y = 0 at the
  soles), root node named `root` (translation/scale hub), mesh nodes named after the part.
- **Handles contract** (used by `game.js`/`encounters.js` — keep these signatures and fields):
  `buildHero() → H` with `H.group`, `H.armR.up` (object with settable `.rotation.x`), `H.mace` (same), `H.aura`
  (optional); `animateHero(H, t, dt, st)` with `st = { speed, grounded, vy, duck(0..1), lean, inv, stumble, aura, flying,
  dying, react: ''|'warn'|'rear'|'strike', reactT }`; exports `HERO_TOP_STAND = 2.9`, `HERO_TOP_DUCK = 1.9` (collision
  heights — the model must visually match: standing head top ≈ 2.9 m, crouched ≈ 1.9 m).
  `buildDiv() → {group, head, arms[2], legs[{leg,knee}], aura, phase}` + `animateDiv(D, dt, {cadence, raise, lunge})`;
  `buildSimorgh() → {group, wings, body}` + `animateSimorgh(S, t)` (game scales the group ×0.72);
  `buildSheep() → {group, legs[4], head, phase}` + `animateSheep(S, t)`;
  `buildLion() → {group, head, legs[4] (objects with .rotation.x), tail, phase}` + `animateLion(L, dt, {run, crouch})`;
  `buildDragon() → {group, neck, head, jaw, wings, fireGlow (sprite-like with .material.opacity/.scale), phase, hitT}` +
  `animateDragon(D, dt, {open, charge})`;
  `buildWitch() → {group, head, arm, orb, aura, phase}` + `animateWitch(W, dt, {cast, revealed})`;
  `buildOlad() → {group, head, armR, rope, legs, phase}` + `animateOlad(O, dt, {swing})`;
  `buildArjang() → {group, head, arms, legs, spear, aura, phase}` + `animateArjang(A, dt, {run})`.
  `buildObstacle(kind, zone, len, variant) → {group, u: { height | bottom, len, halfW, tick?, legs?, vz? }}` for
  `kind ∈ low|high|full`, `zone 0..6`; `buildPowerup(type) → {group, inner, ring}` for `feather|mace|cup`.
  World API used by `game.js`: `world.setZone(i, immediate)`, `world.setMood('dark'|'normal', amount)`,
  `world.update(dt, speed, dist, t, camPos)`, `world.burst(pos, n, color)`, `ZONES` fields (sky colours, fog, light,
  track/curb colours, particles, deco list, prop) and constants `ZONE_LEN`, `ENC_LEN`, `KHANS`, `ROAD_W`.
  Colours given to `stylized()` as CSS strings are sRGB; materials from glTF are already linear.
- If you need a change in a file you do not own (e.g. `game.js`, `encounters.js`, `stylize.js`), do not edit it:
  send a message to `main` (SendMessage `to: "main"`) describing the exact change, then continue elsewhere.

### 7.3 Character models (characters stream) — sizes are world metres
| file (in `src/assets/models/characters/`) | subject | size | budget (tris) | must-have bones |
|---|---|---|---|---|
| `hero.glb` | Rostam on Rakhsh | head top 2.9 standing / 1.9 crouched; horse length ≈ 2.6, withers ≈ 1.55 | 15 000 | horse: `root, body, neck, head, ear_L/R, tail_1..3, leg_FL_upper/lower, FR, BL, BR (lower = knee→fetlock)`; rider: `hips, torso, head, arm_L_upper/fore, arm_R_upper/fore, hand_R, mace, sash_1..3` |
| `div_sepid.glb` | Div Sepid «به رنگ شب، چون شیر موی» — black skin, white mane, iron helmet, glowing eyes, fangs, millstone club | 3.8 tall | 8 000 | `root, body, head, jaw, mane, arm_L/R_upper/fore, leg_L/R_upper/lower, tail_1..2` |
| `lion.glb` | male lion of the grove | 1.35 at shoulder, 2.4 long | 5 000 | `root, body, neck, head, jaw, tail_1..2, leg_FL/FR/BL/BR_upper/lower` |
| `dragon.glb` | Persian azhdaha: long neck, horned head, wings | head ≈ 1.6, neck 3.5 | 7 000 | `root, neck_1..4, head, jaw, wing_L/R_inner, wing_L/R_outer` |
| `witch.glb` | زنِ جادو — two forms in one file: `form_fair` (beauty, flowing robes, jewels) and `form_hag` (dark, aged), orb in hand | 2.4 | 5 000 | `root, body, head, hair_1..2, arm_R_upper/fore, arm_L_upper/fore, veil_1..3` |
| `olad.glb` | Olad, young border lord: helmet, scale mail, lasso | 2.2 | 5 000 | `root, body, head, arm_R_upper/fore, arm_L_upper/fore, lasso, leg_L/R_upper/lower` |
| `arjang.glb` | Arjang div general: dark skin, horned helmet, spear, mane | 3.0 | 6 000 | `root, body, head, jaw, mane, arm_L/R_upper/fore, leg_L/R_upper/lower` |
| `simorgh.glb` | Simorgh: orange/teal feathers, crest, long tail | body 1.4, wingspan 4.2 | 4 500 | `root, body, neck, head, beak, crest, wing_L/R_inner, wing_L/R_outer, tail_1..3` |
| `sheep.glb` | guide sheep «پر از آب، نیک‌رو» | 0.9 | 1 500 | `root, body, head, leg_FL/FR/BL/BR, tail` |
| `soldier.glb` | div soldier (charger in khan 6): red-black skin, horned helm, club | 2.2 | 2 500 | `root, body, head, arm_R_upper/fore, arm_L_upper/fore, leg_L/R_upper/lower` |

Shapes: stylized proportions with big readable silhouettes, smooth subdivision (voxel-remesh + smooth or subsurf),
narrow waist / strong chest, expressive heads; faces are simple (eyes as emissive discs or dark spheres with a white
catch-light; brows). Rostam: leopard-skin tunic & tiger-eared helm (rosettes via vertex colours), moustache and
beard, gold bracers, bow + quiver on the back, red sash, boots, **گرز گاوسر** (steel mace with a lion-head head) in
the right hand. Rakhsh: «بور ابرش» sorrel-red coat with lighter dapples (vertex colours), black points (mane, tail,
legs), white blaze, Persian saddle with a girih blanket (vertex colours), reins. Keep clear gaps for the duck pose
(the rider slides forward onto the neck: torso pitch ≈ −0.95 rad, rider y −0.42).

### 7.4 Props, obstacles, environment (world stream)
Obstacle `kind → look` by zone (heights must match the collision contract: low ≈ 1.0 m jump-over, high = duck-under
with `bottom` 2.15 m clearance, full = lane blocker 3.2 m tall, half-width ≈ 1.05–1.35):
0 lion grove: fallen log / thorn bush · branch arch with hanging vines · great tree
1 desert: sandstone block / dry well · ruined lintel · obelisk
2 dragon night: dragon-tail coil · wing sweep / fallen column · rock spire
3 witch garden: cauldron / giant mushroom · magical veil frame · crystal obelisk
4 Olad border: fence / supply cart · spear rack / banner gate · war wall / chariot
5 Arjang camp: weapon rack / torch gate · spear wall · div soldier
6 Div cave: millstone / ice block · icicle arch / stone beam · ice spire
Pick-ups: gold coin with a sun-lion emblem (instanced, ~80 tris, two-sided readable), `feather` (Simorgh feather),
`mace` (mace head), `cup` (جام جم — golden goblet), water drop. All float, spin (JS) and glow.
Deco (far/mid, instanced per type): cypress (the Persian garden tree — tall, dark, flame-shaped), acacia, palm, pine,
dead tree, bush, rock ×3, column + broken column, arch, pool, reed clump, giant mushrooms, windcatcher tower, tent,
torch, crystal cluster, ruin wall; the ornate Persian gate (iwān: pointed arch, dome, glazed tile band) that marks khan
boundaries. Mountains: three parallax layers of painterly silhouette cards (canvas-painted) + low-poly hills.
Ground: road with slab texture and a raised, bevelled curb; zone ground textures with macro variation; grass fringe.

---

## 8. Engineering contracts

- **Modules**: `core/` (util, storage, audio), `game/` (rules — pure logic, unit-tested), `entities/` (visual
  builders), `world/`, `gfx/`, `ui/` (`ui.js` = screens, `hud.js` = in-run HUD, `notify.js` = messaging, `icons.js`,
  `content.js`), `platform/`, `config.js` (`APP_VERSION`).
- **UI API used by `game.js`** (must keep working): `UI.init(game)`, `UI.showScreen('menu'|'mode'|'map'|'pause'|'over'|'none')`,
  `UI.refreshMeta()`, `UI.showMode()`, `UI.openMap()`, `UI.showBlessingChoice(ids, {midRun, khan})`, `UI.hideBlessingChoice()`,
  `UI.over(summary)`, `UI.showPause()`, `UI.openMeta(kind)`, `UI.applyAccessibility()`, `UI.bestiaryName(key)`, `UI.toast(text)`,
  `UI.bootDone()` (new). HUD API used by `game.js`: `HUD.init`, `HUD.setVisible`, `HUD.hud`, `HUD.combo`, `HUD.bossBar`,
  `HUD.thirst`, `HUD.powerups`, `HUD.windowPrompt`, `HUD.laneHint`, `HUD.banner`, `HUD.hit`, `HUD.flash`, `HUD.notify`.
- **Audio API used by `game.js`** (must keep): `audio.ensure()`, `audio.resume()`, `audio.suspend()`, `audio.play(name)`
  for every existing name (coin, coin2, jump, land, duck, lane, stumble, caught, power, khan, click, smash, flight,
  win, roar, fire, water, whoosh, magic, revive, fail, snort, reveal, capture), `audio.startMusic()`, `audio.stopMusic()`,
  `audio.setMuted(m)`, `audio.setVolumes(music, sfx)`, `audio.muted`, `audio.intensity` (0..1 property).
  New (optional for callers): `audio.setZone(zone)`, `audio.setBoss(bool)`, `audio.setScene('menu'|'run')`,
  `audio.ui(name)`, `audio.MUSIC_STYLES`.
- **Storage**: `SAVE_VERSION = 4` stays for 2.2.0 (only additive keys: `settings.musicStyle = 'random'`); migrations untouched.
- **Build**: `npm run build` (single file). Tests: `npm test` (34 unit tests, must stay green) and the browser suites:
  `python3 scripts/qa/hk_harness.py --url http://127.0.0.1:<port>/index.html --js-file scripts/qa/t_e2e.js` (64 checks,
  must stay green), `t_traffic4.js`, `t_soak.js`, `t_hud.js`, `t_audio.js`, screenshots `t_shots_screens.js` / `t_shots_run.js`.
- **Private build & server for each stream** (never build into `game/dist` from a worktree):
  `npx vite build --outDir /tmp/<stream>-dist --emptyOutDir` then
  `(setsid nohup python3 -I scripts/qa/serve.py <port> /tmp/<stream>-dist >/dev/null 2>&1 < /dev/null &)` and
  `python3 scripts/qa/hk_harness.py --url http://127.0.0.1:<port>/index.html --js-file <script> --shots-dir /tmp/<stream>-shots --wait 4000`.
  A persistent Vite dev server for the preview tool runs at port 5199 from the main worktree only — in your worktree use
  `preview_glb.py --start-server` (it starts its own). Software WebGL is slow (a few fps): use `game.hk.step(seconds)` to
  fast-forward; real-time waits are unreliable.
- **Server processes must be detached** (`setsid nohup … < /dev/null &`), or they die when the shell call ends.

---

## 9. Workflow for parallel streams

- Each stream works in its own **git worktree** (path given in the task) on its own branch; commit there regularly
  (`git add -A && git commit -m "…"`), never touch another worktree or branch, never run `git` commands that rewrite
  history. `game/node_modules` is a symlink to the main install — do not run `npm install`.
- **File ownership**: edit only the files assigned in your task. Anything else → message `main`.
- **Definition of done for a task**: builds (`npx vite build --outDir /tmp/<stream>-dist --emptyOutDir` succeeds),
  `npm test` green, the relevant harness suite green, screenshots of every screen/model you changed viewed and judged
  (portrait 390×844 and landscape 844×390 for UI), no console errors (except the known harmless `501 (POST)` telemetry
  line), budgets respected, and a final report (see the task) with evidence.
- **Quality bar**: look at your result as a player would. If a screen or a model looks "generic/AI-made", iterate.
  Prefer fewer, better-made assets over many mediocre ones. Verify, don't assume: open the screenshots.
- Language: UI text in Persian (the existing copy is good; improve only where specified). Code comments in English.
