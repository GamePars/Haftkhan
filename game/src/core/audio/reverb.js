// Reverb impulse responses generated from noise (no audio files). Pure (returns Float32Array pairs); the engine
// wraps them into AudioBuffers. A hall of 2–4 s with early reflections and progressive high-frequency damping.
export function makeImpulse({ seconds = 2.8, decay = 2.6, sampleRate = 44100, preDelay = 0.018, tone = 0.35, taps = 8, seed = 7 } = {}) {
  const len = Math.max(8, Math.floor(seconds * sampleRate));
  const L = new Float32Array(len), R = new Float32Array(len);
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pre = Math.floor(preDelay * sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ch ? R : L; let lp = 0;
    // early reflections: a few taps with alternating channel emphasis
    for (let i = 0; i < taps; i++) {
      const at = pre + Math.floor((0.004 + i * 0.0043 + rnd() * 0.003) * sampleRate);
      if (at < len) d[at] += (1 - i / taps) * (i % 2 === ch ? 0.9 : 0.45) * 0.6;
    }
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sampleRate;
      const env = Math.exp(-t * 6.9 / decay) * (1 - Math.exp(-t * 900)); // smooth onset, RT60 = decay
      const white = rnd() * 2 - 1;
      // damping: the one-pole coefficient shrinks over time → highs die first
      const k = 0.03 + 0.45 * Math.exp(-t / 1.1);
      lp += (white - lp) * k;
      d[i] += (lp + white * tone) * env * 0.6;
    }
  }
  // Unity energy (Σ h² = 1 per channel): a sustained input comes out of the convolver at its own level, so the
  // engine's return gain is the wet amount. Without this a 2.8 s noise IR amplifies its input by ~+20 dB.
  for (const d of [L, R]) { let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; const k = e > 0 ? 1 / Math.sqrt(e) : 1; for (let i = 0; i < d.length; i++) d[i] *= k; }
  return { left: L, right: R, sampleRate, seconds };
}

/** Build an AudioBuffer from an impulse. */
export function impulseBuffer(ctx, opts) {
  const { left, right } = makeImpulse({ sampleRate: ctx.sampleRate, ...opts });
  const buf = ctx.createBuffer(2, left.length, ctx.sampleRate);
  buf.copyToChannel(left, 0); buf.copyToChannel(right, 1);
  return buf;
}
