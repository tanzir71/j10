// Two thumbs. Left: a stick that starts wherever the thumb lands. Right: a throttle that stays where you leave it. Any other drag looks around the jet.
import { clamp } from './jet.js';
const REACH = 56, DRY = .8;                                  // pixels of thumb travel for full stick; the part of the throttle below the burner
const soft = (x) => { const a = Math.abs(x); return a < .07 ? 0 : Math.sign(x) * (((a - .07) / .93) * .5 + ((a - .07) / .93) ** 3 * .5); };
/** Fingers first, and a phone: fingers on a screen under 600 pixels on its short side. ?touch in the address shows it on a computer. */
export const TOUCH = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch'), PHONE = TOUCH && Math.min(innerWidth, innerHeight) < 600;
export class Thumbs {
  /** root holds the screens. changed() is called when the first finger touches a machine that also has a mouse. */
  constructor(input, root, changed) {
    this.input = input; this.root = root; this.stick = null; this.lever = null; this.brake = null; this.on = TOUCH; this.phone = PHONE; input.thumbs = this; const mark = () => document.body.classList.toggle('touch', this.on); mark();
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.on) { this.on = true; mark(); changed(); } }, true);
    root.addEventListener('pointerdown', (e) => { const l = e.target.closest('.lever'), b = e.target.closest('.brake'); if (l) { this.lever = e.pointerId; this.throttle(e); } if (b) { this.brake = e.pointerId; b.classList.add('on'); } if (l || b) e.preventDefault(); });
    addEventListener('pointermove', (e) => { if (e.pointerId === this.lever) this.throttle(e); if (e.pointerId === this.stick?.id) this.bend(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => this.lift(e.pointerId));
  }
  /** Is this finger the stick? Asked by the input before it starts to look around. */
  claim(e) { if (!this.on || e.pointerType === 'mouse' || this.stick || e.clientX > innerWidth * .42) return false; this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, roll: 0, pitch: 0 }; return true; }
  bend(e) { const s = this.stick; let dx = e.clientX - s.x, dy = e.clientY - s.y; const l = Math.hypot(dx, dy); if (l > REACH) { const k = (l - REACH) / l; s.x += dx * k; s.y += dy * k; dx -= dx * k; dy -= dy * k; } s.dx = dx / REACH; s.dy = dy / REACH; }
  throttle(e) { const r = this.root.querySelector('.lever')?.getBoundingClientRect(); if (!r) return; const f = clamp((r.bottom - 6 - e.clientY) / (r.height - 12), 0, 1), i = this.input; this.f = f; i.keep = null; if (!this.wet) { i.lever = f; i.ab = 0; } else { i.lever = Math.min(1, f / DRY); i.ab = f > DRY + .03 ? clamp((f - DRY) / (1 - DRY), .3, 1) : 0; } }
  lift(id) { if (id === this.stick?.id) this.stick = null; if (id === this.lever) this.lever = null; if (id === this.brake) { this.brake = null; this.root.querySelector('.brake')?.classList.remove('on'); } }
  release() { this.stick = this.lever = this.brake = null; }
  /** Called with the other controls, before the jet moves. On the ground the stick steers. */
  apply(dt, wow) { const i = this.input, s = this.stick, k = Math.min(1, dt * 16); if (s) { s.roll += (soft(s.dx) - s.roll) * k; s.pitch += (soft(s.dy) - s.pitch) * k; i.roll = s.roll; i.pitch = s.pitch; } if (wow && s) i.yaw = soft(s.dx); return !!s; }
  draw(s) {
    const r = this.root, L = r.querySelector('.lever i'); if (!L) return; this.wet = s.j.wet > 0; const i = this.input, f = this.lever !== null && i.keep !== null ? this.f : this.wet ? i.lever * DRY + i.ab * (1 - DRY) : i.lever, p = r.querySelector('.stick'), t = this.stick; L.style.height = `${(f * 100).toFixed(1)}%`; L.parentNode.classList.toggle('wet', this.wet); r.querySelector('.wheels').classList.toggle('on', s.gear > .01);
    p.style.transform = t ? `translate(${t.x - p.offsetLeft - REACH}px, ${t.y - p.offsetTop - REACH}px)` : ''; p.classList.toggle('held', !!t); p.firstChild.style.transform = t ? `translate(${t.dx * REACH}px, ${t.dy * REACH}px)` : '';
  }
}
