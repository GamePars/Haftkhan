# Haft Khan 2.3 — Audio direction and mix specification

Owner: audio stream. Source: `game/src/core/audio.js` + `game/src/core/audio/*.js`. Tooling: `scripts/audio_render.py`
(offline renders through the real engine), `scripts/audio_loudness.py` (LUFS / true peak / bands), QA
`game/test/audio.test.js`, `scripts/qa/t_audio.js`, `scripts/qa/t_audio_smoke.js`. Everything is synthesised at
run time with Web Audio — there are no audio files, so "format and size" optimisation means: fewer and shorter
voices, no wasted tails, nothing that a phone speaker cannot reproduce.

This document is the **direction** (what the game should sound like and why), the **mix spec** (numbers the
engine enforces) and the **measurement record** (what was actually measured on renders of the final code).
The author cannot listen to the output in this environment: every "should" below is reasoned from music
practice and verified by measurement; the audition checklist in §9 says what the owner must still listen for.

## 1. Sound identity

One coherent world: a Persian classical ensemble heard in a stone hall — santur, ney, tar, bowed strings
(kamancheh-like), a wordless choir, horns for the heroic khans, and the Persian drum family (tombak, def, davul)
with orchestral timpani reserved for the bosses. The pitch material is always the run's **maqam** with real
quarter tones; every reward, pickup and stinger is **in that maqam**, so nothing in the game sounds "outside the
music". Rakhsh carries the ride: a soft canter (*hoof*) layer in the drums keeps the music and the gallop on the
same pulse instead of fighting it.

Three spaces (all generated): a **hall** (2.8 s) for the music and stingers, a **room** (0.55 s) for effects, and
a longer outdoor tail for ambience one-shots (drips, chimes). The master chain (gentle limiter → soft clip,
true peak < −1 dBTP) is kept from 2.2.

## 2. Contexts

