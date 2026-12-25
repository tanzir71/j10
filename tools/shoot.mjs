// Pictures of fixed moments from the built game. node tools/shoot.mjs OUT_DIR [names,comma] [1440x900] [extra query]
// Needs `npm i playwright-core` and Chrome. Works without a graphics card, slowly.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright-core';
const [, , out = 'shots', names = 'north', size = '1440x900', extra = ''] = process.argv, [w, h] = size.split('x').map(Number), root = path.resolve(process.env.DOCS || 'docs'); fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const srv = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(q.url.split('?')[0])] || (q.url.includes('.') ? 'application/octet-stream' : 'text/html') }); r.end(d); })); await new Promise((ok) => srv.listen(0, ok));
const exe = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
const b = await chromium.launch({ executablePath: exe, proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined, args: process.env.GPU ? [] : ['--no-sandbox', '--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const n of names.split(',')) {
  const p = await b.newPage({ viewport: { width: w, height: h } }), t = Date.now(); p.on('pageerror', (e) => console.log(n, 'ERROR', e.message.slice(0, 400))); p.on('console', (m) => m.type() === 'error' && console.log(n, m.text().slice(0, 600)));
  if (process.env.BLOCK) await p.route(`**://${process.env.BLOCK}/**`, (q) => q.abort());      // BLOCK=tiles.mapterhorn.com shows the backup ground
  await p.goto(`http://localhost:${srv.address().port}/?shot=${n}${extra}`); try { await p.waitForFunction('window.SHOT', null, { timeout: 420000, polling: 500 }); } catch { console.log(n, 'timed out', await p.evaluate(() => window.GAME?.mode)); }
  await p.screenshot({ path: `${out}/${n}.png` }); console.log(n, ((Date.now() - t) / 1000).toFixed(0) + ' s', await p.evaluate(() => { const g = window.GAME; return g && JSON.stringify({ tiles: g.world.tiles.visibleTiles.size, tris: g.renderer.info.render.triangles, calls: g.renderer.info.render.calls, mb: Math.round(g.world.tiles.lruCache.cachedBytes / 1048576) }); })); await p.close();
}
await b.close(); srv.close();
