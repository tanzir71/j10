// Where you can start, what you can see, and the runways. Degrees, metres. Peak heights are from Natural Earth, runways from OurAirports (public domain).
// field: where the rest of the airfield lies, read off the satellite picture. side: -1 left, 1 right of the first runway number. taxi: metres to the parallel taxiway, 0 for none. stubs: where taxiways leave the runway. apron: from, to, distance, depth.
export const RUNWAYS = [
  { id: 'VGHS', name: 'Dhaka', full: 'Kurmitola, Dhaka', no: ['14', '32'], le: [23.85503, 90.388496], he: [23.831699, 90.406898], len: 3200, wid: 45, elev: 8, field: { side: -1, taxi: 505, stubs: [0, 1465, 2580, 3200], apron: [380, 2200, 560, 200], hangars: 9, terminal: 1450, tower: 1150 } },
  { id: 'VGEG', name: 'Chattogram', full: 'Zahurul Haque, Chattogram', no: ['05', '23'], le: [22.240801, 91.802696], he: [22.2584, 91.823898], len: 2940, wid: 45, elev: 3.7, field: { side: 1, taxi: 0, stubs: [1090, 1480], apron: [1080, 1560, 235, 130], hangars: 3, terminal: 1330, tower: 1040 } },
  { id: 'VGCB', name: "Cox's Bazar", full: "Cox's Bazar", no: ['17', '35'], le: [21.4613, 91.961998], he: [21.4431, 91.965698], len: 2070, wid: 45, elev: 3.7, field: { side: -1, taxi: 0, stubs: [1500, 1780], apron: [1440, 1840, 150, 110], hangars: 2, terminal: 1640, tower: 1400 } },
  { id: 'VGJR', name: 'Jashore', full: 'Matiur Rahman, Jashore', no: ['16', '34'], le: [23.1938, 89.156303], he: [23.1738, 89.165298], len: 2438, wid: 45, elev: 6.1, field: { side: 1, taxi: 118, stubs: [330, 640, 1250, 2300], apron: [330, 960, 165, 120], hangars: 5, terminal: 800, tower: 1040 } },
  { id: 'VGSD', name: 'Saidpur', full: 'Saidpur', no: ['16', '34'], le: [25.767, 88.905701], he: [25.751499, 88.912102], len: 1829, wid: 30, elev: 38, field: { side: -1, taxi: 0, stubs: [470, 640], apron: [420, 700, 130, 90], hangars: 1, terminal: 560, tower: 380 } },
  { id: 'VGSY', name: 'Sylhet', full: 'Osmani, Sylhet', no: ['11', '29'], le: [24.9683, 91.8536], he: [24.958099, 91.879997], len: 2889, wid: 45, elev: 15, field: { side: 1, taxi: 0, stubs: [1975, 2195], apron: [1900, 2320, 270, 130], hangars: 2, terminal: 2110, tower: 1850 } },
];
export const SIGHTS = [
  { id: 'everest', name: 'Everest', at: [27.988, 86.925], h: 8848 }, { id: 'kanchenjunga', name: 'Kanchenjunga', at: [27.703, 88.147], h: 8586 }, { id: 'makalu', name: 'Makalu', at: [27.889, 87.088], h: 8485 },
  { id: 'gangkar', name: 'Gangkar Punsum', at: [28.047, 90.455], h: 7570 }, { id: 'shillong', name: 'Shillong plateau', at: [25.531, 91.85], h: 1960 }, { id: 'kaptai', name: 'Kaptai lake', at: [22.65, 92.2], h: 28 },
  { id: 'sundarbans', name: 'Sundarbans', at: [21.85, 89.77], h: 2 }, { id: 'coxs', name: "Cox's Bazar beach", at: [21.42, 91.97], h: 0 }, { id: 'martins', name: "Saint Martin's", at: [20.62, 92.32], h: 5 },
  { id: 'barren', name: 'Barren Island', at: [12.28, 93.86], h: 352 }, { id: 'havelock', name: 'Havelock', at: [12.0, 92.97], h: 160 }, { id: 'phangnga', name: 'Phang Nga Bay', at: [8.27, 98.5], h: 300 },
  { id: 'phiphi', name: 'Phi Phi', at: [7.74, 98.77], h: 300 }, { id: 'langkawi', name: 'Langkawi', at: [6.369, 99.819], h: 874 }, { id: 'toba', name: 'Lake Toba', at: [2.75, 98.75], h: 907 },
  { id: 'adams', name: "Adam's Peak", at: [6.81, 80.499], h: 2243 }, { id: 'male', name: 'Malé', at: [4.175, 73.509], h: 1 }, { id: 'krakatau', name: 'Krakatau', at: [-6.10, 105.42], h: 813 },
];
// kind: runway starts parked, air starts flying. alt metres, spd true m/s, hdg degrees. to: where the steering cue points first. wind and wet: where the wind comes from and how hard, m/s, in the afternoon and in rain. Runway starts face the wind, as real ones do. low: where a plane that cannot climb so high begins instead. One line per place is all the data a new start needs.
export const STARTS = [
  { id: 'north', name: 'The northern wall', where: 'Tetulia, the northern tip', kind: 'air', at: [26.48, 88.50], alt: 7200, spd: 230, hdg: 340, to: 'kanchenjunga', clear: .74, cloud: .26, wind: [300, 6], wet: [170, 10] },
  { id: 'dhaka', name: 'Dhaka departure', where: 'Kurmitola, runway 14', kind: 'runway', rwy: 'VGHS', to: 'shillong', clear: .25, cloud: .26, wind: [160, 4], wet: [170, 10] },
  { id: 'coxs', name: "Cox's Bazar final", where: 'Runway 17, 8 km out, wheels down', kind: 'final', rwy: 'VGCB', dist: 8000, to: 'VGCB', clear: .35, cloud: .26, wind: [205, 6], wet: [170, 10] },
  { id: 'everest', name: 'Under Everest', where: 'Khumbu, Nepal', kind: 'air', at: [27.66, 86.70], alt: 7000, spd: 215, hdg: 32, low: { at: [27.655, 86.715], alt: 5000, hdg: 6 }, to: 'everest', clear: .6, cloud: .26, wind: [290, 9], wet: [170, 10] },
  { id: 'andaman', name: 'Andaman run', where: 'South of Barren Island', kind: 'air', at: [11.86, 92.86], alt: 900, spd: 210, hdg: 40, to: 'havelock', clear: .3, cloud: .26, wind: [40, 8], wet: [170, 10] },
  { id: 'phangnga', name: 'Phang Nga towers', where: 'Andaman Sea, Thailand', kind: 'air', at: [8.05, 98.49], alt: 700, spd: 180, hdg: 8, to: 'phangnga', clear: .3, cloud: .26, wind: [50, 6], wet: [170, 10] },
  { id: 'martins', name: "Saint Martin's low pass", where: 'Bay of Bengal, southern tip', kind: 'air', at: [20.86, 92.24], alt: 600, spd: 200, hdg: 164, to: 'martins', clear: .3, cloud: .26, wind: [330, 8], wet: [170, 10] },
  { id: 'krakatau', name: 'Krakatau', where: 'Sunda Strait, Indonesia', kind: 'air', at: [-6.24, 105.30], alt: 1500, spd: 210, hdg: 42, to: 'krakatau', clear: .3, cloud: .26, wind: [280, 7], wet: [170, 10] },
];