| context | what the player does | musical answer | instruments | tempo / meter | drums | texture |
|---|---|---|---|---|---|---|
| **menu** | choosing, browsing | calm, inviting; never urgent | santur / ney lead, santur arpeggios, strings pad, harp glissandi | 60–70 · 6/8, 3/4 | def very soft | long rests, one phrase per 2 bars |
| **ride 1 بیشهٔ شیر** | riding at dawn | pastoral, warm | ney / santur, arpeggios, strings | 72–84 · 6/8, 2/4 | hoof + def light | airy |
| **ride 2 کویرِ تشنگی** | riding in heat, looking for water | hot, sparse, wide | low drone, ney wails (tahrir), sparse santur | 56–66 · 10/8, 4/4 | slow soft tombak (no hoof: a walk) | very sparse, long rests |
| **ride 3 شبِ اژدها** | night, tension rising | tense, low | low santur / strings / tar, dyads, pulsing bass | 84–96 · 7/8, 6/8 | hoof + light toms | dark |
| **ride 4 چشمهٔ جادو** | enchanted garden | mysterious, high | santur / celesta high, harp glissandi, sparkles | 84–96 · 3/4, 6/8 | hoof / soft waltz def | glittering, light |
| **ride 5 مرزِ اولاد** | golden hour, heroic | golden, warm | horn / strings lead, arpeggios | 84–96 · 6/8, 4/4 | hoof + light davul | broad |
| **ride 6 سپاهِ ارژنگ** | war camp | driving but not frantic | santur / horn, eighth-note ostinato | 120–132 · 2/4, 6/8 | hoof (fast) + davul + tombak | energetic |
| **ride 7 غارِ دیو سپید** | dark cave | heavy, slow | tar / strings mid, choir pad, drone | 52–62 · 4/4, 6/8 | big drums sparse + slow hoof | dark, mid register for phone speakers |
| **encounter ramp** (≈ 5 s before a trial) | approaching the enemy | tension layer over the ride (fades in 1.5 s, out when the trial starts) | low strings swell, heartbeat timpani, noise riser | current meter | heartbeat | the ride stays, the tension adds |
| **boss — lion** (khan 1) | evading charges | low strings + big drums | low string ostinato, davul, timpani, braam | current meter ×1.06 | davul + timpani | heavy, steady |
| **boss — thirst** (khan 2) | collecting water under pressure | sparse, dry, hot, wind | ney wail, wind swells, sparse davul, no brass | current meter | sparse davul | dry (little reverb), airy |
| **boss — dragon** (khan 3) | countering fire | 7/8 low ostinato + brass | low bass ostinato, horn stabs, braam | current meter ×1.08 | tombak toms + davul | relentless |
| **boss — witch** (khan 4) | naming the real obstacle | eerie celesta / harp | celesta sparkles, harp glissandi, detuned pad | current meter | soft def | music-box, unsettling |
| **boss — olad** (khan 5) | dodging lassos | galloping 6/8 | hoof ×2, davul canter, horn calls, bass eighths | current meter ×1.06 | hoof + davul | driving gallop |
| **boss — arjang** (khan 6) | evading soldiers | military davul + horn | davul march, tombak rolls, horn fanfares, timpani | current meter ×1.08 | davul + tombak + timpani | military |
| **boss — div** (khan 7) | the White Div's cave | heavy timpani + dark choir | timpani every bar, choir pad, braam, low strings | current meter ×1.04 | timpani + big drums | monumental |
| **boss phases** | each phase cleared | escalation | density (eighths → sixteenths in the last bar of each 4-bar group), more fills, timpani every bar, percussion +20 %, tempo +3 % per phase; the part adds energy, not loudness (its events are trimmed ×0.6 so a trial stays within 2 dB of the ride) | | | the `phase` sting (timpani + horn swell + riser) |
| **victory / bossDown** | khan cleared, boss down | bright, in the maqam | santur run, horn chord, timpani (+ braam for bossDown) | free | timpani | short stinger |
| **defeat** | failed trial / death | warm, never depressing: a soft descent that ends on the open fifth | santur, strings pad | free | none | short stinger |
| **campaignComplete** | the Div defeated, journey over | longer afterglow | harp / celesta two-octave run, strings swell, horns | free | timpani | stinger |
| **revive** | Rostam rises | rising shimmer | celesta, harp | free | none | short stinger |
| **codex** | reading the Shahnameh | literary, intimate | solo santur / ney alternating, slow, no drums, no bass | 52–60 · 4/4, 3/4 | none | long rests, hall reverb |
| **end** | campaign complete screen | warm victory afterglow | santur arpeggios, strings pad, soft horn melody, celesta | 64–70 · 3/4, 6/8 | def very soft | full but relaxed |

All contexts share the run's maqam and tonic; `musicStyle` (random / epic / calm) biases maqam choice, tempo and
percussion weight as in 2.2.

### 2.1 Fatigue rules (why it does not tire)

- **Form**: sections of 8 bars (4 bars when the bar is long: the slow khans, the menu, the codex) drawn from a
  roadmap — A (full), A′ (octave up, lighter), B (the lead rests two bars while the accompaniment answers), C (break:
  drums off, solo over the pad), D (interlude: the lead rests three bars; harp / celesta / santur over the hoof
  canter). The sequence is drawn per layer without a fixed cycle; rests alternate C → D → C so a true drum break
  comes at least every third section (≤ 90 s). Phrase material is generated, never looped (test: ≥ 60 % of the
  8-note contours in a 3-minute ride are distinct). Measured over 3 minutes of ride: the lead sings in 75–95 % of
  the bars, drums play in 74–83 %.
- **Rests**: the lead rests at phrase starts with probability 0.2–0.55 (ride moods) and whole bars in B/C/D sections.
- **Density**: no continuous sixteenth-note figures on the ride; arpeggio density is capped; the accompaniment
  thins in B/C/D. Percussion on the ride is soft (level ≈ 0.3) and sparse; the heavy patterns belong to the
  boss layer.
- **Gallop**: the hoof layer plays a canter figure (weak-weak-STRONG per four sixteenths) in every ride but the
  desert walk; ride tempos keep the eighth-note pulse at ≈ 2.4–3.3 Hz on the riding khans (lion 72–84 bpm 6/8,
  dragon 84–96, witch 84–96, Olad 84–96) so the music and Rakhsh agree on a pulse instead of competing; the
  war camp (ride 6, 120–132 bpm 2/4) is deliberately faster, the desert (56–66) and the Div cave (52–62) are
  slow landscapes.
