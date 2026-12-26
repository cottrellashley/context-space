import { type Ago, clamp, dot, ease, mix, partLog, seeded, TAU, type Vec } from '@hkp/engine';
import { Craters as Drawn } from '../_shared/craters.ts';
import { type Compass, compass } from '../_shared/streak.ts';
import type { Basin, Craters } from './data.ts';

/** How long a basin takes to open here. In truth it took an hour. In years. */
export const OPENS = 1.4e7;
/** The rays of a crater darken until nothing is left of them. Over these many years. */
const FADES = [9e8, 1.7e9] as const;

/**
 * How much is left of the rims of the oldest basins. There is next to nothing to be seen of the greatest one, and what was left of
 * Serenity was broken up when Imbrium opened beside it.
 */
const WORN: Readonly<Record<string, number>> = { 'South Pole-Aitken': 0.16, Nectaris: 0.34, Serenitatis: 0 };

/** One bright ray, or a piece of one. */
export interface Ray {
  readonly way: number;
  readonly from: number;
  readonly end: number;
  readonly wide: number;
  /** From 0 for those that are drawn on the smallest Moon to 1. */
  readonly fine: number;
}

/** A crater with its rays. */
export interface Star {
  readonly from: Compass;
  readonly at: Ago;
  readonly takes: number;
  readonly rays: readonly Ray[];
}

/** A crater that is gone: the lava went over it, or a basin opened where it was. */
interface Lost {
  readonly middle: Vec;
  readonly reach: number;
  readonly at: Ago;
  /** The basin that wiped it away, and how far it was from the middle of that. */
  readonly basin?: Basin;
  readonly away?: number;
}

/** Everything that has left a mark on the Moon, and when. */
export class Marks {
  readonly craters: Drawn;
  /** Those that are gone. They have to be drawn under the lava. */
  readonly lost: Drawn;
  readonly rims: Drawn;
  readonly stars: readonly Star[];
  readonly basins: readonly Basin[];
  readonly #lost: readonly Lost[];
  /** The basin that each of the rims belongs to, and how much later it rises than the first. */
  readonly #ofRim: readonly { readonly basin: Basin; readonly later: number }[];
  readonly #ages: Float64Array;
  readonly #takes: Float64Array;
  /** Less than 1 for those that are drawn on a smaller Moon than others of their size. */
  readonly #ahead: Float32Array;

  constructor({ list, onSea, rayed, buried }: Craters, basins: readonly Basin[]) {
    const chance = seeded(1610);
    this.basins = basins;
    this.craters = new Drawn(list);
    const count = list.length / 4;
    this.#ages = new Float64Array(count);
    this.#ahead = new Float32Array(count).fill(1);
    for (let i = 0; i < count; i++) {
      // Most of them have no date. Those on the plains came after the lava, but for the largest, whose rims stand out of it. The
      // others are as old as the crust, or nearly.
      const later = onSea[i] === 1 && list[i * 4 + 3]! < 0.0175;
      const age = later ? mix(3.2e9, 2e8, chance()) : mix(4.425e9, 3.58e9, chance() ** 1.4);
      this.#ages[i] = after(basins, middleOf(list, i), age, chance());
      if (later) this.#ahead[i] = 0.72;
    }
    for (const { which, at } of rayed) {
      this.#ages[which] = at ?? mix(3e8, 8e8, chance());
      this.#ahead[which] = 0.3;
    }
    this.#takes = this.#ages.map((age) => Math.min(3e7, age * 0.14));
    this.stars = rayed.map(
      ({ which, rays, ways }): Star => ({
        from: compass(middleOf(list, which)),
        at: this.#ages[which]!,
        takes: this.#takes[which]!,
        rays: raysOf(chance, list[which * 4 + 3]!, rays, ways),
      }),
    );
    this.#lost = [
      ...Array.from({ length: buried.length / 4 }, (_, i): Lost => {
        const middle = middleOf(buried, i);
        const at = after(basins, middle, mix(4.42e9, 3.95e9, chance()), chance());
        return { middle, reach: buried[i * 4 + 3]!, at };
      }),
      ...basins.flatMap((basin) => wiped(chance, basin)),
    ];
    this.lost = drawn(this.#lost);
    const rims = basins.flatMap((basin) => {
      const { middle, reach } = basin;
      const rim = { basin, middle, reach, later: 0 };
      // a second ring stands inside it, about half as wide (Neumann and others, 2015)
      return reach > 0.2 && reach < 0.6 ? [rim, { ...rim, reach: reach * 0.52, later: 0.3 }] : [rim];
    });
    this.#ofRim = rims;
    this.rims = drawn(rims);
  }

