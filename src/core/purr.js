// A synthesized purr: no audio files needed.
// Real purrs are ~25 Hz bursts of rumbling noise, louder on the exhale,
// with a short pause between breaths. We generate one breath cycle and loop it.

export class Purr {
  constructor() {
    this.ctx = null;
    this.buffer = null;
    this.source = null;
    this.gain = null;
    this.muted = false;
  }

  _init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.buffer = this._makeBuffer();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 0;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    this.gain.connect(lp).connect(this.ctx.destination);
  }

  _makeBuffer() {
    const sr = this.ctx.sampleRate;
    const cycle = 1.9; // seconds per breath (inhale + exhale)
    const n = Math.floor(sr * cycle);
    const buf = this.ctx.createBuffer(1, n, sr);
    const out = buf.getChannelData(0);
    let phase = 0;
    let lp1 = 0,
      lp2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const inhale = t < 0.75;
      // breath envelope: inhale softer, tiny gap, exhale stronger
      let breath;
      if (inhale) breath = 0.55 * Math.sin((Math.PI * t) / 0.75);
      else if (t < 0.85) breath = 0;
      else breath = Math.sin((Math.PI * (t - 0.85)) / (cycle - 0.85));
      const rate = inhale ? 23 : 27; // pulses per second
      phase += rate / sr;
      // sharp pulse per cycle (the "rumble" of the larynx)
      const pulse = Math.pow(Math.max(0, Math.sin(2 * Math.PI * phase)), 6);
      // low-passed noise gives it the throaty texture
      const noise = Math.random() * 2 - 1;
      lp1 += (noise - lp1) * 0.08;
      lp2 += (lp1 - lp2) * 0.08;
      const tone = Math.sin(2 * Math.PI * phase * 2) * 0.25 + Math.sin(2 * Math.PI * phase * 4) * 0.12;
      out[i] = (lp2 * 6 + tone) * pulse * breath * 0.6;
    }
    // soften the loop seam
    const fade = Math.floor(sr * 0.01);
    for (let i = 0; i < fade; i++) {
      out[i] *= i / fade;
      out[n - 1 - i] *= i / fade;
    }
    return buf;
  }

  start(volume = 0.8) {
    if (this.muted) return;
    this._init();
    if (this.ctx.state === "suspended") this.ctx.resume();
    if (!this.source) {
      this.source = this.ctx.createBufferSource();
      this.source.buffer = this.buffer;
      this.source.loop = true;
      this.source.connect(this.gain);
      this.source.start();
    }
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(volume, now, 0.15);
  }

  stop() {
    if (!this.source) return;
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(0, now, 0.25);
    const src = this.source;
    this.source = null;
    setTimeout(() => src.stop(), 1500);
  }

  setMuted(m) {
    this.muted = m;
    if (m) this.stop();
  }
}
