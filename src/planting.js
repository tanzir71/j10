// Trees, houses and boats on the ground around the jet. A worker decides what stands where (plant.js); here the nearest of it is copied into one list per shape and detail level, a few times a second, and drawn with one shader.
import * as THREE from 'three';
import { ask } from './crew.js';
import { KINDS, SIZE, SUB } from './plant.js';
import { LEVELS, build } from './models.js';
import { airfield, windsock } from './airfield.js';
import { RUNWAYS, bearing, distance, offset } from './places.js';
import { NOISE, grain } from './noise.js';
import { D, latOf, lonOf, smooth, tileOf } from './sources.js';

// where one thing stands, and how it grows in as you come closer. uAt is this spot's place in the wind pattern, the same one the sea and the jet use
const PLACE = `attribute vec4 iA; attribute vec4 iB; attribute float iC; attribute vec4 aInf; uniform vec3 uEye; uniform float uLow; uniform vec4 uWind; uniform vec2 uAt; uniform float uTime; uniform float uWet;
  float gustAt(vec2 p) { vec2 q = p - uWind.xy * uTime * .8; float g = .5 + .5 * (.50 * sin(dot(q, vec2(.047, .021)) + .7) + .30 * sin(dot(q, vec2(-.031, .079)) + 2.1) + .20 * sin(dot(q, vec2(.113, -.067)) + 4.4)); return .15 + .85 * g * g; }      // same as weather.js and world.js
  float grown(out float d) { float far = floor(iB.w) * 100.; d = distance(iA.xyz, uEye); return (1. - smoothstep(.66 * far, far, d)) * uLow; }
  vec3 stand(vec3 p, float mode) { return vec3(p.x * iB.x, mode < .5 || mode > 2.5 ? p.y * iB.y : mode < 1.5 ? p.y * 3.1 * iB.y : p.y + 3.1 * iB.y, p.z * iB.z); }
  vec2 turned(vec2 v) { float c = cos(iA.w), s = sin(iA.w); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }`;
const DEPTH = `#if defined(USE_LOGARITHMIC_DEPTH_BUFFER)\ngl_FragDepth = log2(vFragDepth * NEARER) * logDepthBufFC * .5;\n#endif`;

