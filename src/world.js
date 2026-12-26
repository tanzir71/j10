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
import { D, SOURCES, latOf, lonOf, smooth } from './sources.js';
import { ask } from './crew.js';
import { loadSky, warm } from './warm.js';
import { until } from './net.js';
import { Planting } from './planting.js';
import { Life } from './life.js';
import { Traffic } from './company.js';
import { NOISE, grain } from './noise.js';

export { SOURCES } from './sources.js';
const SKY = `${import.meta.env.BASE_URL}sky/`;

// ---- pictures and heights: made by the ground workers, only wrapped for the graphics card here
const tile = { lite: false, half: false };                 // lite: a phone keeps pictures of 384 and heights of 256, half: the graphics chip cannot smooth 32 bit heights, so it keeps them in 16
class Imagery extends XYZTilesOverlay {
  _init() { return super._init().then(() => { this.imageSource.fetchItem = async (t, signal) => { const tex = new THREE.Texture(await ask('image', [...t, tile.lite], signal)); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; return tex; }; }); }
}
class Terrain extends TerrariumMeshPlugin {
  async loadRootTileset() {
    const root = await super.loadRootTileset(), grids = this._gridCache;
    grids.fetchItem = async ([x, y, z], signal) => { const h = await ask('height', [x, y, z, tile.lite], signal), n = Math.sqrt(h.length), g = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.FloatType); if (tile.half) g.internalFormat = 'R16F'; g.minFilter = g.magFilter = THREE.LinearFilter; g.needsUpdate = true; grids.stitchNeighbors(g, x, y, z); return g; };
    return root;
  }
  _createTerrainMesh(tile, subview) { const m = super._createTerrainMesh(tile, subview); m.material.dispose(); m.material = new Ground(); const key = Object.getOwnPropertySymbols(tile).find((k) => k.description === 'SOURCE_TILE'), [x, y, z] = tile[key] ?? [0, 0, 0]; { const la = latOf(y + .5, z), lo = lonOf(x + .5, z); m.material.tile.set(x % 64, 63 - (y % 64), z === 12 && la > 20.6 && la < 26.9 && lo > 87.3 && lo < 92.6 ? 1 : z > 7 && la < 20.6 ? 2 : 0); } return m; }
}
const shared = { uTime: { value: 0 } };
// the slope of the land from the height picture, turned into a direction as the camera sees it
const BUMP = `varying vec3 vFace; varying vec3 vEye; varying vec2 vE; uniform sampler2D heightMap;
  vec3 relief(vec3 n) { vec2 x = dFdx(vE), y = dFdy(vE), t = 1. / vec2(textureSize(heightMap, 0)); float u = (texture2D(heightMap, vE + vec2(t.x, 0.)).x - texture2D(heightMap, vE - vec2(t.x, 0.)).x) / (2. * t.x), v = (texture2D(heightMap, vE + vec2(0., t.y)).x - texture2D(heightMap, vE - vec2(0., t.y)).x) / (2. * t.y);
    vec2 d = vec2(u * x.x + v * x.y, u * y.x + v * y.y); vec3 a = dFdx(vEye), b = dFdy(vEye), r1 = cross(b, n), r2 = cross(n, a); float k = dot(a, r1);
    if (abs(k) < 1e-3 * length(a) * length(b)) return n; return normalize(abs(k) * n - sign(k) * (d.x * r1 + d.y * r2)); }
  // steep green land is forest: a rough dark top of crowns that catches the light on one side, so hills are never bare between the planted trees
  vec3 canopy(vec3 n, vec3 up) { vec3 c = gl_FragColor.rgb; float px = length(fwidth(vGrid)), l = dot(c, vec3(.3, .59, .11)), w = 1. - dot(n, up), hot = uTile.z > 1.5 ? smoothstep(.03, .10, w) : 0., k = smoothstep(.012, .07, w) * max(hot, smoothstep(-.02, .10, (c.g - .5 * (c.r + c.b)) / max(l, .004)) * (1. - smoothstep(.13, .24, l))) * (1. - smoothstep(2500., 3500., vH)) * step(1., vH) * (1. - wet_); if (k <= 0.) return n;
    float f = 1. - smoothstep(4., 14., px), g = 1. - smoothstep(14., 45., px); vec3 q = vGrid / 8.5; vec4 A = n4(q), B = n4(q * .27 + 9.); float a = A.x, b = B.x; l = min(l, .085); gl_FragColor.rgb = mix(c, mix(min(c, vec3(.10, .12, .08)), vec3(l) * vec3(.86, 1.12, .52), .55) * (.30 + .95 * mix(.5, a, f) + .35 * mix(.5, b, g)) * .92, k); return normalize(n + k * .75 * (f * (A.xyz - .5) * 1.5 + g * (B.xyz - .5))); }`;
