#!/usr/bin/env python3
"""Loudness / peak / spectrum analysis of WAV renders (Haft Khan 2.3 audio QA).

Reads a 16/24/32-bit PCM or float WAV (mono or stereo, any sample rate) and reports:
  peak        sample peak (dBFS)
  true peak   4x oversampled true peak (dBTP) — the inter-sample peaks a DAC can produce
  lufs        integrated loudness (ITU-R BS.1770-4 K-weighting, 400 ms blocks, absolute −70 LUFS + relative
              −10 LU gates); pyloudnorm when installed, otherwise the built-in filter chain of this module
  lra         loudness range (LU, BS.1770-4 short-term 3 s windows, −20 LU relative gate)
  rms         overall RMS (dBFS)
  bands       share of energy per band: sub <60 · low 60–250 · mid 250–2000 · himid 2–6k · high 6–16k Hz
  centroid    energy-weighted spectral centroid (Hz)
  clip        samples at |x| >= 0.999 (digital clipping count)
  active      seconds until the last sample above −50 dBFS (the audible duration of a cue)

Usage:
  python3 -I scripts/audio_loudness.py a.wav b.wav …          table
  python3 -I scripts/audio_loudness.py --json a.wav           one JSON object per file
As a module: from audio_loudness import analyse; analyse(path, sr_max=48000) → dict
"""
import argparse, json, math, os, sys, wave

import numpy as np

try:
    import pyloudnorm as pyln  # noqa: E402
except Exception:  # noqa: BLE001
    pyln = None


def read_wav(path):
    """→ (float64 array [n, ch], sample rate). Uses soundfile when present, else the stdlib for 16-bit PCM."""
    sr = None
    try:
        import soundfile as sf  # noqa: E402
        x, sr = sf.read(path, dtype='float64', always_2d=True)
        return x, int(sr)
    except Exception:  # noqa: BLE001
        pass
    with wave.open(path, 'rb') as w:
        n, ch, sw, sr = w.getnframes(), w.getnchannels(), w.getsampwidth(), w.getframerate()
        raw = w.readframes(n)
    if sw == 2:
        x = np.frombuffer(raw, dtype='<i2').astype(np.float64) / 32768.0
    elif sw == 4:
        x = np.frombuffer(raw, dtype='<i4').astype(np.float64) / 2147483648.0
    else:
        x = np.frombuffer(raw, dtype='<f4').astype(np.float64) if sw == 32 else None
        if x is None:
            raise SystemExit(f'{path}: unsupported sample width {sw}')
    return x.reshape(-1, ch), int(sr)


# ---- BS.1770-4 K-weighting (48 kHz coefficients re-derived for other rates) -------------------------------------
def _k_filter(sr, f0, q, gain_db, kind):
    """Biquad (RBJ cookbook) for the K-weighting stage; the ITU coefficients are the 48 kHz special case."""
    A = 10 ** (gain_db / 40)
    w0 = 2 * math.pi * f0 / sr
    alpha = math.sin(w0) / (2 * q)
    c, s = math.cos(w0), math.sin(w0)
    if kind == 'highshelf':
        b0 = A * ((A + 1) + (A - 1) * c + 2 * math.sqrt(A) * alpha)
        b1 = -2 * A * ((A - 1) + (A + 1) * c)
        b2 = A * ((A + 1) + (A - 1) * c - 2 * math.sqrt(A) * alpha)
        a0 = (A + 1) - (A - 1) * c + 2 * math.sqrt(A) * alpha
        a1 = 2 * ((A - 1) - (A + 1) * c)
        a2 = (A + 1) - (A - 1) * c - 2 * math.sqrt(A) * alpha
    else:  # high-pass
        b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2
        a0 = 1 + alpha; a1 = -2 * c; a2 = 1 - alpha
    return np.array([b0, b1, b2]) / a0, np.array([1.0, a1 / a0, a2 / a0])


def _biquad(x, b, a):
    from scipy.signal import lfilter
    return lfilter(b, a, x, axis=0)


def lufs_integrated(x, sr):
    """Integrated loudness of array [n, ch] (BS.1770-4). Returns (integrated LUFS or None, LRA LU or None, max short-term)."""
    b1, a1 = _k_filter(sr, 1681.974450955533, 0.7071752369554196, 3.999843853973347, 'highshelf')
    b2, a2 = _k_filter(sr, 38.13547087602444, 0.5003270373238773, 0.0, 'highpass')
    y = _biquad(_biquad(x, b1, a1), b2, a2)
    # channel weights: 1.0 front, 1.41 surround — stereo renders here are front only
    blk, hop = int(round(sr * 0.4)), int(round(sr * 0.1))
    if len(y) < blk:
        return None, None, None
    p = (y ** 2).sum(axis=1)
    csum = np.concatenate([[0.0], np.cumsum(p)])
    ms = (csum[blk::hop] - csum[:-blk:hop]) / blk  # mean square per 400 ms block (100 ms hop)
    ms = ms[ms > 0]
    if not len(ms):
        return None, None, None
    l = -0.691 + 10 * np.log10(ms)
    a = l > -70.0  # absolute gate
    if not a.any():
        return None, None, None
    thr = -0.691 + 10 * np.log10(ms[a].mean()) - 10.0
    rel = a & (l > thr)
    if not rel.any():
        return None, None, None
    integrated = -0.691 + 10 * np.log10(ms[rel].mean())
    # loudness range: 3 s short-term windows (1 s hop), −20 LU relative gate, 10th → 95th percentile
    blk3, hop3 = int(round(sr * 3.0)), int(round(sr * 1.0))
    lra = None
    if len(p) >= blk3:
        ms3 = (csum[blk3::hop3] - csum[:-blk3:hop3]) / blk3
        ms3 = ms3[ms3 > 0]
        if len(ms3):
            l3 = -0.691 + 10 * np.log10(ms3)
            a3 = l3 > -70
            if a3.any():
                thr3 = -0.691 + 10 * np.log10(np.power(10, (l3[a3] + 0.691) / 10).mean()) - 20.0
                r3 = l3[a3 & (l3 > thr3)]
                if len(r3):
                    lra = float(np.percentile(r3, 95) - np.percentile(r3, 10))
    st = None
    if len(p) >= blk3:
        ms3 = (csum[blk3::hop3] - csum[:-blk3:hop3]) / blk3
        ms3 = ms3[ms3 > 0]
        if len(ms3):
            st = float((-0.691 + 10 * np.log10(ms3)).max())
    return float(integrated), lra, st


