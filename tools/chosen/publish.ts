/** Turns the evidence for the chosen things into the one file that the model and the mini-map read. */
import { writeFileSync } from 'node:fs';
import { evidence, LIST, problemsIn } from './check.ts';

const files = Object.entries(evidence());
const bad = files.flatMap(([name, f]) => problemsIn(f, new Set(LIST)).map((p) => `${name}: ${p}`));
if (bad.length) throw new Error(bad.join('\n'));

const sources: Record<string, { cite: string; url: string }> = {};
const things = files.flatMap(([, file]) => {
  const cite = (s: string | string[] | null): string[] => {
    const keys = s === null ? [] : typeof s === 'string' ? [s] : s;
    for (const k of keys) sources[k] = { cite: file.sources[k]!.cite, url: file.sources[k]!.url };
    return keys;
  };
  return file.things.map(({ real, within, since, ends, amounts, colours, stages, ...t }) => ({
    ...t,
    ...(real && { real }),
    ...(within && { within }),
    ...(since && {
      since: { at: since.at, sure: since.sure, sources: cite(since.source), note: since.note },
    }),
    ...(ends !== null && { ends }),
    amounts: Object.fromEntries(
      Object.entries(amounts).map(([name, a]) => [
        name,
        { between: a.between, keys: a.points.map((p) => [p.at, p.value, p.sure, cite(p.source)]) },
      ]),
    ),
    ...(colours && { colours: colours.map((c) => [c.at, c.hex]) }),
    stages: stages.map(({ source, dispute, ...s }) => ({
      ...s,
      sources: cite(source),
      ...(dispute && { dispute }),
    })),
  }));
});
things.sort((a, b) => LIST.indexOf(a.id) - LIST.indexOf(b.id));

const text = JSON.stringify({
  format: 'chosen@1',
  time: 'ago',
  sources: Object.fromEntries(Object.entries(sources).sort(([a], [b]) => (a < b ? -1 : 1))),
  things,
});
writeFileSync(new URL('../../packages/chosen/src/data/things.json', import.meta.url), `${text}\n`);
console.log(
  `${things.length} things, ${Object.keys(sources).length} sources, ${Math.round(text.length / 1024)} KB`,
);