// Boats at work. at, km: where and how far around. n: how many. mix: which kinds, and what share of them.
export const WATERS = [
  { id: 'coxs', at: [21.40, 91.86], km: 9, n: 30, mix: [['moon', .4], ['trawler', .6]] }, { id: 'bakkhali', at: [21.53, 91.90], km: 5, n: 14, mix: [['moon', .6], ['trawler', .4]] },
  { id: 'martins', at: [20.68, 92.30], km: 10, n: 34, mix: [['trawler', .6], ['moon', .4]] }, { id: 'phangnga', at: [8.17, 98.50], km: 12, n: 40, mix: [['longtail', .85], ['trawler', .15]] }, { id: 'havelock', at: [12.04, 92.94], km: 8, n: 12, mix: [['trawler', .5], ['longtail', .5]] },
];
/** The launch route down the Meghna, Munshiganj to Chandpur and the estuary. Kept to the middle of the river, at least 350 m from either bank in the height tiles. */
export const MEGHNA = [[23.5703, 90.5775], [23.5432, 90.5809], [23.4582, 90.5816], [23.4116, 90.585], [23.4009, 90.5905], [23.3656, 90.5994], [23.346, 90.6008], [23.3252, 90.6063], [23.2981, 90.6248], [23.2811, 90.6434], [23.2521, 90.6434], [23.2388, 90.629], [23.1921, 90.629], [23.0924, 90.6262], [23.0462, 90.6331], [22.9622, 90.6365], [22.9546, 90.6303], [22.8888, 90.6303], [22.7604, 90.7697]];
// Airliners high up. The cities are real, the airlines are invented. Traffic runs both ways on every line.
const CITY = { dhaka: [23.843, 90.398], bangkok: [13.69, 100.75], kathmandu: [27.697, 85.359], kolkata: [22.654, 88.447], delhi: [28.556, 77.1], singapore: [1.36, 103.99], lumpur: [2.746, 101.71], jakarta: [-6.126, 106.656], colombo: [7.18, 79.884], phuket: [8.113, 98.317], yangon: [16.907, 96.133], guwahati: [26.106, 91.586], paro: [27.403, 89.426], padang: [-.787, 100.281] };
export const LINES = [['kathmandu', 'dhaka', .12], ['paro', 'dhaka', .3], ['delhi', 'dhaka', .62], ['paro', 'bangkok', .4], ['kathmandu', 'bangkok', .06], ['kolkata', 'bangkok', .55], ['colombo', 'bangkok', .10], ['phuket', 'bangkok', .7], ['singapore', 'dhaka', .33], ['lumpur', 'dhaka', .48], ['jakarta', 'dhaka', .03], ['jakarta', 'bangkok', .02], ['padang', 'bangkok', .2], ['yangon', 'dhaka', .85]].map(([a, b, phase]) => ({ from: CITY[a], to: CITY[b], phase }));

