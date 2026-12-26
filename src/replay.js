// The last 30 seconds again, seen from beside the jet, from a tower and from the ground. The flight is kept as a ring of small notes, 30 a second.
import { DEG, G, axisQ, clamp } from './jet.js';
import { RUNWAYS, bearing, distance, offset } from './places.js';
const RATE = 30, KEEP = 30 * RATE, NUM = ['core', 'ab', 'gear', 'flap', 'air', 'n', 'a', 'M', 'V', 'ias', 'qb', 'ground', 'phi', 'gam', 'hdg', 'fuel'], VEC = ['v', 'acc'], STICK = ['pitch', 'roll', 'yaw', 'brake'];
const mix = (a, b, f) => a + (b - a) * f, turn = (a, b, f) => a + (((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) * f - Math.PI * f;
export class Replay {
  constructor() { this.b = []; this.t = 0; this.due = 0; }
  clear() { this.b = []; this.due = 0; }
  note(dt, s, at) {
    this.t += dt; if (this.t < this.due) return; this.due = this.t + 1 / RATE; const o = { t: this.t, at: [...at], h: s.p[1], q: [...s.q], wow: s.wow, wind: [...s.c.wind] }; for (const k of NUM) o[k] = s[k]; for (const k of VEC) o[k] = [...(s[k] ?? [0, 0, 0])]; for (const k of STICK) o[k] = s.c[k]; this.b.push(o); if (this.b.length > KEEP) this.b.shift();
  }
  /** Forget everything after note k: the flight goes on from there. */
  cut(k) { this.b.length = k + 1; this.t = this.b[k].t; this.due = this.t + 1 / RATE; }
  get length() { const b = this.b; return b.length > 1 ? b[b.length - 1].t - b[0].t : 0; }
  /** Write the moment x seconds from the start of the film into jet g. Returns where it was. */
  read(x, g) {
    const b = this.b, T = b[0].t + clamp(x, 0, this.length); let lo = 0, hi = b.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m].t <= T) lo = m; else hi = m; } const A = b[lo], B = b[hi], f = clamp((T - A.t) / Math.max(1e-6, B.t - A.t), 0, 1);
    for (const k of NUM) g[k] = k === 'hdg' || k === 'phi' ? turn(A[k], B[k], f) : mix(A[k], B[k], f); for (const k of VEC) g[k] = A[k].map((v, i) => mix(v, B[k][i], f)); for (const k of STICK) g.c[k] = mix(A[k], B[k], f); g.c.wind = A.wind; g.wow = A.wow; g.p = [0, mix(A.h, B.h, f), 0];
    const sg = A.q[0] * B.q[0] + A.q[1] * B.q[1] + A.q[2] * B.q[2] + A.q[3] * B.q[3] < 0 ? -1 : 1, q = A.q.map((v, i) => mix(v, sg * B.q[i], f)), l = Math.hypot(...q); g.q = q.map((v) => v / l); return [mix(A.at[0], B.at[0], f), mix(A.at[1], B.at[1], f)];
  }
  /** Where a camera stands for the moment x: {at, h}, and which stand it is, so the picture can cut when it moves on. Real towers are used when one is near. */
  stand(kind, x, ground) {
    const b = this.b, i = clamp(Math.round((x / Math.max(this.length, .1)) * (b.length - 1)), 0, b.length - 1), here = b[i], tower = kind === 'tower' && RUNWAYS.map((r) => [r, distance(r.le, here.at)]).filter(([, d]) => d < 5200).sort((p, q) => p[1] - q[1])[0]?.[0];
    if (tower) { const r = tower, f = r.field, h = bearing(r.le, r.he); return { key: r.id, at: offset(offset(r.le, h, f.tower), h + 90, f.side * (f.apron[2] + f.apron[3] + 12)), h: r.elev + (f.apron[1] - f.apron[0] > 445 ? 33 : 21) }; }
    // along the way instead: each stand covers about nine seconds and sits a little past the middle of its piece
    const span = kind === 'tower' ? 10 : 7.5, k = Math.floor(x / span), m = b[clamp(Math.round(((k + .55) * span) / Math.max(this.length, .1) * (b.length - 1)), 0, b.length - 1)], trk = Math.atan2(m.v[0], -m.v[2]) / DEG, sd = k & 1 ? -1 : 1, low = kind === 'ground';
    const at = offset(m.at, trk + 90 * sd, low ? clamp(26 + (m.h - m.ground) * .35, 30, 170) : 95 + Math.min(120, m.V * .3)), g = Math.max(0, ground(at) ?? m.ground), h = low ? Math.max(g + 1.8, m.h - 260) : clamp(m.h - 12, g + 24, Math.max(g + 24, g + 90)); return { key: kind + k, at, h: low ? h : Math.max(h, m.h - 200) };
  }
}
