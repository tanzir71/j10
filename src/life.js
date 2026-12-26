// Life low down: fishing boats, longtails and river launches with their wakes, and egrets and kites over the delta.
// Where a boat is comes from the clock, so nothing is stored or loaded. Everything stands in one group, laid out around a point near the jet.
import * as THREE from 'three';
import { MEGHNA, WATERS, bearing, distance, offset } from './places.js';
import { FLEET, boatyard } from './models.js';
import { Bin, shades, things } from './planting.js';
import { NOISE, grain } from './noise.js';
import { D, smooth } from './sources.js';

const R = 6371000, TAU = Math.PI * 2;
const rnd = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// length and beam in metres, speed in m/s, how far away it is still drawn in metres, and where each level of detail takes over
const BOAT = { moon: { L: 10.5, W: 2.5, v: [2.7, 3.6], far: 4500, lod: [220, 800] }, trawler: { L: 16, W: 4.6, v: [3.9, 5.2], far: 6500, lod: [260, 1100] }, longtail: { L: 11.5, W: 1.75, v: [5.5, 8], far: 4500, lod: [220, 800] }, launch: { L: 58, W: 11, v: [5.6, 7.2], far: 12000, lod: [700, 3000] } };

// ---- the wake: ship waves worked out exactly (a 19.5 degree wedge, crests set by the speed), with churned water behind the stern and a curl at the bow.
// It is painted into the surface picture: xy tilts the water, z marks it, and the colour's fourth number carries the foam. The sea and river shaders in world.js do the rest
const wake = (u) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: u,
  vertexShader: `attribute vec4 wA; attribute vec4 wB; uniform float uLow; varying vec4 vB; varying vec4 vS; varying vec4 vT;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      float v = wB.x, W = wB.y, L = wB.z, len = L + v * (L > 30. ? 120. : 62.), s = position.x * position.x * len, half_ = W * .5 + 2. + s * .40, t = position.z * half_, yaw = wA.w - wB.w * s;       // a turning boat drags a bent wake
      vec2 q = vec2(L * .5 - s, t + wB.w * s * s * .5); float c = cos(wA.w), n = sin(wA.w); vec3 p = wA.xyz + vec3(q.x * c - q.y * n, .10, q.x * n + q.y * c); vB = wB; vS = vec4(s, t, len, uLow); vT = vec4(cos(yaw), sin(yaw), p.x, p.z);
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `layout(location = 1) out highp vec4 gFace; varying vec4 vB; varying vec4 vS; varying vec4 vT; uniform vec2 uAt; uniform float uTime;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    ${NOISE}
    void main() {
      float s = vS.x, t = abs(vS.y), v = vB.x, W = vB.y, L = vB.z, k0 = 9.81 / (v * v), px = max(length(fwidth(vS.xy)) * .7, .01), x = max(s - L * .04, .4), q = t / x, end = 1. - smoothstep(.45, 1., s / vS.z), sd = sign(vS.y); vec2 w = uAt + vec2(vT.z, -vT.w), sl = vec2(0.);
      float wedge = smoothstep(.392 + .45 * W / x, .325, q), qq = min(q, .3530), r2 = max(1. - 8. * qq * qq, 0.), r = r2 / sqrt(r2 + .05) * 1.0247, cusp = min(1.25, .50 / sqrt(r + .05)), crest = 0.;
      for (int i = 0; i < 2; i++) {                                              // one set of waves follows the boat, the other opens to the sides
        float p = i == 0 ? (1. - r) / max(4. * qq, 1e-3) : mix((1. + r) / (4. * max(qq, .03)), .7071, smoothstep(.20, .31, q)), g = sqrt(1. + p * p), k = k0 * g * g, a = (i == 0 ? .10 : .46 * exp(-1.2 * max(p - .7, 0.))) * cusp * pow(W * 6. / (W * 6. + x), .42) * (1. - smoothstep(.16, .5, px * k / 6.283)), ph = k0 * x * (1. + p * qq) * g;
        sl += vec2(-1., sd * p) / g * a * cos(ph); if (i == 1) crest = sin(ph) * (1. - smoothstep(.16, .5, px * k / 6.283)); }
      sl *= wedge * end; float back = s - L * .93, age = max(back, 0.) / v, wide = W * (.34 + .05 * sqrt(max(back, 0.) / W) * 2.2), a = n3(vec3(w / 2.3, 3.)), b = n3(vec3(w / .62, uTime * .35)), c = n3(vec3(w / 9., 7.)), fine = 1. - smoothstep(.5, 3., px), lace = mix(.42, smoothstep(.40, .74, a * .55 + b * .45), fine);
      float churn = step(0., back) * smoothstep(wide * 1.25, wide * .55, t + (c - .5) * W * .5), foam = churn * (exp(-age / 2.6) * (.65 + .35 * lace) + .80 * exp(-age / 13.) * lace + .36 * exp(-age / 38.) * lace * smoothstep(.30, .62, c));                 // three ages: solid, lace, streaks
      foam += (1. - smoothstep(.10, .34, abs(t - W * .5 * smoothstep(0., .4, s / L) - s * .10) / (W * .34 + s * .05))) * exp(-s / (L * .8)) * (.55 + .45 * lace) * smoothstep(1., 4., v) * (1. - smoothstep(L * .9, L * 1.35, s)) * 1.2;                                                          // the curl thrown off the bow
      foam += smoothstep(-.1, .95, crest) * smoothstep(.20, .33, q) * wedge * exp(-s / (L * 1.6 + v * 5.)) * lace * smoothstep(2.5, 6., v) * .6; foam = clamp(foam, 0., 1.) * end * vS.w;
      vec2 e = (vec2(vT.x, -vT.y) * sl.x + vec2(-vT.y, -vT.x) * sl.y) * vS.w; if (foam < .004 && dot(e, e) < 1e-6) discard; gl_FragColor = vec4(0., 0., 0., foam); gFace = vec4(e, 4., 0.);
      #if defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      gl_FragDepth = log2(vFragDepth * .9985) * logDepthBufFC * .5;
      #endif
    }`,
});

// ---- birds, a quarter larger than life so you can see them at this speed: a dozen triangles each, wings bent in two places. Out of the way of the jet's path long before it arrives
const bird = (kind) => { const P = [], K = [], tri = (...v) => v.forEach(([x, y, z, k]) => { P.push(x, y, z); K.push(k); }), slim = kind === 'egret', n = slim ? .34 : .24, t = slim ? .62 : .42, w = slim ? .046 : .055;
  tri([0, .02, -n, 0], [-w, 0, .04, 0], [w, 0, .04, 0]); tri([0, -.05, -.02, 0], [w, 0, .04, 0], [-w, 0, .04, 0]); if (slim) tri([-w, 0, .04, 0], [0, 0, t * .5, 0], [w, 0, .04, 0]), tri([-.012, 0, .24, 2], [0, -.01, t, 2], [.012, 0, .24, 2]), tri([0, .02, -n, 3], [-.012, .01, -n + .07, 3], [.012, .01, -n + .07, 3]); else tri([-w, 0, .04, 0], [-.07, 0, t, 0], [0, 0, t * .82, 0]), tri([w, 0, .04, 0], [0, 0, t * .82, 0], [.07, 0, t, 0]), tri([-w, 0, .04, 0], [0, 0, t * .82, 0], [w, 0, .04, 0]);
  for (const s of [-1, 1]) { const A = [s * .03, 0, -.08, 1], B = [s * .03, 0, .12, 1], C = [s * .25, 0, -.13, 1], E = [s * .25, 0, .11, 1], F = [s * .5, 0, slim ? .02 : .05, 1], G = [s * .42, 0, slim ? .12 : .15, 1]; tri(A, C, B); tri(C, E, B); tri(C, F, E); tri(F, G, E); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); return g; };
const feather = (u) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: u,
  vertexShader: `attribute float aK; attribute vec4 bA; attribute vec4 bB; uniform float uTime; uniform vec3 uJet; uniform vec4 uGo; uniform float uFloor; varying vec3 vN; varying float vK; varying float vW;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      float seed = bA.w, kite = step(1.5, bB.w), rate = mix(17., 13., kite) * (.9 + .2 * fract(seed * 7.3)), rest = mix(.86, .16 + .84 * smoothstep(.75, .95, sin(uTime * .5 + seed * 40.)), kite);
      vec3 c = bA.xyz + vec3(sin(uTime * .9 + seed * 30.), sin(uTime * 1.3 + seed * 50.) * .7, cos(uTime * .8 + seed * 21.)) * .5, rel = c - uJet; float along = dot(rel, uGo.xyz), near_ = uGo.w * (along > 0. ? smoothstep(1050., 230., along) : exp(along / 900.)); vec3 off = rel - uGo.xyz * along; float d = length(off);
      vec3 flee = normalize(vec3(off.x, off.y * .30 + .22 * d + .02, off.z) + vec3(sin(seed * 90.), .3, cos(seed * 90.)) * .25 * max(4., d * .2)); c += flee * near_ * (sqrt(d * d + 62. * 62.) - d) * (.9 + .5 * fract(seed * 13.)); rest = max(rest, near_ * step(-200., along)); rate *= 1. + .5 * near_; c.y = max(c.y, uFloor);
      float ph = uTime * rate + seed * 60., up = sin(ph) * .62 * rest + mix(.10, .20, kite), out_ = sin(ph - 1.1) * .75 * rest - .05, sx = sign(position.x), x = abs(position.x); vec3 p = position, n = vec3(0., 1., 0.);
      if (aK == 1.) { float a = min(x, .25), b = x - a; p.x = sx * (a * cos(up) + b * cos(up + out_)); p.y += a * sin(up) + b * sin(up + out_); float t = x > .3 ? up + out_ : up; n = vec3(-sx * sin(t), cos(t), .12); } else p.y -= sin(ph) * .035 * rest;
      vec2 f = normalize(bB.xy + flee.xz * near_ * .8), r = vec2(-f.y, f.x); p *= bB.z; vec3 q = vec3(r.x * p.x - f.x * p.z, p.y, r.y * p.x - f.y * p.z); n = vec3(r.x * n.x - f.x * n.z, n.y, r.y * n.x - f.y * n.z); vN = normalMatrix * n; vK = aK; vW = kite + (aK == 1. ? smoothstep(.2, .5, x) * .5 : 0.);
      vec4 mv = modelViewMatrix * vec4(c + q, 1.); gl_Position = projectionMatrix * mv;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `layout(location = 1) out highp vec4 gFace; varying vec3 vN; varying float vK; varying float vW;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      vec3 col = vW < .9 ? (vK == 2. ? vec3(.02, .02, .018) : vK == 3. ? vec3(.40, .26, .05) : vec3(.80, .79, .74)) : mix(vec3(.105, .062, .034), vec3(.030, .020, .013), (vW - 1.) * 2.); gl_FragColor = vec4(col, 1.); gFace = vec4(normalize(vN) * (gl_FrontFacing ? 1. : -1.) * .5 + .5, 1.5);
    }`,
});

