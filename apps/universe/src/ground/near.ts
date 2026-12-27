import type { Hue } from '@hkp/depths';
import { clamp, mix } from '@hkp/engine';
import { grown, type LonLat, type Tile } from '@hkp/grow';
import type { Kind } from '@hkp/nature';
import { add, cross, dot, orderOf, type Shape, STRIDE, type Vec } from '@hkp/solid';
import { smooth } from '../eye.ts';
import { models } from './models.ts';
import type { Found, Look } from './nature.ts';
import { chance, type Scene } from './setting.ts';
import { LOOK, NECK } from './shaders.ts';
import { aloft, drawingOf, gaitOf, hueOf, type Place, pointAt, slopeOf } from './things.ts';

type Patch = Tile['settings'][number]['patches'][number];
const EARTH = 6.371e6;
/** How far the light falls in from the straight way down, which is how the leaf lies. */
export const LEAN = 0.72;
/** The tree over the spot, which the twig hangs from, told from there. */
export const SPOT_TREE = {
  ...{ at: [-4.9, -0.05, -2.9] as Vec, tall: 17, wide: 15, turn: [1.1, 0.4, 0] as Vec },
} as const;
/** So many metres from the spot somebody can be gone up to. */
export const REACH = 60;

/** Somebody who can be gone up to: a person or an animal near the spot. */
export interface Other {
  readonly key: string;
  readonly kind: string;
  readonly name: string;
  readonly say: string;
  readonly person: boolean;
  /** What one meets first who goes into it, by its step in the tables of nature. */
  readonly made: string;
  /** The number that is only its own, so that everything inside it is always the same. */
  readonly seed: number;
  /** The colour of its skin or its coat, which goes on inside. A trunk has none, for all bark is of one colour. */
  readonly hue?: Hue;
}
export interface Near extends Other {
  readonly look: Look;
  readonly at: Vec;
  readonly tall: number;
  readonly wide: number;
  readonly lean: readonly [number, number];
  readonly turn: Vec;
  /** Whether it stands on a tile, which draws it with the rest until it is gone up to. */
  readonly loose?: true;
  /** The trunk, if it is a tree. It stays where it is, and the eye comes to its bark. */
  readonly bole?: Shape;
}
/** A square of the ground, and where it lies. */
export interface Placed extends Pick<Place, 'own' | 'off'> {
  readonly tile: Tile;
}
/** The spot that the way down leads to. */
export interface Spot {
  /** Where all distances are measured from, and the spot in metres east and south of that. */
  readonly home: LonLat;
  readonly at: readonly [east: number, south: number];
  readonly high: number;
}

/** The bark that is inside has this colour, so the trunk that leads to it has it too. A birch is white, and is not gone into. */
export const BARK = '#7a6a58';
const barked = (k: Kind | undefined): boolean => !!k?.made.includes('bark') && !/birch/.test(k.id);
/** How high up its trunk one comes to a tree, in metres. */
const BREAST = 1.35;
/** What the outside of an animal is called, by its step in the tables of nature. */
export const COATS: Readonly<Record<string, string>> = {
  ...{ 'skin-human': 'skin', 'skin-mammal': 'skin', 'skin-frog': 'skin', 'skin-soft': 'skin', fur: 'fur' },
  ...{ feather: 'feathers', 'scale-reptile': 'scales', 'scale-fish': 'scales', 'shell-insect': 'shell' },
  bark: 'bark',
};
/** What there is to say of one that can be gone up to. The eye comes to the face of a person, which has no clothes on it. */
function told({ kinds, looks }: Found, kind: string, seed: number): Omit<Other, 'key'> {
  const { name, say, made } = kinds.get(kind)!;
  const look = looks[kind]!;
  const person = look.shape === 'person';
  const own = { kind, name, say, person, seed };
  // nobody catches up with what is in the air
  if (look.shape === 'flier') return { ...own, made: '' };
  const coat = person ? 'skin-human' : (made.find((s) => COATS[s]) ?? '');
  return { ...own, made: coat, ...(coat !== 'bark' && { hue: hueOf(look, kind, seed) }) };
}
/** Whoever is gone up to turns to the eye, and an animal shows its side. */
const facing = (look: Look, seed: number): number =>
  (look.shape === 'person' ? -Math.PI / 2 : 0) +
  (look.shape === 'person' ? 0.3 : 0.6) * (chance(seed, 6, 25) - 0.5);

