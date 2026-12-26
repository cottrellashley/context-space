import file from './data/things.json';
import type { Ago, Amount, Before, Source, Stage, Thing } from './types.ts';

export * from './types.ts';

/** In the order in which they are most worth choosing, within each type. */
export const things = file.things as unknown as readonly Thing[];
export const sources = file.sources as Readonly<Record<string, Source>>;
export const thing = (id: string): Thing | undefined => things.find((t) => t.id === id);

/** An amount at a date. Outside its keys it stays as it was at the nearest one. */
export function amountAt({ keys, between }: Amount, ago: Ago): number | null {
  const next = keys.findIndex((k) => k[0] <= ago);
  if (next === -1) return keys.at(-1)![1];
  const b = keys[next]!;
  const a = keys[next - 1];
  if (!a || b[0] === ago) return b[1];
  if (a[1] === null || b[1] === null) return a[1];
  const k = (a[0] - ago) / (a[0] - b[0]);
  return between === 'log' ? a[1] * (b[1] / a[1]) ** k : a[1] + (b[1] - a[1]) * k;
}

/** The stage it is in, or nothing when it is not there. */
export function stageAt(t: Thing, ago: Ago): Stage | undefined {
  if (ago > t.began || (t.ends !== undefined && ago < t.ends)) return undefined;
  return t.stages.findLast((s) => s.at >= ago);
}

/** What stands in for it before it exists. */
export const beforeAt = (t: Thing, ago: Ago): Before | undefined =>
  t.before.find((b) => ago <= b.from && ago > b.to);
