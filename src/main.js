import '@fontsource/b612/latin-400.css'; import '@fontsource/b612/latin-700.css'; import '@fontsource/b612-mono/latin-400.css'; import './ui.css';
import * as THREE from 'three';
import { JETS, Jet, DEG, KT, G, clamp, isa } from './jet.js';
import { World, slopeLights } from './world.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { Ui } from './ui.js';
import { RUNWAYS, STARTS, bearing, distance, offset, onRunway, target } from './places.js';
import { airAt, sunFor, windFrom } from './weather.js';
import { SHOTS } from './shots.js';
import { Follow, ROUTES, canFly } from './routes.js';
import { Logbook } from './logbook.js';
import { Replay } from './replay.js';
import { PHONE, Thumbs } from './touch.js';
import { net } from './net.js';
import { IDS, PLANES } from './planes.js';
import { SPOTS, count } from './spots.js';
import { FINDS, TASKS, Tasks, canDo } from './tasks.js';
import { LEAD, Lead } from './lead.js';

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), shot = SHOTS[q.get('shot')] ?? null, STEP = 1 / 120;
// saved under the game's first name, so nobody loses settings or a logbook to the new one
const saved = (() => { try { return JSON.parse(localStorage.getItem('shongkhochil') || '{}'); } catch { return {}; } })();
const opt = { jet: 'j10c', start: 'north', tab: 'free', route: ROUTES[0].id, spot: SPOTS[0].id, sky: 'fair', detail: 'medium', motion: 1, lens: 1, drops: 1, grain: 1, clear: .62, far: 1, sway: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, wing: 1, vol: .7, units: 'kt', mouse: 'look', soft: 1, ...(shot ? { jet: shot.jet, start: shot.start, clear: STARTS.find((x) => x.id === shot.start).clear, sky: shot.sky ?? 'fair' } : saved) };
if (!PLANES[opt.jet]) opt.jet = IDS[0];
const save = () => { if (!shot) try { localStorage.setItem('shongkhochil', JSON.stringify(opt)); } catch { /* storage is off: play on */ } };

let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), logarithmicDepthBuffer: true, antialias: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { new Ui($('#ui'), { reload: () => location.reload() }).show('broken', { title: 'This browser cannot draw the Earth.', text: 'The game needs 3D graphics (WebGL 2). Update the browser, or turn on hardware acceleration in its settings.' }); throw e; }
$('#gl').addEventListener('webglcontextlost', () => { mode = 'broken'; input.live = false; ui.show('broken', { title: 'The graphics chip stopped drawing.', text: 'It may have run out of memory. Your settings and logbook are safe.' }); });
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = import.meta.env.DEV || !!shot || q.has('debug');      // asking for errors makes the page wait for the driver
const world = new World(renderer, PHONE), view = new View(renderer, world), hud = new Hud($('#hud')), sound = new Sound(), frame = new THREE.Matrix4();
let s = new Jet(JETS.j10c), at = [23.8, 90.4], nav = null, mode = 'loading', acc = 0, last = 0, trail = [], trailT = 0, gearTo = 0, flapTo = 0, td = null, tdT = 0, agl = 1000, mapT = 0, wind = windFrom(300, 6), sunAt = { az: 260, el: 25 }, follow = null, lead = null, back = null, touch = -99;
const log = new Logbook(!shot), tasks = new Tasks(log), film = new Replay(), theRoute = () => (opt.tab === 'routes' && !shot ? ROUTES.find((x) => x.id === opt.route && canFly(x.id, opt.jet)) ?? ROUTES[0] : null);
/** What the start screen has picked: a place, or the first metres of a route. */
const theSpot = () => (opt.tab === 'spots' && !shot ? SPOTS.find((x) => x.id === opt.spot) ?? SPOTS[0] : null), tries = {};
const origin = () => { const r = theRoute(), m = theSpot(); return m ? { ...m, name: `On the mark, ${m.name}`, clear: m.clear } : r ? { ...r.start, name: r.name, route: r, quick: r.quick } : opt.start === 'lead' && !shot ? LEAD : opt.start === 'any' && !shot ? (some && canDo(some, opt.jet) ? taken(some) : taken((some = tasks.any(opt.jet)))) : STARTS.find((x) => x.id === opt.start) ?? STARTS[0]; };
/** The flight for a task, or for "Take me somewhere". some: the place it picked. */
let some = null, came = null; const taken = (t) => ({ ...t.from, name: t.find ? 'A place to find' : t.name, say: t.say });

