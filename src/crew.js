// A few workers that share the ground jobs. The same tile always goes to the same worker.
const N = Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) >> 1)), wait = new Map(); let next = 1, crew = null;
const start = () => Array.from({ length: N }, () => { const w = new Worker(new URL('./ground.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const q = wait.get(data.id); if (!q) return; wait.delete(data.id); if (data.error) q.bad(data.abort ? new DOMException(data.error, 'AbortError') : new Error(data.error)); else q.ok(data.out); }; return w; });
/** Run one job. args must start with x, y, z. */
export function ask(job, args, signal) {
  crew ??= start(); const id = next++, w = crew[Math.abs(args[0] * 7 + args[1] * 13 + args[2]) % N];
  return new Promise((ok, bad) => { if (signal?.aborted) return bad(new DOMException('stopped', 'AbortError')); wait.set(id, { ok, bad }); w.postMessage({ id, job, args }); signal?.addEventListener('abort', () => { if (wait.delete(id)) { w.postMessage({ id, stop: 1 }); bad(new DOMException('stopped', 'AbortError')); } }, { once: true }); });
}
