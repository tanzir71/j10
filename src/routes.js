// Seven flights to follow. A route is a list of points: where, how high in metres, a name, and a line that shows as you come up to it. No score, no clock. Miss a point and the next one still works.
import { RUNWAYS, bearing, distance, offset, target } from './places.js';
import { IDS, PLANES } from './planes.js';

const CXB = RUNWAYS.find((r) => r.id === 'VGCB'), H = bearing(CXB.le, CXB.he), side = (along, right) => offset(offset(CXB.le, H, along), H + 90, right);
// start: like a line in STARTS. spd: the speed the time on the card is worked out from, in m/s, one for each plane in the order of planes.js. high: metres you must be able to climb to. quick: hit the ground and you are back in the air a few seconds earlier, at once.
// deck: metres the cloud lies higher than usual.
// The gorge: points every 5 km along the river, 220 m above it, measured on the height tiles.
export const ROUTES = [
  { id: 'gorge', name: 'Kali Gandaki gorge', where: 'Low along the river, walls on both sides', spd: [205, 195, 128, 84], quick: 1,
    start: { kind: 'air', at: [28.834, 83.782], alt: 3250, spd: 195, hdg: 222, clear: .3, cloud: .2, deck: 2600, wind: [200, 8], wet: [200, 10] },
    points: [
      { at: [28.7798, 83.7250], h: 2940, name: 'Jomsom', say: 'Jomsom, 2,700 m up. Go down to the pale river bed and follow it. The lower you are, the faster it feels' },
      { at: [28.7145, 83.6579], h: 2810, name: 'Tukuche', say: 'The river bed stays wide and nearly flat for 20 km. Get low while there is room' },
      { at: [28.6848, 83.6197], h: 2760, name: 'Larjung', say: 'Dhaulagiri on your right, 8,167 m. Annapurna I on your left, 8,091 m. You are more than five kilometres below both' },
      { at: [28.6500, 83.5967], h: 2710, name: 'Lete', say: 'Here the valley turns hard left and falls away. The gorge begins' },
      { at: [28.6211, 83.6351], h: 2280, name: 'Ghasa' },
      { at: [28.5802, 83.6451], h: 2030, name: 'The drop', say: 'The river falls more than four hundred metres in the next five kilometres. Go down with it' },
      { at: [28.5387, 83.6506], h: 1610, name: 'Dana' },
      { at: [28.4960, 83.6536], h: 1440, name: 'Tatopani', say: 'Tatopani. The name means hot water: springs come up beside the river' },
      { at: [28.4580, 83.6263], h: 1315, name: 'The narrows', say: 'The narrowest part. Up here the walls are about 500 metres apart' },
      { at: [28.4213, 83.5993], h: 1245, name: 'The last bends' },
      { at: [28.3812, 83.5822], h: 1110, name: 'Galeshwar' },
      { at: [28.3415, 83.5679], h: 1045, name: 'Beni', say: 'Beni. You have come right through the Himalaya, from north to south' }] },
  { id: 'wall', name: 'Dhaka to the northern wall', where: 'Up the Jamuna until the snow shows', spd: [330, 262, 280, 170],
    start: { kind: 'air', at: [24.00, 90.20], alt: 4000, spd: 245, hdg: 318, clear: .74, cloud: .26, wind: [160, 4], wet: [170, 10] },
    points: [
      { at: [24.395, 89.785], h: 7000, name: 'Jamuna bridge', say: 'The Jamuna bridge, 4.8 km from bank to bank. Keep climbing' },
      { at: [24.85, 89.37], h: 9000, name: 'Bogura', say: 'Bogura. From here to the northern tip the land climbs about 70 metres. Then it climbs eight thousand' },
      { at: [25.42, 89.20], h: 9000, name: 'The wall', say: 'The white line ahead is the Himalaya. Kanchenjunga stands to the left of north, Everest far beyond it' }] },
  { id: 'circle', name: 'Everest circle', where: 'Once around the summit, valley to valley', spd: [215, 215, 165, 95], high: 8000,
    start: { kind: 'air', at: [27.66, 86.70], alt: 6400, spd: 210, hdg: 12, clear: .6, cloud: .26, wind: [290, 9], wet: [170, 10] },
    points: [
      { at: [27.80, 86.735], h: 6900, name: 'Namche', say: 'Namche Bazaar, 3,440 m up, in the bowl below you' },
      { at: [27.885, 86.835], h: 7600, name: 'Ama Dablam', say: 'Ama Dablam on your right, 6,812 m. The name means the mother\'s necklace' },
      { at: [27.915, 86.965], h: 8000, name: 'South wall of Lhotse', say: 'The south wall of Lhotse on your left, over three kilometres from foot to top' },
      { at: [27.965, 87.06], h: 8100, name: 'Makalu gap', say: 'Makalu on your right, 8,485 m. Everest\'s eastern face is on your left' },
      { at: [28.08, 86.93], h: 7800, name: 'North side', say: 'The north side. The Rongbuk glacier runs away below' },
      { at: [28.08, 86.74], h: 7600, name: 'Cho Oyu', say: 'Cho Oyu ahead, 8,188 m, the sixth highest. Turn south' },
      { at: [27.95, 86.695], h: 7000, name: 'Gokyo', say: 'The Ngozumpa, the longest glacier in Nepal. Follow it down' },
      { at: [27.80, 86.72], h: 6500, name: 'Namche again', say: 'That was the way around the highest mountain on Earth' }] },
  { id: 'coast', name: 'Coast run', where: 'To Saint Martin\'s, low over the surf', spd: [262, 250, 140, 98],
    start: { kind: 'air', at: [22.14, 91.80], alt: 500, spd: 230, hdg: 172, clear: .3, cloud: .26, wind: [330, 8], wet: [170, 10] },
    points: [
      { at: [21.84, 91.86], h: 300, name: 'Kutubdia', say: 'Kutubdia. The pale squares are salt pans' },
      { at: [21.60, 91.92], h: 300, name: 'Maheshkhali', say: 'Maheshkhali, an island with hills of its own' },
      { at: [21.42, 91.955], h: 150, name: 'Cox\'s Bazar', say: 'The beach begins here and runs on for 120 km. Stay over the surf' },
      { at: [21.21, 92.025], h: 100, name: 'Inani', say: 'Inani. Moon boats are pushed out through these waves by hand' },
      { at: [20.86, 92.27], h: 150, name: 'Teknaf', say: 'The mainland ends at Teknaf. Over the Naf river on your left is Myanmar' },
      { at: [20.625, 92.325], h: 250, name: 'Saint Martin\'s', say: 'Saint Martin\'s, the coral island. Nothing but open sea after this' }] },
  { id: 'islands', name: 'Andaman islands', where: 'Reef, forest, and a volcano at the end', spd: [240, 235, 140, 98],
    start: { kind: 'air', at: [11.74, 92.86], alt: 700, spd: 215, hdg: 62, clear: .3, cloud: .26, wind: [40, 8], wet: [170, 10] },
    points: [
      { at: [11.83, 93.03], h: 300, name: 'Neil Island', say: 'Neil Island, flat and farmed, with reef on every side' },
      { at: [11.99, 92.94], h: 300, name: 'Havelock', say: 'Havelock. The long pale curve on the west side is Radhanagar beach' },
      { at: [12.20, 93.06], h: 350, name: 'Ritchie\'s Archipelago', say: 'Ritchie\'s Archipelago: forest down to the water, and hardly anyone on it' },
      { at: [12.265, 93.80], h: 900, name: 'Barren Island', say: 'Barren Island, an active volcano. The crater wall is open on this side, where lava ran to the sea' }] },
  { id: 'bay', name: 'Phang Nga at low level', where: 'Between the towers, then out to Phi Phi', spd: [205, 200, 125, 92],
    start: { kind: 'air', at: [8.04, 98.49], alt: 320, spd: 185, hdg: 4, clear: .3, cloud: .26, wind: [50, 6], wet: [170, 10] },
    points: [
      { at: [8.165, 98.50], h: 120, name: 'Into the bay', say: 'Come down to the water. Watch for longtails' },
      { at: [8.268, 98.497], h: 130, name: 'Ko Tapu', say: 'Ko Tapu is down there, the leaning pillar from the 1974 Bond film' },
      { at: [8.26, 98.60], h: 300, name: 'Ao Luek', say: 'Mangrove below, limestone ahead' },
      { at: [8.09, 98.68], h: 300, name: 'Krabi coast', say: 'The ridge ahead on your left is Khao Ngon Nak, close to 500 m high. Keep to the sea side' },
      { at: [8.01, 98.82], h: 260, name: 'Railay', say: 'Railay. Cliffs close the beach off, so people come by boat' },
      { at: [7.70, 98.76], h: 300, name: 'Phi Phi', say: 'Phi Phi Le, sheer on every side. Maya Bay is cut into the west' }] },
  { id: 'circuit', name: 'A full circuit', where: 'Cox\'s Bazar: take off, go round, land', spd: [122, 105, 78, 60],
    start: { kind: 'runway', rwy: 'VGCB', clear: .35, cloud: .26, wind: [205, 6], wet: [170, 10] },
    points: [
      { at: side(CXB.len + 4200, 0), h: 300, name: 'Climb out', say: 'Wheels up. Climb straight ahead to 300 m, then turn right over the sea' },
      { at: side(CXB.len + 5200, 4600), h: 450, name: 'Crosswind', say: 'Keep turning right until the runway is behind your right shoulder' },
      { at: side(500, 4900), h: 450, name: 'Downwind', say: 'Fly back along the beach at 450 m. Less power now' },
      { at: side(-8200, 4300), h: 450, name: 'Base', say: 'Wheels down with <kbd>G</kbd>. Turn right, towards the land' },
      { at: side(-7200, 0), h: 385, name: 'Final', say: 'Right again, and line up with the runway' },
      { id: 'VGCB', say: 'Two white and two red lights mean the slope is right. Keep the small circle on the near end' }] },
].map((r) => ({ ...r, points: r.points.map((p, i) => (p.id ? { ...target(p.id), say: p.say } : { id: `${r.id}${i}`, ...p })) }));

