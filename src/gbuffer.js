// The world is drawn once, into two pictures at the same time: plain colour, and which way each surface faces. Light, haze, sea and rain are worked out from them afterwards.
import * as THREE from 'three';
import { Pass } from 'postprocessing';

export class GBufferPass extends Pass {
  constructor(scene, camera) {
    super('World', scene, camera); this.needsSwap = false; const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.target = new THREE.WebGLRenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, ...near, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }); this.scale = 1; this.lit = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.clear_ = new THREE.Color(0, 0, 0); this.old = new THREE.Color();
  }
  get normals() { return this.target.textures[1]; } get depth() { return this.target.depthTexture; }
  /** scale: the world may be drawn a little smaller than the screen. The lens softens it anyway, and the jet, drawn later, stays at full size. */
  small(w, h) { return [Math.max(1, Math.round(w * this.scale)), Math.max(1, Math.round(h * this.scale))]; }
  setSize(w, h) { this.target.setSize(...this.small(w, h)); this.lit.setSize(...this.small(w, h)); }
  render(r) { const a = r.getClearAlpha(); r.getClearColor(this.old); r.setClearColor(this.clear_, 1); r.setRenderTarget(this.target); r.clear(true, true, false); r.render(this.scene, this.camera); r.setClearColor(this.old, a); }
  /** Hand a pass this depth, so the composer does not make a second copy of it. */
  feed(pass) { pass.setDepthTexture(this.depth); return pass; }
  /** Make a pass read from one picture and, if told, write to another instead of the composer's own two. */
  route(pass, from, to) { const draw = pass.render.bind(pass), size = pass.setSize.bind(pass); pass.render = (r, i, o, dt, st) => draw(r, from, to ?? o, dt, st); if (to) { pass.setSize = (w, h) => size(...this.small(w, h)); Object.defineProperty(pass, 'needsSwap', { get: () => false, set() {} }); } return this.feed(pass); }
}
/** Add the second picture to a three.js shader. normal: a view-space direction, land: 1 for ground, 1.5 for things standing on it, 0 for sea, below 0 for still water. Everything in the world scene needs this. */
export function facing(s, normal, land = '1.', head = '') {
  s.fragmentShader = s.fragmentShader.replace('void main() {', `layout(location = 1) out highp vec4 gFace;\n${head}\nvoid main() {`).replace(/}\s*$/, `  { vec3 face_ = ${normal}; gFace = vec4(face_ * .5 + .5, ${land}); }\n}`);
}
/** For marks painted on top of the ground: colour only, the ground keeps its own direction. */
export const painted = (s) => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'layout(location = 1) out highp vec4 gFace;\nvoid main() {').replace(/}\s*$/, '  gFace = vec4(0.);\n}'); };
/** polygonOffset does nothing with logarithmic depth, so a flat thing tells the depth buffer it is a little closer than it is. */
export const nearer = (s, k = .99) => { s.fragmentShader = s.fragmentShader.replace('#include <logdepthbuf_fragment>', `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER\ngl_FragDepth = log2(vFragDepth * ${k}) * logDepthBufFC * .5;\n#endif`); };
/** A plain unlit material for a solid thing in the world. */
export function solid(params, edit, key) {
  const m = new THREE.MeshBasicMaterial(params); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vFace;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvFace = normalMatrix * normal;'); edit?.(s); facing(s, 'normalize(vFace) * (gl_FrontFacing ? 1. : -1.)', '1.', 'varying vec3 vFace;'); }; if (key) m.customProgramCacheKey = () => key; return m;
}
