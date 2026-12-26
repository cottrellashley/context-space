import { type Between, clamp, curve } from '@hkp/engine';
import earthCurves from '../../../packages/assets/src/earth/data/curves.json' with { type: 'json' };
import earthMoments from '../../../packages/assets/src/earth/data/moments.json' with { type: 'json' };
import galaxyCurves from '../../../packages/assets/src/galaxy/data/curves.json' with { type: 'json' };
import galaxyMoments from '../../../packages/assets/src/galaxy/data/moments.json' with { type: 'json' };
import systemCurves from '../../../packages/assets/src/solar-system/data/curves.json' with { type: 'json' };
import systemMoments from '../../../packages/assets/src/solar-system/data/moments.json' with { type: 'json' };
import sunCurves from '../../../packages/assets/src/sun/data/curves.json' with { type: 'json' };
import sunMoments from '../../../packages/assets/src/sun/data/moments.json' with { type: 'json' };
import universeCurves from '../../../packages/assets/src/universe/data/curves.json' with { type: 'json' };
import universeMoments from '../../../packages/assets/src/universe/data/moments.json' with { type: 'json' };
import type { Span } from './pace.ts';

interface File {
  readonly curves: Record<string, { between: string; keys: unknown[][] }>;
}
const read = (file: unknown, name: string): ((ago: number) => number) => {
  const c = (file as File).curves[name]!;
  const line = curve(
    c.keys.map((k) => ({ at: k[0] as number, value: k[1] as number })),
    c.between as Between,
  );
  return (ago) => line.at(Math.max(0, ago));
};
export const size = read(universeCurves, 'size');
export const order = read(galaxyCurves, 'discOrder');
export const reach = read(galaxyCurves, 'halfMassRadius');
export const gas = read(systemCurves, 'gas');
export const sunWide = read(sunCurves, 'radius');
export const molten = read(earthCurves, 'surfaceMolten');
export const oceans = read(earthCurves, 'oceanCover');
export const plants = read(earthCurves, 'landPlants');
export const iceNorth = read(earthCurves, 'iceEdgeNorth');
export const iceSouth = read(earthCurves, 'iceEdgeSouth');
export const moonFar = read(earthCurves, 'moonDistance');

export interface Moment {
  readonly id: string;
  readonly name?: string;
  readonly at: number;
  readonly until?: number;
  readonly say: string;
}
const list = (file: unknown): readonly Moment[] => (file as { moments: Moment[] }).moments;
export const moments = {
  universe: list(universeMoments),
  galaxy: list(galaxyMoments),
  sun: [...list(sunMoments), ...list(systemMoments)],
  earth: list(earthMoments),
};
/** What to say at a moment: the shortest thing that is going on, because the long ones are the background to it. */
export function say(all: readonly Moment[], ago: number, slack: number): string {
  let best: Moment | undefined;
  let least = Number.POSITIVE_INFINITY;
  for (const m of all) {
    const to = m.until ?? m.at;
    if (ago > m.at + slack * 0.1 || ago < to - slack) continue;
    if (m.at - to < least) [best, least] = [m, m.at - to];
  }
  return best?.say ?? '';
}
/** Each moment asks to be watched for a few seconds, however long it lasted. */
export const spans = (all: readonly Moment[], seconds: number, least: number): readonly Span[] =>
  all
    .filter((m) => (m.until ?? m.at) > 0)
    .map((m) => ({
      from: m.at,
      to: m.until ?? m.at,
      speed: Math.max(least, (m.at - (m.until ?? m.at)) / seconds),
    }));
export const tooth = (x: number): number => clamp(1 - Math.abs((((x % 2) + 2) % 2) - 1));
