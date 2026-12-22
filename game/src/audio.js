// Moonberry Harbor Grand Prix — every sound is synthesised with WebAudio:
// a two-stroke engine that follows your speed, item jingles, boost whoosh,
// countdown beeps and the finish fanfare. No audio files, no network.
'use strict';

MB.audio = {
  ctx: null, muted: false, engine: null, engineGain: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // engine: saw + square sub through a lowpass, pitch tracks speed
    this.engine = this.ctx.createOscillator(); this.engine.type = 'sawtooth';
    this.sub = this.ctx.createOscillator(); this.sub.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engine.connect(filter); this.sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engine.start(); this.sub.start();
  },
  engineUpdate(speedFrac, boosting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 62 + speedFrac * 210 + (boosting ? 46 : 0);
    this.engine.frequency.setTargetAtTime(f, t, 0.05);
    this.sub.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.engineGain.gain.setTargetAtTime(
      this.muted || !racing ? 0 : 0.028 + speedFrac * 0.035, t, 0.09);
  },
  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol || 0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  noise(dur, vol, freqFrom, freqTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(freqFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0);
  },
  pickup() { this.tone(880, 0.12, 'triangle', 0.18); this.tone(1318, 0.16, 'triangle', 0.18, null, 0.07); },
  useItem() { this.tone(520, 0.14, 'square', 0.07, 1040); },
  boost() { this.noise(0.55, 0.20, 500, 2600); this.tone(220, 0.5, 'sawtooth', 0.05, 660); },
  pad() { this.noise(0.35, 0.14, 700, 2400); },
  bump() { this.noise(0.12, 0.16, 300, 120); this.tone(90, 0.14, 'sine', 0.22, 55); },
  spin() { this.tone(700, 0.55, 'triangle', 0.16, 140); },
  shieldBlock() { this.tone(1180, 0.2, 'sine', 0.18, 1560); },
  countBeep(final) { this.tone(final ? 1046 : 523, final ? 0.55 : 0.22, 'square', 0.12); },
  lap() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.16, null, i * 0.09)); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.34, 'triangle', 0.18, null, i * 0.14));
    this.noise(0.9, 0.05, 3000, 5000);
  },
};
