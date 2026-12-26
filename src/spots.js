// Landings on a mark: plain data, and how one is counted. You start on final with the wheels down. One press starts it again.
// rwy: a runway from places.js. end: 0 lands from its first threshold, 1 from the other. spot: metres from the threshold to the middle of the mark. dist: where you start, metres before the threshold.
// The wind is part of the task, so it never changes. Fair and rain have the same.
const S = (id, name, where, rwy, end, clear, wind) => ({ id, name, where, kind: 'final', rwy, end, to: rwy, spot: 450, dist: 3500, clear, cloud: .26, wind, wet: wind, quick: 1 });
export const SPOTS = [
  S('sea', "Cox's Bazar", 'Beside the sea, in light wind', 'VGCB', 0, .35, [200, 3]),
  S('side', 'Jashore', 'Wind from the right', 'VGJR', 0, .3, [240, 7]),
  S('tea', 'Sylhet', 'Wind from the left', 'VGSY', 0, .3, [40, 7]),
  S('short', 'Saidpur', 'Short, and only 30 metres wide', 'VGSD', 0, .3, [175, 4]),
  S('beach', "Cox's Bazar from the south", 'In over the beach, wind behind you', 'VGCB', 1, .35, [180, 4]),
];
const part = (x, free, end) => Math.min(1, Math.max(0, 1 - (x - free) / (end - free)));
/** Three things, added: the mark 40, the centre line 30, the touch 30. td.x: metres from the threshold, td.y: metres right of the centre line, td.sink: m/s. */
export function count(td, spot, wid) {
  const off = td.x - spot, a = Math.round(40 * part(Math.abs(off), 8, 260)), b = Math.round(30 * part(Math.abs(td.y), 1, wid / 2 - 3)), c = Math.round(30 * part(td.sink, .9, 4.2)); return { off, a, b, c, all: a + b + c };
}
