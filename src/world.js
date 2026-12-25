// The Earth outside: real terrain, imagery, sea, haze, clouds and runways. Everything is in true Earth-centred metres.
import * as THREE from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import { TerrariumMeshPlugin, XYZTilesOverlay } from '3d-tiles-renderer/plugins';
import { Effect, EffectComposer, EffectPass } from 'postprocessing';
import { GBufferPass, facing, nearer, solid } from './gbuffer.js';
import { Film } from './film.js';
import { AerialPerspectiveEffect } from '@takram/three-atmosphere';
import { CloudsEffect, CLOUD_SHAPE_TEXTURE_SIZE, CLOUD_SHAPE_DETAIL_TEXTURE_SIZE } from '@takram/three-clouds';
import { DataTextureLoader, Ellipsoid, Geodetic, parseUint8Array, STBNLoader } from '@takram/three-geospatial';
import { RUNWAYS } from './places.js';
import { D, SOURCES, smooth } from './sources.js';
import { ask } from './crew.js';
import { loadSky, warm } from './warm.js';

export { SOURCES } from './sources.js';
const SKY = `${import.meta.env.BASE_URL}sky/`;

// ---- pictures and heights: made by the ground workers, only wrapped for the graphics card here
class Imagery extends XYZTilesOverlay {
  _init() { return super._init().then(() => { this.imageSource.fetchItem = async (t, signal) => { const tex = new THREE.Texture(await ask('image', t, signal)); tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; return tex; }; }); }
}
class Terrain extends TerrariumMeshPlugin {
  async loadRootTileset() {
    const root = await super.loadRootTileset(), grids = this._gridCache;
    grids.fetchItem = async ([x, y, z], signal) => { const g = new THREE.DataTexture(await ask('height', [x, y, z], signal), 514, 514, THREE.RedFormat, THREE.FloatType); g.minFilter = g.magFilter = THREE.LinearFilter; g.needsUpdate = true; grids.stitchNeighbors(g, x, y, z); return g; };
    return root;
  }
  _createTerrainMesh(tile, subview) { const m = super._createTerrainMesh(tile, subview); m.material.dispose(); m.material = new Ground(); return m; }
}
const shared = { uTime: { value: 0 } };
// the slope of the land from the height picture, turned into a direction as the camera sees it
const BUMP = `varying vec3 vFace; varying vec3 vEye; varying vec2 vE; uniform sampler2D heightMap;
  vec3 relief(vec3 n) { vec2 x = dFdx(vE), y = dFdy(vE), t = 1. / vec2(textureSize(heightMap, 0)); float u = (texture2D(heightMap, vE + vec2(t.x, 0.)).x - texture2D(heightMap, vE - vec2(t.x, 0.)).x) / (2. * t.x), v = (texture2D(heightMap, vE + vec2(0., t.y)).x - texture2D(heightMap, vE - vec2(0., t.y)).x) / (2. * t.y);
    vec2 d = vec2(u * x.x + v * x.y, u * y.x + v * y.y); vec3 a = dFdx(vEye), b = dFdy(vEye), r1 = cross(b, n), r2 = cross(n, a); float k = dot(a, r1);
    if (abs(k) < 1e-3 * length(a) * length(b)) return n; return normalize(abs(k) * n - sign(k) * (d.x * r1 + d.y * r2)); }`;