const R = 6371000, D = Math.PI / 180;
export function bearing([a, b], [c, d]) { const y = Math.sin((d - b) * D) * Math.cos(c * D), x = Math.cos(a * D) * Math.sin(c * D) - Math.sin(a * D) * Math.cos(c * D) * Math.cos((d - b) * D); return (Math.atan2(y, x) / D + 360) % 360; }
export function distance([a, b], [c, d]) { const h = Math.sin((c - a) * D / 2) ** 2 + Math.cos(a * D) * Math.cos(c * D) * Math.sin((d - b) * D / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
export function offset([a, b], brg, m) { return [a + (m * Math.cos(brg * D)) / R / D, b + (m * Math.sin(brg * D)) / (R * Math.cos(a * D)) / D]; }
/** A point on the shortest way from one place to another, f from 0 to 1. */
export function between([a, b], [c, d], f) { const g = distance([a, b], [c, d]) / R, p = Math.sin((1 - f) * g) / Math.sin(g), q = Math.sin(f * g) / Math.sin(g), x = p * Math.cos(a * D) * Math.cos(b * D) + q * Math.cos(c * D) * Math.cos(d * D), y = p * Math.cos(a * D) * Math.sin(b * D) + q * Math.cos(c * D) * Math.sin(d * D), z = p * Math.sin(a * D) + q * Math.sin(c * D); return [Math.atan2(z, Math.hypot(x, y)) / D, Math.atan2(y, x) / D]; }
export const target = (id) => { const s = SIGHTS.find((x) => x.id === id); if (s) return s; const r = RUNWAYS.find((x) => x.id === id); return r && { id, name: r.name, at: r.le, h: r.elev, runway: r }; };
/** Position on a runway: metres along from the first threshold and across, or null when off it by more than the margin. */
export function onRunway(at, margin = 0) {
  for (const r of RUNWAYS) { const d = distance(r.le, at); if (d > r.len + 4000) continue; const h = bearing(r.le, r.he), t = (bearing(r.le, at) - h) * D, x = d * Math.cos(t), y = d * Math.sin(t); if (x > -margin && x < r.len + margin && Math.abs(y) < r.wid / 2 + margin) return { r, x, y, hdg: h }; }
  return null;
}