const clock = shot ? shot.clock ?? 4000 : (Date.now() / 1000) % 86400;       // boats and airliners go by the time of day
let lens = 1;
/** A phone keeps less ground in memory and draws the world smaller, but the jet a little sharper: its pixels are tiny. */
const level = () => { const d = DETAIL[opt.detail]; return !thumbs.phone ? d : opt.detail === 'low' ? { ...d, px: 1.5, world: .6, plants: .45, n: 5, drops: 4000, mb: 150 } : { ...d, px: Math.min(1.5, d.px), mb: 155 }; };
const DETAIL = { low: { px: 1, world: .72, err: 5, cloud: 'low', part: .5, plants: .55, steps: 12, n: 6, drops: 7000, mb: 260 }, medium: { px: 1.1, world: .84, err: 2.5, cloud: 'low', part: .55, plants: 1, steps: 12, n: 10, drops: 14000, mb: 330 }, high: { px: 2, world: 1, err: 1.5, cloud: 'medium', part: 1, plants: 1, steps: 40, n: 16, drops: 21000, mb: 480 } };
function look() {
  const d = level(), wet = opt.sky === 'rain', f = world.film; world.rain = wet ? 1 : 0; world.tiles.errorTarget = d.err; world.setClear(opt.clear); world.setSun(at[0], at[1], sunAt); world.setClouds(d.cloud, wet ? .74 : .26, d.part, d.steps); world.setMemory(d.mb); world.planting.amount = d.plants; world.calm = opt.detail === 'low' && !shot;
  f.motion = opt.motion; f.blur.samples = d.n; lens = opt.lens && opt.detail !== 'low' ? 1 : 0; f.u(f.print, { uGrain: opt.grain ? .022 : 0 }); view.fx.drops = d.drops; view.far = opt.far; view.life = opt.sway; view.wing.on = !!opt.wing; sound.vol = opt.vol; hud.units = opt.units; input.mouseFly = opt.mouse === 'fly'; size();
}
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, level().px) * (opt.detail === 'low' ? opt.soft : 1); renderer.setPixelRatio(d); renderer.setSize(w, h, false); world.setSize(w, h, level().world); view.setSize(w, h); hud.size(w, h, Math.min(2, devicePixelRatio)); if (mode === 'fly' && thumbs.phone && h > w) act.pause(); }
addEventListener('resize', size);