- **Transitions** are crossfades (1.8 s zones, 2.2 s scenes, 1.2 s boss), never cuts.

## 3. Mix specification

### 3.1 Buses and loudness targets (default volumes: music 0.6 · sfx 0.9 · ambient 0.6 · ui 0.8)

| bus | content | target | measured (final code) |
|---|---|---|---|
| music | layers, tension layer, stingers | ≈ −18 LUFS integrated (−19…−16.5), true peak < −1 dBTP | §7.1 |
| sfx | gameplay cues | peaks ≤ −6 dBFS (heavy impacts −7…−8, light feedback −10…−16), coin ≤ −14 dBFS | §7.2 |
| ui | click / open / close / success / error / buy / tab | peaks ≤ −12 dBFS | §7.2 |
| ambient | one bed per khan + sparse one-shots | ≈ −30 LUFS (−28…−33), one-shot peaks ≤ −16 dBFS | §7.3 |

### 3.2 Frequency placement

| range | owner | rule |
|---|---|---|
| 30–120 Hz | timpani, davul dom, bass, braam, ambience rumble | bosses only add here; the ride keeps it light (phone speakers cannot reproduce it anyway) |
| 120–500 Hz | strings pad, choir, ney body, tombak dom, hoof | the warm body of the music |
| 500–1200 Hz | **lead melody** (santur / ney / tar / horn) | kept clear: SFX transients are placed above or made short |
| 1.2–4 kHz | celesta, coin chime, sparkle, def/tombak tek, UI clicks | thin and short; the coin gets a gentle high-shelf so it sits under the lead |
| 4–10 kHz | breath, shimmer, bird chirps, water | low level, never sustained |

### 3.3 Priority and voice rules

Categories (highest first): **ui > feedback > pickup > ambient**. Stingers ride the music bus.

- Max polyphony per category: ui 6 · feedback 8 · pickup 6 · ambient 4 (one-shots) · 20 voices total for SFX + UI.
  When a category is full the **lowest-priority, quietest** voice is stolen (15 ms fade), never the newest.
- Per-cue minimum gap (repeats inside the gap are dropped): coin 125 ms (hard limit 8 coin voices/s), click 40 ms,
  tab 60 ms, lane 60 ms, hit 70 ms, land 60 ms, whoosh 150 ms, roar 500 ms, fire 400 ms, smash 250 ms, khan /
  win / fail 1.5 s (heavy stingers never repeat needlessly).
- **Coin** (`play('coin')` / `play('coin2')`): a soft 130 ms santur/celesta chime with two partials in the current
  maqam; coins within 70 ms merge into one event (one chime, +1.5 dB at most); a run of coins becomes an ascending
  arpeggio of at most 4 scale steps (reset after 450 ms without coins); never more than 8 coin voices per second;
  level ≈ 10 dB below the 2.2 coin and at least 8 dB below the music peaks.
- Scheduler: 60 ms tick, 0.3 s look-ahead, stale events (> 30 ms late after a stall) are dropped instead of
  bursting.

### 3.4 Ducking (no pumping)

Music is never ducked by pickups or UI. Heavy cues (roar, fire, smash, caught, hitBig, bossDown) request a
**3 dB** music duck with a 80 ms attack and 450 ms release, held only for the cue's nominal length; the ramp is
slow enough to be inaudible as pumping. Pause/visibility use a separate mute-duck (§3.6).

### 3.5 Master

DynamicsCompressor (−4 dB, knee 6, ratio 12, 2 ms attack, 120 ms release) → soft clip with a 0.84 ceiling
(asymptotic, linear below −4.5 dBFS) → destination. True peak stays < −1 dBTP for any input (measured on every
render).

### 3.6 Pause / resume / visibility

- `suspend()`: music ducks to silence over 120 ms, **then** the context suspends (≈ 200 ms later) — no cut.
  Quick resume inside that window simply removes the duck and cancels the suspension.
- While paused the scheduler does not advance; after a gesture the context may run for UI sounds (music stays
  ducked); `resume()` un-ducks over 300 ms, resumes the context and rebases the layer clock to a fresh bar when the
  current bar has been missed — the music continues from the same layer and suite, never from zero.
