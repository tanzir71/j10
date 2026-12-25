// Where the ground comes from, and the tile sums everybody shares. No three.js in here: the ground worker uses this file too.
export const SOURCES = {                                  // swap a line here if a host ever goes away
  height: { url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', tileDimension: 512, maxZoom: 12 },
  heightBackup: { url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', tileDimension: 256, maxZoom: 13 },
  image: { url: 'https://tiles.mapterhorn.com/imagery/{z}/{x}/{y}.webp', tileDimension: 512, levels: 14 },
  delta: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',       // 2016 only: later years are not free to use
};
export const DELTA = { w: 87.9, e: 92.75, s: 20.4, n: 26.75, soft: .5 };  // Bangladesh, where the 2016 mosaic is cleaner
export const D = Math.PI / 180, EARTH = 40075016;
export const lonOf = (x, z) => (x / 2 ** z) * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) / D;
export const tileOf = (lat, lon, z) => [((lon + 180) / 360) * 2 ** z, ((1 - Math.asinh(Math.tan(lat * D)) / Math.PI) / 2) * 2 ** z];
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const fill = (url, z, x, y) => url.replace('{z}', z).replace('{x}', x).replace('{y}', y);
