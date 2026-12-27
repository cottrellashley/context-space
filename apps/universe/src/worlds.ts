import type { Vec } from '@hkp/solid';
import { earlier, stagesOf } from './kin.ts';
import type { Span } from './pace.ts';
import type { PlaceId } from './places.ts';

/** The planets and the Moon, whose words and whose pace come from their sourced histories in `packages/chosen`. */
export const WORLDS = [
  'mercury',
  'venus',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'exoplanet',
] as const satisfies readonly PlaceId[];
export type WorldId = (typeof WORLDS)[number];
export const isWorld = (id: string): id is WorldId => (WORLDS as readonly string[]).includes(id);

/**
 * How fast time goes through each stage, so that it takes as long to watch as it deserves. It ends today, because
 * nothing that is still to come to these places is drawn yet.
 */
export function storySpans(id: WorldId): readonly Span[] {
  const by = earlier(id);
  const past = stagesOf(id).filter((s) => s.at > by);
  return past.map((s, i) => {
    const to = past[i + 1]?.at ?? by;
    // between deep time and the days of people nothing happens, so time comes across it quickly
    return { from: s.at, to, speed: (s.at - to) / s.watch, ...(s.at < 1e3 && { ease: 1.8 }) };
  });
}
export const storySay = (id: WorldId, ago: number): string =>
  stagesOf(id).findLast((s) => s.at >= ago)?.say ?? '';

const TAU = Math.PI * 2;
/** The rings: from how near to how far out, in the radius of the planet, how many lines, and how dark. */
const RINGS: Partial<Record<WorldId, readonly (readonly [number, number, number, number])[]>> = {
  // the pale inner ring, the bright one, the dark gap that Cassini saw, and the outer ring with its own thin gap
  saturn: [
    [1.24, 1.5, 7, 0.3],
    [1.53, 1.94, 17, 0.85],
    [2.03, 2.2, 7, 0.6],
    [2.225, 2.265, 2, 0.6],
  ],
  uranus: [
    [1.64, 1.75, 3, 0.3],
    [2.0, 2.0, 1, 0.6],
  ],
};
const STEPS = 120;
/**
 * The rings of a planet as lines, in its own radius. What lies behind it comes first, so that it can be drawn between the
 * two. `eye` and `light` are measured in the frame of the planet.
 */
export function rings(id: WorldId, eye: Vec, light: Vec): readonly [Float32Array, Float32Array] | undefined {
  const all = RINGS[id];
  if (!all) return undefined;
  const parts: [number[], number[]] = [[], []];
  for (const [near, far, n, k] of all)
    for (let i = 0; i < n; i++) {
      const r = n > 1 ? near + ((far - near) * i) / (n - 1) : near;
      for (let j = 0; j < STEPS; j++) {
        const a = ((j + (i % 2) / 2) / STEPS) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        // where the planet's shadow falls the lines are lost
        const on = (c * light[0] - s * light[2]) * r;
        const dim = on < 0 && r * r - on * on < 1 ? 0.12 : 1;
        parts[c * eye[0] - s * eye[2] > 0 ? 1 : 0].push(
          ...[c * r, 0, -s * r, -s, 0, -c],
          ...[(r * TAU) / STEPS / 2, 1, k * dim, -1],
        );
      }
    }
  return [new Float32Array(parts[0]), new Float32Array(parts[1])];
}