const act = {
  key(c) {
    if (c === 'Escape' || c === 'KeyP') { if (mode === 'fly') act.pause(); else if (mode === 'pause') act.resume(); else if (mode === 'replay') act.live(); return; } if (c === 'KeyR' && (mode === 'fly' || mode === 'replay')) return mode === 'fly' ? act.replay() : act.live(); if (c === 'KeyM' && mode === 'fly') return act.map(); if (c === 'Backspace' && mode === 'crash') return act.rewind(); if (mode !== 'fly') return; if (arrive?.w.quick && (c === 'Backspace' || (c === 'Enter' && ui.open === 'landing'))) return act.again();
    if (c === 'KeyG' && !s.wow) { gearTo = gearTo ? 0 : 1; if (thumbs.on && s.j.flapCL) flapTo = gearTo; } if (c === 'KeyF') flapTo = flapTo >= 1 ? 0 : flapTo + .5; if (c === 'KeyV') { opt.far = opt.far < .9 ? 1 : opt.far < 1.3 ? 1.7 : .72; view.far = opt.far; save(); } if (c === 'KeyH') { hud.on = hud.on ? 0 : 1; ui.quiet(!hud.on); }
  },
  /** After a crash: a few seconds earlier, in the same flight. */
  rewind() { log.undo(); if (!rewind()) act.again(); },
  wheels() { act.key('KeyG'); }, reload() { location.reload(); },
  wheel(d) { view.far = opt.far = clamp(opt.far * (1 + d * .0008), .62, 3); save(); },
  async set(k, v) { if (k === 'stand') { stand = v; return; } const was = opt[k]; opt[k] = v; if (k === 'detail') { opt.hand = 1; opt.soft = 1; } if (k === 'tab') opt.clear = origin().clear; save(); if (k === 'jet' || (k === 'tab' && was !== v)) { ui.show('start', opt); if (k === 'jet' && !view.have.has(v)) ui.fetching(JETS[v].name, view.preload(v)); return begin(); } if (k === 'sky' && mode === 'start') return begin(); look(); },
  async pick(id) { if (id === 'any') some = tasks.any(opt.jet); opt.start = id; opt.clear = origin().clear; save(); ui.show('start', opt); await begin(); },
  async aim(id) { opt.spot = id; opt.clear = origin().clear; save(); ui.show('start', opt); await begin(); },
  /** From the logbook: straight into the air, where a task can be done. */
  async task(id) {
    const t = TASKS.find((x) => x.id === id); log.end(); ui.show('loading'); mode = 'loading'; if (!canDo(t, opt.jet)) opt.jet = t.jets[0]; if (t.sky) opt.sky = t.sky; if (t.route) { opt.tab = 'routes'; opt.route = t.route; } save();
    if (t.route) await begin(); else if (t.from === 'liner') { const go = () => world.traffic.near([22.5, 91], world.time + clock), put = (q) => ({ kind: 'air', at: offset(offset(q.at, q.hdg + 180, 1100), q.hdg + 90, 160), alt: q.h - 25, spd: 214, hdg: q.hdg, clear: .5, cloud: .26, wind: [270, 6], wet: [270, 6], name: t.name, say: t.say, liner: 1 }), q = go(); if (!q) { await begin(); } else { await begin(put(q)); const w = put(go() ?? q); at = w.at; s.trim(w.alt, w.spd, w.hdg * DEG, 0, 0); s.step(1e-4); input.keep = thumbs.on ? null : s.ias; world.film.cut(); film.clear(); } }
    else await begin(taken(t)); act.fly();
  },
  others() { tasks.more(); act.book(); },
  async follow(id) { opt.route = id; opt.clear = origin().clear; save(); ui.show('start', opt); await begin(); },
  async fly() { sound.start(); if (thumbs.phone) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation.lock?.('landscape')).catch(() => { /* an iPhone has no full screen for pages: fly on without it */ }); if (!there) { mode = 'loading'; view.mode = 'chase'; ui.show('loading'); await landed; } world.peek(); tune.reset(); mode = 'fly'; input.live = true; view.mode = 'chase'; ui.show('flight'); const w = arrive?.w, r = s.j.rotKt; ui.hint(lead ? `Fly into the outline beside the ${PLANES[PLANES[s.j.id].mate].name}. ${thumbs.on ? 'Power up closes in, power down drops back' : '<kbd>Shift</kbd> closes in, <kbd>X</kbd> drops back'}. Let go, and you keep pace` : w?.say ? (thumbs.on ? w.say.replace(/ with [WX]\b/, '').replace('Hold S and keep', 'Pull back and keep').replace('Hold D until', 'Roll until').replace('Hold Shift until', 'Slide the power up until').replace(', and keep holding it', '') : w.say) : w?.spot ? `Put the wheels on the green mark. Two white and two red lights mean the slope is right. Raise the nose a little just before you touch` : w?.kind === 'runway' ? thumbs.on ? `Slide the power to the top, then pull the left thumb back at ${r} kt` : `Hold <kbd>Shift</kbd> for full power${s.j.wet ? ' and the afterburner' : ''}, then pull back with <kbd>S</kbd> at ${r} kt` : w?.kind === 'final' ? `Keep the small circle on the near end of the runway. Two white and two red lights mean the slope is right${thumbs.on ? '' : '. <kbd>Shift</kbd> and <kbd>X</kbd> set the speed'}` : follow ? `Steer for the mark: ${follow.point.name}. Miss it, and the next one still works` : thumbs.on ? 'Left thumb flies. Right thumb slides the power: up is faster, down is slower' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to fly, <kbd>Shift</kbd> speeds up, <kbd>X</kbd> slows down, let go and the speed stays. <kbd>Esc</kbd> for the rest', 9000); if (!log.now) log.begin(s.j.id, w?.name ?? 'Free flight', w?.quick); },
  pause() { mode = 'pause'; input.live = false; thumbs.release(); ui.show('pause', { opt }); }, resume() { mode = 'fly'; input.live = true; ui.show('flight'); }, back() { mode === 'pause' ? act.pause() : act.leave(1); },
  async again() { if (arrive?.w.quick) { ui.blink(); setTimeout(() => { if (mode === 'loading') ui.show('loading'); }, 450); } else ui.show('loading'); mode = 'loading'; log.end(); if (came?.liner) return act.task('liner'); await begin(came); act.fly(); }, async leave(keep) { mode = 'start'; if (keep !== 1) log.end(); input.live = false; view.mode = 'circle'; ui.show('start', opt); if (keep !== 1) await begin(); },
  controls() { ui.show('controls', { back: 'back' }); }, credits() { ui.show('credits', { back: 'back' }); }, map() { if (mode === 'fly') mode = 'pause'; input.live = false; ui.show('map', { at, hdg: s.hdg, nav, back: mode === 'start' ? 'back' : 'resume', trail, follow, r: mode === 'start' ? theRoute() : null }); },
  book() { ui.show('book', { b: log.b, sum: log.totals(), back: 'back', three: tasks.three(), more: tasks.open().length > 3, found: FINDS.filter((q) => tasks.done(q.id)) }); }, file() { const a = document.createElement('a'); a.href = URL.createObjectURL(log.file()); a.download = 'chil-logbook.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); },
  /** Swap the live jet for a copy that is moved by the film. live() puts everything back as it was. */
  replay() {
    if (mode === 'replay') return; if (film.length < 3) return ui.hint('Fly a little first. Then there is something to watch', 4000); back = { s, at, agl, nav, mode, lead, look: { ...input.look } }; s = new Jet(s.j); mode = 'replay'; input.live = false; filmT = 0; standKey = ''; view.mode = 'stand'; view.post = { f: 0, d: 30 }; view.wing.reset(back.agl > 60); beside(null); hud.clear(); ui.show('replay', { kind: stand });
  },
  live() { if (mode !== 'replay') return; const b = back; back = null; ({ s, at, agl, nav } = b); mode = b.mode; view.mode = 'chase'; view.post = null; world.film.cut(); view.wing.reset(agl > 140 && s.gear < .5); beside(b.lead); if (mode === 'crash') ui.show('crash', { why, back: film.length > 6 }); else if (td?.shown && s.wow) { mode = 'fly'; input.live = true; ui.show('landing', { td, units: opt.units }); } else act.pause(); },
  steer(id) { follow = null; nav = target(id); if (mode === 'start') act.fly(); else act.resume(); },
  async jump(id) { log.end(); ui.show('loading'); mode = 'loading'; const t = target(id); if (t.runway) await begin({ kind: 'final', rwy: id, dist: 9000, to: id, name: `Near ${t.name}` }); else { const b = 200, p = offset(t.at, b, Math.max(16000, t.h * 5)); await begin({ kind: 'air', at: p, alt: Math.max(900, t.h * .85), spd: 210, hdg: bearing(p, t.at), to: id, name: `Near ${t.name}` }); } act.fly(); },
};
const input = new Input($('#gl'), act), ui = new Ui($('#ui'), act), thumbs = new Thumbs(input, $('#ui'), () => { ui.touch = hud.thumbs = true; if (mode === 'fly') ui.show('flight'); }); ui.touch = hud.thumbs = thumbs.on; if (thumbs.phone && !saved.detail && !shot) opt.detail = 'low';
ui.best = (id) => log.best(`${id}/${opt.jet}`);
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'fly') act.pause(); });