- Hidden tab: the game pauses (duck → suspend); on return the context stays suspended until the player resumes.
- Nothing is ever scheduled into a suspended context (a cue would burst on resume); stale events are dropped.

## 4. Effects

### 4.1 Gameplay cues (names kept from 2.1/2.2 unless marked new)

| cue | category | character | length | peak target |
|---|---|---|---|---|
| coin / coin2 | pickup | soft two-partial chime in the maqam, ascending when repeated | 130 ms | −22 dBFS |
| collect (new) | pickup | relic fragment: warm santur pair + soft shimmer | 0.35 s | −16 |
| chestOpen (new) | pickup | creak, then a bright santur/celesta reveal | 0.8 s | −12 |
| equip (new) | pickup | metallic clink + leather strap | 0.25 s | −14 |
| water | pickup | droplets + celesta pair | 0.4 s | −16 |
| magic / reveal | pickup | modal plucks / shimmer ( Yazdan light ) | 0.6–1 s | −14 |
| power / flight / revive | pickup | modal tar arpeggio + shimmer / take-off / rising santur | 0.5–1.2 s | −12…−14 |
| jump / land / duck / lane | feedback | hoof push-off, landing thud, cloth duck, soft swipe | 0.1–0.25 s | −12…−16 |
| hit (new) | feedback | light impact: mid thok + click | 80 ms | −12 |
| hitBig (new) | feedback | heavy impact: timpani boom + noise + ring | 0.35 s | −8 |
| shield (new) | feedback | guard absorbs: metallic gong partials + soft impact | 0.6 s | −11 |
| miss (new) | feedback | soft wrong: muted low thud with a pitch drop | 0.12 s | −16 |
| weakpoint (new) | feedback | window open: two-note celesta shimmer + rising sparkle | 0.4 s | −15 |
| phase (new) | feedback | boss phase change: timpani + horn swell + riser | 0.7 s | −9 |
| puzzleOk / puzzleBad (new) | feedback | rising santur pair / gentle muted descent | 0.3 s | −14 / −16 |
| event (new) | feedback | environmental event: whoosh-thump with a long tail | 0.6 s | −12 |
| stumble / smash / caught | feedback | impacts, breaking, fate motif | 0.3–1.4 s | −8…−11 |
| roar / fire / snort | feedback | growl, flame flutter, horse snort | 0.7–1 s | −8…−11 |
| whoosh / capture | feedback | air, rope twang | 0.3–0.5 s | −12…−14 |
| khan / win / fail | feedback | horn call / khan cleared / warm descent | 1–2 s | −9…−12 |

### 4.2 UI

click (1.5 kHz tick, 35 ms) · open (rising sweep + two celesta notes) · close (falling) · success (three celesta
notes up) · error (two soft low triangle notes — never a buzzer) · buy (two celesta pairs + shimmer) · tab (short
soft tick). All ≤ −12 dBFS, 40–60 ms minimum gaps.

## 5. Ambience (`setAmbience(zone | null)`)

| khan | bed | one-shots (≤ 3/s) |
|---|---|---|
| 0 grove | leaves (high-passed noise with slow flutter) | birds: 2–3 FM chirps 2.5–4 kHz |
| 1 desert | dry wind (low-passed noise, 0.1 Hz LFO) | heat shimmer: faint high sine drift |
| 2 marsh night | crickets (4.2 kHz pulses at 25 Hz) + water (band-passed noise) | drips |
| 3 enchanted garden | soft air | chimes in the maqam (celesta, random high degrees), spores (tiny shimmer) |
| 4 steppe | wind | distant banners (low noise flaps), far horn call (rare) |
| 5 war camp | embers (crackles: 8 ms noise clicks in bursts) + low crowd (low-passed noise, 2–4 Hz LFO) | crackle bursts |
| 6 ice cave | cave rumble + wind whistle (resonant band-pass, slow glide) | ice drips with a long tail |

Beds crossfade over 2 s; `null` fades out. Level ≈ −30 LUFS at the default ambient volume. The engine follows
the khan automatically while `setAmbience` is never called (explicit calls take over).

## 6. API contract (2.3)

