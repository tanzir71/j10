// Which parts of a height tile are rivers and lakes. Water is dead flat, wide, and nothing beside it lies lower. No three.js in here.
/** h: metres, north row first, n x n. mpp: metres per grid step. Returns two soft 0 to 1 masks: sure is a river or a big lake, maybe is a small flat patch that still has to look like water. Sea level itself is left out: the sea looks after that. */
export function flatWater(h, n, mpp) {
  const id = new Int32Array(n * n), sure = new Float32Array(n * n), maybe = new Float32Array(n * n), big = 1.1e6 / (mpp * mpp), long = 2600 / mpp, stack = new Int32Array(n * n), least = Math.max(40, 9e4 / (mpp * mpp)); let next = 0, any = false;
  for (let s = 0; s < h.length; s++) {
    if (id[s] || h[s] < .15) continue; const me = ++next, v = h[s]; let top = 0, x0 = n, x1 = 0, y0 = n, y1 = 0, area = 0, low = 0, high = 0, solid = 0; const from = []; stack[top++] = s; id[s] = me;
    while (top) {
      const c = stack[--top], x = c % n, y = (c / n) | 0; area++; from.push(c); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; let same = 0;
      for (let k = 0; k < 4; k++) { const nx = x + (k === 0) - (k === 1), ny = y + (k === 2) - (k === 3); if (nx < 0 || ny < 0 || nx >= n || ny >= n) { same++; continue; } const q = ny * n + nx, d = h[q] - v; if (Math.abs(d) < .012) { same++; if (!id[q]) { id[q] = me; stack[top++] = q; } } else if (d < 0) low++; else high++; }
      if (same === 4) solid++;
    }
    if (area < least || low > .07 * (low + high) || solid < area * .62) continue; any = true; const out = area > big || Math.hypot(x1 - x0, y1 - y0) > long ? sure : maybe; for (const c of from) out[c] = 1;
  }
  return any ? { sure: blur(sure, n, 1), maybe: blur(maybe, n, 1) } : null;
}
/** Water in one 512 picture, 0 to 1 per pixel. m: flatWater of the height tile it lies in. qx, qy, k: where the picture starts in that tile and how many height steps one pixel covers. */
export function waterIn(rgba, m, qx, qy, k) {
  const n = 512, s = 128, L = new Float32Array(s * s), G = new Float32Array(s * s), o = new Float32Array(n * n); if (!m) return o;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { let a = 0, b = 0, c = 0; for (const q of [0, 2, 1024, 1026]) { const p = (j * 4 * n + i * 4 + q) * 4; a += rgba[p]; b += rgba[p + 1]; c += rgba[p + 2]; } const l = (.3 * a + .59 * b + .11 * c) / 4; L[j * s + i] = l; G[j * s + i] = (b - (a + c) / 2) / 4 / Math.max(l, 1); }
  const far = blur(L, s, 9), l = blur(L, s, 1, 1), g = blur(G, s, 1, 1), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = Math.max(0, qx + (i + .5) * k - .5), v = Math.max(0, qy + (j + .5) * k - .5), i0 = Math.min(510, u | 0), j0 = Math.min(510, v | 0), f = Math.min(1, u - i0), e = Math.min(1, v - j0), p = j0 * 512 + i0, at = (a) => (a[p] * (1 - f) + a[p + 1] * f) * (1 - e) + (a[p + 512] * (1 - f) + a[p + 513] * f) * e; let w = at(m.sure); if (w < 1) { const q = at(m.maybe); if (q > 0) { const c = (j >> 2) * s + (i >> 2); w = Math.max(w, q * sm(.94, .80, l[c] / Math.max(far[c], 1)) * sm(.30, .24, g[c])); } } o[j * n + i] = w; }
  return o;
}
/** Box average over (2r+1) squared, done twice, so it is close to a soft round one. */
export function blur(a, n, r, times = 2) {
  let s = Float32Array.from(a), t = new Float32Array(a.length); const w = 1 / (2 * r + 1);
  for (let k = 0; k < times; k++) {
    for (let y = 0; y < n; y++) { let sum = 0; const o = y * n; for (let i = -r; i <= r; i++) sum += s[o + Math.min(n - 1, Math.max(0, i))]; for (let x = 0; x < n; x++) { t[o + x] = sum * w; sum += s[o + Math.min(n - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < n; x++) { let sum = 0; for (let i = -r; i <= r; i++) sum += t[Math.min(n - 1, Math.max(0, i)) * n + x]; for (let y = 0; y < n; y++) { s[y * n + x] = sum * w; sum += t[Math.min(n - 1, y + r + 1) * n + x] - t[Math.max(0, y - r) * n + x]; } }
  }
  return s;
}
