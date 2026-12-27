/** Opens the baker without a screen, gives it work and keeps the plates: node tools/plates/run.mjs */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';

const root = join(import.meta.dirname, '../..');
const dist = process.env.DIST ?? join(import.meta.dirname, 'dist');
const kinds = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.webp': 'image/webp',
};

export async function baker(take) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = createServer(async (q, r) => {
    const url = new URL(q.url, 'http://x');
    if (q.method === 'POST') {
      const parts = [];
      for await (const p of q) parts.push(p);
      await take(Object.fromEntries(url.searchParams), Buffer.concat(parts));
      return r.writeHead(204).end();
    }
    const name = url.pathname.replace(/\/$/, '/index.html');
    const f = [join(dist, name), join(root, 'public/look', name)].find(existsSync);
    if (!f) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': kinds[extname(f)] ?? 'application/octet-stream' }).end(
      readFileSync(f),
    );
  }).listen(0);
  const browser = await chromium.launch({
    args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog'],
  });
  const page = await browser.newPage();
  page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 1500)));
  page.on('pageerror', (e) => console.log(e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html`);
  await page.waitForFunction(() => document.title === 'ready' || document.title === 'failed', null, {
    timeout: 280_000,
  });
  return {
    bake: (job) => page.evaluate((j) => globalThis.bake(j), job),
    light: () => page.evaluate(() => globalThis.light()),
    async close() {
      await browser.close();
      server.close();
    },
  };
}

if (process.argv[2] === 'try') {
  const [level, x, y, wide, tall, steps, ways, ...years] = process.argv.slice(3).map(Number);
  const out = process.env.OUT ?? '/tmp/plates';
  mkdirSync(out, { recursive: true });
  const t = Date.now();
  const b = await baker(async (q, body) => {
    writeFileSync(join(out, `${q.k}-${q.part}.bin`), body);
    writeFileSync(join(out, `${q.k}.json`), JSON.stringify(q));
  });
  console.log('open', (Date.now() - t) / 1000);
  console.log(
    JSON.stringify(
      await b.bake({
        level,
        x,
        y,
        wide,
        tall,
        years,
        parts: true,
        steps,
        ways,
        day: '2026-09-24',
        to: '/keep?',
      }),
    ),
  );
  await b.close();
}
