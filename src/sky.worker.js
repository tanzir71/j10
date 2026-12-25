// Unpacks the sky tables and the waves away from the main thread. Used once at the start, then closed.
import { FloatType, HalfFloatType } from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const JOBS = {
  /** One of the four sky tables: numbers, ready for the graphics card. */
  async table({ url, half }) { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); const t = new EXRLoader().setDataType(half ? HalfFloatType : FloatType).parse(await r.arrayBuffer()); return { data: t.data, width: t.width, height: t.height, format: t.format }; },
  /** The two baked sheets of waves become one stack of 64 small pictures, so every size of wave has proper distance filtering. */
  async sea({ urls }) {
    const n = 256, out = new Uint8Array(n * n * 4 * 64).fill(255);
    await Promise.all(urls.map(async (u, s) => {
      const b = await createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(2048, 3072), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, 2048, 3072).data;
      for (let f = 0; f < 32; f++) { const X = (f % 8) * n, Y = (f >> 3) * n; for (let y = 0; y < n; y++) for (let x = 0, o = ((s * 32 + f) * n + y) * n * 4; x < n; x++, o += 4) for (let k = 0; k < 3; k++) out[o + k] = d[((k * 1024 + Y + y) * 2048 + X + x) * 4]; }
    }));
    return { data: out };
  },
};
self.onmessage = async ({ data: { id, job, args } }) => { try { const out = await JOBS[job](args); self.postMessage({ id, out }, [out.data.buffer]); } catch (e) { self.postMessage({ id, error: e.message || String(e) }); } };
