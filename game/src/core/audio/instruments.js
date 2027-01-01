// Instruments of the Persian ensemble, synthesised with Web Audio (no audio files). Every voice has a gain envelope
// (attack ≥ 2 ms, release before silence), schedules its own stop time and disconnects its nodes when its last source
// ends, so a long session never grows the audio graph. Cost rule (measured in headless Chromium): cost ≈ voice-seconds ×
// nodes, and continuously automated filter/panner nodes are 3–5× a plain oscillator — so filters are static or stepped,
// and stereo placement is done once per bus by the engine (no per-voice panners). Levels are peak amplitudes before the
// bus levels of the engine.
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

export function createKit(ctx, opts = {}) {
  const SR = ctx.sampleRate, rnd = opts.rng || Math.random;
  let voices = 0; // count of voices started (QA: CPU estimate)
  // ---- shared resources
  const noiseBuf = ctx.createBuffer(1, Math.floor(SR * 1.5), SR);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
  const periodic = (amps) => { const n = amps.length, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = amps[i]; return ctx.createPeriodicWave(re, im); };
  const series = (f, n) => { const a = new Array(n + 1).fill(0); for (let i = 1; i <= n; i++) a[i] = f(i); return periodic(a); };
  const W = {
    santur: periodic([0, 1, 0.6, 0.35, 0.2, 0.12, 0.07, 0.04, 0.02]),
    santurSoft: periodic([0, 1, 0.35, 0.18, 0.08, 0.03]),
    santurBright: periodic([0, 1, 0.8, 0.6, 0.4, 0.25, 0.15, 0.08]),
    tar: periodic([0, 1, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12, 0.08, 0.05, 0.03]),
    ney: periodic([0, 1, 0.5, 0.28, 0.12, 0.08, 0.04]),
    voice: periodic([0, 1, 0.5, 0.25, 0.12]),
    saw: series((i) => 1 / i, 24),
    square: series((i) => (i % 2 ? 1 / i : 0), 13),
    tri: series((i) => (i % 2 ? (i % 4 === 1 ? 1 : -1) / (i * i) : 0), 9),
    celesta: periodic([0, 1, 0.08, 0.3, 0.12, 0.05]),
  };
  // ---- helpers
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, q = 1, db = 0) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.gain.value = db; return x; };
  const NYQ = SR * 0.45; // keep oscillators inside the nominal range (half the sample rate) at any rate
  const osc = (wave, f, t, tEnd, detune = 0) => { const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = Math.min(f, NYQ); if (detune) o.detune.value = detune; o.start(t); o.stop(tEnd); return o; };
  const sine = (f, t, tEnd) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = Math.min(f, NYQ); o.start(t); o.stop(tEnd); return o; };
  const noise = (t, tEnd) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t, rnd() * 1.2); s.stop(tEnd); return s; };
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };
  const finish = (src, nodes) => { voices++; src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* already gone */ } } }; };
  /** percussive envelope: attack, exponential decay to `end`, hard zero after */
  const perc = (p, t, a, peak, end) => { p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(0.001, Math.max(t + a + 0.01, end)); p.setValueAtTime(0, Math.max(t + a + 0.02, end) + 0.005); };
  /** ADSR: linear attack/decay, hold until `end`, linear release of `rel` */
  const adsr = (p, t, a, peak, dec, sustain, end, rel) => {
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a);
    p.linearRampToValueAtTime(sustain, t + a + Math.max(0.001, dec));
    p.setValueAtTime(sustain, Math.max(t + a + dec, end)); p.linearRampToValueAtTime(0, Math.max(t + a + dec, end) + rel);
  };
  const lfo = (rate, depth, t, tEnd, ramp = 0.3) => { const o = sine(rate, t, tEnd); const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(depth, t + ramp); o.connect(g); return [o, g]; };
  /** stepped filter sweep (≤ 8 steps): the same ear result as a ramp at a fraction of the CPU */
  const sweepSteps = (p, t, f0, f1, dur, steps = 8) => { p.setValueAtTime(f0, t); for (let k = 1; k <= steps; k++) p.setValueAtTime(f0 * Math.pow(f1 / f0, k / steps), t + dur * k / steps); };
  const curve = (k) => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i * 2) / (n - 1) - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); } return c; };
  const shaper = (k) => { const ws = ctx.createWaveShaper(); ws.curve = curve(k); return ws; };

  // ===== melodic instruments: play(dest, t, hz, dur, vel, opts) → end time
  // santur: two slightly detuned strings (±3 cents → slow beating), a bright static lowpass, a long exponential decay;
  // long notes are sustained with a tremolo of mezrab strokes (~11 Hz) and the last stroke rings out.
  const santurStroke = (dest, t, hz, vel, ring, two) => {
    const tEnd = t + ring + 0.05, nodes = [], env = gain(0); nodes.push(env); perc(env.gain, t, 0.0025, 0.2 * vel, t + ring);
    let destF = env;
    if (two) { const lp = filter('lowpass', clamp(hz * 5 + 1200, 1500, 9000), 0.7); nodes.push(lp); lp.connect(env); destF = lp; }
    env.connect(dest);
    const o1 = osc(W.santur, hz, t, tEnd, -3 + rnd() * 0.6); nodes.push(o1); o1.connect(destF);
    let last = o1;
    if (two) { const o2 = osc(W.santur, hz, t, tEnd, 3 + rnd() * 0.6); nodes.push(o2); o2.connect(destF); last = o2; }
    if (two && vel > 0.45 && rnd() < 0.4) { const n = noise(t, t + 0.012); const bp = filter('bandpass', 3200 + rnd() * 800, 1.2); const ng = gain(0.05 * vel); nodes.push(n, bp, ng); chain(n, bp, ng, dest); }
    finish(last, nodes); return t + ring;
  };
  const ringFor = (hz, base = 1.6, span = 1400, floor = 0.45) => clamp(base - (hz - 200) / span, floor, base);
  const santur = { play(dest, t, hz, dur, vel, o = {}) {
    if (dur > 0.42 && !o.short) { const per = 0.088, n = Math.min(14, Math.max(2, Math.round(dur / per)));
      for (let i = 0; i < n - 1; i++) santurStroke(dest, t + i * per, hz, vel * (0.62 - 0.15 * i / n), per * 1.4, false);
      return santurStroke(dest, t + (n - 1) * per, hz, vel * 0.85, ringFor(hz), true); }
    const ring = o.ring ? clamp(o.ring, 0.2, ringFor(hz)) : ringFor(hz); // accompaniment strokes ring less (masked in the mix, cheaper)
    return santurStroke(dest, t, hz, vel, Math.max(ring, dur), true);
  } };
  // tar / setar: a bright plucked string with a soundboard resonance peak, short noise pick, 1.2 s ring
  const tar = { play(dest, t, hz, dur, vel) {
    const ring = clamp(1.2 - hz / 2000, 0.35, 1.2), tEnd = t + ring + 0.05, nodes = [], env = gain(0); nodes.push(env); perc(env.gain, t, 0.002, 0.36 * vel, t + ring);
    const lp = filter('lowpass', clamp(hz * 6 + 800, 1200, 7000), 1); const body = filter('peaking', 230, 2.5, 5); nodes.push(lp, body); chain(lp, body, env, dest);
    const o1 = osc(W.tar, hz, t, tEnd); nodes.push(o1); o1.connect(lp);
    const n = noise(t, t + 0.015); const hp = filter('highpass', 2600, 0.7); const ng = gain(0.08 * vel); nodes.push(n, hp, ng); chain(n, hp, ng, dest);
    finish(o1, nodes); return t + ring;
  } };
  // ney: reedy harmonic stack + breath noise around the fundamental + hiss; delayed vibrato; portamento; ornaments
  const ney = { play(dest, t, hz, dur, vel, o = {}) {
    dur = Math.max(0.08, dur); const orn = o.orn || '', tEnd = t + dur + 0.16, nodes = [], amp = 0.3 * vel, rel = 0.12;
    const env = gain(0); nodes.push(env); adsr(env.gain, t, 0.07, amp, 0.25, amp * 0.85, t + dur, rel);
    const lp = filter('lowpass', clamp(Math.max(1800, hz * 7), 1800, SR * 0.45), 0.8); nodes.push(lp); chain(lp, env, dest);
    const o1 = osc(W.ney, hz, t, tEnd), o2 = sine(hz * 2.001, t, tEnd); nodes.push(o1, o2); const g2 = gain(0.12); nodes.push(g2); o1.connect(lp); o2.connect(g2); g2.connect(lp);
    const n = noise(t, tEnd); const bp = filter('bandpass', hz, 1.1); const bg = gain(0.22); nodes.push(n, bp, bg); chain(n, bp, bg, lp);
    const n2 = noise(t, tEnd); const hp = filter('highpass', 3200, 0.7); const hg = gain(0.03); nodes.push(n2, hp, hg); chain(n2, hp, hg, dest);
    const depth = orn === 'vib' ? 16 : orn ? 9 : 6;
    const [l, lg] = lfo(5.2 + rnd() * 0.6, depth, t, tEnd, 0.35); nodes.push(l, lg); lg.connect(o1.detune); lg.connect(o2.detune);
    if (o.fromHz && Math.abs(o.fromHz - hz) > 1) { // portamento: a quick legato, or a slow expressive wail
      const glide = orn === 'slide' ? 0.2 : 0.07;
      o1.frequency.setValueAtTime(o.fromHz, t); o2.frequency.setValueAtTime(o.fromHz * 2.001, t);
      o1.frequency.exponentialRampToValueAtTime(hz, t + glide); o2.frequency.exponentialRampToValueAtTime(hz * 2.001, t + glide);
    }
    if (orn === 'mordent' && o.altHz) { o1.frequency.setValueAtTime(o.altHz, t); o1.frequency.exponentialRampToValueAtTime(hz, t + 0.07); }
    if (orn === 'trillS' && o.altHz && dur > 0.32) { // کرشمه: two quick alternations with the upper neighbour
      for (let i = 0; i < 2; i++) { const ts = t + 0.05 + i * 0.1; o1.frequency.setValueAtTime(hz, ts); o1.frequency.exponentialRampToValueAtTime(o.altHz, ts + 0.03); o1.frequency.setValueAtTime(o.altHz, ts + 0.06); o1.frequency.exponentialRampToValueAtTime(hz, ts + 0.09); }
    }
    if (orn === 'tahrir' && dur > 0.4) { // تحریر: reed pulses, each ending in a quick upward scoop
      const per = 0.17, n = Math.min(7, Math.floor((dur - 0.2) / per));
      for (let i = 1; i <= n; i++) {
        const tp = t + i * per, tgt = (o.altHz || hz * 1.05) * (1 + rnd() * 0.01);
        env.gain.setValueAtTime(amp * 0.85, tp); env.gain.linearRampToValueAtTime(amp * 0.3, tp + 0.03); env.gain.linearRampToValueAtTime(amp * 0.85, tp + 0.07);
        o1.frequency.setValueAtTime(hz, tp); o1.frequency.exponentialRampToValueAtTime(tgt, tp + 0.07); o1.frequency.setValueAtTime(hz, tp + 0.08);
      }
    }
    finish(o2, nodes); return tEnd;
  } };
  // strings pad / bowed lead: three detuned saws spread L/R through one static lowpass; slow attack and release.
  // o.lead (bowed kamancheh-like): quick attack/release · o.cutoff: brightness
  const padVoice = (kind) => ({ play(dest, t, hz, dur, vel, o = {}) {
    const choir = kind === 'choir', lead = !!o.lead, tEnd = t + dur + 1.4, nodes = [], amp = (choir ? 0.17 : 0.13) * vel;
    const env = gain(0); nodes.push(env);
    const atk = choir ? 1.1 : lead ? 0.07 : 0.6, rel = choir ? 1.2 : 0.9;
    adsr(env.gain, t, atk, amp, lead ? 0.1 : 0.4, amp * 0.85, t + dur, rel); env.connect(dest);
    const detuned = [];
    if (choir) { // "ah" formants over detuned voices
      const f1 = filter('bandpass', 700, 7), f2 = filter('bandpass', 1150, 9), lp = filter('lowpass', 2600, 0.7), mix = gain(0.5); nodes.push(f1, f2, lp, mix);
      mix.connect(f1); mix.connect(f2); f1.connect(lp); f2.connect(lp); lp.connect(env);
      for (const d of [-7, 0, 7]) { const x = osc(W.voice, hz, t, tEnd, d); nodes.push(x); x.connect(mix); detuned.push(x); }
    } else {
      const lp = filter('lowpass', clamp(o.cutoff || 1200 + hz * 2, 500, 4500), 0.8); nodes.push(lp); lp.connect(env);
      // width without panners: the flat voice sits in the middle, the detuned pair left/right (before the filter + envelope)
      const gL = gain(0.33), gR = gain(0.33); nodes.push(gL, gR); gL.connect(lp); gR.connect(lp);
      for (const [d, sides] of [[-8, [gL]], [0, [gL, gR]], [8, [gR]]]) { const x = osc(W.saw, hz, t, tEnd, d); nodes.push(x); for (const g of sides) x.connect(g); detuned.push(x); }
    }
    if (choir) { const [l, lg] = lfo(4.5, 7, t, tEnd, 1.2); nodes.push(l, lg); for (const x of detuned) lg.connect(x.detune); }
    finish(detuned[detuned.length - 1], nodes); return tEnd;
  } });
  const strings = padVoice('strings'), choir = padVoice('choir');
  // horn: saw + square through a soft-clip shaper and a stepped-sweep lowpass; a "brr" scoop attack. o.stab: short accent
  const horn = { play(dest, t, hz, dur, vel, o = {}) {
    const f = hz > 520 ? hz / 2 : hz, stab = !!o.stab, durS = Math.max(0.1, dur), rel = stab ? 0.08 : 0.22, tEnd = t + durS + rel + 0.02, nodes = [], amp = 0.26 * vel;
    const env = gain(0); nodes.push(env); adsr(env.gain, t, stab ? 0.012 : 0.05, amp, stab ? 0.01 : 0.25, amp * (stab ? 0.6 : 0.8), t + durS, rel);
    const ws = shaper(3), lp = filter('lowpass', f * 2.5, 1); nodes.push(ws, lp); chain(ws, lp, env, dest);
    sweepSteps(lp.frequency, t, f * 2.5, Math.min(6000, f * 7), 0.06, 3); lp.frequency.setValueAtTime(Math.min(6000, f * 7), t + durS); sweepSteps(lp.frequency, t + durS, Math.min(6000, f * 7), f * 2.2, rel, 3);
    const o1 = osc(W.saw, f, t, tEnd), o2 = osc(W.square, f, t, tEnd, 4); nodes.push(o1, o2); const g2 = gain(0.45); nodes.push(g2);
    o1.connect(ws); o2.connect(g2); g2.connect(ws);
    for (const x of [o1, o2]) { x.frequency.setValueAtTime(f * 0.965, t); x.frequency.exponentialRampToValueAtTime(f, t + 0.06); }
    if (!stab) { const [l, lg] = lfo(5, 5, t, tEnd, 0.4); nodes.push(l, lg); lg.connect(o1.detune); lg.connect(o2.detune); }
    finish(o2, nodes); return tEnd;
  } };
  // braam: a low cinematic hit — stacked saws that fall into the note, hard-clip, stepped filter sweep, long decay
  const braam = { play(dest, t, hz, dur, vel, o = {}) {
    const f = Math.max(42, hz < 48 ? hz * 2 : hz), len = clamp(dur * 0.9, 0.8, 2.2), tEnd = t + len + 0.1, nodes = [], amp = 0.5 * vel * (o.big ? 1.15 : 1);
    const env = gain(0); nodes.push(env); perc(env.gain, t, 0.02, amp, t + len);
    const ws = shaper(8), lp = filter('lowpass', 2400, 1.2); nodes.push(ws, lp); chain(ws, lp, env, dest);
    sweepSteps(lp.frequency, t, 2400, Math.max(120, f * 4), Math.min(1.1, len), 8);
    let lastSrc = null;
    for (const [w, ratio, g] of [[W.saw, 1, 0.5], [W.saw, 1.5, 0.22], [W.square, 2, 0.12]]) { const x = osc(w, f * ratio, t, tEnd), gg = gain(g); nodes.push(x, gg); x.connect(gg); gg.connect(ws); x.frequency.setValueAtTime(f * ratio * 1.06, t); x.frequency.exponentialRampToValueAtTime(f * ratio, t + 0.35); lastSrc = x; }
    finish(lastSrc, nodes); return tEnd;
  } };
  // bass: triangle + sine sub, short notes ('pulse') or long modal roots
  const bass = { play(dest, t, hz, dur, vel) {
    dur = Math.max(0.05, dur); const tEnd = t + dur + 0.2, nodes = [], amp = 0.32 * vel, long = dur > 0.6;
    const env = gain(0); nodes.push(env); adsr(env.gain, t, long ? 0.02 : 0.004, amp, long ? 0.5 : 0.08, amp * (long ? 0.8 : 0.5), t + dur, long ? 0.14 : 0.03);
    const lp = filter('lowpass', long ? 320 : 420, 1.2); nodes.push(lp); chain(lp, env, dest);
    const o1 = osc(W.tri, hz, t, tEnd), o2 = sine(hz, t, tEnd); nodes.push(o1, o2); const g2 = gain(0.7); nodes.push(g2); o1.connect(lp); o2.connect(g2); g2.connect(lp);
    finish(o2, nodes); return tEnd;
  } };
  // drone: sub sine + filtered saw (+ fifth when bright), slow swell, 8-bar breath
  const drone = { play(dest, t, hz, dur, vel, o = {}) {
    const tEnd = t + dur + 2.5, nodes = [], amp = 0.14 * vel;
    const env = gain(0); nodes.push(env); adsr(env.gain, t, 1.6, amp, 0.5, amp * 0.9, t + dur, 2.2); env.connect(dest);
    const [l, lg] = lfo(0.08, amp * 0.25, t, t + dur + 2.2, 2); nodes.push(l, lg);
    lg.gain.setValueAtTime(amp * 0.25, t + dur); lg.gain.linearRampToValueAtTime(0, t + dur + 1.8); lg.connect(env.gain);
    const o1 = sine(hz, t, tEnd); nodes.push(o1); const g1 = gain(0.8); nodes.push(g1); o1.connect(g1); g1.connect(env);
    const o2 = osc(W.saw, hz, t, tEnd, 3); nodes.push(o2); const lp = filter('lowpass', o.bright ? 420 : 200, 1); nodes.push(lp); o2.connect(lp); lp.connect(env);
    let last = o2;
    if (o.bright) { const o3 = sine(hz * 1.5, t, tEnd), g3 = gain(0.25); nodes.push(o3, g3); o3.connect(g3); g3.connect(env); last = o3; }
    finish(last, nodes); return tEnd;
  } };
  const celesta = { play(dest, t, hz, dur, vel) {
    hz = Math.min(hz, 3600); const ring = 1.2, tEnd = t + ring, nodes = [], amp = 0.2 * vel;
    const env = gain(0); nodes.push(env); perc(env.gain, t, 0.003, amp, t + ring);
    const lp = filter('lowpass', 6000, 0.7); nodes.push(lp); chain(lp, env, dest);
    const o1 = osc(W.celesta, hz, t, tEnd); nodes.push(o1); o1.connect(lp);
    const o2 = sine(hz * 4.02, t, t + 0.5), g2 = gain(0.25); nodes.push(o2, g2); o2.connect(g2); g2.connect(lp);
    finish(o1, nodes); return tEnd;
  } };
  const harp = { play(dest, t, hz, dur, vel) {
    const ring = 0.9, tEnd = t + ring, nodes = [], amp = 0.2 * vel;
    const env = gain(0); nodes.push(env); perc(env.gain, t, 0.002, amp, t + ring);
    const lp = filter('lowpass', 3600, 0.7); nodes.push(lp); chain(lp, env, dest);
    const o1 = osc(W.santurSoft, hz, t, tEnd); nodes.push(o1); o1.connect(lp);
    const o2 = sine(hz * 2, t, t + 0.35), g2 = gain(0.2); nodes.push(o2, g2); o2.connect(g2); g2.connect(lp);
    finish(o1, nodes); return tEnd;
  } };

  // ===== drums: dom (heavy), tek (bright), pel (soft), tom (mid), timpani (big). play(dest, t, vel) → end time
  const thump = (dest, t, vel, f0, f1, drop, ring, amp, noiseF, noiseAmp, extra) => {
    const tEnd = t + ring + 0.05, nodes = [], env = gain(0); nodes.push(env); perc(env.gain, t, 0.002, amp * vel, t + ring); env.connect(dest);
    const o = sine(f0, t, tEnd); nodes.push(o); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + drop); o.connect(env);
    if (extra) for (const [ratio, g, r] of extra) { const x = sine(f0 * ratio, t, t + r + 0.05), gg = gain(g); nodes.push(x, gg); x.connect(gg); gg.connect(env); }
    if (noiseAmp > 0) { const n = noise(t, t + 0.05), f = filter('lowpass', noiseF, 0.7), ng = gain(0); nodes.push(n, f, ng); perc(ng.gain, t, 0.001, noiseAmp * vel, t + 0.045); chain(n, f, ng, dest); }
    finish(o, nodes); return t + ring;
  };
  const click = (dest, t, vel, freq, q, ring, amp, tail) => {
    const tEnd = t + ring + 0.03, nodes = [], env = gain(0); nodes.push(env); perc(env.gain, t, 0.0008, amp * vel, t + ring);
    const bp = filter('bandpass', freq, q); nodes.push(bp); chain(bp, env, dest);
    const n = noise(t, tEnd); nodes.push(n); n.connect(bp);
    if (tail) for (const [f2, a2, r2] of tail) { const e2 = gain(0); nodes.push(e2); perc(e2.gain, t, 0.001, a2 * vel, t + r2); e2.connect(dest); const s = sine(f2, t, t + r2 + 0.05); nodes.push(s); s.connect(e2); }
    finish(n, nodes); return t + ring;
  };
  const drum = (fn) => ({ play: (dest, t, vel) => fn(dest, t, clamp(vel, 0, 1.2)) });
  const drums = {
    tombak: { // dom: pitched body resonance (175 → 62 Hz); tek: bright click; pel: soft; tom: mid
      dom: drum((d, t, v) => thump(d, t, v, 175, 62, 0.055, 0.26, 0.9, 400, 0.25)),
      tek: drum((d, t, v) => click(d, t, v, 3600, 1.3, 0.03, 0.5, [[1700, 0.12, 0.025]])),
      pel: drum((d, t, v) => click(d, t, v, 1900, 1.0, 0.05, 0.22)),
      tom: drum((d, t, v) => thump(d, t, v, 150, 92, 0.04, 0.32, 0.6, 600, 0.2)),
    },
    def: { // frame drum: lighter membrane with a ring partial; tek with zing (jingles)
      dom: drum((d, t, v) => thump(d, t, v, 115, 95, 0.03, 0.18, 0.55, 300, 0.22, [[1.7, 0.35, 0.1]])),
      tek: drum((d, t, v) => click(d, t, v, 2800, 0.9, 0.035, 0.45, [[6400, 0.05, 0.08], [7900, 0.04, 0.07], [9200, 0.03, 0.05]])),
      pel: drum((d, t, v) => click(d, t, v, 2400, 0.8, 0.03, 0.2)),
      tom: drum((d, t, v) => thump(d, t, v, 120, 90, 0.04, 0.25, 0.45, 400, 0.15)),
      timpani: null,
    },
    davul: { // bass drum + beater; timpani: big tuned hit
      dom: drum((d, t, v) => thump(d, t, v, 92, 48, 0.08, 0.4, 0.85, 260, 0.4)),
      tek: drum((d, t, v) => click(d, t, v, 1900, 2, 0.025, 0.6, [[700, 0.25, 0.03]])),
      pel: drum((d, t, v) => click(d, t, v, 1500, 1.2, 0.03, 0.25)),
      tom: drum((d, t, v) => thump(d, t, v, 125, 80, 0.05, 0.35, 0.6, 450, 0.2)),
      timpani: drum((d, t, v) => thump(d, t, v, 74, 66, 0.1, 2.0, 0.9, 320, 0.45, [[1.5, 0.3, 0.9], [1.98, 0.15, 0.5]])),
    },
    // hoof (2.3): Rakhsh's canter — a soft low thud with a short low-passed noise pad sound (dom = the strong beat,
    // tek/pel = the two light beats). Quiet by design: it is a bed under the music, not a drum solo.
    hoof: {
      dom: drum((d, t, v) => thump(d, t, v, 120, 68, 0.05, 0.1, 0.5, 260, 0.18)),
      tek: drum((d, t, v) => thump(d, t, v, 150, 95, 0.03, 0.055, 0.26, 420, 0.1)),
      pel: drum((d, t, v) => thump(d, t, v, 150, 95, 0.03, 0.055, 0.2, 420, 0.07)),
    },
  };
  // wind (2.3): a noise swell through a slowly moving band-pass — desert gusts (the thirst boss), cave draughts and
  // the encounter riser (o.riser: a rising sweep). Same signature as the melodic instruments (hz ignored).
  const wind = { play(dest, t, hz, dur, vel, o = {}) {
    dur = Math.max(0.3, dur); const rel = o.riser ? 0.25 : dur * 0.35 + 0.2, tEnd = t + dur + rel + 0.05, nodes = [], amp = 0.16 * vel;
    const env = gain(0); nodes.push(env);
    adsr(env.gain, t, o.riser ? dur * 0.9 : dur * 0.45, amp, 0.1, amp, t + dur, rel);
    const n = noise(t, tEnd), f = filter('bandpass', o.riser ? 300 : 500, o.riser ? 1.2 : 0.8); nodes.push(n, f); chain(n, f, env, dest);
    if (o.riser) sweepSteps(f.frequency, t, 300, 3200, dur, 10);
    else { const [l, lg] = lfo(0.18, 180, t, tEnd, 0.8); nodes.push(l, lg); lg.connect(f.frequency); }
    finish(n, nodes); return tEnd;
  } };
  // chime (2.3): the coin — two sine partials (the fundamental and a slightly inharmonic fourth partial that dies
  // three times faster), 2 ms attack, exponential decay over `ring` (≈ 130 ms). Santur/celesta-like, never harsh.
  const chime = { play(dest, t, hz, dur, vel, o = {}) {
    hz = clamp(hz, 400, 2600); const ring = clamp(o.ring ?? 0.13, 0.06, 0.2), tEnd = t + ring + 0.03, nodes = [], amp = 0.3 * vel;
    const env = gain(0); nodes.push(env); env.connect(dest); perc(env.gain, t, 0.002, amp, t + ring);
    const o1 = sine(hz, t, tEnd); nodes.push(o1); o1.connect(env);
    const o2 = sine(hz * 3.98, t, t + ring * 0.45 + 0.02), g2 = gain(0.16); nodes.push(o2, g2); o2.connect(g2); g2.connect(env);
    finish(o1, nodes); return t + ring;
  } };
  return { voices: () => voices, W, instruments: { santur, tar, ney, strings, choir, horn, braam, bass, drone, celesta, harp, wind, chime }, drums, helpers: { gain, filter, osc, sine, noise, chain, finish, perc, adsr, lfo } };
}
