// Downloads, decodes and colours the ground away from the main thread, so flying never waits for a picture.
import { RUNWAYS } from './places.js';
import { clearance, plant } from './plant.js';
import { flatWater, waterIn } from './water.js';
import { D, DELTA, EARTH, SOURCES, fill, latOf, lonOf, smooth, tileOf } from './sources.js';

const RAW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, live = new Map();
const canvas = (w, h) => { const c = new OffscreenCanvas(w, h); return [c, c.getContext('2d', { willReadFrequently: true })]; };
const down = (s) => s >= 500 || s === 429, gone = (e) => e instanceof TypeError || down(e.status), nobody = () => Object.assign(new Error('no server answers'), { lost: true });      // a missing picture is an answer, a dead line is not
/** A download with a limit on silence, not on slowness. A job gives up its place in the line (crew.js) when the first byte takes longer than 0.7 s, or after 5 s of silence in the middle: some map servers think for two seconds before they send a small picture. After 15 s the download is dropped and asked again, once. */
async function load(url, signal, again = true) {
  if (signal?.aborted) throw new DOMException('stopped', 'AbortError'); const c = new AbortController(), stop = () => c.abort(); let t = 0, u = 0; const hush = () => { clearTimeout(t); clearTimeout(u); }, beat = (ms = 5e3) => { hush(); u = setTimeout(() => signal?.quiet?.(), ms); t = setTimeout(() => c.abort(new TypeError('silent')), 15e3); };
  signal?.addEventListener('abort', stop, { once: true }); beat(700);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) return { ok: false, status: r.status }; const parts = [], q = r.body.getReader(); for (;;) { const { done, value } = await q.read(); if (done) break; beat(); parts.push(value); } return { ok: true, status: r.status, blob: new Blob(parts, { type: r.headers.get('content-type') ?? '' }) }; }
  catch (e) { if (again && e.message === 'silent') return load(url, signal, false); throw e; } finally { hush(); signal?.removeEventListener('abort', stop); }
}
const get = async (url, signal) => { const r = await load(url, signal); if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status }); return createImageBitmap(r.blob, RAW); };

// ---- pictures: Mapterhorn everywhere, blended into a hand-graded 2016 mosaic over Bangladesh
const GRADE = [[24, 168, 176], [40, 164, 184], [38, 158, 164]].map(([lo, hi, top]) => Uint8Array.from({ length: 256 }, (_, v) => 10 + top * Math.min(1, Math.max(0, (v - lo) / (hi - lo))) ** .95));   // takes the blue haze out
const inDelta = (x, y, z) => z >= 6 && z <= 13 && lonOf(x + 1, z) > DELTA.w && lonOf(x, z) < DELTA.e && latOf(y, z) > DELTA.s && latOf(y + 1, z) < DELTA.n;
/** Four 256 pixel tiles of the 2016 mosaic make one of ours. */
async function mosaic(g, x, y, z, signal, strict) {
  let dead = 0; await Promise.all([0, 1, 2, 3].map(async (i) => { const m = await get(fill(SOURCES.delta, z + 1, 2 * x + (i & 1), 2 * y + (i >> 1)), signal).catch((e) => { if (strict || e.name === 'AbortError') throw e; if (gone(e)) dead++; return null; }); if (!m) return; g.drawImage(m, (i & 1) * 256, (i >> 1) * 256, 256, 256); m.close(); })); return dead < 4;
}
/** The picture for one tile as a 512 canvas. Mapterhorn down: the 2016 mosaic everywhere. Coarser snow, but never a blank Earth. */
export async function picture(x, y, z, signal) {
  const n = 512, [c, g] = canvas(n, n), url = fill(SOURCES.image.url, z, x, y), stop = (e) => { if (e.name === 'AbortError' || signal?.aborted) throw e; };
  let other = null, ok = true, dead = false; const both = inDelta(x, y, z), only = both && lonOf(x, z) > DELTA.w + DELTA.soft && lonOf(x + 1, z) < DELTA.e - DELTA.soft && latOf(y + 1, z) > DELTA.s + DELTA.soft && latOf(y, z) < DELTA.n - DELTA.soft;     // deep inside the mosaic the first picture would never show
  if (only) { try { await mosaic(g, x, y, z, signal, true); const A = g.getImageData(0, 0, n, n), a = A.data; for (let k = 0; k < a.length; k += 4) for (let q = 0; q < 3; q++) a[k + q] = GRADE[q][a[k + q]]; g.putImageData(A, 0, 0); return [c, g]; } catch (e) { stop(e); } }
  const jobs = [get(url, signal).then((b) => { g.drawImage(b, 0, 0, n, n); b.close(); }).catch((e) => { stop(e); ok = false; dead = gone(e); })];
  if (both) { const [, g2] = canvas(n, n); jobs.push(mosaic(g2, x, y, z, signal, true).then(() => { other = g2; }).catch(stop)); }
  await Promise.all(jobs); if (!ok) { g.fillStyle = '#5b6b4a'; g.fillRect(0, 0, n, n); if (!other) { if (!await mosaic(g, x, y, z, signal, false) && dead) throw nobody(); return [c, g]; } }
  if (!other) return [c, g];
  const A = g.getImageData(0, 0, n, n), a = A.data, b = other.getImageData(0, 0, n, n).data, fx = new Float32Array(n);
  for (let i = 0; i < n; i++) { const lon = lonOf(x + i / n, z); fx[i] = smooth(DELTA.w, DELTA.w + DELTA.soft, lon) * (1 - smooth(DELTA.e - DELTA.soft, DELTA.e, lon)); }
  for (let j = 0, k = 0; j < n; j++) {
    const lat = latOf(y + j / n, z), fy = smooth(DELTA.s, DELTA.s + DELTA.soft, lat) * (1 - smooth(DELTA.n - DELTA.soft, DELTA.n, lat));
    for (let i = 0; i < n; i++, k += 4) { const f = ok ? fx[i] * fy : 1; if (f > 0) for (let q = 0; q < 3; q++) a[k + q] += (GRADE[q][b[k + q]] - a[k + q]) * f; }
  }
  g.putImageData(A, 0, 0); return [c, g];
}

