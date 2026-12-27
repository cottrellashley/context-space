import { way, metres } from './src/world/event.js';
import { Pace } from './src/world/pace.js';
import { gunzipSync } from 'node:zlib'; import { readFileSync } from 'node:fs';
const ny = { when: 1890, lon: -74.006, lat: 40.7128, scale: 3000, turn: 20, rise: 18 }, rome = { when: 100, lon: 12.4922, lat: 41.8902, scale: 600, turn: 0, rise: 25 };
const w = way(ny, rome); console.log('long', w.long.toFixed(2), 'u km', (w.u / 1000).toFixed(0)); for (let i = 0; i <= 12; i++) { const e = w.at((w.long * i) / 12); console.log(i, e.when.toFixed(1), e.lon.toFixed(3), e.lat.toFixed(3), (e.scale / 1000).toFixed(2) + ' km', e.rise.toFixed(0)); }
const t = way({ ...ny, when: 1660 }, { ...ny, when: 2026 }); console.log('time only', t.long.toFixed(2), [0.25, 0.5, 0.75].map((k) => { const e = t.at(t.long * k); return `${e.when.toFixed(0)} ${(e.scale / 1000).toFixed(1)}km`; }).join(', '));
const P = new Pace(); for (const n of ['new-york', 'rome']) { const p = JSON.parse(readFileSync(`public/world/${n}/place.json`)); P.add(p, gunzipSync(readFileSync(`public/world/${n}/changes.gz`))); }
for (const [scale, lat] of [[1500, 40.708], [3000, 40.7128], [12000, 40.75]]) { let y = 1600, s = 0, out = []; while (y < 2026 && s < 1e5) { const v = P.speed({ ...ny, lat, when: y, scale }); if (Math.floor(y / 40) !== Math.floor((y + v * 0.05) / 40)) out.push(`${Math.round(y)}: ${v.toFixed(1)}/s at ${s.toFixed(0)}s`); y += v * 0.05; s += 0.05; } console.log(scale, 'whole', s.toFixed(0) + 's', out.join(' | ')); }
