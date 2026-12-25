// Fixed moments for pictures: open ?shot=name. Used for the Figma screens and to compare a build with the design.
export const SHOTS = {
  start: { ui: 'start', start: 'north', jet: 'j10c', circle: { yaw: -.95, pitch: .06, dist: 25 }, hdg: 318, alt: 7200, lat: 26.75 },
  north: { start: 'north', jet: 'j10c' },
  everest: { start: 'everest', jet: 'j10c', bank: 18, hdg: 44, alt: 7700 },
  takeoff: { start: 'dhaka', jet: 'j10c', lift: 34, ab: 1, gearNow: 1 },
  turn: { start: 'phangnga', jet: 'j10c', bank: 72, lat: 8.15, lon: 98.49, alt: 760, hdg: 340, spd: 245, ab: 1, run: 1.5, pull: .85 },
  islands: { start: 'phangnga', jet: 'yak130', bank: -16, alt: 520, lat: 8.12 },
  coast: { start: 'martins', jet: 'yak130', bank: 10, alt: 700 },
  final: { start: 'coxs', jet: 'yak130', dist: 1500 },
  rain: { sky: 'rain', start: 'dhaka', jet: 'yak130', lift: 60, power: 1 },
  low: { start: 'martins', jet: 'j10c', lat: 20.70, lon: 92.30, alt: 19, hdg: 172, spd: 240, ab: 1, run: 2.2 },
  above: { sky: 'rain', start: 'martins', jet: 'j10c', alt: 3500, hdg: 20 },
  map: { ui: 'map', start: 'dhaka', jet: 'j10c', focus: { lat: 16.6, lon: 91.2, zoom: 4.75 }, preset: 'havelock' },
  pause: { ui: 'pause', start: 'north', jet: 'j10c' }, controls: { ui: 'controls', start: 'north', jet: 'j10c' }, credits: { ui: 'credits', start: 'north', jet: 'j10c' },
  landing: { ui: 'landing', start: 'coxs', jet: 'yak130', rolled: 900 }, crash: { ui: 'crash', start: 'coxs', jet: 'yak130' }, loading: { ui: 'loading', start: 'coxs', jet: 'yak130' },
};
