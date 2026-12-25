// The Earth outside: real terrain, imagery, sea, haze, clouds and runways. Everything is in true Earth-centred metres.
import * as THREE from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import { TerrariumMeshPlugin, XYZTilesOverlay } from '3d-tiles-renderer/plugins';
import { EffectComposer, EffectPass, Pass, RenderPass } from 'postprocessing';
import { Film } from './film.js';
import { AerialPerspectiveEffect, getSunDirectionECEF, PrecomputedTexturesLoader } from '@takram/three-atmosphere';
import { CloudsEffect, CLOUD_SHAPE_TEXTURE_SIZE, CLOUD_SHAPE_DETAIL_TEXTURE_SIZE } from '@takram/three-clouds';
import { DataTextureLoader, Ellipsoid, Geodetic, parseUint8Array, STBNLoader } from '@takram/three-geospatial';
import { RUNWAYS, bearing, offset } from './places.js';

export const SOURCES = {                                  // swap a line here if a host ever goes away
  height: { url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', tileDimension: 512, maxZoom: 12 },
  heightBackup: { url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', tileDimension: 256, maxZoom: 13 },
  image: { url: 'https://tiles.mapterhorn.com/imagery/{z}/{x}/{y}.webp', tileDimension: 512, levels: 14 },
  delta: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',       // 2016 only: later years are not free to use
};
const DELTA = { w: 87.9, e: 92.75, s: 20.4, n: 26.75, soft: .5 };         // Bangladesh, where the 2016 mosaic is cleaner
const D = Math.PI / 180, SKY = `${import.meta.env.BASE_URL}sky/`;
const lonOf = (x, z) => (x / 2 ** z) * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) / D;
const tileOf = (lat, lon, z) => [((lon + 180) / 360) * 2 ** z, ((1 - Math.asinh(Math.tan(lat * D)) / Math.PI) / 2) * 2 ** z];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bitmap = async (r) => createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const canvas = (w, h) => { const c = new OffscreenCanvas(w, h); return [c, c.getContext('2d', { willReadFrequently: true })]; };

// ---- imagery: Mapterhorn everywhere, blended into a hand-graded 2016 mosaic over Bangladesh
class Imagery extends XYZTilesOverlay {
  _init() { return super._init().then(() => { const s = this.imageSource, plain = s.fetchItem.bind(s); s.fetchItem = (t, signal) => (this._delta(...t) ? this._mix(s, t, signal, plain) : plain(t, signal)).catch((e) => { if (e.name === 'AbortError' || signal?.aborted) throw e; return this._backup(t, signal); }); }); }
  /** Mapterhorn is down: the 2016 mosaic everywhere. Coarser snow, but never a blank Earth. */
  async _backup([x, y, z], signal) {
    const [c, g] = canvas(512, 512); await Promise.all([0, 1, 2, 3].map(async (i) => { const m = await fetch(SOURCES.delta.replace('{z}', z + 1).replace('{y}', 2 * y + (i >> 1)).replace('{x}', 2 * x + (i & 1)), { signal }).then(bitmap).catch(() => null); if (!m) return; g.drawImage(m, (i & 1) * 256, (i >> 1) * 256, 256, 256); m.close(); }));
    const tex = new THREE.Texture(await createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' })); tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; return tex;
  }
  _delta(x, y, z) { return z >= 6 && z <= 13 && lonOf(x + 1, z) > DELTA.w && lonOf(x, z) < DELTA.e && latOf(y, z) > DELTA.s && latOf(y + 1, z) < DELTA.n; }
  async _mix(s, t, signal, plain) {
    const [x, y, z] = t, n = 512, [c, g] = canvas(n, n), [c2, g2] = canvas(n, n);
    try {
      const get = (u) => this.fetch(u, { signal }).then(bitmap), jobs = [get(s.getUrl(x, y, z)).then((b) => { g.drawImage(b, 0, 0, n, n); b.close(); })];
      for (let i = 0; i < 4; i++) { const a = i & 1, b = i >> 1; jobs.push(get(SOURCES.delta.replace('{z}', z + 1).replace('{y}', 2 * y + b).replace('{x}', 2 * x + a)).then((m) => { g2.drawImage(m, a * 256, b * 256, 256, 256); m.close(); })); }
      await Promise.all(jobs);
    } catch (e) { if (e.name === 'AbortError') throw e; return plain(t, signal); }
    const A = g.getImageData(0, 0, n, n), B = g2.getImageData(0, 0, n, n), a = A.data, b = B.data, fx = new Float32Array(n);
    for (let i = 0; i < n; i++) { const lon = lonOf(x + i / n, z); fx[i] = smooth(DELTA.w, DELTA.w + DELTA.soft, lon) * (1 - smooth(DELTA.e - DELTA.soft, DELTA.e, lon)); }
    for (let j = 0, k = 0; j < n; j++) {
      const lat = latOf(y + j / n, z), fy = smooth(DELTA.s, DELTA.s + DELTA.soft, lat) * (1 - smooth(DELTA.n - DELTA.soft, DELTA.n, lat));
      for (let i = 0; i < n; i++, k += 4) { const f = fx[i] * fy; if (f > 0) for (let q = 0; q < 3; q++) a[k + q] += (GRADE[q][b[k + q]] - a[k + q]) * f; }
    }
    g.putImageData(A, 0, 0);
    const image = await createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }), tex = new THREE.Texture(image);
    tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; return tex;
  }
}
const GRADE = [[24, 168, 176], [40, 164, 184], [38, 158, 164]].map(([lo, hi, top]) => Uint8Array.from({ length: 256 }, (_, v) => 10 + top * Math.min(1, Math.max(0, (v - lo) / (hi - lo))) ** .95));   // takes the blue haze out

