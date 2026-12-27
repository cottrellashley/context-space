// How much the chip has to draw at some events: what is in the picture, and what throws a shadow. Read back from the chip itself.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1360, height: 800 } });
  p.on('pageerror', (e) => console.log('ERROR', String(e.stack ?? e).slice(0, 700))); await p.goto('http://localhost:8123/trial/open.html?still&at=1'); await p.waitForFunction('globalThis.ready === true', null, { timeout: 60000 });
  console.log(await p.evaluate(`(async () => {
    const { U, step, EVENTS } = world, rest = (ms) => new Promise((f) => setTimeout(f, ms)), R = U.light.renderer, out = [];
    const read = async (a) => new Uint32Array(await R.getArrayBufferAsync(a));
    for (const [name, e] of [['street 1905', { when: 1905, lon: -73.9897, lat: 40.7411, scale: 120, turn: 28, rise: 9 }], ['harbour 1660', EVENTS['New York in|1660']], ['harbour 1890', EVENTS['|1890']], ['harbour today', EVENTS['|today']], ['12 km today', { ...EVENTS['|today'], scale: 12000 }], ['Rome 300', EVENTS['|AD 300']], ['Earth', { when: 1890, ...EVENTS['|the whole Earth'] }]]) {
      U.event = { ...e }; let q = 0; for (let i = 0; i < 400 && q < 4; i++) { step(0.2, false); const s = U.told; q = s.missing || s.under || s.waiting ? 0 : q + 1; await rest(6); }
      R.compute([...U.some.passes, ...U.real.passes]); const t = await read(U.some.draws), w = await read(U.real.draws), S = U.some.slots, L = U.some.lists, G = 4, K = (v) => (v / 1e6).toFixed(2), f = [...Array(L)].map(() => 0), grades = [0, 0, 0, 0], top = []; let n = 0, calls = 0;
      for (let l = 0; l < L; l++) for (let i = 0; i < S; i++) { const q = (l * S + i) * 5, m = t[q + 1], v = (m * t[q]) / 3; f[l] += v; if (!l) { n += m; grades[i % G] += v; top.push([U.some.names[(i / G) | 0] + '/' + (i % G), m, Math.round(v / 1000)]); } }
      top.sort((x, y) => y[2] - x[2]); const walls = [0, 2, 3, 4, 5].map((l) => w[l * 4] / 3), roofs = [1, 6, 7, 8, 9].map((l) => w[l * 4] / 3), all = f.map((v, i) => v + walls[i] + roofs[i]);
      out.push(name.padEnd(14) + 'faces in M: picture ' + K(all[0]) + ', shadow ranges ' + all.slice(1).map(K).join(' ') + ', all ' + K(all.reduce((x, y) => x + y)) + '; things ' + n + ' (' + grades.map(K).join('/') + '), walls ' + K(walls[0]) + ' roofs ' + K(roofs[0]) + '; most ' + top.slice(0, 4).map((x) => x.join(' ')).join(', ') + '; draws ' + U.some.meshes.reduce((c, q) => c + q.geometry.indirectOffset.length, 0));
    } return out.join('\\n'); })()`)); await b.close();
})();
