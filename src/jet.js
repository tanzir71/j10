// Fly-by-wire jet: real forces, commanded rotation. No Three.js in here. SI units.
// World frame at the jet: x east, y up, z south. Body: x right, y up, -z forward. p[1] is height above sea level.
// The numbers in JETS are FITTED to published performance. They are not the makers' data. `npm run check` prints the fit.
export const G = 9.80665, DEG = Math.PI / 180, KT = 0.514444;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const interp = (t, x) => {                       // t: [[x, y], ...], held flat beyond the ends
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, b] = t[i - 1], [c, d] = t[i]; return b + ((d - b) * (x - a)) / (c - a); }
  return t[t.length - 1][1];
};

export const JETS = {
  j10c: { // canard delta, one afterburning engine
    name: 'J-10C', m0: 8940, fuel: 3600, S: 37, b: 9.8,
    CLmax: 1.70, aCLmax: 32 * DEG,                      // sine lift curve
    liftM: [[0, 1], [0.8, 1.12], [0.95, 1.18], [1.1, 1.1], [1.4, 0.85], [2, 0.6]],
    CD0: [[0.8, 0.0210], [0.95, 0.029], [1.05, 0.0400], [1.2, 0.0395], [1.8, 0.0365], [2.0, 0.036]],
    K: [[0.9, 0.153], [2, 0.40]], CDgear: 0.020, CDbrake: 0.055, CYb: -0.9,
    dry: 89170, wet: 144000, TR: 1.04, thin: 0.12, spool: 0.9, abTime: 0.35, burnDry: 2.2e-5, burnWet: 5.4e-5,       // burn: kg per second per newton
    nMax: 9, nMin: -3, aLim: 26 * DEG, aSoft: 18 * DEG, aMin: -8 * DEG, pMax: 270 * DEG, qRoll: 12000, wsp: 4.0, zeta: 0.75, tRoll: 0.12,
    rotKt: 130, gearH: 2.17, muB: 0.45, aApp: 13 * DEG, gearKt: 300, mTest: 12400,
  },
  yak130: { // moderately swept wing trainer, two dry engines
    name: 'Yak-130', m0: 4800, fuel: 1700, S: 23.52, b: 9.84,
    CLmax: 1.75, aCLmax: 28 * DEG,
    liftM: [[0, 1], [0.7, 1.08], [0.85, 1.10], [0.95, 1.0], [1.1, 0.85]],
    CD0: [[0.70, 0.0190], [0.80, 0.0215], [0.86, 0.0300], [0.93, 0.0520], [1.0, 0.075]],
    K: [[0.7, 0.092], [0.95, 0.13]], CDgear: 0.022, CDbrake: 0.060, CYb: -0.9,
    dry: 2 * 24520, wet: 0, TR: 1.0, thin: 0.26, spool: 1.0, abTime: 1, burnDry: 1.8e-5, burnWet: 0,
    nMax: 8, nMin: -3, aLim: 25 * DEG, aSoft: 17 * DEG, aMin: -8 * DEG, pMax: 160 * DEG, qRoll: 9000, wsp: 3.2, zeta: 0.75, tRoll: 0.18,
    rotKt: 105, gearH: 1.57, muB: 0.20, aApp: 10 * DEG, gearKt: 230, mTest: 7250, flapCL: 0.35, flapCD: 0.03,
  },
  // Propeller planes. power: watts at all propellers together. push: newtons standing still. eta: how much of the power pulls. flat: above 1 the engine holds full power for a while as the air thins. dry only sets what idling burns
  c130j: { // high straight wing, four 3,458 kW turboprops, the short fuselage. Weight with crew and a light load
    name: 'C-130J', m0: 38000, fuel: 20800, S: 162.1, b: 40.41,
    CLmax: 1.60, aCLmax: 20 * DEG, liftM: [[0, 1], [0.6, 1.02], [0.75, 0.9]],
    CD0: [[0.45, 0.0280], [0.58, 0.0295], [0.66, 0.0360], [0.75, 0.065]],
    K: [[0.6, 0.0395], [0.75, 0.06]], CDgear: 0.018, CDbrake: 0.050, CYb: -0.8,
    power: 4 * 3458e3, push: 190e3, eta: 0.86, flat: 1.55, dry: 170000, wet: 0, spool: 1.0, abTime: 1, burnDry: 1.0e-5, burnWet: 0,
    nMax: 3, nMin: -1, aLim: 17 * DEG, aSoft: 12 * DEG, aMin: -6 * DEG, pMax: 44 * DEG, qRoll: 5000, wsp: 1.9, zeta: 0.8, tRoll: 0.40,
    rotKt: 105, gearH: 2.72, base: 9.8, muB: 0.35, aApp: 3 * DEG, gearKt: 168, mTest: 58000, flapCL: 1.0, flapCD: 0.055,
  },
  l410: { // L-410 UVP-E20: high wing, tip tanks, two 560 kW turboprops
    name: 'L-410', m0: 4900, fuel: 1290, S: 35.18, b: 19.98,
    CLmax: 1.55, aCLmax: 20 * DEG, liftM: [[0, 1], [0.6, 1]],
    CD0: [[0.40, 0.0330], [0.50, 0.040], [0.60, 0.065]],
    K: [[0.5, 0.0350], [0.7, 0.05]], CDgear: 0.020, CDbrake: 0.060, CYb: -0.8,
    power: 2 * 560e3, push: 21500, eta: 0.80, flat: 1.28, dry: 20000, wet: 0, spool: 1.0, abTime: 1, burnDry: 0.95e-5, burnWet: 0,
    nMax: 3.1, nMin: -1.24, aLim: 17 * DEG, aSoft: 12 * DEG, aMin: -6 * DEG, pMax: 62 * DEG, qRoll: 3000, wsp: 2.4, zeta: 0.8, tRoll: 0.28,
    rotKt: 78, gearH: 1.87, base: 3.9, muB: 0.35, aApp: 4 * DEG, gearKt: 135, mTest: 6400, flapCL: 0.75, flapCD: 0.05,
  },
};
for (const id in JETS) JETS[id].id = id;

