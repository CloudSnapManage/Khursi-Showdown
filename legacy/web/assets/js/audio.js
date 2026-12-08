/* WebAudio-only sound. No files, no external requests. */
import { getSave, writeSave } from "./save.js";

const SCALE = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0];

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noise = null;
    this.started = false;
    this.musicTimer = null;
    this.step = 0;
    this.nextTime = 0;
    this.muted = getSave().muted;
    this.musicVol = getSave().music / 100;
    this.sfxVol = getSave().sfx / 100;
    this._unlockBound = () => this.unlock();
  }

  attachUnlock() {
    const unlock = () => this.unlock();
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true });
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicVol * 0.22;
    this.musicGain.connect(this.master);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol * 0.8;
    this.sfxGain.connect(this.master);
    this.noise = this._makeNoise(ctx, 2);
    this.startMusic();
  }

  _makeNoise(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.02);
    writeSave({ muted });
  }

  setMusic(v) {
    this.musicVol = v / 100;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicVol * 0.22, this.ctx.currentTime, 0.04);
    writeSave({ music: v });
  }

  setSfx(v) {
    this.sfxVol = v / 100;
    if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.8, this.ctx.currentTime, 0.04);
    writeSave({ sfx: v });
  }

  /* ---------- music ---------- */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    this.nextTime = this.ctx.currentTime + 0.15;
    this.musicTimer = setInterval(() => this._schedule(), 220);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  _schedule() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const beat = 60 / 92 / 2;
    while (this.nextTime < ctx.currentTime + 0.6) {
      this._musicStep(this.step, this.nextTime, beat);
      this.nextTime += beat;
      this.step = (this.step + 1) % 16;
    }
  }

  _musicStep(step, time, beat) {
    if (this.muted || this.musicVol <= 0 || !this.musicGain) return;
    const out = this.musicGain;
    const pattern = [0, 2, 3, 5, 7, 5, 3, 2, 0, 3, 5, 7, 5, 3, 2, 0];
    const root = step < 8 ? 0 : 3;
    if (step % 2 === 0) {
      const freq = SCALE[(pattern[step] + root) % SCALE.length];
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "triangle";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(0.22, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, time + beat * 0.9);
      o.connect(g); g.connect(out);
      o.start(time); o.stop(time + beat);
    }
    if (step % 4 === 0) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(110, time);
      o.frequency.exponentialRampToValueAtTime(55, time + 0.12);
      g.gain.setValueAtTime(0.35, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
      o.connect(g); g.connect(out);
      o.start(time); o.stop(time + 0.22);
    }
    if (step % 8 === 6) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      const f = this.ctx.createBiquadFilter();
      f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(0.12, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);
      src.connect(f); f.connect(g); g.connect(out);
      src.start(time, Math.random() * 1.2, 0.1);
    }
  }

  /* ---------- effects ---------- */
  _tone(freq, dur, type = "sine", vol = 0.25, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, vol = 0.2, freq = 900, q = 0.9, delay = 0, type = "bandpass") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  play(name, intensity = 1) {
    if (!this.ctx || this.muted) return;
    const i = Math.max(0.4, Math.min(1.6, intensity));
    switch (name) {
      case "light":
        this._noiseBurst(0.09, 0.16 * i, 1400, 1.2);
        this._tone(240, 0.07, "square", 0.1 * i, -80);
        break;
      case "heavy":
        this._noiseBurst(0.18, 0.26 * i, 500, 0.7);
        this._tone(110, 0.16, "sawtooth", 0.15 * i, -50);
        break;
      case "block":
        this._noiseBurst(0.08, 0.18, 2600, 2.2);
        this._tone(740, 0.1, "square", 0.07, -120);
        break;
      case "parry":
        this._tone(880, 0.18, "triangle", 0.18, 500);
        this._tone(1320, 0.22, "sine", 0.12, 300, 0.01);
        this._noiseBurst(0.12, 0.1, 3800, 2);
        break;
      case "whoosh":
        this._noiseBurst(0.2, 0.1, 700 + 500 * Math.random(), 0.8);
        break;
      case "jump":
        this._tone(280, 0.13, "sine", 0.09, 220);
        break;
      case "land":
        this._noiseBurst(0.08, 0.12, 240, 0.8);
        break;
      case "super":
        this._tone(110, 0.9, "sawtooth", 0.14, 330);
        this._tone(220, 1.2, "triangle", 0.1, 440, 0.05);
        this._noiseBurst(0.7, 0.2, 1200, 0.6);
        this._tone(880, 0.5, "sine", 0.08, 220, 0.18);
        break;
      case "ko":
        this._tone(180, 0.9, "sawtooth", 0.22, -120);
        this._noiseBurst(0.7, 0.28, 320, 0.6);
        this._tone(70, 1.3, "sine", 0.28, -30, 0.05);
        break;
      case "bell":
        this._tone(980, 0.7, "sine", 0.14, -3);
        this._tone(1470, 0.5, "sine", 0.07, -3, 0.02);
        break;
      case "select":
        this._tone(620, 0.07, "triangle", 0.09, 120);
        break;
      case "back":
        this._tone(420, 0.09, "triangle", 0.08, -100);
        break;
      case "chair":
        this._noiseBurst(0.22, 0.3, 700, 0.5);
        this._tone(160, 0.18, "square", 0.14, -70);
        break;
      case "horn":
        this._tone(260, 0.35, "square", 0.12, -20);
        this._tone(330, 0.35, "square", 0.08, -20, 0.03);
        break;
      case "thunder":
        this._noiseBurst(0.8, 0.3, 300, 0.4);
        this._tone(90, 0.6, "sawtooth", 0.2, -50);
        break;
      case "crowd":
        this._noiseBurst(0.9, 0.14, 900, 0.4);
        break;
      case "tick":
        this._tone(1200, 0.04, "square", 0.04);
        break;
      case "win":
        [523, 659, 784, 1046].forEach((f, n) => this._tone(f, 0.32, "triangle", 0.12, 0, n * 0.11));
        break;
      default:
        break;
    }
  }
}
