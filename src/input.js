// Keyboard, mouse and gamepad become one set of pilot commands. Keys ramp like a hand on a stick, never jump.
import { clamp } from './jet.js';
const GAME = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);
const HELD = new Set(['KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyF', 'KeyG', 'KeyB']);       // with Ctrl held these would save, bookmark or search the page
const soft = (x, dz, k) => { const a = Math.abs(x); if (a < dz) return 0; const t = (a - dz) / (1 - dz); return Math.sign(x) * (t * (1 - k) + t ** 3 * k); };
export class Input {
  constructor(el, on) {
    this.k = new Set(); this.pitch = this.roll = this.yaw = 0; this.lever = .7; this.ab = 0; this.brake = this.air = 0; this.zoom = false; this.mouse = null; this.mouseFly = false; this.on = on; this.look = { yaw: 0, pitch: 0 }; this.pad = {}; this.live = false;
    addEventListener('keydown', (e) => { if (e.code !== 'Escape' && e.target.closest?.('input,select')) return; if (this.live && (GAME.has(e.code) || (e.ctrlKey && HELD.has(e.code)))) e.preventDefault(); if (!e.repeat) { this.k.add(e.code); on.key(e.code); } }); addEventListener('keyup', (e) => this.k.delete(e.code)); addEventListener('blur', () => this.k.clear());
    addEventListener('beforeunload', (e) => { if (this.live && (this.k.has('ControlLeft') || this.k.has('ControlRight'))) e.preventDefault(); });       // Ctrl also slows down, and Ctrl+W with the nose going down would close the page: the browser asks first
    el.addEventListener('pointerdown', (e) => { if (!this.live) return; el.setPointerCapture(e.pointerId); if (this.thumbs?.claim(e)) return; this.drag = e.button === 0 || e.button === 2; this.who = e.pointerId; this.px = e.clientX; this.py = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { if (e.pointerId === this.who) { this.drag = false; this.idle = 0; } }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointermove', (e) => { if (!this.live) return; if (this.drag && e.pointerId === this.who) { this.look.yaw -= (e.clientX - this.px) * .0045; this.look.pitch = clamp(this.look.pitch - (e.clientY - this.py) * .0035, -1.35, .9); this.px = e.clientX; this.py = e.clientY; } if (e.pointerType === 'mouse') this.mouse = [clamp((e.clientX / innerWidth - .5) * 2.6, -1, 1), clamp((e.clientY / innerHeight - .5) * 2.6, -1, 1)]; });
    el.addEventListener('wheel', (e) => { if (this.live) on.wheel(e.deltaY); }, { passive: true });
  }
  press(b, gp, f) { const d = !!gp.buttons[b]?.pressed; if (d && !this.pad[b]) f(); this.pad[b] = d; return d; }
  update(dt, wow) {
    const k = this.k, h = (...c) => c.some((x) => k.has(x)), to = (v, t, up) => { const back = t === 0 ? 7 : Math.sign(t) !== Math.sign(v) && v !== 0 ? 10 : up; return v + clamp(t - v, -back * dt, back * dt); };
    let P = (h('KeyS', 'ArrowDown') ? 1 : 0) - (h('KeyW', 'ArrowUp') ? 1 : 0), R = (h('KeyD', 'ArrowRight') ? 1 : 0) - (h('KeyA', 'ArrowLeft') ? 1 : 0), Y = (h('KeyE') ? 1 : 0) - (h('KeyQ') ? 1 : 0), T = (h('ShiftLeft', 'ShiftRight', 'Equal') ? 1 : 0) - (h('KeyX', 'ControlLeft', 'ControlRight', 'Minus') ? 1 : 0), brake = h('KeyB', 'Space'), zoom = h('KeyZ');
    const gp = [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected && g.axes.length >= 2);
    if (this.mouseFly && this.mouse && !this.drag && !P && !R) { this.pitch = soft(this.mouse[1], .04, .5); this.roll = soft(this.mouse[0], .04, .65); } else { this.pitch = to(this.pitch, P * (h('ShiftRight') ? 1 : .85), 1.6); this.roll = to(this.roll, R * .8, 1.8); }
    this.yaw = to(this.yaw, Y, 2); this.thumbs?.apply(dt, wow); brake ||= this.thumbs?.brake != null;
    if (gp) { const [a, b, c = 0, d = 0] = gp.axes, g = (i) => gp.buttons[i]?.value ?? 0; if (Math.hypot(a, b) > .1) { this.roll = soft(a, .12, .65); this.pitch = soft(b, .12, .5); } T += g(7) - g(6); Y = g(5) - g(4); if (Y) this.yaw = Y; brake ||= g(1) > .5; zoom ||= g(10) > .5; if (Math.hypot(c, d) > .15) { this.look.yaw = -soft(c, .15, .4) * 3.0; this.look.pitch = -soft(d, .15, .4) * 1.1; this.look.pad = true; } else if (this.look.pad) { this.look.yaw = this.look.pitch = 0; this.look.pad = false; }
      this.press(3, gp, () => this.on.key('KeyG')); this.press(2, gp, () => this.on.key('KeyF')); this.press(0, gp, () => this.on.key('KeyC')); this.press(9, gp, () => this.on.key('Escape')); this.press(8, gp, () => this.on.key('KeyM')); this.press(12, gp, () => this.on.key('KeyV')); this.press(13, gp, () => this.on.key('KeyR')); }
    if (T) this.used = (this.used ?? 0) + dt; this.held = Math.abs(T) > .05 ? (this.held ?? 0) + dt : 0; const go = Math.min(1.2, .35 + this.held * 1.2);       // a tap is a small step, holding it runs through the whole range in about a second
    // power: held at the top for half a second it lights the burner, held at the bottom it opens the air brake, because an idle engine alone hardly slows a jet
    if (T < -.05 && this.lever <= 0 && this.ab <= 0) brake = true;
    if (T > .05) { if (this.lever < 1) { this.lever = Math.min(1, this.lever + go * dt * T); this.top = 0; } else if ((this.top = (this.top ?? 0) + dt) > .5 || this.ab > 0) this.ab = Math.min(1, this.ab + 1.2 * dt); } else { this.top = 0; if (T < -.05) { if (this.ab > 0) this.ab = Math.max(0, this.ab - 2 * dt); else this.lever = Math.max(0, this.lever + go * dt * T); } }
    this.zoom = zoom; this.brake = brake && wow ? 1 : 0; this.air = brake ? 1 : 0; if (!this.drag && !this.look.pad && (this.idle = (this.idle ?? 0) + dt) > 2.5 || h('KeyC')) { this.look.yaw = Math.atan2(Math.sin(this.look.yaw), Math.cos(this.look.yaw)) * Math.max(0, 1 - dt * 3); this.look.pitch *= Math.max(0, 1 - dt * 3); }       // the camera drifts back behind the jet
  }
  apply(c) { c.pitch = this.pitch; c.roll = this.roll; c.yaw = this.yaw; c.core = this.lever; c.ab = this.ab; c.brake = this.brake; c.air = this.air; }
}
