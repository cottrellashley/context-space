// node shot.cjs page.html?query out.png [seconds] [w] [h]
const { chromium } = require('playwright');
(async () => {
  const [, , url, out, wait = '60', w = '1500', h = '800'] = process.argv;
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=8000'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  let said = 0; const seen = new Set(); p.on('console', (m) => { const t = m.text(), k = t.replace(/\d+/g, '#').slice(0, 160); if (/GPU stall|Slow|willReadFrequently/.test(t) || seen.has(k) || said > 14) return; seen.add(k); said++; console.log('  ', m.type(), t.slice(0, 1500)); }); p.on('pageerror', (e) => console.log('  ERROR', String(e.stack ?? e).slice(0, 900)));
  await p.addInitScript(() => { addEventListener('unhandledrejection', (e) => { const r = e.reason; console.log('REJECTED ' + [r?.constructor?.name, r?.name, r?.message, r?.reason, r?.stack].join(' | ').slice(0, 1500)); }); }); const t = Date.now(); await p.goto('http://localhost:8123/trial/' + url);
  try { await p.waitForFunction('globalThis.done === true', null, { timeout: +wait * 1000, polling: 200 }); } catch { console.log('  not done in time', await p.evaluate('globalThis.stage ?? null').catch((e) => 'page busy')); }
  const r = await p.evaluate('globalThis.told ?? null'); if (r) console.log(JSON.stringify(r));
  const pic = await p.evaluate('globalThis.picture ?? null'); if (pic) require('fs').writeFileSync(out, Buffer.from(pic.split(',')[1], 'base64')); else await p.screenshot({ path: out }); console.log(out, ((Date.now() - t) / 1000).toFixed(1) + ' s'); await b.close();
})();
