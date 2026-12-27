import { heightAt, type Idea } from './idea.ts';
import { lay } from './lay.ts';

/** The land as it is measured from 0 to 1, across and down. */
export const FRAME = { left: -1.7, top: -1.15, wide: 3.4, high: 2.3 } as const;
export const share = (x: number, y: number): [across: number, down: number] => [
  Math.min(1, Math.max(0, (x - FRAME.left) / FRAME.wide)),
  Math.min(1, Math.max(0, (y - FRAME.top) / FRAME.high)),
];

/** The land above the sea in one year, for a small map: a round patch for each idea, from 0 to 1 across the land. */
export function outline(
  ideas: readonly Idea[],
  year: number,
): { id: string; at: [number, number]; r: number; high: number }[] {
  return [...lay(ideas).values()].flatMap(({ idea, x, y, r }) => {
    const high = heightAt(idea, year);
    return high > 0.02
      ? [{ id: idea.id, at: share(x, y), r: (r * Math.sqrt(high) * 0.8) / FRAME.wide, high }]
      : [];
  });
}
