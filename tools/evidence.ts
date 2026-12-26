/**
 * Turns what was gathered by hand into the files that a drawing reads.
 *
 * An evidence file has every point with its source, how sure it is, the range that others give and a note. It counts in
 * millions of years. The files for the drawings count in years before 2026 and hold what is needed to draw.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

type Sure = 'measured' | 'modelled' | 'guess';

export interface GatheredCurve {
  readonly unit: string;
  readonly interpolate: 'linear' | 'smooth' | 'log';
  readonly points: readonly {
    readonly ma: number;
    readonly value: number;
    readonly source: string | null;
    readonly confidence: Sure;
  }[];
}

export interface GatheredEvent {
  readonly id: string;
  readonly name: string;
  readonly begin_ma: number;
  readonly end_ma: number;
  /** What happens, in one sentence for a reader. */
  readonly what: string;
  /** What is to be seen, for whoever draws it. */
  readonly look?: string | null;
  /** Where the sources disagree. */
  readonly dispute?: string | null;
  /** The same stretch on a clock that starts at the collision, when it is too short to count in millions of years. */
  readonly after_impact?: { readonly begin: number; readonly end: number; readonly unit: string } | null;
  readonly source: string | null;
  readonly confidence: Sure;
}

const assets = new URL('../packages/assets/src/', import.meta.url);

/** The text of a dispute names its sources by their keys. They are taken out of the words and kept as a list. */
function apart(dispute: string): { readonly text: string; readonly keys: readonly string[] } {
  const keys: string[] = [];
  const take = (_: string, list: string): string => {
    keys.push(...list.split(/,\s*/));
    return '';
  };
  const text = dispute
    .replace(/\s*\bSources: ([a-z0-9-]+(?:, [a-z0-9-]+)*)\./, take)
    .replace(/\s*\(([a-z][a-z-]*-\d{4}[a-z]?)\)/g, take);
  return { text, keys };
}

/** Whole years, except in the first years after the collision, which is told in hours. */
export const ago = (ma: number): number => {
  const years = ma * 1e6;
  return Math.abs(years - Math.round(years)) < 1e-5 ? Math.round(years) : Math.round(years * 1e5) / 1e5;
};

const camel = (name: string): string => name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

/** Writes one file in the data of an asset. `body` is given `cite`, which notes each source that it is asked for. */
export function publish(
  asset: string,
  file: string,
  format: string,
  body: (cite: (source: string | null) => string | null) => object,
): void {
  const cited = new Set<string>();
  const made = body((source) => {
    if (source) cited.add(source);
    return source;
  });
  const folder = new URL(`${asset}/data/`, assets);
  mkdirSync(folder, { recursive: true });
  const text = JSON.stringify({ format, time: 'ago', sources: [...cited].sort(), ...made });
  writeFileSync(new URL(file, folder), `${text}\n`);
}

export function publishCurves(asset: string, gathered: Readonly<Record<string, GatheredCurve>>): void {
  publish(asset, 'curves.json', 'curves@1', (cite) => ({
    curves: Object.fromEntries(
      Object.entries(gathered).map(([name, c]) => [
        camel(name),
        {
          unit: c.unit,
          between: c.interpolate,
          keys: c.points.map((p) => [ago(p.ma), p.value, cite(p.source), p.confidence]).reverse(),
        },
      ]),
    ),
  }));
  console.log(`${asset}: ${Object.keys(gathered).length} curves`);
}

export function publishMoments(asset: string, gathered: readonly GatheredEvent[]): void {
  publish(asset, 'moments.json', 'moments@1', (cite) => ({
    moments: [...gathered]
      .sort((a, b) => b.begin_ma - a.begin_ma || b.end_ma - a.end_ma)
      .map((e) => {
        const { text, keys } = apart(e.dispute ?? '');
        return {
          id: e.id,
          name: e.name,
          at: ago(e.begin_ma),
          until: ago(e.end_ma),
          ...(e.after_impact && { after: e.after_impact }),
          say: e.what,
          ...(e.look && { look: e.look }),
          ...(text && { dispute: text }),
          source: cite(e.source),
          ...(keys.length && { rivals: keys.map(cite) }),
          sure: e.confidence,
        };
      }),
  }));
  console.log(`${asset}: ${gathered.length} moments`);
}
