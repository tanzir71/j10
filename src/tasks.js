// Small things to try, and places nobody lists. Untimed, nothing locked, and never a count of how many are left.
// Every one is watched on every flight, so you can also do one by accident.
import { MEGHNA, distance, bearing } from './places.js';
import { LEAD } from './lead.js';
const air = (at, alt, spd, hdg, x) => ({ kind: 'air', at, alt, spd, hdg, clear: .35, cloud: .24, wind: [200, 6], wet: [170, 10], ...x });
/** Seconds in a row that something has been true. */
const held = (m, on, dt, s) => (m.t = on ? (m.t ?? 0) + dt : 0) >= s;
/** Hidden places. clue: what to look for, seen in the 2016 picture the ground is made of. line: true, shown once you are there. r: how near. from: where "Take me there" begins. */
export const FINDS = [
  { id: 'tilicho', name: 'Tilicho lake', at: [28.6833, 83.8500], h: 4919, r: 3500, clue: 'A long blue lake at 4,900 metres, over the ridge east of Jomsom', line: 'Tilicho, 4,919 metres up. Snow and glaciers feed it', from: air([28.79, 83.58], 6400, 190, 105, { low: { alt: 5000, at: [28.80, 83.70] }, clear: .5 }) },
  { id: 'jamuna', name: 'Jamuna bridge', at: [24.3986, 89.7781], h: 20, r: 2500, clue: 'A bridge almost five kilometres long, where banks of stone squeeze the Jamuna', line: 'The Jamuna bridge, 4.8 kilometres. It joined the two halves of Bangladesh in 1998', from: air([24.60, 89.70], 900, 190, 165) },
  { id: 'sohra', name: 'Sohra', at: [25.2755, 91.6859], h: 1100, r: 3000, clue: 'North-west of Sylhet the plain ends at a green wall cut by gorges. Follow one to its waterfall', line: 'Nohkalikai falls near Sohra, 340 metres. Few places on Earth get more rain', from: air([25.13, 91.78], 900, 180, 330) },
  { id: 'parliament', name: 'The parliament', at: [23.7625, 90.3786], h: 10, r: 1500, clue: 'In the middle of Dhaka, a parliament stands in a lake', line: 'The parliament of Bangladesh, by Louis Kahn, with water around it', from: air([23.90, 90.33], 800, 170, 162) },
  { id: 'lukla', name: 'Lukla', at: [27.6869, 86.7298], h: 2846, r: 1800, clue: 'South of Everest, a village on a shelf above the gorge. Its runway climbs a hill', line: 'Lukla, 2,846 metres up. The top of the runway is 60 metres higher than the bottom', from: air([27.54, 86.72], 3300, 170, 5) },
  { id: 'adams', name: "Adam's Bridge", at: [9.1210, 79.5217], h: 0, r: 5000, clue: 'A chain of sandbanks that almost joins India to Sri Lanka', line: "Adam's Bridge, also called Rama Setu: 48 kilometres of shoals and sand", from: air([9.28, 79.30], 1200, 200, 128) },
  { id: 'paro', name: 'Paro', at: [27.4032, 89.4246], h: 2235, r: 2200, clue: 'Over the border from Tetulia, in Bhutan, a long runway lies on the floor of a narrow valley', line: 'Paro, 2,235 metres up, with mountains of 5,500 metres around it', from: air([27.25, 89.50], 3900, 180, 338) },
  { id: 'gokyo', name: 'Gokyo lakes', at: [27.9530, 86.6950], h: 4750, r: 2500, clue: 'West of Everest, pale blue lakes lie beside a long grey glacier', line: 'The Gokyo lakes, 4,750 metres up, beside the longest glacier in Nepal', from: air([27.80, 86.71], 5900, 190, 355, { low: { alt: 5000, at: [27.80, 86.71] }, clear: .5 }) },
  { id: 'sigiriya', name: 'Sigiriya', at: [7.9570, 80.7603], h: 349, r: 1500, clue: 'In the forest of Sri Lanka, a rock with straight garden lines at its foot. A king built his palace on top', line: 'Sigiriya. The rock stands about 180 metres over its gardens', from: air([8.10, 80.68], 800, 170, 152) },
];
const JOIN = 12, JETS = ['j10c', 'yak130'], find = (id) => { const q = FINDS.find((x) => x.id === id); return { id, name: q.clue, find: q, from: q.from, say: q.clue, test: (c) => distance(c.at, q.at) < q.r && c.s.p[1] - q.h < 3500 }; };
/** name: the line in the logbook. say: shown when you ask to be taken there. from: where that flight begins. jets: the planes that can do it. test(c, m, dt): done? c: the moment, see moment() in main.js. m: this task's own notes, fresh for every flight. */
export const TASKS = [
  { id: 'rain', name: 'Land in the rain', say: 'Rain on the runway ahead. The wheels are down', sky: 'rain', from: { kind: 'final', rwy: 'VGCB', dist: 5000, to: 'VGCB', clear: .3, cloud: .26, wind: [200, 5], wet: [190, 7] }, test: (c) => c.td && c.wet > .5 },
  { id: 'loop', name: 'Fly a loop', jets: JETS, say: 'Hold S and keep pulling, over the top and down the other side', from: air([20.80, 92.10], 2600, 240, 160), test: (c, m) => { const n = c.nose, u = c.up; m.i ??= 0; if (n > .8 && u < .7 && m.i === 0) m.i = 1; else if (m.i === 1 && u < -.6) m.i = 2; else if (m.i === 2 && n < -.7) m.i = 3; else if (u > .8 && Math.abs(n) < .5) { if (m.i === 3) return true; if (m.i < 3) m.i = 0; } return false; } },
  find('tilicho'),
  { id: 'liner', name: 'Come alongside an airliner and stay ten seconds', jets: JETS, say: 'An airliner is just ahead. Close in, match its speed and stay beside it', from: 'liner', test: (c, m, dt) => held(m, c.liner < 320, dt, 10) },
  { id: 'skim', name: 'Skim the sea below 15 metres for ten seconds', say: 'Go down until the spray follows you, below 15 metres. Stay there for ten seconds', from: air([20.80, 92.14], 260, 190, 164), test: (c, m, dt) => held(m, c.agl < 15 && c.agl > 0 && c.ground < .6 && !c.s.wow && c.s.gear < .5, dt, 10) },
  find('jamuna'),
  { id: 'glide', name: 'Land with the engine stopped', say: 'The tanks are empty and it is quiet. Keep the nose down to keep your speed. The runway is ahead, to the right', from: air([23.243, 89.106], 1500, 130, 118, { to: 'VGJR', wind: [160, 3], wet: [160, 3], dry: 1 }), test: (c) => !!c.td && c.s.fuel <= 0 },
  { id: 'barren', name: 'Fly once around Barren Island, close in', say: 'The volcano is ahead. Go once around it, less than three kilometres out', from: air([12.215, 93.835], 700, 200, 20, { to: 'barren', wind: [40, 7] }), test: (c, m) => { const at = [12.28, 93.86], d = distance(at, c.at), b = bearing(at, c.at); if (d > 3500 || d < 200) { m.b = undefined; m.a = 0; return false; } if (m.b !== undefined) m.a += ((b - m.b + 540) % 360) - 180; m.b = b; return Math.abs(m.a) > 330; } },
  find('parliament'),
  { id: 'meghna', name: 'Follow the Meghna down to the Padma, low over the boats', say: 'Launches work this river. Stay over it, below 500 metres, until the Padma joins it from the right', from: air([23.60, 90.578], 350, 180, 178), test: (c, m) => { m.i ??= 0; if (c.agl < 600) for (let k = m.i; k < Math.min(JOIN, m.i + 3); k++) if (distance(c.at, MEGHNA[k]) < 3000) m.i = k + 1; return m.i >= JOIN; } },
  { id: 'back', name: 'Fly upside down for five seconds', jets: JETS, say: 'Hold D until the ground is above you. Push with W to keep the nose up', from: air([21.20, 91.75], 2400, 220, 170), test: (c, m, dt) => held(m, c.up < -.8 && c.agl > 100, dt, 5) },
  find('sohra'),
  { id: 'soft', name: 'Touch down so softly you hardly feel it', say: 'Just above the runway, hold the plane off and let it settle by itself. Less than 0.7 metres a second counts', from: { kind: 'final', rwy: 'VGSY', dist: 5000, to: 'VGSY', clear: .3, cloud: .26, wind: [110, 3], wet: [110, 3] }, test: (c) => c.td && c.td.sink < .7 },
  { id: 'beside', name: "Hold your place on the leader's wing for thirty seconds", say: '', from: LEAD, test: (c) => c.beside > 30 },
  { id: 'summit', name: 'Cross the summit of Everest, close', jets: ['j10c', 'yak130'], say: 'The highest point on Earth is ahead. Cross it with less than 300 metres to spare', from: air([27.84, 86.83], 8700, 220, 30, { to: 'everest', clear: .6, wind: [290, 9] }), test: (c) => distance(c.at, [27.988, 86.925]) < 700 && c.s.p[1] > 8848 && c.s.p[1] < 9180 },
  find('lukla'),
  { id: 'mach', name: 'Go faster than sound, over the sea', jets: ['j10c'], say: 'Hold Shift until the afterburner lights, and keep holding it. Watch for the cloud at the wings', from: air([20.30, 91.60], 6000, 270, 200), test: (c) => c.s.M > 1.02 && c.ground < .6 },
  find('adams'),
  { id: 'heavy', name: 'Take the C-130J through the Kali Gandaki gorge', jets: ['c130j'], say: '', route: 'gorge', test: (c) => c.route === 'gorge' && c.jet === 'c130j' },
  { id: 'towers', name: 'Fly low between the towers of Phang Nga', say: 'Go down among the rocks, below 90 metres. Stay close to them', from: air([8.14, 98.49], 260, 170, 8, { to: 'phangnga', wind: [50, 6] }), test: (c, m, dt) => { if (c.agl < 90 && c.wall && distance(c.at, [8.27, 98.5]) < 22000 && c.s.gear < .5) m.t = (m.t ?? 0) + dt; return m.t > 5; } },
  find('sigiriya'),
  find('gokyo'),
  find('paro'),
];
export const canDo = (t, jet) => !t.jets || t.jets.includes(jet);
export class Tasks {
  /** log: the logbook, which remembers what is done. */
  constructor(log) { this.log = log; this.skip = 0; this.fresh(); }
  /** A new flight. */
  fresh() { this.m = {}; this.t = 0; }
  done(id) { return !!this.log.b.done?.[id]; }
  open() { return TASKS.filter((t) => !this.done(t.id)); }
  /** Three to show. more() turns to the next three. */
  three() { const o = this.open(); return o.length < 4 ? o : [0, 1, 2].map((i) => o[(this.skip + i) % o.length]); }
  more() { this.skip += 3; }
  /** One to be taken to, for this plane, and not the same twice. */
  any(jet) { const all = TASKS.filter((t) => t.from && t.from !== 'liner' && !t.sky && canDo(t, jet) && t.id !== this.was), o = all.filter((t) => !this.done(t.id)), l = o.length ? o : all, t = l[Math.floor(Math.random() * l.length)]; this.was = t.id; return t; }
  /** c(): the moment. Answers with the tasks that have just been done, or null. */
  tick(dt, c) { if ((this.t += dt) < .1) return null; const d = this.t, now = c(); this.t = 0; const hit = []; for (const t of TASKS) if (!this.done(t.id) && canDo(t, now.jet) && t.test(now, (this.m[t.id] ??= {}), d)) { this.log.did(t.id); hit.push(t); } return hit.length ? hit : null; }
}
