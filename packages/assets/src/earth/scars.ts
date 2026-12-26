import {
  clamp,
  cross,
  dot,
  ease,
  type Globe,
  once,
  type Pen,
  seeded,
  towards,
  unit,
  type Vec,
} from '@hkp/engine';
import { Craters } from '../_shared/craters.ts';
import { drownedAt } from './flood.ts';
import { AT, Strike } from './strike.ts';

/** How many places of the young Earth are marked by something that fell on it. Which ones they were is not known. */
const COUNT = 210;

interface Scars {
  readonly craters: Craters;
  /** When each of them is made, from 0 to 1. The large ones are made at any time, as the small ones are. */
  readonly turns: readonly number[];
  /** The share of the globe that the first sea covers when it reaches each of them. */
  readonly drowned: readonly number[];
}

const scars = once((): Scars => {
  const chance = seeded(530);
  const kept: { middle: Vec; reach: number }[] = [];
  for (let tries = 0; kept.length < COUNT && tries < 4000; tries++) {
    const reach = 0.014 + 0.125 * (1 - tries / 4000) ** 5 * chance() ** 1.6;
    const middle = towards(chance() * 2 * Math.PI, Math.asin(2 * chance() - 1));
    // one may lie inside another or beside it, and none has its rim across the rim of another
    const clear = kept.every((other) => {
      const away = Math.acos(clamp(dot(middle, other.middle), -1, 1));
      return away > 1.12 * (reach + other.reach) || away < 0.8 * (other.reach - reach);
    });
    if (clear) kept.push({ middle, reach });
  }
  const list = new Float32Array(kept.flatMap(({ middle, reach }) => [...middle, reach]));
  return {
    craters: new Craters(list),
    turns: kept.map(() => chance()),
    drowned: kept.map(({ middle, reach }) => lowest(middle, reach)),
  };
});

/** When the sea first comes over the rim of a crater or into the middle of it. */
function lowest(middle: Vec, reach: number): number {
  const side = unit(cross(middle, Math.abs(middle[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const up = cross(middle, side);
  let least = drownedAt(...middle);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI;
    const [c, s, d] = [Math.cos(a) * Math.sin(reach), Math.sin(a) * Math.sin(reach), Math.cos(reach)];
    const at = (k: 0 | 1 | 2): number => middle[k] * d + side[k] * c + up[k] * s;
    least = Math.min(least, drownedAt(at(0), at(1), at(2)));
  }
  return least;
}

/** The marks on the Earth while it gathers. When it is struck and melts they are gone. */
export function drawFirstScars(pen: Pen, globe: Globe, gathered: number, strike: number): void {
  const { craters, turns } = scars();
  const { list } = craters;
  const m = globe.eye;
  const melted = strike > 0 ? Strike.melted(strike) : 0;
  craters.draw(pen, globe, m, (i) => {
    const much = ease(gathered, 0.18 + 0.74 * turns[i]!, 0.24 + 0.74 * turns[i]!);
    if (melted <= 0 || much <= 0) return much;
    const [a, b, c] = [list[i * 4]!, list[i * 4 + 1]!, list[i * 4 + 2]!];
    const near =
      AT[0] * (m[0]! * a + m[1]! * b + m[2]! * c) +
      AT[1] * (m[3]! * a + m[4]! * b + m[5]! * c) +
      AT[2] * (m[6]! * a + m[7]! * b + m[8]! * c);
    return much * clamp((Math.acos(clamp(near, -1, 1)) - melted) / 0.3 - 0.6);
  });
}

/** The marks on the first crust. `fallen` is how many of them have been made, and `flood` how much of the globe the sea covers. */
export function drawLaterScars(pen: Pen, globe: Globe, fallen: number, flood: number): void {
  const { craters, turns, drowned } = scars();
  craters.draw(pen, globe, globe.eye, (i) => {
    const turn = turns[(i * 7 + 3) % turns.length]!;
    return ease(fallen, turn * 0.9, turn * 0.9 + 0.1) * (1 - ease(flood, drowned[i]! - 0.07, drowned[i]!));
  });
}
