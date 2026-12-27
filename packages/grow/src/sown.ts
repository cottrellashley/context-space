import { EARTH, SIDE } from './cells.ts';
import { mix, seedOf, share } from './chance.ts';
import type { Kind, Nature, Patch, Setting, Streets } from './rules.ts';
import { placesIn } from './streets.ts';

/** A tile has 2 to the power of `ROOM` squares along each side, and is drawn at most so many pixels wide. */
export const [ROOM, TILE] = [4, 384];
/** A view that is told as so many metres across is as many pixels wide. */
const PAGE = 1000;
/** So much of the time there is something where there can be. Then it is gone, and the next one has not come yet. */
const THERE = 0.88;
/** A house that is at least so wide on average, and of which there are no more than so many on a square kilometre, is a great one. */
const [GREAT, FEW] = [15, 40];
/** In a view that is wider than this, in metres, a town is only its houses. */
const SEEN = 1e4;
/** So many squares a town has on a square kilometre, if nothing else is said, and at most so much of it is open in all. */
const [SQUARES, MOST] = [8, 0.25];

/** Where the squares of a town are: the places in its plan that have no houses. */
export interface Opened {
  /** What a place is told by. It is the same for the same plan, so a square stays where it is from one age to the next. */
  readonly salt: number;
  /** The part of all places that are open, and the part of all that have a great building at one side. */
  readonly part: number;
  readonly great: number;
}

/** The level of the squares that a view of so many metres to a pixel is made of. It goes up as one comes closer. */
export const levelOf = (metres: number, radius = EARTH): number =>
  Math.log2((SIDE * radius) / (TILE * metres));

/**
 * One row of a setting, ready to be sown: one kind, on one sort of patch, or all the houses that stand along its streets.
 * The ground is cut into squares that are as large as the room that each one has, so in every square there is one or none.
 */
export interface Sown {
  readonly patch: number;
  /** The same for the same kind on the same sort of ground, whatever setting it is in. */
  readonly salt: number;
  /** How large its squares are, as a level of the ground, and how many of them have one. */
  readonly level: number;
  readonly part: number;
  /** Where few of the squares have one, a larger square looks through so many levels below it for one to stand for it. */
  readonly deep: number;
  /** Which kind each one is: the first of these that a number from 0 to 1 is under. */
  readonly of: readonly { readonly kind: number; readonly upTo: number }[];
  /** The level at which it is first seen when one comes closer. */
  readonly first: number;
  /** How long one lasts, in years. */
  readonly life: number;
  readonly moves: boolean;
  readonly built: boolean;
  readonly plan: Streets | undefined;
  /** The squares, if it is in a town. */
  readonly open: Opened | undefined;
  /** Whether each of them has a square for itself. */
  readonly great: boolean;
  /** The years in which there were any at all. */
  readonly since: number;
  readonly until: number;
}

const middle = (r: readonly [number, number]): number => (r[0] + r[1]) / 2;
/** Without a word about it, something is seen from as far as it is a 200th of the view. */
const acrossOf = (k: Kind): number => k.across ?? Math.max(middle(k.high), middle(k.wide)) * 200;

/** Everything that the settings have rows for. */
export class Sowing {
  readonly #nature: Nature;
  readonly #names: readonly string[];
  readonly #radius: number;
  readonly #rows = new Map<Setting, readonly Sown[]>();
  readonly #finest = new Map<number, number>();

