// Prints how close each jet is to its published figures. Run: npm run check
import { JETS, Jet, G, DEG, KT, isa, CL, CD, alphaFor, thrust, blackoutTime } from '../src/jet.js';
const len = (a) => Math.hypot(...a);
console.log('Published: J-10C Mach 1.2 low, 1.8 high, 17,000 m, 300 m/s, take-off 350 m, landing 400 to 650 m. Yak-130 1,060 km/h, Mach 0.93, 12,500 m, 65 m/s, 550 m, 750 m, 7 g sustained at 900 m.');
const f = (x, d = 1) => Number(x).toFixed(d);
for (const [id, j] of Object.entries(JETS)) {
  if (j.power) continue;
  const W = j.mTest * G, tmax = (h, M) => thrust(j, 1, j.wet ? 1 : 0, isa(h), M);
  const excess = (h, M, n = 1) => { const A = isa(h), V = M * A.a, qS = 0.5 * A.rho * V * V * j.S, cl = (n * W) / qS, a = alphaFor(j, cl, M);
    return a >= j.aLim ? -1e9 : tmax(h, M) - qS * CD(j, a, cl, M); };
  const top = (h) => { let M = 0.4, best = 0; for (; M < 2.4; M += 0.002) if (excess(h, M) > 0) best = M; return best; };
  const sus = (h, V) => { const M = V / isa(h).a; let n = 1; while (n < j.nMax && excess(h, M, n + 0.02) > 0) n += 0.02; return n; };
  const roc = (h) => { let b = 0; for (let M = 0.2; M < 1.6; M += 0.01) b = Math.max(b, (excess(h, M) * M * isa(h).a) / W); return b; };
  const ceil = () => { let h = 8000; while (roc(h) > 0.5 && h < 25000) h += 100; return h; };
  const vAt = (al, m, flap) => Math.sqrt((2 * m * G) / (1.225 * j.S * CL(j, al, 0.2, flap)));
  console.log(`\n== ${id} at ${j.mTest} kg, T/W ${f((j.wet || j.dry) / W, 2)}, W/S ${f(j.mTest / j.S, 0)} kg/m2`);
  console.log(`top speed: sea level M${f(top(0), 2)} (${f(top(0) * 340.3 * 3.6, 0)} km/h), 11 km M${f(top(11000), 2)}; max climb ${f(roc(0), 0)} m/s; ceiling ${ceil()} m`);
  console.log(`sustained g: 900 m at 230 m/s ${f(sus(900, 230), 1)}, 3 km at 250 m/s ${f(sus(3000, 250), 1)}, 5 km at 250 m/s ${f(sus(5000, 250), 1)}`);
  console.log(`speed at AoA limit ${f(j.aLim / DEG, 0)} deg: ${f(vAt(j.aLim, j.mTest, 0) / KT, 0)} kt clean; approach speed light (${f(j.m0 + 0.3 * j.fuel, 0)} kg): 10 deg ${f(vAt(10 * DEG, j.m0 + 0.3 * j.fuel, 1) / KT, 0)} kt, 13 deg ${f(vAt(13 * DEG, j.m0 + 0.3 * j.fuel, 1) / KT, 0)} kt`);
  const make = () => { const s = new Jet(j); s.fuel = j.mTest - j.m0; return s; }, dt = 1 / 120;
  { const s = make().trim(1500, 230); s.c.pitch = 1; s.c.core = 1; s.c.ab = 1; let pk = 0, t9 = 0; for (let t = 0; t < 4; t += dt) { s.step(dt); if (s.n > pk) pk = s.n; if (!t9 && s.n > 0.9 * j.nMax) t9 = t; } console.log(`full pull at 230 m/s: peak ${f(pk, 2)} g, 90% at ${f(t9, 2)} s, AoA ${f(s.a / DEG)} deg`); }
  { const s = make().trim(3000, 95); s.c.pitch = 1; let mx = 0; for (let t = 0; t < 6; t += dt) { s.step(dt); mx = Math.max(mx, s.a); } console.log(`full pull at 95 m/s: peak AoA ${f(mx / DEG)} deg (limit ${f(j.aLim / DEG)})`); }
  { const s = make().trim(3000, 230); s.c.roll = 1; let ang = 0, pr = 0, t = 0; for (; t < 8 && ang < 2 * Math.PI; t += dt) { s.step(dt); let d = s.phi - pr; if (d < -Math.PI) d += 2 * Math.PI; if (d > Math.PI) d -= 2 * Math.PI; ang += d; pr = s.phi; } console.log(`360 deg roll at 230 m/s: ${f(t, 2)} s; sideslip ${f(s.be / DEG, 2)} deg`); }
  { const s = make().trim(3000, 200, 0, 0, 45 * DEG); s.c.core = 0.8; for (let t = 0; t < 20; t += dt) s.step(dt); console.log(`hands off at 45 deg bank for 20 s: altitude change ${f(s.p[1] - 3000, 0)} m, bank ${f(s.phi / DEG)} deg`); }
  { const s = make(); s.gear = 1; s.flap = j.flapCL ? 0.5 : 0; s.ground = 0; s.p = [0, j.gearH - 0.1, 0]; s.v = [0, 0, 0]; s.core = 1; s.c.core = 1; s.c.ab = 1; let t = 0, on = true; for (; t < 60; t += dt) { s.c.pitch = s.ias > j.rotKt * KT ? 0.35 : 0; s.step(dt); if (s.ias > j.rotKt * KT && !s.wow) break; } console.log(`take-off: rotate ${j.rotKt} kt, airborne ${f(s.ias / KT, 0)} kt after ${f(-s.p[2], 0)} m and ${f(t)} s, AoA ${f(s.a / DEG)} deg`); }
  { const s = make(); s.fuel = 0.3 * j.fuel; s.gear = 1; s.flap = 1; s.ground = 0; s.v = [0, 0, -vAt(10 * DEG, s.mass, 1)]; s.p = [0, j.gearH - 0.1, 0]; s.core = 0; s.c.core = 0; s.c.brake = 1; s.c.air = 1; const v0 = len(s.v); let t = 0; for (; t < 60 && len(s.v) > 1; t += dt) s.step(dt); console.log(`landing roll from ${f(v0 / KT, 0)} kt with wheel and speed brakes: ${f(-s.p[2], 0)} m`); }
  { const s = make().trim(3000, 200); s.c.core = 0.8; const N = 200000, t0 = process.hrtime.bigint(); for (let i = 0; i < N; i++) s.step(1 / 240); console.log(`cost ${(Number(process.hrtime.bigint() - t0) / N / 1000).toFixed(2)} us per step`); }
}
// the propeller planes, on speeds that mean something to them
console.log('\nPublished: C-130J 362 kt at 22,000 ft, cruise 348 kt, ceiling 28,000 ft loaded and 40,386 ft at most, take-off roll 940 m, landing roll 500 m. L-410 UVP-E20 219 kt, cruise 380 km/h at 4,200 m, climb 8.5 m/s, take-off run 510 m, landing run 500 m.');
for (const j of [JETS.c130j, JETS.l410]) {
  const W = j.mTest * G, excess = (h, V) => { const A = isa(h), M = V / A.a, qS = 0.5 * A.rho * V * V * j.S, cl = W / qS, a = alphaFor(j, cl, M); return a >= j.aLim ? -1e9 : thrust(j, 1, 0, A, M) - qS * CD(j, a, cl, M); };
  const top = (h) => { let b = 0; for (let V = 40; V < 260; V += 0.5) if (excess(h, V) > 0) b = V; return b; }, roc = (h) => { let b = [0, 0]; for (let V = 30; V < 220; V++) { const r = (excess(h, V) * V) / W; if (r > b[0]) b = [r, V]; } return b; }, ceil = () => { let h = 1000; while (roc(h)[0] > 0.5 && h < 25000) h += 100; return h; };
  const vs = (m, fl) => Math.sqrt((2 * m * G) / (1.225 * j.S * CL(j, j.aLim, 0.2, fl))) / KT; console.log(`\n== ${j.id} at ${j.mTest} kg, ${f(j.power / j.mTest, 0)} W/kg, W/S ${f(j.mTest / j.S, 0)} kg/m2`);
  console.log(`top speed: sea level ${f(top(0) / KT, 0)} kt, 4,200 m ${f(top(4200) / KT, 0)} kt (${f(top(4200) * 3.6, 0)} km/h), 22,000 ft ${f(top(6706) / KT, 0)} kt; climb ${f(roc(0)[0], 1)} m/s at ${f(roc(0)[1] / KT, 0)} kt, ceiling ${ceil()} m; slowest ${f(vs(j.mTest, 0), 0)} kt clean, ${f(vs(j.mTest, 1), 0)} kt with full flaps`);
  const make = () => { const s = new Jet(j); s.fuel = j.mTest - j.m0; return s; }, dt = 1 / 120, V0 = j.id === 'l410' ? 85 : 130;
  { const s = make().trim(1500, V0); s.c.pitch = 1; s.c.core = 1; let pk = 0; for (let t = 0; t < 4; t += dt) { s.step(dt); pk = Math.max(pk, s.n); } console.log(`full pull at ${V0} m/s: peak ${f(pk, 2)} g, AoA ${f(s.a / DEG)} deg`); }
  { const s = make().trim(1500, V0); s.c.roll = 1; let t = 0; for (; t < 9 && s.phi < 60 * DEG; t += dt) s.step(dt); console.log(`60 deg of bank after ${f(t, 1)} s`); }
  { const s = make(); s.gear = 1; s.flap = 0.5; s.ground = 0; s.p = [0, j.gearH - 0.1, 0]; s.v = [0, 0, 0]; s.core = 1; s.c.core = 1; let t = 0; for (; t < 60; t += dt) { s.c.pitch = s.ias > j.rotKt * KT ? 0.35 : 0; s.step(dt); if (s.ias > j.rotKt * KT && !s.wow) break; } console.log(`take-off: airborne ${f(s.ias / KT, 0)} kt after ${f(-s.p[2], 0)} m and ${f(t)} s`); }
  { const s = make(); s.fuel = 0.3 * j.fuel; s.gear = 1; s.flap = 1; s.ground = 0; const V = Math.sqrt((2 * s.mass * G) / (1.225 * j.S * CL(j, j.aApp, 0.2, 1))); s.v = [0, 0, -V]; s.p = [0, j.gearH - 0.1, 0]; s.core = 0; s.c.core = 0; s.c.brake = 1; s.c.air = 1; let t = 0; for (; t < 60 && len(s.v) > 1; t += dt) s.step(dt); console.log(`landing roll from ${f(V / KT, 0)} kt: ${f(-s.p[2], 0)} m`); }
}
console.log('\nblackout time by g:', [5, 6, 7, 8, 9].map((g) => `${g}g ${f(blackoutTime(g), 0)}s`).join(', '));
