import { clamp } from '@hkp/engine';
import file from './data/mind.json' with { type: 'json' };

export type Point = readonly [number, number];
export interface Subject {
  readonly id: string;
  readonly name: string;
  /** What it is a study of. */
  readonly world: 'mind' | 'maths' | 'matter';
  /** What is in it, each with a few words about it. */
  readonly parts: readonly (readonly [name: string, gloss: string])[];
  /** What it leans on, and for what. */
  readonly needs: readonly (readonly [id: string, why: string])[];
  readonly books?: string;
  readonly maps: readonly string[];
}
export interface Field {
  readonly id: string;
  readonly name: string;
  readonly subjects: readonly Subject[];
}
export const fields = file as unknown as readonly Field[];
export const subjects: ReadonlyMap<string, Subject> = new Map(
  fields.flatMap((f) => f.subjects.map((s) => [s.id, s] as const)),
);
export const fieldOf = (id: string): Field | undefined =>
  fields.find((f) => f.id === id || f.subjects.some((s) => s.id === id));

/** Where each field stands, from -1 to 1 across and down. What leans on a thing stands near it. Set by hand. */
const AT: Readonly<Record<string, readonly [number, number]>> = {
  logic: [-0.7, -0.84],
  mathematics: [-0.12, -0.6],
  computing: [0.62, -0.86],
  physics: [-0.66, -0.26],
  chemistry: [-0.8, 0.14],
  earth: [-0.66, 0.56],
  life: [-0.2, 0.26],
  philosophy: [0.2, -0.16],
  psychology: [0.34, 0.24],
  economics: [0.74, -0.4],
  society: [0.8, 0.02],
  history: [0.78, 0.44],
  language: [0.1, 0.66],
  arts: [0.58, 0.84],
};
export interface Spot {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly r: number;
}
/** The whole world of the mind, laid out for a page that is `ax` and `ay` from its middle to its sides. */
export interface Laid {
  readonly fields: ReadonlyMap<string, Spot>;
  readonly subjects: ReadonlyMap<string, Spot>;
}
export function layMind(ax: number, ay: number): Laid {
  const unit = Math.min(ax, ay);
  const out = { fields: new Map<string, Spot>(), subjects: new Map<string, Spot>() };
  for (const f of fields) {
    const [u, v] = AT[f.id] ?? [0, 0];
    const [x, y] = [u * ax, v * ay];
    const gap = unit * 0.05;
    const n = f.subjects.length;
    out.fields.set(f.id, { id: f.id, x, y, r: gap * Math.sqrt(n) });
    f.subjects.forEach((s, i) => {
      const a = i * 2.39996 + 0.6;
      const r = gap * Math.sqrt(i + 0.4);
      out.subjects.set(s.id, {
        id: s.id,
        x: x + r * Math.cos(a) * 1.15,
        y: y + r * Math.sin(a),
        r: unit * 0.0125,
      });
    });
  }
  return out;
}

/** What the reader looks at in the mind: a point of it, and how many times closer than the whole. */
export interface Look {
  x: number;
  y: number;
  m: number;
}
export const CLOSEST = 16;
/** Keeps the look inside the world, so that nobody is lost in an empty part of it. */
export function kept(l: Look, ax: number, ay: number): Look {
  const m = clamp(l.m, 1, CLOSEST);
  const free = 1 - 1 / m;
  return { m, x: clamp(l.x, -ax * free, ax * free), y: clamp(l.y, -ay * free, ay * free) };
}
/** Part of the way from one look to another. Coming closer and moving over end together, whichever is the longer. */
export function between(a: Look, b: Look, u: number): Look {
  const m = a.m * (b.m / a.m) ** u;
  const k = Math.abs(b.m - a.m) < 1e-6 * a.m ? u : (1 / a.m - 1 / m) / (1 / a.m - 1 / b.m);
  return { m, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}
