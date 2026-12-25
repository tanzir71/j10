// Frame time on a real graphics card. node tools/perf.mjs [starts,comma] [detail] [1440x900] [seconds]. GPU=low picks the built-in one, HEAD=1 shows the window, FREE=1 lets it run past 60 a second (long frames then come from a full queue, not from the game).
import http from 'http'; import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright-core';
const [, , starts = 'north', detail = 'medium', size = '1440x900', secs = '8'] = process.argv, [w, h] = size.split('x').map(Number), root = path.resolve(process.env.DOCS || 'docs');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u.endsWith('/') ? u + 'index.html' : u; fs.readFile(path.join(root, f), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise((ok) => srv.listen(0, ok));
const exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
const args = ['--ignore-gpu-blocklist', ...(process.env.FREE ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []), ...(process.env.LUID ? [`--use-adapter-luid=${process.env.LUID}`] : []), ...(process.env.GPU === 'low' ? ['--force_low_power_gpu', '--force-low-power-gpu'] : [])];
const b = await chromium.launch({ executablePath: exe, headless: !process.env.HEAD, args });
for (const start of starts.split(',')) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 300)));
  await p.addInitScript(([start, detail, extra]) => localStorage.setItem('shongkhochil', JSON.stringify({ start, detail, hand: 1, jet: 'j10c', ...extra })), [start, detail, JSON.parse(process.env.OPT || '{}')]);
  await p.goto(`http://localhost:${srv.address().port}/${process.env.QUERY || ''}`); const t0 = Date.now(); await p.waitForFunction(() => window.GAME?.mode === 'start' && window.GAME.there, null, { timeout: 120000 }); const load = (Date.now() - t0) / 1000;
  const r = await p.evaluate(async (secs) => {
    const G = window.GAME, gl = G.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); await new Promise((r) => setTimeout(r, 1500)); G.act.fly(); const f = []; let last = performance.now(); const end = last + secs * 1000;
    while (performance.now() < end) { await new Promise(requestAnimationFrame); const n = performance.now(); f.push(n - last); last = n; } const s = [...f].sort((a, b) => a - b), at = (q) => +s[Math.floor(q * (s.length - 1))].toFixed(1);
    return { gpu: gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER), detail: G.opt.detail, median: at(.5), p95: at(.95), worst: at(1), fps: +(f.length / secs).toFixed(1), late: f.filter((x) => x > 20).length, calls: G.renderer.info.render.calls, ktris: Math.round(G.renderer.info.render.triangles / 1000), tiles: G.world.tiles.visibleTiles.size, mb: Math.round(G.world.tiles.lruCache.cachedBytes / 1048576), heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576) };
  }, +secs);
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/${start}.png` });
  console.log(start.padEnd(9), `ready ${load.toFixed(1)} s`, JSON.stringify(r)); await p.close();
}
await b.close(); srv.close();
