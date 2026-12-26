// Others in the sky: a wingman of the other type, and airliners high up with contrails. The airlines are invented, the cities are real.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEG, clamp } from './jet.js';
import { OUT, Trail, dot } from './effects.js';
import { nearer, painted, solid } from './gbuffer.js';
import { LINES, bearing, between, distance } from './places.js';
import { D, smooth } from './sources.js';
import { PLANES } from './planes.js';
import { turn, twin } from './props.js';

// ---- the wingman. He flies his own path: he does two seconds later what you did, and is drawn gently back to his place on your right
const LATE = 2, FAR = 2600, UP = new THREE.Vector3(0, 1, 0);       // his place (slot) and how near he may come (room) are in planes.js
const TYPE = { j10c: { g: 8, top: 1.7, load: 370, burn: true }, yak130: { g: 7, top: .90, load: 330, burn: false }, c130j: { g: 2.8, top: .60, load: 190, burn: false }, l410: { g: 3, top: .36, load: 100, burn: false } };
const V3 = () => new THREE.Vector3();
export class Wingman {
  constructor(view) {
    this.v = view; this.on = true; this.boss = null; this.state = 'off'; this.near = true; this.group = new THREE.Group(); this.group.visible = false; view.scene.add(this.group); this.p = V3(); this.u = V3(); this.a = V3(); this.bank = 0; this.roll = 0; this.ab = 0; this.hist = []; this.sum = V3(); this.t = 0; this.floor = 0;
    this.tips = [0, 1].map(() => { const t = new Trail(46, 1.2, .03, .2, view.fx.light); t.gap = 6; view.scene.add(t.o); return t; });
    this.lamps = ['#ff2a1c', '#19ff66', '#ffffff'].map((c) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: c, blending: THREE.AdditiveBlending, depthWrite: false })); s.material.color.multiplyScalar(.55); s.visible = false; view.scene.add(s); return s; });
    this.shade = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); this.shade.matrixAutoUpdate = false; this.shade.frustumCulled = false; this.shade.renderOrder = 3; this.shade.visible = false; view.world.scene.add(this.shade); this.shade.material.onBeforeCompile = (s) => { nearer(s, .985); painted(s); };
  }
  /** A new flight. near: he is already in his place. Otherwise he joins after take-off. */
  reset(near) { this.state = 'off'; this.near = near; this.hist = []; this.sum.set(0, 0, 0); this.hide(); }
  hide() { this.group.visible = this.shade.visible = false; for (const l of this.lamps) l.visible = false; for (const t of this.tips) { t.p = []; t.o.visible = false; } }
  /** The jet you are not flying. Its model is fetched the first time it is needed. */
  seat() { const id = this.v.info.mate, same = id === this.v.id; if (this.id === id && this.jet?.out.parent === this.group) return true; if (this.id !== id) { this.drop(); this.id = id; this.jet = null; this.v.preload(id).then((j) => { if (this.id === id) this.jet = same ? twin(j, PLANES[id].prop, this.v.fx.light) : j; }).catch(() => {}); } if (!this.jet) return false;
    const j = this.jet; this.group.add(j.out); j.n.gear.visible = false; for (const f of j.flames) f.visible = false; this.skins = new Set(); j.out.traverse((m) => { if (m.isMesh && m.material.name === 'skin') this.skins.add(m.material); }); this.cast(false); const sil = OUT[id].sil; this.shade.geometry.dispose(); this.shade.geometry = new THREE.ShapeGeometry(new THREE.Shape(sil.map(([x, z]) => new THREE.Vector2(x, z)).concat(sil.slice().reverse().map(([x, z]) => new THREE.Vector2(-x, z))))); return true; }
  /** The shadow picture reaches only just round your own plane. He is never in it, so he is not drawn into it. */
  cast(on) { this.jet.out.traverse((m) => { if (on ? m.userData.cast : m.castShadow) { m.userData.cast = true; m.castShadow = on; } }); }
  /** Give the model back, because you are about to fly it. */
  drop() { if (this.jet && this.jet.out.parent === this.group) { this.cast(true); this.group.remove(this.jet.out); } this.id = null; this.jet = null; }
  then(t) { const H = this.hist; let i = H.length - 1; while (i > 0 && H[i].t > t) i--; return H[Math.max(0, i)]; }
  /** s: your jet, frame: its place on Earth, at: lat and lon, agl: metres above the ground, flying: a flight is on. */
  update(s, dt, frame, at, agl, flying) {
    const v = this.v, w = v.world; this.t += dt; const now = { t: this.t, v: V3().set(...s.v), a: V3().set(...(s.acc ?? [0, 0, 0])), hdg: s.hdg, phi: s.phi, ab: s.ab, p: null }; this.sum.addScaledVector(now.v, dt); now.p = this.sum.clone(); if (dt > 0 || !this.hist.length) this.hist.push(now); while (this.hist.length > 2 && this.hist[1].t < this.t - LATE) this.hist.shift();
    const landing = s.gear > .5 && agl < 380, boss = flying ? this.boss : null, on = this.on || boss, want = boss || (on && flying && !s.wow && !landing && (agl > 140 || this.state === 'in' || this.near)); if (!on || !flying) { if (this.state !== 'off') { this.state = 'off'; this.near = true; this.hide(); } return; } if (this.state === 'off' && !want) return; if (!this.seat()) return;
    const T = TYPE[this.id], SLOT = v.info.slot, CLEAR = v.info.room, SIDE = CLEAR * .76, old = this.then(this.t - LATE), age = Math.min(LATE, this.t - old.t), f = (old.v.lengthSq() > 400 ? old.v.clone() : V3().set(Math.sin(old.hdg), 0, -Math.cos(old.hdg)).multiplyScalar(60)).normalize(), rt = V3().crossVectors(f, UP).normalize(), up = V3().crossVectors(rt, f), side = V3().set(Math.cos(s.hdg), 0, Math.sin(s.hdg)), q = this.t;
    const slot = V3().addScaledVector(rt, SLOT[0] + 1.1 * Math.sin(q * .43)).addScaledVector(up, SLOT[1] + .8 * Math.sin(q * .57 + 1)).addScaledVector(f, SLOT[2] + 1.8 * Math.sin(q * .31 + 2));
    if (this.state === 'off') { this.state = 'in'; if (this.near) { this.p.copy(slot); this.u.copy(now.v); } else { this.p.copy(slot).addScaledVector(f, -900).addScaledVector(rt, 60).y += 40; this.u.copy(now.v).addScaledVector(f, 45); } this.a.set(0, 0, 0); this.near = false; this.bank = s.phi; this.roll = 0; for (const t of this.tips) t.p = []; } if (!want) this.state = 'go'; else this.state = 'in';
    // where he should be: carry on as you were two seconds ago
    const late = old.p.clone().addScaledVector(old.v, age).sub(now.p).clampLength(0, 75), X = slot.clone().add(late), keep = X.dot(side); if (keep < SIDE) { X.addScaledVector(side, SIDE - keep); X.y -= Math.min(16, (SIDE - keep) * .5); } if (this.state === 'go') { X.addScaledVector(side, 900); X.y += 500; }
    const V = this.u.length(), here = [at[0] - this.p.z / 6371000 / D, at[1] + this.p.x / (6371000 * Math.cos(at[0] * D)) / D]; if ((this.look = (this.look ?? 0) - dt) <= 0) { this.look = .15; const k = V * 1.6 / Math.max(V, 1), ahead = [here[0] - this.u.z * k / 6371000 / D, here[1] + this.u.x * k / (6371000 * Math.cos(at[0] * D)) / D]; this.floor = Math.max(0, w.heightAt(...here) ?? 0, w.heightAt(...ahead) ?? 0) + 24; } X.y = Math.max(X.y, this.floor + 4 - s.p[1]);
    if (boss) { this.p.copy(boss.p); this.u.copy(boss.u); this.a.copy(boss.a); this.lost = 0; }       // he leads: see lead.js
    else if (dt > 0) {
      // quick: he may turn as hard as the game lets you
      const aim = old.v.clone().addScaledVector(old.a, age).sub(now.v).clampLength(0, 26).add(now.v), quick = s.nimble > 1, a = old.a.clone().multiplyScalar(.85).addScaledVector(aim.sub(this.u), quick ? 1.8 : 1.35).addScaledVector(X.sub(this.p).clampLength(0, 260), quick ? .8 : .46), g = a.clone(); g.y += 9.81; g.clampLength(0, T.g * 9.81 * (quick ? 1.7 : 1)); g.y -= 9.81; this.a.lerp(g, Math.min(1, dt * (quick ? 9 : 6))); this.u.addScaledVector(this.a, dt);
      const sound = Math.max(295, 340.3 - .0041 * s.p[1]); this.u.clampLength(0, T.top * sound); this.p.addScaledVector(this.u, dt).addScaledVector(now.v, -dt); const low = this.floor - (s.p[1] + this.p.y); if (low > 0) { this.p.y += low * Math.min(1, dt * 4); this.u.y = Math.max(this.u.y, 0); }
      // never through you, nor through the camera behind you
      const back = f.clone().multiplyScalar(-1), k = clamp(this.p.dot(back), 0, 30), c = back.multiplyScalar(k), o = this.p.clone().sub(c), dd = o.length(); if (dd < CLEAR) { if (dd < 1) o.copy(side); o.y -= .2 * CLEAR; o.normalize(); this.p.copy(c).addScaledVector(o, dd + (CLEAR - dd) * Math.min(1, dt * 7)); const into = this.u.clone().sub(now.v).dot(o); if (into < 0) this.u.addScaledVector(o, -into); }
      if (this.state === 'in' && (this.lost = this.p.length() > 1400 ? (this.lost ?? 0) + dt : 0) > 5) { this.lost = 0; this.state = 'off'; this.near = false; return this.hide(); }       // out of sight for five seconds: he joins again from behind
      if (this.p.length() > FAR * 1.05) { if (this.state === 'go') { this.state = 'off'; this.near = false; return this.hide(); } this.p.setLength(FAR); }
    }
    // he leans the way he pulls
    const n = this.jet.n, F = V > 5 ? this.u.clone().normalize() : f, H = V3().crossVectors(F, UP).normalize(), Y = V3().crossVectors(H, F), L = this.a.clone(); L.y += 9.81; const lift = L.addScaledVector(F, -L.dot(F)), pull = lift.length(), most = Math.max(1.25, Math.abs(old.phi) + .3), to = pull > 2.5 ? clamp(Math.atan2(lift.dot(H), lift.dot(Y)), -most, most) : this.bank, off = ((to - this.bank + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.roll += (clamp(off * 3.2, -2.6, 2.6) - this.roll) * Math.min(1, dt * 7); this.bank += this.roll * dt; if (this.bank > Math.PI) this.bank -= Math.PI * 2; if (this.bank < -Math.PI) this.bank += Math.PI * 2;
    const rho = 1.225 * Math.exp(-(s.p[1] + this.p.y) / 9300), al = clamp((pull * T.load) / (.5 * rho * Math.max(V, 60) ** 2 * 3.1), 0, .40), U = Y.clone().multiplyScalar(Math.cos(this.bank)).addScaledVector(H, Math.sin(this.bank)), Rt = V3().crossVectors(F, U), nose = F.clone().multiplyScalar(Math.cos(al)).addScaledVector(U, Math.sin(al)), top = V3().crossVectors(Rt, nose), Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Rt, top, nose.clone().negate())), inv = new THREE.Quaternion(...s.q).invert(), G = this.group;
    G.position.copy(this.p).applyQuaternion(inv); G.quaternion.copy(inv).multiply(Q); G.updateMatrixWorld(true); G.visible = this.p.length() < FAR; const wet = w.wet; for (const m of this.skins) { m.roughness = .52 - .30 * wet; m.color.setScalar(1 - .32 * wet); }
    const tail = this.id !== 'j10c', e = clamp((pull / 9.81 - 1) / 7, -1, 1), r = clamp(this.roll / 2.6, -1, 1), set = (k, x) => n[k]?.rotation.set(x, 0, 0); set('elevon_l', (tail ? 0 : -e * .2) + r * .3); set('elevon_r', (tail ? 0 : -e * .2) - r * .3); set('canard_l', (tail ? -1 : 1) * e * .2 - al * .35); set('canard_r', (tail ? -1 : 1) * e * .2 - al * .35); set('flap_l', 0); set('flap_r', 0); set('elevator_l', -e * .2); set('elevator_r', -e * .2); n.gear.visible = false; if (this.jet.props?.length) turn(this.jet, PLANES[this.id].prop.rps, dt);
    const push = this.a.dot(F); this.ab += ((T.burn && (old.ab > .4 || push > 7) ? 1 : 0) - this.ab) * Math.min(1, dt * 3); for (const f_ of this.jet.flames) { f_.visible = this.ab > .05; f_.scale.set(1, 1, this.ab * (1 + .05 * Math.sin(this.t * 87))); }
    const eye = v.camera.position, tb = new THREE.Matrix4().copy(v.body).invert(), damp = clamp(1 - s.p[1] / 7500, 0, 1), vap = clamp((pull / 9.81 - 3.2) / 3.5, 0, 1) * damp ** .5; this.tips.forEach((t, i) => t.step(dt, n[i ? 'tip_r' : 'tip_l'].position.clone().applyMatrix4(G.matrixWorld).applyMatrix4(v.body), G.visible ? Math.min(.8, vap * 1.2) : 0, tb, eye));
    this.lamps.forEach((l, i) => { const o = (i < 2 ? n[i ? 'tip_r' : 'tip_l'].position : (n.beacon ?? n.nozzle_0).position).clone(); if (i === 2 && !n.beacon) { o.y += tail ? 3.2 : 3.6; if (tail) o.z += .75; o.x = 0; } l.position.copy(o.applyMatrix4(G.matrixWorld)); l.visible = G.visible; if (i === 2) l.material.opacity = ((this.t + .5) % 1.3) < .08 ? 1 : 0; const d = l.position.distanceTo(eye) * (v.wide ?? 1); l.scale.setScalar((i === 2 ? .018 : .013) * d); });
    const sun = w.sun.clone().transformDirection(new THREE.Matrix4().copy(frame).invert()), gr = this.floor - 24, h = s.p[1] + this.p.y - gr; this.shade.visible = G.visible && h < 800 && sun.y > .08 && wet < .8; if (this.shade.visible) { const k = h / sun.y, hd = Math.atan2(this.u.x, -this.u.z), C = Math.max(.25, Math.abs(Math.cos(this.bank))); this.shade.matrix.makeBasis(V3().set(Math.cos(hd) * C, 0, Math.sin(hd) * C), V3().set(-Math.sin(hd), 0, Math.cos(hd)), UP).setPosition(this.p.x - sun.x * k, gr + .25 - s.p[1], this.p.z - sun.z * k).premultiply(frame); this.shade.matrixWorldNeedsUpdate = true; this.shade.material.opacity = .6 * (1 - h / 800) * (1 - wet); }
  }
}

