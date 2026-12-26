/**
 * Checks the phases of the assets.
 *
 *   node tools/phases/check.ts [file...]
 *
 * With no file it checks everything in `evidence/`, and that every asset of the catalogue has phases.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const HERE = new URL('./', import.meta.url);
const ROOT = new URL('../../', HERE);
const json = (url: URL) => JSON.parse(readFileSync(url, 'utf8'));

export const REGIONS = [
  'logic', 'mathematics', 'physics', 'computing', 'chemistry', 'life', 'earth', 'psychology', 'language', 'economics',
  'society', 'history', 'philosophy', 'arts',
]; // biome-ignore format: a list
/** What is on the journey and not in the catalogue. */
export const MORE = ['sun', 'moon', 'life', 'history'];
const AXES = { time: [Number.POSITIVE_INFINITY, 0], scale: [0, null], complexity: [0, 1] } as const;

export function problemsIn(file: any, known: ReadonlySet<string>, laws: ReadonlySet<string>): string[] {
  const wrong: string[] = [];
  const own = new Set([...laws, ...(file.new_laws ?? []).map((l: any) => l.id)]);
  const used = new Set<string>();
  const happens = (of: string, kind: string): boolean => {
    const [asset, name] = of.split('/');
    const data = new URL(`packages/assets/src/${asset}/data/`, ROOT);
    const at = new URL(kind === 'amount' ? 'curves.json' : 'moments.json', data);
    if (!existsSync(at)) return false;
    const found = json(at);
    return kind === 'amount' ? name! in found.curves : found.moments.some((m: any) => m.id === name);
  };
  const set = (asset: string, { along, phases }: any): void => {
    const say = (text: string): void => void wrong.push(`${asset} (${along}): ${text}`);
    if (!(along in AXES)) {
      say('goes along no axis');
      return;
    }
    if (!(phases?.length >= 2 && phases.length <= 8)) say(`has ${phases?.length} phases`);
    const down = along === 'time';
    phases.forEach((p: any, i: number) => {
      const it = `${asset}/${p.id}`;
      const bad = (text: string): void => void wrong.push(`${it}: ${text}`);
      const next = phases[i + 1];
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) bad('has a bad id');
      if (phases.some((q: any, j: number) => j < i && q.id === p.id)) bad('is there twice');
      if (next && p.to !== next.from) bad(`ends at ${p.to} and the next begins at ${next.from}`);
      if (p.to !== null && (down ? p.from <= p.to : p.from >= p.to)) bad('runs the wrong way');
      if (!down && i === 0 && p.from !== 0) bad('does not start at 0');
      if (along === 'complexity' && !next && p.to !== 1) bad('does not reach 1');
      if (p.to === null && (next || along !== 'scale')) bad('has no end');
      if (!(p.turn >= 0) || (p.to !== null && p.turn > Math.abs(p.from - p.to))) bad(`turns for ${p.turn}`);
      for (const word of ['name', 'say', 'form', 'look', 'hand']) if (!p[word]) bad(`has no ${word}`);
      if ((p.say?.match(/[.?](\s|$)/g) ?? []).length !== 1) bad('says more or less than one sentence');
      for (const text of [p.name, p.say, p.hand, p.look, p.trigger?.say, ...(p.matters ?? [])])
        if (/[—→←·!]|\*\*/.test(text ?? '')) bad(`has a mark that the site does not use: ${text}`);
      if (!(p.matters?.length >= 1 && p.matters.length <= 3)) bad('needs one to three things that matter');
      if (!['clock', 'amount', 'event', 'hand'].includes(p.trigger?.kind)) bad('has no kind of trigger');
      if (!p.trigger?.say) bad('does not say what sets it off');
      if (p.trigger?.of && !happens(p.trigger.of, p.trigger.kind))
        bad(`waits for ${p.trigger.of}, which is not in the data`);
      if (
        p.trigger?.kind === 'amount' &&
        p.trigger.of &&
        p.trigger.above === undefined &&
        p.trigger.below === undefined
      )
        bad('waits for an amount and gives no level');
      if (!p.physics?.length) bad('follows no law');
      for (const l of p.physics ?? []) {
        if (!own.has(l.law)) bad(`follows ${l.law}, which is not a law in the list`);
        if (!['exact', 'step', 'bake'].includes(l.how)) bad(`${l.law} is worked out by ${l.how}`);
        if (!l.say) bad(`${l.law} says nothing`);
        for (const [k, v] of Object.entries(l.numbers ?? {}))
          if (!Number.isFinite(v)) bad(`${k} is not a number`);
      }
      const { size, complexity, region } = p.place ?? {};
      if (size !== null && !(size > 0)) bad(`has size ${size}`);
      if (!(complexity >= 0 && complexity <= 1)) bad(`has complexity ${complexity}`);
      if (!REGIONS.includes(region)) bad(`is in ${region}`);
      if (!['measured', 'modelled', 'guess'].includes(p.sure)) bad(`is ${p.sure}`);
      if (p.sure !== 'guess' && !p.source?.length) bad('names no source and is not a guess');
      for (const s of p.source ?? []) {
        used.add(s);
        if (!file.sources[s]) bad(`names ${s}, which is not in the sources`);
      }
      if (/[a-z]-\d{4}\b/.test(p.dispute ?? '')) bad('has a source key in the words of its dispute');
    });
  };
  for (const [asset, a] of Object.entries<any>(file.assets)) {
    if (!known.has(asset)) wrong.push(`${asset} is not in the catalogue`);
    set(asset, a);
    if (a.also) set(asset, a.also);
  }
  for (const [key, s] of Object.entries<any>(file.sources)) {
    if (!used.has(key)) wrong.push(`the source ${key} is not used`);
    if (!s.cite || !/^https?:/.test(s.url)) wrong.push(`the source ${key} has no title or address`);
    if (!['full', 'abstract', 'search-snippet', 'dataset'].includes(s.read))
      wrong.push(`the source ${key} was read ${s.read}`);
  }
  return wrong;
}

export const catalogue = (): any[] => json(new URL('docs/catalogue/catalogue.json', ROOT)).assets;
export const lawIds = (): Set<string> => new Set(json(new URL('laws.json', HERE)).laws.map((l: any) => l.id));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const known = new Set([...catalogue().map((a) => a.id), ...MORE]);
  const asked = process.argv.slice(2);
  const folder = new URL('evidence/', HERE);
  const files = asked.length
    ? asked.map((f) => pathToFileURL(f))
    : readdirSync(folder).map((f) => new URL(f, folder));
  const wrong: string[] = [];
  const seen = new Set<string>();
  for (const f of files) {
    const file = json(f);
    wrong.push(...problemsIn(file, known, lawIds()));
    for (const a of Object.keys(file.assets)) {
      if (seen.has(a)) wrong.push(`${a} is in two files`);
      seen.add(a);
    }
  }
  if (!asked.length) for (const a of known) if (!seen.has(a)) wrong.push(`${a} has no phases`);
  for (const w of wrong) console.error(w);
  console.log(`${seen.size} assets, ${wrong.length} problems`);
  process.exitCode = wrong.length ? 1 : 0;
}