export function isa(h, dT = 0) {
  const T = h < 11000 ? 288.15 - 0.0065 * h : 216.65;
  const p = h < 11000 ? 101325 * (T / 288.15) ** 5.25588 : 22632 * Math.exp((-G * (h - 11000)) / (287.053 * 216.65));
  const Tt = T + dT; return { T: Tt, p, rho: p / (287.053 * Tt), a: Math.sqrt(1.4 * 287.053 * Tt) };
}
export const CL = (j, a, M, flap = 0) => {
  const x = Math.abs(a), s = x <= j.aCLmax ? Math.sin((Math.PI / 2) * (x / j.aCLmax)) : Math.cos(Math.min(Math.PI / 2, 1.4 * (x - j.aCLmax)));
  return Math.sign(a) * j.CLmax * s * interp(j.liftM, M) + flap * (j.flapCL ?? 0) * (x < j.aCLmax ? 1 : 0.5);
};
export const alphaFor = (j, cl, M, flap = 0) => ((2 * j.aCLmax) / Math.PI) * Math.asin(clamp((cl - flap * (j.flapCL ?? 0)) / (j.CLmax * interp(j.liftM, M)), -1, 1));
export const CD = (j, a, cl, M, gear = 0, brk = 0, flap = 0) => interp(j.CD0, M) + interp(j.K, M) * cl * cl + gear * j.CDgear + brk * j.CDbrake
  + flap * (j.flapCD ?? 0) + 1.2 * Math.sin(Math.max(0, Math.abs(a) - j.aCLmax)) ** 2;