// ---- heights: one grid of metres per tile, south row first, with a spare row and column round it that neighbours fill in
/** Raw metres, north row first, 512 x 512. Open sea has no tile: null. Mapterhorn down: four AWS tiles make one of ours, sea floor lifted to zero. */
export async function heights(x, y, z, signal) {
  const n = 512; let r = null, sea = false, dead = 0; try { r = await load(fill(SOURCES.height.url, z, x, y), signal); if (r.status === 404) sea = true; } catch (e) { if (e.name === 'AbortError' || signal?.aborted) throw e; }
  if (sea) return null; const [, g] = canvas(n, n); g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, n, n);
  if (r?.ok) { const b = await createImageBitmap(r.blob, RAW); g.drawImage(b, 0, 0); b.close(); }
  else await Promise.all([0, 1, 2, 3].map(async (i) => { const b = await get(fill(SOURCES.heightBackup.url, z + 1, 2 * x + (i & 1), 2 * y + (i >> 1)), signal).catch((e) => { if (e.name === 'AbortError') throw e; if (gone(e)) dead++; return null; }); if (!b) return; g.drawImage(b, (i & 1) * 256, (i >> 1) * 256, 256, 256); b.close(); }));
  if (dead === 4 && (!r || down(r.status))) throw nobody();
  const d = g.getImageData(0, 0, n, n).data, out = new Float32Array(n * n); for (let i = 0, k = 0; i < out.length; i++, k += 4) out[i] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768; if (!r?.ok) for (let i = 0; i < out.length; i++) if (out[i] < 0) out[i] = 0;
  if (z >= 7) flatten(out, x, y, z, n); return out;
}
/** Press the ground level under each runway and ease it back over 400 m. A far tile is drawn with 64 points across, a kilometre or more apart: there the level part is made wide enough for those points to land on it, or a hill between two of them covers the runway. */
function flatten(h, x, y, z, n) {
  for (const r of RUNWAYS) {
    const a = tileOf(...r.le, z), b = tileOf(...r.he, z), mpp = (EARTH * Math.cos(r.le[0] * D)) / 2 ** z / n, c = clearance(r), gap = mpp * n / 64, near = z < 12 ? Math.max(200, 1.5 * gap) : 200, far = near + Math.max(400, z < 12 ? gap : 0), p = (1300 + far) / (mpp * n); if (Math.max(a[0], b[0]) + p <= x || Math.min(a[0], b[0]) - p >= x + 1 || Math.max(a[1], b[1]) + p <= y || Math.min(a[1], b[1]) - p >= y + 1) continue;
    const ax = (a[0] - x) * n, ay = (a[1] - y) * n, bx = (b[0] - x) * n, by = (b[1] - y) * n, L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const px = i + .5 - ax, py = j + .5 - ay, t = px * ux + py * uy, side = (px * -uy + py * ux) * mpp, s = Math.abs(side), o = Math.max(0, -t, t - L) * mpp, f = 1 - smooth(near, far, Math.hypot(Math.max(0, s - (side < 0 ? c.left : c.right) * Math.sign(side) - 0), o)); if (f > 0) h[j * n + i] += (r.elev - h[j * n + i]) * f; }
  }
}
/** Half as many heights each way, for phones. Each keeps the middle of the four it replaces. */
function halved(h) { if (!h) return h; const o = new Float32Array(65536); for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++, k++) { const q = j * 1024 + i * 2; o[k] = (h[q] + h[q + 1] + h[q + 512] + h[q + 513]) / 4; } return o; }
function padded(h, n = 512) {
  const w = n + 2, o = new Float32Array(w * w); if (!h) return o; for (let j = 0; j < n; j++) o.set(h.subarray((n - 1 - j) * n, (n - j) * n), (j + 1) * w + 1);
  for (let j = 1; j <= n; j++) { o[j * w] = o[j * w + 1]; o[j * w + n + 1] = o[j * w + n]; } o.copyWithin(0, w, 2 * w); o.copyWithin((n + 1) * w, n * w, (n + 1) * w); return o;
}