// ---- terrain: heights with flat runways, real sea level, and our own ground material
class Terrain extends TerrariumMeshPlugin {
  async loadRootTileset() {
    const root = await super.loadRootTileset(), fetchData = this._source.fetchData, [c, g] = canvas(8, 8); g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, 8, 8);
    const src = this._source, plain = src.fetchItem.bind(src), n = this.tileDimension;
    const flatSea = async () => { const [k, x] = canvas(n, n); x.fillStyle = 'rgb(128,0,0)'; x.fillRect(0, 0, n, n); return (await k.convertToBlob()).arrayBuffer(); }; let sea;
    const backup = async (u, signal) => {                  // Mapterhorn is down: four AWS tiles make one of ours, sea floor lifted to zero
      const [z, x, y] = u.match(/(\d+)\/(\d+)\/(\d+)\.\w+$/).slice(1).map(Number), [k, q] = canvas(n, n), h = n / 2; q.fillStyle = 'rgb(128,0,0)'; q.fillRect(0, 0, n, n); await Promise.all([0, 1, 2, 3].map(async (i) => { const b = await fetch(SOURCES.heightBackup.url.replace('{z}', z + 1).replace('{x}', 2 * x + (i & 1)).replace('{y}', 2 * y + (i >> 1)), { signal }).then(bitmap).catch(() => null); if (!b) return; q.drawImage(b, (i & 1) * h, (i >> 1) * h, h, h); b.close(); }));
      const im = q.getImageData(0, 0, n, n), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) { d[i] = 128; d[i + 1] = d[i + 2] = 0; } q.putImageData(im, 0, 0); return new Response(await (await k.convertToBlob()).arrayBuffer(), { headers: { 'content-type': 'image/png' } });
    };
    src.fetchData = async (u, o) => { let r; try { r = await fetchData(u, o); } catch (e) { if (e.name === 'AbortError' || o?.signal?.aborted) throw e; } if (!r || r.status >= 500 || r.status === 403 || r.status === 429) return backup(u, o?.signal); if (r.status !== 404) return r; sea ??= await flatSea(); return new Response(sea.slice(0), { headers: { 'content-type': 'image/png' } }); };   // open sea has no tile
    src.fetchItem = async (t, signal) => { const tex = await plain(t, signal), [x, y, z] = t; return z < 8 ? tex : flatten(tex, x, y, z, n); };
    return root;
  }
  _createTerrainMesh(tile, subview) { const m = super._createTerrainMesh(tile, subview); m.material.dispose(); m.material = new Ground(); return m; }
}
async function flatten(tex, x, y, z, n) {                 // press the ground level under each runway and ease it back over 400 m
  const near = RUNWAYS.filter((r) => { const a = tileOf(...r.le, z), b = tileOf(...r.he, z), p = 900 / (40075016 * Math.cos(r.le[0] * D) / 2 ** z); return Math.max(a[0], b[0]) + p > x && Math.min(a[0], b[0]) - p < x + 1 && Math.max(a[1], b[1]) + p > y && Math.min(a[1], b[1]) - p < y + 1; });
  if (!near.length) return tex;
  const [c, g] = canvas(n, n); g.setTransform(1, 0, 0, -1, 0, n); g.drawImage(tex.image, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); const im = g.getImageData(0, 0, n, n), d = im.data;
  for (const r of near) {
    const mpp = 40075016 * Math.cos(r.le[0] * D) / 2 ** z / n, a = tileOf(...r.le, z).map((v, i) => (v - [x, y][i]) * n), b = tileOf(...r.he, z).map((v, i) => (v - [x, y][i]) * n), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const px = i + .5 - a[0], py = j + .5 - a[1], t = px * ux + py * uy, s = Math.abs(px * uy - py * ux) * mpp, o = Math.max(0, -t, t - L) * mpp, f = 1 - smooth(200, 600, Math.hypot(Math.max(0, s - 60), o)); if (f <= 0) continue;
      const k = 4 * (j * n + i), h = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768, v = h + (r.elev - h) * f + 32768; d[k] = v >> 8; d[k + 1] = v & 255; d[k + 2] = (v - Math.floor(v)) * 255;
    }
  }
  g.putImageData(im, 0, 0); tex.image.close?.(); const out = new THREE.Texture(await createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' })); out.needsUpdate = true; return out;
}
const shared = { uTime: { value: 0 } };
class Ground extends THREE.MeshBasicMaterial {            // colour only: light, relief and water come later from the surface pass and the haze effect
  constructor() {
    super(); this.displacementMap = null; this.displacementScale = 1; this.displacementBias = 0;
    this.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { displacementMap: { value: null }, displacementScale: { value: 1 }, displacementBias: { value: 0 }, displacementMapTransform: { value: new THREE.Matrix3() } });
      s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nuniform sampler2D displacementMap; uniform float displacementScale; varying float vH; varying vec3 vGrid;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = texture2D(displacementMap, uv).x * displacementScale; transformed += normalize(normal) * vH; vGrid = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        varying float vH; varying vec3 vGrid;
        float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        float px = length(fwidth(vGrid));                                   // metres per screen pixel: fades the close-up grain in below the imagery's 9 m
        float g1 = (n3(vGrid / 7.) - .5) * (1. - smoothstep(2., 6., px)) + (n3(vGrid / 23.) - .5) * (1. - smoothstep(6., 18., px)) + (n3(vGrid / 90.) - .5) * .6 * (1. - smoothstep(25., 70., px));
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .80) * (1. + g1 * .55);       // the mosaic is a little too colourful`);
    };
  }
}
// ---- surface pass: view-space normals with terrain relief, alpha 0 where there is sea
const BUMP = `
  uniform sampler2D bumpMap; uniform float bumpScale;
  vec2 dHdxy_fwd() { vec2 x = dFdx(vBumpMapUv), y = dFdy(vBumpMapUv), t = 1. / vec2(textureSize(bumpMap, 0));
    float u = (texture2D(bumpMap, vBumpMapUv + vec2(t.x, 0.)).x - texture2D(bumpMap, vBumpMapUv - vec2(t.x, 0.)).x) / (2. * t.x), v = (texture2D(bumpMap, vBumpMapUv + vec2(0., t.y)).x - texture2D(bumpMap, vBumpMapUv - vec2(0., t.y)).x) / (2. * t.y);
    return bumpScale * vec2(u * x.x + v * x.y, u * y.x + v * y.y); }
  vec3 perturbNormalArb(vec3 p, vec3 n, vec2 d, float face) { vec3 a = dFdx(p), b = dFdy(p), r1 = cross(b, n), r2 = cross(n, a); float k = dot(a, r1) * face;
    if (abs(k) < 1e-3 * length(a) * length(b)) return n; return normalize(abs(k) * n - sign(k) * (d.x * r1 + d.y * r2)); }`;
