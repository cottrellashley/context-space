import type { Idea } from './idea.ts';

export interface Spot {
  readonly idea: Idea;
  readonly x: number;
  readonly y: number;
  /** How far the hill reaches. */
  readonly r: number;
  readonly depth: number;
  /** The subject it belongs to. */
  readonly root: string;
}

/** Where each subject stands. Neighbours share the most ideas: law and politics, philosophy and art. Set by hand. */
const AT: Readonly<Record<string, readonly [number, number]>> = {
  politics: [0.12, 0.1],
  law: [-0.72, 0.34],
  economics: [0.92, 0.42],
  philosophy: [-0.12, -0.62],
  art: [0.92, -0.5],
  mathematics: [-1.06, -0.5],
};
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Puts every idea on the ground. Kinds stand round what they are a kind of, the oldest nearest the middle. */
export function lay(ideas: readonly Idea[]): ReadonlyMap<string, Spot> {
  const spots = new Map<string, Spot>();
  const known = new Set(ideas.map((i) => i.id));
  const under = (id: string | undefined) =>
    ideas
      .filter((i) => (i.in && known.has(i.in) ? i.in : undefined) === id)
      .sort((a, b) => (a.since ?? 2000) - (b.since ?? 2000));
  const put = (idea: Idea, x: number, y: number, r: number, depth: number, root: string) => {
    spots.set(idea.id, { idea, x, y, r, depth, root });
    const kids = under(idea.id);
    const turn = [...idea.id].reduce((n, c) => n + c.charCodeAt(0), 0);
    kids.forEach((kid, i) => {
      const far = r * (kids.length === 1 ? 0.45 : 0.36 + 0.62 * Math.sqrt((i + 0.4) / kids.length));
      const a = turn + i * GOLDEN;
      const size = r * Math.min(0.42, 0.92 / Math.sqrt(kids.length + 1));
      put(kid, x + Math.cos(a) * far * 1.12, y + Math.sin(a) * far * 0.88, size, depth + 1, root);
    });
  };
  const roots = under(undefined);
  roots.forEach((idea, i) => {
    const [x, y] = AT[idea.id] ?? [Math.cos(i * GOLDEN) * 1.5, Math.sin(i * GOLDEN)];
    put(idea, x, y, 0.46, 0, idea.id);
  });
  return spots;
}
