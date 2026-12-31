// Web Audio: synthesised santur-like music (Shur-flavoured scale, 6/8) and sound effects. No audio files.
export class AudioEngine {
  constructor(settings) {
    this.ctx = null;
    this.musicVol = settings.music ?? 0.6;
    this.sfxVol = settings.sfx ?? 0.9;
    this.muted = false;
    this.playing = false;
    this.step = 0; this.nextT = 0; this.timer = null; this.intensity = 0;
    this.noiseBuf = null;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 1; this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain(); this.music.gain.value = this.musicVol * 0.35; this.music.connect(this.master);
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = this.sfxVol * 0.6; this.sfx.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }
  setVolumes(music, sfx) {
    this.musicVol = music; this.sfxVol = sfx;
    if (this.ctx) { this.music.gain.setTargetAtTime(this.muted ? 0 : music * 0.35, this.ctx.currentTime, 0.05); this.sfx.gain.setTargetAtTime(this.muted ? 0 : sfx * 0.6, this.ctx.currentTime, 0.05); }
  }
  setMuted(m) {
    this.muted = m; this.setVolumes(this.musicVol, this.sfxVol);
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  // ---- voices ----
  pluck(freq, t, dur, vol, dest) {
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(1200, t + dur);
    const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2;
    const g2 = c.createGain(); g2.gain.value = 0.35;
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(f); f.connect(dest || this.sfx);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  tone(freq, t, dur, vol, type, dest, slideTo, attack) {
    const c = this.ctx, o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(t, dur, vol, freq, q, type, dest) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    s.start(t); s.stop(t + dur + 0.02);
  }
  tom(t, vol) {
    const c = this.ctx, o = c.createOscillator(); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.12);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.3);
  }
  tek(t, vol) { this.noise(t, 0.07, vol, 2400, 1.6, 'bandpass', this.music); }

