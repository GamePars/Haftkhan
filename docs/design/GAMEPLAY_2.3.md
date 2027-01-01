# Haft Khan 2.3.0 — Gameplay Depth & Game Feel (GAMEPLAY_2.3)

Design document for the **gameplay** stream. Source of truth for the implementation in `game/src/game/*`,
`game/src/entities/*`, `game/src/ui/hud.*`, `notify.*`. Story: `docs/research/haft-khan-shahnameh.md`
(every mechanic below names its verse). Engineering contracts: `ART_UX_BIBLE_2.2.md` §7–§8 (unchanged; additions only).

Owner's brief (translated): deeper, longer, more varied gameplay that is **not** padding; each boss fight a
separate, memorable experience with phases, signature mechanics, visible weak points and clear feedback; every
input must lead to a visible action (the dragon counter bug); rewards with clear value; a gradual difficulty
curve that stays forgiving for young players.

---

## 0. What changes at a glance

| Area | 2.2.0 | 2.3.0 |
|---|---|---|
| Trial interaction | tap → instant progress text | **action chain**: Rostam winds up → projectile/light travels → impact burst → boss flinch → floating damage → hit-stop + shake → success/fail card |
| Boss feedback | trial strip (objective + pips + timer) | + **boss HP bar with phase segments**, phase chips with names, **weak-point marker** on the boss, ability cooldown ring(s), numeric timer under 10 s |
| Boss design | 1–3 phases, one pattern per phase | 3 phases each + **finisher**; feints, forks, double lassos, moving veils, morale meter, torch-lit darkness (table in §2) |
| Campaign | 7 × 400 units, identical ride structure | per-khan length **380 → 560**, ride filled with **side objective, environmental event, 3 hidden fragments, one narrative puzzle, a «راه» choice** |
| Rewards | 12 blessings, 6 skills, 6 upgrades | +4 blessings, +2 skills, **relic perks** (permanent), new missions for the new systems, plain-Persian values everywhere |
| Timing | tap any time inside the window | **timing grade** عالی / خوب / دیر (and miss) — points and damage scale |
| Pacing (bot, no traffic) | campaign 205 s; trials 10–31 s | see §7 (measured) |

Difficulty curve (windows / telegraphs): khan 1–2 generous, khan 3–4 standard, khan 5–6 tighter, khan 7 mastery.
Kid-friendly rule kept: a mistake inside a trial is never instantly fatal until the last phase; lives / revive untouched.

---

## 1. Game feel core — the action chain (`game/feel.js`, pure + unit-tested)

Every trial interaction is the same **seven-link chain**, so the player always sees *what their input did*:

1. **Input** — tap inside a live window (or a timed pickup). The grade is fixed here: `gradeTiming(t, window)` →
   `عالی` (first 35 % of the window), `خوب` (35–75 %), `دیر` (75–100 %, still lands, half points).
2. **Hero action** — Rostam winds up (anticipation 0.14 s: torso twists, mace arm drawn back) and strikes
   (follow-through 0.3 s). For Rakhsh's aid the horse **rears** (front legs up, 0.18 s) and lunges.
   Poses live in `hero.js` (`react: 'strike' | 'throw' | 'rear'`, `actT`, `actK` 0..1).
3. **Projectile / effect** — a glowing bolt (mace head, lasso ring, light) leaves the hero's hand and travels to
   the weak point in ~0.25 s with a trail; a light ring expands for «نامِ یزدان».
4. **Impact** — `world.burst` (24–32 shards) + flash sprite + expanding ring at the weak point.
5. **Enemy reaction** — flinch: `hitT` shake, knock-back (0.4 m, eased back), scale pulse; the weak-point sprite
   flares white. Defeat = the boss turns into black smoke (research §6.2: no gore) and drops its relic.
6. **Damage indicator** — a floating Persian numeral «−۱» in the HUD layer (DOM, pooled), the HP segment drains.
7. **Hit-stop + shake** — 75 ms at 12 % time (90 ms for finishers), camera shake through the existing
   `settings.shake` / `reducedMotion` path; haptic 18 ms; audio `hit` / `hitBig` / `weakpoint`.
8. **Result** — success card (`Notify.banner`, tone by grade) or fail: the prompt ring **closes and turns red**
   (`Notify.promptMiss`), «دیر شد!» / «از دست شد» with the reason, audio `miss`.

Misses are always visible: expired window → red ring + miss card; wrong lane in a fork → mirage splash; wrong
cup → violet puff. Nothing happens silently.