  /** How wide each crater has become, for a Moon that is `px` tall. The smaller it is the fewer of them are drawn. */
  wide(ago: Ago, px: number): (i: number) => number {
    const least = leastOf(px);
    const { list } = this.craters;
    return (i) => {
      const age = this.#ages[i]!;
      if (age <= ago) return 0;
      const wide = (list[i * 4 + 3]! * px) / 2 / (least * this.#ahead[i]!);
      return wide < 0.8 ? 0 : ease(wide, 0.8, 1.2) * ease(age - ago, 0, this.#takes[i]!);
    };
  }

  /** How sharp each crater still is. What falls later wears them down. */
  fresh(ago: Ago): (i: number) => number {
    return (i) => 1 - 0.4 * clamp((this.#ages[i]! - ago) / 3.6e9);
  }

  wideLost(ago: Ago, px: number): (i: number) => number {
    const least = leastOf(px);
    return (i) => {
      const { at, reach, basin, away = 0 } = this.#lost[i]!;
      if (at <= ago) return 0;
      const left = basin ? clamp((away - 0.4 * reach - opened(basin, ago)) / reach) : 1;
      return left * ease((reach * px) / 2 / least, 0.8, 1.2) * ease(at - ago, 0, 3e7);
    };
  }

  wideRim(ago: Ago): (i: number) => number {
    return (i) => {
      const { basin, later } = this.#ofRim[i]!;
      return ease((basin.at - ago) / OPENS, later, 0.5 + later);
    };
  }

  freshRim(ago: Ago): (i: number) => number {
    return (i) => {
      const { basin, later } = this.#ofRim[i]!;
      return mix(1, WORN[basin.name] ?? 0.62, clamp((basin.at - ago) / 2.5e8)) * (later ? 0.75 : 1);
    };
  }
}

/** How far out the rim of a basin has come, as an angle. */
const opened = (basin: Basin, ago: Ago): number => basin.reach * ease((basin.at - ago) / OPENS, 0, 0.5);

const middleOf = (list: ArrayLike<number>, i: number): Vec => [
  list[i * 4]!,
  list[i * 4 + 1]!,
  list[i * 4 + 2]!,
];

const drawn = (all: readonly { readonly middle: Vec; readonly reach: number }[]): Drawn =>
  new Drawn(Float32Array.from(all.flatMap(({ middle, reach }) => [...middle, reach])));

/** Craters that were there before a basin opened over them. There must have been some, and which they were nobody can know. */
function wiped(chance: () => number, basin: Basin): Lost[] {
  const { north, east, middle } = compass(basin.middle);
  const count = Math.round(260 * (1 - Math.cos(basin.reach)));
  const found: Lost[] = [];
  for (let tries = 0; found.length < count && tries < count * 20; tries++) {
    const reach = 0.011 + 0.03 * chance() ** 2;
    const away = basin.reach * 0.97 * Math.sqrt(chance());
    const way = chance() * TAU;
    const [p, q] = [Math.sin(away), Math.cos(away)];
    const at = (k: 0 | 1 | 2): number =>
      middle[k] * q + (north[k] * Math.cos(way) + east[k] * Math.sin(way)) * p;
    const place: Vec = [at(0), at(1), at(2)];
    const clear = found.every((other) => dot(place, other.middle) < Math.cos(1.1 * (reach + other.reach)));
    if (clear) {
      found.push({ middle: place, reach, away, basin, at: mix(4.42e9, basin.at + 3e7, chance()) });
    }
  }
  return found;
}

/** The smallest crater that is drawn on a Moon of a height, from its middle to its rim, in pixels. */
const leastOf = (px: number): number => mix(1.25, 4, partLog(px, 60, 2000));

/** No crater within a basin is older than the basin, which wiped away what was there. */
function after(basins: readonly Basin[], middle: Vec, age: Ago, chance: number): Ago {
  let young = age;
  for (const basin of basins) {
    if (dot(middle, basin.middle) > Math.cos(basin.reach * 1.08))
      young = Math.min(young, basin.at - OPENS - 1.5e8 * chance);
  }
  return young;
}

/** The rays of one crater: a few long ones and many short ones, each in one piece or in two. */
function raysOf(
  chance: () => number,
  rim: number,
  far: number,
  ways: readonly (readonly [from: number, to: number])[],
): Ray[] {
  const round = ways.reduce((sum, [a, b]) => sum + b - a, 0);
  const count = Math.round(26 * (far / 0.4) ** 0.5 * (round / 6) + 14);
  const rays: Ray[] = [];
  for (let i = 0; i < count; i++) {
    let along = ((i + chance() * 0.9) / count) * round;
    let way = 0;
    for (const [a, b] of ways) {
      if (along <= b - a) {
        way = a + along;
        break;
      }
      along -= b - a;
    }
    const long = i % 6 === 0 ? mix(0.72, 1, chance()) : 0.14 + 0.5 * chance() ** 1.5;
    const from = rim * mix(1.15, 1.7, chance());
    const end = Math.max(rim * 2, far * long);
    const wide = mix(0.0032, 0.0068, chance()) * (far / 0.5) ** 0.4;
    const fine = i % 6 === 0 ? 0.3 * chance() : chance();
    if (long > 0.4 && chance() < 0.65) {
      // it stops, and goes on further out
      const gap = mix(from, end, mix(0.3, 0.6, chance()));
      rays.push({ way, from, end: gap, wide, fine });
      rays.push({
        way: way + 0.03 * (chance() - 0.5),
        from: gap + 0.1 * (end - from),
        end,
        wide: wide * 0.8,
        fine,
      });
    } else rays.push({ way, from, end, wide, fine });
  }
  return rays;
}

/** How much is left of the rays of a crater that was made so long ago. */
export const bright = (years: number): number => 1 - ease(years, ...FADES);