export function thrust(j, core, ab, air, M) {            // low-bypass lapse with throttle ratio TR
  if (j.power) {                                         // propellers: at low speed the disc limits the pull, at high speed the power does, and it falls as one over the speed
    const thin = air.rho / 1.225, still = j.push * thin ** 0.6, able = (j.power * j.eta * Math.min(1, j.flat * thin ** 0.8)) / Math.max(M * air.a, 1);
    return (0.04 + 0.96 * core) * (still ** -3 + able ** -3) ** (-1 / 3);
  }
  const ram = 1 + 0.2 * M * M, th0 = (air.T / 288.15) * ram, d0 = (air.p / 101325) * ram ** 3.5;
  const over = Math.max(0, th0 - j.TR) / th0, thin = Math.min(1, air.p / 101325 / j.thin);
  const dry = j.dry * Math.max(0, d0 * (1 - 3.8 * over)), wet = j.wet * Math.max(0, d0 * (1 - 3.5 * over));
  return thin * (dry * (0.05 + 0.95 * core) + ab * Math.max(0, wet - dry));
}

const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.sqrt(dot(a, a));
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const rot = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, t, q[3]), cross(u, t)); };
export const inv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const axisQ = (ax, ang) => { const s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; };

export class Jet {
  constructor(spec) {
    this.j = spec; this.p = [0, 1000, 0]; this.v = [0, 0, -150]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0];
    this.fuel = spec.fuel; this.core = 0.7; this.ab = 0; this.aRef = 0; this.aRate = 0; this.roll = 0; this.hold = null; this.gear = 0; this.flap = 0; this.air = 0; this.sink = 0;
    this.eager = 1; this.ax = 0; this.drag = 0;            // eager: how many times harder than real it gains and loses speed. 1 is the real plane, the game uses the number in planes.js
    this.spry = 1;                                         // spry: how many times quicker than real it rolls, for the big slow planes
    this.nimble = 1;                                       // nimble: how many times harder than real the path bends in a gentle turn. 1 is the real plane, the game uses the number in planes.js
    this.c = { pitch: 0, roll: 0, yaw: 0, core: 0.7, ab: 0, brake: 0, air: 0, wind: [0, 0, 0], speed: null }; this.ground = -1e9; this.n = 1; this.ias = 0; this.a = 0; this.M = 0; this.V = 0; this.wow = false; this.qb = this.T = this.phi = this.gam = this.pit = this.hdg = this.be = 0;
  }
  get mass() { return this.j.m0 + this.fuel; }
  /** The slowest speed the game holds for you, m/s indicated. */
  get floor() { return this.j.rotKt * KT * (1.25 - 0.25 * this.gear); }
  /** In the air: steady flight at height h (m), true speed V (m/s), heading, climb angle and bank in radians. */
  trim(h, V, heading = 0, gamma = 0, bank = 0) {
    const j = this.j, air = isa(h), M = V / air.a, qS = 0.5 * air.rho * V * V * j.S;
    const a = clamp(alphaFor(j, (this.mass * G * Math.cos(gamma)) / qS / Math.cos(bank), M, this.flap), j.aMin, j.aLim);
    const path = qmul(axisQ([0, 1, 0], -heading), qmul(axisQ([1, 0, 0], gamma), axisQ([0, 0, 1], -bank)));
    this.p = [0, h, 0]; this.v = rot(path, [0, 0, -V]); this.q = qmul(path, axisQ([1, 0, 0], a)); this.w = [0, 0, 0];
    this.aRef = a; this.aRate = 0; this.roll = 0; this.hold = null; return this;
  }
  /** On the runway, engines idling. */
  park(ground, heading) {
    this.ground = ground; this.p = [0, ground + this.j.gearH - 0.12, 0]; this.v = [0, 0, 0]; this.q = axisQ([0, 1, 0], -heading); this.w = [0, 0, 0];
    this.gear = 1; this.flap = this.j.flapCL ? 0.5 : 0; this.core = 0; this.ab = 0; this.aRef = 0; this.aRate = 0; this.roll = 0; this.hold = null; return this;
  }
  step(dt) {
    const j = this.j, c = this.c, air = isa(Math.max(0, this.p[1])), m = this.mass, W = m * G;
    const va = add(this.v, c.wind, -1), V = Math.max(len(va), 0.1), vb = rot(inv(this.q), va);
    const a = V > 5 ? Math.atan2(-vb[1], -vb[2]) : 0, be = V > 5 ? Math.asin(clamp(vb[0] / V, -1, 1)) : 0, M = V / air.a;
    const qb = 0.5 * air.rho * V * V, qS = qb * j.S;
    // engine: first-order spool, slower from idle; the burner lights once the core is near full power
    const dead = this.fuel <= 0, quick = this.eager > 1, kE = 1 + (this.eager - 1) * (this.wow ? 0.15 : 1 - 0.5 * this.gear), kias = Math.sqrt(air.rho / 1.225);
    if (c.speed != null && !this.wow && !dead) {           // a set speed: just the thrust that keeps it, the burner only near Mach 1 and above
      const need = this.drag + (W * va[1]) / V + (m * clamp((c.speed - V * kias) * 0.9, -8, 8)) / kE, lo = thrust(j, 0, 0, air, M), hi = thrust(j, 1, 0, air, M);
      c.core = clamp((need - lo) / Math.max(hi - lo, 1), 0, 1); c.ab = j.wet && M > 0.93 && need > hi ? clamp((need - hi) / Math.max(thrust(j, 1, 1, air, M) - hi, 1), 0, 1) : 0;
    }
    const cc = dead ? 0 : c.core;
    this.core += (cc - this.core) * Math.min(1, dt / (quick ? 0.2 : j.spool * (1 + 1.5 * (1 - this.core))));
    this.ab += ((this.core > (quick ? 0.85 : 0.95) && j.wet && !dead ? c.ab : 0) - this.ab) * Math.min(1, dt / (quick ? 0.15 : j.abTime));
    const T = dead ? 0 : thrust(j, this.core, this.ab, air, M);
    this.fuel = Math.max(0, this.fuel - dt * (0.06 * (j.dry / 89170) + T * (j.burnDry + this.ab * (j.burnWet - j.burnDry))));
    { const r = (quick ? 4 : 1.2) * dt; this.air += clamp(c.air - this.air, -r, r); }
    const R = rot(this.q, [1, 0, 0]), U = rot(this.q, [0, 1, 0]), N = rot(this.q, [0, 0, -1]), vh = V > 5 ? mul(va, 1 / V) : N;
    let L = cross(R, vh); L = mul(L, 1 / Math.max(len(L), 1e-6)); const side = cross(vh, L);
    const cl = CL(j, a, M, this.flap), agl = Math.max(0.1, this.p[1] - this.ground), hb = agl / j.b;
    const k33 = 33 * hb * Math.sqrt(hb), ge = hb > 1.5 ? 1 : k33 / (1 + k33);        // ground effect on induced drag
    const cd = CD(j, a, cl, M, this.gear, this.air, this.flap) - (1 - ge) * interp(j.K, M) * cl * cl;
    this.drag = qS * cd; let F = add(add(add(mul(N, T), L, qS * cl), vh, -qS * cd), side, qS * j.CYb * be);
    // wheels: one strut along world up, rolling and braking friction, tyres that resist sliding sideways
    const comp = this.gear > 0.99 ? Math.max(0, this.ground + j.gearH - this.p[1]) : 0, was = this.wow; this.wow = comp > 0;
    if (this.wow) {
      if (!was) this.sink = -this.v[1];
      const Nw = Math.max(0, (W / 0.12) * comp - (W / 0.12) * 0.11 * this.v[1]), vg = [this.v[0], 0, this.v[2]], s = len(vg);
      F = add(F, [0, 1, 0], Nw); if (s > 0.05) F = add(F, vg, (-Nw * (0.02 + c.brake * j.muB) * Math.tanh(s / 0.2)) / s);
      const lat = dot(vg, [R[0], 0, R[2]]); F = add(F, [R[0], 0, R[2]], -Nw * 0.8 * Math.tanh(lat / 1.5));
    }
    this.n = dot(F, U) / W; F[1] -= W; let acc = mul(F, 1 / m);
    // the game's jet gains and loses speed faster than a real one. Only what the throttle and the air brake do is made stronger: level top speed, steady climb and steady turns come out as before
    if (quick && V > 1) {
      const c1 = Math.min(j.CLmax, W / Math.max(qS, 1)), a0 = (T - qS * (interp(j.CD0, M) + interp(j.K, M) * c1 * c1 + this.gear * j.CDgear + this.air * j.CDbrake + this.flap * (j.flapCD ?? 0))) / m, ax = dot(acc, vh), own = a0 > 0 ? clamp(ax, 0, a0) : clamp(ax, a0, 0);
      acc = add(acc, vh, (24 * Math.tanh((kE * own) / 24) - own) * (own < 0 ? clamp((V * kias - this.floor) / 12, 0, 1) : 1));
    }
    // and it bends its path harder: a gentle turn by the whole factor, a hard one by less, never past 13 g. The g you read, the drag and the angle of attack stay those of the real turn. Near the slowest safe speed and with the wheels down it fades
    const agile = this.nimble > 1, kT = agile && !this.wow ? (this.nimble - 1) * (1 - 0.75 * this.gear) * clamp((V * kias - 0.9 * this.floor) / (0.35 * this.floor), 0, 1) : 0;
    if (kT > 0) { const b = add(acc, vh, -dot(acc, vh)), B = len(b); if (B > 1e-6) acc = add(acc, b, Math.max(0, (128 * Math.tanh(((1 + kT) * B) / 128)) / B - 1)); }
    this.acc = acc; this.ax = dot(acc, vh);
    // fly-by-wire: stick back asks for g, stick sideways asks for roll rate, a released stick holds the flight path
    const gam = Math.asin(clamp(vh[1], -1, 1)), phi = Math.atan2(-R[1], U[1]), cphi = Math.cos(phi);
    const flat = (agile && j.nMax > 4 ? 72 : 60) * DEG;                  // up to this bank it holds its height by itself, beyond it the nose drops more and more
    let n0 = Math.abs(phi) < flat ? Math.cos(gam) / cphi : Math.cos(gam) * (Math.abs(phi) < Math.PI / 2 ? (Math.PI / 2 - Math.abs(phi)) / (Math.PI / 2 - flat) / Math.cos(flat) : cphi);
    if (Math.abs(c.pitch) < 0.02 && Math.abs(gam) < 60 * DEG) { this.hold ??= gam; n0 += clamp((0.6 * (this.hold - gam) * V) / G, -1, 1) * cphi; } else this.hold = null;
    let nc = c.pitch >= 0 ? n0 + c.pitch * (j.nMax - n0) : n0 + c.pitch * (n0 - j.nMin); nc = clamp(nc, j.nMin, j.nMax); this.nc = nc;
    let ac = alphaFor(j, (nc * W) / Math.max(qS, 1), M, this.flap);
    if (ac > j.aSoft) ac = j.aSoft + (j.aLim - j.aSoft) * Math.tanh((ac - j.aSoft) / (j.aLim - j.aSoft));   // soft knee into the angle-of-attack limit
    ac = clamp(ac, j.aMin, j.aLim);
    if (this.wow) ac = c.pitch > 0 ? Math.min(a + 6 * DEG, 14 * DEG) : 0;
    const wsp = j.wsp * (agile ? 1.9 - 0.6 * this.gear : 1); this.aRate += (wsp ** 2 * (ac - this.aRef) - 2 * j.zeta * wsp * this.aRate) * dt; this.aRef += this.aRate * dt;
    const da = this.aRate + 6 * (this.aRef - a), auth = clamp(qb / 1500, 0, 1), pLim = (this.gear > 0.5 ? Math.min(j.pMax, 110 * DEG) : j.pMax) * this.spry;
    const pc = c.roll * pLim * clamp(Math.sqrt(qb / j.qRoll), 0.2, 1) * (1 - 0.75 * clamp((a - 15 * DEG) / (20 * DEG), 0, 1));
    const even = agile && !this.wow && Math.abs(c.roll) < 0.02 && Math.abs(c.pitch) < 0.02 && Math.abs(phi) < (this.spry > 1 ? 7 : 10) * DEG ? -2 * phi : 0;       // almost level with the stick let go: it settles level
    this.roll += (pc + even - this.roll) * Math.min(1, dt / (agile ? j.tRoll * (Math.abs(pc) < Math.abs(this.roll) ? 0.2 : 0.3) : j.tRoll));       // it stops faster than it starts
    const bc = -c.yaw * 6 * DEG * clamp(1 - qb / 30000, 0.2, 1), db = 3 * (bc - be);
    let path = mul(cross(add(acc, vh, -dot(acc, vh)), vh), -1 / V); const pr = len(path); if (pr > 2) path = mul(path, 2 / pr);
    const want = rot(inv(this.q), mul(add(add(add(path, vh, this.wow ? 0 : this.roll), R, da), U, db), auth)), lim = agile ? [14, 3, 60] : [4, 2, 14];
    for (let i = 0; i < 3; i++) this.w[i] += clamp(want[i] - this.w[i], -lim[i] * dt * Math.max(auth, 0.1), lim[i] * dt * Math.max(auth, 0.1));
    if (this.wow) {                                      // nose-wheel steering, tight at walking pace and gentle at speed
      const s = -dot(this.v, [N[0], 0, N[2]]); this.w[1] = (c.yaw * s * Math.tan(clamp(40 - Math.abs(s), 1.2, 35) * DEG)) / (j.base ?? 5.2); this.w[2] = 0;
      if (c.pitch <= 0 && Math.asin(clamp(N[1], -1, 1)) <= 0.2 * DEG) this.w[0] = Math.max(0, this.w[0]);
    }
    const om = len(this.w); if (om > 1e-9) { this.q = qmul(this.q, axisQ(mul(this.w, 1 / om), om * dt)); const l = Math.hypot(...this.q); this.q = this.q.map((x) => x / l); }
    this.v = add(this.v, acc, dt); this.p = add(this.p, this.v, dt);
    this.a = a; this.be = be; this.M = M; this.V = V; this.T = T; this.phi = phi; this.gam = gam; this.qb = qb; this.ias = V * Math.sqrt(air.rho / 1.225); this.oat = air.T - 273.15; this.pit = Math.asin(clamp(N[1], -1, 1)); this.hdg = (Math.atan2(N[0], -N[2]) + 2 * Math.PI) % (2 * Math.PI);
    return this;
  }
}