/** The way round Everest is above what the smallest plane can climb to. */
export const canFly = (id, jet) => { const r = ROUTES.find((x) => x.id === id); return !!r && !(r.high > (PLANES[jet].high ?? 1e9)); };
export const placeOf = (r) => (r.start.at ? r.start.at : RUNWAYS.find((x) => x.id === r.start.rwy).le);
/** Metres from start to end, and minutes at the speed each plane flies it. */
export const lengthOf = (r) => r.points.reduce(([d, a], p) => [d + distance(a, p.at), p.at], [0, placeOf(r)])[0];
export const minutesOf = (r, jet) => Math.round(lengthOf(r) / r.spd[Math.max(0, IDS.indexOf(jet))] / 60 + (r.start.kind === 'runway' ? .8 : 0));

/** Follows one flight along a route. step() returns what just happened: 'say' when the line for the next point is due, 'next' when a point is behind you, 'end' after the last. */
export class Follow {
  constructor(r) { this.r = r; this.i = 0; this.said = -1; this.done = false; }
  get point() { return this.done ? null : this.r.points[this.i]; }
  step(at, track, speed, down) {
    if (this.done) return ''; const P = this.r.points, p = P[this.i], d = distance(at, p.at), off = Math.abs(((bearing(at, p.at) - track + 540) % 360) - 180), last = this.i === P.length - 1;
    if (this.said < this.i && d < Math.max(1500, speed * (this.r.quick ? 14 : 22))) { this.said = this.i; if (p.say) return 'say'; }
    let j = -1; if (p.runway) { if (down) j = this.i; } else if (d < 900 || (off > 90 && (last ? d < 9000 : distance(at, P[this.i + 1].at) < distance(p.at, P[this.i + 1].at)))) j = this.i;
    for (let k = this.i + 1; k < P.length; k++) if (!P[k].runway && distance(at, P[k].at) < 900) j = k;       // cut a corner and it catches up with you
    if (j < 0) return ''; this.i = j + 1; if (this.i >= P.length) { this.done = true; return 'end'; } return 'next';
  }
}