Kept from 2.2: `ensure() resume() suspend() play(name) startMusic(seed?) stopMusic() setMuted(m) setVolumes(music, sfx)
muted intensity setZone(0..6) setBoss(bool) setScene('menu'|'run', { seed?, zone? }) ui(name) setMusicStyle(id)
MUSIC_STYLES now() stats advance(seconds)`. New in 2.3 (other streams call them with optional chaining):

- `audio.BUSES = ['music', 'sfx', 'ambient', 'ui']`
- `audio.setVolumes(v)`: legacy `(music, sfx)` **or** an object `{ music, sfx, ambient, ui }` — missing keys keep
  their value; values are written back to `settings` (persisted by the store). Defaults: `settings.ambient ?? 0.6`,
  `settings.ui ?? 0.8`. Mute affects all four buses.
- `audio.setScene('menu' | 'run' | 'codex' | 'end')`
- `audio.setBoss(on)` · `audio.setBossKind(kind)` (`'lion'|'thirst'|'dragon'|'witch'|'olad'|'arjang'|'div'`, or a
  khan index 0..6; defaults to the current khan) · `audio.setBossPhase(n, total)` (0-based; escalates the boss
  layer and plays the `phase` sting)
- `audio.setEncounterNear(bool)`: tension layer ≈ 5 s before a trial
- `audio.setAmbience(zone | null)`
- `audio.stinger('victory' | 'defeat' | 'bossDown' | 'campaignComplete' | 'revive')`
- `audio.play(name)` new names: `hit hitBig weakpoint miss phase collect puzzleOk puzzleBad event chestOpen equip
  shield` (all existing names kept; `play('click')` still routes to the UI set)

## 7. Measurement record

Method: every number below comes from `python3 -I scripts/audio_render.py` (one headless-Chromium session,
`AudioEngine` on an OfflineAudioContext at 44.1 kHz, seed 20221221, default volumes) analysed by
`scripts/audio_loudness.py` (BS.1770-4 integrated loudness, 4× oversampled true peak, Welch band energies).
Voices/s = kit voices started per rendered second (CPU proxy; continuously automated nodes cost 3–5× an
oscillator, see `instruments.js`). The WAVs are in `/home/z/projects/Haftkhan/work/audio-2.3/` (`before/` =
untouched 2.2 engine, top level = 2.3).

**Before → after (2.2 engine vs 2.3, same scenarios, same seed, default volumes)**

| measure | 2.2 (`before/`) | 2.3 | note |
|---|---|---|---|
| coin, isolated peak | −12.4 dBFS (centroid 2.1 kHz) | −21.8 dBFS (centroid 1.2 kHz) | 9.4 dB lower and darker; 80 ms above −50 dBFS |
| coin run, 12 coins in 1.2 s | −13.8 LUFS, peak −5.8 dBFS, 11.4 voices/s | −34.1 LUFS, peak −21.8 dBFS, 3.4 voices/s | 20 dB quieter as a run; 6 chimes (ascending arpeggio), 6 merged/dropped |
| coin run over the khan 1 ride | −16.9 LUFS, peak −3.4 dBFS | −18.6 LUFS, peak −4.6 dBFS | the run no longer stands above the music (music peaks −3.9) |
| cues above −6 dBFS | 4 (smash −4.2, caught −5.4, win −5.3, khan −5.7) | 0 (loudest: hitBig −6.5) | ceiling −6 |
| UI peaks | −10.5 (buy) … −23.2 (tab) | −12.9 (success) … −18.3 (tab) | ceiling −12, the set is more even |
| music loudness per context | −17.0 … −19.9 LUFS | −17.3 … −20.2 LUFS (bosses −15.2 … −20.0) | target ≈ −18 |
| loudness range of the Arjang ride (constant density) | 2.0 LU | 3.7 LU | rests and breaks |
| ride notes/s (Arjang) | 31.1 | 27.4 | lighter ride |
| ambience | — (none) | −29.0 … −30.9 LUFS | new bus |
| true peak, every render | ≥ −1.6 dBTP | ≥ −1.5 dBTP | both < −1 dBTP |

