// The near scene: the jet in front of you and the camera that follows it.
// Drawn after the world, in the jet's own axes (x right, y up, -z forward, origin at the centre of gravity), so nothing here shakes from big numbers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getSunLightColor, SkyLightProbe } from '@takram/three-atmosphere';
import { DEG, clamp, buffet } from './jet.js';
import { until } from './net.js';
import { Effects } from './effects.js';
import { Wingman } from './company.js';
import { PLANES } from './planes.js';
import { pace, props, turn } from './props.js';

const EARLY = { sun: [1.79, 1.44, 1.30], sky: [.0106, .0184, .0438] };     // light on the jet until the sky tables are in
const TINT = new THREE.Color(1.16, 1, .76);
export class View {
  constructor(renderer, world) {
    this.r = renderer; this.world = world; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(52, 1, .3, 6000); this.mode = 'chase'; this.zoom = 0; this.far = 1; this.life = 1; this.still = false; this.shift = 0; this.orbit = { yaw: .85, pitch: .1, dist: 25 }; this.post = null; this.wide = 1;
    this.look = { yaw: 0, pitch: 0, ty: 0, tp: 0 }; this.cam = new THREE.Quaternion(); this.rollCam = 0; this.push = 0; this.kick = null; this.shake = 0; this.t = 0; this.body = new THREE.Matrix4(); this.jets = {}; this.have = new Set(); this.skins = [];
    const L = (this.sun = new THREE.DirectionalLight('#fff', 1)); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -.0004; L.shadow.normalBias = .03; Object.assign(L.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: .5, far: 60 }); this.scene.add(L, L.target);
    world.film.near.draw = () => this.render(); this.probe = new SkyLightProbe(); { const g = new THREE.PMREMGenerator(renderer), b = skyBall(); this.scene.environment = g.fromEquirectangular(b).texture; b.dispose(); } this.fx = new Effects(this); this.wing = new Wingman(this);
  }
  /** Load one jet's model, once. */
  preload(id) {
    return (this.jets[id] ??= (async () => {
      const g = (await until(() => new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${id}.glb`))).scene, j = { out: g, n: {} };
      g.traverse((m) => { if (m.name) j.n[m.name] = m; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (m.material.name === 'canopy_glass') { m.material = new THREE.MeshPhysicalMaterial({ color: '#0c1114', roughness: .03, transparent: true, opacity: .45, depthWrite: false, envMapIntensity: 1.6 }); m.castShadow = false; m.renderOrder = 5; } } });
      this.have.add(id); props(j, PLANES[id].prop, this.fx.light); j.flames = [0, 1].map((i) => !PLANES[id].prop && j.n[`nozzle_${i}`]).filter(Boolean).map((n) => { const f = flame(.46); n.add(f); return f; }); return j;
    })());
  }
  async setJet(id) {
    const j = await this.preload(id); if (this.jet === j) return; this.wing.drop(); this.wing.hide();
    if (this.jet) this.scene.remove(this.jet.out); this.jet = j; this.id = id; this.info = PLANES[id]; { const c = this.sun.shadow.camera, b = this.info.box; Object.assign(c, { left: -b, right: b, top: b, bottom: -b, far: b * 5.5 }); c.updateProjectionMatrix(); this.sun.shadow.bias = -.0004 * (11 / b); this.sun.shadow.normalBias = .03 * (b / 11); } this.scene.add(this.jet.out); this.skins = new Set(); this.jet.out.traverse((m) => { if (m.isMesh && m.material.name === 'skin') this.skins.add(m.material); }); this.fx.setJet(id);
  }
  setSize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** s: the jet, dt seconds, frame: Matrix4 from the jet's world axes (x east, y up, z south) to Earth-centred metres. Sets both cameras. */
  update(s, dt, frame, input) {
    const n = this.jet.n, q = new THREE.Quaternion(...s.q), L = this.look; this.t += dt; this.body.makeRotationFromQuaternion(q).premultiply(frame);
    // light, in the jet's axes
    const back = new THREE.Quaternion().setFromRotationMatrix(this.body).invert(), sd = this.world.sun.clone().applyQuaternion(back), at = new THREE.Vector3().setFromMatrixPosition(this.body);
    if (!this.world.ready) { this.sun.color.setRGB(...EARLY.sun); this.probe.sh.coefficients[0].set(...EARLY.sky); } else { getSunLightColor(this.world.lut.transmittanceTexture, at, this.world.sun, this.sun.color); this.probe.irradianceTexture = this.world.lut.irradianceTexture; this.probe.sunDirection.copy(this.world.sun); this.probe.worldToECEFMatrix.copy(this.body); this.probe.update(); }
    const L_ = this.sun, c = this.probe.sh.coefficients[0]; this.scene.environmentIntensity = (((c.x + c.y + c.z) / 3 / .5642) / Math.PI) * 1.05; const wet = this.world.wet; L_.color.multiply(TINT); L_.intensity = .56 * (1 - .94 * wet); for (const m of this.skins) { m.roughness = .52 - .30 * wet; m.color.setRGB(...(this.info.tone ?? [1, 1, 1])).multiplyScalar(1 - .32 * wet); } this.sun.position.copy(sd).multiplyScalar(this.info.box * 2.73); this.scene.environmentRotation.setFromQuaternion(q.clone().invert());       // the sky stays level while the jet rolls
    // moving parts
    const e = clamp(s.c.pitch, -1, 1), a = clamp(s.c.roll, -1, 1), set = (k, x, y = 0, z = 0) => n[k]?.rotation.set(x, y, z), tail = this.id !== 'j10c', prop = this.info.prop;
    set('elevon_l', (tail ? 0 : -e * .25) + a * .3); set('elevon_r', (tail ? 0 : -e * .25) - a * .3); if (prop) { set('elevator_l', -e * .35 - s.a * .2); set('elevator_r', -e * .35 - s.a * .2); turn(this.jet, pace(s, prop), dt); } set('canard_l', (tail ? -1 : 1) * e * .22 - s.a * .35); set('canard_r', (tail ? -1 : 1) * e * .22 - s.a * .35); set('flap_l', s.flap * .6); set('flap_r', s.flap * .6); set('rudder', 0, s.c.yaw * .4);
    n.gear.visible = s.gear > .02; n.gear.scale.y = Math.max(.05, s.gear); for (const f of this.jet.flames) { f.visible = s.ab > .05; f.scale.set(1, 1, s.ab * (1 + .05 * Math.sin(this.t * 90))); }
    // camera
    { // what you feel when the power comes on or goes: first the key itself, then the push in your back
      const to = this.still || this.mode !== 'chase' ? 0 : clamp(.4 * (input?.push ?? 0) + .8 * clamp((s.ax ?? 0) / 15, -1, 1), -1, 1) * (s.wow ? .5 : 1), was = this.surge ?? 0; this.surge = was + (to - was) * Math.min(1, dt * (Math.abs(to) > Math.abs(was) ? 10 : 2.6)); }
    this.shake += (Math.min(1, buffet(s) + (.5 * Math.abs(this.surge) + .14 * (this.mode === 'chase' ? this.close ?? 0 : 0)) * this.life) - this.shake) * Math.min(1, dt * 12); const k = Math.min(1, dt * 9), cam = this.camera; L.yaw += (L.ty - L.yaw) * k; L.pitch += (L.tp - L.pitch) * k; this.zoom += ((input?.zoom ? 1 : 0) - this.zoom) * Math.min(1, dt * 7);
    const quick = s.V * this.info.brisk, reach = this.info.reach, fast = this.mode === 'chase' ? 8 * clamp((quick - 140) / 260, 0, 1) + 2 * s.ab + (this.surge > 0 ? 8 : 6) * this.surge * (.4 + .6 * this.life) : 0; this.kick = this.kick === null || this.still ? fast : this.kick + (fast - this.kick) * Math.min(1, dt * 9); const fov = this.mode === 'stand' ? this.lens(frame) : (this.mode === 'chase' ? 52 + this.kick : 40) * (1 - this.zoom) + 20 * this.zoom; this.wide = this.mode === 'stand' ? Math.tan((fov * DEG) / 2) / .488 : 1;
    if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); this.world.camera.fov = fov; this.world.camera.updateProjectionMatrix(); }
    this[this.mode](s, dt, q); cam.updateMatrixWorld(); const W = this.world.camera; W.matrixWorld.multiplyMatrices(this.body, cam.matrixWorld); W.matrixWorld.decompose(W.position, W.quaternion, W.scale); W.updateMatrixWorld(); this.world.film.u(this.world.film.blur, { uFocus: this.mode === 'stand' ? this.post.d : reach * this.far + 5 }); { const f = this.world.film, a = new THREE.Vector3(...s.v).applyQuaternion(q.clone().invert()).multiplyScalar(50).applyMatrix4(cam.matrixWorldInverse), on = this.mode === 'chase' && a.z < -1 && s.V > 30; if (on) a.applyMatrix4(cam.projectionMatrix); f.u(f.blur, { uRush: new THREE.Vector3(on ? a.x * .5 + .5 : .5, on ? a.y * .5 + .5 : .5, on ? f.motion * (.010 * clamp((quick - 170) / 230, 0, 1) + .040 * Math.max(0, this.surge)) : 0) }); } this.world.film.mark(dt); this.world.film.sun(this.world.sun, 1 - this.world.wet);
    this.fx.update(s, dt, frame, s.p[1] - s.ground - (s.j.gearH - .12), s.ground); this.wing.update(s, dt, frame, this.at ?? [0, 0], s.p[1] - s.ground, !!this.flying);
  }
  /** Behind and a little above. The camera turns after the jet does, so you see it roll and pull before the world swings round. It is never dead still: three slow turns, .35, .15 and .04 degrees, scaled by life. */
  chase(s, dt, q) {
    const cam = this.camera, L = this.look, nose = new THREE.Vector3(0, 0, -1).applyQuaternion(q), dir = (s.V > 25 ? new THREE.Vector3(...s.v).normalize() : nose.clone()).lerp(nose, .25).normalize(), N = (f, o) => (Math.sin(this.t * f + o) + Math.sin(this.t * f * 1.71 + o * 2.3)) * .5 * this.shake;
    this.rollCam += (clamp(Math.cos(s.gam || 0) * s.phi, -2.2, 2.2) * .5 - this.rollCam) * (this.still ? 1 : 1 - Math.exp(-dt / .16));
    const up = Math.abs(dir.y) > .96 ? new THREE.Vector3(0, 1, 0).applyQuaternion(q) : new THREE.Vector3(0, 1, 0), want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, up)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -this.rollCam));
    if (this.still || this.cam.angleTo(want) > 1.6) this.cam.copy(want); else this.cam.slerp(want, 1 - Math.exp(-dt * 4.5));
    this.push += (clamp((this.surge > 0 ? 3.3 : 2.5) * this.surge + s.ab * .6, -2.5, 4) - this.push) * Math.min(1, dt * 6);       // the jet pulls ahead when the power comes on, and the camera closes in when it goes
    const big = this.info.reach / 18.5, d = this.info.reach * this.far + this.push * Math.max(1, big * .7), view = this.cam.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(L.pitch, L.yaw, 0, 'YXZ'))), T = this.t, on = this.still ? 0 : this.life, n = (f, o) => (Math.sin(T * f * 6.283 + o) + Math.sin(T * f * 9.87 + o * 2.7) * .6 + Math.sin(T * f * 3.71 + o * 4.1) * .8) / 1.7, turn = (o) => (n(.3, o) * .35 + n(1.1, o + 9) * .15 + n(3.5, o + 21) * .04) * DEG * on, p = new THREE.Vector3(n(.21, 5) * .22 * on, d * .19 + n(.27, 2) * .12 * on, d + n(.17, 7) * .25 * on).applyQuaternion(view), I = q.clone().invert(); p.y = Math.max(p.y, s.ground - s.p[1] + 1.4);
    cam.position.copy(p).applyQuaternion(I); cam.quaternion.copy(I).multiply(view).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.075 + turn(1) + N(77, 3) * .0024 + s.ab * Math.sin(this.t * 61) * .0005, turn(2) + N(67, 4) * .0016, turn(3) * .7 + N(59, 5) * .002)));
  }
  /** A slow circle, for the start screen. shift moves the jet right by that many pixels, clear of the panel. */
  circle(s, dt, q) {
    const cam = this.camera, o = this.orbit, d = o.dist * (this.info.reach / 18.5), hd = s.V > 5 ? Math.atan2(-s.v[0], -s.v[2]) : -s.hdg, I = q.clone().invert(), p = new THREE.Vector3(Math.sin(o.yaw + hd) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw + hd) * Math.cos(o.pitch)).multiplyScalar(d); p.y = Math.max(p.y, s.ground - s.p[1] + 1.2);
    cam.position.copy(p).applyQuaternion(I); cam.up.set(0, 1, 0).applyQuaternion(I); cam.lookAt(0, .3, 0); cam.rotateY(Math.atan((this.shift * Math.tan((cam.fov * DEG) / 2)) / (innerHeight / 2)));
  }
  /** The replay. post.place: a stand in Earth-centred metres, or null for a camera that flies beside the jet. post.f: how much of the film has run, 0 to 1. The lens keeps the jet about the same size, like someone with a long zoom. */
  lens(frame) { const p = this.post; if (!p.place) { p.d = this.info.reach * 1.55; return 38; } p.d = p.place.distanceTo(new THREE.Vector3().setFromMatrixPosition(frame)); const want = clamp((2 * Math.atan((this.info.reach * .92) / p.d)) / DEG, .9, 46); return (p.fov = p.fov ? p.fov + (want - p.fov) * .12 : want); }
  stand(s, dt, q) {
    const cam = this.camera, I = q.clone().invert(), o = this.post, w = (f, k) => Math.sin(this.t * f + k) * .6 + Math.sin(this.t * f * 2.3 + k * 1.7) * .4;
    if (o.place) { cam.position.copy(o.place).applyMatrix4(new THREE.Matrix4().copy(this.body).invert()); cam.up.set(0, 1, 0).applyQuaternion(I); cam.lookAt(0, .3, 0); const k = cam.fov * DEG * .035 * this.life; cam.rotateX(w(1.1, 1) * k); cam.rotateY(w(.9, 4) * k); return; }
    const hd = s.V > 5 ? Math.atan2(-s.v[0], -s.v[2]) : -s.hdg, a = hd + Math.PI * (.80 - .58 * o.f), p = new THREE.Vector3(Math.sin(a), .10 + .05 * Math.sin(o.f * 5), Math.cos(a)).multiplyScalar(o.d); p.y = Math.max(p.y, s.ground - s.p[1] + 1.4); cam.position.copy(p).applyQuaternion(I); cam.up.set(0, 1, 0).applyQuaternion(I); cam.lookAt(0, .3, 0); cam.rotateX(w(.7, 1) * .004 * this.life); cam.rotateY(w(.6, 4) * .004 * this.life);
  }
  render() { this.r.render(this.scene, this.camera); }
}
function flame(r) {
  const o = new THREE.Group(), part = (r0, r1, l, a, k) => { const g = new THREE.CylinderGeometry(r1, r0, l, 32, 20, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, l / 2 - .25);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uL: { value: l } }, vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nuniform float uL; varying float t; varying float e; void main() { t = clamp((position.z + .25) / uL, 0., 1.); vec4 p = modelViewMatrix * vec4(position, 1.); e = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p;\n#include <logdepthbuf_vertex>\n}', fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying float t; varying float e; void main() {\n#include <logdepthbuf_fragment>\nfloat d = .5 + .5 * cos(t * ${k.toFixed(1)}); vec3 c = mix(vec3(1., .40, .16), vec3(.62, .58, 1.), smoothstep(.30, .85, 1. - t)); gl_FragColor = vec4(c * pow(1. - t, 1.5) * (.35 + .65 * d) * pow(e, .8) * ${a.toFixed(2)}, 1.); }` })); m.frustumCulled = false; m.renderOrder = 9; o.add(m); };
  part(r * .92, r * .22, 4.6, .13, 40); part(r * .55, r * .08, 3.4, .42, 27); const c = new THREE.Mesh(new THREE.CircleGeometry(r * .92, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .82, .42), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); c.position.z = -.5; o.add(c); o.visible = false; return o;
}
// a plain sky for reflections: bright horizon, blue above, dull ground below
function skyBall() {
  const w = 64, h = 32, d = new Uint16Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.sin(((y + .5) / h - .5) * Math.PI), c = e > 0 ? [1.5 * (1 - e) ** 2.2 + .62, 1.42 * (1 - e) ** 2.2 + .74, 1.22 * (1 - e) ** 2.2 + .90] : [.36, .42, .44]; d.set([...c, 1].map((v) => THREE.DataUtils.toHalfFloat(v)), 4 * (y * w + x)); }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
