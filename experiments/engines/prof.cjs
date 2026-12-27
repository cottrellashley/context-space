// node prof.cjs 'page?query' seconds : where the page's own time goes, leaving out waiting
const { chromium } = require('playwright');
(async () => {
  const [, , url, wait = '100'] = process.argv;
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on('pageerror', (e) => console.log('ERROR', String(e.stack ?? e).slice(0, 500)));
  await p.goto('http://localhost:8123/trial/' + url); const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 });
  await p.waitForFunction('globalThis.measuring === true || globalThis.done === true', null, { timeout: +wait * 1000, polling: 50 }); await c.send('Profiler.start');
  await p.waitForFunction('globalThis.done === true', null, { timeout: +wait * 1000, polling: 100 }); const { profile } = await c.send('Profiler.stop');
  const by = new Map(), node = new Map(profile.nodes.map((n) => [n.id, n])); let all = 0;
  profile.samples.forEach((id, i) => { const n = node.get(id), f = n.callFrame.functionName || '?'; if (/^\((idle|program|root)/.test(f)) return; const d = profile.timeDeltas[i] / 1000; all += d; by.set(f, (by.get(f) ?? 0) + d); });
  console.log(JSON.stringify(await p.evaluate('({own: globalThis.told.own, n: globalThis.told.view})')), 'busy', all.toFixed(0), 'ms:', [...by].sort((a, z) => z[1] - a[1]).slice(0, 26).map(([f, t]) => `${f} ${((t / all) * 100).toFixed(1)}%`).join(', ')); await b.close();
})();