class Ground extends THREE.MeshBasicMaterial {            // colour only: light, relief and water come later from the surface pass and the haze effect
  constructor() {
    super(); this.tile = new THREE.Vector3(); this.displacementMap = null; this.displacementScale = 1; this.displacementBias = 0;
    this.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { displacementMap: { value: null }, heightMap: { value: this.displacementMap }, displacementScale: { value: 1 }, displacementBias: { value: 0 }, displacementMapTransform: { value: new THREE.Matrix3() }, uTile: { value: this.tile }, uGrain3: grain });
      s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nuniform sampler2D displacementMap; uniform float displacementScale; varying float vH; varying vec3 vGrid; varying vec3 vFace; varying vec3 vEye; varying vec2 vE;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = texture2D(displacementMap, uv).x * displacementScale; transformed += normalize(normal) * vH; vGrid = position; vE = uv; vFace = normalMatrix * normal;').replace('#include <project_vertex>', '#include <project_vertex>\nvEye = mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        varying float vH; varying vec3 vGrid; uniform vec3 uTile; float wet_ = 0.;
        ${NOISE}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.a = textureLod(map, vMapUv, 0.).a; wet_ = step(diffuseColor.a, .755);       // smaller copies of the picture mix land and water, so what kind of ground it is comes from the sharp one
        float px = length(fwidth(vGrid));                                   // metres per screen pixel: fades the close-up grain in below the imagery's 9 m
        float g1 = (n3(vGrid / 7.) - .5) * (1. - smoothstep(2., 6., px)) + (n3(vGrid / 23.) - .5) * (1. - smoothstep(6., 18., px)) + (n3(vGrid / 90.) - .5) * .6 * (1. - smoothstep(25., 70., px));
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .80) * (1. + g1 * .55 * (1. - wet_));       // the mosaic is a little too colourful
        if (diffuseColor.a > .90 && diffuseColor.a < .97) { float l = dot(diffuseColor.rgb, vec3(.3, .59, .11)), g = 1. - smoothstep(.4, 2.5, px); diffuseColor.rgb = mix(diffuseColor.rgb, l * vec3(1.10, 1.24, .56) * (.86 + .28 * n3(vGrid / 31.)) * (1. + g * .30 * (n3(vGrid * 1.1) - .5)), .62); }       // mown grass inside an airfield fence
        if (uTile.z == 1. && diffuseColor.a > .97 && vH > .9 && wet_ < .5 && px < 16.) {                         // paddy: small crooked plots with earth banks between them, each at its own stage. Only on flat open ground, never on groves or town
          vec3 q = sqrt(diffuseColor.rgb); float lum = dot(q, vec3(.3, .59, .11)), chroma = (max(q.r, max(q.g, q.b)) - min(q.r, min(q.g, q.b))) / max(lum, .01), open_ = smoothstep(.19, .25, lum) * (1. - smoothstep(.52, .62, lum)) * smoothstep(.10, .17, chroma) * (1. - smoothstep(9., 16., px));
          if (open_ > 0.) { vec2 g = uTile.xy * 128. + (vE * float(textureSize(heightMap, 0).x) - 1.) * 128. / (float(textureSize(heightMap, 0).x) - 2.); g += (n4(vec3(g * .8, 1.)).xy - .5) * .42; vec2 i = floor(g), f = fract(g); float a = h3(vec3(i, 3.)), b = h3(vec3(i, 5.)); if (a > .5) f = f.yx; float cut = .34 + .32 * b, n = a > .25 && a < .8 ? 3. : 2., yy = f.y * n, side = step(cut, f.x), k = h3(vec3(i * 3. + vec2(side, floor(yy)), 11.)), k2 = h3(vec3(i * 3. + vec2(side, floor(yy)), 17.)), e = min(min(min(f.x, 1. - f.x), abs(f.x - cut)) * 70., min(fract(yy), 1. - fract(yy)) * 70. / n), bund = (1. - smoothstep(.55, .75 + px * 1.2, e)) * (1. - smoothstep(1.6, 5., px));
            vec3 c = diffuseColor.rgb, lush = vec3(.72, 1.16, .52), straw = vec3(1.20, 1.08, .86); vec3 t = mix(vec3(1.), mix(lush, straw, step(.52, k)), .30 + .5 * k2) * (.80 + .42 * k2); if (k > .955) { t = vec3(.62, .66, .60); wet_ = e > .8 && open_ > .7 && px < 3. ? 2. : 0.; } float rows = 1. + .16 * sin((a > .5 ? g.x : g.y) * 480.) * (1. - smoothstep(.08, .22, px)); diffuseColor.rgb = mix(c, c * t * rows * (.86 + .28 * n3(vGrid * 1.3) * (1. - smoothstep(.2, .8, px)) ), open_); diffuseColor.rgb = mix(diffuseColor.rgb, dot(c, vec3(.35, .5, .15)) * vec3(1.10, 1.07, .76) * (.7 + .6 * k), bund * open_ * .75); } }`);
      facing(s, 'canopy(relief(normalize(vFace)), normalize(vFace))', '(wet_ > 1.5 ? -.12 : wet_ > .5 ? -.6 : smoothstep(.15, .9, texture2D(heightMap, vE).x))', BUMP);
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
  // foam has a skin of its own, and goes dull as it thins out
  vec3 foam(float t, vec2 q) { return vec3(.60, .71, .82) * mix(.74, 1.08, t) * (.74 + .36 * wn(q / .42) + .16 * wn(q / 1.7)); }
  // the sides of a boat's waves that face the sun shine, the others go dark: that is what you see of a wake from above
  float sides(vec2 sl) { return 1. + clamp(-dot(sl, vec2(dot(sunDirection, uE), dot(sunDirection, uN))) * 1.9 * (1. - .7 * uRain), -.42, .80); }
  uniform sampler2DArray uSea; uniform vec2 uSmax;
  // one layer of baked waves: turned to run with the wind, two frames mixed, slopes added to sl and their squares to sq
  void sheet(vec2 q, vec2 gx, vec2 gy, float first, float size, float loop, vec2 turn, float amt, inout vec2 sl, inout float sq) {
    vec2 wd = normalize(uWind.xy + 1e-4), t = vec2(wd.x * turn.x - wd.y * turn.y, wd.x * turn.y + wd.y * turn.x), s_ = vec2(-t.y, t.x), p = vec2(dot(q, t), dot(q, s_)) / size, dx = vec2(dot(gx, t), dot(gx, s_)) / size, dy = vec2(dot(gy, t), dot(gy, s_)) / size; float f = fract(uTime / loop) * 32., i = floor(f), m = first > 0. ? uSmax.y : uSmax.x;
    vec3 a = mix(textureGrad(uSea, vec3(p, first + i), dx, dy).rgb, textureGrad(uSea, vec3(p, first + mod(i + 1., 32.)), dx, dy).rgb, f - i); vec2 s = (a.xy * 2. - 1.) * m * amt; sl += t * s.x + vec2(-t.y, t.x) * s.y; sq += a.z * m * m * amt * amt; }
  vec3 sea(vec3 p, vec2 q, vec2 gx, vec2 gy, vec3 up, vec3 ray, vec3 tint, float d, float sunT, vec3 sunI, vec3 skyI) {
    float gu = gustAt(q), U = uWind.z * (.55 + .7 * gu) + 1., mss = (.003 + .00512 * U) * (1. + uRain * .8), cv = max(-dot(ray, up), .03); vec2 sl = vec2(0.); float raw = 0., lost;
    sheet(q, gx, gy, 0., 420., 24., vec2(1., 0.), .75, sl, raw); sheet(q + 911., gx, gy, 0., 1290., 42., vec2(.921, .389), .62, sl, raw); sheet(q, gx, gy, 32., 40., 8., vec2(.985, -.174), .80, sl, raw); sheet(q + 57., gx, gy, 32., 12.7, 4.5, vec2(.766, .643), .60, sl, raw);
    float g_ = sqrt(mss / .0235); sl *= g_; lost = max(0., raw * g_ * g_ - dot(sl, sl));                       // detail too small to see becomes roughness, so far water turns to sheen and the sun stretches into a path
    sl += gWake.xy; float s2 = .0035 + lost * .9 + gWake.z * .01; vec3 N = normalize(up - (uE * sl.x + uN * sl.y)), R = reflect(ray, N); R = normalize(R + up * (.05 + sqrt(s2) * .6 + max(0., .02 - dot(R, up)))); float c = clamp(-dot(ray, N), 0., 1.), F = .02 + .55 * pow(1. - c, 5.); vec3 t, col = mood(GetSkyRadiance(p, R, 0., sunDirection, t), R, 0.); float path = pow(max(0., dot(normalize(ray - up * dot(ray, up)), normalize(sunDirection - up * dot(sunDirection, up)))), 6.); col *= mix(vec3(.80, .98, 1.16), vec3(1.), max(path, uRain));      // keep it blue except in the path to the sun
    vec3 h = normalize(sunDirection - ray); float ct = max(dot(h, N), 1e-3), tt = (1. - ct * ct) / (ct * ct), gl = min(exp(-tt / s2) / (3.1416 * s2 * ct * ct * ct * ct) * (.02 + .98 * pow(1. - max(dot(h, -ray), 0.), 5.)) / (4. * max(cv, .08)), 26.);
    float crest = smoothstep(.17, .34, dot(sl, sl) * 2.2 + (wn(q / 5.) - .5) * .12) * smoothstep(.50, .92, gu) * smoothstep(5.5, 12., U) * (1. - smoothstep(500., 4500., d)), lace = .25 + .75 * smoothstep(.35, .7, wn(q / 1.1 + uTime * .1) * .6 + wn(q / .37) * .4), thick = clamp(crest * lace, 0., .8);       // white water only where a strong gust breaks a steep wave
    float ring = 0.; if (uRain > .3 && d < 220.) { vec2 g = q * .9, id = floor(g), f = fract(g) - .5 - (vec2(wh(id), wh(id + 9.)) - .5) * .5; float ph = fract(uTime * 1.3 + wh(id + 3.) * 7.), r = length(f); ring = smoothstep(.05, 0., abs(r - ph * .42)) * (1. - ph) * (1. - smoothstep(60., 220., d)); }
    vec3 deep = mix(vec3(.018, .048, .059), tint * vec3(.60, .86, .95), .36) * mix(1., .8, gu) * RECIPROCAL_PI, w = mix(deep * (sunI * .8 + skyI * .75), col, F) + gl * sunI * .34 + ring * skyI * .05; w += vec3(.10, .34, .26) * smoothstep(.10, .42, dot(sl, sl) * 3.) * path * sunI * .05 * (1. - uRain);        // the sun shines through thin crests
    w *= sides(gWake.xy); return mix(w, foam(thick / .8, q) * (sunI + skyI) * RECIPROCAL_PI, thick); }
`;
// rivers, ponds and flooded fields: the picture's own silt or green under a sky that hardly moves. k: how much the wind gets hold of it
const FRESH = `vec3 fresh(vec3 p, vec2 q, vec2 gx, vec2 gy, vec3 up, vec3 ray, vec3 tint, float d, vec3 sunI, vec3 skyI, float k) {
    float gu = gustAt(q), raw = 0.; vec2 sl = vec2(0.); sheet(q, gx, gy, 32., 31., 9., vec2(.985, -.174), .34 * k, sl, raw); sheet(q + 57., gx, gy, 32., 9.7, 4.5, vec2(.766, .643), .30 * k * (.4 + .9 * gu), sl, raw); float s2 = .0006 + .0022 * k + max(0., raw - dot(sl, sl)) * .8;
    sl += gWake.xy; vec3 N = normalize(up - (uE * sl.x + uN * sl.y)), R = reflect(ray, N); R = normalize(R + up * (.03 + sqrt(s2) * .5 + max(0., .02 - dot(R, up)))); float c = clamp(-dot(ray, N), 0., 1.), F = .02 + .80 * pow(1. - c, 5.); vec3 t, col = mood(GetSkyRadiance(p, R, 0., sunDirection, t), R, 0.) * mix(vec3(.86, .97, 1.06), vec3(1.), uRain);
    vec3 h = normalize(sunDirection - ray); float ct = max(dot(h, N), 1e-3), tt = (1. - ct * ct) / (ct * ct), gl = min(exp(-tt / s2) / (3.1416 * s2 * ct * ct * ct * ct) * (.02 + .98 * pow(1. - max(dot(h, -ray), 0.), 5.)) / (4. * max(-dot(ray, up), .08)), 18.);
    float ring = 0.; if (uRain > .3 && d < 220.) { vec2 g = q * .9, id = floor(g), f = fract(g) - .5; float ph = fract(uTime * 1.3 + wh(id + 3.) * 7.); ring = smoothstep(.05, 0., abs(length(f) - ph * .42)) * (1. - ph) * (1. - smoothstep(60., 220., d)); }
    vec3 body = tint * mix(vec3(.62, .70, .62), vec3(.80, .86, .80), k) * (sunI * .85 + skyI) * RECIPROCAL_PI; return (mix(body, col, F) + gl * sunI * .30 + ring * skyI * .05) * sides(gWake.xy); }
`;
class Air extends AerialPerspectiveEffect {
  constructor(camera) {
    super(camera, { sky: true, sunLight: true, skyLight: true }); this.shadowSampleCount = 4;
    for (const [k, v] of Object.entries({ uClear: .3, uRain: 0, uMurk: 0, uE: new THREE.Vector3(1, 0, 0), uN: new THREE.Vector3(0, 1, 0), uO: new THREE.Vector2(), uWind: new THREE.Vector3(3, 0, 3), uSea: null, uSmax: new THREE.Vector2(.3, .5) })) this.uniforms.set(k, new THREE.Uniform(v)); this.uniforms.set('uTime', shared.uTime);
    let f = this.getFragmentShader(); const must = (a, b) => { if (!f.includes(a)) throw new Error('haze shader changed: ' + a.slice(0, 50)); f = f.replaceAll(a, b); };
    must('interleavedGradientNoise(gl_FragCoord.xy) * PI2', '.7');        // turning the cloud shadow's four looks per pixel wove a cloth pattern into flat ground
    must('vec3 readNormal(', 'float gStands = 0.; vec3 gWake = vec3(0.);\n' + AIR + FRESH + 'vec3 readNormal(');
    must('return diffuse * (sunIrradiance + skyIrradiance);', 'if (gStands > 0.) { vec3 u_ = normalize(positionECEF), k_, s_ = GetSunAndSkyIrradiance(positionECEF, u_, sunDirection, k_); float w_ = .5 - .5 * dot(normal, u_); skyIrradiance = mix(skyIrradiance, vec3(dot(skyIrradiance, vec3(.3, .6, .1))), .35) + (s_ * vec3(1.16, 1., .76) + k_) * vec3(.24, .185, .125) * w_ * (1. - uRain * .8); }      // things that stand up catch warm light from the ground around them\n  return diffuse * (sunIrradiance * mix(vec3(1.16, 1., .76), vec3(.06), uRain) + mix(skyIrradiance, vec3(dot(skyIrradiance, vec3(.3, .6, .1))) * 1.25, uRain));');      // afternoon sun, or 6% of it
    must('radiance = radiance + inscatter;', 'radiance = radiance + mood(inscatter, normalize(positionECEF - vCameraPosition), 0.) * mix(.92, 1., uRain);');
    must('    outputColor.a = 1.0;\n    #else // SKY', '    { vec3 u_ = normalize(vCameraPosition), t_, k_; float r_ = max(length(vCameraPosition), ATMOSPHERE.bottom_radius + .002), e_ = dot(rayDirection, u_), c_ = r_ * r_ - ATMOSPHERE.bottom_radius * ATMOSPHERE.bottom_radius, h_ = -sqrt(c_) / r_ + .001; if (e_ < h_) { float d_ = -e_ * r_ - sqrt(max(0., e_ * e_ * r_ * r_ - c_)); vec3 s_ = GetSunAndSkyIrradiance(vCameraPosition, u_, sunDirection, k_) * mix(vec3(1.16, 1., .76), vec3(.06), uRain); outputColor.rgb = mix(GetSkyRadiance(vCameraPosition, normalize(rayDirection - u_ * (e_ - h_)), 0., sunDirection, t_), (s_ + k_) * vec3(.052, .078, .044) * RECIPROCAL_PI, exp(-d_ / 11.)); } }        // ground that has not arrived yet: plain land close by, mist far off, never the dark underside of the sky. Distances here are kilometres\n    outputColor.rgb = mood(outputColor.rgb, rayDirection, 1.) * mix(.90, 1., uRain); if (inputColor.r > .002) { vec3 k_, s_ = GetSunAndSkyIrradiance(vCameraPosition, normalize(vCameraPosition), sunDirection, k_); outputColor.rgb = mix(outputColor.rgb, (s_ * vec3(1.16, 1.02, .84) + k_) * .27, min(inputColor.r, .92)); } outputColor.a = 1.0;\n    #else // SKY');
    must('outputColor.rgb = outputColor.rgb * (1.0 - overlay.a) + overlay.rgb;', 'outputColor.rgb = outputColor.rgb * (1.0 - overlay.a) + mood(overlay.rgb, normalize(vRayDirection), 0.) * mix(vec3(1.05, 1., .92), vec3(1.25), uRain); if (uMurk > 0.) outputColor.rgb = mix(outputColor.rgb, vec3(.052, .055, .058) * 1.4, uMurk);');
    must('    outputColor = overlay;\n', '    outputColor = vec4(mix(mood(overlay.rgb, normalize(vRayDirection), 0.) * mix(vec3(1.05, 1., .92), vec3(1.25), uRain), vec3(.052, .055, .058) * 1.4, uMurk), 1.);\n');
    must('#if defined(TRANSMITTANCE) || defined(INSCATTER)\n  applyTransmittanceInscatter(positionECEF, shadowLength, radiance);', `float dv = length(viewPosition); vec3 up_ = normalize(positionECEF), skI = vec3(0.), suI = vec3(0.); if (land < .99 || uRain > 0.) { suI = GetSunAndSkyIrradiance(positionECEF, up_, sunDirection, skI) * sunTransmittance * mix(vec3(1.16, 1., .76), vec3(.06), uRain); skI = mix(skI, vec3(dot(skI, vec3(.3, .6, .1))) * 1.25, uRain); }
      vec3 rel = (inverseViewMatrix * vec4(viewPosition, 0.)).xyz; vec2 q_ = uO + vec2(dot(rel, uE), dot(rel, uN)), gx_ = dFdx(q_), gy_ = dFdy(q_);
      if (land < 0.) { radiance = fresh(positionECEF, q_, gx_, gy_, up_, rayDirection, inputColor.rgb, dv, suI, skI, -land); radiance = mix(radiance, foam(gWake.z, q_) * vec3(1., .97, .90) * (suI + skI) * RECIPROCAL_PI, gWake.z * .85); }
      else if (land < .99 && !degenerateNormal) { vec3 wat = sea(positionECEF, q_, gx_, gy_, up_, rayDirection, inputColor.rgb, dv, sunTransmittance, suI, skI); wat = mix(wat, foam(gWake.z, q_) * (suI + skI) * RECIPROCAL_PI, gWake.z * .92); float surf = smoothstep(.08, .30, land) * (1. - smoothstep(.45, .85, land)) * smoothstep(.40, .78, wn(q_ / 13. + uTime * .12) * .55 + .45 * (.5 + .5 * sin(land * 24. - uTime * 1.2))) * (1. - smoothstep(7000., 18000., dv)); radiance = mix(mix(wat, radiance, land), foam(surf, q_) * (suI + skI) * RECIPROCAL_PI, surf * .85); }
      else if (uRain > 0.) { float pud = smoothstep(.45, .75, wn(q_ / 19.) * .6 + wn(q_ / 5.) * .4); radiance = radiance * mix(1., .62, uRain) + (skI * RECIPROCAL_PI) * uRain * (.03 + .5 * pow(1. - max(-dot(rayDirection, up_), 0.), 5.)) * (.35 + .65 * pud); }
      #if defined(TRANSMITTANCE) || defined(INSCATTER)
      applyTransmittanceInscatter(mix(positionECEF, vCameraPosition, uClear), shadowLength, radiance);
      if (uRain > 0.) { float x_ = dv / 6500.; vec3 t_, uu = normalize(vCameraPosition), hz = normalize(rayDirection - uu * min(dot(rayDirection, uu) - .04, 0.)); radiance = mix(radiance, mood(GetSkyRadiance(vCameraPosition, hz, 0., sunDirection, t_), hz, 0.) * 1.15, uRain * (1. - exp(-x_ * x_ / (x_ + .4)))); }`);      // the haze gathers with distance: wet land right below stays clear, the far land goes
    must('  if (!degenerateNormal) {\n    radiance = getSunSky', '  vec4 raw_ = texture(normalBuffer, uv); float land = raw_.a; if (raw_.z > 2.) { normalECEF = normalize(positionECEF); vec3 b_ = normalECEF * mat3(inverseViewMatrix); gWake = vec3(raw_.xy - b_.xy * .5 - .5, clamp(inputColor.a - 1., 0., 1.)); }        // a boat went by: see life.js\n  gStands = step(1.2, land); if (land <= 0.) radiance = vec3(0.); else if (!degenerateNormal) {\n    radiance = getSunSky');          // open sea makes its own light below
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

/** A tile gives way only when all four of its children are there, also the one behind you that nobody looks at. The library asks for that one last, which on a slow line kept the whole Earth back. So: coarse before fine, then its own order. */
function coarseFirst(queue) { const old = queue.priorityCallback; queue.priorityCallback = (a, b) => (!a.internal || !b.internal || a.traversal?.used !== b.traversal?.used ? 0 : b.internal.depth - a.internal.depth) || old(a, b); }
export class World {
  constructor(renderer, lite = false) {
    tile.lite = lite; tile.half = !renderer.extensions.has('OES_texture_float_linear'); this.r = renderer; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 2, 1.2e6); this.sun = new THREE.Vector3(1, 0, 0); this.lat = 23.8; this.lon = 90.4; this.h = 1000; this.quality = ''; this.ready = this.open = false; this.rain = 0; this.wet = 0; this.deck = 0; this.local = [0, 0];
    const overlay = new Imagery(SOURCES.image);
    this.ground = new Terrain({ ...SOURCES.height, overlay, applyOverlayTexture: true, unlit: true });
    this.tiles = new TilesRenderer(); this.tiles.registerPlugin(this.ground); this.tiles.errorTarget = 2; this.tiles.parseQueue.maxJobs = 48; coarseFirst(this.tiles.parseQueue); this.setMemory(330); this.tiles.setCamera(this.camera); this.scene.add(this.tiles.group);
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.base = new GBufferPass(this.scene, this.camera); this.air = new Air(this.camera); this.air.normalBuffer = this.base.normals;
    this.veil_ = new Map(Object.entries({ uP: new THREE.Vector4(1, 1), uUp: new THREE.Vector3(0, 1, 0), uSun: new THREE.Vector3(0, .4, -1), uVeil: 1, uGrey: 0 }).map(([k, v]) => [k, new THREE.Uniform(v)]));
    this.composer.addPass(this.base); this.plain = this.lit(new Veil(this.veil_)); this.composer.addPass(this.plain); this.film = new Film(this.composer, this.camera, this.base); for (const r of RUNWAYS) this.scene.add(runway(r)); this.sample = groundSample(); this.scene.add(this.sample); this.planting = new Planting(this, shared); this.life = new Life(this, shared); this.traffic = new Traffic(this);
  }
  /** Fetch the sky and the sea, build the clouds, compile everything. The start screen is already up while this runs. */
  async start() {
    const { lut, waves } = await until(() => loadSky(this.r, SKY)); this.lut = lut; Object.assign(this.air, lut); this.air.uniforms.get('uSea').value = waves.t; this.air.uniforms.get('uSmax').value.set(...waves.smax); this.ready = true;
    this.clouds = makeClouds(this.camera, this.air, lut); if (this.sky_) this.setClouds(...this.sky_); await this.clouds.arrived; await this.warm(); this.open = true;
  }
  /** Compile the shaders of the next frames before anybody needs them. */
  async warm() { const v = this.veil; if (this.main) this.veil = 0; const p = warm(this.r, () => this.composer.render(0)); this.veil = v; await p; if (this.main) { this.veil = 0; const all = [this.planting, this.life, this.traffic]; for (const q of all) q.sample(true); this.composer.render(0); this.composer.render(0); for (const q of all) q.sample(false); this.veil = v; this.composer.render(0); }       // Windows finishes the cloud shaders only when they first draw: get that over with now, behind the plain sky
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
  /** Each frame: where the eye is, the wind, and how wet it is here. Rain lives under the cloud. Climb through it, about 1,400 to 2,700 m, and the afternoon is still there on top. deck: how many metres higher the cloud lies, for a flight along a high valley. */
  setAir(lat, lon, h, wind) { h -= this.deck; const c = this.clouds; if (c && (c.deck ?? 0) !== this.deck) { c.deck = this.deck; c.cloudLayers[0].altitude = 750 + this.deck; c.cloudLayers[1].altitude = 1000 + this.deck; } const s = (a, b) => smooth(a, b, h), u = this.air.uniforms, m = this.frameAt(lat, lon, 0), e = m.elements; this.wet = this.rain * (1 - s(1500, 2700)); u.get('uRain').value = this.wet; u.get('uMurk').value = this.rain * s(900, 1500) * (1 - s(1900, 2700)) * .96; u.get('uE').value.set(e[0], e[1], e[2]); u.get('uN').value.set(-e[8], -e[9], -e[10]); this.local = [(lon * 111320 * Math.cos(lat * D)) % 40000, (lat * 110574) % 40000]; u.get('uO').value.set(...this.local); u.get('uWind').value.set(wind.x, -wind.z, wind.speed); }
  /** One number for the whole picture. Do not use renderer.toneMappingExposure: effect passes pick it up unreliably. */
  get exposure() { return this.film.exposure.uniforms.get('uE').value; } set exposure(v) { this.film.exposure.uniforms.get('uE').value = v; }
  /** Paint a flight's green mark on its runway, and take the last one away. */
  mark(w) { for (const g of this.scene.children) if (g.userData.r) g.userData.mark(w.spot && g.userData.r.id === w.rwy ? w.spot : 0, w.end ? -1 : 1); }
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
  get time() { return shared.uTime.value; }
  busy() { const s = this.tiles.stats; return s.downloading + s.parsing + (s.queued ?? 0); }
  /** Which tiles to show is a walk through the whole tree. On Low (calm) every third frame is enough, unless the view turned half a degree or jumped: then at once, so no gap opens at the edge. */
  due() {
    const E = this.camera.matrixWorld.elements, w = (this.walk_ ??= { n: 0, e: new Float64Array(9) }), e = w.e, turn = Math.min(E[8] * e[0] + E[9] * e[1] + E[10] * e[2], E[4] * e[3] + E[5] * e[4] + E[6] * e[5]), gone = Math.hypot(E[12] - e[6], E[13] - e[7], E[14] - e[8]);
    if (this.calm && this.open && ++w.n < 3 && turn > .99996 && gone < 60) return false; w.n = 0; e.set([E[8], E[9], E[10], E[4], E[5], E[6], E[12], E[13], E[14]]); return true;
  }
  /** Ground nobody looks at any more leaves the line: after two seconds in flight, at once when a new flight starts somewhere else (left). The tile library only drops what has not been started, and here everything starts at once. */
  tidy() {
    const T = this.tiles, now = performance.now(), idle = (this.idle_ ??= new WeakMap()), drop = []; if (!this.left && now - (this.tidied ?? 0) < 500) return; this.tidied = now;
    for (const t of T.loadingTiles) if (T.lruCache.isUsed(t)) idle.delete(t); else if (this.left || now - (idle.get(t) ?? now) > 2000) drop.push(t); else if (!idle.has(t)) idle.set(t, now);
    for (const t of drop) T.lruCache.remove(t); this.left = false;
  }
  render(dt) {
    shared.uTime.value += dt; if (this.due()) { this.tiles.update(); this.tidy(); } if (this.veil > 0) { const c = this.camera, e = c.projectionMatrix.elements, u = (k) => this.veil_.get(k).value; u('uP').set(e[0], e[5], e[8], e[9]); u('uUp').copy(c.position).normalize().transformDirection(c.matrixWorldInverse); u('uSun').copy(this.sun).transformDirection(c.matrixWorldInverse); this.veil_.get('uGrey').value = this.wet; }
    this.composer.render(dt);
  }
}
/** Cloud shadows creep, so one new set is drawn over four frames: half of it, the other half, then the same again to smooth it. Every frame costs the same, with no spike. Until a set is complete the old one is used, with the matrices that belong to it. */
function shadowsInTurn(c) {
  const maps = c.shadowMaps, pass = c.shadowPass, aim = maps.update.bind(maps), set = () => Array.from({ length: 4 }, () => [new THREE.Matrix4(), new THREE.Matrix4()]), U = pass.currentMaterial.uniforms; let step = 0, round = 0, shown = set(), next = set(), any = false;
  const use = (s) => maps.cascades.forEach((q, i) => { q.matrix.copy(s[i][0]); q.inverseMatrix.copy(s[i][1]); U.inverseShadowMatrices.value[i].copy(s[i][1]); });
  maps.update = (...a) => { if (step) return; aim(...a); maps.cascades.forEach((q, i) => { next[i][0].copy(q.matrix); next[i][1].copy(q.inverseMatrix); }); };
  const part = (r) => { const w = maps.mapSize.x, h = maps.mapSize.y / 2, target = step < 2 ? pass.currentRenderTarget : pass.resolveRenderTarget; use(next); U.frame.value = round; target.scissorTest = true; target.scissor.set(0, step & 1 ? h : 0, w, h); (step < 2 ? pass.currentPass : pass.resolvePass).render(r, null, target); if (step === 3) { pass.copyReprojection(); pass.swapBuffers(); [shown, next] = [next, shown]; any = true; round++; } step = (step + 1) & 3; };
  pass.update = (r) => { do part(r); while (!any || (step && c.whole)); use(shown); };
}
function makeClouds(camera, air, lut) {
  const c = new CloudsEffect(camera); shadowsInTurn(c); c.localWeatherVelocity.set(.0008, .0002);
   Object.assign(c, lut);
  c.events.addEventListener('change', (e) => { if (e.property === 'atmosphereOverlay') air.overlay = c.atmosphereOverlay; if (e.property === 'atmosphereShadow') air.shadow = c.atmosphereShadow; if (e.property === 'atmosphereShadowLength') air.shadowLength = c.atmosphereShadowLength; });
  const T = (t, mip) => { t.minFilter = mip ? THREE.LinearMipMapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (t.isData3DTexture) { t.wrapR = THREE.RepeatWrapping; t.format = THREE.RedFormat; } t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const got = [], wait = (go) => got.push(until(() => new Promise(go))), cube = (n, f, set) => wait((ok, bad) => new DataTextureLoader(THREE.Data3DTexture, parseUint8Array, { width: n, height: n, depth: n }).load(SKY + f, (t) => { set(T(t)); ok(); }, undefined, bad)), flat = (f, set) => wait((ok, bad) => new THREE.TextureLoader().load(SKY + f, (t) => { set(T(t, 1)); ok(); }, undefined, bad));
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
  /** The green mark to land on: at metres from the threshold you come over, dir -1 from the far end. Nothing takes it away. */
  g.userData.mark = (o, dir) => { const u = g.userData; if (!o && !u.clean) return; if (u.clean) x.drawImage(u.clean, 0, 0); else { u.clean = document.createElement('canvas'); u.clean.width = W; u.clean.height = H; u.clean.getContext('2d').drawImage(c, 0, 0); } if (o) { const m = dir > 0 ? o : r.len - o, k = r.wid / 2 - 2; x.fillStyle = '#ecebe2'; bar(-k, 2 * k, m - 9, 18); x.fillStyle = '#1d7a4b'; bar(-k + 1, 2 * k - 2, m - 7, 14); } t.needsUpdate = true; };
  g.userData.papi = []; const box = new THREE.BoxGeometry(1.6, .8, .8);
  for (const [o, dir] of [[300, 1], [r.len - 300, -1]]) for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(box, solid({ color: '#fff' }, null, 'solid')); b.position.set(-dir * (r.wid / 2 + 15 + i * 9), o - r.len / 2, 1); b.userData.papi = { o, dir, limit: [3.5, 3.17, 2.83, 2.5][i] }; g.add(b); g.userData.papi.push(b); }
  g.userData.r = r; g.traverse((q) => { q.frustumCulled = false; }); return g;
}
const _v = new THREE.Vector3(), _i = new THREE.Matrix4();
/** Four lights per end: white above its own angle, red below. Two of each is a 3 degree slope. */
export function slopeLights(world) {
  for (const g of world.scene.children) if (g.userData.papi) { g.visible = _v.setFromMatrixPosition(g.matrix).distanceTo(world.camera.position) < 6e4; if (!g.visible) continue; _v.copy(world.camera.position).applyMatrix4(_i.copy(g.matrix).invert()); if (_v.length() > 2e4) continue; for (const b of g.userData.papi) { const { dir, limit } = b.userData.papi, along = (b.position.y - _v.y) * dir, a = Math.atan2(_v.z - 1, Math.max(1, along)) / D, d = _v.distanceTo(b.position); b.material.color.setRGB(...(a > limit ? [9, 9, 8] : [9, .5, .3])); b.scale.setScalar(Math.max(1, d / 700)); b.visible = along > 0; } }
}
