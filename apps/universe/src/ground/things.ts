import { type Hue, SHADES } from '@hkp/depths';
import { grown, seenFrom, type Tile } from '@hkp/grow';
import { aboutZ, after, type Mat, type Shape, type Vec } from '@hkp/solid';
import { creatureOf, flierOf } from './creatures.ts';
import { type Crowd, type Crowds, EACH, type Manner, type Reach, reachOf, type Steps } from './crowds.ts';
import { beastOf, type Drawing } from './fauna.ts';
import { personOf, shadeOf } from './folk.ts';
import { built, type Form, forms } from './houses.ts';
import { house, type Model, models } from './models.ts';
import type { Found, Look } from './nature.ts';
import { chance } from './setting.ts';
import { vehicleOf } from './vehicles.ts';

const EARTH = 6.371e6;
type Inks = Readonly<Record<string, Vec>>;
type Three = [number, number, number];
export const blend = (a: Vec, b: Vec, u: number): Vec => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
export const tint = (hex: string): Vec =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Vec;

// ---- people and animals
export const shadeFor = (kind: string, seed: number): number => shadeOf(kind, chance(seed, 8, 7));
/**
 * How one of them walks and which shade its skin has, in one number from 0 to 1. For people it is the shade, and by how much it is
 * over that is the walk.
 */
export function gaitOf(look: Look, kind: string, seed: number, by: number): number {
  return look.shape === 'person' ? (shadeFor(kind, seed) + by * 0.98 + 0.01) / SHADES.length : by;
}
/** The colour of one of them: what a person wears, or the coat of an animal. */
export const colourOf = ({ colour, colours }: Look, seed: number): string =>
  colours[Math.floor(chance(seed, 9, 7) * colours.length)] ?? colour;
/** The colour that one meets who goes into somebody: the skin of a person, or the coat of an animal. */
export const hueOf = (look: Look, kind: string, seed: number): Hue =>
  look.shape === 'person' ? SHADES[shadeFor(kind, seed)]! : (colourOf(look, seed) as Hue);
/** What one of a kind looks like, from close by and from further off. */
export function drawingOf(look: Look, kind: string, seed: number): Drawing {
  if (look.shape === 'person') return personOf(kind, formOf(look, seed));
  if (look.shape === 'beast') return beastOf(kind);
  return look.shape === 'flier' ? flierOf(kind, look.ratio) : creatureOf(kind, look.ratio);
}
const formOf = (look: Look, seed: number): 0 | 1 =>
  look.shape === 'person' && chance(seed, 3, 9) >= 0.5 ? 1 : 0;
const GOES: ReadonlySet<string> = new Set(['person', 'beast', 'creature', 'flier']);
/** So high over the ground one flies, in metres, and never higher than the second. */
const [LOW, HIGH] = [4, 13];
export const aloft = (look: Look, seed: number): number =>
  look.shape === 'flier' ? LOW + (HIGH - LOW) * chance(seed, 12, 7) : 0;

/** The two sides of a tile's net that meet in its first point, and the size of what they span. */
function sidesOf({ n, at }: Tile['ground']): readonly [number, number, number, number, number] {
  const last = (n - 1) * 3;
  const low = (n - 1) * n * 3;
  const [ux, uy] = [at[last]! - at[0]!, at[last + 1]! - at[1]!];
  const [vx, vy] = [at[low]! - at[0]!, at[low + 1]! - at[1]!];
  return [ux, uy, vx, vy, ux * vy - uy * vx];
}
/** The point of a tile's net that is nearest to a spot, and how far off that is, squared. */
export function pointAt({ ground }: Tile, x: number, y: number): readonly [k: number, off: number] {
  const { n, at } = ground;
  const [ux, uy, vx, vy, size] = sidesOf(ground);
  const [dx, dy] = [x - at[0]!, y - at[1]!];
  const inside = (v: number): number => Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));
  let [i, j] = [inside((ux * dy - uy * dx) / size), inside((dx * vy - dy * vx) / size)];
  const off = (k: number): number => (at[k * 3]! - x) ** 2 + (at[k * 3 + 1]! - y) ** 2;
  let least = off(i * n + j);
  // the net of a large tile is bent a little, so the last steps are found by looking about
  for (let more = true; more; ) {
    more = false;
    const [ci, cj] = [i, j];
    for (let a = Math.max(0, ci - 1); a <= Math.min(n - 1, ci + 1); a++)
      for (let b = Math.max(0, cj - 1); b <= Math.min(n - 1, cj + 1); b++) {
        const d = off(a * n + b);
        if (d < least) [least, i, j, more] = [d, a, b, true];
      }
  }
  return [i * n + j, least];
}

