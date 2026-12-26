// Every screen outside the cockpit. Plain DOM, no framework. `act` is the game's list of actions.
import { DEG, KT } from './jet.js';
import { RUNWAYS, SIGHTS, STARTS, bearing, distance } from './places.js';
import { drawMap, jetMark } from './map.js';
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const seg = (name, list, now) => `<div class="seg" data-seg="${name}">${list.map(([v, t]) => `<button data-v="${v}" class="${String(v) === String(now) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const SKIES = [['fair', 'Late afternoon'], ['rain', 'Rain']], FT = 3.28084, km = (m) => (m < 1e4 ? (m / 1000).toFixed(1) : Math.round(m / 1000).toLocaleString('en')) + ' km';
export class Ui {
  constructor(root, act) { this.root = root; this.act = act; this.open = null;
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) return act[b.dataset.do]?.(b.dataset.v); const g = e.target.closest('[data-toggle]'); if (g) { const on = g.classList.toggle('on'); return act.set(g.dataset.toggle, on ? 1 : 0); } const s = e.target.closest('[data-seg] button'); if (s) { s.parentNode.querySelectorAll('button').forEach((q) => q.classList.toggle('on', q === s)); act.set(s.parentNode.dataset.seg, isNaN(s.dataset.v) ? s.dataset.v : +s.dataset.v); } });
    root.addEventListener('input', (e) => { if (e.target.dataset.set) act.set(e.target.dataset.set, +e.target.value); }); }
  show(name, data) { this.root.replaceChildren(); this.open = name; this.loop = null; if (!name) return; const n = this[name](data); this.root.append(...[n].flat()); this.after?.(); this.after = null; }

  loading() { return el(`<div class="load"><div><h1>Shongkhochil</h1><p class="meta">শঙ্খচিল, the kite that follows the rivers</p><div class="bar"><i style="width:6%"></i></div><p class="dim">Laying out the ground</p></div></div>`); }
  progress(f, t) { const b = this.root.querySelector('.load .bar i'); if (b) { b.style.width = `${Math.round(f * 100)}%`; if (t) b.closest('.load').querySelector('.dim').textContent = t; } }

  start({ jet, start, sky }) {
    const s = STARTS.find((q) => q.id === start), note = jet === 'j10c' ? 'J-10CE signed for on 24 December 2026, none delivered yet. This paint is a guess.' : 'In service with the Bangladesh Air Force since 2015. Paint copied from photos.';
    return [el(`<div class="start"><h1>Shongkhochil</h1><p class="meta">Free flight, Himalaya to the Sunda Strait</p>
      <div class="jets">${seg('jet', [['j10c', 'J-10C'], ['yak130', 'Yak-130']], jet)}<p class="dim">${note}</p></div>
      <ul>${STARTS.map((q) => `<li><button data-do="pick" data-v="${q.id}" class="${q === s ? 'on' : ''}"><span>${q.name}</span><span class="meta">${q.where}</span></button></li>`).join('')}</ul>
      <div class="set"><span class="dim">Sky</span>${seg('sky', SKIES, sky)}</div>
      <footer><button class="go" data-do="fly">Fly</button><button class="quiet" data-do="controls">Controls</button><button class="quiet" data-do="map">Map</button><button class="quiet" data-do="credits">Credits</button></footer></div>`)];
  }
  flight() { return [el('<div class="hint" style="opacity:0"></div>'), el('<canvas class="mini" width="336" height="336"></canvas>'), el('<dl class="stat"></dl>')]; }
  hint(html, ms = 6000) { const h = this.root.querySelector('.hint'); if (!h) return; h.innerHTML = html; h.style.opacity = 1; clearTimeout(this.t); this.t = setTimeout(() => { h.style.opacity = 0; }, ms); }
  /** the small map and the short list beside it, a few times a second */
  flightData({ s, at, nav, trail, opt, wind }) {
    const c = this.root.querySelector('.mini'), l = this.root.querySelector('.stat'); if (!c) return; const g = c.getContext('2d'), pt = drawMap(g, { lat: at[0], lon: at[1], zoom: this.zoomNow = s.V < 60 ? 9 : 6.9 - Math.min(1.3, s.p[1] / 6500), w: 336, h: 336, up: s.hdg, cy: 210, dim: .22 }); g.lineWidth = 2.5; g.textBaseline = 'middle'; g.font = '20px B612';
    if (trail.length > 1) { g.strokeStyle = '#eef2f088'; g.beginPath(); trail.forEach((q, i) => (i ? g.lineTo(...pt(...q)) : g.moveTo(...pt(...q)))); g.stroke(); } if (nav) { g.strokeStyle = '#eef2f0'; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(168, 210); g.lineTo(...pt(...nav.at)); g.stroke(); g.setLineDash([]); }
    for (const q of [...RUNWAYS.map((r) => ({ at: r.le, run: 1 })), ...SIGHTS]) { const p = pt(...q.at); g.fillStyle = q.run ? '#5fc494' : '#eef2f0'; g.beginPath(); g.arc(p[0], p[1], 4.5, 0, 7); g.fill(); } jetMark(g, 168, 210, 0, 17);
    const row = (a, b, w) => `<dt>${a}</dt><dd${w ? ' class="warn"' : ''}>${b}</dd>`; l.innerHTML = row('Power', s.ab > .1 ? 'Afterburner' : `${Math.round(s.core * 100)}%`) + row('Fuel', `${(Math.round(s.fuel / 10) * 10).toLocaleString('en')} kg`, s.fuel < s.j.fuel * .1) + row('Wheels', s.gear > .99 ? 'Down' : s.gear < .01 ? 'Up' : 'Moving') + (s.j.flapCL ? row('Flaps', s.flap < .02 ? 'Up' : `${Math.round(s.flap * 35)}°`) : '') + (s.air > .02 ? row('Air brake', 'Out') : '') + row('Wind', `<i style="transform:rotate(${Math.round(wind.from + 180 - s.hdg / DEG)}deg)"></i>${wind.speed} m/s`);
  }
  quiet(on) { this.root.querySelectorAll('.mini, .stat').forEach((e) => { e.hidden = on; }); }

  pause({ opt }) {
    const r = (k, a, b, s) => `<input type="range" data-set="${k}" min="${a}" max="${b}" step="${s}" value="${opt[k]}" aria-label="${k}">`;
    return el(`<div class="shade"><div class="panel pause"><nav><h2>Paused</h2><button class="first" data-do="resume">Resume</button><button data-do="again">Restart this flight</button><button data-do="map">Map</button><button data-do="controls">Controls</button><button data-do="credits">Credits</button><button data-do="leave">Choose another start</button></nav>
      <div class="opts"><span class="dim">Detail</span>${seg('detail', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], opt.detail)}<span class="dim">Sky</span>${seg('sky', SKIES, opt.sky)}<span class="dim">Lens</span><div class="seg">${[['motion', 'Motion blur'], ['lens', 'Depth'], ['drops', 'Drops'], ['grain', 'Grain']].map(([k, t]) => `<button data-toggle="${k}" class="${opt[k] ? 'on' : ''}">${t}</button>`).join('')}</div><span class="dim">Clear air</span>${r('clear', 0, .8, .02)}<span class="dim">Camera</span>${seg('far', [[.72, 'Close'], [1, 'Normal'], [1.7, 'Far']], opt.far)}<span class="dim">Camera sway</span>${r('sway', 0, 1, .05)}<span class="dim">Wingman</span>${seg('wing', [[1, 'On'], [0, 'Off']], opt.wing)}<span class="dim">Sound</span>${r('vol', 0, 1, .05)}<span class="dim">Units</span>${seg('units', [['kt', 'Knots, feet'], ['km', 'km/h, metres']], opt.units)}<span class="dim">Mouse</span>${seg('mouse', [['look', 'Looks around'], ['fly', 'Flies']], opt.mouse)}</div></div></div>`);
  }
  controls({ back }) {
    const k = (...a) => a.map((x) => `<kbd>${x}</kbd>`).join(''), rows = [['Nose down, up', k('W', 'S'), 'Left stick'], ['Roll', k('A', 'D'), 'Left stick'], ['Rudder, steer on the ground', k('Q', 'E'), 'Bumpers'], ['Throttle up, down', k('Shift', 'Ctrl'), 'Triggers'], ['Afterburner', 'Full throttle, then press again', 'Same'], ['Brakes, air brake', k('Space'), 'B'], ['Wheels', k('G'), 'Y'], ['Flaps, Yak-130', k('F'), 'X'], ['Look around the jet', 'Drag', 'Right stick'], ['Camera closer, farther', 'Scroll, ' + k('V'), 'D-pad up'], ['Zoom in on the view', k('Z'), 'Press left stick'], ['Hide the numbers', k('H'), ''], ['Map', k('M'), 'View'], ['Pause', k('Esc'), 'Menu']];
    return el(`<div class="shade"><div class="panel keys"><h2>Controls</h2><table><tr><th></th><th>Keyboard and mouse</th><th>Gamepad</th></tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i === 2 ? 'dim' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table><footer><button class="go" data-do="${back}">Done</button></footer></div></div>`);
  }
  /** The licences ask for these words. Keep them reachable from the start and pause screens. */
  credits({ back }) {
    const a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`, rows = [
      ['Ground', `${a('https://mapterhorn.com', 'Mapterhorn')}. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.`],
      ['Pictures from space', `Contains modified Copernicus Sentinel data. Distant ground from NASA Blue Marble. Bangladesh: ${a('https://cloudless.eox.at', 'EOxCloudless')} by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}, colours changed.`],
      ['Backup heights', 'Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.'], ['Runways and peaks', 'OurAirports and Natural Earth, public domain.'], ['Sky and clouds', 'three-atmosphere and three-clouds by takram.'], ['Built with', 'three.js, 3DTilesRenderer, postprocessing. Typeface B612.']];
    return el(`<div class="shade"><div class="panel keys credits"><h2>Credits</h2><dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><footer><button class="go" data-do="${back}">Done</button></footer></div></div>`);
  }
  landing({ td, units }) {
    const word = td.sink < 1.2 ? 'Greased it' : td.sink < 2.4 ? 'Good landing' : td.sink < 3.8 ? 'Firm landing' : 'Hard landing';
    return [...this.flight(), el(`<div class="panel card"><h2>${word}</h2><p class="meta">${td.name}</p><dl><dt>Sink rate</dt><dd>${td.sink.toFixed(1)} m/s</dd><dt>From the threshold</dt><dd>${Math.round(td.x)} m</dd><dt>Off the centre line</dt><dd>${Math.abs(td.y).toFixed(0)} m</dd><dt>Touchdown speed</dt><dd>${units === 'kt' ? Math.round(td.ias / KT) + ' kt' : Math.round(td.ias * 3.6) + ' km/h'}</dd></dl><footer><button class="go" data-do="resume">Keep going</button><button class="quiet" data-do="again">Fly it again</button></footer></div>`)];
  }
  crash({ why }) { return el(`<div class="black"><h1>${why}</h1><p class="dim">Nobody was hurt. It is a simulator.</p><footer><button class="go" data-do="again">Try again</button><button class="quiet" data-do="leave">Choose another start</button></footer></div>`); }

  map({ at, hdg, nav, back, trail }) {
    const n = el(`<div class="map"><canvas></canvas><header><button class="go" data-do="${back}">Back</button><span class="meta">Drag to move, scroll to zoom</span></header></div>`), c = n.querySelector('canvas'), g = c.getContext('2d'); let v = this.view ??= { lat: at[0], lon: at[1], zoom: 5.4 }, drag, pick = null, card = null, pt, alive = true; if (this.focus) { Object.assign(v, this.focus); this.focus = null; }
    const all = [...RUNWAYS.map((r) => ({ id: r.id, name: r.name, at: r.le, run: r })), ...SIGHTS], draw = () => {
      if (!alive || !n.isConnected) return; const d = Math.min(2, devicePixelRatio), W = innerWidth, H = innerHeight; if (c.width !== W * d) { c.width = W * d; c.height = H * d; } g.setTransform(d, 0, 0, d, 0, 0); pt = drawMap(g, { ...v, w: W, h: H, dim: .28 }); g.textBaseline = 'middle'; g.font = '12px B612'; const taken = [];
      if (trail?.length > 1) { g.strokeStyle = '#e8ecea88'; g.lineWidth = 1.5; g.beginPath(); trail.forEach((q, i) => (i ? g.lineTo(...pt(...q)) : g.moveTo(...pt(...q)))); g.stroke(); }
      const me = pt(...at); if (nav) { g.strokeStyle = '#7cc9e6'; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(...me); g.lineTo(...pt(...nav.at)); g.stroke(); g.setLineDash([]); }
      for (const q of all) { const p = pt(...q.at); if (p[0] < -20 || p[0] > W || p[1] < 0 || p[1] > H) continue; g.fillStyle = q.run ? '#5fc494' : '#e8ecea'; if (q.run) g.fillRect(p[0] - 3.5, p[1] - 3.5, 7, 7); else { g.beginPath(); g.arc(p[0], p[1], 3, 0, 7); g.fill(); } if (taken.some((t) => Math.abs(t[0] - p[0]) < 90 && Math.abs(t[1] - p[1]) < 14)) continue; taken.push(p); g.shadowColor = '#000a'; g.shadowBlur = 5; g.fillStyle = '#e8ecea'; g.fillText(q.name, p[0] + 9, p[1] + .5); g.shadowBlur = 0; }
      jetMark(g, ...me, hdg, 11); if (card && pick) { const p = pt(...pick.at); card.style.left = `${Math.min(W - 230, p[0] + 16)}px`; card.style.top = `${Math.min(H - 130, p[1] + 14)}px`; } requestAnimationFrame(draw); };
    const choose = (q) => { card?.remove(); card = null; pick = q; if (!q) return; const d = distance(at, q.at); card = el(`<div class="panel pick"><h2>${q.name}</h2><p class="meta">${km(d)}, bearing ${String(Math.round(bearing(at, q.at))).padStart(3, '0')}${q.h > 100 ? `, ${q.h.toLocaleString('en')} m high` : q.run ? `, ${q.run.len.toLocaleString('en')} m runway` : ''}</p><footer><button class="go" data-do="steer" data-v="${q.id}">Steer here</button><button class="quiet" data-do="jump" data-v="${q.id}">Start here</button></footer></div>`); n.append(card); };
    c.onpointerdown = (e) => { drag = [e.clientX, e.clientY, 0]; c.setPointerCapture(e.pointerId); }; c.onpointermove = (e) => { if (!drag) return; const k = 360 / (512 * 2 ** v.zoom), dx = e.clientX - drag[0], dy = e.clientY - drag[1]; v.lon -= dx * k; v.lat = Math.max(-60, Math.min(70, v.lat + dy * k * Math.cos(v.lat * DEG))); drag = [e.clientX, e.clientY, drag[2] + Math.abs(dx) + Math.abs(dy)]; };
    c.onpointerup = (e) => { if (drag?.[2] < 5) { const q = all.map((o) => [o, Math.hypot(pt(...o.at)[0] - e.clientX, pt(...o.at)[1] - e.clientY)]).sort((a, b) => a[1] - b[1])[0]; choose(q[1] < 40 ? q[0] : null); } drag = null; }; c.onwheel = (e) => { v.zoom = Math.max(3.4, Math.min(11, v.zoom - e.deltaY * .0016)); };
    this.after = () => { draw(); if (this.preset) { choose(all.find((q) => q.id === this.preset)); this.preset = null; } }; return n;
  }
}
