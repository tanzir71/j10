// Everything you hear. The engine is three real recordings, idle, full dry power and burner, mixed by engine speed (tools/sounds.py makes the loops).
// Rain and the wheels going up are recordings too. Air, shake, tyres and flap motors are made from noise. One wind: the air layers read the same speed as the jet, gusts included.
import { clamp, buffet } from './jet.js';
const C = 340, NEAR = 18.5, EDGE = .15, LONG = { idle: 12, dry: 12, burner: 12, rain: 10, gear: 0 };       // the loops run on a little at both ends, see tools/sounds.py
// The J-10C has one big engine, the Yak-130 two small ones. The propeller planes: the same recordings, quiet and quick, are the turbines, and the blades are tones made here. prop: how often a blade passes, each second
const VOICE = { j10c: { rate: .94, gain: 1, twin: 0, fan: 1700 }, yak130: { rate: 1.2, gain: .62, twin: .8, fan: 2300 }, c130j: { rate: 1.32, gain: .30, twin: .8, fan: 2050, prop: 102, deep: 1 }, l410: { rate: 1.55, gain: .22, twin: .8, fan: 2600, prop: 160, deep: .62 } };
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, fade = (x) => Math.sin(clamp(x, 0, 1) * Math.PI / 2);
export class Sound {
  constructor() { this.vol = .7; this.was = null; this.path = []; this.loop = {}; this.set_ = new Map(); }
  /** Called by the first click on Fly, because browsers keep sound off until then. The recordings follow a moment later; until they are in, noise stands in for the engine. */
  start(ctx) {
    if (this.a) { this.a.resume(); return this.ready; } const a = (this.a = ctx ?? new AudioContext()), len = a.sampleRate * 4, white = a.createBuffer(1, len, a.sampleRate), beat = a.createBuffer(1, len, a.sampleRate);
    { const w = white.getChannelData(0), f = beat.getChannelData(0); let b = 0, m = 0, n = 0; for (let i = 0; i < len; i++) { const r = Math.random() * 2 - 1; b = .97 * b + .03 * r; w[i] = r * .5 + b * 3; m += (Math.random() * 2 - 1 - m) * .0016; n += (m - n) * .0016; f[i] = w[i] * clamp(.25 + Math.abs(n) * 90, 0, 1.6); } }      // beat: the same noise coming in blows, ten or so a second
    this.out = a.createGain(); this.out.gain.value = 0; const lim = a.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; const soft = a.createWaveShaper(); soft.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * 2.4) * .92); const down = a.createGain(); down.gain.value = .30; this.out.connect(lim).connect(down).connect(soft).connect(a.destination);      // the last step rounds off peaks instead of cutting them
    const filter = (type, f, q = .7) => { const k = a.createBiquadFilter(); k.type = type; k.frequency.value = f; k.Q.value = q; return k; }, gain = (to, v = 0) => { const g = a.createGain(); g.gain.value = v; g.connect(to); return g; };
    const noise = (type, f, q, b = white) => { const s = a.createBufferSource(); s.buffer = b; s.loop = true; const k = filter(type, f, q), g = gain(this.out); s.connect(k).connect(g); s.start(0, Math.random() * 3); return { s, k, g }; }, tone = (type, f, to) => { const o = a.createOscillator(); o.type = type; o.frequency.value = f; const g = gain(to); o.connect(g); o.start(); return { o, g }; };
    // the engine goes through one set of filters: weight from behind, hiss and whine from ahead, and the far air that eats the top
    this.eng = gain(this.out); this.far = filter('lowpass', 16000, .4); this.low = filter('lowshelf', 170); this.top = filter('highshelf', 2600); this.low.connect(this.top).connect(this.far).connect(this.eng);
    this.rush = noise('lowpass', 900); this.hiss = noise('bandpass', 4200, .5); this.shake = noise('lowpass', 75, 1.4, beat); this.rattle = noise('bandpass', 260, 1.2, beat); this.tyre = noise('lowpass', 170, .8, beat); this.hum = noise('bandpass', 850, .8); this.breeze = noise('lowpass', 420, .5, beat); this.brush = noise('bandpass', 520, .45, beat);
    { const k = filter('lowpass', 420, .5), g = gain(this.low), s = a.createBufferSource(); s.buffer = white; s.loop = true; s.connect(k).connect(g); s.start(); this.spare = g; }
    this.fan = [tone('sine', 1800, this.top), tone('triangle', 2700, this.top)]; { const k = filter('bandpass', 700, 1.5); k.connect(this.out); this.motor = tone('sawtooth', 205, k); } this.beep = tone('sine', 1100, this.out);
    { // the propellers: two banks a little apart, so they beat against each other as real ones do, and the air each blade throws back
      const k = filter('lowpass', 900, .5), all = gain(this.eng); k.connect(all); const wave = a.createPeriodicWave(new Float32Array(9), Float32Array.from([0, 1, .62, .46, .30, .22, .14, .10, .07])); this.blade = [1, 1.0085, .9945].map((r) => { const t = tone('sine', 100, k); t.o.setPeriodicWave(wave); t.r = r; return t; }); this.chop = noise('bandpass', 260, .7, beat); this.wash = { k, g: all }; } this.filter = filter; this.gain = gain; this.white = white;
    if (!ctx) document.addEventListener('visibilitychange', () => (document.hidden ? a.suspend() : a.resume()));
    return (this.ready = Promise.all(Object.keys(LONG).map(async (n) => {
      try { const b = await a.decodeAudioData(await (await fetch(`${import.meta.env.BASE_URL}sounds/${n}.mp3`)).arrayBuffer()); if (n === 'gear') { this.gearB = b; return; }
        this.loop[n] = [0, 1].slice(0, n === 'idle' || n === 'dry' ? 2 : 1).map((i) => { const s = a.createBufferSource(), g = gain(n === 'rain' ? this.out : this.low); s.buffer = b; s.loop = true; s.loopStart = EDGE; s.loopEnd = EDGE + LONG[n]; s.connect(g); s.start(0, EDGE + (.37 * i + Math.random() * .3) * LONG[n]); return { s, g }; });
      } catch { /* no recording, then the noise stays */ }
    })));
  }
  set(p, v, t = .06) { const w = this.set_.get(p); if (w !== undefined && Math.abs(w - v) <= Math.abs(w) * .004) return; this.set_.set(p, v); p.setTargetAtTime(v, this.a.currentTime, t); }
  /** ear: where you listen from. d metres from the jet, tail 1 behind the nozzle to -1 ahead of the nose, still when the camera stands on the ground, wet 0 to 1, wind m/s. */
  update(s, on, ear) {
    if (!this.a) return; const set = this.set.bind(this), t = this.a.currentTime; if (!on) { set(this.out.gain, 0); this.was = null; this.path.length = 0; return; }
    const h = this.hear(s, ear, t), { still, wet, wind } = ear, V = VOICE[s.j.id], L = this.loop, near = still ? Math.min(1.5, 2 * (NEAR / Math.max(h.d, 8)) ** .42) : Math.min(1.5, (NEAR / Math.max(h.d, 8)) ** .55), b = buffet(s), fast = (s.ias / 170) ** 2, sonic = ease(.985, 1.06, h.M);
    set(this.out.gain, this.vol * 1.5);
    // past the speed of sound the engine cannot reach what is ahead of it, and little of it reaches you
    const dir = .42 + .58 * ease(-.7, .95, h.tail), cut = still ? 1 - sonic * (1 - ease(-.2, .5, h.tail)) : 1 - .72 * sonic, dead = s.fuel <= 0 ? .12 : 1, rate = V.rate * h.pitch, x = h.core; set(this.eng.gain, V.gain * near * dir * cut * dead * 1.15);
    set(this.low.gain, -7 + 13 * ease(-.4, 1, h.tail)); set(this.top.gain, 5 - 13 * ease(-.8, .9, h.tail)); set(this.far.frequency, clamp((still ? 15000 / (1 + h.d / 260) : 15000) * (still ? 1 : 1 - .93 * sonic), 260, 16000));
    const mix = { idle: [fade(1 - x / .55) * .62, .92 + .42 * x], dry: [fade((x - .04) / .6) * (.42 + .58 * x) * (1 - .25 * h.ab), .78 + .26 * x], burner: [fade(h.ab) * 1.35, .95 + .06 * h.ab] };
    for (const n in mix) L[n]?.forEach((l, i) => { set(l.g.gain, mix[n][0] * (i ? V.twin : 1)); set(l.s.playbackRate, mix[n][1] * rate * (i ? 1.013 : 1), h.jump ? .001 : .06); }); set(this.spare.gain, L.dry ? 0 : .16 + .3 * x + .5 * h.ab);
    const fan = (.010 + .012 * x) * ease(.75, -.8, h.tail) + .0025; this.fan.forEach((f, i) => { set(f.o.frequency, V.fan * (.42 + .58 * x) * (i ? 1.51 : 1) * h.pitch); set(f.g.gain, fan * (i ? .5 : 1)); });
    { const p = V.prop ?? 0, turn = s.fuel <= 0 ? .3 : s.wow ? .7 + .3 * Math.min(1, x * 2) : 1, loud = p ? (.30 + .70 * x) * V.deep : 0; this.blade.forEach((b, i) => { set(b.o.frequency, Math.max(20, p * turn * b.r * h.pitch), .12); set(b.g.gain, i ? .20 : .30); }); set(this.wash.g.gain, loud * .95 / Math.max(.2, V.gain)); set(this.wash.k.frequency, 420 + 900 * x + 500 * ease(.6, -.6, h.tail)); set(this.chop.g.gain, loud * .28 * near); }
    // air over the skin: loudness goes with the square of the speed
    const air = still ? 0 : Math.min(2.6, fast) * (s.M > .94 && s.M < 1 ? 1.4 : 1 - .5 * ease(1, 1.08, s.M)) * (1 + .9 * clamp((s.a * 57.3 - 11) / 12, 0, 1) + .5 * s.air + .35 * s.gear + .2 * s.flap);
    const gust = still ? 0 : clamp((s.ax ?? 0) / 15, -1, 1); set(this.rush.g.gain, .11 * air + .10 * Math.abs(gust) * Math.min(1.4, fast + .3)); set(this.rush.k.frequency, Math.min(5200, 380 + 9 * s.ias)); set(this.hiss.g.gain, .05 * Math.max(0, air - .25)); set(this.breeze.g.gain, .035 * Math.min(2, (wind / 7) ** 2) * (still ? 1 : 1 - ease(20, 60, s.V)));
    // rock or treetops close by throw the noise back at you
    { const c = still ? 0 : ear.close ?? 0; set(this.brush.g.gain, .85 * c * c * Math.min(1.3, .35 + fast), .12); set(this.brush.k.frequency, 380 + 620 * c, .12); }
    set(this.shake.g.gain, still ? 0 : 1.7 * b); set(this.shake.s.playbackRate, .8 + .5 * b); set(this.rattle.g.gain, still ? 0 : .5 * b * b);
    const roll = s.wow && !still ? clamp(s.V / 70, 0, 1.1) : 0; set(this.tyre.g.gain, 1.0 * roll); set(this.tyre.s.playbackRate, .5 + 1.1 * roll); set(this.hum.g.gain, .055 * roll * roll);
    L.rain?.forEach((l) => { set(l.g.gain, wet * (still ? .4 : .26 + .5 * clamp(s.V / 190, 0, 1))); set(l.s.playbackRate, still ? 1 : 1 + .28 * clamp(s.V / 220, 0, 1)); });
    set(this.beep.g.gain, !still && s.a > s.j.aLim - .035 && Math.floor(t * 6) % 2 ? .05 : 0, .01);
    // things that happen once
    const w = this.was; if (w && !still) { const sat = (g) => g === 0 || g === 1; if (sat(w.gear) && !sat(s.gear)) this.once(this.gearB, .55); if (!sat(w.gear) && sat(s.gear)) this.thump(.45); if (s.wow && !w.wow) this.touch(Math.max(.5, -w.up)); if (w.ab < .12 && s.ab >= .12) this.thump(.8, 62, 24, .5); if (w.air < .15 && s.air >= .15 && !s.wow) this.thump(.4, 74, 34, .28); if (w.M < 1 && s.M >= 1) this.thump(.5, 48, 22, .6); set(this.motor.g.gain, Math.abs(s.flap - w.flap) > 1e-5 ? .05 : 0, .05); } else set(this.motor.g.gain, 0);
    if (h.jump && h.M > 1) { this.thump(Math.min(1.1, 2.6 * near), 58, 20, .55); this.thump(Math.min(1.1, 2.4 * near), 52, 18, .7, .11); } this.was = { gear: s.gear, air: s.air, ab: s.ab, M: s.M, flap: s.flap, wow: s.wow, up: s.v?.[1] ?? 0 };
  }
  /** What reaches your ears now. Beside the jet that is what it does now. From the ground it is what it did when the sound left it, so a far jet is heard late, high as it comes and low as it goes, and a supersonic one not at all until it has passed. */
  hear(s, ear, t) {
    const now = { t, d: ear.d, tail: ear.tail, core: s.core, ab: s.ab, M: s.M }; if (!ear.still) { this.path.length = 0; return { ...now, pitch: 1, jump: false }; }
    const p = this.path, last = p[p.length - 1]; if (last && (Math.abs(last.d - now.d) > 900 || last.key !== ear.key)) p.length = 0; now.key = ear.key; p.push(now); while (p.length > 1800) p.shift();
    let i = p.length - 1; while (i > 0 && p[i].t + p[i].d / C > t) i--; const h = p[i], got = h.t + h.d / C <= t, dt = t - (this.tHeard ?? t), de = h.t - (this.tSent ?? h.t); this.tHeard = t; this.tSent = h.t; const jump = got && p.length > 8 && de > .35;
    this.pitch = got && !jump && dt > 0 && de >= 0 ? (this.pitch ?? 1) + (clamp(de / dt, .5, 1.9) - (this.pitch ?? 1)) * Math.min(1, dt * 8) : jump ? .75 : 1; return { ...h, pitch: this.pitch, jump };
  }
  once(b, v) { if (!b) return this.thump(.35); const s = this.a.createBufferSource(), g = this.gain(this.out, v); s.buffer = b; s.connect(g); s.start(); }
  thump(v = .6, f = 90, to = 34, long = .32, wait = 0) { if (!this.a) return; const o = this.a.createOscillator(), g = this.gain(this.out, 0), t = this.a.currentTime + wait; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + long * .6); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + long); o.connect(g); o.start(t); o.stop(t + long + .03); }
  /** Wheels meet the runway: a thump by how hard, and the tyres spinning up. */
  touch(sink) { if (!this.a) return; this.thump(clamp(sink / 2.6, .3, 1.1)); const s = this.a.createBufferSource(), k = this.filter('bandpass', 1500, 2.2), g = this.gain(this.out, 0), t = this.a.currentTime; s.buffer = this.white; k.frequency.setValueAtTime(1900, t); k.frequency.exponentialRampToValueAtTime(700, t + .28); g.gain.setValueAtTime(.35 * clamp(sink / 2, .5, 1.2), t); g.gain.exponentialRampToValueAtTime(.001, t + .3); s.connect(k).connect(g); s.start(t, 1); s.stop(t + .35); }
}