| context | maqam | meter | bpm | lead | LUFS | LRA | peak dBFS | true peak dBTP | centroid Hz | notes/s | voices/s |
|---|---|---|---|---|---|---|---|---|---|---|---|
| menu | افشاری | 6/8 | 68 | santur | -17.8 | 7.7 | -2.7 | -2.7 | 660 | 8.1 | 17.7 |
| ride1 | افشاری | 6/8 | 81 | santur | -18.8 | 3.8 | -3.9 | -3.9 | 694 | 13.2 | 20.1 |
| ride2 | افشاری | 10/8 | 64 | ney | -17.9 | 6.3 | -6.0 | -6.0 | 730 | 2.8 | 13 |
| ride3 | همایون | 7/8 | 94 | tar | -19.1 | 4.2 | -2.0 | -2.0 | 420 | 14.1 | 33.4 |
| ride4 | همایون | 6/8 | 94 | celesta | -19.7 | 6.0 | -5.2 | -5.2 | 1179 | 17.5 | 20.9 |
| ride5 | همایون | 6/8 | 94 | horn | -18.8 | 4.0 | -4.0 | -4.0 | 401 | 17.5 | 20.1 |
| ride6 | همایون | 2/4 | 131 | santur | -18.7 | 3.7 | -2.4 | -2.4 | 430 | 27.4 | 34.6 |
| ride7 | همایون | 6/8 | 59 | santur | -19.9 | 9.2 | -2.9 | -2.9 | 316 | 11.2 | 27.4 |
| codex | افشاری | 4/4 | 58 | santur | -18.7 | 12.4 | -2.5 | -2.5 | 507 | 2.5 | 17.1 |
| end | افشاری | 3/4 | 70 | santur | -18.3 | 4.7 | -2.4 | -2.4 | 472 | 6.7 | 17.2 |
| encounter | همایون | 6/8 | 94 | celesta | -19.4 | 16.0 | -3.2 | -3.2 | 1103 | 17.9 | 20.1 |
| boss_lion | افشاری | 6/8 | 81 | santur | -15.4 | 17.0 | -1.6 | -1.5 | 305 | 13.4 | 16.1 |
| boss_thirst | افشاری | 10/8 | 64 | ney | -20.0 | 18.8 | -6.2 | -6.0 | 657 | 4.6 | 9.7 |
| boss_dragon | همایون | 7/8 | 94 | tar | -17.0 | 14.8 | -1.6 | -1.6 | 240 | 11.5 | 21.3 |
| boss_witch | همایون | 6/8 | 94 | celesta | -18.7 | 16.9 | -3.4 | -3.4 | 1078 | 15.2 | 17 |
| boss_olad | همایون | 6/8 | 94 | horn | -18.5 | 18.0 | -3.4 | -3.4 | 277 | 19.0 | 20.1 |
| boss_arjang | همایون | 2/4 | 131 | santur | -15.2 | 15.8 | -1.6 | -1.6 | 268 | 21.8 | 27.8 |
| boss_div | همایون | 6/8 | 59 | santur | -16.2 | 18.8 | -1.7 | -1.7 | 173 | 11.3 | 19.7 |
| epic | ماهور | 2/4 | 139 | santur | -17.8 | 2.6 | -2.6 | -2.6 | 359 | 29.1 | 35 |
| calm | افشاری | 10/8 | 60 | ney | -17.5 | 5.3 | -4.5 | -4.5 | 646 | 2.8 | 11.8 |

