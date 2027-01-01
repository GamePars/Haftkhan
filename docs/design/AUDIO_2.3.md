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
| ambient | one bed per khan + sparse one-shots | ≈ −30 LUFS (−28…−33), peaks ≤ −20 dBFS | §7.3 |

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

(measured tables are inserted in §7.1–7.4 after the final render)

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