  // ---- sfx ----
  play(name) {
    if (!this.ctx || this.muted || this.sfxVol <= 0) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'coin': this.tone(1318, t, 0.09, 0.16, 'triangle'); this.tone(1760, t + 0.06, 0.22, 0.14, 'triangle'); break;
      case 'coin2': this.tone(1760, t, 0.08, 0.14, 'triangle'); this.tone(2093, t + 0.05, 0.2, 0.12, 'triangle'); break;
      case 'jump': this.tone(320, t, 0.2, 0.2, 'sine', null, 720); this.noise(t, 0.12, 0.07, 900, 1); break;
      case 'land': this.noise(t, 0.09, 0.16, 320, 1, 'lowpass'); this.tone(120, t, 0.09, 0.18, 'sine', null, 60); break;
      case 'duck': this.noise(t, 0.18, 0.12, 700, 1.2); this.tone(420, t, 0.16, 0.09, 'sine', null, 180); break;
      case 'lane': this.noise(t, 0.08, 0.08, 1500, 1.5); break;
      case 'stumble': this.noise(t, 0.22, 0.3, 500, 0.8); this.tone(150, t, 0.25, 0.35, 'sine', null, 55); this.tone(220, t + 0.05, 0.18, 0.18, 'sawtooth', null, 110); break;
      case 'caught': [587, 523, 466, 440].forEach((f, i) => this.tone(f, t + i * 0.17, 0.3, 0.2, 'sawtooth')); this.tone(110, t + 0.7, 0.9, 0.3, 'sine', null, 55); break;
      case 'power': [587, 698, 880, 1175].forEach((f, i) => this.pluck(f, t + i * 0.07, 0.5, 0.28)); break;
      case 'khan': this.tone(146.8, t, 2.2, 0.3, 'sine'); this.tone(220, t, 1.8, 0.16, 'sine'); this.tone(293.7, t, 1.4, 0.12, 'triangle'); this.tone(440, t, 1.0, 0.06, 'sine'); break;
      case 'click': this.tone(880, t, 0.06, 0.12, 'sine'); break;
      case 'smash': this.noise(t, 0.18, 0.32, 1800, 0.6); this.tone(200, t, 0.16, 0.3, 'sine', null, 60); break;
      case 'flight': this.tone(400, t, 0.45, 0.18, 'sine', null, 1000); [1568, 1760, 2093].forEach((f, i) => this.pluck(f, t + 0.1 + i * 0.08, 0.5, 0.18)); break;
      case 'win': [587, 740, 880, 1175, 1480, 1760].forEach((f, i) => this.pluck(f, t + i * 0.1, 0.9, 0.3)); this.tone(73.4, t, 1.8, 0.3, 'sine'); break;
      case 'roar': this.tone(90, t, 0.7, 0.45, 'sawtooth', null, 55); this.noise(t, 0.6, 0.25, 300, 0.7, 'lowpass'); this.tone(140, t + 0.1, 0.5, 0.2, 'square', null, 70); break;
      case 'fire': this.noise(t, 0.9, 0.3, 900, 0.5, 'bandpass'); this.noise(t, 0.9, 0.2, 2500, 0.4, 'highpass'); break;
      case 'water': this.tone(900, t, 0.12, 0.2, 'sine', null, 1400); this.tone(1400, t + 0.08, 0.2, 0.15, 'sine', null, 2200); break;
      case 'whoosh': this.noise(t, 0.3, 0.22, 600, 0.6, 'bandpass'); break;
      case 'magic': [1046, 1318, 1568, 2093, 2637].forEach((f, i) => this.tone(f, t + i * 0.05, 0.25, 0.08, 'sine')); break;
      case 'revive': [440, 587, 880, 1175].forEach((f, i) => this.pluck(f, t + i * 0.12, 0.8, 0.3)); break;
      case 'fail': [440, 415, 392, 370].forEach((f, i) => this.tone(f, t + i * 0.2, 0.35, 0.18, 'triangle')); break;
      case 'snort': this.noise(t, 0.12, 0.28, 1100, 1.2, 'bandpass'); this.noise(t + 0.16, 0.1, 0.22, 900, 1.2, 'bandpass'); this.tone(180, t, 0.12, 0.1, 'sawtooth', null, 120); break; // رخش: warning snort
      case 'reveal': [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, t + i * 0.04, 0.5, 0.1, 'sine')); this.noise(t, 0.5, 0.12, 4000, 0.8, 'highpass'); break; // نور یزدان
      case 'capture': this.noise(t, 0.35, 0.3, 500, 0.7, 'bandpass'); this.tone(300, t + 0.1, 0.25, 0.2, 'triangle', null, 150); break;
    }
  }

  // ---- music ----
  startMusic() {
    if (!this.ensure() || this.playing) return;
    this.playing = true; this.step = 0; this.nextT = this.ctx.currentTime + 0.1;
    const c = this.ctx; this.drone = [];
    [73.42, 146.83, 220].forEach((f, i) => {
      const o = c.createOscillator(); o.type = i === 2 ? 'sine' : i ? 'triangle' : 'sawtooth'; o.frequency.value = f;
      const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 320;
      const g = c.createGain(); g.gain.value = i === 2 ? 0.02 : i ? 0.05 : 0.03;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.18 + i * 0.07; const lg = c.createGain(); lg.gain.value = 0.012;
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(flt); flt.connect(g); g.connect(this.music); o.start(); lfo.start();
      this.drone.push(o, lfo);
    });
    this.timer = setInterval(() => this.schedule(), 40);
  }
  stopMusic() {
    if (!this.playing) return;
    this.playing = false; clearInterval(this.timer);
    if (this.drone) { this.drone.forEach((o) => { try { o.stop(); } catch (e) {} }); this.drone = null; }
  }
  schedule() {
    const c = this.ctx, stepDur = 60 / 104 / 3; // 6/8, eighth notes
    while (this.nextT < c.currentTime + 0.15) { this.scheduleStep(this.step, this.nextT); this.step++; this.nextT += stepDur; }
  }
  scheduleStep(step, t) {
    const s = step % 6, bar = Math.floor(step / 6);
    // Shur-ish: D Eb(raised 2nd variant) F G A Bb C — here transposed to D = 587Hz
    const scale = [587.33, 611.6, 698.46, 783.99, 880, 932.33, 1046.5, 1174.66, 1318.5];
    const phrases = [
      [0, 1, 2, 3, 2, 1, 0, 1, 2, 1, 0, -1, 0, 2, 3, 2, 1, -1, 0, 1, 0, -1, -1, -1],
      [3, 4, 5, 4, 3, 2, 3, 2, 1, 0, 1, -1, 0, 2, 3, 5, 3, 2, 1, 2, 0, -1, -1, -1],
      [0, 0, 2, 3, 4, 3, 2, 1, 2, 3, 2, -1, 0, 1, 2, 1, 0, -1, 2, 1, 0, -1, -1, -1],
      [5, 4, 3, 4, 5, 6, 5, 4, 3, 4, 3, 2, 1, 2, 3, 2, 1, 0, 1, 0, 1, -1, -1, -1],
    ];
    const phr = phrases[Math.floor(bar / 4) % phrases.length];
    const deg = phr[step % 24];
    const intense = this.intensity > 0.5;
    if (deg >= 0) {
      const f = scale[deg];
      this.pluck(f, t, 0.8, 0.2, this.music);
      if (intense && s % 2 === 0) this.pluck(f * 1.5, t + 0.02, 0.5, 0.07, this.music); // fifth drone when intense
      if (s === 0 && bar % 4 === 0) this.pluck(f * 0.5, t, 1.2, 0.13, this.music);
    }
    if (s === 0) this.tom(t, 0.55);
    if (s === 3) this.tek(t, 0.32);
    if (s === 5) this.tek(t, 0.26);
    if (bar % 4 === 3 && (s === 2 || s === 4)) this.tek(t, 0.2);
    if (intense && (s === 1 || s === 4) && Math.random() < this.intensity * 0.6) this.tek(t, 0.14);
    if (this.intensity > 0.8 && s === 2 && bar % 2 === 1) this.tom(t, 0.35);
  }
}