class Swarm {                                             // one kind of bird, all flocks in one draw
  constructor(kind, material, n) { this.n = n; this.geo = bird(kind); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('bA', this.a); this.geo.setAttribute('bB', this.b); this.geo.instanceCount = 0; this.mesh = new THREE.Mesh(this.geo, material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = kind; }
  send(c) { this.geo.instanceCount = c; this.mesh.visible = c > 0; if (c) this.a.needsUpdate = this.b.needsUpdate = true; }
}

export class Life {
  constructor(world, shared) {
    this.world = world; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.name = 'life'; this.on = true; this.back = new THREE.Matrix4(); this.boats = []; this.flocks = []; this.turn = 0; this.rand = rnd(77); const P = world.planting.u;
    const u = (this.u = { ...P, uTime: shared.uTime, uEye: { value: new THREE.Vector3() }, uLow: { value: 1 }, uAt: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGrain3: grain, uJet: { value: new THREE.Vector3() }, uGo: { value: new THREE.Vector4(0, 0, -1, 0) }, uFloor: { value: -1e4 } });
    this.paint = things('BUILT'); this.dark = shades(); Object.assign(this.paint.uniforms, u); Object.assign(this.dark.uniforms, u);
    this.bins = Object.fromEntries(FLEET.map((k) => { const y = boatyard(k), b = y.lods.map((g, l) => { const q = new Bin(g, this.paint, `${k}${l}`); this.group.add(q.mesh); if (l < 2) this.group.add(q.shade(l ? y.shade.clone() : y.shade, this.dark)); return q; }); return [k, b]; }));
    { const n = 40, m = 9, p = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) { p.push(i / n, 0, (j / (m - 1)) * 2 - 1); if (i < n && j < m - 1) { const a = i * m + j; ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } } const g = (this.trail = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.wA = new THREE.InstancedBufferAttribute(new Float32Array(256 * 4), 4); this.wB = new THREE.InstancedBufferAttribute(new Float32Array(256 * 4), 4); for (const a of [this.wA, this.wB]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('wA', this.wA); g.setAttribute('wB', this.wB); g.instanceCount = 0; this.wakes = new THREE.Mesh(g, wake(u)); this.wakes.frustumCulled = false; this.wakes.visible = false; this.wakes.renderOrder = 2; this.group.add(this.wakes); }
    const f = feather(u); this.egrets = new Swarm('egret', f, 260); this.kites = new Swarm('kite', f, 40); this.group.add(this.egrets.mesh, this.kites.mesh); world.scene.add(this.group);
    // the launches keep to the right side of the river
    this.river = { p: MEGHNA, at: [0] }; for (let i = 1; i < MEGHNA.length; i++) this.river.at.push(this.river.at[i - 1] + distance(MEGHNA[i - 1], MEGHNA[i])); this.river.len = this.river.at[this.river.at.length - 1];
  }
  /** Everything visible once, so the shaders get compiled with the rest. */
  sample(on) { for (const b of [this.bins.trawler[0], this.bins.launch[0]]) { b.count = on ? 1 : 0; b.send(true); } this.trail.instanceCount = on ? 1 : 0; this.wakes.visible = on; this.egrets.send(on ? 1 : 0); this.kites.send(on ? 1 : 0); }
  local(lat, lon) { const e = (lon - this.at[1]) * D * R * Math.cos(this.at[0] * D), n = (lat - this.at[0]) * D * R; return [e, -n, (e * e + n * n) / (2 * R)]; }
  /** Who is out today, at one stretch of water. */
  crew(w, i) { const r = rnd(9176 + i * 577 + [...w.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)), pick = r(); let sum = 0, kind = w.mix[0][0]; for (const [k, share] of w.mix) { if (pick < (sum += share)) { kind = k; break; } } const b = { kind: kind === 'trawler' ? ['trawler', 'trawler2', 'trawler3'][(r() * 3) | 0] : kind, spec: BOAT[kind], r, w, tries: 0, seed: r() * .97 }; this.course(b); return b; }
  course(b) { const r = b.r, s = b.spec, a = Math.sqrt(r()) * b.w.km * 1000; b.home = offset(b.w.at, r() * 360, a); b.a = 500 + r() * 1300; b.b = b.a * (.5 + r() * .35); b.turn = r() * TAU; b.ph = r() * TAU; b.still = r() < .30; b.v = (r() < .5 ? -1 : 1) * (s.v[0] + r() * (s.v[1] - s.v[0])); b.good = 0; b.arc = [0]; for (let i = 1; i <= 48; i++) { const p = this.spot(b, ((i - 1) / 48) * TAU), q = this.spot(b, (i / 48) * TAU); b.arc.push(b.arc[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); } if (++b.tries > 14) b.lost = true; }
  /** Look at the ground under a boat's round, one point at a time. A round that touches land is thrown away. Boats that passed are looked at again, slowly, because the ground sharpens. */
  survey(n) { const L = this.boats.filter((b) => !b.lost && !b.river); for (let i = 0; i < n && L.length; i++) { const b = L[this.turn++ % L.length], k = b.good % 24, [e, s] = this.spot(b, b.still ? b.ph : (k / 24) * TAU), h = this.world.heightAt(b.home[0] - s / R / D, b.home[1] + e / (R * Math.cos(b.home[0] * D)) / D); if (h === null || h === undefined) continue; if (h > .3) this.course(b); else b.good++; } }
  /** Where on its round a boat is, at an even speed. */
  angle(b, t) { const L = b.arc[48], s = (((b.ph / TAU) * L + b.v * t) % L + L) % L; let lo = 0, hi = 48; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b.arc[m] <= s) lo = m; else hi = m; } return ((lo + (s - b.arc[lo]) / (b.arc[hi] - b.arc[lo])) / 48) * TAU; }
  spot(b, t) { const c = Math.cos(b.turn), s = Math.sin(b.turn), x = b.a * Math.cos(t), y = b.b * Math.sin(t); return [x * c - y * s, x * s + y * c]; }
  along(s) { const { p, at, len } = this.river, one = (q) => { q = Math.min(len, Math.max(0, q)); let i = 1; while (i < at.length - 1 && at[i] < q) i++; const f = (q - at[i - 1]) / (at[i] - at[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]; }; let a = 0, o = 0; for (let k = -3; k <= 3; k++) { const q = one(s + k * 130); a += q[0] / 7; o += q[1] / 7; } return [a, o]; }
  /** s: the jet. at: lat, lon under it. agl: metres above the ground. */
  update(dt, s, at, agl, wet, t) {
    const g = this.group, u = this.u, high = s.p[1], c = this.world.camera; g.visible = this.on && high < 9000; if (!g.visible) return;
    if (!this.at || distance(this.at, at) > 5000) { this.at = [...at]; this.world.frameAt(at[0], at[1], 0, g.matrix); g.matrixWorldNeedsUpdate = true; this.back.copy(g.matrix).invert(); u.uSun.value.copy(this.world.sun).transformDirection(this.back); u.uAt.value.set((at[1] * 111320 * Math.cos(at[0] * D)) % 40000, (at[0] * 110574) % 40000);
      const want = WATERS.filter((w) => distance(w.at, at) < w.km * 1000 + 16000), old = new Map(this.boats.map((b) => [b.id, b])); this.boats = []; for (const w of want) for (let i = 0; i < w.n; i++) { const id = w.id + i; this.boats.push(old.get(id) ?? Object.assign(this.crew(w, i), { id })); } if (MEGHNA.some((p) => distance(p, at) < 24000)) for (let i = 0; i < 26; i++) { const r = rnd(4400 + i * 91); this.boats.push(old.get('m' + i) ?? { id: 'm' + i, kind: 'launch', spec: BOAT.launch, river: true, way: i % 2 ? 1 : -1, v: 5.6 + r() * 1.6, from: (i / 26 + r() * .02) * this.river.len, side: 90 + r() * 90, seed: r() * .97, good: 1 }); } }
    u.uEye.value.copy(c.position).applyMatrix4(this.back); u.uSun.value.copy(this.world.sun).transformDirection(this.back); u.uLow.value = 1 - smooth(5500, 8500, high); this.survey(this.eager ? 500 : this.boats.some((b) => !b.lost && !b.river && b.good < 24) ? 40 : 8);
    const E = u.uEye.value; for (const k of FLEET) for (const b of this.bins[k]) b.count = 0; let wakes = 0;
    for (const b of this.boats) {
      if (b.lost || (!b.river && b.good < 24)) continue; let lat, lon, yaw, v = 0, bend = 0, y = 0;
      if (b.river) { const q = (((b.from + b.way * b.v * t) % this.river.len) + this.river.len) % this.river.len, p = this.along(q), n = this.along(q + 20 * b.way), h = bearing(p, n), far = Math.min(q, this.river.len - q); if (far < 200) continue; [lat, lon] = offset(p, h + 90, b.side); if (distance([lat, lon], at) > b.spec.far * 1.1) continue; yaw = (h - 90) * D; v = b.v; b.tall ??= 0; if ((b.look = (b.look ?? 0) - 1) < 0) { b.look = 40; b.tall = Math.max(0, this.world.heightAt(lat, lon) ?? 0); } y = b.tall; const h2 = bearing(n, this.along(q + 40 * b.way)); bend = ((((h2 - h + 540) % 360) - 180) * D) / 20; }
      else { const th = b.still ? b.ph : this.angle(b, t), [e, z] = this.spot(b, th); lat = b.home[0] - z / R / D; lon = b.home[1] + e / (R * Math.cos(b.home[0] * D)) / D; if (b.still) yaw = b.turn + .12 * Math.sin(t * .11 + b.ph); else { const c_ = Math.cos(b.turn), s_ = Math.sin(b.turn), way = Math.sign(b.v), x1 = -b.a * Math.sin(th) * way, y1 = b.b * Math.cos(th) * way, x2 = -b.a * Math.cos(th), y2 = -b.b * Math.sin(th); v = Math.abs(b.v); yaw = Math.atan2(x1 * s_ + y1 * c_, x1 * c_ - y1 * s_); bend = (x1 * y2 - y1 * x2) / Math.hypot(x1, y1) ** 3; } }
      const [X, Z, drop] = this.local(lat, lon), Y = y - drop + (b.river ? 0 : .10 * Math.sin(t * 1.4 + b.ph * 9) - .05), d = Math.hypot(X - E.x, Y - E.y, Z - E.z); if (d > b.spec.far) continue;
      const q = this.bins[b.kind][d < b.spec.lod[0] ? 0 : d < b.spec.lod[1] ? 1 : 2], o = q.count++ * 9, a = q.data; if (q.count >= q.cap) q.count--; a[o] = X; a[o + 1] = Y; a[o + 2] = Z; a[o + 3] = yaw; a[o + 4] = a[o + 5] = a[o + 6] = 1; a[o + 7] = Math.round(b.spec.far / 66) + b.seed; a[o + 8] = 0x808080;
      if (v > .5 && wakes < 256) { this.wA.setXYZW(wakes, X, y - drop, Z, yaw); this.wB.setXYZW(wakes, v, b.spec.W, b.spec.L, bend); wakes++; }
    }
    for (const k of FLEET) for (const b of this.bins[k]) b.send(wet < .9); this.trail.instanceCount = wakes; this.wakes.visible = wakes > 0; if (wakes) this.wA.needsUpdate = this.wB.needsUpdate = true; this.shown = wakes;
    this.fly(dt, s, at, agl, wet, t);
  }
  /** Egrets cross the fields in loose lines, kites turn slowly over the towns. New ones come in ahead of the jet, never close to it. */
  fly(dt, s, at, agl, wet, t) {
    const [lat, lon] = at, u = this.u, home = lat > 21.3 && lat < 26.7 && lon > 88 && lon < 92.5 && agl < 700, r = this.rand, want = home ? (wet > .4 ? 6 : 19) : 0, hd = Math.atan2(s.v[0], -s.v[2]) / D, sky = s.p[1]; if (!home && !this.flocks.length) { this.egrets.send(0); this.kites.send(0); return; }
    this.flocks = this.flocks.filter((f) => { const d = distance(at, f.at), side = Math.abs(((bearing(at, f.at) - hd + 540) % 360) - 180); return home && d < 2900 && !(d > 700 && side > 110); });
    for (let i = 0; this.flocks.length < want && i < 3; i++) { const first = !this.seeded, d = first ? 260 + r() * 2000 : 1500 + r() * 1100, p = offset(at, hd + (r() + r() - 1) * (first ? 60 : 48), d), h = this.world.heightAt(...p); if (h === null || h === undefined || h < .8 || h > 90) continue; const kite = r() < .34 && wet < .4, n = kite ? 2 + ((r() * 3) | 0) : 5 + ((r() * 15) | 0), way = r() * 360, seat = []; for (let k = 0; k < n; k++) { const j = k - n / 2; seat.push(kite ? [r() * TAU, 25 + r() * 60, (r() - .5) * 40, r()] : [j * (1.7 + r()) + (r() - .5) * 2, Math.abs(j) * (1.3 + r()) + r() * 3, (r() - .5) * 3 + Math.sin(k) * .8, r()]); } this.flocks.push({ kite, at: p, ground: h, h: kite ? 55 + r() * 130 : 9 + r() * r() * 70, way, v: kite ? 3 : 10.5 + r() * 3, seat, ph: r() * 9 }); }
    if (this.flocks.length >= want) this.seeded = true; let a = 0, b = 0; const A = this.egrets, K = this.kites; u.uFloor.value = -1e4;
    for (const f of this.flocks) { f.at = offset(f.at, f.way, f.v * dt); if ((f.look = (f.look ?? 0) - dt) < 0) { f.look = 2; f.ground = this.world.heightAt(...f.at) ?? f.ground; } f.lift = (f.lift ?? f.ground) + (f.ground - (f.lift ?? f.ground)) * Math.min(1, dt); const [X, Z, drop] = this.local(...f.at), y = f.lift + f.h - drop, w = f.way * D + Math.sin(t * .13 + f.ph) * .3, fe = Math.sin(w), fs = -Math.cos(w);
      for (const [p, q, e, sd] of f.seat) if (f.kite) { if (b >= K.n) break; const th = p + (t * 8.5) / q; K.a.setXYZW(b, X + Math.cos(th) * q, y + e, Z + Math.sin(th) * q, sd); K.b.setXYZW(b++, -Math.sin(th), Math.cos(th), 1.8, 2); } else { if (a >= A.n) break; A.a.setXYZW(a, X - fs * p - fe * q, y + e, Z + fe * p - fs * q, sd); A.b.setXYZW(a++, fe, fs, 1.24 + .16 * sd, 1); } }
    A.send(a); K.send(b); const V = Math.hypot(...s.v), [jx, jz, jd] = this.local(lat, lon); u.uJet.value.set(jx, sky - jd, jz); if (V > 1) u.uGo.value.set(s.v[0] / V, s.v[1] / V, s.v[2] / V, smooth(20, 60, V));
  }
}
