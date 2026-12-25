// One small block of random numbers, shared by the ground and everything that stands on it. Reading it costs one look-up where working it out took eight, and its mipmaps make fine grain fade out by itself instead of sparkling.
import * as THREE from 'three';
const S = 32;
function block() {
  const d = new Uint8Array(S * S * S * 4); let a = 0x9e3779b9; for (let i = 0; i < d.length; i++) { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; d[i] = (t ^ (t >>> 14)) & 255; }
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const grain = { value: block() };
/** n4: four soft noises at once, one cell per unit. n3: the first of them. h3: one hard random number per cell. */
export const NOISE = `uniform highp sampler3D uGrain3;
  float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec4 n4(vec3 p) { vec3 i = floor(p), f = fract(p); return texture(uGrain3, (i + f * f * (3. - 2. * f) + .5) / ${S}.); }
  float n3(vec3 p) { return n4(p).x; }`;