let there = false, landed = Promise.resolve(), arrive = null, ticket = 0, still_ = 0, seen = false, since = 0, first = true;
const never = new Promise(() => {});
/** Put the jet where a flight starts. Resolves when the ground around it has arrived; the start screen does not wait for that. A newer call cancels an older one. */
async function begin(from) { came = from ?? null;
  const w = { ...(from ?? origin()), ...(shot ?? {}) }, id = shot?.jet ?? opt.jet, me = ++ticket, was = at; let ok; landed = new Promise((f) => { ok = f; }); arrive = null; there = seen = false; await view.setJet(id); if (me !== ticket) return never;
  const me_ = PLANES[id]; if (!shot && w.kind === 'air') { if (w.low && w.alt > (me_.high ?? 1e9)) Object.assign(w, w.low); w.alt = Math.min(w.alt, me_.high ?? 1e9); w.spd = Math.min(w.spd, me_.fast ?? 1e9); } s = new Jet(JETS[id]); s.eager = me_.eager; s.nimble = me_.nimble; s.spry = me_.spry ?? 1; swift = 1; input.keep = null; input.off = false; input.held = 0; s.fuel = s.j.fuel * .8; trail = []; td = null; input.pitch = input.roll = input.yaw = 0; input.look.yaw = input.look.pitch = 0; follow = w.route ? new Follow(w.route) : null; nav = follow ? follow.point : target(w.to); if (w.spot) nav = { ...nav, at: w.end ? nav.runway.he : nav.runway.le, spot: w.spot }; world.mark(w); tasks.fresh(); film.clear(); touch = -99; flapTo = 0; hug = hugTo = 0;
  if (w.kind === 'runway') { const r = RUNWAYS.find((x) => x.id === w.rwy), h = bearing(r.le, r.he); at = offset(r.le, h, 60); s.park(r.elev, h * DEG); input.lever = 0; input.ab = 0; gearTo = 1; flapTo = s.j.flapCL ? .5 : 0; }
  else if (w.kind === 'final') { const r = RUNWAYS.find((x) => x.id === w.rwy), A = w.end ? r.he : r.le, h = bearing(A, w.end ? r.le : r.he), g = -3 * DEG; s.gear = gearTo = 1; s.flap = flapTo = s.j.flapCL ? 1 : 0; s.fuel = s.j.fuel * .3;
    if (w.rolled) { at = offset(A, h, w.rolled); s.park(r.elev, h * DEG); s.v = [Math.sin(h * DEG) * 30, 0, -Math.cos(h * DEG) * 30]; } else { const a = s.j.aApp, m = s.mass, cl = JETS[id].CLmax * Math.sin((Math.PI / 2) * (a / s.j.aCLmax)) + s.flap * (s.j.flapCL ?? 0), h0 = r.elev + Math.tan(-g) * (w.dist + 300) + 2, V = Math.sqrt((2 * m * G * Math.cos(g)) / (isa(h0).rho * s.j.S * cl)); at = offset(A, h + 180, w.dist); s.trim(h0, V, h * DEG, g); input.lever = .34; } input.ab = 0; if (w.rolled) input.lever = 0; s.core = input.lever; }
  else { /* in rain a low start begins under the cloud, or there is nothing to see */ at = [w.lat ?? w.at[0], w.lon ?? w.at[1]]; s.trim(opt.sky === 'rain' && !w.deck && w.wet && w.alt > 520 && w.alt < 3000 ? 520 : w.alt, w.spd, w.hdg * DEG, 0, (w.bank ?? 0) * DEG); input.lever = s.j.wet ? .52 : .78; input.ab = 0; s.core = input.lever; gearTo = 0; if (w.dry) s.fuel = s.core = input.lever = 0; }
  s.step(1e-4); if (w.kind === 'air' || (w.kind === 'final' && !w.rolled)) { const v = s.ias; if (w.kind === 'air') { s.c.speed = v; s.step(1e-4); s.c.speed = null; s.core = input.lever = s.c.core; s.c.ab = 0; } if (!thumbs.on) input.keep = v; }       // begin with the power that keeps this speed
  if (shot) { if (shot.bank) s.n = shot.n ?? 1 / Math.cos(shot.bank * DEG); if (shot.ab || shot.power) { s.ab = shot.ab ?? 0; s.core = 1; input.lever = 1; } if (shot.look) [view.look.yaw, view.look.pitch] = [view.look.ty, view.look.tp] = shot.look; if (shot.lift) { const r = RUNWAYS.find((x) => x.id === w.rwy), h = bearing(r.le, r.he); at = offset(r.le, h, 1250); s.trim(r.elev + shot.lift, 88, h * DEG, 9 * DEG); s.gear = 1; s.step(1e-4); } }
  { const st = origin(), [f, v] = opt.sky === 'rain' ? w.wet ?? st.wet : w.wind ?? st.wind; wind = windFrom(f, v); sunAt = sunFor(w.kind === 'air' ? w.hdg : s.hdg / DEG); world.deck = w.deck ?? 0; }
  view.wing.reset(w.kind !== 'runway' && w.kind !== 'final'); beside(w.lead ? new Lead(s, PLANES[id], id) : null); world.film.cut(); look(); view.mode = shot && !shot.circle ? 'chase' : 'circle'; view.still = !!shot; Object.assign(view.orbit, shot?.circle ?? { yaw: -.9, pitch: .08, dist: 25 }); if (mode === 'loading' && !first) view.mode = 'chase';
  const far = first || distance(was, at) > 3000; still_ = 0; since = performance.now(); if (far) { world.veil = first ? 1 : Math.max(world.veil, .01); world.left = true; } first = false; arrive = ok; arrive.w = w; return landed;
}
/** Has the ground arrived? Asked once a frame. */
function settle() {
  if (there || !arrive) return; if (!net.state && performance.now() - since > 25e3 && !shot) ui.trouble('slow'); const b = world.busy(), v = world.tiles.visibleTiles.size; seen ||= world.open && performance.now() - since > 600 && v > 5 && v > b * .12; still_ = world.open && b === 0 && v > 3 && !world.planting.missing ? still_ + 1 : 0; ui.progress(clamp(v / (v + b * .4 + 3), .06, 1), world.open ? (b > 30 ? 'Laying out the ground' : 'Lifting the mountains') : 'Opening the sky');
  if (still_ < 8 && !(world.open && v > 0 && performance.now() - since > (shot ? 240e3 : v > 5 ? 14e3 : 30e3))) return; there = seen = true; ui.trouble(net.state); world.planting.dirty = true; s.ground = under(); agl = s.p[1] - s.ground - (s.j.gearH - .12);
  if (arrive.w.kind === 'runway' && !arrive.w.lift || arrive.w.rolled) s.p[1] = RUNWAYS.find((x) => x.id === arrive.w.rwy).elev + s.j.gearH - .12; if (mode === 'loading') world.veil = 0; arrive();
}

