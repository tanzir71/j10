// Is the network there? Every download reports here, so the page can say in plain words what is wrong, and carry on by itself when it is over.
const hear = new Set(), nudge = new Set(); let missed = 0;
const set = (v) => { if (v === net.state) return; net.state = v; for (const f of hear) f(v); };
export const net = { state: '', on(f) { hear.add(f); if (net.state) f(net.state); } };
/** Something arrived. The browser's own store also answers without a network, so that alone does not end "offline". */
export const good = () => { missed = 0; if (navigator.onLine) set(''); };
/** Nobody answered. Twice in a row with nothing in between, and it is worth saying. */
export const lost = () => { if (++missed > 1 || !navigator.onLine) set(navigator.onLine ? 'servers' : 'offline'); };
/** Call f after a few seconds, or the moment the network is back. Returns a function that calls it off. */
export function later(f) { const go = () => { off(); f(); }, off = () => { clearTimeout(t); nudge.delete(go); }, t = setTimeout(go, navigator.onLine ? 4000 + Math.random() * 2000 : 15000); nudge.add(go); return off; }
/** For the game's own files: try until it works. */
export async function until(f) { for (;;) try { const r = await f(); good(); return r; } catch (e) { console.warn(e); lost(); await new Promise((ok) => later(ok)); } }
addEventListener('offline', () => set('offline')); addEventListener('online', () => { missed = 0; set(''); for (const f of [...nudge]) f(); }); if (!navigator.onLine) net.state = 'offline';
