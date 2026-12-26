// Checks docs/catalogue/catalogue.json. No dependencies.
//   node tools/catalogue/check.mjs [path to a catalogue]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const file = process.argv[2] ?? fileURLToPath(new URL('docs/catalogue/catalogue.json', root));
const page = (name, id) => {
  const html = readFileSync(new URL(`public/${name}`, root), 'utf8');
  const found = html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`));
  if (!found) throw new Error(`${name} has no data block called ${id}`);
  return JSON.parse(found[1]);
};

const { scales, waves, assets } = JSON.parse(readFileSync(file, 'utf8'));
const plates = page('plates.html', 'p-data').fields.flatMap((f) => f.plates);
const plateIds = new Set(plates.map((p) => p.id));
const fieldIds = new Set(plates.map((p) => p.in));
const drawings = new Set(Object.keys(page('studies.html', 's-data').extents));

const errors = [];
const fail = (a, text) => errors.push(`${a.id}: ${text}`);
const isId = (s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
const isRange = (r) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] <= r[1];

const byId = new Map();
for (const a of assets) {
  if (!isId(a.id)) fail(a, 'id is not kebab-case');
  if (byId.has(a.id)) fail(a, 'id is used twice');
  byId.set(a.id, a);
}
const waveIds = new Set(waves.map((w) => w.n));
if (waveIds.size !== waves.length) errors.push('waves: a number is used twice');
for (const s of scales) if (!isRange(s.log10_m)) errors.push(`scales: ${s.name} has no proper range`);

const claimed = new Map();
const edges = new Map(assets.map((a) => [a.id, new Set()]));

for (const a of assets) {
  if (!['thing', 'process', 'abstract'].includes(a.kind)) fail(a, `unknown kind ${a.kind}`);
  if (!fieldIds.has(a.field)) fail(a, `field ${a.field} is not on the site`);
  if (!waveIds.has(a.wave)) fail(a, `wave ${a.wave} is not defined`);
  if (!['S', 'M', 'L'].includes(a.effort)) fail(a, `effort ${a.effort} is not S, M or L`);
  if (!(a.complexity >= 0 && a.complexity <= 10)) fail(a, 'complexity is not between 0 and 10');
  if (!a.teaches?.length) fail(a, 'teaches nothing');
  for (const p of a.teaches ?? []) if (!plateIds.has(p)) fail(a, `plate ${p} is not on the site`);

  if (a.kind === 'abstract') {
    if (a.size_log10_m !== null || a.life !== null)
      fail(a, 'is abstract, so it can have no size and no life');
  } else {
    if (!isRange(a.size_log10_m)) fail(a, 'has no proper size range');
    const { begin_years_ago: begin, end_years_ago: end } = a.life ?? {};
    if (!(begin > 0)) fail(a, 'has no beginning');
    if (end !== null && !(end >= 0 && end < begin)) fail(a, 'ends before it begins');
  }

  if (!a.sources?.length && !a.guess) fail(a, 'names no source and does not say it is a guess');
  for (const s of a.sources ?? [])
    if (!s.cite || !/^https?:\/\//.test(s.url)) fail(a, 'has a source without a title or address');

  for (const d of a.existing?.split(', ') ?? []) {
    if (!drawings.has(d)) fail(a, `drawing ${d} is not in studies.html`);
    if (claimed.has(d)) fail(a, `drawing ${d} is also taken by ${claimed.get(d)}`);
    claimed.set(d, a.id);
  }

  if (a.inside !== null) {
    if (byId.has(a.inside)) edges.get(a.inside).add(a.id);
    else fail(a, `sits inside ${a.inside}, which is not an asset`);
  }
  // Plain words are allowed as parts, so a hyphenated single word that matches nothing is taken for a broken id.
  for (const p of a.parts) {
    if (byId.has(p)) edges.get(a.id).add(p);
    else if (isId(p) && p.includes('-')) fail(a, `part ${p} looks like an id but is not an asset`);
  }

  // Made of: a whole cannot be older than its parts.
  let excused = false;
  for (const p of a.parts.map((id) => byId.get(id)).filter(Boolean)) {
    if (!a.life || !p.life || a.life.begin_years_ago <= p.life.begin_years_ago) continue;
    if (a.older_ok) excused = true;
    else fail(a, `is older than ${p.id}, which it is made of, and gives no older_ok`);
  }
  if (a.older_ok && !excused) fail(a, 'has an older_ok it does not need');
}

for (const [whole, parts] of edges)
  for (const part of parts) {
    const w = byId.get(whole).size_log10_m,
      p = byId.get(part).size_log10_m;
    if (w && p && p[1] > w[1])
      fail(byId.get(part), `is larger (${p[1]}) than ${whole} (${w[1]}), which holds it`);
  }

const state = new Map();
const walk = (id, path) => {
  if (state.get(id) === 'done') return;
  if (state.get(id) === 'open') {
    errors.push(`cycle: ${[...path.slice(path.indexOf(id)), id].join(' > ')}`);
    return;
  }
  state.set(id, 'open');
  for (const next of edges.get(id)) walk(next, [...path, id]);
  state.set(id, 'done');
};
for (const id of edges.keys()) walk(id, []);

for (const d of drawings) if (!claimed.has(d)) errors.push(`drawing ${d} from studies.html is in no asset`);

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem${errors.length > 1 ? 's' : ''} in ${assets.length} assets`);
  process.exit(1);
}

const count = (key) => {
  const counts = {};
  for (const a of assets) counts[key(a)] = (counts[key(a)] ?? 0) + 1;
  return counts;
};
const print = (o) =>
  Object.entries(o)
    .map(([k, v]) => `${k} ${v}`)
    .join(', ');
const band = (s) =>
  assets.filter((a) => a.size_log10_m && a.size_log10_m[0] < s.log10_m[1] && a.size_log10_m[1] > s.log10_m[0])
    .length;
const served = new Set(assets.flatMap((a) => a.teaches));
console.log(`${assets.length} assets pass`);
console.log(`by field: ${print(count((a) => a.field))}`);
console.log(`by kind: ${print(count((a) => a.kind))}`);
console.log(`by wave: ${print(count((a) => a.wave))}`);
console.log(`reaching each scale: ${scales.map((s) => `${s.name} ${band(s)}`).join(', ')}`);
console.log(
  `subjects served: ${served.size} of ${plateIds.size}; none yet: ${[...plateIds].filter((p) => !served.has(p)).join(', ') || 'no gaps'}`,
);
