// Checks the hand without drawing: does the spot that one took hold of stay under the pointer, near and far, and is every step small?
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1360, height: 800 } });
  p.on('pageerror', (e) => console.log('ERROR', String(e.stack ?? e).slice(0, 700))); await p.goto((process.env.BASE ?? 'http://localhost:8123/trial/open.html') + '?still&at=' + (process.argv[2] ?? 1) + '&shadow=0'); await p.waitForFunction('globalThis.ready === true', null, { timeout: 60000 });
  const run = (s) => p.evaluate(`(async () => { const { U, M, B, line, hand, EVENTS, step } = world; const rest = (ms) => new Promise((f) => setTimeout(f, ms)); ${s} })()`);
  await run(`for (let i = 0; i < 90; i++) { step(0.05, false); await rest(8); }`); const at = async (x, y) => run(`const u = U.under(${x}, ${y}); return u && [u.lon, u.lat, Math.round(u.far)];`), metres = (a, b) => Math.hypot((a[0] - b[0]) * 111195 * Math.cos(a[1] * 0.01745), (a[1] - b[1]) * 111195);
  for (const [name, set] of [['city, 2.6 km', {}], ['street, 150 m', { scale: 150, rise: 8 }], ['region, 60 km', { scale: 60000 }], ['the Earth', { scale: 9e6 }]]) {
    await run(`U.event = { ...U.event, ...${JSON.stringify(set)} }; M.last = null; for (let i = 0; i < 40; i++) { step(0.03, false); await rest(3); }`);
    // drag
    const s0 = await at(700, 480); await p.mouse.move(700, 480); await p.mouse.down(); let slip = 0, jump = 0; for (let i = 1; i <= 12; i++) { const x = 700 + i * 16, y = 480 - i * 9; await p.mouse.move(x, y); const l = await run(`const a = { ...U.event }; step(1 / 60, false); const b = U.event; return Math.hypot((a.lon - b.lon) * 84000, (a.lat - b.lat) * 111195) / b.scale;`); jump = Math.max(jump, l); const s = await at(x, y); if (s && s0) slip = Math.max(slip, metres(s, s0)); }
    await p.mouse.up(); const glide = await run(`const a = { ...U.event }; for (let i = 0; i < 60; i++) step(1 / 60, false); const b = U.event; return Math.hypot((a.lon - b.lon) * 84000, (a.lat - b.lat) * 111195) / b.scale;`);
    // zoom at the pointer
    await p.mouse.move(900, 420); const z0 = await at(900, 420), sc = await run('return U.event.scale'); await p.mouse.wheel(0, -240); let worst = 0; for (let i = 0; i < 45; i++) { await run('step(1 / 60, false)'); const z = await at(900, 420); if (z && z0) worst = Math.max(worst, metres(z, z0)); } const sc1 = await run('return U.event.scale'); await p.mouse.wheel(0, 240); await run('for (let i = 0; i < 60; i++) step(1 / 60, false)');
    // turn
    await p.mouse.move(600, 400); await p.mouse.down({ button: 'right' }); await p.mouse.move(700, 440); await run('step(1 / 60, false)'); await p.mouse.up({ button: 'right' }); const e = await run('return U.event');
    console.log(name.padEnd(15), 'dragged: slips', slip.toFixed(2), 'm of', Math.round(sc), 'm, largest step', (jump * 100).toFixed(1) + ' % of the picture, glides', (glide * 100).toFixed(1) + ' %;', 'zoom', Math.round(sc), 'to', Math.round(sc1), 'slips', worst.toFixed(2), 'm; turn', e.turn.toFixed(1), 'rise', e.rise.toFixed(1));
  }
  // the line of time
  const box = await p.locator('#line').boundingBox(); await run(`U.event = { ...EVENTS['|1890'] }; M.last = null; for (let i = 0; i < 80; i++) step(0.05, false)`); await p.mouse.move(box.x + 300, box.y + 28); await p.mouse.down(); const y0 = await run('for (let i = 0; i < 40; i++) step(1 / 60, false); return U.event.when'); await p.mouse.move(box.x + 1200, box.y + 28); const years = await run('const a = []; for (let i = 0; i < 40; i++) { step(1 / 60, false); if (i % 8 === 0) a.push([Math.round(U.event.when), Math.round(U.u.span.value)]); } return a'); await p.mouse.up(); console.log('time dragged from', Math.round(y0), 'by', JSON.stringify(years));
  const play = await run(`U.event = { ...U.event, when: 1700 }; M.last = null; M.playing = true; const a = []; for (let i = 0; i < 600; i++) { step(1 / 60, false); if (i % 100 === 0) a.push(Math.round(U.event.when)); } M.playing = false; return a`); console.log('time running, each 1.7 s:', play.join(' ')); await b.close();
})();