def true_peak(x, sr, oversample=4):
    """Peak of the 4x oversampled signal (polyphase FIR), dBTP."""
    from scipy.signal import resample_poly
    up = resample_poly(x, oversample, 1, axis=0)
    return float(20 * np.log10(max(float(np.abs(up).max()), 1e-12)))


def bands_and_centroid(x, sr):
    """Energy shares (%) per band and the energy-weighted centroid via Welch PSDs (both channels summed)."""
    from scipy.signal import welch
    f = None
    acc = None
    for ch in range(x.shape[1]):
        f, p = welch(x[:, ch], sr, nperseg=min(4096, len(x)))
        acc = p if acc is None else acc + p
    edges = [0, 60, 250, 2000, 6000, min(16000, sr / 2)]
    names = ['sub', 'low', 'mid', 'himid', 'high']
    total = float(acc.sum()) or 1e-20
    out = {}
    for i, name in enumerate(names):
        m = (f >= edges[i]) & (f < edges[i + 1] if i < len(names) - 1 else f <= edges[i + 1])
        out[name] = round(100.0 * float(acc[m].sum()) / total, 1)
    centroid = float((f * acc).sum() / total)
    return out, centroid


def analyse(path, sr_max=48000):
    x, sr = read_wav(path)
    info = {'file': os.path.basename(path), 'sr': sr, 'channels': int(x.shape[1]), 'seconds': round(len(x) / sr, 3)}
    if sr > sr_max and sr % sr_max == 0:  # keep the analysis affordable for 96k renders
        x = x[:: sr // sr_max]; sr = sr_max
    peak = float(np.abs(x).max()) if len(x) else 0.0
    rms = float(np.sqrt((x ** 2).mean())) if len(x) else 0.0
    info['peak'] = round(20 * math.log10(max(peak, 1e-12)), 2)
    info['rms'] = round(20 * math.log10(max(rms, 1e-12)), 2)
    info['true_peak'] = round(true_peak(x, sr), 2) if len(x) else None
    clip = int((np.abs(x) >= 0.999).sum())
    info['clip'] = clip
    # audible duration: last sample above −50 dBFS in either channel
    a = np.abs(x).max(axis=1)
    idx = np.nonzero(a > 10 ** (-50 / 20))[0]
    info['active'] = round(float((idx[-1] + 1) / sr), 3) if len(idx) else 0.0
    # first audible sample (cues rendered in isolation: the latency before the sound starts)
    info['onset'] = round(float(idx[0] / sr), 4) if len(idx) else None
    if pyln is not None:
        try:
            meter = pyln.Meter(sr)
            lufs = float(meter.integrated_loudness(x)) if len(x) > sr * 0.4 else None
            info['lufs'] = round(lufs, 2) if lufs is not None else None
        except Exception:  # noqa: BLE001
            info['lufs'] = None
    else:
        l, _, _ = lufs_integrated(x, sr)
        info['lufs'] = round(l, 2) if l is not None else None
    _, lra, st = lufs_integrated(x, sr)
    info['lra'] = round(lra, 1) if lra is not None else None
    info['max_short'] = round(st, 1) if st is not None else None
    b, c = bands_and_centroid(x, sr)
    info['bands'] = b
    info['centroid'] = int(c)
    return info


def _fmt(v, w=6, d=1):
    return f'{v:{w}.{d}f}' if v is not None else ' ' * (w - 3) + 'n/a'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='+')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    rows = []
    for f in a.files:
        try:
            rows.append(analyse(f))
        except Exception as e:  # noqa: BLE001
            rows.append({'file': os.path.basename(f), 'error': str(e)})
    if a.json:
        for r in rows:
            print(json.dumps(r, ensure_ascii=False))
        return
    print(f"{'file':22} {'sec':>6} {'LUFS':>6} {'LRA':>5} {'peak':>6} {'dBTP':>6} {'rms':>6} {'clip':>4} {'act':>5} {'cent':>5}  sub   low   mid  himid  high")
    for r in rows:
        if 'error' in r:
            print(f"{r['file']:22} ERROR {r['error']}")
            continue
        b = r['bands']
        print(f"{r['file']:22} {r['seconds']:6.1f} {_fmt(r['lufs'])} {_fmt(r['lra'], 5)} {_fmt(r['peak'])} {_fmt(r['true_peak'])} {_fmt(r['rms'])} {r['clip']:4d} {r['active']:5.2f} {r['centroid']:5d}  "
              f"{b['sub']:4.1f} {b['low']:5.1f} {b['mid']:5.1f} {b['himid']:6.1f} {b['high']:5.1f}")


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    main()
