// Shared by the tests: serves docs/ and opens it in Chrome with the real graphics card.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright-core';
const root = path.resolve(process.env.DOCS || 'docs'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const exe = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
export const PHONE = (width, height) => ({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.5, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
/** { url, browser, page(options, saved settings), wrong, end() }. Anything the page complains about lands in wrong. Missing sea tiles (404) are normal. */
export async function start(args = []) {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u.endsWith('/') ? `${u}index.html` : u; fs.readFile(path.join(root, f), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise((ok) => srv.listen(0, ok));
  const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', ...args] }), url = `http://localhost:${srv.address().port}/`, wrong = [];
  return {
    url, browser, wrong,
    async page(o = { viewport: { width: 1440, height: 900 } }, saved = {}) {
      const c = await browser.newContext(o), p = await c.newPage(); p.setDefaultTimeout(200000); const bad = (t) => { if (wrong.length < 40) wrong.push(t); console.log('WRONG', t); };
      p.on('pageerror', (e) => bad(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|ERR_INTERNET|ERR_FAILED/.test(m.text())) bad(m.text().slice(0, 300)); }); await p.addInitScript((s) => { if (!localStorage.getItem('shongkhochil')) localStorage.setItem('shongkhochil', JSON.stringify(s)); }, saved); await p.goto(url); await p.waitForSelector('.start .go'); return p;
    },
    async end() { await browser.close(); srv.close(); console.log(wrong.length ? `${wrong.length} wrong` : 'nothing wrong'); process.exit(wrong.length ? 1 : 0); },
  };
}