/** From high up the land hardly seems to move, however fast you go. So above about 1,200 m over the ground it passes faster than it should: a third faster in a slow cruise, up to 2.8 times near Mach 1.3. The propeller planes reach it at lower speeds (brisk in planes.js). Low down, and for every landing, it is true to scale. */
let swift = 1; const swell = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const move = (dt) => { const to = 1 + 1.8 * swell(165, 430, s.V * PLANES[s.j.id].brisk) * swell(1200, 4200, agl); swift += (to - swift) * Math.min(1, dt * (to < swift ? 3 : 1.5)); const R = (6371000 + s.p[1]) / swift; at = [at[0] - s.p[2] / R / DEG, at[1] + s.p[0] / (R * Math.cos(at[0] * DEG)) / DEG]; s.p[0] = s.p[2] = 0; };
const under = () => onRunway(at, 6)?.r.elev ?? Math.max(0, world.heightAt(...at) ?? 0);
function sim(dt) {
  input.update(dt, s.wow, s); lead?.help(input, s, thumbs, dt); input.apply(s.c); lead?.calm(s.c); if (td?.mark && s.wow && world.time - touch > .8) { s.c.speed = null; s.c.core = s.c.ab = 0; s.c.brake = s.c.air = 1; } view.look.ty = input.look.yaw; view.look.tp = input.look.pitch; s.flap += clamp(flapTo - s.flap, -.35 * dt, .35 * dt); s.gear += clamp(gearTo - s.gear, -.3 * dt, .3 * dt);
  const on = onRunway(at, 6), hh = on ? on.r.elev : under(); s.ground = hh; const was = s.wow; acc += dt; s.c.wind = s.wow ? [0, 0, 0] : airAt(world.local[0], -world.local[1], agl, world.time, wind, world.wet > .5); let n = 0; while (acc >= STEP && n++ < 12) { s.step(STEP); acc -= STEP; } if (n >= 12) acc = 0;
  if (lead) led(dt); move(dt); agl = s.p[1] - hh - (s.j.gearH - .12); hugging(dt);
  film.note(dt, s, at); if ((logT += dt) > .5) { const q = log.tick(logT, s, at); logT = 0; if (q) ui.hint(`${q.name}, a new place in your logbook`, 5000, 1); } if (follow && !follow.done) way();
  { const t = tasks.tick(dt, moment); if (t) ui.hint(t[0].find ? `${t[0].find.line}. It is in your logbook` : `Done: ${t.map((q) => q.name[0].toLowerCase() + q.name.slice(1)).join('. And: ')}`, 8000); }
  if ((trailT += dt) > 4) { trailT = 0; trail.push([...at]); if (trail.length > 400) trail.shift(); }
  if (s.wow && !was) { if (s.sink > 6.5 || Math.abs(s.phi) > 25 * DEG) return end('Too hard for the wheels.'); if (on && td?.mark) touch = Math.max(touch, world.time - 1.4); else if (on && s.V > 30) { td = { sink: Math.max(0, s.sink), x: 0, y: on.y, ias: s.ias, name: '' }; const f = Math.cos(s.hdg - on.hdg * DEG) > 0; td.x = f ? on.x : on.r.len - on.x; if (!f) td.y = -td.y; td.name = `${on.r.name}, runway ${on.r.no[f ? 0 : 1]}`; tdT = 0; if (world.time - touch > 8) log.land(td); touch = world.time; if (arrive?.w.spot && on.r.id === arrive.w.rwy && f === !arrive.w.end) marked(on.r); } }
  if (td && s.wow && !td.shown && (s.V < 40 || (td.mark && world.time - touch > 2))) { td.shown = 1; ui.show('landing', { td, units: opt.units }); } if (s.wow && !on && s.V > 45 && !td?.shown) return end('Off the runway, too fast.');
  if (s.gear < .99 && s.p[1] - hh < 1) end(hh < .5 ? 'You met the sea.' : 'You met the ground.');
}
/** Wheels down on a runway with a mark: count it and keep the best. */
function marked(r) { const w = arrive.w, k = `${w.id}/${s.j.id}`, m = count(td, w.spot, r.wid), old = (tries[k] ??= []); td.mark = { ...m, ...log.spot(k, m.all), spot: w.spot, wid: r.wid, old: old.slice(-6) }; old.push([td.x, td.y]); }
/** The one you fly beside, or null. */
function beside(l) { lead = hud.lead = view.wing.boss = l; }
/** A step on the leader's wing. Far off, it is the thing to steer for. After the last turn it pulls away and you see how long you held your place. */
function led(dt) {
  const e = lead.step(dt, s, thumbs.on); nav = lead.d > 420 ? { id: 'lead', name: PLANES[PLANES[s.j.id].mate].name, at: [at[0] - lead.p.z / 6371000 / DEG, at[1] + lead.p.x / (6371000 * Math.cos(at[0] * DEG)) / DEG], h: s.p[1] + lead.p.y } : null; if (e === 'go') ui.hint('That is your place. Now the turns: tilt your wings like the leader does', 7000);
  if (e === 'end') { const q = lead.score; beside(null); nav = null; view.wing.state = 'go'; input.keep = thumbs.on ? null : s.ias; ui.show('landing', { td: { lead: { ...q, ...log.spot(`lead/${s.j.id}`, q.sum), by: PLANES[PLANES[s.j.id].mate].name } }, units: opt.units }); }
}
/** What the tasks look at, ten times a second. up and nose: 1 is straight up. */
function moment() { const [x, y, z, w] = s.q, l = s.p[1] > 9000 ? world.traffic.near(at, world.time + clock) : null; if (l && came?.liner) nav = { id: 'liner', name: 'Airliner', at: l.at, h: l.h }; return { s, at, agl, ground: s.ground, wet: world.wet, wall, jet: s.j.id, up: 1 - 2 * (x * x + z * z), nose: -2 * (y * z - w * x), td: s.wow && td && world.time - touch < .5 ? td : null, beside: lead?.run ?? 0, route: follow?.done ? follow.r.id : null, liner: l ? Math.hypot(distance(at, l.at), s.p[1] - l.h) : 1e9 }; }
let why = '', stand = 'side', standKey = '', filmT = 0, filmN = 0, logT = 0; const _spot = new THREE.Matrix4();
function end(w) { why = w; sound.thump(1); thumbs.release(); if (arrive?.w.quick) { if (rewind()) ui.hint(`${w} Back a few seconds${thumbs.on ? '' : '. <kbd>Backspace</kbd> starts again from the top'}`, 4500); else act.again(); return; } mode = 'crash'; input.live = false; log.crash(w); ui.show('crash', { why, back: film.length > 6 }); }
/** Back in the air, at least five seconds before the end, at a moment when the way ahead was clear. False when the film does not reach that far. */
function rewind() {
  const b = film.b, T = b.length && b[b.length - 1].t, open = (o) => o.h - o.ground > 40 && [1.2, 2.4, 3.6].every((t) => { const R = 6371000 * DEG, g = world.heightAt(o.at[0] - o.v[2] * t / R, o.at[1] + o.v[0] * t / (R * Math.cos(o.at[0] * DEG))); return g === null || g === undefined || o.h + o.v[1] * t - Math.max(0, g) > 30; });
  let k = b.length - 1; while (k >= 0 && (T - b[k].t < 5 || !open(b[k]))) k--; if (k < 0) return false; film.cut(k); at = film.read(film.length, s); Object.assign(s, { aRef: s.a, aRate: 0, roll: 0, hold: null, wow: false }); s.c.speed = null; acc = 0; td = null; touch = -99; gearTo = s.gear > .5 ? 1 : 0; flapTo = Math.round(s.flap * 2) / 2;
  input.pitch = input.roll = input.yaw = 0; input.held = 0; input.off = false; input.lever = s.core; input.ab = s.ab; input.keep = thumbs.on ? null : Math.max(s.floor, s.ias); s.ground = under(); agl = s.p[1] - s.ground - (s.j.gearH - .12); trail.splice(-1); view.mode = 'chase'; world.film.cut(); view.wing.reset(s.gear < .5); lead?.meet(); if (mode !== 'fly') ui.show('flight'); mode = 'fly'; input.live = true; ui.blink(); return true;
}
/** How close the land is beside or below you, 0 to 1. Asked a few times a second. You hear it, and the picture trembles a little. */
let hug = 0, hugTo = 0, hugT = 0, wall = false;
function hugging(dt) {
  if ((hugT -= dt) < 0) { hugT = .1; let d = agl; wall = false; const tr = Math.atan2(s.v[0], -s.v[2]) / DEG; if (agl < 1500) for (const sd of [-90, 90]) for (const m of [45, 90, 150, 220]) if ((world.heightAt(...offset(at, tr + sd, m)) ?? -99) > s.p[1] - 8) { d = Math.min(d, m); wall = true; break; } hugTo = clamp(1 - (d - 12) / 190, 0, 1) * clamp((s.V * PLANES[s.j.id].brisk - 70) / 130, 0, 1) * (s.gear > .5 ? .3 : 1); }
  hug += (hugTo - hug) * Math.min(1, dt * 6); view.close = hug;
}
/** Along a route: the next mark, and a line about each place as it comes up. */
function way() { const e = follow.step(at, Math.atan2(s.v[0], -s.v[2]) / DEG, s.V, !!td && s.wow && s.V < 40); if (e === 'say') ui.hint(follow.point.say, 11000); else if (e) { nav = follow.point; if (e === 'end') { log.route(follow.r.name); if (!s.wow) ui.hint('That is the whole route. Fly on, or press <kbd>Esc</kbd> to pick another', 9000); } } }
/** One frame of the replay: put the copy of the jet where the real one was, and move the camera to its stand. */
function screen(dt) {
  filmT += dt; const L = film.length; if (filmT > L + 1.2) { filmT = 0; filmN++; standKey = ''; view.wing.reset(back.agl > 60); } const x = Math.min(filmT, L); at = film.read(x, s); agl = s.p[1] - s.ground - (s.j.gearH - .12); ui.replayAt(x / L);
  const o = stand === 'side' ? { key: 'side' } : film.stand(stand, x, (p) => world.heightAt(...p)); if (o.key !== standKey) { standKey = o.key; world.film.cut(); view.post = { d: 30 }; if (o.at) { world.frameAt(o.at[0], o.at[1], o.h, _spot); view.post.place = new THREE.Vector3().setFromMatrixPosition(_spot); view.post.at = o.at; view.post.h = o.h; } } view.post.f = x / L;
}