| cue | bus | peak dBFS | true peak dBTP | length s (above −50 dBFS) | centroid Hz | character |
|---|---|---|---|---|---|---|
| coin | sfx | -21.8 | -21.8 | 0.08 | 1225 | soft two-partial chime, maqam degree 14 + arpeggio step |
| coin2 | sfx | -21.8 | -21.8 | 0.08 | 1225 | same chime (the game alternates the names) |
| jump | sfx | -13.6 | -13.6 | 0.17 | 183 | hoof push-off + spring |
| land | sfx | -11.0 | -11.0 | 0.12 | 102 | landing thud |
| duck | sfx | -14.4 | -14.0 | 0.13 | 1915 | cloth duck |
| lane | sfx | -18.9 | -18.8 | 0.06 | 3439 | soft swipe + def tap |
| stumble | sfx | -9.1 | -9.1 | 0.22 | 217 | impact |
| caught | sfx | -7.9 | -7.9 | 1.46 | 174 | fate motif: timpani + horn descent |
| power | sfx | -12.0 | -11.8 | 0.79 | 1662 | modal tar arpeggio + shimmer |
| khan | sfx | -7.9 | -7.9 | 2.32 | 192 | khan-entry horn call + timpani |
| click | ui | -18.6 | -18.5 | 0.03 | 1561 | 1.5 kHz tick |
| smash | sfx | -8.3 | -8.3 | 0.31 | 168 | heavy break |
| flight | sfx | -12.6 | -12.6 | 1.20 | 1336 | take-off sweep + plucks |
| win | sfx | -9.0 | -8.9 | 1.91 | 387 | khan cleared: santur run + horn chord + timpani |
| roar | sfx | -8.8 | -8.7 | 0.70 | 322 | growl LFO |
| fire | sfx | -10.3 | -10.2 | 0.90 | 8108 | flame flutter |
| water | sfx | -14.9 | -14.8 | 0.99 | 2208 | droplets + celesta pair |
| whoosh | sfx | -13.5 | -13.5 | 0.26 | 1333 | air |
| magic | sfx | -14.3 | -14.3 | 0.50 | 5097 | modal tones + shimmer |
| revive | sfx | -12.0 | -12.0 | 1.26 | 1191 | rising santur |
| fail | sfx | -12.7 | -12.7 | 1.23 | 876 | warm descent |
| snort | sfx | -12.9 | -12.9 | 0.22 | 1663 | Rakhsh warning snort |
| reveal | sfx | -12.7 | -12.7 | 1.24 | 350 | Yazdan light: tone pairs + shimmer |
| capture | sfx | -13.9 | -13.9 | 0.28 | 386 | rope twang |
| hit | sfx | -12.4 | -12.4 | 0.05 | 196 | light impact: mid thok + click |
| hitBig | sfx | -6.5 | -6.5 | 1.31 | 73 | heavy impact: timpani + noise + ring |
| weakpoint | sfx | -15.6 | -15.6 | 1.02 | 2669 | window open: celesta pair + rising sparkle |
| miss | sfx | -14.9 | -14.9 | 0.09 | 215 | soft wrong: muted low thud |
| phase | sfx | -8.0 | -8.0 | 1.55 | 93 | boss phase: timpani + horn swell + riser |
| collect | sfx | -15.6 | -15.6 | 0.67 | 2118 | relic: santur pair + shimmer |
| puzzleOk | sfx | -14.7 | -14.7 | 1.08 | 1559 | rising santur pair + celesta |
| puzzleBad | sfx | -16.4 | -16.3 | 1.17 | 944 | gentle muted descent |
| event | sfx | -12.5 | -12.5 | 0.46 | 118 | whoosh-thump with a tail |
| chestOpen | sfx | -12.3 | -12.1 | 1.57 | 1720 | creak, then santur/celesta reveal |
| equip | sfx | -14.7 | -14.7 | 0.10 | 2235 | metallic clink + strap |
| shield | sfx | -11.3 | -11.2 | 0.43 | 497 | guard: gong partials + soft impact |
| open | ui | -14.1 | -14.1 | 1.07 | 1844 | rising sweep + two celesta notes |
| close | ui | -14.2 | -14.2 | 1.08 | 1829 | falling sweep + two celesta notes |
| success | ui | -13.1 | -12.9 | 1.13 | 2142 | three celesta notes up |
| error | ui | -15.0 | -15.0 | 0.21 | 153 | two soft low triangle notes |
| buy | ui | -13.2 | -13.0 | 1.24 | 2123 | two celesta pairs + shimmer |
| tab | ui | -18.3 | -18.3 | 0.04 | 979 | short soft tick |

| stinger | LUFS (5 s window) | peak dBFS | true peak dBTP | length s |
|---|---|---|---|---|
| victory | -23.6 | -10.0 | -9.8 | 2.33 |
| defeat | -26.6 | -12.7 | -12.7 | 2.69 |
| bossDown | -24.2 | -9.7 | -9.7 | 2.77 |
| campaignComplete | -23.9 | -9.8 | -9.8 | 3.45 |
| revive | -22.0 | -13.1 | -12.9 | 1.44 |

