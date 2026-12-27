/**
 * Reads the evidence, says what is wrong with it, and with `--write` puts it together for the generator.
 *
 *   node tools/nature/check.ts [--write] [file.json ...]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Form, Kind, Living, Patch, Setting, Step } from '../../packages/nature/src/types.ts';

interface Source {
  cite: string;
  url?: string;
  read: string;
}
interface Evidence {
  settings?: Setting[];
  kinds?: Kind[];
  steps?: Step[];
  livings?: Living[];
  /** The forms of what is built, by kind. */
  forms?: Record<string, Form>;
  sources?: Record<string, Source>;
}
const root = new URL('../../', import.meta.url);
const from = new URL('tools/nature/evidence/', root);
const to = new URL('packages/nature/src/data/', root);
const only = process.argv.slice(2).filter((a) => a.endsWith('.json'));
const wrong: string[] = [];
let file = '';
const no = (id: string, what: string) => {
  if (!only.length || only.some((o) => o.endsWith(file))) wrong.push(`${file} ${id}: ${what}`);
};

const settings: Setting[] = [];
const livings: Living[] = [];
const kinds = new Map<string, Kind>();
const steps = new Map<string, Step>();
const sources: Record<string, Source> = {};
const forms = new Map<string, Form>();
const home = new Map<object, string>();
for (file of readdirSync(from)
  .filter((f) => f.endsWith('.json'))
  .sort()) {
  const e: Evidence = JSON.parse(readFileSync(new URL(file, from), 'utf8'));
  for (const [id, s] of Object.entries(e.sources ?? {})) {
    if (sources[id] && sources[id].cite !== s.cite) no(id, 'two different sources have this name');
    if (!s.cite || !['whole', 'part', 'summary', 'known'].includes(s.read))
      no(id, 'a source needs cite and read');
    if (s.read !== 'known' && !s.url?.startsWith('https://') && !s.url?.startsWith('http://'))
      no(id, 'no address');
    sources[id] = s;
  }
  for (const [id, f] of Object.entries(e.forms ?? {})) forms.set(id, f);
  for (const s of e.settings ?? []) {
    if (settings.some((o) => o.id === s.id)) no(s.id, 'written twice');
    settings.push(s);
    home.set(s, file);
  }
  for (const l of e.livings ?? []) {
    if (livings.some((o) => o.id === l.id)) no(l.id, 'written twice');
    livings.push(l);
    home.set(l, file);
  }
  for (const [list, all] of [
    [e.kinds, kinds],
    [e.steps, steps],
  ] as const) {
    for (const x of list ?? []) {
      if (all.has(x.id)) no(x.id, 'written twice');
      (all as Map<string, Kind | Step>).set(x.id, x);
      home.set(x, file);
    }
  }
}

