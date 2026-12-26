/** A tube as an engraver would draw it: only what can be seen of it, and each line ending where it goes behind. */
import type { Sheet } from '@hkp/engine';
import { type Dot, disc, poly } from '../_shared/marks.ts';

/** A place on the middle line of a tube as it is seen: across the page, down it and towards us, and which way it runs. */
export interface Place {
  readonly at: Point;
  readonly runs: Point;
}

type Point = readonly [x: number, y: number, near: number];

interface Shape {
  readonly from: number;
  readonly to: number;
  readonly radius: number;
  /** How many times it is looked at on the way, at the least. */
  readonly steps: number;
}

export class Tube {
  readonly #line: (u: number) => Place;
  readonly #radius: number;
  readonly #steps: number[] = [];
  readonly #places: Place[] = [];
  /** Where it turns so quickly to the eye that its two sides do not say what it covers. */
  readonly #bends: Point[] = [];

  constructor(line: (u: number) => Place, { from, to, radius, steps }: Shape) {
    this.#line = line;
    this.#radius = radius;
    this.#add(from, line(from));
    for (let i = 0; i < steps; i++) {
      this.#walk(from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps, 0);
    }
  }

  /** All that it covers. */
  covers(to: Sheet): void {
    const side = (angle: number): Dot[] =>
      this.#places.map((place) => flat(around(place, this.#radius, angle)));
    poly(to, [...side(Math.PI), ...side(0).reverse()]);
    const ends = [this.#places[0]!.at, this.#places.at(-1)!.at];
    for (const [x, y] of [...ends, ...this.#bends]) disc(x, y, this.#radius)(to);
  }

  /** Its two sides, and its round ends if it has them. */
  outline(ends: boolean): Dot[][] {
    const lines = [0, Math.PI].flatMap((angle) =>
      this.#seen((u) => around(this.#line(u), this.#radius, angle), this.#steps, 0.02),
    );
    if (!ends) return lines;
    const half = Array.from({ length: 13 }, (_, i) => (i / 12) * Math.PI);
    const [first, last] = [this.#places[0]!, this.#places.at(-1)!];
    lines.push(...this.#seen((angle) => end(first, this.#radius, -angle), half, 0.02));
    lines.push(...this.#seen((angle) => end(last, this.#radius, angle), half, 0.02));
    return lines;
  }

  /** Part of the way round it at one place, starting from a side. This is what its tone is made of. */
  ring(u: number, from: number, to: number): Dot[][] {
    const place = this.#line(u);
    const angles = [0, 1 / 3, 2 / 3, 1].map((i) => from + (to - from) * i);
    return this.#seen((angle) => around(place, this.#radius, angle), angles, 0.25);
  }

  #add(u: number, place: Place): void {
    this.#steps.push(u);
    this.#places.push(place);
  }

  /** From one step to the next, and with more steps between them where it turns quickly to the eye. */
  #walk(from: number, to: number, depth: number): void {
    const next = this.#line(to);
    const [a, b] = [this.#line(from).runs, next.runs];
    const turns = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
    if (turns > 0.2 && depth < 10) {
      const middle = (from + to) / 2;
      this.#walk(from, middle, depth + 1);
      this.#walk(middle, to, depth + 1);
      return;
    }
    if (depth > 0) this.#bends.push(next.at);
    this.#add(to, next);
  }

  /** The parts of a line on the tube that nothing is in front of. `slack` is how far in front it has to be to count. */
  #seen(at: (t: number) => Point, steps: readonly number[], slack: number): Dot[][] {
    const parts: Dot[][] = [];
    let part: Dot[] | undefined;
    steps.forEach((t, i) => {
      const point = at(t);
      const seen = !this.#behind(point, slack);
      const before = steps[i - 1];
      if (seen && !part) {
        part = before === undefined ? [] : [this.#edge(at, t, before, slack)];
        parts.push(part);
      } else if (!seen && part) {
        part.push(this.#edge(at, before!, t, slack));
        part = undefined;
      }
      part?.push(flat(point));
    });
    return parts;
  }

  /** Where it goes out of sight, between a place where it is seen and one where it is hidden. */
  #edge(at: (t: number) => Point, seen: number, hidden: number, slack: number): Dot {
    let [near, far] = [seen, hidden];
    for (let i = 0; i < 9; i++) {
      const middle = (near + far) / 2;
      if (this.#behind(at(middle), slack)) far = middle;
      else near = middle;
    }
    return flat(at(near));
  }

  /** Whether some other part of the tube is in front of a point. For this the tube is taken as a row of balls. */
  #behind([x, y, near]: Point, slack: number): boolean {
    const radius = this.#radius;
    const bar = near + slack * radius;
    for (const { at } of this.#places) {
      const across = at[0] - x;
      if (across > radius || across < -radius) continue;
      const depth = radius * radius - across * across - (at[1] - y) ** 2;
      if (depth > 1e-9 && at[2] + Math.sqrt(depth) > bar) return true;
    }
    return false;
  }
}

const flat = ([x, y]: Point): Dot => [x, y];

/** A point on the tube. Half a turn takes it from one side, over the front, to the other. */
function around({ at, runs }: Place, radius: number, angle: number): Point {
  const across = Math.hypot(runs[0], runs[1]) || 1e-9;
  const [side, front] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
  return [
    at[0] - (side * runs[1] + front * runs[0] * runs[2]) / across,
    at[1] + (side * runs[0] - front * runs[1] * runs[2]) / across,
    at[2] + front * across,
  ];
}

/** A point on the outline of a round end, from one side to the other. */
function end({ at, runs }: Place, radius: number, angle: number): Point {
  const across = Math.hypot(runs[0], runs[1]) || 1e-9;
  const [side, on] = [(Math.cos(angle) * radius) / across, (Math.sin(angle) * radius) / across];
  return [at[0] - side * runs[1] + on * runs[0], at[1] + side * runs[0] + on * runs[1], at[2]];
}