const reliefProgram = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <bumpmap_pars_fragment>', `#ifdef USE_BUMPMAP\n${BUMP}\n#endif`).replace(/}\s*$/, `
  #ifdef USE_BUMPMAP
    gl_FragColor.a = smoothstep(.15, .9, texture2D(bumpMap, vBumpMapUv).x);
  #else
    gl_FragColor.a = 1.;
  #endif\n}`); };
class SurfacePass extends Pass {
  constructor(scene, camera) { super('Surface'); this.scene_ = scene; this.camera_ = camera; this.needsSwap = false; this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.clear = new THREE.Color(0, 0, 0); this.old = new THREE.Color(); }
  setSize(w, h) { this.target.setSize(w, h); }
  render(r) {
    const swap = [], hidden = []; this.scene_.traverse((m) => { if (!m.isMesh || !m.visible) return; if (m.userData.colourOnly) { hidden.push(m); m.visible = false; return; } let n = m.userData.relief; if (!n) { n = m.userData.relief = new THREE.MeshNormalMaterial({ blending: THREE.NoBlending }); n.onBeforeCompile = reliefProgram; }
      const h = m.material.displacementMap; if (h && n.bumpMap !== h) { n.displacementMap = n.bumpMap = h; n.needsUpdate = true; } if (h) n.displacementScale = n.bumpScale = m.material.displacementScale; swap.push([m, m.material]); m.material = n; });
    const a = r.getClearAlpha(); r.getClearColor(this.old); r.setClearColor(this.clear, 1); r.setRenderTarget(this.target); r.clear(true, true, false); r.render(this.scene_, this.camera_); r.setClearColor(this.old, a);
    for (const [m, q] of swap) m.material = q; for (const m of hidden) m.visible = true;
  }
}
// ---- light, haze, sea and rain, done together in one full-screen step so they cannot disagree
const AIR = `uniform float uClear; uniform float uTime; uniform float uRain; uniform float uMurk; uniform vec3 uE; uniform vec3 uN; uniform vec2 uO; uniform vec3 uWind;
  float wh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float wn(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3. - 2. * g); return mix(mix(wh(i), wh(i + vec2(1, 0)), g.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), g.x), g.y); }
  // the warm step: blue melts into cream towards the sun and stays a soft blue behind you. In rain, colour goes and the sky dims
  vec3 mood(vec3 c, vec3 ray, float glow) {
    vec3 up = normalize(vCameraPosition), a = normalize(ray - up * dot(ray, up) * .65), b = normalize(sunDirection - up * dot(sunDirection, up) * .65); float l = dot(c, vec3(.21, .72, .07)), n = .5 + .5 * dot(a, b); n *= n;
    float bl = clamp((c.b - c.r) / max(c.b, 1e-4), 0., 1.); vec3 w = mix(c, l * vec3(1.02, 1., .94), mix(.14, .74, n) * (1. - .85 * smoothstep(.10, .60, dot(ray, up))) * smoothstep(0., .45, bl)) * mix(vec3(1.16, 1.09, .98), vec3(1.14, 1., .77), n); float s = max(0., dot(ray, sunDirection)); w += glow * vec3(1., .82, .54) * (pow(s, 7.) * .20 + pow(s, 36.) * .40) * .11;
    return mix(w, mix(vec3(l), c, .42) * .62, uRain); }
  float gustAt(vec2 p) { vec2 q = p - uWind.xy * uTime * .8; float g = .5 + .5 * (.50 * sin(dot(q, vec2(.047, .021)) + .7) + .30 * sin(dot(q, vec2(-.031, .079)) + 2.1) + .20 * sin(dot(q, vec2(.113, -.067)) + 4.4)); return .15 + .85 * g * g; }      // same as weather.js: change both
  uniform sampler2DArray uSea; uniform vec2 uSmax;
  // one layer of baked waves: turned to run with the wind, two frames mixed, slopes added to sl and their squares to sq
  void sheet(vec2 q, float first, float size, float loop, vec2 turn, float amt, inout vec2 sl, inout float sq) {
    vec2 wd = normalize(uWind.xy + 1e-4), t = vec2(wd.x * turn.x - wd.y * turn.y, wd.x * turn.y + wd.y * turn.x), p = vec2(dot(q, t), dot(q, vec2(-t.y, t.x))) / size; float f = fract(uTime / loop) * 32., i = floor(f), m = first > 0. ? uSmax.y : uSmax.x;
    vec3 a = mix(texture(uSea, vec3(p, first + i)).rgb, texture(uSea, vec3(p, first + mod(i + 1., 32.))).rgb, f - i); vec2 s = (a.xy * 2. - 1.) * m * amt; sl += t * s.x + vec2(-t.y, t.x) * s.y; sq += a.z * m * m * amt * amt; }
  vec3 sea(vec3 p, vec2 q, vec3 up, vec3 ray, vec3 tint, float d, float sunT, vec3 sunI, vec3 skyI) {
    float gu = gustAt(q), U = uWind.z * (.55 + .7 * gu) + 1., mss = (.003 + .00512 * U) * (1. + uRain * .8), cv = max(-dot(ray, up), .03); vec2 sl = vec2(0.); float raw = 0., lost;
    sheet(q, 0., 420., 24., vec2(1., 0.), .75, sl, raw); sheet(q + 911., 0., 1290., 42., vec2(.921, .389), .62, sl, raw); sheet(q, 32., 40., 8., vec2(.985, -.174), .80, sl, raw); sheet(q + 57., 32., 12.7, 4.5, vec2(.766, .643), .60, sl, raw);
    float g_ = sqrt(mss / .0235); sl *= g_; lost = max(0., raw * g_ * g_ - dot(sl, sl));                       // detail too small to see becomes roughness, so far water turns to sheen and the sun stretches into a path
    float s2 = .0035 + lost * .9; vec3 N = normalize(up - (uE * sl.x + uN * sl.y)), R = reflect(ray, N); R = normalize(R + up * (.05 + sqrt(s2) * .6 + max(0., .02 - dot(R, up)))); float c = clamp(-dot(ray, N), 0., 1.), F = .02 + .55 * pow(1. - c, 5.); vec3 t, col = mood(GetSkyRadiance(p, R, 0., sunDirection, t), R, 0.); float path = pow(max(0., dot(normalize(ray - up * dot(ray, up)), normalize(sunDirection - up * dot(sunDirection, up)))), 6.); col *= mix(vec3(.80, .98, 1.16), vec3(1.), max(path, uRain));      // keep it blue except in the path to the sun
    vec3 h = normalize(sunDirection - ray); float ct = max(dot(h, N), 1e-3), tt = (1. - ct * ct) / (ct * ct), gl = min(exp(-tt / s2) / (3.1416 * s2 * ct * ct * ct * ct) * (.02 + .98 * pow(1. - max(dot(h, -ray), 0.), 5.)) / (4. * max(cv, .08)), 26.);
    float crest = smoothstep(.17, .34, dot(sl, sl) * 2.2 + (wn(q / 5.) - .5) * .12) * smoothstep(.30, .85, gu * .75 + wn(q / 260.) * .35) * smoothstep(3., 12., U) * (1. - smoothstep(500., 4500., d)), lace = .25 + .75 * smoothstep(.35, .7, wn(q / 1.1 + uTime * .1) * .6 + wn(q / .37) * .4);
    float ring = 0.; if (uRain > .3 && d < 220.) { vec2 g = q * .9, id = floor(g), f = fract(g) - .5 - (vec2(wh(id), wh(id + 9.)) - .5) * .5; float ph = fract(uTime * 1.3 + wh(id + 3.) * 7.), r = length(f); ring = smoothstep(.05, 0., abs(r - ph * .42)) * (1. - ph) * (1. - smoothstep(60., 220., d)); }
    vec3 deep = mix(vec3(.013, .046, .062), tint * vec3(.60, .86, .95), .36) * mix(1., .8, gu) * RECIPROCAL_PI, w = mix(deep * (sunI * .8 + skyI * .75), col, F) + gl * sunI * .34 + ring * skyI * .05; return mix(w, vec3(.60, .65, .66) * (sunI + skyI) * RECIPROCAL_PI, clamp(crest * lace, 0., .8)); }
`;
class Air extends AerialPerspectiveEffect {
  constructor(camera) {
    super(camera, { sky: true, sunLight: true, skyLight: true });
    for (const [k, v] of Object.entries({ uClear: .3, uRain: 0, uMurk: 0, uE: new THREE.Vector3(1, 0, 0), uN: new THREE.Vector3(0, 1, 0), uO: new THREE.Vector2(), uWind: new THREE.Vector3(3, 0, 3), uSea: null, uSmax: new THREE.Vector2(.3, .5) })) this.uniforms.set(k, new THREE.Uniform(v)); this.uniforms.set('uTime', shared.uTime);
    let f = this.getFragmentShader(); const must = (a, b) => { if (!f.includes(a)) throw new Error('haze shader changed: ' + a.slice(0, 50)); f = f.replaceAll(a, b); };
    must('vec3 readNormal(', AIR + 'vec3 readNormal(');
    must('return diffuse * (sunIrradiance + skyIrradiance);', 'return diffuse * (sunIrradiance * mix(vec3(1.16, 1., .76), vec3(.06), uRain) + mix(skyIrradiance, vec3(dot(skyIrradiance, vec3(.3, .6, .1))) * 1.25, uRain));');      // afternoon sun, or 6% of it
    must('radiance = radiance + inscatter;', 'radiance = radiance + mood(inscatter, normalize(positionECEF - vCameraPosition), 0.) * mix(.92, 1., uRain);');
    must('    outputColor.a = 1.0;\n    #else // SKY', '    outputColor.rgb = mood(outputColor.rgb, rayDirection, 1.) * mix(.90, 1., uRain); outputColor.a = 1.0;\n    #else // SKY');
    must('outputColor.rgb = outputColor.rgb * (1.0 - overlay.a) + overlay.rgb;', 'outputColor.rgb = outputColor.rgb * (1.0 - overlay.a) + mood(overlay.rgb, normalize(vRayDirection), 0.) * mix(vec3(1.05, 1., .92), vec3(1.25), uRain); if (uMurk > 0.) outputColor.rgb = mix(outputColor.rgb, vec3(.052, .055, .058) * 1.4, uMurk);');
    must('    outputColor = overlay;\n', '    outputColor = vec4(mix(mood(overlay.rgb, normalize(vRayDirection), 0.) * mix(vec3(1.05, 1., .92), vec3(1.25), uRain), vec3(.052, .055, .058) * 1.4, uMurk), 1.);\n');
    must('#if defined(TRANSMITTANCE) || defined(INSCATTER)\n  applyTransmittanceInscatter(positionECEF, shadowLength, radiance);', `float land = texture(normalBuffer, uv).a, dv = length(viewPosition); vec3 up_ = normalize(positionECEF), skI, suI = GetSunAndSkyIrradiance(positionECEF, up_, sunDirection, skI) * sunTransmittance * mix(vec3(1.16, 1., .76), vec3(.06), uRain); skI = mix(skI, vec3(dot(skI, vec3(.3, .6, .1))) * 1.25, uRain);
      vec3 rel = (inverseViewMatrix * vec4(viewPosition, 0.)).xyz; vec2 q_ = uO + vec2(dot(rel, uE), dot(rel, uN));
      if (land < .99 && !degenerateNormal) { vec3 wat = sea(positionECEF, q_, up_, rayDirection, inputColor.rgb, dv, sunTransmittance, suI, skI); float surf = smoothstep(.08, .30, land) * (1. - smoothstep(.45, .85, land)) * smoothstep(.40, .78, wn(q_ / 13. + uTime * .12) * .55 + .45 * (.5 + .5 * sin(land * 24. - uTime * 1.2))) * (1. - smoothstep(7000., 18000., dv)); radiance = mix(mix(wat, radiance, land), vec3(.60, .65, .66) * (suI + skI) * RECIPROCAL_PI, surf * .85); }
      else if (uRain > 0.) { float pud = smoothstep(.45, .75, wn(q_ / 19.) * .6 + wn(q_ / 5.) * .4); radiance = radiance * mix(1., .62, uRain) + (skI * RECIPROCAL_PI) * uRain * (.03 + .5 * pow(1. - max(-dot(rayDirection, up_), 0.), 5.)) * (.35 + .65 * pud); }
      #if defined(TRANSMITTANCE) || defined(INSCATTER)
      applyTransmittanceInscatter(mix(positionECEF, vCameraPosition, uClear), shadowLength, radiance);
      if (uRain > 0.) { vec3 t_, uu = normalize(vCameraPosition), hz = normalize(rayDirection - uu * (dot(rayDirection, uu) - .04)); radiance = mix(radiance, mood(GetSkyRadiance(vCameraPosition, hz, 0., sunDirection, t_), hz, 0.) * 1.15, uRain * (1. - exp(-dv / 6500.))); }`);
    this.setFragmentShader(f);
  }
}

