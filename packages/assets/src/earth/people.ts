import {
  type Ago,
  clamp,
  DEGREE,
  ease,
  fromYear,
  type Globe,
  type Pen,
  partLog,
  TAU,
  towards,
} from '@hkp/engine';
import { lit } from '../_shared/light.ts';
import { cities } from './cities.ts';

/** The towns of today, and when each of them is first seen as a light in the dark. The first come first. */
export interface Lights {
  readonly count: number;
  /** x, y and z of each. */
  readonly points: Float32Array;
  /** How large the town is, from 1 to 4. */
  readonly sizes: Uint8Array;
  readonly from: Float32Array;
}

export function readLights(raw: unknown): Lights {
  const file = raw as { readonly format: string; readonly step: number; readonly lights: readonly number[] };
  if (file?.format !== 'lights@1')
    throw new Error(`This is ${file?.format ?? 'no known format'}, and not lights@1.`);
  const { lights, step } = file;
  const count = lights.length / 4;
  const points = new Float32Array(count * 3);
  const sizes = new Uint8Array(count);
  const from = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    points.set(towards(lights[i * 4]! * step * DEGREE, lights[i * 4 + 1]! * step * DEGREE), i * 3);
    sizes[i] = lights[i * 4 + 2]!;
    from[i] = fromYear(lights[i * 4 + 3]!);
  }
  return { count, points, sizes, from };
}

/**
 * How dark it is at the place the globe was last asked about, from 0 to 1. It begins where the engraving begins to be dark, a little
 * before the sun has set.
 */
const night = (globe: Globe): number =>
  // the page has y down and the light has it up
  clamp((0.2 - lit(globe.x / globe.size, -globe.y / globe.size, globe.z)) / 0.24) * clamp(globe.z * 6);

/** From this height on a town of each size has a light of its own: only the largest on a small globe, and all of them on a large one. */
const SEEN = [0, 560, 300, 130, 60] as const;

/** The lights of towns on the side of the Earth that is dark: little gaps of bare paper in the engraving, or chalk on the board. */
export function drawLights(pen: Pen, globe: Globe, lights: Lights, ago: Ago): void {
  // a flat map has no side that is dark
  const round = ease(globe.round, 0.8, 1);
  if (round <= 0 || ago > lights.from[0]!) return;
  const { board, line, paper } = pen.inks;
  const large = 0.75 + 0.35 * partLog(pen.px, 200, 900);
  const dots = (more: number) => (to: { moveTo(x: number, y: number): void; arc: CanvasPath['arc'] }) => {
    for (let i = 0; i < lights.count && lights.from[i]! >= ago; i++) {
      const size = lights.sizes[i]!;
      const seen = partLog(pen.px, SEEN[size]!, SEEN[size]! * 1.5);
      if (seen <= 0 || !globe.see(lights.points, i * 3)) continue;
      const dark = night(globe);
      if (dark <= 0) continue;
      const come = ease(lights.from[i]! - ago, 0, 12);
      const radius = (0.55 + 0.24 * size) * large * seen * dark * come * round;
      if (radius < 0.12) continue;
      const far = (radius + more * Math.min(1, radius)) / pen.px;
      const { x, y } = globe;
      to.moveTo(x + far, y);
      to.arc(x, y, far, 0, TAU);
    }
  };
  // on paper each has a little more ink round it, so that it shines out from between the lines as well as from on them
  if (!board) pen.fill(dots(0.85));
  pen.fill(dots(0), board ? line.ink : paper);
}

/** The large cities of each age, as the small rings that a map has for them. */
export function drawCities(pen: Pen, globe: Globe, ago: Ago, lit: number): void {
  if (ago > cities[0]!.from) return;
  const { inks, px } = pen;
  const large = partLog(px, 90, 260);
  if (large <= 0) return;
  const radius = (1.5 + 1.5 * partLog(px, 260, 1200)) * large;
  const round = clamp(globe.round);
  const each = (far: number) => (to: { moveTo(x: number, y: number): void; arc: CanvasPath['arc'] }) => {
    for (const { at, from, to: until } of cities) {
      if (ago > from) break;
      // a city takes its time to grow, and is left in less
      const life = from - until;
      const much =
        ease(from - ago, 0, Math.min(220, life * 0.4)) *
        (until > 0 ? ease(ago - until, 0, Math.min(90, life * 0.3)) : 1);
      if (much <= 0 || !globe.see(at)) continue;
      const near = round < 1 ? 1 : clamp(globe.z * 8);
      // in the dark its lamps are seen instead, once it has them
      const size = far * much * near * (1 - night(globe) * round * lit);
      if (size * px < 0.2) continue;
      const { x, y } = globe;
      to.moveTo(x + size, y);
      to.arc(x, y, size, 0, TAU);
    }
  };
  pen.fill(each((radius + 0.9) / px), inks.paper);
  pen.fill(each(radius / px), inks.line.mind);
  const middle = radius - 1.5;
  if (middle > 0.4) pen.fill(each(middle / px), inks.paper);
}
