// Brings what people have added into the world. For each folder in `added` it reads the recipe, makes the form of each thing in four
// grades of detail, and writes both in the way that the world loads them.
//
//   node tools/add.mjs [name of a folder]...     all folders if none is named
//
// A form is a model file (.glb) or a small program (.js). See docs/adding-a-thing.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { packed } from '../src/world/forms.js';
import { encoded } from '../src/world/formfile.js';
import { Build } from './build.mjs';
import { fromFile, simpler } from './mesh.mjs';

const HERE = resolve(import.meta.dirname, '..'), FROM = `${HERE}/added`, TO = `${HERE}/public/world/added`, rad = Math.PI / 180, EARTH = 6371000;
mkdirSync(TO, { recursive: true });
const fail = (where, what) => { console.log(`  ${where}: ${what}`); process.exitCode = 1; return null; };

// ---- dates, as in the recipes: 1886, 1886-10-28, -0044-03-15, a span with a slash, and nothing after the slash for what still stands
const day = (text, end) => {
  const m = /^(-?\d{1,6})(?:-(\d\d))?(?:-(\d\d))?[~?%]?$/.exec(text.trim()); if (!m) return Number.NaN; const y = Number(m[1]);
  if (m[2] === undefined) return y + (end ? 1 : 0); const month = Number(m[2]) - 1; if (m[3] === undefined) return y + (month + (end ? 1 : 0)) / 12; return y + month / 12 + (Number(m[3]) - (end ? 0 : 1)) / 365.25;
};
export const span = (text) => { const [a, b] = String(text).split('/'); return [day(a, false), b === undefined ? day(a, true) : b.trim() === '' || b.trim() === '..' ? 3000 : day(b, true)]; };

// ---- the ground of the places that have a map of their own, to stand things on it
const places = readdirSync(`${HERE}/public/world`).filter((n) => existsSync(`${HERE}/public/world/${n}/place.json`)).map((n) => ({ dir: `${HERE}/public/world/${n}`, ...JSON.parse(readFileSync(`${HERE}/public/world/${n}/place.json`, 'utf8')) }));
const direction = (lon, lat) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const axes = (lon, lat) => { const [a, b, c, d] = [Math.sin(lon * rad), Math.cos(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad)]; return [[-a, b, 0], [d * b, d * a, c], [c * b, c * a, -d]]; };
const grid = (p, name) => {
  const key = `heights-${name}`; if (p[`$${name}`]) return p[`$${name}`]; const f = p.maps[key], raw = gunzipSync(readFileSync(`${p.dir}/${f.file}`)), n = f.w * f.h, h = new Float32Array(n);
  for (let j = 0; j < f.h; j++) { let v = 0; for (let i = 0, o = j * f.w; i < f.w; i++, o++) { v = (v + raw[o] + (raw[n + o] << 8)) & 65535; h[o] = v * 0.02 + (p.base ?? 0); } } return (p[`$${name}`] = { h, w: f.w, n: f.h });
};
/** The height of the ground over the sea, or null where only the page knows it. */
export function ground(lon, lat) {
  const d = direction(lon, lat); for (const p of places) {
    const A = axes(p.lon, p.lat); if (dot(d, A[1]) < 0.999) continue; const x = dot(A[0], d) * EARTH, z = dot(A[2], d) * EARTH;
    for (const name of ['fine', 'wide']) { const b = p[name]; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; const g = grid(p, name), u = ((x - b[0]) / (b[2] - b[0])) * (g.w - 1), v = ((z - b[1]) / (b[3] - b[1])) * (g.n - 1), i = Math.min(g.w - 2, Math.floor(u)), j = Math.min(g.n - 2, Math.floor(v)), s = u - i, t = v - j, o = j * g.w + i; return (g.h[o] * (1 - s) + g.h[o + 1] * s) * (1 - t) + (g.h[o + g.w] * (1 - s) + g.h[o + g.w + 1] * s) * t; }
  }
  return null;
}