/** How the ground leans at a spot of a tile: how much it goes up for each metre east, and for each metre south. */
export function slopeOf(tile: Tile, x: number, y: number): readonly [number, number] {
  const { n, at } = tile.ground;
  const [ux, uy, vx, vy, size] = sidesOf(tile.ground);
  const [dx, dy] = [x - at[0]!, y - at[1]!];
  const j = Math.min(n - 2, Math.max(1, Math.round(((dx * vy - dy * vx) / size) * (n - 1))));
  const i = Math.min(n - 2, Math.max(1, Math.round(((ux * dy - uy * dx) / size) * (n - 1))));
  const k = (i * n + j) * 3 + 2;
  const [a, b] = [at[k + 3]! - at[k - 3]!, at[k + n * 3]! - at[k - n * 3]!];
  const by = (n - 1) / 2 / size;
  return [(a * vy - b * uy) * by, -(b * ux - a * vx) * by];
}

/** One shape that belongs to a thing, in the colour that the thing has, in the other one that it has, or always in the same. */
interface Piece {
  readonly crowd: Crowd;
  readonly colour: 'own' | 'other' | Vec;
  /** It is too fine to be seen from high up. */
  readonly near?: true;
}
/** How something is drawn that is at least so many pixels large. */
interface Way {
  readonly from: number;
  readonly pieces: readonly Piece[];
}
/** All that is the same for everything of one kind. */
interface Sort {
  readonly kind: string;
  readonly goes: boolean;
  readonly house: boolean;
  /** How long it takes to grow up, in years. */
  readonly grows: number;
  /** Each form that one of them can have, and how that is drawn: the finest way first. */
  readonly forms: readonly (readonly Way[])[];
  /** What is smaller than so many pixels is left out. */
  readonly least: number;
  /** Where its middle is, how far it goes from there up and down, both against its height, and how far to the side, against its width. */
  readonly reach: Reach;
  /** So many metres more it can be from its place. */
  readonly more: number;
  /** Writes its size, its chance and its colours in a row, and says which form it has. */
  fill(seed: number, high: number, wide: number, row: Row): number;
}
interface Row {
  readonly own: Float32Array;
  /** Where its numbers begin, and where those of its other colour do. */
  k: number;
  readonly other: Float32Array;
  o: number;
}

/** The rows of all that stands on a tile. Each is only written when somebody first sees it. */
interface Stock {
  /** The highest of them, and how far any of them goes to the side, in metres. */
  readonly tall: number;
  readonly side: number;
  readonly sorts: readonly (Sort | undefined)[];
  /** The square of how far off it can be seen, against one of rank 0. */
  readonly near: Float32Array;
  readonly row: Row;
  /** 0 for what is not written yet, and otherwise one more than its form. */
  readonly made: Uint8Array;
  /** From where and in which colours the rows are told. */
  own: Mat | undefined;
  dye: number;
}
/** Where a tile lies: from its flat plane to the ways at the spot, east, up and south, and the room that it takes up in that. */
export interface Place {
  readonly own: Mat;
  readonly off: Vec;
  readonly middle: Vec;
  readonly half: Vec;
}
/** The eye, told by the same ways. */
export interface Eye {
  readonly at: Vec;
  readonly view: Mat;
  readonly lens: readonly [number, number, number, number];
  readonly focal: number;
  /** How many pixels of the screen are one of the page. */
  readonly dpr: number;
  readonly year: number;
  /** 0 near the ground, 1 from a few hundred metres up, and 2 from higher than that. */
  readonly far: 0 | 1 | 2;
  /** So near to the eye everything opens, so that the ground can be seen. */
  readonly clear: number;
  /** How far a shadow goes east and south for each metre of height, if there are any. */
  readonly shadow: readonly [number, number] | undefined;
  /** Places where a story has the ground to itself, so nothing that grew there is drawn. */
  readonly rooms?: readonly Room[];
}
export interface Room {
  readonly at: Vec;
  readonly wide: number;
}
/** A shape that has a name already and is only made when somebody sees it. */
export type Later = readonly [key: string, make: () => Shape];
/** Somebody or something that is told by itself, and not by a tile. */
export interface One {
  readonly at: Vec;
  readonly size: Vec;
  readonly turn: Vec;
  readonly colour: Vec;
  readonly lean?: readonly [number, number];
}

/**
 * Whether any of a box can be on the page. It is told by ways of its own, and `m` has those as the eye sees them. `at` is
 * where the eye is, and the box is taken for larger by `more` on all sides.
 */
