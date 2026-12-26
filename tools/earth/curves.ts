/**
 * Makes the Earth's curves and its main moments from what was gathered by hand.
 *
 *   node tools/earth/curves.ts
 *
 * `evidence/gathered.json` has every point with its source, how sure it is, the range that others give and a note. To
 * change the Earth's climate, change it there and run this again.
 */
import { readFileSync, writeFileSync } from 'node:fs';

type Sure = 'measured' | 'modelled' | 'guess';
interface Gathered {
  readonly curves: Readonly<
    Record<
      string,
      {
        readonly unit: string;
        readonly interpolate: 'linear' | 'smooth' | 'log';
        readonly points: readonly {
          readonly ma: number;
          readonly value: number;
          readonly source: string | null;
          readonly confidence: Sure;
        }[];
      }
    >
  >;
  readonly events: readonly {
    readonly id: string;
    readonly name: string;
    readonly begin_ma: number;
    readonly end_ma: number;
    readonly what: string;
    readonly source: string | null;
    readonly confidence: Sure;
  }[];
}

const here = new URL('evidence/gathered.json', import.meta.url);
const out = new URL('../../packages/assets/src/earth/data/', import.meta.url);
const gathered: Gathered = JSON.parse(readFileSync(here, 'utf8'));
const ago = (ma: number): number => Math.round(ma * 1e6);
const camel = (name: string): string => name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

const cited = new Set<string>();
const cite = (source: string | null): string | null => {
  if (source) cited.add(source);
  return source;
};
const write = (file: string, format: string, body: object): void => {
  const sources = [...cited].sort();
  cited.clear();
  writeFileSync(new URL(file, out), `${JSON.stringify({ format, time: 'ago', sources, ...body })}\n`);
};

const curves = Object.fromEntries(
  Object.entries(gathered.curves).map(([name, c]) => [
    camel(name),
    {
      unit: c.unit,
      between: c.interpolate,
      keys: c.points.map((p) => [ago(p.ma), p.value, cite(p.source), p.confidence]).reverse(),
    },
  ]),
);
write('curves.json', 'curves@1', { curves });

const moments = gathered.events.map((e) => ({
  id: e.id,
  name: e.name,
  at: ago(e.begin_ma),
  until: ago(e.end_ma),
  say: e.what,
  source: cite(e.source),
  sure: e.confidence,
}));
write('moments.json', 'moments@1', { moments });
console.log(`${Object.keys(curves).length} curves, ${moments.length} moments`);
