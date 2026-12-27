/** Take pictures of the page without a screen: node shot.mjs OUT WIDE TALL STILLS view[&more]... */
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [out, wide, tall, stills, ...views] = process.argv.slice(2);
const root = process.env.DIST ?? join(import.meta.dirname, 'dist');
const kinds = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
const server = createServer((q, r) => {
  const f = join(root, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
  if (!existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': kinds[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog', ...(process.env.ARGS ?? '').split(' ').filter(Boolean)] });
await Promise.all(
  views.map(async (v) => {
    const page = await browser.newPage({ viewport: { width: +wide, height: +tall } });
    let told = 0;
    page.on('console', (m) => m.type() === 'error' && told++ < 4 && console.log(v, m.text().slice(0, 1200)));
    page.on('pageerror', (e) => console.log(v, e.message));
    const t = Date.now();
    await page.goto(`http://localhost:${port}/?stills=${stills}&beat=100&view=${v}`);
    await page.waitForFunction(() => document.title === 'ready' || document.querySelector('#when').textContent, null, { timeout: +(process.env.WAIT ?? 280) * 1000 }).catch((e) => console.log(v, e.message));
    await page.screenshot({ path: join(out, `${v.replace(/[^\w.-]+/g, '_')}.png`) });
    console.log(v, ((Date.now() - t) / 1000).toFixed(0), 's');
  }),
);
await browser.close();
server.close();