export function boxed(
  m: Mat,
  at: Vec,
  { middle, half }: Pick<Place, 'middle' | 'half'>,
  [lx, ly, mx, my]: Eye['lens'],
  more = 0,
): boolean {
  const [x, y, z] = [middle[0] - at[0], middle[1] - at[1], middle[2] - at[2]];
  const [hx, hy, hz] = [half[0] + more, half[1] + more, half[2] + more];
  // how far it is inside of a side of the page, or of the plane that the eye is in
  const inside = (row: number, by: number, edge: number): boolean => {
    const a = m[row]! * by - m[6] * edge;
    const b = m[row + 1]! * by - m[7] * edge;
    const c = m[row + 2]! * by - m[8] * edge;
    return a * x + b * y + c * z > -(Math.abs(a) * hx + Math.abs(b) * hy + Math.abs(c) * hz);
  };
  return (
    inside(0, 0, 1) &&
    inside(0, lx, 1 + mx) &&
    inside(0, -lx, 1 - mx) &&
    inside(3, ly, 1 + my) &&
    inside(3, -ly, 1 - my)
  );
}

/** From so many pixels on a thing is drawn with all its leaves, and below so many more and more simply. */
const [FINE, MIDDLE, SMALL] = [110, 28, 7];
/** From so many pixels on a person or an animal has a face and fingers. */
const BODY = 60;
/** What stands about sinks in a little, so that no gap opens on a slope. */
const SUNK = 0.03;
/** The outline and the wind take a little more room than the shape itself, in pixels. */
const RIM = 3;
/** The most room that any of those takes up that go about, so that nobody has to be drawn to know who is on the page. */
export const ROOM: Readonly<Record<'person' | 'beast' | 'creature' | 'flier', Reach>> = {
  person: { middle: 0.535, up: 0.545, side: 1 },
  beast: { middle: 0.93, up: 0.96, side: 0.67 },
  creature: { middle: 1.05, up: 1.07, side: 1 },
  flier: { middle: 0, up: 0.35, side: 0.88 },
};
/**
 * Nothing is drawn smaller than this, in pixels. That is how high it is, or this part of how wide it is if that is more, or a
 * long low house would be as large as a village from far off. It is all as in the shader.
 */
const [LEAST, BROAD] = [7, 0.4];
/** What has grown up by less than this is not to be seen yet. */
const SEEN = 0.03;

/** Everything that stands on the ground: which of it is on the page, and how finely each has to be drawn. */
export class Things {
  readonly #crowds: Crowds;
  readonly #known: Found;
  readonly #sorts = new Map<string, Sort | undefined>();
  readonly #stocks = new WeakMap<Tile, Stock>();
  #inks: Inks = {};
  #dye = 0;

  constructor(crowds: Crowds, known: Found) {
    this.#crowds = crowds;
    this.#known = known;
  }
  /** The colours of the page. */
  dye(inks: Inks): void {
    const same = (['paper', 'ink', 'life', 'ochre'] as const).every(
      (k) => this.#inks[k]?.[0] === inks[k]![0],
    );
    if (same) return;
    this.#inks = inks;
    this.#sorts.clear();
    this.#dye++;
  }
  get bark(): Vec {
    return blend(this.#inks.matter!, this.#inks.ochre!, 0.4);
  }

  // ---- how each kind is drawn
  #sort(kind: string): Sort | undefined {
    if (!this.#sorts.has(kind)) {
      const look = this.#known.looks[kind];
      const { grows = 0 } = this.#known.nature.kinds[kind] ?? {};
      const own =
        look &&
        (look.shape === 'house'
          ? this.#house(kind, look)
          : GOES.has(look.shape)
            ? this.#goer(kind, look)
            : this.#plant(look));
      this.#sorts.set(kind, own && { ...own, kind, grows });
    }
    return this.#sorts.get(kind);
  }
  #crowd(shape: Shape | Later, manner: Manner, more = ''): Crowd {
    const [key, make] = 'key' in shape ? [shape.key, () => shape] : shape;
    return this.#crowds.of(`${key}${more} ${manner.kind}`, make, manner);
  }