  /** `names` are those of the kinds, in the order of their numbers. */
  constructor(nature: Nature, names: readonly string[], radius = EARTH) {
    [this.#nature, this.#names, this.#radius] = [nature, names, radius];
    const all = nature.settings.map((s) => [s, rowsOf(nature, s, names, radius)] as const);
    for (const { salt, level } of all.flatMap(([, rows]) => rows))
      this.#finest.set(salt, Math.max(this.#finest.get(salt) ?? 0, level));
    for (const [s, rows] of all) this.#rows.set(s, rows.map(this.#even));
  }
  /** The rows of a setting. One that is made late gets the very same rows, whichever came before it. */
  of(setting: Setting): readonly Sown[] {
    let own = this.#rows.get(setting);
    if (!own) {
      own = rowsOf(this.#nature, setting, this.#names, this.#radius).map(this.#even);
      this.#rows.set(setting, own);
    }
    return own;
  }
  /**
   * Where the same trees go on standing from one setting to the next, their squares have to be as large in both. So they are as
   * large as the smallest ones that any setting has for them. For what is only in late settings nobody knows those, and there
   * the squares go in steps of two levels, so that much the same number comes out as the same.
   */
  readonly #even = (r: Sown): Sown => {
    const finest = this.#finest.get(r.salt) ?? 2 * Math.ceil(r.level / 2);
    const level = finest >= r.level && finest - r.level <= 2 ? finest : r.level;
    const part = r.part / 4 ** (level - r.level);
    return { ...r, level, part, deep: part > 0.2 ? 0 : part > 0.05 ? 1 : 2 };
  };
}

function rowsOf(nature: Nature, setting: Setting, kinds: readonly string[], radius: number): Sown[] {
  /** The whole ground, in square kilometres. */
  const ground = (SIDE * radius) ** 2 / 1e6;
  return setting.patches.flatMap((patch: Patch, n): Sown[] => {
    const rows = patch.holds.map((h) => {
      const kind = nature.kinds[h.kind];
      if (!kind) throw new Error(`${setting.id}: nobody has said what a ${h.kind} is`);
      return { ...h, is: kind, number: kinds.indexOf(h.kind) };
    });
    const housed = patch.plan ? rows.filter((r) => r.is.built) : [];
    // what is large, and of which there are few, stands on a square
    const large = housed.filter((r) => r.many > 0 && r.many <= FEW && middle(r.is.wide) >= GREAT);
    const great = large.length < housed.length ? large : [];
    const open = patch.plan && openIn(patch.plan, great);
    const across = (of: typeof rows): number => Math.max(...of.map((r) => acrossOf(r.is)));
    const one = (of: typeof rows, plan?: Streets, seen = across(of)): Sown => {
      const life = Math.min(...of.map((r) => (r.is.life ? middle(r.is.life) : Number.POSITIVE_INFINITY)));
      const total = of.reduce((s, r) => s + r.many, 0);
      const many = (total * ground) / (life === Number.POSITIVE_INFINITY ? 1 : THERE);
      // a square of the ground can be half as large again as another one of its level
      const level = Math.min(30, Math.max(0, Math.ceil(Math.log2(many * 1.3) / 2)));
      const name = `${patch.cover} ${of.map((r) => r.kind)} ${plan ? JSON.stringify(plan) : ''}`;
      let sum = 0;
      return {
        ...{ patch: n, plan, open, great: false, salt: seedOf(name) },
        ...{ level, part: many / 4 ** level, deep: 0, life },
        of: of.map((r) => {
          sum += r.many / total;
          return { kind: r.number, upTo: sum };
        }),
        first: levelOf(seen / PAGE, radius),
        since: Math.min(...of.map((r) => r.from ?? Number.NEGATIVE_INFINITY)),
        until: Math.max(...of.map((r) => r.to ?? Number.POSITIVE_INFINITY)),
        moves: of.some((r) => !!r.is.moves),
        built: of.some((r) => !!r.is.built),
      };
    };
    const small = housed.filter((r) => !great.includes(r));
    return [
      ...(small.length ? [one(small, patch.plan, across(housed))] : []),
      // these are not sown over the ground: each square has one or none
      ...(great.length
        ? [
            {
              ...one(great, patch.plan, Math.min(SEEN, across(great))),
              ...{ great: true, level: 0, part: open!.great },
            },
          ]
        : []),
      ...rows.filter((r) => !housed.includes(r) && r.many > 0).map((r) => one([r])),
    ];
  });
}

/** How much of a town is open, so that there is a square for every great building and some more. */
function openIn(plan: Streets, great: readonly { readonly many: number }[]): Opened {
  const places = placesIn(plan);
  const part = Math.min(MOST, great.reduce((s, r) => s + r.many, 0) / THERE / places);
  const more = (plan.squares ?? SQUARES) / places;
  return { salt: seedOf(`squares ${JSON.stringify(plan)}`), part: Math.min(MOST, part + more), great: part };
}

/** Something in one square: when it came and went, and the number that everything else about it is taken from. */
export interface Lived {
  readonly seed: number;
  readonly from: number;
  readonly to: number;
}
/** Whether there is ever something in a square, by its number, if so many of them have one. */
export const has = (base: number, part: number): boolean => share(base, 4) < part;
/**
 * Who and what has been in one square, one after another, from one year to another. A tree falls, and some time later there
 * is another one. So the years can run both ways, and whoever comes back finds the same tree.
 */
export function livedIn(base: number, life: number, from: number, to: number): Lived[] {
  if (life === Number.POSITIVE_INFINITY) return [{ seed: mix(base, 1), from: -Infinity, to: Infinity }];
  const off = share(base, 1);
  const out: Lived[] = [];
  const last = Math.floor(to / life + off);
  for (let k = Math.floor(from / life + off); k <= last && out.length < 8; k++) {
    const seed = mix(base, k, k / 2 ** 32);
    const begins = (k - off + (1 - THERE) * share(seed, 2)) * life;
    const ends = (k + 1 - off - (1 - THERE) * share(seed, 3)) * life;
    if (begins <= to && ends >= from) out.push({ seed, from: begins, to: ends });
  }
  return out;
}

/** The same numbers name a square, and say which of the four in it stands for all of it when it is seen from further off. */
export const pick = (i: number, j: number, side: number, level: number, salt: number): number =>
  mix(i, j, side * 32 + level, salt) & 3;
