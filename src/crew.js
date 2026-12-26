// A few workers that share the ground jobs. The same tile always goes to the same worker.
import { good, later, lost } from './net.js';
const N = Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) >> 1)), wait = new Map(), line = []; let next = 1, crew = null, out = 0, all = 0;
/** How many jobs may be receiving at once. More than this and a slow line is shared by so many tiles that none of them ever lands. A job whose server has not answered yet, or has gone quiet, does not count: it goes on waiting while the next one starts. ALL is the limit with those included. */
const MOST = 16, ALL = 48;
/** Coarse before fine, and planting after the ground it stands on. A tile gives way only when all four of its children are there, so one late coarse tile keeps a whole country blurred. */
const rank = ({ job: { job, args } }) => args[2] + (job === 'plant' ? .5 : 0);
function feed() { while (out < MOST && all < ALL && line.length) { let k = 0; for (let i = 1; i < line.length; i++) if (rank(line[i]) < rank(line[k])) k = i; const [q] = line.splice(k, 1); q.sent = q.on = 1; out++; all++; q.w.postMessage(q.job); } }
const back = (q) => { if (q.sent) { q.sent = 0; out--; } }, over = (q) => { back(q); if (q.on) { q.on = 0; all--; } }, queue = (q) => { line.push(q); feed(); };
const start = () => Array.from({ length: N }, () => { const w = new Worker(new URL('./ground.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const q = wait.get(data.id); if (!q) return; if (data.quiet) { back(q); return feed(); } over(q); if (data.lost) { lost(); q.off = later(() => queue(q)); return feed(); } wait.delete(data.id); feed(); if (!data.error) good(); if (data.error) q.bad(data.abort ? new DOMException(data.error, 'AbortError') : new Error(data.error)); else q.ok(data.out); }; return w; });
/** Run one job. args must start with x, y, z. When no server answers it tries again until one does, and the coarser ground stays in place meanwhile. */
export function ask(job, args, signal) {
  crew ??= start(); const id = next++, w = crew[Math.abs(args[0] * 7 + args[1] * 13 + args[2]) % N];
  return new Promise((ok, bad) => { if (signal?.aborted) return bad(new DOMException('stopped', 'AbortError')); const q = { ok, bad, w, job: { id, job, args } }; wait.set(id, q); queue(q); signal?.addEventListener('abort', () => { if (!wait.delete(id)) return; q.off?.(); const i = line.indexOf(q); if (i >= 0) line.splice(i, 1); else { w.postMessage({ id, stop: 1 }); over(q); } feed(); bad(new DOMException('stopped', 'AbortError')); }, { once: true }); });
}
