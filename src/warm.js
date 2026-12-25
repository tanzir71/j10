// Getting ready without a stall: sky tables come from a worker, and shaders are compiled side by side in the graphics driver while the start screen is already moving.
import * as THREE from 'three';
const full = (p) => new URL(p, document.baseURI).href;

/** The tables behind the sky and the waves on the sea. */
export async function loadSky(renderer, dir) {
  const half = !renderer.extensions.has('OES_texture_float_linear'), wait = new Map(), workers = [0, 1].map(() => new Worker(new URL('./sky.worker.js', import.meta.url), { type: 'module' })); let n = 0;
  for (const w of workers) { w.onmessage = ({ data }) => { const q = wait.get(data.id); wait.delete(data.id); if (data.error) q.bad(new Error(data.error)); else q.ok(data.out); }; w.onerror = (e) => { for (const q of wait.values()) q.bad(new Error(e.message || 'sky worker')); wait.clear(); }; }
  const ask = (job, args) => new Promise((ok, bad) => { const id = ++n; wait.set(id, { ok, bad }); workers[id % 2].postMessage({ id, job, args }); });
  const table = async (name, d) => { const t = await ask('table', { url: full(`${dir}${name}.exr`), half }), x = d ? new THREE.Data3DTexture(t.data, 256, 128, 32) : new THREE.DataTexture(t.data, t.width, t.height); x.type = half ? THREE.HalfFloatType : THREE.FloatType; x.format = t.format; x.minFilter = x.magFilter = THREE.LinearFilter; x.colorSpace = THREE.LinearSRGBColorSpace; x.needsUpdate = true; return x; };
  const sea = async () => { const [info, s] = await Promise.all([fetch(`${dir}sea.json`).then((r) => r.json()), ask('sea', { urls: [full(`${dir}sea_far.webp`), full(`${dir}sea_near.webp`)] })]), t = new THREE.DataArrayTexture(s.data, 256, 256, 64); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return { t, smax: [info.far.smax, info.near.smax] }; };
  try { const [transmittanceTexture, irradianceTexture, scatteringTexture, higherOrderScatteringTexture, waves] = await Promise.all([table('transmittance'), table('irradiance'), table('scattering', 1), table('higher_order_scattering', 1), sea()]); return { lut: { transmittanceTexture, irradianceTexture, scatteringTexture, higherOrderScatteringTexture }, waves }; } finally { workers.forEach((w) => w.terminate()); }
}
/** Run a few frames (cloud shadows only happen on every second one) that draw nothing but note every shader they would have used, then wait until the driver has built them all. */
export async function warm(r, frame) {
  const real = r.render, todo = new Set(); const tell = (s, c) => s.traverse((o) => { for (const m of o.material ? [o.material].flat() : []) m.onBeforeRender(r, s, c, o.geometry, o, null); });      // some materials settle their switches only here
  try { r.render = tell; frame(); frame(); r.render = (s, c) => { tell(s, c); for (const m of r.compile(s, c)) todo.add(m); }; frame(); frame(); } finally { r.render = real; }
  while (todo.size) { for (const m of todo) { const p = r.properties.get(m).currentProgram; if (!p || p.isReady()) todo.delete(m); } if (todo.size) await new Promise((ok) => setTimeout(ok, 16)); }
}
