// The map: the same pictures as the world outside, drawn flat on a 2D canvas. Used by the small map and the full one.
import { DEG, clamp } from './jet.js';
import { SOURCES } from './sources.js';
const tiles = new Map();
function tile(z, x, y) { const n = 2 ** z; if (y < 0 || y >= n) return null; const k = `${z}/${((x % n) + n) % n}/${y}`; let t = tiles.get(k); if (!t) { t = new Image(); t.crossOrigin = 'anonymous'; t.onerror = () => { t.onerror = null; t.src = SOURCES.delta.replace('{z}', z).replace('{y}', y).replace('{x}', ((x % n) + n) % n); }; t.src = SOURCES.image.url.replace('{z}/{x}/{y}', k); tiles.set(k, t); if (tiles.size > 260) tiles.delete(tiles.keys().next().value); } return t.complete && t.naturalWidth ? t : null; }
const merc = (lat, lon) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * DEG)) / Math.PI) / 2];
/** Draw the map centred on lat, lon. zoom is fractional, up is the heading at the top in radians. Returns place -> [x, y]. */
export function drawMap(g, { lat, lon, zoom, w, h, up = 0, dim = .42, cx = w / 2, cy = h / 2 }) {
  const z = clamp(Math.round(zoom - .3), 2, 12), s = 512 * 2 ** zoom, t = 512 * 2 ** (zoom - z), [mx, my] = merc(lat, lon), R = Math.hypot(w, h) * .75; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = '#16222b'; g.fillRect(0, 0, w, h); g.translate(cx, cy); g.rotate(-up);
  for (let y = Math.floor((my * s - R) / t); y <= (my * s + R) / t; y++) for (let x = Math.floor((mx * s - R) / t); x <= (mx * s + R) / t; x++) { let zz = z, X = x, Y = y, sx = 0, sy = 0, q = 512, im = tile(z, x, y); while (!im && zz > 2) { q /= 2; sx = sx / 2 + (X & 1) * 256; sy = sy / 2 + (Y & 1) * 256; X >>= 1; Y >>= 1; zz--; im = zz >= z - 3 ? tile(zz, X, Y) : null; if (zz < z - 3) break; } const e = im ? im.naturalWidth / 512 : 1; if (im) g.drawImage(im, sx * e, sy * e, q * e, q * e, x * t - mx * s, y * t - my * s, t + .6, t + .6); }
  g.restore(); g.fillStyle = `rgba(8,12,15,${dim})`; g.fillRect(0, 0, w, h);
  const c = Math.cos(-up), n = Math.sin(-up); return (a, b) => { const [x, y] = merc(a, b), dx = (x - mx) * s, dy = (y - my) * s; return [cx + dx * c - dy * n, cy + dx * n + dy * c]; };
}
export function jetMark(g, x, y, a, r = 9, col = '#eef2f0') { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, -r * 1.35); g.lineTo(r * .32, -r * .1); g.lineTo(r, r * .62); g.lineTo(r * .3, r * .52); g.lineTo(0, r); g.lineTo(-r * .3, r * .52); g.lineTo(-r, r * .62); g.lineTo(-r * .32, -r * .1); g.closePath(); g.fill(); g.restore(); }