/** Where the eye meets somebody, when it comes down on them as it does on a leaf: on the face of a person, on the side of an animal. */
export function skinOf({ look, kind, seed, at, tall, wide, turn, person, bole }: Near): Vec {
  const { fine, core } = bole ? { fine: bole, core: BREAST / tall } : drawingOf(look, kind, seed);
  const { corners } = fine;
  // only the finest version will do, because the eye comes right down to it
  const order = orderOf(fine);
  const [c, s] = [Math.cos(turn[0]), Math.sin(turn[0])];
  const P = (corner: number): Vec => {
    const k = corner * STRIDE;
    let [x, y, z] = [corners[k]! * wide, corners[k + 1]! * tall, corners[k + 2]! * wide];
    if (person) {
      // the head is lifted, as in shaders.ts
      const a = LOOK * smooth(0.855, 0.885, y / tall);
      const h = y - NECK * tall;
      [x, y] = [Math.cos(a) * x - Math.sin(a) * h, NECK * tall + Math.sin(a) * x + Math.cos(a) * h];
    }
    return [c * x + s * z, y, c * z - s * x];
  };
  const way: Vec = [0, Math.cos(LEAN), Math.sin(LEAN)];
  const from: Vec = [0, core * tall, 0];
  let far = 0;
  for (let k = 0; k < order.length; k += 3) {
    const [a, b, d] = [P(order[k]!), P(order[k + 1]!), P(order[k + 2]!)];
    const [u, v, w] = [add(b, a, -1), add(d, a, -1), add(from, a, -1)];
    const n = cross(way, v);
    const det = dot(u, n);
    if (Math.abs(det) < 1e-12) continue;
    const p = dot(w, n) / det;
    const q = cross(w, u);
    const r = dot(way, q) / det;
    if (p < 0 || r < 0 || p + r > 1) continue;
    far = Math.max(far, dot(v, q) / det);
  }
  return add(add(at, from), way, far);
}

/** The finest tile over a point, and the point of its net that is nearest. */
export interface Under extends Placed {
  readonly k: number;
  readonly high: number;
}
export function under(tiles: readonly Placed[], x: number, z: number): Under | undefined {
  let best: Under | undefined;
  for (const placed of tiles) {
    const { tile, off, own } = placed;
    if (best && tile.level <= best.tile.level) continue;
    if (Math.hypot(off[0] - x, off[2] - z) > tile.wide) continue;
    const [k, d] = pointAt(tile, x - off[0], off[2] - z);
    if (d < ((tile.wide / tile.ground.n) * 1.5) ** 2)
      best = { tile, off, own, k, high: tile.ground.at[k * 3 + 2]! };
  }
  return best;
}

/** From a place on a tile to the ground's own ways: east, up and south. */
const placed = ({ own, off }: Placed, a: number, b: number, y: number): Vec =>
  [0, 1, 2].map(
    (r) => own[r * 3]! * a + own[r * 3 + 1]! * y - own[r * 3 + 2]! * b + off[r]!,
  ) as unknown as Vec;

