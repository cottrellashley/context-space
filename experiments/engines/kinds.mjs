// Writes down how large each model is, for the script that packs the places.
import { writeFileSync } from 'node:fs';
import { models } from './src/world/kinds.js';
const list = models.map(({ name, make }) => { const m = make(0.1); let lo = 1e9, hi = -1e9, r = 0; for (let i = 1; i < m.at.length; i += 3) { lo = Math.min(lo, m.at[i]); hi = Math.max(hi, m.at[i]); } const y = (lo + hi) / 2; let w = [0, 0]; for (let i = 0; i < m.at.length; i += 3) { r = Math.max(r, Math.hypot(m.at[i], m.at[i + 1] - y, m.at[i + 2])); w = [Math.max(w[0], Math.abs(m.at[i])), Math.max(w[1], Math.abs(m.at[i + 2]))]; } return { name, y: +y.toFixed(2), r: +r.toFixed(2), high: +hi.toFixed(2), wide: +(2 * w[0]).toFixed(2), deep: +(2 * w[1]).toFixed(2) }; });
writeFileSync('/tmp/hkp-ny/kinds.json', JSON.stringify(list)); console.log(list.length, list.map((k) => `${k.name} ${k.r}`).join(', '));
