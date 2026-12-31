# Haft Khan 2.2 — Audio (generative Persian-modal engine)

Owner: audio stream. Source: `game/src/core/audio.js` + `game/src/core/audio/*.js`. QA: `game/test/audio.test.js`,
`scripts/qa/t_audio.js`, `scripts/audio_render.py`, `scripts/qa/audio_lab.html`. No audio files: everything is synthesised
with Web Audio at run time, continuous (loop-less), seeded (a seed reproduces a session).

## 1. Architecture

```
game.js ── setScene / setZone / setBoss / intensity / play / ui ──▶ AudioEngine (audio.js)
                                                                   │  buses: music · sfx · reverb(hall 2.8 s, room 0.55 s) · duck · limiter · soft-clip
                                                                   │  layers (one per scene/zone, crossfaded ≥ 1.8 s), scheduler 60 ms / 0.3 s look-ahead
          MusicLayer (sequencer.js)  ── events { t, inst, bus, hz, dur, vel, opts } ──▶ Kit (instruments.js) · SFX (sfx.js)
            ├── suite (suites.js): run-wide { maqam, tonic, tempo, meters per zone, bass loop, chord type, arp dir }
            ├── plan (zonePlan): zone mood × style → meter, bpm, lead, levels, energy, ornaments
            ├── Melody (phrase.js): motif → development → contrast → cadence over maqam degrees (maqam.js)
            └── rhythm.js: meters, pulse figures, drum grids, arpeggio figures, modal bass loops
```

Pure modules (no Web Audio, unit-tested in node): `rng.js`, `maqam.js`, `rhythm.js`, `phrase.js`, `suites.js`, `sequencer.js`,
`reverb.js` (impulse math). Web Audio only in `instruments.js`, `sfx.js` and the engine.

## 2. Musical model

**Maqams** (`maqam.js`, cents above the tonic; the quarter tones are real microtones): shur 0-150-300-500-700-800-1000 ·
nava (Shur on G) · afshari (Shur pitch set, centre on the 3rd) · homayun …700-900-1000 · segah 0-150-350-550-700-850-1050
(half-flat tonic, true fifth) · iraq (flat fifth) · mahur (major) · isfahan (Nahoft + Hijaz upper: harmonic-minor shape,
leading 7th) · chahargah (two Hijaz tetrachords). Each has a landing figure (`cadence`) and a melodic centre (`ist`).

**Phrase grammar** (`phrase.js`): 4-bar phrases (2 bars in 4/4 and 10/8) = motif → development (repeat / sequence / variation)
→ contrast (run «تیز», leap+turn, trill «کرشمه», held question «سؤال») → cadence on the zone's centre; cells: stepwise,
neighbour, leap with turn, run, hold with «تحریر» (ney pulses), portamento slides, mordents. Dynamic arc per phrase,
±10 ms humanising, octave-up and break sections every 8 bars (`sectionOf`).

**Rhythm** (`rhythm.js`): 6/8, 2/4, 3/4, 7/8, 4/4, 10/8, 5/8; melodic pulse figures, arpeggio figures, drum grids per kit
(tombak, def, davul, big) and modal bass loops (4 bars over tonic/4th/5th).

**Khan moods** (`suites.js`, `ZONE_MOODS`), all sharing the run's maqam:

| zone | mood | centre (`ist`) | register | meters | bpm | lead | accompaniment | pad / bass | drums |
|---|---|---|---|---|---|---|---|---|---|
| menu | calm | 0 | 1 | 6/8, 3/4 | 60–74 | santur / ney | santur arpeggios | strings / — | soft def |
| 0 lion grove | pastoral dawn | 0 | 1 | 6/8, 2/4 | 74–90 | ney / santur | arpeggios | strings / — | soft def |
| 1 thirst desert | hot, sparse | 2 (3rd) | 1 | 10/8, 4/4 | 60–72 | ney (wails, tahrir) | sparse santur | strings, drone / — | slow tombak |
| 2 dragon night | tense | 3 (4th) | 0.5 | 7/8, 6/8 | 96–116 | santur / bowed strings / tar | pinch dyads | dark strings / pulsing bass | tombak + toms |
| 3 witch garden | mysterious | 1 (2nd) | 2 (high) | 3/4, 6/8 | 92–112 | santur / celesta | arpeggios, harp glissandi, celesta sparkles | strings / long bass | def waltz |
| 4 Olad border | golden hour | 0 | 1 | 6/8, 4/4 | 84–100 | horn / strings | arpeggios, braam every 4 bars | strings / long bass | davul + tombak |
| 5 Arjang camp | war | 0 | 1 | 2/4, 6/8 | 138–158 | santur / horn | 16th ostinato, brass stabs | strings / pulsing bass | fast davul + tombak |
| 6 Div cave | dark, heavy | 0 | 0.5 | 4/4, 6/8 | 54–68 | tar / strings / santur | sparse santur, braam | choir, drone / long bass | timpani-like big drums |

**Suites & styles**: at every scene change the engine rolls a suite (seeded) — maqam, tonic, tempo factor 0.94–1.08, a
meter per zone, bass loop, chord type, lead instrument per zone, drum variants — so sessions rarely repeat.
`settings.musicStyle`: `'random'` (default) · `'epic'` (heroic maqams, +6 % tempo, denser drums, more brass) · `'calm'`
(mystic/pastoral maqams, −6 % tempo, softer drums, more pad). `MUSIC_STYLES` = `[{ id, label }]` with the Persian labels.