/** The people there are most of on some patches of land. */
export function mostOf(known: Pick<Found, 'looks'>, patches: readonly Patch[]): string | undefined {
  const many = new Map<string, number>();
  for (const p of patches)
    for (const { kind, many: m } of p.holds)
      if (known.looks[kind]?.shape === 'person')
        many.set(kind, (many.get(kind) ?? 0) + p.share * (typeof m === 'number' ? m : (m[0] + m[1]) / 2));
  return [...many].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * Two small groups of what lives in this country, near the spot. On the whole of the land animals are so few that one
 * could look for a day and not meet any. These are as likely as the rest, and the same whenever one comes back.
 */
export function company(
  known: Found,
  tiles: readonly Placed[],
  { home, at: [sx, sz] }: Spot,
): readonly Near[] {
  const here = under(tiles, sx, sz);
  if (!here) return [];
  const { settings, ground } = here.tile;
  const seed = Math.round(home[0] * 1e3) * 7 + Math.round(home[1] * 1e3) * 13;
  const many = new Map<string, number>();
  const land = settings[ground.whose[here.k]!]?.patches ?? [];
  const foot = land[ground.patch[here.k]!];
  // what lives in the woods round a village does not come between its houses, and in a town there is only what is kept there
  const round = foot?.like === 'town' ? land.filter((p) => p.like === 'town' || p.like === 'field') : land;
  const patches = foot?.cover === 'town' ? [foot] : round;
  for (const p of patches)
    if (p.like !== 'water')
      for (const h of p.holds)
        if (known.looks[h.kind]?.pace) {
          const [a, b] = typeof h.many === 'number' ? [h.many, h.many] : h.many;
          many.set(h.kind, Math.max(many.get(h.kind) ?? 0, a + b));
        }
  const all = [...many]
    .map(([kind, n], i) => ({ kind, by: n ** 0.4 * (0.3 + chance(seed, i, 21)) }))
    .sort((a, b) => b.by - a.by);
  // where there are people, some of them are here too: those of this very spot, or else those there are most of
  const people = mostOf(known, foot ? [foot] : []) ?? mostOf(known, patches) ?? mostOf(known, land);
  // and of the animals one that can be gone into comes first
  const beasts = all.filter(({ kind }) => !/^(person|flier)$/.test(known.looks[kind]!.shape));
  const birds = all.filter(({ kind }) => known.looks[kind]!.shape === 'flier').slice(0, 1);
  const open = beasts.find(({ kind }) => known.kinds.get(kind)!.made.some((m) => COATS[m]));
  const rest = beasts.filter((b) => b !== open);
  const two = [...(people ? [{ kind: people }] : []), ...(open ? [open] : []), ...rest].slice(0, 2);
  return [...two, ...birds].flatMap(({ kind }, g) => {
    const look = known.looks[kind]!;
    const { high, wide } = known.nature.kinds[kind]!;
    const [least, most] = look.together ?? [1, 2];
    const n = clamp(Math.round(mix(least, Math.min(most, 6), chance(seed, g, 22))), 1, 6);
    const large = high[1];
    const way = (g > 1 ? 0 : g ? -0.6 : 0.28) + 0.4 * (chance(seed, g, 23) - 0.5);
    const far = 7 + 3.2 * large + 6 * chance(seed, g, 24);
    return Array.from({ length: n }, (_, j) => {
      const i = seed + g * 100 + j;
      const [a, r] = [chance(i, 1, 25) * 2 * Math.PI, (2 + 2.2 * large) * Math.sqrt(j)];
      const x = sx + Math.sin(way) * far + Math.cos(a) * r;
      const z = sz - Math.cos(way) * far + Math.sin(a) * r;
      const on = under(tiles, x, z) ?? here;
      const u = chance(i, 2, 25);
      const { at } = on.tile.ground;
      return {
        ...{ key: `${kind} ${j}`, ...told(known, kind, i) },
        ...{ look, at: [x, on.high - 0.03 + aloft(look, i), z] as Vec },
        turn: [facing(look, i), gaitOf(look, kind, i, chance(i, 1, 5)), 0] as Vec,
        ...{ tall: mix(high[0], high[1], u), wide: mix(wide[0], wide[1], u) },
        lean: slopeOf(on.tile, at[on.k * 3]!, at[on.k * 3 + 1]!),
      };
    });
  });
}

/** Those who stand on the tiles, within a few steps of the spot. */
export function passing(
  known: Found,
  tiles: readonly Placed[],
  { at: [sx, sz] }: Spot,
  year: number,
): readonly Near[] {
  const near: Near[] = [];
  for (const place of tiles) {
    const { tile, off } = place;
    if (Math.hypot(off[0] - sx, off[2] - sz) > tile.wide + REACH) continue;
    const { things } = tile;
    for (const { kind, first, count } of things.runs) {
      const look = known.looks[kind];
      if (!look?.pace || look.shape === 'house' || look.shape === 'flier') continue;
      const { grows } = known.nature.kinds[kind]!;
      for (let i = first; i < first + count; i++) {
        const [a, b, h] = [things.at[i * 3]!, things.at[i * 3 + 1]!, things.at[i * 3 + 2]!];
        // a tile is flat enough for this
        if (Math.hypot(a + off[0] - sx, off[2] - b - sz) > REACH * 1.5) continue;
        const at = placed(place, a, b, h - 0.03);
        const part = grown(year, things.from[i]!, things.to[i]!, grows);
        if (part < 0.5 || Math.hypot(at[0] - sx, at[2] - sz) > REACH) continue;
        const seed = things.seed[i]!;
        near.push({
          ...{ key: `${kind} ${seed}`, ...told(known, kind, seed), look, at, loose: true },
          ...{ tall: things.high[i]! * part, wide: things.wide[i]! * part },
          lean: slopeOf(tile, a, b),
          turn: [facing(look, seed), gaitOf(look, kind, seed, chance(seed, 1, 7)), 0],
        });
      }
    }
  }
  return near;
}

/** A tree to go up to: the one that the leaf hangs from, or else the nearest one with bark that stands before the eye. */
export function tree(
  known: Found,
  s: Scene,
  tiles: readonly Placed[],
  { home, at: [sx, sz], high }: Spot,
  year: number,
): readonly Near[] {
  if (s.trees && s.tree && barked(known.kinds.get(s.tree))) {
    const { tall, wide, at, turn } = SPOT_TREE;
    const seed = Math.round(home[0] * 1e3) * 3 + Math.round(home[1] * 1e3) * 11;
    return [
      {
        ...{ key: `${s.tree} here`, ...told(known, s.tree, seed) },
        ...{ look: known.looks[s.tree]!, at: [sx + at[0], high + at[1], sz + at[2]], tall, wide, turn },
        ...{ lean: [0, 0], bole: models.broadleaf[0]!.bole! },
      },
    ];
  }
  let best: Near | undefined;
  let least = REACH;
  for (const place of tiles) {
    const { tile, off } = place;
    if (Math.hypot(off[0] - sx, off[2] - sz) > tile.wide + REACH) continue;
    const { things } = tile;
    for (const { kind, first, count } of things.runs) {
      const look = known.looks[kind];
      if (look?.shape !== 'broadleaf' && look?.shape !== 'conifer') continue;
      if (!barked(known.kinds.get(kind))) continue;
      const { grows } = known.nature.kinds[kind]!;
      for (let i = first; i < first + count; i++) {
        const [a, b] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
        if (Math.hypot(a + off[0] - sx, off[2] - b - sz + 8) > least + REACH) continue;
        const at = placed(place, a, b, things.at[i * 3 + 2]! - (a * a + b * b) / 2 / EARTH - 0.03);
        // it is looked for a little way before the eye, where it can be seen from above
        const far = Math.hypot(at[0] - sx, at[2] - sz + 8);
        if (far > least) continue;
        const part = grown(year, things.from[i]!, things.to[i]!, grows);
        const tall = things.high[i]! * part;
        if (tall < 5) continue;
        least = far;
        const seed = things.seed[i]!;
        const list = models[look.shape];
        best = {
          ...{ key: `${kind} ${seed}`, ...told(known, kind, seed), look, at, tall },
          wide: things.wide[i]! * part * (look.shape === 'broadleaf' ? 1.2 : 1),
          ...{ lean: [0, 0], turn: [things.turn[i]!, chance(seed, 1, 7), 0] },
          bole: list[Math.floor(chance(seed, 3, 7) * list.length)]!.bole!,
        };
      }
    }
  }
  return best ? [best] : [];
}