  #house(kind: string, { colours, colour }: Look): Omit<Sort, 'kind' | 'grows'> {
    const { warm, paper, ink, hot, matter } = this.#inks as Record<string, Vec>;
    const way = built[kind];
    const all = { goes: false, house: true, least: 1.2 };
    if (way) {
      const [form, first, second] = way;
      const { walls, roof, holes, round, deep, most = 1e6 }: Form = forms[form];
      const [a, b] = [first, second].map((k) => tint(colours[k] ?? colour)) as [Vec, Vec];
      const manner: Manner = round ? { kind: 0, outline: [0.8, 0.8, 0] } : { kind: 2, outline: [1, 1, 0] };
      const pieces: Piece[] = [];
      if (walls) pieces.push({ crowd: this.#crowd(walls, manner), colour: 'own' });
      if (roof) pieces.push({ crowd: this.#crowd(roof, manner), colour: 'other' });
      if (holes)
        pieces.push({
          crowd: this.#crowd(holes, { kind: 4, outline: [0, 0, 0] }),
          ...{ colour: blend(ink!, paper!, 0.2), near: true },
        });
      const reach = reachOf([walls, roof].filter((s) => !!s));
      return {
        ...all,
        forms: [[{ from: 0, pieces }]],
        reach: { ...reach, side: reach.side * Math.max(1, deep) },
        more: 0,
        fill: (seed, high, wide, row) => {
          const age = chance(seed, 2, 7);
          const [other, by] = [age < 0.5 ? warm! : paper!, 0.08 + 0.16 * age];
          size(row, wide, high, Math.min(wide * deep, most));
          row.own[row.k + 7] = chance(seed, 1, 7);
          dyed(row.own, row.k + 9, a, other, by);
          dyed(row.other, row.o, b, other, by);
          return 0;
        },
      };
    }
    // a brick house of the middle of the 18th century
    const manner: Manner = { kind: 2, outline: [1, 1, 0] };
    const brick = blend(hot!, matter!, 0.42);
    const reach = reachOf([house.walls, house.roof]);
    return {
      ...all,
      forms: [
        [
          {
            from: 0,
            pieces: [
              { crowd: this.#crowd(house.walls, manner), colour: 'own' },
              { crowd: this.#crowd(house.roof, manner), colour: blend(matter!, ink!, 0.12) },
              {
                crowd: this.#crowd(house.holes, { kind: 4, outline: [0, 0, 0] }),
                ...{ colour: blend(ink!, paper!, 0.25), near: true },
              },
            ],
          },
        ],
      ],
      reach: { middle: reach.middle / 1.62, up: reach.up / 1.62, side: reach.side },
      more: 10 * reach.side,
      fill: (seed, high, wide, row) => {
        size(row, wide, high / 1.62, 10);
        row.own[row.k + 7] = chance(seed, 1, 7);
        dyed(row.own, row.k + 9, brick, chance(seed, 2, 7) < 0.2 ? paper! : warm!, 0.3);
        return 0;
      },
    };
  }

  #goer(kind: string, look: Look): Omit<Sort, 'kind' | 'grows'> {
    const { warm, paper } = this.#inks as Record<string, Vec>;
    const seeds = look.shape === 'person' ? [0, 1] : [0];
    const drawings = seeds.map((form) =>
      look.shape === 'person' ? personOf(kind, form as 0 | 1) : drawingOf(look, kind, 0),
    );
    const inks = new Map([look.colour, ...look.colours].map((c) => [c, tint(c)]));
    const pace = Math.max(1, Math.round((look.pace ?? 1) * 2)) / 2;
    return {
      ...{ goes: true, house: false, least: 0 },
      forms: drawings.map((d) => [
        { from: BODY, pieces: [{ crowd: this.#walker(kind, look, d, true), colour: 'own' as const }] },
        { from: 0, pieces: [{ crowd: this.#walker(kind, look, d, false), colour: 'own' as const }] },
      ]),
      reach: ROOM[look.shape as keyof typeof ROOM],
      // it goes about on a round of its own
      more: (3 + pace * 2) * 1.5 + (look.shape === 'flier' ? HIGH : 0),
      fill: (seed, high, wide, row) => {
        size(row, wide, high, wide);
        row.own[row.k + 1]! += aloft(look, seed);
        row.own[row.k + 7] = gaitOf(look, kind, seed, chance(seed, 1, 7));
        const own = inks.get(colourOf(look, seed))!;
        dyed(row.own, row.k + 9, own, chance(seed, 4, 7) < 0.3 ? warm! : paper!, 0.22);
        return formOf(look, seed);
      },
    };
  }
  #walker(kind: string, look: Look, drawing: Drawing, fine: boolean, held?: true): Crowd {
    const { pace = 1, awake = 'any' } = look;
    const steps = Math.max(1, Math.round(pace * 2));
    const wide = this.#known.nature.kinds[kind]?.wide ?? [1, 1];
    return this.#crowd(
      [`${drawing.name}${fine ? '' : '-far'}`, () => (fine ? drawing.fine : drawing.plain)],
      {
        ...{ kind: look.shape === 'person' ? 6 : 5, outline: [1, 1, 1], pace: steps / 2, awake },
        ...{ person: look.shape === 'person', ...(held && { held }) },
        ...(look.shape === 'flier' && {
          ...{ beats: flierOf(kind, look.ratio).beats, span: (wide[0] + wide[1]) / 2 },
        }),
      },
      `/${awake}${steps}${held ? '/held' : ''}`,
    );
  }

  #plant(look: Look): Omit<Sort, 'kind' | 'grows'> {
    const { life, ochre, ink, paper } = this.#inks as Record<string, Vec>;
    const list: readonly Model[] = models[look.shape as keyof typeof models];
    const cone = look.shape === 'conifer';
    const leafy = cone || look.shape === 'broadleaf';
    const { months } = look;
    // those that are in leaf in the same months change together
    const when = months ? `/${months.join()}` : '';
    const crown = (shape: Shape, outline: Manner['outline'], sway = 0): Piece => ({
      crowd: this.#crowd(shape, { kind: 1, outline, sway, ...(months && { months }) }, when),
      colour: 'own',
    });
    const forms = list.map(({ wood, green, plain, small, tiny }): readonly Way[] => {
      const pieces: Piece[] = [];
      if (wood)
        pieces.push({
          crowd: this.#crowd(wood, { kind: 0, outline: [1, 1, 1], sway: 0.2 }),
          colour: this.bark,
        });
      if (leafy) pieces.push(crown(green, [1, 1, 1], 0.35));
      else
        pieces.push({
          crowd: this.#crowd(
            green,
            { kind: 0, outline: [0, 0, 0], sway: 9, two: true, ...(months && { months }) },
            when,
          ),
          colour: 'own',
        });
      if (!plain) return [{ from: 0, pieces }];
      const thin: Manner['outline'] = [0.7, 0.7, 0.35];
      return [
        { from: FINE, pieces },
        { from: small ? MIDDLE : SMALL, pieces: [crown(plain, thin)] },
        ...(small ? [{ from: SMALL, pieces: [crown(small, thin)] }] : []),
        { from: 0, pieces: [crown(tiny ?? plain, [0, 0, 0])] },
      ];
    });
    const spread = look.shape === 'broadleaf' ? 1.2 : 1;
    const reach = reachOf(list.flatMap((m) => [m.wood, m.green, m.plain, m.tiny].filter((s) => !!s)));
    return {
      ...{ goes: false, house: false, least: 0, forms, more: 0 },
      reach: { ...reach, side: reach.side * spread },
      fill: (seed, high, wide, row) => {
        size(row, wide * spread, high, wide * spread);
        row.own[row.k + 7] = chance(seed, 1, 7);
        dyed(row.own, row.k + 9, life!, ochre!, 0.06 + 0.22 * chance(seed, 4, 7));
        // what is low is a little darker than the ground that it stands on
        if (cone) dyed(row.own, row.k + 9, undefined, ink!, 0.14);
        else dyed(row.own, row.k + 9, undefined, paper!, 0.14 * chance(seed, 5, 7));
        if (!leafy) dyed(row.own, row.k + 9, undefined, ink!, 0.24);
        return Math.floor(chance(seed, 3, 7) * list.length);
      },
    };
  }

  // ---- what stands on a tile
  #stock(tile: Tile, own: Mat): Stock {
    let stock = this.#stocks.get(tile);
    if (!stock) {
      const { runs, count, rank } = tile.things;
      const near = new Float32Array(count);
      for (let i = 0; i < count; i++) near[i] = 4 ** -rank[i]!;
      const sorts = runs.map((r) => this.#sort(r.kind));
      const { high, wide } = tile.things;
      let [tall, side] = [0, 0];
      sorts.forEach((sort, q) => {
        if (!sort) return;
        const { first, count } = runs[q]!;
        const { reach, more } = sort;
        for (let i = first; i < first + count; i++) {
          tall = Math.max(tall, (reach.middle + reach.up) * high[i]!);
          side = Math.max(side, reach.side * wide[i]! + more);
        }
      });
      stock = {
        ...{ sorts, near, made: new Uint8Array(count), own, dye: this.#dye, tall, side },
        row: {
          ...{ own: new Float32Array(count * EACH), k: 0, o: 0 },
          other: new Float32Array(sorts.some((s) => s?.house) ? count * 3 : 0),
        },
      };
      this.#stocks.set(tile, stock);
    }
    if (stock.own !== own || stock.dye !== this.#dye) {
      if (stock.dye !== this.#dye)
        stock = { ...stock, sorts: tile.things.runs.map((r) => this.#sort(r.kind)), dye: this.#dye };
      stock.own = own;
      stock.made.fill(0);
      this.#stocks.set(tile, stock);
    }
    return stock;
  }
  /** Writes the row of a thing that is seen for the first time. */
  #make(tile: Tile, { row, made }: Stock, sort: Sort, i: number, { own, off }: Place): number {
    const { at, turn, rank, seed, high, wide } = tile.things;
    const [a, b] = [at[i * 3]!, at[i * 3 + 1]!];
    const y = at[i * 3 + 2]! - (a * a + b * b) / 2 / EARTH - SUNK;
    const k = i * EACH;
    const to = row.own;
    for (let r = 0; r < 3; r++)
      to[k + r] = own[r * 3]! * a + own[r * 3 + 1]! * y - own[r * 3 + 2]! * b + off[r]!;
    to[k + 6] = turn[i]!;
    // from how near it is there: 2 and its rank
    to[k + 8] = 2 + rank[i]!;
    const lean = slopeOf(tile, a, b);
    to[k + 12] = lean[0];
    to[k + 13] = lean[1];
    row.k = k;
    row.o = i * 3;
    const form = sort.fill(seed[i]!, high[i]!, wide[i]!, row);
    made[i] = form + 1;
    return form;
  }

  /** Puts everything on a tile that is on the page, or throws a shadow on it, in the crowd that it belongs to. */
  tile(tile: Tile, place: Place, eye: Eye, chosen?: { readonly kind: string; readonly seed: number }): void {
    const { things } = tile;
    if (!things.count) return;
    const stock = this.#stock(tile, place.own);
    const { near, made, row } = stock;
    const { at, high, wide, from, to, seed, runs } = things;
    const { focal, dpr, year, far, clear, shadow } = eye;
    const { own, off } = place;
    // the eye as the tile has it, and the ways of the tile as the eye has them
    const [dx, dy, dz] = [eye.at[0] - off[0], eye.at[1] - off[1], eye.at[2] - off[2]];
    const ex = own[0] * dx + own[3] * dy + own[6] * dz;
    const ey = own[1] * dx + own[4] * dy + own[7] * dz;
    const ez = own[2] * dx + own[5] * dy + own[8] * dz;
    const m = after(eye.view, own);
    const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = m;
    const fine = 1 / focal;
    const seen = seenFrom(fine) ** 2;
    const least = LEAST * fine;
    const { middle, half } = place;
    const away = Math.hypot(ex - middle[0], ey - middle[1], ez - middle[2]) + Math.hypot(...half);
    // the square of how near anything on it can be
    const nearest =
      Math.max(0, Math.abs(ex - middle[0]) - half[0]) ** 2 +
      Math.max(0, Math.abs(ez - middle[2]) - half[2]) ** 2;
    const long_ = shadow ? Math.hypot(...shadow) * stock.tall : 0;
    const room = Math.max(stock.tall, long_) + stock.side + (least + RIM * fine) * away;
    if (!boxed(m, [ex, ey, ez], place, eye.lens, room)) return;
    // the four sides of the page
    const [lx, ly, mx, my] = eye.lens;
    const [left, right, low, top] = [1 + mx, 1 - mx, 1 + my, 1 - my];
    const [hl, hr, hb, ht] = [left, right, low, top].map((v, i) => Math.hypot(i < 2 ? lx : ly, v)) as [
      ...Three,
      number,
    ];
    const V = eye.view;
    const [sx, sz] = shadow ?? [0, 0];
    const long = Math.hypot(sx, sz) / 2;
    const px = ((V[0] * sx + V[2] * sz) / 2) * lx;
    const py = ((V[3] * sx + V[5] * sz) / 2) * ly;
    const pw = -(V[6] * sx + V[8] * sz) / 2;
    // the rooms as the tile has them
    const rooms = (eye.rooms ?? []).flatMap(({ at: p, wide: r }) => {
      const [x, y, z] = [p[0] - off[0], p[1] - off[1], p[2] - off[2]];
      const [a, c] = [own[0] * x + own[3] * y + own[6] * z, own[2] * x + own[5] * y + own[8] * z];
      return Math.hypot(a, c) < r + tile.wide ? [{ a, c, r: r * r }] : [];
    });
    for (let q = 0; q < runs.length; q++) {
      const sort = stock.sorts[q];
      if (!sort) continue;
      const { first, count, kind } = runs[q]!;
      const { grows, reach, more, least: smallest, forms } = sort;
      const held = sort.goes && chosen?.kind === kind ? chosen.seed : -1;
      for (let i = first; i < first + count; i++) {
        const limit = seen * near[i]!;
        // those that are seen from furthest off come first in a run
        if (limit < nearest) break;
        const a = at[i * 3]!;
        const b = at[i * 3 + 1]!;
        const la = a - ex;
        const lc = -b - ez;
        const flat = la * la + lc * lc;
        if (flat > limit) continue;
        if (rooms.some((o) => (a - o.a) ** 2 + (b + o.c) ** 2 < o.r)) continue;
        const lb = at[i * 3 + 2]! - (a * a + b * b) / 2 / EARTH - SUNK - ey;
        const d2 = flat + lb * lb;
        if (d2 > limit) continue;
        const part = grown(year, from[i]!, to[i]!, grows);
        if (part < SEEN) continue;
        const d = Math.sqrt(d2);
        const tall = high[i]! * part;
        const across = wide[i]! * part;
        const large = (Math.max(tall, across) * focal) / Math.max(d, 0.1);
        if (large < smallest) continue;
        // what is small is drawn larger than it is, by no more than this
        const big = Math.sqrt(1 + ((least * d) / tall) ** 2);
        const up = reach.up * tall * big;
        const side = (reach.side * across + more) * big;
        const r = Math.sqrt(up * up + side * side) + RIM * d * fine;
        if (d + r < clear && !sort.house) continue;
        const lm = lb + reach.middle * tall * big;
        const w = -(m6 * la + m7 * lm + m8 * lc);
        const x = (m0 * la + m1 * lm + m2 * lc) * lx;
        const y = (m3 * la + m4 * lm + m5 * lc) * ly;
        const on =
          w > -r &&
          x + w * left > -r * hl &&
          w * right - x > -r * hr &&
          y + w * low > -r * hb &&
          w * top - y > -r * ht;
        if (!on) {
          if (!shadow) continue;
          // the shadow lies on the ground, from its foot to where its top falls
          const t = tall * big;
          const s = long * t * 1.25 + side;
          const fw = -(m6 * la + m7 * lb + m8 * lc) + pw * t;
          const fx = (m0 * la + m1 * lb + m2 * lc) * lx + px * t;
          const fy = (m3 * la + m4 * lb + m5 * lc) * ly + py * t;
          if (
            !(
              fw > -s &&
              fx + fw * left > -s * hl &&
              fw * right - fx > -s * hr &&
              fy + fw * low > -s * hb &&
              fw * top - fy > -s * ht
            )
          )
            continue;
        }
        if (held === seed[i]) continue;
        const ways = forms[made[i] ? made[i]! - 1 : this.#make(tile, stock, sort, i, place)]!;
        let n = 0;
        while (large < ways[n]!.from) n++;
        const { pieces } = ways[n]!;
        const k = i * EACH;
        const { own: rows, other } = row;
        const [x_, y_, z_] = [rows[k + 3]! * part, rows[k + 4]! * part, rows[k + 5]! * part];
        const drawn = Math.sqrt(1 + ((least * d) / Math.max(y_, BROAD * x_)) ** 2);
        const unit = (Math.max(x_, y_, z_) * drawn * focal * dpr) / Math.max(d - r, 0.02 * d);
        for (let p = 0; p < pieces.length; p++) {
          const { crowd, colour, near: close } = pieces[p]!;
          if ((far && close) || !(crowd.begun || this.#crowds.open(crowd))) continue;
          const g = crowd.grade(unit);
          const o = on ? crowd.room(g) : crowd.roomAside(g);
          const into = on ? crowd.rows[g]! : crowd.aside;
          for (let e = 0; e < EACH; e++) into[o + e] = rows[k + e]!;
          into[o + 3]! *= part;
          into[o + 4]! *= part;
          into[o + 5]! *= part;
          if (colour === 'own') continue;
          const [c, from_] = colour === 'other' ? [other, i * 3] : [colour, 0];
          into[o + 9] = c[from_]!;
          into[o + 10] = c[from_ + 1]!;
          into[o + 11] = c[from_ + 2]!;
        }
      }
    }
  }

  // ---- what is told by itself
  one(shape: Shape | Later, manner: Manner, one: One, eye: Eye, more = ''): void {
    this.#put(this.#crowd(shape, manner, more), one, eye);
  }
  #put(crowd: Crowd, { at, size, turn, colour, lean = [0, 0] }: One, eye: Eye): void {
    if (!this.#crowds.open(crowd)) return;
    const large = Math.max(...size);
    const d = Math.hypot(at[0] - eye.at[0], at[1] - eye.at[1], at[2] - eye.at[2]);
    const g = crowd.grade((large * eye.focal * eye.dpr) / Math.max(d - large * 1.2, 0.02 * d));
    const o = crowd.room(g);
    crowd.rows[g]!.set([...at, ...size, ...turn, ...colour, ...lean], o);
  }
  /** Somebody near the spot. */
  goer({ look, kind, seed, at, tall, wide, turn, lean }: Goer, warmth: number, eye: Eye, held?: true): void {
    const { warm, paper } = this.#inks as Record<string, Vec>;
    const drawing = drawingOf(look, kind, seed);
    const away = Math.hypot(at[0] - eye.at[0], at[1] - eye.at[1], at[2] - eye.at[2]);
    const fine = held ?? (Math.max(tall, wide) * eye.focal) / Math.max(away, 0.1) >= BODY;
    const colour = tint(colourOf(look, seed));
    this.#put(
      this.#walker(kind, look, drawing, fine, held),
      {
        ...{ at, size: [wide, tall, wide], turn, lean },
        colour: blend(colour, warmth < 0.3 ? warm! : paper!, 0.22),
      },
      eye,
    );
  }

  readonly #steps = new Map<string, Steps>();
  /** Somebody or something in a story. `high` is how high the ground is under each place that they touch. */
  actor(a: Actor, at: Vec, eye: Eye): void {
    const { warm, paper, ink } = this.#inks as Record<string, Vec>;
    const { id, kind, seed, turn, gone, pace } = a;
    const steps = (key: string): Steps => {
      const own = this.#steps.get(key) ?? { walk: [0, 0] };
      this.#steps.set(key, own);
      return own;
    };
    const vehicle = vehicleOf(kind, eye.year);
    if (vehicle) {
      const { long, tall, parts, wheel, wheels, name } = vehicle;
      const { colours } = this.#known.kinds.get(kind)!;
      const paint = colours[Math.floor(chance(seed, 9, 7) * colours.length)]!;
      const manner: Manner = { kind: 2, outline: [1, 1, 1] };
      for (const { shape, colour } of parts)
        this.one(
          shape,
          manner,
          {
            at,
            size: [long, tall, long],
            turn: [turn, 0, 0],
            colour: blend(tint(colour || paint), paper!, 0.12),
          },
          eye,
        );
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      for (const [i, { at: p, size }] of wheels.entries()) {
        const own = steps(`${id} ${name} ${i}`);
        own.own = aboutZ((-gone * 2) / size);
        this.one(
          wheel,
          { kind: 0, outline: [1, 1, 1], steps: own },
          {
            at: [at[0] + c * p[0] + s * p[2], at[1] + p[1], at[2] - s * p[0] + c * p[2]],
            ...{ size: [size, size, size], turn: [turn, 0, 0], colour: blend(ink!, paper!, 0.35) },
          },
          eye,
          `/${id} ${i}`,
        );
      }
      return;
    }
    const look = this.#known.looks[kind];
    const sizes = this.#known.nature.kinds[kind];
    if (!look || !sizes) return;
    if (look.shape === 'house') {
      this.#building(a, look, at, eye);
      return;
    }
    const u = 0.3 + 0.5 * chance(seed, 2, 25);
    const [tall, wide] = [sizes.high, sizes.wide].map(([a, b]) => a + (b - a) * u) as [number, number];
    const drawing = drawingOf(look, kind, seed);
    const own = steps(id);
    // as in the shader, for whoever goes on a round of their own
    own.walk = [(gone * 7) / tall, Math.min(1, pace / 0.6)];
    const person = look.shape === 'person';
    this.one(
      [drawing.name, () => drawing.fine],
      { kind: person ? 6 : 5, outline: [1, 1, 1], person, steps: own },
      {
        ...{ at, size: [wide, tall, wide], turn: [turn, gaitOf(look, kind, seed, chance(seed, 1, 5)), 0] },
        colour: blend(tint(colourOf(look, seed)), chance(seed, 4, 5) < 0.3 ? warm! : paper!, 0.22),
      },
      eye,
      `/${id}`,
    );
  }
  /** A building in a story, as the same kind is drawn where it stands by itself. At 0 its front is to the reader. */
  #building({ kind, seed, turn }: Actor, look: Look, at: Vec, eye: Eye): void {
    const { high, wide } = this.#known.nature.kinds[kind]!;
    const { fill, forms } = this.#house(kind, look);
    const row: Row = { own: new Float32Array(EACH), k: 0, other: new Float32Array(3), o: 0 };
    // no larger than most of its kind, so that there is room for whoever stands before it
    const form = fill(seed, high[0] + (high[1] - high[0]) * 0.15, wide[0] + (wide[1] - wide[0]) * 0.15, row);
    const three = (from: Float32Array, k: number): Vec => [from[k]!, from[k + 1]!, from[k + 2]!];
    const size_ = three(row.own, 3);
    for (const { crowd, colour } of forms[form]![0]!.pieces) {
      const own = colour === 'own' ? three(row.own, 9) : colour === 'other' ? three(row.other, 0) : colour;
      this.#put(crowd, { at, size: size_, turn: [turn, row.own[7]!, 0], colour: own }, eye);
    }
  }
  /** How high an actor is, in metres, for whoever writes its name over it. */
  tallness(kind: string, year: number): number {
    const { high = [1.8, 1.8] } = this.#known.nature.kinds[kind] ?? {};
    if (this.#known.looks[kind]?.shape === 'house') return high[0] + (high[1] - high[0]) * 0.15;
    return vehicleOf(kind, year)?.tall ?? high[1];
  }
}
/** Somebody or something in a story, in metres east and north of the spot. */
export interface Actor {
  readonly id: string;
  readonly kind: string;
  readonly seed: number;
  readonly at: readonly [east: number, north: number];
  /** 0 is east, and it goes against the clock. */
  readonly turn: number;
  readonly gone: number;
  readonly pace: number;
}
interface Goer {
  readonly look: Look;
  readonly kind: string;
  readonly seed: number;
  readonly at: Vec;
  readonly tall: number;
  readonly wide: number;
  readonly turn: Vec;
  readonly lean: readonly [number, number];
}

function size({ own, k }: Row, across: number, tall: number, deep: number): void {
  own[k + 3] = across;
  own[k + 4] = tall;
  own[k + 5] = deep;
}
/** Writes a colour that is mixed of two. Without a first one, the second is mixed into what is there. */
function dyed(to: Float32Array, k: number, a: Vec | undefined, b: Vec, u: number): void {
  for (let i = 0; i < 3; i++) {
    const own = a ? a[i]! : to[k + i]!;
    to[k + i] = own + (b[i]! - own) * u;
  }
}