**Boss trial** (`setBoss(true)`): an intensity part over the current layer on the same clock — davul + tombak patterns with
fills, pulsing bass, a braam every 4 bars, horn stabs, timpani on downbeats, tempo ×1.08 from the next bar; its level
follows `intensity` (0.4 + 0.6·i). `intensity` also drives the layer's energy (denser figures, more fills).

**Transitions**: new layers fade in over 1.8 s (zones) / 2.2 s (scenes) with a cosine-eased ramp while the old layer fades
out; pads overlap by 0.6 s and releases finish before disconnects, so nothing clicks. A stinger (braam + timpani) marks
the start of a trial; `play('khan')` is the khan-entry call, `play('win')` the khan-cleared stinger (both in the current mode).

## 3. Instruments (`instruments.js`) and SFX (`sfx.js`)

santur (two detuned strings ±3 cents, static bright lowpass, 1.6→0.45 s decay by register, tremolo of mezrab strokes on
long notes) · tar/setar (bright pluck, soundboard peak, noise pick) · ney (harmonic stack + breath noise around the
fundamental + hiss, delayed vibrato, portamento, tahrir / krishmeh ornaments) · strings (three detuned saws L/R → lowpass,
slow attack; bowed lead variant) · choir (detuned voices through «ah» formants) · horn (saw + square → soft-clip → stepped
filter sweep, «brr» scoop; stabs) · braam (stacked saws fall into the note, hard clip, long decay) · bass, drone, celesta,
harp · drums: tombak dom/tek/pel/tom, def (jingles), davul (beater), timpani.
Cost rule (measured): cost ≈ voice-seconds × nodes; continuously automated filters/panners cost 3–5× an oscillator →
static or stepped filters, one panner per (layer × bus), shorter inaudible tails. Busiest scene ≈ 40 kit voices/s.

SFX (names unchanged from 2.1): coin/coin2 (jingles alternate inside the current scale), jump/land/duck (hoof + spring
layers), stumble/caught/smash (impacts), power/revive/water/magic/reveal (modal plucks + shimmer), khan/win (horn
stingers), roar/fire/snort (growl LFO, flame flutter), whoosh/lane, flight, capture, fail, click. UI: `ui(click|open|close|
success|error|buy|tab)`. Every cue: layered, pitch-randomised ±4 %, short reverb send, per-cue gain for peaks ≤ −3 dBFS.

## 4. Mixing and loudness (tuned with `audio_render.py`, ffmpeg `ebur128`)

`MIX` (audio.js): `music` 1.12, `sfx` 0.7, reverb returns 0.5 / 0.4, limiter (DynamicsCompressor −4 dB, knee 6, ratio 12 —
Chromium adds ≈ +1 dB makeup) then a soft-clip shaper with a 0.84 ceiling. `ZONE_TRIM` equalises the scenes (menu 2.55,
khan1 1.93, khan2 1.52, khan3 2.3, khan4 2.15, khan5 1.26, khan6 1.33, khan7 1.67). Bus sends `BUS_SEND`, stereo placement
`BUS_PAN`/`LEAD_PAN`. Result at the default volumes (music 0.6 / sfx 0.9), measured on the WAV previews with ffmpeg ebur128:
menu −18.8 · khan1 −19.0 · khan2 −17.2 · khan3 −18.3 · khan4 −18.7 · khan5 −18.8 · khan6 −18.1 · khan7 −18.7 LUFS;
journey (crossfade + boss) −18.2 · boss trial (epic, intensity 0.9) −16.3 · epic −16.8 · calm −17.1; true peak ≤ −1.6 dBTP
everywhere; SFX peaks between −4 and −24 dBFS. Target: music ≈ −18 LUFS ± 2, peaks < −1 dBTP. Phone speakers: every
scene keeps its melodic content in 200–1200 Hz (the Div cave was re-balanced for this: lead in the mid register, choir
and drone low, icy celesta sparkles).

## 5. How to tune

- Mood of a khan → `ZONE_MOODS[z]` in `audio/suites.js` (meters, bpm, lead list, levels, energy, ornaments `ORN(...)`).
- Scale / cadence → `MAQAMS` in `audio/maqam.js`; rhythms → `DRUM_PATTERNS`, `BASS_LOOPS` in `audio/rhythm.js`.
- Timbre → `audio/instruments.js` (periodic waves `W`, levels `amp = … * vel`); SFX → `cue(send, gain, body)` in `sfx.js`.
- Loudness → `ZONE_TRIM`, `MIX` in `audio.js`. Then: `npm test` (44 tests) ·
  `python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8804/index.html --js-file scripts/qa/t_audio.js --wait 4000`
  (offline renders of every scene: peaks, gaps, density, variety, SFX peaks, online smoke) · `python3 scripts/audio_render.py`
  (WAV previews to `/home/z/projects/Haftkhan/work/audio-previews/` + LUFS / true-peak table; `--only khan3,boss`).
- Reproduce a session: `new AudioEngine(settings, { context: offlineCtx, seed })`, `setScene('run', { zone })`,
  `startMusic()`, `advance(seconds)`, `ctx.startRendering()`.

## 6. API (contract)

Kept from 2.1: `ensure() resume() suspend() play(name) startMusic(seed?) stopMusic() setMuted(m) setVolumes(music, sfx) muted
intensity`. New: `setScene('menu'|'run', { seed?, zone? })` · `setZone(0..6)` · `setBoss(bool)` · `ui(name)` ·
`setMusicStyle(id)` · `MUSIC_STYLES` · `advance(seconds)` (offline) · `now()` · `stats`. Storage: additive
`settings.musicStyle = 'random'` (SAVE_VERSION stays 4).