export class World {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 2, 1.2e6); this.sun = new THREE.Vector3(1, 0, 0); this.lat = 23.8; this.lon = 90.4; this.h = 1000; this.quality = 'low'; this.ready = false; this.rain = 0; this.wet = 0; this.local = [0, 0];
    const overlay = new Imagery(SOURCES.image);
    this.ground = new Terrain({ ...SOURCES.height, overlay, applyOverlayTexture: true, unlit: true });
    this.tiles = new TilesRenderer(); this.tiles.registerPlugin(this.ground); this.tiles.errorTarget = 2; this.tiles.setCamera(this.camera); this.scene.add(this.tiles.group);
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.surface = new SurfacePass(this.scene, this.camera); this.air = new Air(this.camera); this.air.normalBuffer = this.surface.target.texture;
    this.composer.addPass(new RenderPass(this.scene, this.camera)); this.composer.addPass(this.surface);
    this.main = new EffectPass(this.camera, this.air); this.composer.addPass(this.main); this.film = new Film(this.composer, this.camera);
    this.loaded = new Promise((ok, bad) => { this.lut = new PrecomputedTexturesLoader().setType(renderer).load(SKY, (t) => { this.ready = true; ok(t); }, undefined, bad); }); Object.assign(this.air, this.lut);
    this.loaded = Promise.all([this.loaded, this.loadSea()]); for (const r of RUNWAYS) this.scene.add(runway(r));
  }
  /** Unpack the two baked sheets into one stack of 64 small pictures, so every size of wave has proper distance filtering. */
  async loadSea() {
    const info = await (await fetch(SKY + 'sea.json')).json(), n = 256, out = new Uint8Array(n * n * 4 * 64).fill(255);
    await Promise.all(['far', 'near'].map(async (k, s) => { const b = await bitmap(await fetch(`${SKY}sea_${k}.webp`)), [, g] = canvas(2048, 3072); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, 2048, 3072).data; for (let f = 0; f < 32; f++) { const X = (f % 8) * n, Y = (f >> 3) * n; for (let y = 0; y < n; y++) for (let x = 0, o = ((s * 32 + f) * n + y) * n * 4; x < n; x++, o += 4) for (let c = 0; c < 3; c++) out[o + c] = d[((c * 1024 + Y + y) * 2048 + X + x) * 4]; } }));
    const t = new THREE.DataArrayTexture(out, n, n, 64); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; this.air.uniforms.get('uSea').value = t; this.air.uniforms.get('uSmax').value.set(info.far.smax, info.near.smax);
  }
  setClouds(q, coverage = .3) {                           // 'off', 'low', 'medium', 'high'
    if (q !== 'off' && !this.clouds) this.clouds = makeClouds(this.camera, this.air, this.lut);
    if (this.clouds) { this.clouds.coverage = coverage; if (q !== 'off') this.clouds.qualityPreset = q; this.clouds.sunDirection.copy(this.sun); }
    if (q !== this.quality || !this.main.on) { this.quality = q; const p = q === 'off' ? new EffectPass(this.camera, this.air) : new EffectPass(this.camera, this.clouds, this.air); p.on = 1; if (q === 'off') { this.air.overlay = this.air.shadow = this.air.shadowLength = null; } this.composer.removePass(this.main); this.composer.addPass(p, 2); this.main = p; }
  }
  /** The sun is placed for the picture: height and compass bearing in degrees, at the place the flight starts. See sunFor() in weather.js. */
  setSun(lat, lon, { az, el }) { const m = this.frameAt(lat, lon, 0), a = az * D, e = el * D; this.sun.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).transformDirection(m); this.air.sunDirection.copy(this.sun); if (this.clouds) this.clouds.sunDirection.copy(this.sun); }
  /** Each frame: where the eye is, the wind, and how wet it is here. Rain lives under the cloud. Climb through it, about 1,400 to 2,700 m, and the afternoon is still there on top. */
  setAir(lat, lon, h, wind) { const s = (a, b) => smooth(a, b, h), u = this.air.uniforms, m = this.frameAt(lat, lon, 0), e = m.elements; this.wet = this.rain * (1 - s(1500, 2700)); u.get('uRain').value = this.wet; u.get('uMurk').value = this.rain * s(900, 1500) * (1 - s(1900, 2700)) * .96; u.get('uE').value.set(e[0], e[1], e[2]); u.get('uN').value.set(-e[8], -e[9], -e[10]); this.local = [(lon * 111320 * Math.cos(lat * D)) % 40000, (lat * 110574) % 40000]; u.get('uO').value.set(...this.local); u.get('uWind').value.set(wind.x, -wind.z, wind.speed); }
  /** One number for the whole picture. Do not use renderer.toneMappingExposure: effect passes pick it up unreliably. */
  get exposure() { return this.film.exposure.uniforms.get('uE').value; } set exposure(v) { this.film.exposure.uniforms.get('uE').value = v; }
  setClear(v) { this.air.uniforms.get('uClear').value = v; }
  setSize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.composer.setSize(w, h); this.tiles.setResolutionFromRenderer(this.camera, this.r); }
  /** Place the eye. lat, lon in degrees, h in metres; frame receives the matrix from the jet's world axes (x east, y up, z south) to Earth-centred metres. */
  frameAt(lat, lon, h, m = new THREE.Matrix4()) {
    const p = new Geodetic(lon * D, lat * D, h).toECEF(), e = new THREE.Vector3(-Math.sin(lon * D), Math.cos(lon * D), 0), u = Ellipsoid.WGS84.getSurfaceNormal(p), s = new THREE.Vector3().crossVectors(e, u); return m.makeBasis(e, u, s).setPosition(p);
  }
  heightAt(lat, lon) { return this.ground.sampleCartographicElevation(lat * D, lon * D); }
  busy() { const s = this.tiles.stats; return s.downloading + s.parsing + (s.queued ?? 0); }
  render(dt) { shared.uTime.value += dt; this.tiles.update(); this.composer.render(dt); }
}
function makeClouds(camera, air, lut) {
  const c = new CloudsEffect(camera); c.localWeatherVelocity.set(.0008, .0002);  Object.assign(c, lut);
  c.events.addEventListener('change', (e) => { if (e.property === 'atmosphereOverlay') air.overlay = c.atmosphereOverlay; if (e.property === 'atmosphereShadow') air.shadow = c.atmosphereShadow; if (e.property === 'atmosphereShadowLength') air.shadowLength = c.atmosphereShadowLength; });
  const T = (t, mip) => { t.minFilter = mip ? THREE.LinearMipMapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (t.isData3DTexture) { t.wrapR = THREE.RepeatWrapping; t.format = THREE.RedFormat; } t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const cube = (n, f, set) => new DataTextureLoader(THREE.Data3DTexture, parseUint8Array, { width: n, height: n, depth: n }).load(SKY + f, (t) => set(T(t)));
  new THREE.TextureLoader().load(SKY + 'local_weather.png', (t) => (c.localWeatherTexture = T(t, 1))); new THREE.TextureLoader().load(SKY + 'turbulence.png', (t) => (c.turbulenceTexture = T(t, 1)));
  cube(CLOUD_SHAPE_TEXTURE_SIZE, 'shape.bin', (t) => (c.shapeTexture = t)); cube(CLOUD_SHAPE_DETAIL_TEXTURE_SIZE, 'shape_detail.bin', (t) => (c.shapeDetailTexture = t)); new STBNLoader().load(SKY + 'stbn.bin', (t) => { air.stbnTexture = t; c.stbnTexture = t; });
  return c;
}
// polygonOffset does nothing with logarithmic depth, so the strip tells the depth buffer it is 1% closer than it is
const nearer = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <logdepthbuf_fragment>', '#ifdef USE_LOGARITHMIC_DEPTH_BUFFER\ngl_FragDepth = log2(vFragDepth * .99) * logDepthBufFC * .5;\n#endif'); };
// ---- runways: one painted strip with shoulders, plus slope lights beside each touchdown point
function runway(r) {
  const g = new THREE.Group(), E = (a) => new Geodetic(a[1] * D, a[0] * D, r.elev).toECEF(), A = E(r.le), B = E(r.he), p = A.clone().add(B).multiplyScalar(.5), u = Ellipsoid.WGS84.getSurfaceNormal(p), f = B.clone().sub(A).normalize(); f.addScaledVector(u, -f.dot(u)).normalize();
  const rt = new THREE.Vector3().crossVectors(f, u); g.matrix.makeBasis(rt, f, u).setPosition(p); g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = true;       // x right, y along, z up
  const H = 4096, W = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), wid = r.wid + 15, sx = W / wid, sy = H / (r.len + 120), X = (m) => W / 2 + m * sx, Y = (m) => H - (m + 60) * sy, bar = (a, w, b, l) => x.fillRect(X(a), Y(b + l), w * sx, l * sy);
  x.fillStyle = '#5c5d59'; x.fillRect(0, 0, W, H); x.fillStyle = '#434543'; bar(-r.wid / 2, r.wid, 0, r.len); for (let i = 0; i < 900; i++) { const v = Math.random(); x.fillStyle = `rgba(${v > .5 ? '20,20,20' : '120,118,110'},.10)`; x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 8, 10 + Math.random() * 120); }
  x.fillStyle = 'rgba(16,16,16,.42)'; for (const y of [300, r.len - 700]) for (let i = 0; i < 26; i++) bar(-7 + (i % 2) * 9 + Math.random() * 4, .7, y + Math.random() * 180, 120 + Math.random() * 120);
  x.fillStyle = '#dedfd9'; for (const s of [-1, 1]) bar(s * (r.wid / 2 - .9) - .45, .9, 0, r.len); for (let y = 90; y < r.len - 90; y += 50) bar(-.45, .9, y, 30);
  for (const [o, dir] of [[0, 1], [r.len, -1]]) { const at = (a, w, b, l) => bar(a, w, dir > 0 ? o + b : o - b - l, l), k = r.wid / 2; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) at(s * (3 + i * (k - 5) / 6) - .9, 1.8, 6, 30); for (const s of [-1, 1]) { at(s * 11 - 3, 6, 300, 45); for (const q of [150, 450]) at(s * 11 - 2.7, 1.8, q, 22), at(s * 11 + .9, 1.8, q, 22); }
    x.save(); x.translate(X(0), Y(dir > 0 ? o + 58 : o - 58)); if (dir < 0) x.rotate(Math.PI); x.scale(sx, sy); x.font = 'bold 18px B612, sans-serif'; x.textAlign = 'center'; x.scale(1, 1.1); x.fillText(r.no[dir > 0 ? 0 : 1], 0, 7); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, r.len + 120, 1, 40), new THREE.MeshBasicMaterial({ map: t })); m.position.z = .12; m.material.onBeforeCompile = nearer; m.userData.relief = new THREE.MeshNormalMaterial({ blending: THREE.NoBlending }); m.userData.relief.onBeforeCompile = nearer; g.add(m);
  g.userData.papi = []; const box = new THREE.BoxGeometry(1.6, .8, .8);
  for (const [o, dir] of [[300, 1], [r.len - 300, -1]]) for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: '#fff' })); b.position.set(-dir * (r.wid / 2 + 15 + i * 9), o - r.len / 2, 1); b.userData.papi = { o, dir, limit: [3.5, 3.17, 2.83, 2.5][i] }; g.add(b); g.userData.papi.push(b); }
  g.userData.r = r; g.traverse((q) => { q.frustumCulled = false; }); return g;
}
const _v = new THREE.Vector3(), _i = new THREE.Matrix4();
/** Four lights per end: white above its own angle, red below. Two of each is a 3 degree slope. */
export function slopeLights(world) {
  for (const g of world.scene.children) if (g.userData.papi) { _v.copy(world.camera.position).applyMatrix4(_i.copy(g.matrix).invert()); if (_v.length() > 2e4) continue; for (const b of g.userData.papi) { const { dir, limit } = b.userData.papi, along = (b.position.y - _v.y) * dir, a = Math.atan2(_v.z - 1, Math.max(1, along)) / D, d = _v.distanceTo(b.position); b.material.color.setRGB(...(a > limit ? [9, 9, 8] : [9, .5, .3])); b.scale.setScalar(Math.max(1, d / 700)); b.visible = along > 0; } }
}