// ---- forms
const FACES = [60000, 12000, 2000, 160]; // the most that each grade may have
async function grades(folder, f, where, low) {
  const path = `${folder}/${f.file}`; if (!existsSync(path)) return fail(where, `there is no file ${f.file}`);
  if (f.file.endsWith('.js')) {
    // a program says itself what it looks like at each detail
    const make = (await import(`${pathToFileURL(path).href}?${statSync(path).mtimeMs}`)).default, shapes = []; let free = [];
    for (const detail of [1, 0.5, 0.1, 0]) { const b = new Build(low); make(b, { detail, ...f.with }); if (detail === 1) free = b.free; shapes.push(b.shape()); }
    const size = shapes[0].at.reduce((m, v) => Math.max(m, Math.abs(v)), 0), wrong = f.wrong ?? [size * 0.0012, size * 0.008, size * 0.04]; return { free, shapes, errors: [0, ...wrong] };
  }
  const whole = await fromFile(path, f); const shapes = [], errors = []; let last = whole; for (const [i, most] of FACES.entries()) { const s = simpler(i ? last : whole, most, i === 3); shapes.push(s.shape); errors.push(Math.max(s.error, errors.at(-1) ?? 0)); last = s; }
  return { free: [], shapes, errors };
}
const list = [], only = process.argv.slice(2);
for (const name of readdirSync(FROM).filter((n) => existsSync(`${FROM}/${n}/recipe.json`)).sort()) {
  const folder = `${FROM}/${name}`; let recipe; try { recipe = JSON.parse(readFileSync(`${folder}/recipe.json`, 'utf8')); } catch (e) { fail(name, `the recipe cannot be read. ${e.message}`); continue; }
  for (const a of recipe.assets) {
    const where = `${name}, ${a.id}`; if (!a.form) continue; const point = a.where?.[0]?.at?.point; if (!point) { fail(where, 'it needs a place: where, with a point of degrees east and north'); continue; }
    const source = recipe.sources?.[a.source]; if (!source) { fail(where, 'it needs a source, named in `sources`'); continue; } const [lon, lat] = point, forms = [];
    for (const [i, f] of (Array.isArray(a.form) ? a.form : [a.form]).entries()) {
      const id = `${a.id}${i ? `-${i + 1}` : ''}`, [from, to] = span(f.when ?? a.when); if (!Number.isFinite(from) || !Number.isFinite(to)) { fail(where, `the years ${f.when ?? a.when} cannot be read`); continue; } const built = f.built ? span(f.built) : null;
      const file = `${TO}/${id}.json`, inputs = [`${folder}/recipe.json`, `${folder}/${f.file}`, import.meta.filename, `${HERE}/tools/mesh.mjs`, `${HERE}/tools/build.mjs`], fresh = existsSync(file) && inputs.every((p) => existsSync(p) && statSync(p).mtimeMs < statSync(file).mtimeMs); let made;
      if (fresh && !only.includes(name)) made = JSON.parse(readFileSync(file, 'utf8'));
      else {
        const base = f.over === 'sea' ? 0 : (ground(lon, lat) ?? 0), t = ((180 - (f.faces ?? 180)) * rad), low = (x, z) => { const e = x * Math.cos(t) + z * Math.sin(t), q = z * Math.cos(t) - x * Math.sin(t), h = ground(lon + e / (EARTH * rad * Math.cos(lat * rad)), lat - q / (EARTH * rad)); return h === null ? 0 : h - base; };
        const g = await grades(folder, f, where, low); if (!g) continue; let box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const { at } = g.shapes[0]; for (let k = 0; k < at.length; k++) { box[k % 3] = Math.min(box[k % 3], at[k]); box[(k % 3) + 3] = Math.max(box[(k % 3) + 3], at[k]); } for (const s of g.shapes) for (let k = 0; k < s.at.length; k++) { box[k % 3] = Math.min(box[k % 3], s.at[k]); box[(k % 3) + 3] = Math.max(box[(k % 3) + 3], s.at[k]); } box = box.map((v) => +v.toFixed(3));
        const mid = (box[1] + box[4]) / 2; let reach = 0, peak = null; for (let k = 0; k < at.length; k += 3) { reach = Math.max(reach, Math.hypot(at[k], at[k + 1] - mid, at[k + 2])); if (at[k + 1] > box[4] - 0.02 && (!peak || Math.hypot(at[k], at[k + 2]) < Math.hypot(peak[0], peak[2]))) peak = [at[k], at[k + 1], at[k + 2]].map((v) => +v.toFixed(2)); }
        // a coarser grade is used where it is wrong by less than two thirds of a pixel
        made = { free: g.free, peak, mid, reach: +reach.toFixed(2), high: +box[4].toFixed(2), low: +box[1].toFixed(2), finer: [1, 2, 3].map((k) => +Math.max(2.2, (0.66 * reach) / Math.max(1e-3, g.errors[k])).toFixed(1)), grades: g.shapes.map((s, k) => { const data = gzipSync(encoded(packed(s), box), { level: 9 }); writeFileSync(`${TO}/${id}.${k}.gz`, data); return { points: s.at.length / 3, corners: s.ix.length, box, bytes: data.length }; }) };
        writeFileSync(file, JSON.stringify(made)); console.log(`${id}: faces ${made.grades.map((q) => Math.round(q.corners / 3)).join(', ')}; KB ${made.grades.map((q) => Math.round(q.bytes / 1000)).join(', ')}; finer from ${made.finer.join(', ')} pixels`);
      }
      const y = f.over === 'sea' ? 0 : ground(lon, lat); if (y === null) console.log(`  ${id}: stands on the ground of the Earth as the page knows it`); if (made.grades.some((q) => q.points > 200000)) fail(where, 'the form is too fine');
      forms.push({ form: id, ...made, r: made.reach * (f.size ?? 1), size: f.size ?? 1, y: (y ?? 0) + (f.lift ?? 0), turn: 180 - (f.faces ?? 180), model: f.from, turns: f.turns, since: f.clearsFrom ? day(f.clearsFrom, false) : undefined, free: [...made.free, ...(f.clears ? [[0, 0, 0, 0, f.clears]] : [])], from: built ? built[0] : from, to, takes: built ? Math.max(0, Math.min(built[1], to) - built[0]) : 0, own: [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) & 255, 7) });
    }
    if (forms.length) list.push({ id: a.id, name: a.name, say: a.say, tags: a.tags ?? [], when: a.when, matters: a.matters, note: a.note, lon, lat, sure: a.where[0].sure ?? null, source, forms });
  }
}
writeFileSync(`${TO}/index.json`, JSON.stringify(list)); console.log(`${list.length} things, ${list.reduce((s, a) => s + a.forms.length, 0)} forms, ${Math.round(list.flatMap((a) => a.forms.flatMap((f) => f.grades.map((g) => g.bytes))).reduce((s, b) => s + b, 0) / 1000)} KB`);