class Ground extends THREE.MeshBasicMaterial {            // colour only: light, relief and water come later from the surface pass and the haze effect
  constructor() {
    super(); this.displacementMap = null; this.displacementScale = 1; this.displacementBias = 0;
    this.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { displacementMap: { value: null }, heightMap: { value: this.displacementMap }, displacementScale: { value: 1 }, displacementBias: { value: 0 }, displacementMapTransform: { value: new THREE.Matrix3() } });
      s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nuniform sampler2D displacementMap; uniform float displacementScale; varying float vH; varying vec3 vGrid; varying vec3 vFace; varying vec3 vEye; varying vec2 vE;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = texture2D(displacementMap, uv).x * displacementScale; transformed += normalize(normal) * vH; vGrid = position; vE = uv; vFace = normalMatrix * normal;').replace('#include <project_vertex>', '#include <project_vertex>\nvEye = mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        varying float vH; varying vec3 vGrid;
        float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        float px = length(fwidth(vGrid));                                   // metres per screen pixel: fades the close-up grain in below the imagery's 9 m
        float g1 = (n3(vGrid / 7.) - .5) * (1. - smoothstep(2., 6., px)) + (n3(vGrid / 23.) - .5) * (1. - smoothstep(6., 18., px)) + (n3(vGrid / 90.) - .5) * .6 * (1. - smoothstep(25., 70., px));
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .80) * (1. + g1 * .55);       // the mosaic is a little too colourful`);
      facing(s, 'relief(normalize(vFace))', 'smoothstep(.15, .9, texture2D(heightMap, vE).x)', BUMP);
    };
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
  void sheet(vec2 q, vec2 gx, vec2 gy, float first, float size, float loop, vec2 turn, float amt, inout vec2 sl, inout float sq) {
    vec2 wd = normalize(uWind.xy + 1e-4), t = vec2(wd.x * turn.x - wd.y * turn.y, wd.x * turn.y + wd.y * turn.x), s_ = vec2(-t.y, t.x), p = vec2(dot(q, t), dot(q, s_)) / size, dx = vec2(dot(gx, t), dot(gx, s_)) / size, dy = vec2(dot(gy, t), dot(gy, s_)) / size; float f = fract(uTime / loop) * 32., i = floor(f), m = first > 0. ? uSmax.y : uSmax.x;
    vec3 a = mix(textureGrad(uSea, vec3(p, first + i), dx, dy).rgb, textureGrad(uSea, vec3(p, first + mod(i + 1., 32.)), dx, dy).rgb, f - i); vec2 s = (a.xy * 2. - 1.) * m * amt; sl += t * s.x + vec2(-t.y, t.x) * s.y; sq += a.z * m * m * amt * amt; }
  vec3 sea(vec3 p, vec2 q, vec2 gx, vec2 gy, vec3 up, vec3 ray, vec3 tint, float d, float sunT, vec3 sunI, vec3 skyI) {
    float gu = gustAt(q), U = uWind.z * (.55 + .7 * gu) + 1., mss = (.003 + .00512 * U) * (1. + uRain * .8), cv = max(-dot(ray, up), .03); vec2 sl = vec2(0.); float raw = 0., lost;
    sheet(q, gx, gy, 0., 420., 24., vec2(1., 0.), .75, sl, raw); sheet(q + 911., gx, gy, 0., 1290., 42., vec2(.921, .389), .62, sl, raw); sheet(q, gx, gy, 32., 40., 8., vec2(.985, -.174), .80, sl, raw); sheet(q + 57., gx, gy, 32., 12.7, 4.5, vec2(.766, .643), .60, sl, raw);
    float g_ = sqrt(mss / .0235); sl *= g_; lost = max(0., raw * g_ * g_ - dot(sl, sl));                       // detail too small to see becomes roughness, so far water turns to sheen and the sun stretches into a path
    float s2 = .0035 + lost * .9; vec3 N = normalize(up - (uE * sl.x + uN * sl.y)), R = reflect(ray, N); R = normalize(R + up * (.05 + sqrt(s2) * .6 + max(0., .02 - dot(R, up)))); float c = clamp(-dot(ray, N), 0., 1.), F = .02 + .55 * pow(1. - c, 5.); vec3 t, col = mood(GetSkyRadiance(p, R, 0., sunDirection, t), R, 0.); float path = pow(max(0., dot(normalize(ray - up * dot(ray, up)), normalize(sunDirection - up * dot(sunDirection, up)))), 6.); col *= mix(vec3(.80, .98, 1.16), vec3(1.), max(path, uRain));      // keep it blue except in the path to the sun
    vec3 h = normalize(sunDirection - ray); float ct = max(dot(h, N), 1e-3), tt = (1. - ct * ct) / (ct * ct), gl = min(exp(-tt / s2) / (3.1416 * s2 * ct * ct * ct * ct) * (.02 + .98 * pow(1. - max(dot(h, -ray), 0.), 5.)) / (4. * max(cv, .08)), 26.);
    float crest = smoothstep(.17, .34, dot(sl, sl) * 2.2 + (wn(q / 5.) - .5) * .12) * smoothstep(.30, .85, gu * .75 + wn(q / 260.) * .35) * smoothstep(3., 12., U) * (1. - smoothstep(500., 4500., d)), lace = .25 + .75 * smoothstep(.35, .7, wn(q / 1.1 + uTime * .1) * .6 + wn(q / .37) * .4);
    float ring = 0.; if (uRain > .3 && d < 220.) { vec2 g = q * .9, id = floor(g), f = fract(g) - .5 - (vec2(wh(id), wh(id + 9.)) - .5) * .5; float ph = fract(uTime * 1.3 + wh(id + 3.) * 7.), r = length(f); ring = smoothstep(.05, 0., abs(r - ph * .42)) * (1. - ph) * (1. - smoothstep(60., 220., d)); }
    vec3 deep = mix(vec3(.013, .046, .062), tint * vec3(.60, .86, .95), .36) * mix(1., .8, gu) * RECIPROCAL_PI, w = mix(deep * (sunI * .8 + skyI * .75), col, F) + gl * sunI * .34 + ring * skyI * .05; return mix(w, vec3(.60, .65, .66) * (sunI + skyI) * RECIPROCAL_PI, clamp(crest * lace, 0., .8)); }
