import { clamp, ease, mix, once, type Pen, type View } from '@hkp/engine';
import { about, slow } from '../_shared/coming.ts';
import { type Dot, poly, turned } from '../_shared/marks.ts';

type Point = readonly [x: number, y: number, z: number];

/** From the middle to a corner. */
const RADIUS = 0.52;
/** How far we look down on it, in radians. */
const ABOVE = 0.42;

/** It turns slowly. When it comes it is spinning, and it slows down as it grows. */
export function draw(pen: Pen, { seconds, presence }: View): void {
  const { corners, faces, edges } = solid();
  const turn = 0.35 + seconds * 0.32 - 4 * (1 - slow(presence));
  const seen = corners.map((corner) => turned(corner, turn, ABOVE));
  const places = seen.map(([x, y]): Dot => [x * RADIUS, y * RADIUS]);
  // which way each face looks: to the right, down, and towards us
  const looks = faces.map((face): Point => {
    const sum = (axis: 0 | 1 | 2): number => face.reduce((all, corner) => all + seen[corner]![axis], 0);
    return [sum(0), sum(1), sum(2)];
  });

  about(pen, 0, 0, slow(presence), () => {
    faces.forEach((face, i) => {
      const [right, down, near] = looks[i]!;
      if (near > 0) {
        side(
          pen,
          face.map((corner) => places[corner]!),
          0.2 + 0.5 * right + 0.7 * down,
        );
      }
    });
    // An edge at the back shows through, finely. It is heavy as soon as one of the two faces that meet there comes round.
    for (const { from, to, between } of edges) {
      const round = ease(Math.max(looks[between[0]]![2], looks[between[1]]![2]), -0.3, 0);
      pen.ink((on) => poly(on, [places[from]!, places[to]!], false), {
        weight: mix(0.5, 1.05, round),
        strength: mix(0.45, 1, round),
        ink: 'maths',
      });
    }
  });
}

/** A face, the darker the less of the light from above on the left falls on it. */
function side(pen: Pen, corners: readonly Dot[], dark: number): void {
  const shape = (to: Parameters<typeof poly>[0]): void => poly(to, corners);
  pen.clear(shape);
  pen.wash(shape, 'maths', { shift: 0, strength: clamp(0.55 + 0.4 * dark, 0.25, 1) });
  // its lines come in finer than a hair, and they are never half there
  const lines = ease(dark, 0.3, 1.2);
  if (lines > 0) pen.hatch(shape, { angle: 0.9, gap: 0.04, weight: 0.5 * lines, ink: 'maths' });
}

interface Edge {
  readonly from: number;
  readonly to: number;
  /** The two faces that meet there. */
  readonly between: readonly [number, number];
}

/** Three golden rectangles stand through each other at right angles, and their twelve corners are its corners. */
const solid = once(() => {
  const golden = (1 + Math.sqrt(5)) / 2;
  const far = Math.hypot(1, golden);
  const corners: Point[] = [];
  for (const short of [-1 / far, 1 / far]) {
    for (const long of [-golden / far, golden / far]) {
      corners.push([0, short, long], [short, long, 0], [long, 0, short]);
    }
  }
  const joined = (i: number, j: number): boolean => {
    const [a, b] = [corners[i]!, corners[j]!];
    return Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2 / far) < 1e-6;
  };
  const faces: (readonly [number, number, number])[] = [];
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      for (let k = j + 1; k < 12; k++) {
        if (joined(i, j) && joined(j, k) && joined(k, i)) faces.push([i, j, k]);
      }
    }
  }
  const edges: Edge[] = [];
  for (let from = 0; from < 12; from++) {
    for (let to = from + 1; to < 12; to++) {
      if (!joined(from, to)) continue;
      const [a, b] = faces.flatMap((face, i) => (face.includes(from) && face.includes(to) ? [i] : []));
      edges.push({ from, to, between: [a!, b!] });
    }
  }
  return { corners, faces, edges };
});