// ---- airliners. Every quarter of an hour or so one leaves on each line, worked out from the clock
const AIRLINES = [{ name: 'SHIMUL AIR', body: '#e9e6dd', belly: '#a9adae', tail: '#a8322a', stripe: '#a8322a' }, { name: 'KADAM', body: '#ece9df', belly: '#d9a33a', tail: '#d08a1e', stripe: '#2f6f63' }, { name: 'NILGAI AIR', body: '#dfe5e6', belly: '#8f9aa0', tail: '#1f5f73', stripe: '#1f5f73' }];
function livery(a) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), R_ = 384; x.fillStyle = a.body; x.fillRect(0, 0, 1024, R_); x.fillStyle = a.belly; x.fillRect(0, R_ * .37, 1024, R_ * .26); x.fillStyle = a.stripe; x.fillRect(0, R_ * .355, 1024, 5); x.fillRect(0, R_ * .632, 1024, 5);
  x.fillStyle = '#2d3336'; for (const y of [R_ * .285, R_ * .708]) for (let i = 0; i < 74; i++) if (i % 19 > 0) x.fillRect(150 + i * 10, y, 5, 7); x.fillRect(975, R_ * .16, 22, 26); x.fillRect(975, R_ * .77, 22, 26); x.fillRect(975, 0, 20, 30); x.fillRect(975, R_ - 30, 20, 30);
  x.fillStyle = a.tail; x.fillRect(0, 0, 120, R_ * .37); x.fillRect(0, R_ * .63, 120, R_ * .37); x.font = '700 40px B612, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = a.stripe; x.fillText(a.name, 740, R_ * .20); x.save(); x.translate(740, R_ * .80); x.rotate(Math.PI); x.fillText(a.name, 0, 0); x.restore();
  [['#b9bdbd', 0], [a.tail, 256], ['#3a3f42', 512], ['#d6d8d6', 768]].forEach(([f, X]) => { x.fillStyle = f; x.fillRect(X, R_, 256, 128); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** A twin-engined airliner, 60 m long, nose along -z. */
function airliner() {
  const L = 60, r = 2.95, parts = [], swatch = (g, k) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (k + .5) / 4, .125); return g; }, flat = (g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
  const pr = [[-.5, .15], [-.47, .55], [-.40, 1.2], [-.30, 2.05], [-.18, 2.8], [-.08, r], [.34, r], [.41, 2.65], [.46, 1.95], [.485, 1.15], [.5, .1]], body = new THREE.LatheGeometry(pr.map(([y, w]) => new THREE.Vector2(w, y * L)), 20); { const u = body.attributes.uv, p = body.attributes.position; for (let i = 0; i < u.count; i++) { const around = u.getX(i), a = p.getY(i) / L + .5; u.setXY(i, a, 1 - around * .75); if (p.getY(i) < -.08 * L) p.setZ(i, p.getZ(i) + (-.08 * L - p.getY(i)) * .075); } body.rotateX(-Math.PI / 2); body.computeVertexNormals(); parts.push(body.toNonIndexed()); }
  // a tapered slab: root and tip as [x, y, z of the leading edge, chord, thickness]
  const wing = (a, b, k, up) => { const rib = ([x, y, z, c, t]) => [[0, 0], [.25, .5], [.6, .36], [1, 0], [.6, -.2], [.25, -.4]].map(([q, h]) => (up ? [x + h * t, y, z + q * c] : [x, y + h * t, z + q * c])), A = rib(a), B = rib(b), P = [], n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; P.push(...A[i], ...B[i], ...A[j], ...A[j], ...B[i], ...B[j]); } for (let i = 1; i < n - 1; i++) P.push(...B[0], ...B[i], ...B[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); parts.push(swatch(g, k)); };
  for (const s of [-1, 1]) { wing([s * 1.5, -1.5, -11, 12.5, 1.6], [s * 10, -.8, -3.6, 7, .9], 0); wing([s * 10, -.8, -3.6, 7, .9], [s * 28.6, 1.1, 8.4, 2.5, .3], 0); wing([s * 28.6, 1.1, 8.4, 2.5, .3], [s * 29.4, 3.2, 10.2, 1.1, .12], 1); wing([s * .8, 1.2, 22.5, 6, .6], [s * 10.2, 2, 28.6, 2.2, .2], 0);
    const e = flat(new THREE.CylinderGeometry(1.75, 1.35, 5.2, 14)); e.rotateX(-Math.PI / 2); e.translate(s * 9.4, -2.6, -6.2); parts.push(swatch(e, 3)); const i = flat(new THREE.CylinderGeometry(1.5, 1.5, .1, 14)); i.rotateX(-Math.PI / 2); i.translate(s * 9.4, -2.6, -8.82); parts.push(swatch(i, 2)); const o = flat(new THREE.CylinderGeometry(1.0, .5, 2.4, 10)); o.rotateX(-Math.PI / 2); o.translate(s * 9.4, -2.6, -2.6); parts.push(swatch(o, 2)); }
  wing([0, 2.4, 17.5, 9.5, .8], [0, 11.6, 26.6, 3.4, .3], 1, true); const g = mergeGeometries(parts.map((p) => { for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(k)) p.deleteAttribute(k); return p; })); return g;
}
const LONG = [7000, 16000, 30000, 46000];
/** The white line behind an airliner. It paints into empty sky how much of the sun it throws back, and the sky shader in world.js lights it. */
const vapour = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uEye: { value: V3() }, uLen: { value: 1 }, uA: { value: 0 }, uPx: { value: .001 }, uRun: { value: 0 } },
  vertexShader: `uniform vec3 uEye; uniform float uLen; uniform float uA; uniform float uPx; varying vec4 vS;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      float t = position.x * position.x, z = 34. + uLen * t; vec3 c = vec3(position.z * 9.4 * (1. + z / 5000.), -2.6 - z * z / 1.274e7 - z * .0022, z), to = uEye - c; float d = length(to), w = 1.3 + .80 * sqrt(max(z - 34., 0.)), W = max(w, d * uPx * .8); vec3 s = normalize(cross(vec3(0., 0., 1.), to)); 
      vS = vec4(position.y, z, uA * smoothstep(34., 190., z) * (1. - smoothstep(.45, 1., t)) * mix(.95, .42, t) * (w / W) * exp(-d / 95000.), w); vec4 mv = modelViewMatrix * vec4(c + s * position.y * W, 1.); gl_Position = projectionMatrix * mv;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `layout(location = 1) out highp vec4 gFace; varying vec4 vS; uniform float uRun;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      #include <logdepthbuf_fragment>
      float a = mod(vS.y - uRun, 8192.), k = ns(vec2(vS.x * 2., a / (vS.w * 2.6 + 20.))) * .6 + ns(vec2(vS.x * 4.5, a / (vS.w * .9 + 9.))) * .4, e = 1. - abs(vS.x + (k - .5) * .5); gl_FragColor = vec4(vec3(vS.z * smoothstep(0., .75, e) * (.45 + .75 * k)), 0.); gFace = vec4(0.);
    }`,
});
export class Traffic {
  constructor(world) {
    this.world = world; this.on = true; this.t0 = 0; this.wait = 0; this.list = []; const g = airliner(), skins = AIRLINES.map((a) => solid({ map: livery(a) }, null, 'airliner')), n = 56, p = [], ix = []; for (let q = 0; q < 2; q++) for (let i = 0; i <= n; i++) { const o = q * (n + 1) * 2 + i * 2; p.push(i / n, -1, q * 2 - 1, i / n, 1, q * 2 - 1); if (i < n) ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } const line = new THREE.BufferGeometry(); line.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); line.setIndex(ix); this.skins = skins;
    this.pool = Array.from({ length: 12 }, () => { const jet = new THREE.Mesh(g, skins[0]), trail = new THREE.Mesh(line, vapour()); for (const m of [jet, trail]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; world.scene.add(m); } trail.renderOrder = 5; return { jet, trail }; });
  }
  sample(on) { this.pool[0].jet.visible = this.pool[0].trail.visible = on; }
  /** Everyone in the air within 170 km. */
  who(at, t) {
    const out = []; LINES.forEach((l, i) => { l.len ??= distance(l.from, l.to); l.gap ??= 780 + 620 * ((l.phase * 7.7) % 1); for (const way of [0, 1]) { const v = 232 + 14 * ((l.phase * 13 + way * .37) % 1), whole = l.len / v; for (let age = (t + l.phase * 5000 + way * 311) % l.gap, k = Math.floor((t + l.phase * 5000 + way * 311) / l.gap); age < whole; age += l.gap, k--) { const f = (age * v) / l.len, a = between(l.from, l.to, way ? 1 - f : f), d = distance(at, a); if (d < 170000) out.push({ l, way, k, v, d, id: `${i}/${way}/${k}` }); } } }); return out.sort((a, b) => a.d - b.d).slice(0, this.pool.length);
  }
  /** The nearest airliner that will stay high for a while: where it is, its height, course and speed. t: the clock given to update(). */
  near(at, t) { t += this.t0; for (const { l, way, v, k } of this.who(at, t)) { const gone = (t + l.phase * 5000 + way * 311 - k * l.gap) * v, left = l.len - gone, kind = Math.abs(k * 7 + way * 3 + Math.round(l.phase * 50)), h = Math.min((way ? 10700 : 11300) + (kind % 2) * 600, 400 + gone * .062, 400 + left * .052); if (h < 10000 || left < 150e3) continue; const g = (q) => between(l.from, l.to, way ? 1 - q : q), a = g(gone / l.len), b = g(Math.min(1, gone / l.len + .0005)); return { at: a, h, hdg: bearing(a, b), v }; } return null; }
  update(at, t, fov) {
    const show = this.on; if (!show) { for (const p of this.pool) p.jet.visible = p.trail.visible = false; return; } const w = this.world, c = w.camera; t += this.t0; if (Math.abs(t - this.wait) > 1 || !this.last || distance(this.last, at) > 3000) { this.wait = t; this.last = [...at]; this.list = this.who(at, t); } const E = c.matrixWorld.elements, ahead = (x, y, z) => -(E[8] * (x - E[12]) + E[9] * (y - E[13]) + E[10] * (z - E[14]));
    const aim = (p) => { const m = p.trail.matrix.elements, x = c.position.x - m[12], y = c.position.y - m[13], z = c.position.z - m[14], u = p.trail.material.uniforms, near = ahead(m[12], m[13], m[14]), L = u.uLen.value, end = ahead(m[12] + m[8] * L, m[13] + m[9] * L, m[14] + m[10] * L); u.uEye.value.set(m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z); p.far = u.uEye.value.length(); u.uPx.value = (2 * Math.tan((fov * DEG) / 2)) / (innerHeight * w.base.scale); u.uRun.value = p.gone % 8192; p.jet.matrixWorldNeedsUpdate = p.trail.matrixWorldNeedsUpdate = true; /* what lies wholly behind the camera is not drawn */ p.jet.visible = p.far < 26000 && near > -600; p.trail.visible = u.uA.value > .01 && Math.max(near, end) > -600; };
    this.pool.forEach((p, i) => { const o = this.list[i]; if (!o) { p.o = null; p.jet.visible = p.trail.visible = false; return; }
      const dt = t - p.t; if (p.o === o && p.far > 5000 && dt >= 0 && dt < .5 && (p.n = (p.n + 1) & 7)) { const m = p.trail.matrix.elements, j = p.jet.matrix.elements, q = o.v * dt; for (let a = 0; a < 3; a++) j[12 + a] = m[12 + a] -= m[8 + a] * q; p.t = t; p.gone += q; return aim(p); }       // far away: straight on for a few frames, then the true place again
      const { l, way, v, k } = o, age = t + l.phase * 5000 + way * 311 - k * l.gap, gone = age * v, left = l.len - gone, g = (q) => between(l.from, l.to, way ? 1 - q : q), a = g(gone / l.len), b = g(Math.min(1, gone / l.len + .0005)), kind = Math.abs(k * 7 + way * 3 + Math.round(l.phase * 50)), size = kind % 3 ? .66 : 1, high = Math.min((way ? 10700 : 11300) + ((kind % 2) * 600), 400 + gone * .062, 400 + left * .052);
      if (high <= 900) { p.o = null; p.jet.visible = p.trail.visible = false; return; } if (p.o !== o) p.n = i & 7; p.o = o; p.t = t; p.gone = gone; w.frameAt(a[0], a[1], high, p.jet.matrix); p.jet.matrix.multiply(_m.makeRotationY(-bearing(a, b) * DEG)); p.trail.matrix.copy(p.jet.matrix); p.jet.matrix.multiply(_m.makeScale(size, size, size)); p.jet.material = this.skins[kind % 3];
      const u = p.trail.material.uniforms; u.uA.value = smooth(9200, 10300, high); u.uLen.value = LONG[(kind * 5 + 2) % 4]; aim(p); });
  }
}
const _m = new THREE.Matrix4();