`;
class Air extends AerialPerspectiveEffect {
  constructor(camera) {
    super(camera, { sky: true, sunLight: true, skyLight: true }); this.shadowSampleCount = 4;
    for (const [k, v] of Object.entries({ uClear: .3, uRain: 0, uMurk: 0, uE: new THREE.Vector3(1, 0, 0), uN: new THREE.Vector3(0, 1, 0), uO: new THREE.Vector2(), uWind: new THREE.Vector3(3, 0, 3), uSea: null, uSmax: new THREE.Vector2(.3, .5) })) this.uniforms.set(k, new THREE.Uniform(v)); this.uniforms.set('uTime', shared.uTime);
    let f = this.getFragmentShader(); const must = (a, b) => { if (!f.includes(a)) throw new Error('haze shader changed: ' + a.slice(0, 50)); f = f.replaceAll(a, b); };
    must('vec3 readNormal(', AIR + 'vec3 readNormal(');
    must('return diffuse * (sunIrradiance + skyIrradiance);', 'return diffuse * (sunIrradiance * mix(vec3(1.16, 1., .76), vec3(.06), uRain) + mix(skyIrradiance, vec3(dot(skyIrradiance, vec3(.3, .6, .1))) * 1.25, uRain));');      // afternoon sun, or 6% of it
    must('radiance = radiance + inscatter;', 'radiance = radiance + mood(inscatter, normalize(positionECEF - vCameraPosition), 0.) * mix(.92, 1., uRain);');
    must('    outputColor.a = 1.0;\n    #else // SKY', '    outputColor.rgb = mood(outputColor.rgb, rayDirection, 1.) * mix(.90, 1., uRain); outputColor.a = 1.0;\n    #else // SKY');
    must('outputColor.rgb = outputColor.rgb * (1.0 - overlay.a) + overlay.rgb;', 'outputColor.rgb = outputColor.rgb * (1.0 - overlay.a) + mood(overlay.rgb, normalize(vRayDirection), 0.) * mix(vec3(1.05, 1., .92), vec3(1.25), uRain); if (uMurk > 0.) outputColor.rgb = mix(outputColor.rgb, vec3(.052, .055, .058) * 1.4, uMurk);');
    must('    outputColor = overlay;\n', '    outputColor = vec4(mix(mood(overlay.rgb, normalize(vRayDirection), 0.) * mix(vec3(1.05, 1., .92), vec3(1.25), uRain), vec3(.052, .055, .058) * 1.4, uMurk), 1.);\n');
    must('#if defined(TRANSMITTANCE) || defined(INSCATTER)\n  applyTransmittanceInscatter(positionECEF, shadowLength, radiance);', `float dv = length(viewPosition); vec3 up_ = normalize(positionECEF), skI = vec3(0.), suI = vec3(0.); if (land < .99 || uRain > 0.) { suI = GetSunAndSkyIrradiance(positionECEF, up_, sunDirection, skI) * sunTransmittance * mix(vec3(1.16, 1., .76), vec3(.06), uRain); skI = mix(skI, vec3(dot(skI, vec3(.3, .6, .1))) * 1.25, uRain); }
      vec3 rel = (inverseViewMatrix * vec4(viewPosition, 0.)).xyz; vec2 q_ = uO + vec2(dot(rel, uE), dot(rel, uN)), gx_ = dFdx(q_), gy_ = dFdy(q_);
      if (land < .99 && !degenerateNormal) { vec3 wat = sea(positionECEF, q_, gx_, gy_, up_, rayDirection, inputColor.rgb, dv, sunTransmittance, suI, skI); float surf = smoothstep(.08, .30, land) * (1. - smoothstep(.45, .85, land)) * smoothstep(.40, .78, wn(q_ / 13. + uTime * .12) * .55 + .45 * (.5 + .5 * sin(land * 24. - uTime * 1.2))) * (1. - smoothstep(7000., 18000., dv)); radiance = mix(mix(wat, radiance, land), vec3(.60, .65, .66) * (suI + skI) * RECIPROCAL_PI, surf * .85); }
      else if (uRain > 0.) { float pud = smoothstep(.45, .75, wn(q_ / 19.) * .6 + wn(q_ / 5.) * .4); radiance = radiance * mix(1., .62, uRain) + (skI * RECIPROCAL_PI) * uRain * (.03 + .5 * pow(1. - max(-dot(rayDirection, up_), 0.), 5.)) * (.35 + .65 * pud); }
      #if defined(TRANSMITTANCE) || defined(INSCATTER)
      applyTransmittanceInscatter(mix(positionECEF, vCameraPosition, uClear), shadowLength, radiance);
      if (uRain > 0.) { vec3 t_, uu = normalize(vCameraPosition), hz = normalize(rayDirection - uu * (dot(rayDirection, uu) - .04)); radiance = mix(radiance, mood(GetSkyRadiance(vCameraPosition, hz, 0., sunDirection, t_), hz, 0.) * 1.15, uRain * (1. - exp(-dv / 6500.))); }`);
    must('  if (!degenerateNormal) {\n    radiance = getSunSky', '  float land = texture(normalBuffer, uv).a; if (land == 0.) radiance = vec3(0.); else if (!degenerateNormal) {\n    radiance = getSunSky');          // open sea makes its own light below
    this.setFragmentShader(f);
  }
}
/** A plain sky, for the seconds before the Earth has arrived. uVeil 1 hides the world, 0 costs nothing. */
class Veil extends Effect {
  constructor(u) {
    super('Veil', `uniform vec4 uP; uniform vec3 uUp; uniform vec3 uSun; uniform float uVeil; uniform float uGrey;
      void mainImage(const in vec4 c, const in vec2 uv, out vec4 o) { if (uVeil <= 0.) { o = c; return; }
        vec2 n = uv * 2. - 1.; vec3 r = normalize(vec3((n.x + uP.z) / uP.x, (n.y + uP.w) / uP.y, -1.)), a = normalize(r - uUp * dot(r, uUp)), b = normalize(uSun - uUp * dot(uSun, uUp)); float e = dot(r, uUp), t = .5 + .5 * dot(a, b); t *= t;
        vec3 low = mix(vec3(.050, .048, .044), vec3(.082, .062, .040), t), high = mix(vec3(.0085, .0165, .0330), vec3(.0125, .0195, .0310), t), under = mix(vec3(.0125, .0215, .0290), vec3(.030, .0310, .0270), t);
        vec3 s = e > 0. ? mix(low, high, 1. - exp(-e * 5.5)) : mix(low, under, 1. - exp(e * 9.)); s = mix(s, vec3(dot(s, vec3(.3, .6, .1))) * vec3(.92, 1., 1.06) * .8, uGrey); o = vec4(mix(c.rgb, s, uVeil), 1.); }`, { uniforms: u });
  }
}

export class World {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 2, 1.2e6); this.sun = new THREE.Vector3(1, 0, 0); this.lat = 23.8; this.lon = 90.4; this.h = 1000; this.quality = ''; this.ready = this.open = false; this.rain = 0; this.wet = 0; this.local = [0, 0];
    const overlay = new Imagery(SOURCES.image);
    this.ground = new Terrain({ ...SOURCES.height, overlay, applyOverlayTexture: true, unlit: true });
    this.tiles = new TilesRenderer(); this.tiles.registerPlugin(this.ground); this.tiles.errorTarget = 2; this.tiles.parseQueue.maxJobs = 48; this.setMemory(330); this.tiles.setCamera(this.camera); this.scene.add(this.tiles.group);
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.base = new GBufferPass(this.scene, this.camera); this.air = new Air(this.camera); this.air.normalBuffer = this.base.normals;
    this.veil_ = new Map(Object.entries({ uP: new THREE.Vector4(1, 1), uUp: new THREE.Vector3(0, 1, 0), uSun: new THREE.Vector3(0, .4, -1), uVeil: 1, uGrey: 0 }).map(([k, v]) => [k, new THREE.Uniform(v)]));
    this.composer.addPass(this.base); this.plain = this.lit(new Veil(this.veil_)); this.composer.addPass(this.plain); this.film = new Film(this.composer, this.camera, this.base); for (const r of RUNWAYS) this.scene.add(runway(r)); this.sample = groundSample(); this.scene.add(this.sample);
  }
  /** Fetch the sky and the sea, build the clouds, compile everything. The start screen is already up while this runs. */
  async start() {
    const { lut, waves } = await loadSky(this.r, SKY); this.lut = lut; Object.assign(this.air, lut); this.air.uniforms.get('uSea').value = waves.t; this.air.uniforms.get('uSmax').value.set(...waves.smax); this.ready = true;
    this.clouds = makeClouds(this.camera, this.air, lut); if (this.sky_) this.setClouds(...this.sky_); await this.clouds.arrived; await this.warm(); this.open = true;
  }
  /** Compile the shaders of the next frames before anybody needs them. */
  async warm() { const v = this.veil; if (this.main) this.veil = 0; const p = warm(this.r, () => this.composer.render(0)); this.veil = v; await p; if (this.main) { this.veil = 0; this.composer.render(0); this.composer.render(0); this.veil = v; this.composer.render(0); }       // Windows finishes the cloud shaders only when they first draw: get that over with now, behind the plain sky
    if (this.sample) { this.scene.remove(this.sample); this.sample = null; } }
  /** 1: plain sky, 0: the world. */
  get veil() { return this.veil_.get('uVeil').value; } set veil(v) { this.veil_.get('uVeil').value = v; const w = !!this.main && v < 1; this.plain.enabled = !w; if (this.main) this.main.enabled = w; }
  /** Light and haze read the two pictures from the ground pass. */
  lit(...fx) { return this.base.route(new EffectPass(this.camera, ...fx), this.base.target, this.base.lit); }
  setClouds(q, coverage = .3, scale = 1, steps = 25) {                           // 'off', 'low', 'medium', 'high'
    this.sky_ = [q, coverage, scale, steps]; const c = this.clouds; if (!c) return; c.coverage = coverage; c.sunDirection.copy(this.sun); if (q !== 'off' && q !== this.quality) c.qualityPreset = q; c.resolution.scale = scale; c.shadow.maxIterationCount = steps;
    if (q === this.quality) return; const on = (v) => v && v !== 'off'; if (!this.main || on(q) !== on(this.quality)) { if (this.main) this.composer.removePass(this.main); if (q === 'off') this.air.overlay = this.air.shadow = this.air.shadowLength = null; this.main = this.lit(...(q === 'off' ? [] : [c]), this.air, new Veil(this.veil_)); this.composer.addPass(this.main, 1); this.veil = this.veil; } this.quality = q;
  }
  /** The sun is placed for the picture: height and compass bearing in degrees, at the place the flight starts. See sunFor() in weather.js. */
  setSun(lat, lon, { az, el }) { const m = this.frameAt(lat, lon, 0), a = az * D, e = el * D; this.sun.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).transformDirection(m); this.air.sunDirection.copy(this.sun); if (this.clouds) this.clouds.sunDirection.copy(this.sun); }
  /** Each frame: where the eye is, the wind, and how wet it is here. Rain lives under the cloud. Climb through it, about 1,400 to 2,700 m, and the afternoon is still there on top. */
  setAir(lat, lon, h, wind) { const s = (a, b) => smooth(a, b, h), u = this.air.uniforms, m = this.frameAt(lat, lon, 0), e = m.elements; this.wet = this.rain * (1 - s(1500, 2700)); u.get('uRain').value = this.wet; u.get('uMurk').value = this.rain * s(900, 1500) * (1 - s(1900, 2700)) * .96; u.get('uE').value.set(e[0], e[1], e[2]); u.get('uN').value.set(-e[8], -e[9], -e[10]); this.local = [(lon * 111320 * Math.cos(lat * D)) % 40000, (lat * 110574) % 40000]; u.get('uO').value.set(...this.local); u.get('uWind').value.set(wind.x, -wind.z, wind.speed); }
  /** One number for the whole picture. Do not use renderer.toneMappingExposure: effect passes pick it up unreliably. */
  get exposure() { return this.film.exposure.uniforms.get('uE').value; } set exposure(v) { this.film.exposure.uniforms.get('uE').value = v; }
  /** Ground kept in memory, in megabytes. */
  setMemory(mb) { const c = this.tiles.lruCache; c.maxBytesSize = mb * 2 ** 20; c.minBytesSize = mb * .72 * 2 ** 20; }
  /** Fetch the ground straight ahead as well, before the flight starts. m: the jet's axes to Earth-centred metres, heading in radians. No arguments: stop. */
  peek(m, heading) {
    if (!m) { if (this.ahead) this.tiles.deleteCamera(this.ahead); this.ahead = null; return; } if (!this.ahead) { const c = (this.ahead = new THREE.PerspectiveCamera(56, this.camera.aspect, 2, 1.2e6)); this.tiles.setCamera(c); this.tiles.setResolutionFromRenderer(c, this.r); }
    const c = this.ahead; c.matrixAutoUpdate = false; c.matrix.copy(m).multiply(_i.makeRotationY(-heading)); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert();
  }
  setClear(v) { this.air.uniforms.get('uClear').value = v; }
  /** scale: how much smaller than the screen the world is drawn. */
  setSize(w, h, scale = this.base.scale) { this.base.scale = scale; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.composer.setSize(w, h); this.tiles.setResolutionFromRenderer(this.camera, this.r); }
  /** Place the eye. lat, lon in degrees, h in metres; frame receives the matrix from the jet's world axes (x east, y up, z south) to Earth-centred metres. */
  frameAt(lat, lon, h, m = new THREE.Matrix4()) {
    const p = new Geodetic(lon * D, lat * D, h).toECEF(), e = new THREE.Vector3(-Math.sin(lon * D), Math.cos(lon * D), 0), u = Ellipsoid.WGS84.getSurfaceNormal(p), s = new THREE.Vector3().crossVectors(e, u); return m.makeBasis(e, u, s).setPosition(p);
  }
  heightAt(lat, lon) { return this.ground.sampleCartographicElevation(lat * D, lon * D); }
  busy() { const s = this.tiles.stats; return s.downloading + s.parsing + (s.queued ?? 0); }
  render(dt) {
    shared.uTime.value += dt; this.tiles.update(); if (this.veil > 0) { const c = this.camera, e = c.projectionMatrix.elements, u = (k) => this.veil_.get(k).value; u('uP').set(e[0], e[5], e[8], e[9]); u('uUp').copy(c.position).normalize().transformDirection(c.matrixWorldInverse); u('uSun').copy(this.sun).transformDirection(c.matrixWorldInverse); this.veil_.get('uGrey').value = this.wet; }
    this.composer.render(dt);
  }
}
function makeClouds(camera, air, lut) {
  const c = new CloudsEffect(camera), maps = c.shadowMaps, pass = c.shadowPass, aim = maps.update.bind(maps), cast = pass.update.bind(pass); let k = 0, now = true; c.localWeatherVelocity.set(.0008, .0002);
  maps.update = (...a) => { now = !(k++ & 1); if (now) aim(...a); }; pass.update = (r, f, dt) => { if (now) cast(r, k >> 1, dt * 2); };       // cloud shadows creep: drawing them every other frame saves two milliseconds and nobody sees it
   Object.assign(c, lut);
  c.events.addEventListener('change', (e) => { if (e.property === 'atmosphereOverlay') air.overlay = c.atmosphereOverlay; if (e.property === 'atmosphereShadow') air.shadow = c.atmosphereShadow; if (e.property === 'atmosphereShadowLength') air.shadowLength = c.atmosphereShadowLength; });
  const T = (t, mip) => { t.minFilter = mip ? THREE.LinearMipMapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (t.isData3DTexture) { t.wrapR = THREE.RepeatWrapping; t.format = THREE.RedFormat; } t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const got = [], wait = (go) => got.push(new Promise(go)), cube = (n, f, set) => wait((ok, bad) => new DataTextureLoader(THREE.Data3DTexture, parseUint8Array, { width: n, height: n, depth: n }).load(SKY + f, (t) => { set(T(t)); ok(); }, undefined, bad)), flat = (f, set) => wait((ok, bad) => new THREE.TextureLoader().load(SKY + f, (t) => { set(T(t, 1)); ok(); }, undefined, bad));
  flat('local_weather.png', (t) => (c.localWeatherTexture = t)); flat('turbulence.png', (t) => (c.turbulenceTexture = t));
  cube(CLOUD_SHAPE_TEXTURE_SIZE, 'shape.bin', (t) => (c.shapeTexture = t)); cube(CLOUD_SHAPE_DETAIL_TEXTURE_SIZE, 'shape_detail.bin', (t) => (c.shapeDetailTexture = t)); wait((ok, bad) => new STBNLoader().load(SKY + 'stbn.bin', (t) => { air.stbnTexture = t; c.stbnTexture = t; ok(); }, undefined, bad));
  c.arrived = Promise.all(got); return c;
}
/** One hidden scrap of ground, so its shader is ready before the first real tile. */
function groundSample() { const m = new Ground(), t = new THREE.DataTexture(new Uint8Array([90, 110, 80, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; m.map = t; const h = new THREE.DataTexture(new Float32Array(1), 1, 1, THREE.RedFormat, THREE.FloatType); h.needsUpdate = true; m.displacementMap = h; const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.visible = false; return o; }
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, r.len + 120, 1, 40), solid({ map: t }, nearer, 'strip')); m.position.z = .12; g.add(m);
  g.userData.papi = []; const box = new THREE.BoxGeometry(1.6, .8, .8);
  for (const [o, dir] of [[300, 1], [r.len - 300, -1]]) for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(box, solid({ color: '#fff' }, null, 'solid')); b.position.set(-dir * (r.wid / 2 + 15 + i * 9), o - r.len / 2, 1); b.userData.papi = { o, dir, limit: [3.5, 3.17, 2.83, 2.5][i] }; g.add(b); g.userData.papi.push(b); }
  g.userData.r = r; g.traverse((q) => { q.frustumCulled = false; }); return g;
}
const _v = new THREE.Vector3(), _i = new THREE.Matrix4();
/** Four lights per end: white above its own angle, red below. Two of each is a 3 degree slope. */
export function slopeLights(world) {
  for (const g of world.scene.children) if (g.userData.papi) { g.visible = _v.setFromMatrixPosition(g.matrix).distanceTo(world.camera.position) < 6e4; if (!g.visible) continue; _v.copy(world.camera.position).applyMatrix4(_i.copy(g.matrix).invert()); if (_v.length() > 2e4) continue; for (const b of g.userData.papi) { const { dir, limit } = b.userData.papi, along = (b.position.y - _v.y) * dir, a = Math.atan2(_v.z - 1, Math.max(1, along)) / D, d = _v.distanceTo(b.position); b.material.color.setRGB(...(a > limit ? [9, 9, 8] : [9, .5, .3])); b.scale.setScalar(Math.max(1, d / 700)); b.visible = along > 0; } }
}