Chain timing constants (`feel.js`): `WINDUP 0.14 · FLIGHT 0.25 · IMPACT 0.10 · RECOVER 0.30 · HITSTOP 0.075 ·
HITSTOP_BIG 0.09 · TIME_SCALE 0.12`. Under `reducedMotion` the hit-stop is 40 ms and shake 0.

---

## 2. Boss redesign — one memorable fight per khan

Weak-point markers are pulsing sprites attached to the boss rig (visible only while a window is live). The HP
bar is derived from encounter progress (`bossHp(enc)`): one segment per phase, width ∝ `required`.

| خان / boss | Behaviour pattern | Phases (event × required) | Signature mechanic | Weak point | Special attack | Feedback | Win / lose |
|---|---|---|---|---|---|---|---|
| ۱ شیرِ بیشه (sh5#18–19 — *Rakhsh* kills the lion) | ambush charger on a telegraphed lane; then stalks from the reeds | `ambush` clean_evasion ×3 → `stalk` clean_evasion ×2 → `aid` timed_aid ×1 | **feint**: the telegraph marks a lane, the lion re-aims once mid-charge (re-marked by Rakhsh) | lion's flank (sprite) when it pounces | pounce on Rakhsh: timed «یاری رخش» window | Rakhsh snort + lane chevrons; on aid: rear → lunge → impact → lion flinch, black smoke | win: timed_aid (Rakhsh's strike); lose: timeout (a missed pounce = stumble, never fatal before phase 3) |
| ۲ تشنگی (sh6#12–17 — the sheep leads to the spring) | heat bar; real drops vs mirages (wobble tell); the sheep runs ahead | `spring` water_collected ×3 (each behind a **fork**) | **3 forks**: two lanes, the sheep takes the right one; wrong lane = mirage sand (−12 thirst); **shade spots** under cypresses cool +10 | — (no HP bar: the thirst bar is the boss) | heat: the bar drains faster in the trial | sheep bleat (`event`), turquoise lane cue on the sheep's lane, splash burst on a real drop | win: 3 real drops; lose: thirst 0 or timeout only |
| ۳ اژدها (sh7#21, #40–41 — fire; Rakhsh tears the shoulder) | night; fire breath on telegraphed lanes; then dives | `ambush` clean_evasion ×2 → `fire` clean_evasion ×3 → `counter` clean_counter ×3 | **dive → counter**: after a clean pass of the dive the shoulder spot glows and a counter window opens; enraged: fire + dive alternate, windows 0.15 s shorter | **shoulder spot** (sprite on the wing root) | fire breath (1 lane → 2 lanes), dive (narrow, faster) | full action chain per counter (mace bolt → shoulder → flinch → «−۱»); phase banner «اژدها خشمگین شد»; finisher: **Rakhsh rears and tears the shoulder** (2.2 s), dragon → black smoke, banner | win: 3 clean counters; lose: timeout; fire hits are stumbles |
| ۴ زنِ جادو (sh8#26–29 — the name of Yazdan breaks the spell) | one real obstacle + illusions per wave; «نامِ یزدان» reveals (cooldown) | `veil` true_illusion ×3 → `revealed` true_illusion ×2 → `veils` true_illusion ×2 | **double illusions** (every lane looks blocked), **moving veils** (the real obstacle shifts lane once at 30 m) | the real obstacle (gold marker after reveal) | the golden cup trap: a fake power-up that is a mirage | reveal ring + shatter bursts; hag form from phase 2; finisher: dagger chain | win: 7 illusions seen through; lose: timeout |
| ۵ اولاد (sh9#93 — Rostam's lasso) | lasso high / low; double lassos; capture | `lasso` lasso_evaded ×3 → `lasso2` lasso_evaded ×2 → `capture` lasso_capture ×2 | **two-stage capture**: the lasso lands, Olad struggles, a second window «محکم کن!» | Olad's chest (sprite) while the capture window is live | double lasso (low then high 0.55 s apart) | whoosh + rope mesh; impact ring on Olad; struggle shake | win: both capture stages; lose: timeout |
| ۶ ارژنگ دیو (sh10#4–6 — dawn charge, the army flees) | army charges with one gap; duel charges; spears | `army` clean_charge ×3 → `duel` fatigue_strike ×2 → `spears` clean_evasion ×2 | **morale meter**: each clean gap breaks the army (fewer / slower chargers, banners droop) | Arjang's chest while fatigued | telegraphed spear volley (two lanes, one gap, faster) | roar + red chevrons; morale chip in the HUD; finisher: strike chain → Arjang → black smoke, soldiers flee | win: 2 fatigue strikes + 2 spear dodges; lose: timeout |
| ۷ دیو سپید (sh11#17–36 — dark cave, dagger) | boulders; guard walls with one open lane; the mace | `cave` clean_evasion ×3 → `guard` clean_evasion ×2 → `finale` finale_strike ×1 | **torchlight**: lit torches collected in the cave lift the darkness step by step (`world.setMood`) | the millstone guard (sprite) while the finale window is live | boulder rain, wall waves | ember bursts; finisher = the existing victory fall + the chain | win: finale strike; lose: timeout |

Common: a phase change plays `audio.setBossPhase?.(n, total)`, `audio.play('phase')`, a phase chip animation and
a short banner with the phase name; every boss defeat plays `audio.stinger?.('bossDown')`.

---

## 3. Longer, richer campaign (`game/events.js`, pure + seeded + unit-tested)

Per-khan length: `KHAN_LEN = [380, 410, 440, 470, 500, 530, 560]` (the trial reserves the last 150 units).
The ride is filled with content, never with empty road:

- **«راه» choice at khan start** — two cards, time slowed to 0.45×, auto-picks the safe path after 4 s:
  «راهِ زر» (+40 % coins this khan, one extra environmental event) or «راهِ امن» (telegraphs +0.4 s, fragments
  and puzzle targets glow brighter).
- **Side objective** (one per khan, seeded from run seed × khan × lap), shown as a HUD chip with progress and
  resolved when the trial is won (a stumble or a missed window can fail `clean` / `perfect` — «از دست رفت» on the
  chip, no other penalty). Ten kinds across the seven khans: `coins` (۷–۱۰ سکهٔ طلایی), `clean` (تا نیمهٔ خان
  بی‌برخورد بمان), `jumps` (سه/چهار پرشِ دقیق), `ducks`, `dodge` (۵–۶ گذرِ پاک), `water` (قطره‌های چشمه),
  `nomirage` (سراب‌نشناس), `perfect` (یک پنجرهٔ عالی), `fragments` (هر سه یادگار), `torches` (مشعل‌های غار).
  Reward 80–140 coins (table in §5), paid on trial victory.
- **Environmental events** (one or two per ride, telegraphed 2 s ahead, each with its own audio cue):
  rockslide detour (khan 1, 3, 7: boulders roll down a telegraphed lane), sandstorm (khan 2: fog closes in, lane cues
  brighter), fire whirl (khan 3: a slow fire column crossing lanes — a hit only stumbles), spore clouds (khan 4: haze +
  extra illusions), banner gates (khan 5: ride through the marked gate for coins), ember rain (khan 6: telegraphed
  ember spots, jumpable), ice patches (khan 7: lane changes slide/overshoot for 4 s).
  Fairness rule (unit-tested): road spawns (boulders, embers) roll with the traffic (`vz` ≤ 2) and the game places each
  one in a lane that is clear for 30 units around its arrival (`clearLane`), so an event never stacks a second jump on
  regular traffic; each rings its lane ~1.4 s before contact, the same cue language as the boss telegraphs.
- **Collectibles** — 3 hidden «یادگار» fragments per khan (golden shard, slightly off the coin lines; one needs
  a jump). Saved additively in `save.fragments['k<zone>-<i>']`; all three → a deferred feed item (the treasury
  note itself belongs to the content stream).
- **Narrative puzzle** (one per khan, optional, soft-fail): campfires in order (۱), sheep forks (۲), three neighs
  timed taps (۳), the real cup among three (۴), the banner path in order (۵), three war-cries timed taps (۶),
  braziers in order = torches (۷). Reward 80 coins + 120 score; `puzzleOk` / `puzzleBad` cues.

---

## 4. HUD additions (`hud.js` / `hud.css`, glyphs in `icons-run.js`)

- Boss HP bar under the trial strip (`bossHp(enc)` in boss-rules.js): one segment per phase, width ∝ the phase's
  `required`, the current segment drains as the phase progresses; phase chips carry the short phase name (current
  highlighted); numeric timer «۸ ث» when < 10 s (the ring was already `urgent`).
- Weak-point sprite on the boss rig (`g.weak(kind, bone, …)` / `g.weakOn`), pulsing while a timed window is live and
  hidden the moment it expires.
- Side-objective chip (bottom-start): glyph + «۳ / ۷» progress; gold when done, «از دست رفت» when failed.
- Damage popups and grade chips in a pooled DOM layer (`HUD.popup`), never allocated per hit.
- `HUD.haze(amount, color)` for sandstorms / spores / the Div's dark; `HUD.choice(options, onPick)` for «راه».
- A missed window closes the prompt ring in red (`Notify.promptMiss()`), so «دیر شد» is visible without reading.
- Styling: no `backdrop-filter`; semantic tokens with literal fallbacks (`var(--text-1, #fff8e7)`, `--surface-1`,
  `--line`, `--sat`/`--sab`) so hud.css / notify.css render identically before and after the design-system merge;
- 13 px floors on every small label; 360 px-wide layouts keep the top bar on a three-column grid so the sound
  button is never clipped; `text-lg`/`text-xl` lift the power-up column above the hint row.

---

## 5. Rewards & progression — numbers

Upgrades (unchanged values, plain-Persian descriptions): پرِ سیمرغ ۶/۷/۸ ثانیه پرواز · گرز گاوسر ۵/۶/۷ ثانیه ·
جام جم ۸/۱۰/۱۲ ثانیه · تیزش تاخت ۳/۵٫۵/۸ ثانیه · جانِ رستم ۰/۱/۲ · گنجینهٔ زر +۰/۱۰/۲۰٪ سکه.

New blessings (`run-systems.js`): «سایهٔ سرو» thirst −35 % (survival) · «چشمِ عقاب» perfect window ×1.5 and
+0.15 s (skill) · «رازِ نقش‌ونگار» puzzles & fragments marked (exploration) · «آتشِ شکار» aid windows +0.3 s (rakhsh).
New Rakhsh skills: «ردِ رخش» (bond 3, fragments glow on the road) · «خروش» (bond 4, +0.4 s warnings).

Relic perks (permanent, additive, `RELIC_PERKS`): دندانِ شیر +5 % coins · قطرهٔ چشمه thirst −10 % ·
نشان اژدهاکش +0.1 s counter windows · جامِ زرین +5 % coins · کمندِ اولاد +0.1 s capture windows ·
نعرهٔ سپاه‌شکن +10 score per dodge · سه قطرهٔ خون +5 % coins.

Missions: daily «۵ یادگار جمع کنید», «۲ هدفِ جانبی کامل کنید», «یک معما بگشایید»; journey «۱۲ یادگار»,
«۱۰ هدفِ جانبی», «هر هفت معما».

---

## 6. Contracts (additions only)

- HUD: every existing method kept; new `HUD.sideObjective(o|null)`, `HUD.popup({ pos, camera, vw, vh, text, tone, dy })`,
  `HUD.popupClear()`, `HUD.haze(amount, color)`, `HUD.choice(options|null, onPick)`. `HUD.bossBar(b)` now also
  renders the HP segments, chips and timer from `bossHp(enc)`.
- Notify: new `promptMiss()`; danger tones added for mirage / veil / spear / ember / ice / rock.
- Audio (optional chaining only — nothing new is required): `play('hit' | 'hitBig' | 'weakpoint' | 'miss' | 'collect' |
  'puzzleOk' | 'puzzleBad' | 'event' | 'chestOpen' | 'equip' | 'shield')`, `setBossKind?.(zone)`,
  `setBossPhase?.(index, total)`, `setEncounterNear?.(true)`, `stinger?.('bossDown' | 'campaignComplete' | 'defeat' |
  'revive')`, `setAmbience?.(zone | null)`, `setScene?.('end')`.
- Save: `fragments` (object, default `{}`), `stats.fragments`, `stats.sideObjectives`, `stats.puzzles` — all read with
  `?? 0`; `SAVE_VERSION` stays 4.
- Summary (`UI.over`): new optional fields `sideObjectives`, `fragments`, `puzzles` (counts) and `grades`
  (`{ perfect, good, late, miss }`) — additive.
- Progression data for the codex / shop streams: `RELIC_PERKS` + `relicEffects(treasure)` (permanent perks per trial
  treasure), `upgradeDesc(key, lv)` (exact value at every level), four blessings (`cypress_shade`, `falcon_eye`,
  `pattern_secret`, `hunt_fire`) and two Rakhsh skills (`trail`, `neigh`); glyphs via `icons-run.js`
  (`BLESSING_ICON` / `RAKHSH_SKILL_ICON` extended there, never in `icons.js`).
- Telemetry: new events `side_objective`, `env_event`, `fragment_collect`, `puzzle`, `timing_grade`, `path_choice`,
  `khan_content`, `shade`, `torch`, `boss_phase`, `boss_fork`, `boss_finisher`; existing names unchanged.
- QA: khan lengths moved from `400 - 150 + 1` to `G.trialAt(zone) + 1` (one-line edits in `t_e2e`, `t_hud`,
  `t_budget`, `t_shots_bosses`).

---

## 7. QA & evidence

All numbers below are from the final build, headless Chromium (SwiftShader), portrait 390×844 unless noted; the bot is the
e2e lane planner (it now knows the 2.3 spawns: steers around soft fire whirls, never fast-falls onto a jumpable, ignores
the pass-through banner gates).

| Suite | 2.2.0 (main) | 2.3.0 |
|---|---|---|
| Unit (`npm test`, `node --test`) | 52 | **73** — feel (5), events (7), boss-rules (6), progression (+3) |
| `t_hud.js` | 26 | 26 |
| `t_e2e.js` | 58 | 58 — traffic: 6 / 6 khans survive 60 s, 0 deaths, 0 impossible rows |
| `t_traffic4.js` | 7 / 7 zones | 7 / 7 zones, `impossible: []` |
| `t_feel.js` (new) | — | 20 / 20 portrait and landscape |
| `t_bosses.js` (new) | — | 65 / 65 portrait **and** landscape (51 screenshots each) |
| `t_events.js` (new) | — | 18 / 18 portrait and landscape |
| `t_budget.js` (medium) | ≤ ~120 calls / ≤ ~250k tris | 49–67 draw calls, 114k–192k tris per khan; dragon trial 52 / 146k; menu 29 / 134k |
| `t_soak.js` / `verify_scroll.py` | clean | 0 errors over 14 400 frames, pools bounded (31 slots, 244 coins, 7 toasts); all surfaces scroll toward the camera |

**Pacing** (seconds, bot, `hk.step`; ride = khan start → trial, trial = trial → won):

| خان | 1 | 2 | 3 | 4 | 5 | 6 | 7 | campaign |
|---|---|---|---|---|---|---|---|---|
| ride | 16.4 | 18.3 | 20.2 | 22.0 | 23.8 | 25.6 | 27.4 | |
| trial | 20.6 | 9.0 | 47.0 | 22.9 | 28.4 | 26.1 | 18.6 | |
| total | 37.0 | 27.3 | 67.2 | 45.0 | 52.3 | 51.7 | 46.0 | **≈ 327 s** |

Before: the e2e campaign section (no traffic) took 205 s / 4130 m; now 322 s / 5958 m (+57 %). Rides grow by ~1.8 s per
khan (16 → 27 s) and every ride carries its choice, side objective, event(s), three fragments and a puzzle. The dragon
(khan 3) is the longest trial by design (three phases: fire, dives, counters) and the thirst trial the shortest.

**Boss evidence** (`t_bosses.js`, one run): every boss won through real play (no grace) in 15–47 s, every phase reached, a
lane telegraph shown for all seven, timed windows opened and the action chain landed with hit-stop (0.075 s, 0.09 s on
big strikes) on lion / dragon / olad / arjang / div, the weak-point marker live during windows on lion / dragon / olad /
arjang, the lose path (timeout → reason) on all seven. Screenshots per boss: `boss-<port|land>-<id>-1-telegraph`,
`-2-window`, `-3-flight`, `-3-impact`, `-4-phaseN`, `-5-finisher`, `-6-victory`, `-7-defeat`, plus `-8-home`.

**Feel evidence** (`t_feel.js`, dragon counter): window opens (weak point visible, ring + label) → tap starts the chain
(no instant progress) → wind-up pose → bolt in flight → impact (debris burst, flash, ring, «−۱» popup, HP segment drains,
hit-stop at 12 % time, shake, dragon flinch) → time scale back to 1 → expired window closes red and counts as a miss.

**Events evidence** (`t_events.js`): the «راه» choice applies (زر: ×1.4 coins + extra event; امن: +0.4 s telegraphs;
auto-pick after 4 s), side objectives show progress, pay only on a trial win and fail visibly, fragments save additively
(`save.fragments['k0-<i>']`, `SAVE_VERSION` unchanged), puzzles resolve and pay or fail softly, the sandstorm haze opens
and clears, the rockslide drops boulders, and every khan is won with its ride content present.

Coordinator follow-ups verified in the same suites: the home showcase hides the chaser and every trial actor until a run
starts (`boss-*-8-home`), toasts start below the taller trial strip, the HUD top bar keeps three columns at 360 px, and
`hud.css` / `notify.css` use the semantic tokens with literal fallbacks.
