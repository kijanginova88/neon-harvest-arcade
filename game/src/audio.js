// Neon Harvest — all sound is synthesized with WebAudio: no audio files,
// no network. Created lazily on the first user gesture (browsers require it).
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._noiseBuf = null;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    if (!this._noiseBuf) {
      const len = this.ctx.sampleRate * 0.5;
      this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this._noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  shoot() {
    this._tone(720, 0.07, 'square', 0.05, 240);
  }

  pickup(combo) {
    const base = 520 + Math.min(combo, 8) * 60;
    this._tone(base, 0.09, 'sine', 0.12);
    this._tone(base * 1.5, 0.12, 'sine', 0.1);
  }

  explosion(big) {
    this._noise(big ? 0.5 : 0.28, big ? 0.3 : 0.18, big ? 900 : 1400);
    this._tone(big ? 160 : 220, 0.3, 'sawtooth', 0.1, 40);
  }

  hit() {
    this._noise(0.35, 0.28, 700);
    this._tone(110, 0.4, 'sawtooth', 0.16, 35);
  }

  powerup() {
    [660, 880, 1320].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.12, 'triangle', 0.12), i * 70);
    });
  }

  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.16, 'triangle', 0.12), i * 90);
    });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.3, 'sawtooth', 0.1), i * 160);
    });
  }
}
