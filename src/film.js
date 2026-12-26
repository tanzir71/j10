// The camera's own look, in the order light really meets it: blur of the world, the jet placed sharp in the same light, glow and exposure, edges, then the lens and the print.
// Numbers come from Tanzir's game-realism recipes. Every blur, the drops and the grain have a switch.
import * as THREE from 'three';
import { BloomEffect, Effect, EffectAttribute, EffectPass, FXAAEffect, Pass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
const U = (o) => new Map(Object.entries(o).map(([k, v]) => [k, new THREE.Uniform(v)]));

/** Motion blur for a full 1/60 s shutter, and a lens focused on the jet. The jet is drawn after this, so it is always sharp and never smears into the ground. */
class Blur extends Effect {
  constructor(camera) {
    super('Blur', `uniform mat4 uPrev; uniform vec4 uP; uniform float uFar; uniform float uShut; uniform float uFarPx; uniform float uNearPx; uniform float uFocus; uniform float uBack; uniform float uN; uniform float uTurn; uniform vec3 uSunAt; uniform vec3 uRush;
      vec3 safe(vec3 a) { float s = a.r + a.g + a.b; return (s >= 0. && s < 1e5) ? min(a, vec3(1.6)) : vec3(.02); }                       // one broken pixel would otherwise grow into a disc
      void mainImage(const in vec4 c, const in vec2 uv, const in float depth, out vec4 o) {
        float w = exp2(depth * log2(uFar + 1.)) - 1.; vec2 n = uv * 2. - 1.; vec3 v = vec3((n.x + uP.z) * w / uP.x, (n.y + uP.w) * w / uP.y, -w); float d = length(v);
        vec4 q = uPrev * vec4(v, 1.); vec2 m = q.w > .1 ? (uv - (q.xy / q.w * .5 + .5)) * uShut  : vec2(0.); m += (uv - uRush.xy) * uRush.z * smoothstep(.06, .5, length((uv - uRush.xy) * vec2(1., resolution.y / resolution.x))); float l = length(m); m *= min(1., .075 / max(l, 1e-5)); l = length(m * resolution);
        float k = resolution.y / 1080., r = (smoothstep(uFocus + 4., uFocus * 4. + 46., d) * uFarPx * mix(1., .34, smoothstep(5000., 40000., d) * (1. - uBack)) + (1. - smoothstep(uFocus * .35, uFocus, d)) * uNearPx) * k;     // peaks and islands stay readable, the ground rushing below goes soft
        vec3 shaft = vec3(0.); if (uSunAt.z > 0.) { vec2 st = (uSunAt.xy - uv) * .075, p = uv; float w_ = 1.; for (int i = 0; i < 10; i++) { p += st; vec3 x = min(texture2D(inputBuffer, clamp(p, .002, .998)).rgb, vec3(.5)); shaft += x * smoothstep(.09, .20, dot(x, vec3(.3, .6, .1))) * w_; w_ *= .90; } vec2 a_ = (uSunAt.xy - uv) * vec2(resolution.x / resolution.y, 1.); shaft *= .06 * uSunAt.z * exp(-dot(a_, a_) * 2.2) * vec3(1., .88, .66); }       // beams between clouds and hills, when the sun is near the picture
        if (l < .6 && r < .35) { o = vec4(c.rgb + shaft, c.a); return; } float take = clamp(4. + l + r * 2., 5., uN);        // a short smear needs few looks
        vec3 h_ = fract(vec3(gl_FragCoord.xyx) * .1031 + uTurn * .0713); h_ += dot(h_, h_.yzx + 33.33); float j = fract((h_.x + h_.y) * h_.z) * .8 + .1; vec3 s = safe(c.rgb); float t = 1.;
        for (int i = 0; i < 16; i++) { if (float(i) >= take) break; float f = (float(i) + j) / take, a = float(i) * 2.39996 + j * 6.28; vec2 z = clamp(uv + vec2(cos(a), sin(a)) * sqrt(f) * r * texelSize + m * (f - .5), vec2(.001), vec2(.999)); vec3 x = safe(texture2D(inputBuffer, z).rgb); float g = 1. + r * .35 * smoothstep(.10, .30, dot(x, vec3(.3, .6, .1))); s += x * g; t += g; }     // bright points open into discs
        o = vec4(s / t + shaft, c.a); }`, { attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION, uniforms: U({ uN: 10, uPrev: new THREE.Matrix4(), uP: new THREE.Vector4(), uFar: camera.far, uShut: 0, uFarPx: 1, uNearPx: 2, uFocus: 24, uBack: 0, uTurn: 0, uSunAt: new THREE.Vector3(), uRush: new THREE.Vector3(.5, .5, 0) }) });
  }
  set samples(n) { this.uniforms.get('uN').value = Math.min(16, n); }
}
/** Draws the jet into the same high-range picture as the world, with a fresh depth buffer. */
class NearPass extends Pass { constructor() { super('Near'); this.needsSwap = false; this.draw = null; } render(r, input) { if (!this.draw) return; const a = r.autoClear; r.autoClear = false; r.setRenderTarget(input); r.clearDepth(); this.draw(); r.autoClear = a; } }
class Exposure extends Effect { constructor() { super('Exposure', 'uniform float uE; void mainImage(const in vec4 c, const in vec2 uv, out vec4 o) { o = vec4(c.rgb * uE, c.a); }', { uniforms: U({ uE: 10 }) }); } }
/** Last touch: drops on the glass, colour split at the edge, sharpening, a gentle grade with warm highlights and cool shadows, vignette and grain. If you can point at one of these it is too strong. */
class Print extends Effect {
  constructor() {
    super('Print', `uniform float uT; uniform float uWet; uniform float uDrops; uniform float uGrain; uniform float uSlant;
      float pn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
      void mainImage(const in vec4 q0, const in vec2 uv, out vec4 o) {
        vec2 c = uv - .5; float r2 = dot(c, c); vec2 shift = vec2(0.); float wet = 0.;
        if (uDrops > .001) for (int k = 0; k < 2; k++) { float s = k == 0 ? 9. : 17.; vec2 g = uv * vec2(aspect, 1.) * s, id = floor(g), h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3))) + float(k)) * 43758.5), d = fract(g) - .25 - h * .5; float ra = .05 + .13 * h.x * h.y, in_ = smoothstep(ra, ra * .55, length(d * vec2(1., .86))) * step(1. - .32 * uDrops, fract(h.x * 7.7 + h.y * 3.1)); shift += -d / s * in_ * 1.5; wet = max(wet, in_); }
        vec2 u = uv + shift, e = c * r2 * 4. * .0006; vec3 a = vec3(texture2D(inputBuffer, u - e).r, texture2D(inputBuffer, u).g, texture2D(inputBuffer, u + e).b);
        vec3 b = (texture2D(inputBuffer, u + vec2(texelSize.x, 0.)).rgb + texture2D(inputBuffer, u - vec2(texelSize.x, 0.)).rgb + texture2D(inputBuffer, u + vec2(0., texelSize.y)).rgb + texture2D(inputBuffer, u - vec2(0., texelSize.y)).rgb) * .25; a += clamp((a - b) * .15, -.05, .05) * (1. - wet);
        if (uWet > .01) { float s = 0.; for (int k = 0; k < 3; k++) { float z = 1. + float(k) * .9; vec2 p = vec2((uv.x * aspect + (1. - uv.y) * uSlant) * 34. * z, -(1. - uv.y) * 1.35 * z + uT * (4.6 + float(k)) + float(k) * .37); s += smoothstep(.62, .86, pn(p * vec2(1.8, .9) + float(k) * 7.) * .5 + pn(p * vec2(5.6, .5)) * .5) / z; } a += (vec3(.72, .75, .78) - a) * s * .055 * uWet; }     // sheets of rain beyond the drops that are modelled
        a = pow(clamp(a, 0., 1.), vec3(1. / 2.2)); a = mix(a, a * a * (3. - 2. * a), .15); float l = dot(a, vec3(.30, .59, .11)), hi = max(a.r, max(a.g, a.b)), lo = min(a.r, min(a.g, a.b)), s0 = hi > .001 ? (hi - lo) / hi : 0.;
        a = mix(vec3(l), a, (1.19 + .62 * (1. - s0) * smoothstep(.02, .22, s0)) ); a *= mix(vec3(1.), mix(vec3(.955, 1., 1.02), vec3(1.066, 1.01, .90), smoothstep(.16, .70, l)), 1. - .5 * uWet);
        a *= 1. - .20 * smoothstep(.12, .62, r2 * 1.35); a = mix(a, a * 1.06 + .015, wet * .6); a += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 61.7, vec2(12.9898, 78.233))) * 43758.5453) - .5) * uGrain * (1. - .65 * l);
        o = vec4(pow(clamp(a, 0., 1.), vec3(2.2)), q0.a); }`, { attributes: EffectAttribute.CONVOLUTION, uniforms: U({ uT: 0, uWet: 0, uDrops: 0, uGrain: .022, uSlant: 0 }) });
  }
}
const _s = new THREE.Vector3();
export class Film {
  constructor(composer, camera, base) {
    this.camera = camera; this.blur = new Blur(camera); this.near = new NearPass(); this.exposure = new Exposure(); this.print = new Print(); this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: .15, luminanceSmoothing: .10, intensity: .32, radius: .7 }); { const b = this.bloom, full = b.setSize.bind(b); b.setSize = (w, h) => full(Math.ceil(w / 2), Math.ceil(h / 2)); } this.now = new THREE.Matrix4();       // glow is soft: half size is plenty
     this.t = 0; this.motion = 1; this.last = null;
    this.passes = [new EffectPass(camera, this.blur), this.near, new EffectPass(camera, this.bloom, this.exposure, new ToneMappingEffect({ mode: ToneMappingMode.AGX })), new EffectPass(camera, new FXAAEffect()), new EffectPass(camera, this.print)]; base.route(this.passes[0], base.lit); for (const p of this.passes) composer.addPass(p);
  }
  u(e, o) { for (const [k, v] of Object.entries(o)) e.uniforms.get(k).value = v; }
  /** Once per simulated frame, after the camera has moved. The matrices are multiplied in double precision here, so nothing shakes at Earth scale. The shutter follows frame time, so slow machines do not smear more. */
  mark(dt) {
    const c = this.camera, e = c.projectionMatrix.elements; this.blur.uniforms.get('uP').value.set(e[0], e[5], e[8], e[9]);
    if (dt > 0) { if (this.last) { this.now.copy(c.projectionMatrix).multiply(this.last).multiply(c.matrixWorld); this.blur.uniforms.get('uPrev').value.copy(this.now); this.u(this.blur, { uShut: this.motion * Math.min(1.5, (1 / 60) / dt) }); } this.last = c.matrixWorldInverse.clone(); } this.t += .0167; this.u(this.print, { uT: this.t }); if (dt > 0) this.u(this.blur, { uTurn: (this.turn = ((this.turn ?? 0) + 1) % 64) });
  }
  /** dir: towards the sun, in Earth axes. Fades in as the sun comes within reach of the picture. */
  sun(dir, k) { const v = _s.copy(dir).transformDirection(this.camera.matrixWorldInverse), e = this.camera.projectionMatrix.elements, z = -v.z, x = z > .05 ? (v.x * e[0]) / z : 9, y = z > .05 ? (v.y * e[5]) / z : 9; this.blur.uniforms.get('uSunAt').value.set(x * .5 + .5, y * .5 + .5, k * Math.max(0, Math.min(1, (1.7 - Math.max(Math.abs(x), Math.abs(y))) / .6)) * .6); }
  cut() { this.last = null; this.u(this.blur, { uShut: 0 }); }
}
