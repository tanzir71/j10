// Two looks only: a warm late afternoon, or real rain. One wind, asked by everything: the sea, the clouds, the rain, the sound and the jet itself.
import { clamp } from './jet.js';
/** The same gust the sea shader draws, so a dark patch coming across the water is a bump you will feel. x east, z south, metres, t: world.time. speed in m/s, 0.15 is a lull and 1 a full gust. Change it here and in world.js together. */
export function gust(x, z, t, w) {
  const qx = x - w.x * t * .8, qz = w.z * t * .8 - z, g = .5 + .5 * (.50 * Math.sin(qx * .047 + qz * .021 + .7) + .30 * Math.sin(-qx * .031 + qz * .079 + 2.1) + .20 * Math.sin(qx * .113 - qz * .067 + 4.4)); return .15 + .85 * g * g;
}
/** from: degrees the wind comes from. Returns its velocity on the ground, x east and z south. */
export const windFrom = (from, speed) => ({ from, speed, x: -Math.sin(from / 57.29578) * speed, z: Math.cos(from / 57.29578) * speed });
/** Air movement at the jet, m/s. Wind grows with height for 300 m; bumps are strongest low down and in rain. */
export function airAt(x, z, h, t, w, wet) {
  const k = Math.min(1.7, Math.max(.6, (Math.max(h, 4) / 10) ** (1 / 7))), g = gust(x, z, t, w), rough = w.speed * clamp(1 - h / (wet ? 2600 : 1500), .06, 1) * (wet ? .34 : .20);
  return [w.x * k * (.7 + .5 * g), rough * ((g - .4) + .5 * Math.sin(x * .021 + t * 1.7) * Math.sin(z * .017 - t * 1.1)), w.z * k * (.7 + .5 * g)];
}
/** Sun 25 degrees up, 58 degrees to one side of where the flight begins, kept on the western side where the afternoon sun can be. Degrees. */
export function sunFor(heading) { const a = [heading - 58, heading + 58].map((v) => ((v % 360) + 360) % 360).map((v) => clamp(v, 215, 295)), off = (v) => Math.abs(((v - heading + 540) % 360) - 180); return { az: Math.abs(off(a[0]) - 58) <= Math.abs(off(a[1]) - 58) ? a[0] : a[1], el: 25 }; }