/** The first five seconds of a flight, once the ground has stopped pouring in, tell whether this machine keeps up. A middle frame over 20 ms: one step down, then measure again. The result is kept, and a choice made by hand always wins. */
const tune = {
  t: 0, wait: 0, n: [], reset() { this.t = this.wait = 0; this.n = []; },
  add(ms) {
    if (opt.hand || opt.tuned || shot || document.hidden || ms > 400) return; if (this.t === 0 && (this.wait += ms) < 12e3 && (this.wait < 800 || world.busy() > 6)) return; this.t += ms; this.n.push(ms); if (this.t < 5000) return; const mean = this.n.sort((x, y) => x - y)[this.n.length >> 1]; this.reset(); this.mean = mean;
    if (mean <= (thumbs.phone ? 30 : 20)) { opt.tuned = 1; return save(); } if (opt.detail === 'high') opt.detail = 'medium'; else if (opt.detail === 'medium') opt.detail = 'low'; else if (opt.soft > .8) opt.soft = .8; else { opt.tuned = 1; return save(); } save(); look(); ui.hint('Detail turned down to keep the picture moving. You can change it in the pause screen', 7000);
  },
};
/** Lens blur stays under a pixel or two in flight. Seen from this far real distance is almost sharp: blur it more and a city turns into a toy. The start screen may go to 3. */
function draw(dt) {
  settle(); { const to = there || (seen && mode === 'start') ? 0 : world.veil > 0 ? 1 : 0; world.veil = clamp(world.veil + clamp(to - world.veil, -dt / .9, dt / .3), 0, 1); }
  view.shift = ui.open === 'start' ? (innerWidth > 900 ? 196 : innerWidth > 560 ? 170 : 0) : 0; world.setAir(at[0], at[1], s.p[1], wind); world.exposure = 13 + 10 * world.wet; { const f = world.film; const still = view.mode === 'circle' ? 2.6 : 1; f.u(f.blur, { uBack: view.mode === 'circle' ? .4 : 0, uFarPx: lens * still, uNearPx: lens * 2 * Math.min(1.5, still) }); f.u(f.print, { uWet: world.wet, uDrops: opt.drops * world.wet * .8 }); }
  world.frameAt(at[0], at[1], s.p[1], frame); view.at = at; view.flying = mode === 'fly' || mode === 'pause' || (!!shot && !!shot.wing); view.update(s, dt, frame, input); { const o = view.mode === 'stand' && view.post.at ? view.post : null, p = o ? o.at : at; world.planting.update(dt, p[0], p[1], o ? Math.max(1, Math.min(agl, o.h - s.ground)) : agl, wind, world.wet); } world.life.eager = mode !== 'fly'; world.life.update(dt, s, at, agl, world.wet, world.time + clock); world.traffic.update(at, world.time + clock, view.camera.fov); slopeLights(world); renderer.info.reset(); world.render(dt);
  if (mode === 'fly' || (shot && (!shot.ui || shot.ui === 'landing'))) { hud.teach = !shot && !((input.used ?? 0) > 1.5); hud.draw(s, view, nav, at, agl); if ((mapT -= dt) <= 0 || shot) { mapT = .15; ui.flightData({ s, at, nav, trail, opt, wind, follow }); } if (thumbs.on) thumbs.draw(s); } else hud.clear();
}
/** Frames a second, only when the address ends in ?fps: the last second, then the whole flight. Pausing and picking a start do not count. */
const rate = q.has('fps') && { el: document.body.appendChild(Object.assign(document.createElement('div'), { className: 'rate' })), n: 0, ms: 0, N: 0, MS: 0, was: '', add(ms) { if (this.was !== 'fly') { this.was = 'fly'; return; } this.n++; this.ms += ms; if (this.ms < 1000) return; this.N += this.n; this.MS += this.ms; this.el.textContent = `${Math.round(this.n * 1000 / this.ms)} fps, ${Math.round(this.N * 1000 / this.MS)} this flight, ${opt.detail}`; this.n = this.ms = 0; } };
function loop(t) { const ms = t - last, dt = clamp(ms / 1000, 0, .1); last = t; if (rate) { if (mode === 'fly') rate.add(ms); else { rate.was = mode; if (mode === 'start') rate.N = rate.MS = 0; } } if (mode === 'fly') { sim(dt); tune.add(ms); } else if (mode === 'replay') screen(dt); else if (mode === 'start') { if (there && world.veil === 0) world.peek(frame, s.hdg); view.orbit.t = (view.orbit.t ?? 0) + dt; view.orbit.yaw = -.9 + .45 * Math.sin(view.orbit.t * .06); } if (ui.open !== 'map' || !there) draw(mode === 'fly' || mode === 'start' || mode === 'loading' || mode === 'replay' ? dt : 0); listen(); requestAnimationFrame(loop); }
/** The microphone is the camera. The wind it hears is the same gust that moves the jet and the trees. */
function listen() { const p = view.camera.position, d = p.length(), still = view.mode === 'stand' && !!view.post?.place; sound.update(s, mode === 'fly' || mode === 'replay', { close: still || mode !== 'fly' ? 0 : hug, d: still ? d : d * 18.5 / PLANES[s.j.id].reach, tail: p.z / Math.max(d, .1), still, key: standKey + filmN, wet: world.wet, wind: Math.hypot(...airAt(world.local[0], -world.local[1], still ? 10 : agl, world.time, wind, world.wet > .5)) }); }