// What the body feels. Blackout: 300 s at 5 g and 10 s at 9 g (NASA TP-1538, appendix C), 7 to 15 s to recover.
export const blackoutTime = (g) => 300 * (5 / g) ** (Math.log(30) / Math.log(9 / 5));
export function stepVision(s, g, dt) {
  if (g >= 5) s.grey = Math.min(1, s.grey + dt / blackoutTime(g)); else s.grey = Math.max(0, s.grey - dt / (7 + 8 * clamp(Math.log(Math.max(g, 1)) / Math.log(5), 0, 1)));
  if (g <= -2) s.red = Math.min(1, s.red + dt / (45 * (4 / (2 - g)) ** (Math.log(6) / Math.log(6 / 4)))); else s.red = Math.max(0, s.red - dt / 7);
  return s;
}
/** Shake, 0 to 1: separated flow from 6 degrees of angle of attack, a little near Mach 1, gear and brakes in the wind. */
export const buffet = (s) => clamp(interp([[6, 0], [15, .2], [22.5, .5], [28, .75], [36, 1]], s.a / DEG) * clamp(s.qb / 6000, 0, 1) + (s.M > .93 && s.M < 1.15 ? .12 : 0) + s.air * .18 * clamp(s.qb / 12000, 0, 1) + s.gear * .05 * clamp(s.qb / 6000, 0, 1), 0, 1);
