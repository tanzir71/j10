// The logbook: flights, landings, places seen, hours in each jet. Kept in this browser only. Nothing is sent anywhere.
import { SIGHTS, distance } from './places.js';
import { IDS, PLANES } from './planes.js';
const KEY = 'shongkhochil-log';
export const hours = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
export class Logbook {
  constructor(live = true) { this.live = live; this.now = null; this.b = { flights: [], seen: {} }; if (live) try { const b = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(b?.flights)) this.b = { flights: b.flights, seen: b.seen ?? {}, spots: b.spots ?? {}, done: b.done ?? {} }; } catch { /* storage is off, or the note is damaged: start a clean page */ } }
  save() { if (this.live) try { localStorage.setItem(KEY, JSON.stringify(this.b)); } catch { /* full or off: the flight still counts until you leave */ } }
  /** A small thing done, or a hidden place found. See tasks.js. */
  did(id) { (this.b.done ??= {})[id] = Date.now(); this.save(); }
  /** Points for a landing on the mark. k: the mark and the plane. */
  best(k) { return this.b.spots?.[k] ?? 0; }
  spot(k, n) { const was = this.best(k); if (n > was) { (this.b.spots ??= {})[k] = n; this.save(); } return { was, best: Math.max(n, was) }; }
  /** quick: tries at the same thing within half an hour share one line. from: what the flight started as. The line goes into the book after 20 seconds in the air. */
  begin(jet, from, quick) { this.end(); const last = this.b.flights.at(-1); if (quick && last?.from === from && last.jet === jet && Date.now() - last.day - last.air * 1000 < 18e5) { this.now = last; delete last.crash; this.t = 0; return; } this.now = { day: Date.now(), jet, from, air: 0, landings: [], seen: [] }; this.t = 0; }
  end() { if (this.now?.kept) this.save(); this.now = null; }
  /** Called a few times a second while flying. A place counts once you are close enough to know it. */
  tick(dt, s, at) {
    const n = this.now; if (!n) return; if (!s.wow) n.air += dt; if (!n.kept && n.air > 20) { n.kept = true; this.b.flights.push(n); if (this.b.flights.length > 500) this.b.flights.shift(); this.save(); }
    let news = null; for (const q of SIGHTS) if (!n.seen.includes(q.id) && distance(at, q.at) < 7000 + q.h * 5) { n.seen.push(q.id); if (!this.b.seen[q.id]) { this.b.seen[q.id] = Date.now(); news = q; } this.save(); }
    if (n.kept && (this.t += dt) > 15) { this.t = 0; this.save(); } return news;
  }
  land(td) { if (!this.now) return; this.now.landings.push({ at: td.name, sink: +td.sink.toFixed(2), long: Math.round(td.x), off: Math.round(Math.abs(td.y)) }); this.save(); }
  route(name) { if (this.now) { this.now.route = name; this.save(); } }
  crash(why) { this.last = this.now; if (this.now) { this.now.crash = why; this.save(); } this.end(); }
  /** You went back a few seconds: the same flight goes on. */
  undo() { if (this.last && !this.now) { this.now = this.last; delete this.now.crash; this.save(); } this.last = null; }
  totals() { const f = this.b.flights, by = (j) => f.reduce((a, x) => a + (x.jet === j ? x.air : 0), 0), l = f.flatMap((x) => x.landings); return { flights: f.length, landings: l.length, best: l.length ? Math.min(...l.map((x) => x.sink)) : null, hours: Object.fromEntries(IDS.map((id) => [id, by(id)])), seen: SIGHTS.filter((q) => this.b.seen[q.id]).length }; }
  /** One row for each flight, for a spreadsheet. */
  file() {
    const q = (v) => { const t = String(v ?? ''); return /[",\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; }, rows = [['Date', 'Time', 'Plane', 'Flight', 'Minutes in the air', 'Landings', 'Runways', 'Sink rate, m/s', 'Places seen', 'Ended early']];
    for (const f of this.b.flights) { const d = new Date(f.day), two = (n) => String(n).padStart(2, '0'); rows.push([`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, `${two(d.getHours())}:${two(d.getMinutes())}`, PLANES[f.jet]?.name ?? '', f.from, (f.air / 60).toFixed(1), f.landings.length, f.landings.map((l) => l.at).join('; '), f.landings.map((l) => l.sink).join('; '), f.seen.map((id) => SIGHTS.find((q) => q.id === id)?.name).join('; '), f.crash ?? '']); }
    return new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' });
  }
}