/** Grass inside an airfield fence gets 242 in the fourth channel: no paddy grows there. */
function mown(a, x, y, z) {
  for (const r of RUNWAYS) {
    const p = tileOf(...r.le, z), q = tileOf(...r.he, z), m = (EARTH * Math.cos(r.le[0] * D)) / 2 ** z / 512, far = 2600 / m / 512; if (Math.max(p[0], q[0]) + far < x || Math.min(p[0], q[0]) - far > x + 1 || Math.max(p[1], q[1]) + far < y || Math.min(p[1], q[1]) - far > y + 1) continue;
    const ax = (p[0] - x) * 512, ay = (p[1] - y) * 512, bx = (q[0] - x) * 512, by = (q[1] - y) * 512, L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, c = clearance(r), e = c.end / m; for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const px = i - ax, py = j - ay, t = px * ux + py * uy, s = (px * -uy + py * ux) * m, o = (j * 512 + i) * 4 + 3; if (a[o] > 242 && t > -e && t < L + e && s > c.left && s < c.right) a[o] = 242; }
  }
}
const known = new Map();
/** Heights and flat water of one tile, kept for the next picture of the same area. */
function level(x, y, z, signal) { const k = `${z}/${x}/${y}`; let p = known.get(k); if (!p) { p = heights(x, y, z).then((h) => ({ h, m: h && flatWater(h, 512, (EARTH * Math.cos(latOf(y + .5, z) * D)) / 2 ** z / 512) })); known.set(k, p); p.catch(() => known.delete(k)); if (known.size > 10) known.delete(known.keys().next().value); } return p; }
const JOBS = {
  /** The picture, with fresh water marked in its fourth channel: 255 is land, 128 is water. */
  async image([x, y, z, lite], signal) {
    const flip = { ...RAW, imageOrientation: 'flipY', ...(lite && { resizeWidth: 384, resizeHeight: 384, resizeQuality: 'medium' }) }; if (z < WET) { const [c] = await picture(x, y, z, signal), b = await createImageBitmap(c, flip); return [b, [b]]; }
    const up = Math.max(0, z - 12), k = 2 ** up, [[c, g], l] = await Promise.all([picture(x, y, z, signal), level(x >> up, y >> up, z - up).catch((e) => { if (e.lost) throw e; return null; })]); if (!l?.h) { const b = await createImageBitmap(c, flip); return [b, [b]]; }
    const A = g.getImageData(0, 0, 512, 512), a = A.data, w = waterIn(a, l.m, (x % k) * 512 / k, (y % k) * 512 / k, 1 / k); for (let i = 0; i < w.length; i++) a[i * 4 + 3] = 255 - 127 * w[i]; mown(a, x, y, z); const b = await createImageBitmap(A, flip); return [b, [b]];
  },
  async plant([x, y, z], signal) { const [[, g], l] = await Promise.all([picture(x, y, z, signal), level(x >> 1, y >> 1, 12)]), o = plant(x, y, g.getImageData(0, 0, 512, 512).data, l.h); return [o, [o.data.buffer, o.index.buffer]]; },
  async height([x, y, z, lite], signal) { const h = await heights(x, y, z, signal), g = lite ? padded(halved(h), 256) : padded(h); return [g, [g.buffer]]; },
};
const WET = 11;                                           // coarser pictures are too far away for a river to shine
self.onmessage = async ({ data: { id, job, args, stop } }) => {
  if (stop) return live.get(id)?.abort(); const c = new AbortController(); live.set(id, c); c.signal.quiet = () => self.postMessage({ id, quiet: 1 });
  try { const [out, move] = await JOBS[job](args, c.signal); if (c.signal.aborted) throw new DOMException('stopped', 'AbortError'); self.postMessage({ id, out }, move); } catch (e) { self.postMessage({ id, error: e.message || String(e), abort: e.name === 'AbortError', lost: !!e.lost }); } finally { live.delete(id); }
};