type Row = { sure?: string; sources?: readonly string[] };
function known(id: string, what: string, k: Row | undefined) {
  if (!k || !['measured', 'modelled', 'guess'].includes(k.sure ?? ''))
    no(id, `${what} does not say how sure it is`);
  if (!k?.sources?.length && k?.sure !== 'guess') no(id, `${what} has no source`);
  for (const s of k?.sources ?? []) if (!sources[s]) no(id, `${what} names a source that is not there: ${s}`);
}
function range(id: string, what: string, r: readonly number[] | undefined, zero = false) {
  if (r?.length !== 2 || !(r[0]! <= r[1]!) || (zero ? r[0]! < 0 : r[0]! <= 0))
    no(id, `${what} is not a range`);
}
function words(id: string, say: string | undefined) {
  if (!say || say.length > 240) no(id, `say has ${say?.length ?? 0} signs`);
  if (/[·–—→]/.test(say ?? '')) no(id, 'say has a dot, a dash or an arrow');
}
const colours = (id: string, c: readonly string[] | undefined) => {
  if (c?.some((x) => !/^#[0-9a-f]{6}$/.test(x))) no(id, 'a colour is not #rrggbb in small letters');
};
const step = (id: string, what: string, s: string) => {
  if (!steps.has(s)) no(id, `${what} is a step that is not there: ${s}`);
};

function patchesOf(id: string, patches: readonly Patch[]) {
  for (const p of patches) {
    if (!['any', 'high', 'low', 'water'].includes(p.lies)) no(id, `${p.cover} lies ${p.lies}`);
    known(id, p.cover, p);
    range(id, `${p.cover} across`, p.across);
    step(id, `${p.cover} ground`, p.ground);
    for (const h of p.holds) {
      range(id, `${p.cover} ${h.kind}`, h.many, true);
      if (!kinds.has(h.kind)) no(id, `${p.cover} holds a kind that is not there: ${h.kind}`);
    }
  }
}

for (const s of settings) {
  file = home.get(s)!;
  known(s.id, 'it', s);
  known(s.id, 'climate', s.climate);
  known(s.id, 'relief', s.relief);
  words(s.id, s.say);
  if (!(s.from <= s.best && s.best <= s.to)) no(s.id, 'best is not between from and to');
  if (s.climate.heat.length !== 12 || s.climate.rain.length !== 12) no(s.id, 'there are twelve months');
  const sum = s.patches.reduce((a, p) => a + p.share, 0);
  if (Math.abs(sum - 1) > 0.001) no(s.id, `the shares add up to ${sum.toFixed(3)}`);
  if (s.patches.some((p, i) => p.rank !== i + 1))
    no(s.id, 'the ranks are not 1, 2, 3 in the order of the patches');
  for (const x of [...(s.lines ?? []), ...(s.areas ?? [])]) known(s.id, x.id, x);
  patchesOf(s.id, s.patches);
}

interface Ways {
  at: number[];
  regions: (Record<string, string> & { name: string })[];
}
const ways: Ways = JSON.parse(
  readFileSync(new URL('packages/assets/src/history/data/ways.json', root), 'utf8'),
);
// the last answers are carried on to today
ways.at.push(2000);
for (const r of ways.regions)
  for (const way of ['foraging', 'herding', 'shifting', 'farming', 'cities']) r[way] += r[way]!.at(-1)!;
const names = new Set(ways.regions.map((r) => r.name));
for (const l of livings) {
  file = home.get(l)!;
  known(l.id, 'it', l);
  words(l.id, l.say);
  if (!(l.from < l.to)) no(l.id, 'ends before it begins');
  for (const r of l.regions) if (!names.has(r)) no(l.id, `there is no region called ${r}`);
  const sum = l.patches.reduce((a, p) => a + p.share, 0);
  if (l.patches.length && Math.abs(sum - 1) > 0.001) no(l.id, `the shares add up to ${sum.toFixed(3)}`);
  if (!l.patches.length && !l.adds?.length) no(l.id, 'changes nothing');
  patchesOf(l.id, l.patches);
  for (const h of l.adds?.flatMap((a) => a.holds) ?? []) {
    range(l.id, `adds ${h.kind}`, h.many, true);
    if (!kinds.has(h.kind)) no(l.id, `adds a kind that is not there: ${h.kind}`);
  }
}
/** Where people live there is always a roof, in each region and at each date. */
for (const l of livings) {
  file = home.get(l)!;
  for (const h of [...l.patches, ...(l.adds ?? [])].flatMap((p) => p.holds))
    for (const r of [...(h.only ?? []), ...(h.not ?? [])])
      if (!l.regions.includes(r)) no(l.id, `${h.kind} names a region that is not its own: ${r}`);
  const homes = l.patches.filter((p) => ['camp', 'village', 'town'].includes(p.cover));
  for (const r of homes.length ? l.regions : [])
    for (const at of [
      l.from,
      ...homes.flatMap((p) => p.holds.flatMap((h) => [h.from ?? l.from, h.to ?? l.from])),
    ]) {
      if (at < l.from || at >= l.to) continue;
      const roof = homes.some((p) =>
        p.holds.some(
          (h) =>
            ['house', 'tent'].includes(kinds.get(h.kind)?.shape ?? '') &&
            (h.from ?? at) <= at &&
            at < (h.to ?? at + 1) &&
            (!h.only || h.only.includes(r)) &&
            !h.not?.includes(r),
        ),
      );
      if (!roof) no(l.id, `has no house or tent in ${r} in ${at}`);
    }
}
/** Wherever a way of living is on the map, somebody has to have written how it looked there. */
if (livings.length) {
  file = 'livings';
  for (const r of ways.regions)
    for (const way of ['foraging', 'herding', 'shifting', 'farming', 'cities'])
      ways.at.forEach((at, i) => {
        if (Number(r[way]![i]) < 1) return;
        const n = livings.filter(
          (l) => l.way === way && l.regions.includes(r.name) && l.from <= at && at < l.to,
        ).length;
        if (n !== 1) no(r.name, `has ${n} ways of ${way} in ${at}`);
      });
}
/** Everything that is built can be drawn. */
file = 'forms.json';
for (const id of forms.keys()) if (!kinds.has(id)) no(id, 'has a form but is not a kind');
for (const [id, k] of kinds) {
  const f = forms.get(id);
  const [house, moved] = [['house', 'tent'].includes(k.shape), ['boat', 'cart'].includes(k.shape)];
  if (!f) {
    if (house || moved) no(id, 'is built and has no form');
    continue;
  }
  if (!house && !moved) no(id, 'has a form but is not built');
  if (moved && !f.like) no(id, 'needs a name in like');
  if (house) {
    if (!f.plan || !f.roof || !f.colours) no(id, 'its form needs plan, roof and colours');
    if (!(f.walls! >= 0 && f.walls! <= 1)) no(id, 'walls is a share from 0 to 1');
    if (!(f.floors! >= 1)) no(id, 'needs floors');
    for (const n of [f.colours?.wall ?? 0, f.colours?.roof ?? 0])
      if (!k.colours[n]) no(id, `has no colour ${n}`);
  }
  kinds.set(id, { ...k, form: f });
  home.set(kinds.get(id)!, home.get(k)!);
}
const everyPatch = [...settings, ...livings].flatMap((s) => s.patches);
const held = new Set([
  ...everyPatch.flatMap((p) => p.holds.map((h) => h.kind)),
  ...livings.flatMap((l) => l.adds?.flatMap((a) => a.holds.map((h) => h.kind)) ?? []),
]);
for (const k of kinds.values()) {
  file = home.get(k)!;
  known(k.id, 'it', k);
  words(k.id, k.say);
  range(k.id, 'high', k.high);
  range(k.id, 'wide', k.wide);
  range(k.id, 'life', k.life);
  if (!(k.grows >= 0)) no(k.id, 'does not say how long it grows');
  if (k.moves !== undefined && !(k.moves > 0)) no(k.id, 'moves is not a speed');
  colours(k.id, k.colours);
  if (!k.colours?.length || !k.look) no(k.id, 'no colours or no look');
  if (!k.made?.length) no(k.id, 'nothing says what it is made of');
  for (const m of k.made ?? []) step(k.id, 'made', m);
  if (!held.has(k.id)) no(k.id, 'no setting holds it');
}
for (const s of steps.values()) {
  file = home.get(s)!;
  known(s.id, 'it', s);
  words(s.id, s.say);
  range(s.id, 'across', s.across);
  colours(s.id, s.colours);
  if (!s.look) no(s.id, 'no look');
  const ways = s.parts.filter((p) => p.way);
  if (s.parts.length && ways.length !== 1) no(s.id, `has ${ways.length} ways on`);
  for (const p of s.parts) {
    range(s.id, `many ${p.of}`, p.many);
    step(s.id, 'a part', p.of);
    const part = steps.get(p.of);
    if (part && part.across[0] > s.across[1]) no(s.id, `is smaller than its part ${p.of}`);
    if (part && p.way && s.across[0] / part.across[1] > 3e3 && part.level !== 'unknown' && s.level !== 'atom')
      no(
        s.id,
        `the way to ${p.of} is an empty stretch of ${(s.across[0] / part.across[1]).toExponential(0)} times`,
      );
  }
}
/** Every way down has to reach the end, and not go round in a ring. */
for (const s of steps.values()) {
  file = home.get(s)!;
  const seen = new Set<string>();
  let at: Step | undefined = s;
  while (at?.parts.length) {
    if (seen.has(at.id)) {
      no(s.id, 'its way goes round in a ring');
      break;
    }
    seen.add(at.id);
    at = steps.get(at.parts.find((p) => p.way)?.of ?? '');
  }
  if (at && !at.parts.length && at.id !== 'planck-length') no(s.id, `its way ends at ${at.id}`);
}

for (const w of wrong) console.log(w);
console.log(
  `${settings.length} settings, ${livings.length} livings, ${kinds.size} kinds, ${steps.size} steps, ${wrong.length} wrong`,
);
if (process.argv.includes('--write') && !wrong.length) {
  // the maps and totals are made by other tools, and name their sources in their own files
  const maps = JSON.parse(readFileSync(new URL('ground.json', from), 'utf8'));
  const used = new Set<string>(Object.keys(maps.sources));
  const note = (r: Row | undefined) => r?.sources?.forEach((x) => void used.add(x));
  for (const s of settings)
    [s, s.climate, s.relief, s.lay, ...s.patches, ...(s.lines ?? []), ...(s.areas ?? [])].forEach(note);
  for (const l of livings) [l, ...l.patches].forEach(note);
  for (const x of [...kinds.values(), ...steps.values()]) note(x);
  const put = (name: string, x: unknown) =>
    writeFileSync(new URL(name, to), `${JSON.stringify(x, null, 1)}\n`);
  put('settings.json', settings);
  put('kinds.json', [...kinds.values()]);
  put('livings.json', livings);
  put('steps.json', [...steps.values()]);
  put('sources.json', Object.fromEntries(Object.entries(sources).filter(([id]) => used.has(id))));
}
process.exitCode = wrong.length ? 1 : 0;