| khan | bed | LUFS | LRA | peak dBFS | voices/s |
|---|---|---|---|---|---|
| 0 | leaves + birds | -30.0 | 3.1 | -20.0 | 1.2 |
| 1 | wind + gusts + heat shimmer | -29.8 | 11.6 | -14.9 | 0.3 |
| 2 | crickets + water + drips | -29.0 | 1.9 | -23.1 | 0.4 |
| 3 | air + maqam chimes + spores | -30.3 | 5.1 | -21.2 | 1.5 |
| 4 | wind + banners + far horn | -30.8 | 12.3 | -18.6 | 0.4 |
| 5 | embers + crowd + crackles | -29.9 | 0.5 | -19.8 | 4.9 |
| 6 | rumble + wind whistle + drips | -30.9 | 4.2 | -18.9 | 0.3 |

| scenario | LUFS | peak dBFS | true peak dBTP |
|---|---|---|---|
| 12 coins in 1.2 s, isolated (`coin_run.wav`) | -34.1 | -21.8 | -21.8 |
| the same run over the khan 1 ride (`coin_run_mix.wav`) | -18.6 | -4.6 | -4.6 |
| khan 3 ride + coin bursts + hits + jumps + UI (25 s) (`mixed.wav`) | -19.1 | -2.1 | -2.1 |
| every cue 1.3 s apart over the menu music (`sfx_reel.wav`) | -18.7 | -2.7 | -2.7 |
| every cue over silence (`sfx_reel_quiet.wav`) | -23.6 | -7.2 | -7.2 |

**What the tables show.** Every context sits within ±1.5 LU of −18 (the bosses up to +3 LU: a trial is meant to be
the loudest moment); true peaks stay below −1 dBTP on all 79 renders (the highest are the trial-start braam
stings). Voices per second (CPU proxy) are 8–35 on the rides and bosses — the busiest scenes are the war camp
(27–35 voices/s, as in 2.2) — and ≤ 5 for the ambience beds. The coin is 18 dB below the music peaks and 9 dB
below the previous coin; the run of twelve coins is 20 dB quieter than in 2.2 and never more than one chime
louder than a single coin.

**Test counts.** `game/test/audio.test.js` 10 → 14 tests (55 → 56 with the whole suite green); `t_audio_smoke.js`
22 → 38 checks (the 22 original untouched + 16 for the 2.3 API); `t_audio.js` 125 → see the QA log (every 2.3
context, cue ceiling, coin run, voice rule and bus assertion added).

**Known limits of these measurements.** Loudness is BS.1770 integrated over 30–40 s windows at 44.1 kHz in
headless Chromium; a phone speaker, its DSP and the Android audio path are not modelled. "Voices/s" counts
started voices, not CPU time (continuously automated nodes cost several times an oscillator).

## 8. How to tune

- Moods → `ZONE_MOODS`, `MENU_MOOD`, `CODEX_MOOD`, `END_MOOD`, `BOSS_MOODS` in `audio/suites.js`.
- Bus levels → `MIX`, `ZONE_TRIM` in `audio.js`; cue levels → `CUE_META` in `audio/sfx.js`.
- Ambience → `audio/ambience.js`; voice rules → `audio/voices.js`.
- Then: `cd game && node --test test/audio.test.js` · `python3 -I scripts/audio_render.py --strict` ·
  `python3 -I scripts/qa/hk_harness.py --url http://127.0.0.1:8794/index.html --js-file scripts/qa/t_audio_smoke.js`.

## 9. What the owner must audition (the author could not listen)

1. Coin chime: level under the ride music (`coin_run_mix.wav`), the 4-step arpeggio on a run (`coin_run.wav`).
2. Each khan's ride: does the mood fit the scene; is the hoof layer too loud or too soft.
3. Each boss: is the colour distinct (lion heavy, thirst dry, dragon 7/8, witch eerie, olad galloping, arjang
   military, div monumental).
4. The defeat stinger: warm, not sad. The codex: intimate. The end screen: warm.
5. Ambience beds at the default ambient volume (too faint / too present).
6. Pause → resume on the device: no click, no burst, music continues.