// quick: depth is worked out at the corners, so a wall or a tree hidden behind another is thrown away before its colour is. Good for anything small next to its distance. Flat things lying on the ground need the exact kind.
const BIAS = '(m > 4.5 && m < 6.5 ? .9965 : m == 9. ? .9955 : m == 10. ? .9945 : 1.)';
// Plants and buildings each get a program with only their own half in it. A program that never cuts holes lets the card skip hidden walls sooner.
export const things = (part) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, defines: part ? { QUICK: 1, [part]: 1 } : {},
  vertexShader: `${PLACE} attribute vec4 aCol; varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec3 vC; varying vec3 vPic; varying vec4 vI; varying vec3 vEye; varying float vSeed; varying float vNear; varying vec3 vUp;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    #ifdef QUICK
    uniform float logDepthBufFC;
    #endif
    void main() {
      vUp = normalMatrix * vec3(0., 1., 0.); float d, g = grown(d), m = aInf.x, sway = aInf.y / 255.; vec3 p = stand(position, aInf.w); vSeed = fract(iB.w) * 1.02; vP = p; vL = normal; vI = vec4(m, aInf.z / 255., aCol.a, iB.y); vC = pow(aCol.rgb, vec3(2.2));
      float c = abs(iC), r_ = floor(c / 65536.), g_ = floor((c - r_ * 65536.) / 256.), b_ = c - r_ * 65536. - g_ * 256.; vPic = pow(vec3(r_, g_, b_) / 255., vec3(2.2)); vPic = mix(vec3(dot(vPic, vec3(.3, .59, .11))), vPic, .8);
      p *= g; vec3 n = normal / max(iB.xyz, vec3(.01)); p.xz = turned(p.xz); n.xz = turned(n.xz);
      if (aInf.w > 2.5) { vec2 w = vec2(uWind.x, uWind.y) / max(uWind.z, .01); float U = uWind.z * (.5 + .75 * gustAt(uAt + vec2(iA.x, -iA.z))), tilt = 1.3 * (1. - smoothstep(1., 9.5, U)) + .05 * sin(uTime * 7. - position.x * 2.5); vec3 a = vec3(w.x * cos(tilt), -sin(tilt), w.y * cos(tilt)), q = normalize(vec3(-w.y, 0., w.x)), t = cross(q, a); p = (vec3(0., 6.3, 0.) + a * (position.x + .12) + t * position.y + q * position.z) * g; n = t * normal.y + q * normal.z; }
      if (sway > 0.) { vec2 at = uAt + vec2(iA.x, -iA.z), w = vec2(uWind.x, -uWind.y) / max(uWind.z, .5); float gu = gustAt(at + vec2(p.x, -p.z) * .6), U = uWind.z * (.35 + .9 * gu), ph = vSeed * 40.; vec2 L = w * sway * (U * U * .0042 * iB.y + U * .012 * sin(uTime * (1.7 + vSeed) + ph)) + vec2(sin(uTime * 7.1 + ph + position.y * 2.), cos(uTime * 8.2 + ph + position.x * 2.)) * sway * U * .0035; p.xz += L; p.y -= dot(L, L) / max(p.y, .8) * .5 + uWet * sway * .03 * p.y; }          // tips dip as they lean, so a tree keeps its length
      vN = normalMatrix * n; vNear = 1. - smoothstep(500., 3200., d); vec4 mv = modelViewMatrix * vec4(iA.xyz + p, 1.); vEye = mv.xyz; gl_Position = g < .004 ? vec4(0., 0., -9., 1.) : projectionMatrix * mv;
      #ifdef QUICK
      if (g >= .004) gl_Position.z = (log2(max(1e-6, (1. + gl_Position.w) * ${BIAS})) * logDepthBufFC - 1.) * gl_Position.w;
      #else
      #include <logdepthbuf_vertex>
      #endif
    }`,
  fragmentShader: `layout(location = 1) out highp vec4 gFace; uniform vec3 uSunV; varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec3 vC; varying vec3 vPic; varying vec4 vI; varying vec3 vEye; varying float vSeed; varying float vNear; varying vec3 vUp; uniform float uWet;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    ${NOISE}
    float h1(float n) { return fract(sin(n * 91.17) * 4375.85); }
    vec3 S(float r, float g, float b) { return pow(vec3(r, g, b) / 255., vec3(2.2)); }
    vec3 roof(float s) { return s < .27 ? S(172., 174., 170.) : s < .43 ? S(138., 138., 132.) : s < .60 ? S(140., 84., 56.) : s < .70 ? S(104., 64., 48.) : s < .80 ? S(150., 66., 52.) : s < .90 ? S(74., 106., 138.) : S(78., 116., 92.); }
    vec3 paint(float s) { return s < .20 ? S(158., 157., 150.) : s < .42 ? S(128., 129., 126.) : s < .52 ? S(150., 134., 124.) : s < .60 ? S(168., 160., 134.) : s < .70 ? S(136., 148., 152.) : s < .77 ? S(120., 90., 76.) : s < .92 ? S(182., 181., 174.) : S(136., 146., 130.); }
    void main() {
      vec3 N = normalize(vN), col = vC; float px = length(fwidth(vP)), m = floor(vI.x + .5), land = 1.5, close = 1. - smoothstep(.10, .55, px), s1 = h1(vSeed + .13), s2 = h1(vSeed + .57);
      #ifndef BUILT
      if (m == 1. || m == 7.) {                                                  // leaves: clumps, ragged edges, the colour of the real place from far away
        if (m == 7.) { if (!gl_FrontFacing) N = -N; if (close > .3 && vI.z > .28 && fract(length(vP.xz) * 1.9 + vP.y * .7) > .80 - .25 * vI.z) discard; N = normalize(N + vec3(0.)); } else {
          float a = n3(vP * 1.25 + vSeed * 50.), b = close > 0. ? n3(vP * 4.6) : .5, mid = 1. - smoothstep(.5, 1.7, px); vec3 v = normalize(-vEye); float edge = abs(dot(N, v)); if (mid > 0. && edge < (.80 * a - .16 + .30 * (b - .5) * close) * mid) discard; if (!gl_FrontFacing) { N = -N; col *= .45; }
          N = normalize(N + (n4(vP * 2.3 + 7.).xyz - .5) * (.55 + .7 * close)); col *= mix(1., .40 + 1.15 * a, .35 + .65 * vNear) * mix(1., .72 + .56 * b, close); }
        vec3 own = col * mix(vec3(1.), vec3(.82 + .5 * s1, .92 + .22 * s2, .75 + .4 * s1), .8); own *= clamp(dot(vPic, vec3(.3, .59, .11)) / .085, .60, 1.12); col = mix(vPic * 1.05, own, .30 + .62 * vNear) * mix(.36, 1.08, smoothstep(.42, 1., vI.y));
        float through = max(0., -dot(N, uSunV)) * (.35 + .65 * pow(max(0., dot(normalize(vEye), uSunV)), 2.)) * (1. - .9 * uWet); col *= 1. + vec3(.95, 1.10, .38) * 2.6 * through * (.4 + .6 * vI.y);          // sun through the leaves: dull green from in front, bright against the light
      } else
      #endif
      { if (!gl_FrontFacing) N = -N;
        #ifndef PLANT
        if (m == 2. && vL.y > .7) {                                              // flat roofs: weathered concrete, some fresh, some green with pots and moss, some under tin
          float a = n3(vP * vec3(.42, 1., .42) + vSeed * 60.), b = n3(vP * 1.9 + vSeed * 20.); vec3 c0 = s2 < .34 ? S(122., 119., 110.) : s2 < .58 ? S(150., 143., 128.) : s2 < .74 ? S(98., 96., 90.) : s2 < .86 ? S(168., 160., 146.) : s2 < .94 ? S(120., 128., 124.) : S(134., 92., 72.); col = c0 * (.62 + .52 * a + .22 * b); if (s1 > .62 || s2 > .9) col = mix(col, S(74., 96., 48.) * (.6 + .7 * b), smoothstep(.56, .72, a) * .85);
        } else if (m == 2.) {                                                           // plastered walls: floors of 3.1 m, windows, slab edges, rain stains under the roof
          float u = (abs(vL.x) > .5 ? vP.z : vP.x) + s1 * 3., v = vP.y, w = 2.4 + 1.5 * s2; vec2 c = vec2(u / w, v / 3.1), f = fract(c), id = floor(c); float aa = max(fwidth(c.x), fwidth(c.y)), show = 1. - smoothstep(.35, .8, aa); vec3 base = paint(s1) * (.86 + .28 * s2); float top = vI.w * 3.1; if (show <= 0.) col = mix(base * mix(.80, 1., smoothstep(.1, 1.8, v)) * (.92 - .16 * smoothstep(top - 5., top, v)), S(64., 70., 74.), .27); else { float k = h3(vec3(id, vSeed * 97.));
          float glass = smoothstep(.20, .20 + aa, f.x) * smoothstep(.80, .80 - aa, f.x) * smoothstep(.28, .28 + aa, f.y) * smoothstep(.80, .80 - aa, f.y) * step(.16, k), slab = smoothstep(.055 + aa, .055, f.y); vec2 tilt = vec2(h3(vec3(id, 3. + vSeed * 31.)), h3(vec3(id, 8. + vSeed * 31.))) - .5; float sky = pow(1. - abs(dot(normalize(N + vUp * tilt.y * .16 + cross(N, vUp) * tilt.x * .16), normalize(vEye))), 2.5); vec3 g = mix(S(38., 44., 48.), S(150., 164., 172.), .10 + .75 * sky); g = mix(g, S(158., 146., 122.) * (.8 + .3 * tilt.x), step(.74, k) * step(f.x, .30 + .4 * fract(k * 7.)) * .8); if (id.y < 1.) { glass = smoothstep(.10, .10 + aa, f.x) * smoothstep(.90, .90 - aa, f.x) * smoothstep(.85, .85 - aa, f.y); g = mix(S(58., 54., 50.), S(120., 86., 62.), step(.6, k)); }
          base *= mix(.66, 1., smoothstep(.1, 1.8, v)); float dirt = smoothstep(.45, .95, n3(vec3(u * 1.3, v * .16, vSeed * 30.)) * .7 + .5 * smoothstep(top - 5., top, v)); base *= mix(1., .66, dirt * .8); base = mix(base, base * .70, slab * show); g *= 1. - .62 * close * max(smoothstep(.70, .78, f.y), smoothstep(.29, .22, f.x)) * step(.5, id.y + .6); col = mix(mix(base, g, glass), mix(base, g, .30), 1. - show); }
        } else if (m == 3.) {                                                    // corrugated tin: sheets, ribs up close, rust that starts at the edges
          vec3 base = roof(s1); float rust = smoothstep(.52, .82, n3(vP * vec3(.55, .9, .55) + vSeed * 40.) * .75 + n3(vP * 2.1) * .3 + (s2 - .5) * .5), rib = .5 + .5 * sin(vP.x * 18.), lap = smoothstep(.05, .0, abs(fract(vP.x / 2.6 + .5) - .5)); col = mix(base, S(122., 70., 44.), rust * .75) * (1. - .22 * rib * (1. - smoothstep(.04, .14, px))) * (1. - .25 * lap * close);
        } else if (m == 8.) { col = mix(s2 < .35 ? S(150., 126., 94.) : s2 < .7 ? S(116., 96., 70.) : roof(h1(s1)), vC, .15) * (.85 + .3 * n3(vP * vec3(2.4, .5, 2.4))); }
        else if (m == 4.) {                                                      // limestone: grey and ochre streaks down the face, black under the lip, green wherever anything can hold on
          float a = n3(vec3(vP.x * .10, vP.y * .018, vP.z * .10) + vSeed * 20.), b = n3(vP * vec3(.045, .06, .045) + 5.), c = n3(vP * .35); vec3 up = normalize(vUp); float flat_ = dot(N, up); N = normalize(N + (vec3(a, c, b) - .5) * .9); col = mix(S(160., 158., 150.), S(168., 142., 112.), smoothstep(.52, .82, a) * .8); col = mix(col, S(74., 72., 68.), smoothstep(.55, .85, b) * .8) * (.8 + .4 * c); col = mix(col, S(52., 48., 42.), smoothstep(3.4, .8, vP.y) * .8);
          float gr = smoothstep(.10, .42, flat_ + (b - .5) * .9 + (c - .5) * .5); if (gr > 0.) { float t = n3(vP * .55 + 3.); N = normalize(mix(N, normalize(N + (vec3(t, c, n3(vP * .55 + 11.)) - .5) * 1.6 + up * .3), gr)); col = mix(col, mix(S(38., 58., 30.), S(84., 108., 52.), t) * (.75 + .5 * c), gr); }
        } else if (m == 5.) col *= .78 + .44 * n3(vP * .9 + vSeed * 9.) * (.7 + .6 * n3(vP * .23));
        else if (m == 6.) { land = -.22; col *= .8 + .5 * s1; }
        else if (m == 9.) { vec2 j = abs(fract(vP.xz / 7.5) - .5); float seam = smoothstep(.485 - px * .1, .5, max(j.x, j.y)) * (1. - smoothstep(.3, 1.2, px)); col *= (.84 + .30 * n3(vP * .13) * (.7 + .6 * n3(vP * 1.1))) * (1. - .35 * seam); }
        #ifndef BUILT
        else if (m == 11.) { float post = smoothstep(.45, .48, abs(fract((vP.x + vP.z) / 3.2) - .5)), rail = step(2.55, vP.y); if (post + rail < .5) { if (px < .035) { vec2 q = fract(vec2(vP.x + vP.z + vP.y, vP.x + vP.z - vP.y) * 5.); if (min(q.x, q.y) > .16) discard; } else if (mod(floor(gl_FragCoord.x) + 2. * floor(gl_FragCoord.y), 4.) > .5) discard; } if (px > 1.3) discard; }
        #endif
        else if (m == 12.) { col = mix(S(58., 78., 88.), S(120., 138., 142.), step(.5, h3(floor(vP * .45 + .3)))) * (.8 + .3 * n3(vP * .3)); }
        else if (m == 13.) col = vec3(9., 7.4, 4.6);
        else
        #endif
          col *= (.90 + .2 * n3(vP * 1.7 + vSeed * 9.)); col *= .45 + .55 * vI.y; }
      gl_FragColor = vec4(col, 1.); gFace = vec4(N * .5 + .5, land);
      #ifndef QUICK
      ${DEPTH.replace('NEARER', BIAS)}
      #endif
    }`,
});
export const shades = () => new THREE.ShaderMaterial({
  side: THREE.FrontSide, transparent: true, depthWrite: false,
  vertexShader: `${PLACE} uniform vec3 uSun; varying vec3 vQ;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      float d, g = grown(d); vec2 away = -normalize(uSun.xz), low = -uSun.xz / max(uSun.y, .2); vec3 p; float dark = (1. - smoothstep(1500., 3400., d)) * step(0., iC);
      if (aInf.x > 254.) { float h = normal.x * iB.y, r = normal.y * iB.x; vec2 side = vec2(-away.y, away.x); p = vec3(low * h + away * position.x * r / max(uSun.y, .2) * mix(1., .72, normal.z) + side * position.z * r, 0.).xzy; vQ = vec3(position.xz, normal.z); }
      else { p = stand(position, aInf.w); p.xz = turned(p.xz) + low * max(p.y, 0.); vQ = vec3(0.); }
      p *= g; p.y = .10; vec4 mv = modelViewMatrix * vec4(iA.xyz + p, 1.); gl_Position = g * dark < .004 ? vec4(0., 0., -9., 1.) : projectionMatrix * mv; vQ.z += 10. * floor(dark * 99.);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `layout(location = 1) out highp vec4 gFace; varying vec3 vQ; uniform float uShade;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    void main() { float dark = floor(vQ.z / 10.) / 99., star = vQ.z - floor(vQ.z / 10.) * 10., r = length(vQ.xy), a = 1.; if (r > 0.) { a = smoothstep(1., .62, r + .10 * sin(atan(vQ.y, vQ.x) * 7. + r * 9.)); if (star > .5) a = smoothstep(1., .85, r) * smoothstep(-.35, .45, cos(atan(vQ.y, vQ.x) * 11.) + .9 - r * 1.5); }
      gl_FragColor = vec4(0., 0., 0., a * .56 * uShade * dark); gFace = vec4(0.);
      ${DEPTH.replace('NEARER', '.9955')}
    }`,
});

const EXACT = new Set(['pond', 'yard', 'road', 'karst', 'karst2', 'kiln']), GREEN = new Set(['round', 'rain', 'palm', 'bamboo', 'banana', 'pine']), NEAR = [250, 1000], REACH = 6000, Z = 13, _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _p = new THREE.Vector3();
export class Bin {                                               // one shape at one detail level: a list that grows when it has to
  constructor(shape, material, name) { this.shape = shape; this.count = 0; this.mesh = new THREE.Mesh(shape, material); this.mesh.frustumCulled = false; this.mesh.name = name; this.mesh.visible = false; this.shadow = null; this.room(512); }
  room(n) { this.cap = n; this.data = new Float32Array(n * SIZE); this.buf = new THREE.InstancedInterleavedBuffer(this.data, SIZE, 1); this.buf.setUsage(THREE.DynamicDrawUsage); for (const s of [this.shape, this.shadow?.geometry]) if (s) this.dress(s); }
  dress(g) { g.setAttribute('iA', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(this.buf, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(this.buf, 1, 8)); }
  shade(geometry, material) { this.shadow = new THREE.Mesh(geometry, material); this.shadow.frustumCulled = false; this.shadow.renderOrder = 1; this.shadow.visible = false; this.dress(geometry); return this.shadow; }
  grow() { const old = this.data, was = this.buf; this.room(this.cap * 2); this.data.set(old); was.dispose?.(); this.shape.dispose(); this.shadow?.geometry.dispose(); }
  send(shaded) { const n = this.count; this.mesh.visible = n > 0; this.shape.instanceCount = n; if (this.shadow) { this.shadow.visible = !!shaded && n > 0; this.shadow.geometry.instanceCount = n; } if (n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * SIZE); this.buf.needsUpdate = true; } }
}
export class Planting {
  constructor(world, shared) {
    this.world = world; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.name = 'planting'; this.patches = new Map(); this.dirty = true; this.t = 0; this.last = new THREE.Vector3(); this.look = new THREE.Vector3(); this.on = true; this.amount = 1; this.waiting = 0; this.shown = 0; this.missing = 0;
    this.u = { uEye: { value: new THREE.Vector3() }, uLow: { value: 1 }, uWind: { value: new THREE.Vector4() }, uAt: { value: new THREE.Vector2() }, uTime: shared.uTime, uSun: { value: new THREE.Vector3(0, 1, 0) }, uShade: { value: 1 }, uWet: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uGrain3: grain }; this.solid = things(); this.plants = things('PLANT'); this.built = things('BUILT'); this.dark = shades(); for (const m of [this.solid, this.plants, this.built, this.dark]) Object.assign(m.uniforms, this.u);
    this.bins = KINDS.map((k) => { const b = build(k); return b.lods.map((g, l) => { const bin = new Bin(g, EXACT.has(k) ? this.solid : GREEN.has(k) ? this.plants : this.built, `${k}${l}`); bin.mesh.renderOrder = EXACT.has(k) ? 0 : l - 4; this.group.add(bin.mesh); if (b.shade && l < 2) this.group.add(bin.shade(l ? b.shade.clone() : b.shade, this.dark)); return bin; }); }); world.scene.add(this.group); this.fields = new Map();
  }
  /** The airfield shapes are made when you first come near one. */
  field(r) { let f = this.fields.get(r.id); if (f) return f; const h = bearing(r.le, r.he), one = (g, at, y) => { const b = new Bin(g, this.solid, r.id); b.data.set([0, 0, 0, h * D, 1, 1, 1, y, (150 << 16) | (145 << 8) | 130]); this.group.add(b.mesh); b.at = at; return b; }, body = one(airfield(r), offset(r.le, h, r.len / 2), 250.93); this.group.add(body.shade(body.shape.clone(), this.dark)); f = { bins: [body, ...[[320, 1], [r.len - 320, -1]].map(([a]) => one(windsock(), offset(offset(r.le, h, a), h - 90 * r.field.side, 82), 60.5))] }; this.fields.set(r.id, f); return f; }
  /** Everything visible once, so the shaders get compiled with the rest. */
  sample(on) { for (const k of ['round', 'block', 'pond']) { const b = this.bins[KINDS.indexOf(k)][0]; b.mesh.visible = on; b.shape.instanceCount = on ? 1 : 0; if (b.shadow) { b.shadow.visible = on; b.shadow.geometry.instanceCount = on ? 1 : 0; } } }
  /** Fetch the tiles around a place and forget the ones left behind. */
  gather(lat, lon, high) {
    const [fx, fy] = tileOf(lat, lon, Z), size = 4891.97 * Math.cos(lat * D), r = 7600 / size, want = []; this.missing = 0;
    if (high < 2600 && this.on) for (let y = Math.floor(fy - r); y <= fy + r; y++) for (let x = Math.floor(fx - r); x <= fx + r; x++) { const dx = Math.max(x - fx, fx - x - 1, 0), dy = Math.max(y - fy, fy - y - 1, 0), d = Math.hypot(dx, dy) * size; if (d < 7600) want.push([d, x, y]); }
    want.sort((a, b) => a[0] - b[0]); const keep = new Set();
    for (const [d, x, y] of want) { const k = `${x}/${y}`; keep.add(k); const p = this.patches.get(k); if (p?.data === undefined && d < 3500 && !p?.failed) this.missing++; if (p || this.waiting >= 3) continue; const q = { stop: new AbortController(), at: this.world.frameAt(latOf(y + .5, Z), lonOf(x + .5, Z), 0) }; this.patches.set(k, q); this.waiting++; ask('plant', [x, y, Z], q.stop.signal).then((o) => { Object.assign(q, o); this.dirty = true; }).catch((e) => { if (e.name === 'AbortError') return; q.failed = true; setTimeout(() => { if (this.patches.get(k) === q) this.patches.delete(k); }, 8000); }).finally(() => { this.waiting--; }); }
    for (const [k, p] of this.patches) if (!keep.has(k)) { const [x, y] = k.split('/').map(Number), d = Math.hypot(x + .5 - fx, y + .5 - fy) * size; if (d > 12500 || high > 3200) { p.stop.abort(); this.patches.delete(k); this.dirty = true; } }
  }
  /** lat, lon: under the jet. high: metres above the ground. wind: from windFrom(). */
  update(dt, lat, lon, high, wind, wet, force = false) {
    this.high = high; const u = this.u; u.uLow.value = 1 - smooth(1500, 2300, high); u.uShade.value = 1 - wet; u.uWet.value = wet; u.uWind.value.set(wind.x, wind.z, wind.speed, 0); this.group.visible = this.on && u.uLow.value > 0;
    if ((this.t -= dt) <= 0 || force) { this.t = .2; this.gather(lat, lon, high); } if (!this.group.visible) return;
    const c = this.world.camera, e = c.matrixWorld.elements; u.uSunV.value.copy(this.world.sun).transformDirection(c.matrixWorldInverse); const moved = this.last.distanceToSquared(c.position) > 70 * 70, turned = e[8] * this.look.x + e[9] * this.look.y + e[10] * this.look.z < .9965; if (!this.dirty && !moved && !turned && !force) { u.uEye.value.copy(c.position).applyMatrix4(this.back); return; }
    this.dirty = false; this.last.copy(c.position); this.look.set(e[8], e[9], e[10]); this.fill(lat, lon, c);
  }
  fill(lat, lon, c) {
    const g = this.group, back = (this.back ??= new THREE.Matrix4()), eye = this.u.uEye.value; this.world.frameAt(lat, lon, 0, g.matrix); g.matrixWorldNeedsUpdate = true; back.copy(g.matrix).invert(); eye.copy(c.position).applyMatrix4(back); this.u.uSun.value.copy(this.world.sun).transformDirection(back); this.u.uAt.value.set(...this.world.local);
    const see = _m.multiplyMatrices(c.matrixWorldInverse, g.matrix).elements.slice(), pr = c.projectionMatrix.elements, tx = 1 / pr[0] + .25, ty = 1 / pr[5] + .25, sx = Math.hypot(1, tx), sy = Math.hypot(1, ty), n = KINDS.length, ex = eye.x, ey = eye.y, ez = eye.z, amount = this.amount; let shown = 0; for (const b of this.bins) for (const q of b) q.count = 0;
    const list = []; for (const p of this.patches.values()) if (p.data) { const q = _p.setFromMatrixPosition(p.at); list.push([q.distanceToSquared(c.position), p]); } list.sort((a, b) => a[0] - b[0]);       // near things are drawn first and hide the rest
    for (const [, p] of list) {
      const M = _m.multiplyMatrices(back, p.at).elements, half = Math.hypot(p.w, p.d) / SUB / 2, index = p.index, data = p.data;
      for (let s = 0; s < SUB * SUB; s++) {
        const lx = ((s % SUB + .5) / SUB - .5) * p.w, lz = (((s / SUB) | 0) + .5) / SUB * p.d - p.d / 2; let first = -1; for (let k = 0; k < n; k++) if (index[(s * n + k) * 2 + 1]) { first = index[(s * n + k) * 2]; break; } if (first < 0) continue; const ly = data[first * SIZE + 1], cx = M[0] * lx + M[4] * ly + M[8] * lz + M[12], cy = M[1] * lx + M[5] * ly + M[9] * lz + M[13], cz = M[2] * lx + M[6] * ly + M[10] * lz + M[14], d = Math.hypot(cx - ex, cy - ey, cz - ez) - half - 60; if (d > REACH) continue;
        const vx = see[0] * cx + see[4] * cy + see[8] * cz + see[12], vy = see[1] * cx + see[5] * cy + see[9] * cz + see[13], vz = -(see[2] * cx + see[6] * cy + see[10] * cz + see[14]), R = half + 220; if (vz < -R || Math.abs(vx) - tx * vz > R * sx || Math.abs(vy) - ty * vz > R * sy) continue;
        const least = Math.max(4, d / 100);
        for (let k = 0; k < n; k++) {
          const at = (s * n + k) * 2; let c_ = index[at + 1]; if (!c_) continue; if (amount < 1 && k < 6) c_ = Math.ceil(c_ * amount); const bins = this.bins[k], levels = bins.length - 1;
          for (let i = index[at], e_ = i + c_; i < e_; i++) {
            const o = i * SIZE, far = data[o + 7]; if (far < least) break; const x = data[o], y = data[o + 1], z = data[o + 2], X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Q = M[2] * x + M[6] * y + M[10] * z + M[14], dd = (X - ex) ** 2 + (Y - ey) ** 2 + (Q - ez) ** 2, f = Math.floor(far) * 100; if (dd > f * f) continue;
            const l = Math.min(levels, dd < NEAR[0] * NEAR[0] ? 0 : dd < NEAR[1] * NEAR[1] ? 1 : 2), b = bins[l]; if (b.count >= b.cap) b.grow(); const t = b.count++ * SIZE, a = b.data; a[t] = X; a[t + 1] = Y; a[t + 2] = Q; a[t + 3] = data[o + 3]; a[t + 4] = data[o + 4]; a[t + 5] = data[o + 5]; a[t + 6] = data[o + 6]; a[t + 7] = far; a[t + 8] = data[o + 8]; shown++;
          }
        }
      }
    }
    for (const r of RUNWAYS) { const near = distance([lat, lon], r.le) < 16000; if (!near && !this.fields.has(r.id)) continue; for (const b of this.field(r).bins) { b.count = near ? 1 : 0; if (near) { const q = _p.setFromMatrixPosition(this.world.frameAt(b.at[0], b.at[1], r.elev, _w)).applyMatrix4(back); b.data[0] = q.x; b.data[1] = q.y; b.data[2] = q.z; } b.send(this.u.uShade.value > .02 && b.shadow); } }
    const shaded = this.u.uShade.value > .02; for (const b of this.bins) for (const q of b) q.send(shaded); this.shown = shown;
  }
}
export { LEVELS };