window.GAME = { thumbs, sound, hud, log, film, screen, tasks, get lead() { return lead; }, get follow() { return follow; }, get there() { return there; }, tune, get nav() { return nav; }, sim, draw, set nav(v) { nav = v; }, get td() { return td; }, set at(v) { at = v; }, begin,  get s() { return s; }, world, view, opt, act, input, renderer, get at() { return at; }, get mode() { return mode; }, get agl() { return agl; }, STARTS, distance };
await Promise.all([document.fonts.load('14px "B612 Mono"'), document.fonts.load('14px B612'), document.fonts.load('700 14px B612')]).catch(() => { /* no letters of our own today: the browser has some */ }); net.on((v) => { ui.trouble(v); if (!v) since = performance.now(); });
const ready = begin(); await view.setJet(opt.jet); if (shot?.wing) await view.preload(PLANES[opt.jet].mate); await world.warm();
/** A made-up page for the picture of the logbook. */
function sample() { const t = Date.UTC(2026, 11, 26, 10), f = (d, jet, from, air, ...sink) => ({ day: t - d * 864e5, jet, from, air, landings: sink.map((x) => ({ at: '', sink: x })), seen: [] }), b = { flights: [f(3, 'yak130', "Cox's Bazar final", 410, 2.1), f(2, 'j10c', 'The northern wall', 1320), f(2, 'yak130', 'A full circuit', 455, 1.6, .9), f(1, 'j10c', 'Everest circle', 640), f(0, 'j10c', 'Coast run', 702)], seen: Object.fromEntries(['everest', 'kanchenjunga', 'makalu', 'coxs', 'martins', 'phangnga'].map((k) => [k, t])) }; log.b = b; return { b, sum: log.totals(), back: 'back' }; }
if (shot) {
  world.start(); let done = false; ready.then(() => { done = true; }); while (!done) { world.setAir(at[0], at[1], s.p[1], wind); world.frameAt(at[0], at[1], s.p[1], frame); view.update(s, 1 / 60, frame, input); agl = s.p[1] - under(); world.planting.update(.05, at[0], at[1], agl, wind, world.wet); world.tiles.update(); settle(); await new Promise((r) => setTimeout(r, 30)); } world.veil = 0; view.mode = shot.circle ? 'circle' : 'chase';
  const d = Object.assign(opt, { jet: shot.jet, start: shot.start }); mode = 'shot'; const data = { start: Object.assign(d, { tab: shot.tab ?? 'free', route: 'coast' }), book: { ...sample(), three: tasks.three(), more: true, found: FINDS.slice(1, 3) }, replay: { kind: 'side' }, map: { at, hdg: s.hdg, nav, back: 'resume', trail: [] }, pause: { opt: d }, controls: { back: 'back' }, credits: { back: 'back' }, landing: { td: { sink: 1.8, x: 342, y: 3, ias: 104 * KT, name: "Cox's Bazar, runway 17" }, units: 'kt' }, crash: { why: 'You met the sea.' } }; ui.focus = shot.focus; ui.preset = shot.preset;
  if (shot.run) { view.still = false; view.cam.identity(); for (let i = 0; i < shot.run * 60; i++) { Object.assign(s.c, { pitch: shot.pull ?? 0, roll: 0, core: 1, ab: shot.ab ?? 0 }); s.step(1 / 120); s.step(1 / 120); move(); s.ground = under(); world.frameAt(at[0], at[1], s.p[1], frame); view.update(s, 1 / 60, frame, input); } agl = s.p[1] - s.ground - (s.j.gearH - .12); }
  ui.show(shot.ui ?? 'flight', data[shot.ui]); if (shot.hint) ui.hint(shot.hint, 1e9); if (!shot.run && !shot.ui) { const v = s.v, back = at; at = offset(at, s.hdg / DEG + 180, Math.hypot(v[0], v[2]) / 60); world.frameAt(at[0], at[1], s.p[1], frame); view.update(s, 1 / 60, frame, input); at = back; world.frameAt(at[0], at[1], s.p[1], frame); view.update(s, 1 / 60, frame, input); }
  for (let i = 0; i < 24; i++) { draw(0); await new Promise((r) => setTimeout(r, 20)); } if (!shot.ui || shot.ui === 'landing') for (let i = 0; i < 25; i++) { ui.flightData({ s, at, nav, trail, opt, wind }); await new Promise((r) => setTimeout(r, 150)); } window.SHOT = 1;
} else { mode = 'start'; view.mode = 'circle'; ui.show('start', opt); requestAnimationFrame(loop); await Promise.race([view.preload(opt.jet === 'j10c' ? 'yak130' : 'j10c').then(() => view.preload(PLANES[opt.jet].mate)), new Promise((r) => setTimeout(r, 4000))]);       // the other jet and your wingman come before the 17 MB of sky, or choosing it would wait behind all of that
  world.start().catch((e) => { console.error(e); ui.show('broken', { title: 'The sky could not be built.', text: 'Load the page again. If it stays like this, try another browser.' }); }); }
