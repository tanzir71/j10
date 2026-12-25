// Sound made from noise and a few oscillators: air rushing past, engine roar and whine, buffet, tyres. No sound files yet.
import { clamp, buffet } from './jet.js';
export class Sound {
  constructor() { this.vol = .7; }
  start() {
    if (this.a) return this.a.resume(); const a = (this.a = new AudioContext()), n = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = .97 * b + .03 * w; d[i] = w * .5 + b * 3; }
    this.out = a.createGain(); this.out.gain.value = 0; const lim = a.createDynamicsCompressor(); this.out.connect(lim).connect(a.destination);
    const noise = (type, f, q = .7) => { const s = a.createBufferSource(); s.buffer = n; s.loop = true; const k = a.createBiquadFilter(); k.type = type; k.frequency.value = f; k.Q.value = q; const g = a.createGain(); g.gain.value = 0; s.connect(k).connect(g).connect(this.out); s.start(0, Math.random() * 3); return { k, g }; };
    const tone = (f, t) => { const o = a.createOscillator(); o.type = t; o.frequency.value = f; const g = a.createGain(); g.gain.value = 0; o.connect(g).connect(this.out); o.start(); return { o, g }; };
    this.wind = noise('lowpass', 2500); this.roar = noise('lowpass', 300); this.rumble = noise('lowpass', 60, 2); this.wetS = noise('highpass', 3800); this.tyre = noise('lowpass', 160); this.whine = tone(900, 'sine'); this.whine2 = tone(1350, 'triangle'); this.beep = tone(1000, 'sine');
  }
  update(s, on, wet = 0) {
    if (!this.a) return; const t = this.a.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .06), b = buffet(s), q = Math.min(2.2, (s.ias / 150) ** 1.5) * (s.M > .94 && s.M < 1 ? 1.6 : s.M > 1.3 ? .55 : 1) * (1 + .8 * clamp((s.a * 57.3 - 12) / 12, 0, 1));
    set(this.out.gain, on ? this.vol : 0); set(this.wind.g.gain, .045 * q); set(this.wind.k.frequency, Math.min(9000, 700 + 14 * s.ias)); set(this.roar.g.gain, (.10 + .30 * s.core + .55 * s.ab) * 1.6); set(this.roar.k.frequency, 520 + 380 * s.core + 200 * s.ab); set(this.rumble.g.gain, 1.6 * b); set(this.wetS.g.gain, .10 * wet); set(this.tyre.g.gain, s.wow ? clamp(s.V / 70, 0, 1) * .7 : 0);
    set(this.whine.o.frequency, 620 + 1500 * s.core); set(this.whine.g.gain, .006 + .008 * s.core); set(this.whine2.o.frequency, 930 + 2230 * s.core); set(this.whine2.g.gain, .003 + .004 * s.core); set(this.beep.o.frequency, 1100); set(this.beep.g.gain, on && s.a > s.j.aLim - .035 && Math.floor(t * 6) % 2 ? .05 : 0);
  }
  thump(v = .6) { if (!this.a) return; const o = this.a.createOscillator(), g = this.a.createGain(), t = this.a.currentTime; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(34, t + .18); g.gain.setValueAtTime(v * this.vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .32); o.connect(g).connect(this.a.destination); o.start(t); o.stop(t + .35); }
}
