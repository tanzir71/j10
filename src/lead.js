// On the leader's wing. The other plane flies a set path. Your place is beside it, drawn as an outline of your own plane.
import * as THREE from 'three';
import { DEG, clamp, isa } from './jet.js';
import { OUT } from './effects.js';
/** The flight. lead: somebody flies ahead of you. quick: Backspace starts it again. */
export const LEAD = { id: 'lead', name: "On the leader's wing", where: 'Stay beside it through the turns', kind: 'air', at: [21.02, 91.98], alt: 700, spd: 190, hdg: 335, clear: .35, cloud: .24, wind: [200, 4], wet: [180, 7], lead: 1, quick: 1 };
/** Seconds, tilt of the wings in degrees (right is plus), climb in degrees. It starts when you have held your place for a moment, and stands still while you are out of reach. */
const PATH = [[6, 0, 0], [15, 16, 0], [6, 0, 0], [17, -18, 0], [6, 0, 2], [14, 22, 2], [8, 0, -2], [16, -22, -2], [7, 0, 0]], REACH = 260, NEAR = 340, UP = new THREE.Vector3(0, 1, 0), V3 = (...a) => new THREE.Vector3(...a), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const LONG = PATH.reduce((n, p) => n + p[0], 0);
export class Lead {
  /** s: your jet as the flight begins. info: its line in planes.js. The leader flies ahead and to the right, so slot is where you see it from your place. */
  constructor(s, info, id) {
    this.info = info; this.sil = OUT[id].sil; this.V = s.V || Math.hypot(...s.v); this.hdg = Math.atan2(s.v[0], -s.v[2]); this.climb = 0; this.bank = 0; this.roll = 0; this.wind = null; this.p = V3(); this.u = V3(...s.v); this.a = V3(); this.err = V3(); this.size = 9 + s.j.b * .45;
    this.state = 'join'; this.t = 0; this.in = false; this.run = this.sum = this.most = this.out = this.wide = 0; this.meet();
  }
  axes() { const f = V3(Math.sin(this.hdg) * Math.cos(this.climb), Math.sin(this.climb), -Math.cos(this.hdg) * Math.cos(this.climb)), r = V3().crossVectors(f, UP).normalize(); return { f, r, u: V3().crossVectors(r, f) }; }
  /** From your place to the leader. */
  slot({ f, r, u }) { const [x, y, z] = this.info.slot; return V3().addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, z); }
  /** Ahead of you again: at the start, and after a few seconds were taken back. */
  meet() { const x = this.axes(); this.p.copy(this.slot(x)).addScaledVector(x.f, 230).addScaledVector(x.r, 34).addScaledVector(x.u, 20); this.err.copy(this.p).sub(this.slot(x)); this.d = this.err.length(); }
  /** Before the controls reach the jet. Within reach of the leader the power works against its speed: up closes in, down drops back, and let go you keep pace. */
  help(input, s, thumbs, dt) {
    this.near = this.d < NEAR && !s.wow && s.gear < .5; if (!this.near) return; const k = Math.sqrt(isa(Math.max(0, s.p[1])).rho / 1.225), e = this.err.dot(this.axes().f), T = input.held ? input.way : 0, slide = thumbs.on && thumbs.lever !== null; // the slider: above the power that keeps pace it closes in, below it drops back, and either end is as fast as the keys
    if (this.base === undefined) this.base = input.lever; else if (!slide) this.base += (input.lever - this.base) * Math.min(1, dt / 2); const b = clamp(this.base, .15, .75), fast = e > 90 ? 32 : 17;
    const w = slide ? (thumbs.f > b ? (fast * (thumbs.f - b)) / (1 - b) : (20 * (thumbs.f - b)) / b) : T ? T * (e * T > 90 ? 32 : 17) : clamp(e * .16, -7, 7); this.push = w; input.keep = Math.max(s.floor, (this.V + w) * k); input.air = 0;
  }
  /** Close in the stick moves the jet far less, so that a tap is a few metres and not a leap. c: the controls on their way to the jet. */
  calm(c) { if (!this.near) return; const W = ease(NEAR, 130, this.d); c.pitch *= 1 - .87 * W; c.roll *= 1 - .62 * W; }
  /** After the jet has moved. Answers 'go' when the turns begin and 'end' after the last one. */
  step(dt, s, thumbs) {
    const w = V3(...s.c.wind); if (!this.wind) this.wind = w; else this.wind.lerp(w, Math.min(1, dt / 3)); const reach = this.d < REACH; let say = null, to = [0, 0, 0];
    if (this.state === 'join') { if (this.run > 3) { this.state = 'path'; say = 'go'; } } else if (reach) { this.t += dt; let t = this.t, i = 0; while (i < PATH.length && t > PATH[i][0]) t -= PATH[i++][0]; if (i === PATH.length) return 'end'; to = PATH[i]; this.wide += Math.min(60, this.d) * dt; }
    // it rolls and pulls like a calm pilot. The turn is as tight as the same tilt gives you
    this.roll += (clamp((to[1] * DEG - this.bank) * 1.3, -11 * DEG, 11 * DEG) - this.roll) * Math.min(1, dt * 3); this.bank += this.roll * dt; this.climb += clamp(to[2] * DEG - this.climb, -1.1 * DEG * dt, 1.1 * DEG * dt);
    const k = Math.sqrt(isa(Math.max(0, s.p[1])).rho / 1.225), n = 1 + (s.nimble - 1) * clamp((this.V * k - .9 * s.floor) / (.35 * s.floor), 0, 1); this.hdg += (n * 9.81 * Math.tan(this.bank) / this.V) * dt; const x = this.axes(), u = x.f.clone().multiplyScalar(this.V).add(this.wind); if (dt > 0) this.a.lerp(u.clone().sub(this.u).multiplyScalar(1 / dt / n), Math.min(1, dt * 5)); this.u.copy(u);
    this.p.addScaledVector(V3(u.x - s.v[0], u.y - s.v[1], u.z - s.v[2]), dt); this.err.copy(this.p).sub(this.slot(x)); this.d = this.err.length();
    // close to your place the game helps a little: it takes out drift sideways and up or down, so that you only have to copy the wings
    if (this.near) { const flat = (v) => v.addScaledVector(x.f, -v.dot(x.f)), W = ease(NEAR, 110, this.d), go = clamp((this.V + this.push - s.V) * .9, -9, 7) * W * dt; s.v = [s.v[0] + x.f.x * go, s.v[1] + x.f.y * go, s.v[2] + x.f.z * go]; }
    if (this.near) { const flat = (v) => v.addScaledVector(x.f, -v.dot(x.f)), W = ease(270, 80, this.d), c = thumbs ? 1.4 : 1, q = flat(V3(u.x - s.v[0], u.y - s.v[1], u.z - s.v[2])).multiplyScalar(c).addScaledVector(flat(this.err.clone()).clampLength(0, 25), thumbs ? .38 : .22).clampLength(0, thumbs ? 9 : 6.5).multiplyScalar(W); s.v = [s.v[0] + q.x * dt, s.v[1] + q.y * dt, s.v[2] + q.z * dt]; if (s.hold !== null && W > .2) s.hold = this.climb + clamp(this.err.dot(x.u), -10, 10) * .12 / this.V; }
    // counted while you are in the outline. A slip of half a second does not break a run
    this.in = this.d < this.size * (thumbs ? 1.2 : 1) * (this.in ? 1.15 : 1); this.out = this.in ? 0 : this.out + dt; if (this.in) { this.run += dt; if (this.state === 'path') this.sum += dt; this.most = Math.max(this.most, this.run); } else if (this.out > .5) this.run = 0;
    this.shut = -V3(u.x - s.v[0], u.y - s.v[1], u.z - s.v[2]).dot(this.err) / Math.max(this.d, 1); this.ahead = this.err.dot(x.f); return say;
  }
  /** One short line under your plane. */
  get words() { return this.in ? (this.state === 'join' ? 'In place' : `In place, ${Math.floor(this.sum)} s`) : this.ahead < -this.size ? 'Too far ahead, drop back' : this.d > REACH ? 'Catch up' : this.shut > 20 && this.d / this.shut < 3 ? 'Too fast, let go' : ''; }
  /** The outline, metres from your plane: x east, y up, z south. */
  outline(a) { const { f, r, u } = this.axes(), U = u.clone().multiplyScalar(Math.cos(this.bank)).addScaledVector(r, Math.sin(this.bank)), R = V3().crossVectors(f, U), N = f.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a)), at = ([x, z]) => this.err.clone().addScaledVector(R, x).addScaledVector(N, -z); return [...this.sil.map(at), ...this.sil.slice().reverse().map(([x, z]) => at([-x, z]))]; }
  get score() { return { sum: Math.round(this.sum), of: LONG, most: Math.round(this.most), wide: this.wide / Math.max(this.t, 1) }; }
}
