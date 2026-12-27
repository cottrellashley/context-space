import { EARTH, SIDE } from './cells.ts';
import { mix, seedOf, share } from './chance.ts';
import type { Kind, Nature, Patch, Setting, Streets } from './rules.ts';

/** A tile has room for so many things along each side, and is drawn so many pixels wide at the most. */
export const [ROOM, TILE] = [3, 192];
/** A view that is told as so many metres across is as many pixels wide. */
const PAGE = 1000;

/** The level of the squares that a view of so many metres to a pixel is made of. It goes up as one comes closer. */
export const levelOf = (metres: number, radius = EARTH): number =>
  Math.log2((SIDE * radius) / (TILE * metres));

/**
 * One row of a setting, ready to be sown: one kind, on one sort of patch, or all the houses that stand along its streets.
 * The ground is cut into squares that are as large as the room that each one has, so in every square there is one or none.
 */
export interface Sown {
  readonly patch: number;
  readonly salt: number;
  /** How large its squares are, as a level of the ground, and how many of them have one. */
  readonly level: number;
  readonly part: number;
  /** Which kind each one is: the first of these that a number from 0 to 1 is under. */
  readonly of: readonly { readonly kind: number; readonly upTo: number }[];
  /** The level at which it is first seen when one comes closer. */
  readonly first: number;
  /** How long one lasts, in years. */
  readonly life: number;
  readonly moves: boolean;
  readonly built: boolean;
  readonly plan: Streets | undefined;
}

const middle = (r: readonly [number, number]): number => (r[0] + r[1]) / 2;
/** Without a word about it, something is seen from as far as it is a 200th of the view. */
const acrossOf = (k: Kind): number => k.across ?? Math.max(middle(k.high), middle(k.wide)) * 200;

/** Everything that a setting has rows for. `kinds` are the names, in the order of their numbers. */
export function sownIn(nature: Nature, setting: Setting, kinds: readonly string[], radius = EARTH): Sown[] {
  const all = (SIDE * radius) ** 2 / 1e6;
  return setting.patches.flatMap((patch: Patch, n): Sown[] => {
    const rows = patch.holds.map((h) => {
      const kind = nature.kinds[h.kind];
      if (!kind) throw new Error(`${setting.id}: nobody has said what a ${h.kind} is`);
      return { ...h, is: kind, number: kinds.indexOf(h.kind) };
    });
    const housed = patch.plan ? rows.filter((r) => r.is.built) : [];
    const one = (of: typeof rows, plan?: Streets): Sown => {
      const many = of.reduce((s, r) => s + r.many, 0);
      // a square of the ground can be half as large again as another one of its level
      const level = Math.min(30, Math.max(0, Math.ceil(Math.log2(many * all * 1.3) / 2)));
      const lives = of.map((r) => (r.is.life ? middle(r.is.life) : Number.POSITIVE_INFINITY));
      let sum = 0;
      return {
        ...{ patch: n, plan, salt: seedOf(`${patch.cover} ${of.map((r) => r.kind).join()}`) },
        ...{ level, part: (many * all) / 4 ** level },
        of: of.map((r) => {
          sum += r.many / many;
          return { kind: r.number, upTo: sum };
        }),
        first: levelOf(Math.max(...of.map((r) => acrossOf(r.is))) / PAGE, radius),
        life: Math.min(...lives),
        moves: of.some((r) => !!r.is.moves),
        built: of.some((r) => !!r.is.built),
      };
    };
    return [
      ...(housed.length ? [one(housed, patch.plan)] : []),
      ...rows.filter((r) => !housed.includes(r) && r.many > 0).map((r) => one([r])),
    ];
  });
}

/** Something in one square: when it came and went, and the number that everything else about it is taken from. */
export interface Lived {
  readonly seed: number;
  readonly from: number;
  readonly to: number;
}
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
    const begins = (k - off + 0.12 * share(seed, 2)) * life;
    const ends = (k + 1 - off - 0.12 * share(seed, 3)) * life;
    if (begins <= to && ends >= from) out.push({ seed, from: begins, to: ends });
  }
  return out;
}

/** The same numbers name a square, and say which of the four in it stands for all of it when it is seen from further off. */
export const pick = (i: number, j: number, side: number, level: number, salt: number): number =>
  mix(i, j, side * 32 + level, salt) & 3;
