import type { Step } from '@hkp/depths';
import { clamp, mix } from '@hkp/engine';
import {
  frameAt,
  fromLonLat,
  grown,
  inFrame,
  Land,
  type LonLat,
  type Nature,
  ruled,
  type Setting,
  type Tile,
  toLonLat,
  WATER,
} from '@hkp/grow';
import type { Kind } from '@hkp/nature';
import { add, cross, dot, type Mat, orderOf, type Shape, STILL, STRIDE, turned, type Vec } from '@hkp/solid';
import { smooth } from '../eye.ts';
import type { Chip, Program } from '../gl.ts';
import { creatureOf, flierOf } from './creatures.ts';
import { beastOf, type Drawing } from './fauna.ts';
import { personOf, SHADES, seedOf, shadeOf } from './folk.ts';
import { built, type Form, forms } from './houses.ts';
import { type Light, leafed } from './light.ts';
import { house, leaf, leaves, models, twig } from './models.ts';
import { type Found, gather, type Look as Kin } from './nature.ts';
import { CORNER, chance, FIELD, type Leaf, type Scene, type Spot } from './setting.ts';
import { BANKS, LAND, LOOK, NECK, OVER, STAND } from './shaders.ts';

const EARTH = 6.371e6;
/** Where on the twig the leaf hangs that the eye goes into, from the ground at the spot, in metres. */
const UP = 2.7;
const upOf = (s: Scene): number => (s.trees ? UP : s.leaf ? 0.45 : 0);
/** How far the light falls in from the straight way down, which is how the leaf lies. */
export const LEAN = 0.72;

/** The tree over the spot, which the twig hangs from, told from there. */
const SPOT_TREE = { at: [-4.9, -0.05, -2.9] as Vec, tall: 17, wide: 15, turn: [1.1, 0.4, 0] as Vec } as const;

/** What the ground is told for each picture. */
export interface Look {
  /** From the ground's own ways, east, up and south, to those of the eye. */
  readonly view: Mat;
  readonly high: number;
  readonly focal: number;
  readonly lens: readonly [number, number, number, number];
  readonly page: readonly [number, number];
  readonly sec: number;
  readonly dt: number;
  readonly inks: Readonly<Record<string, Vec>>;
  /** Where the middle of the view is, in metres east and south of the spot. */
  readonly at: readonly [number, number];
  readonly fade: number;
  /** The date, in years before 2026, and how many years go by in a second. */
  readonly ago: number;
  readonly speed: number;
  readonly light: Light;
  /** Whether it is the southern half of the Earth. */
  readonly south: boolean;
  readonly dark: boolean;
}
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
}
/** The number that all that is inside somebody grows from. The skin that one goes into has the shade of the one that is drawn. */
export const insideOf = ({ person, seed, kind }: Other): number =>
  person ? seedOf(shadeFor(kind, seed), seed) : seed;
const shadeFor = (kind: string, seed: number): number => shadeOf(kind, chance(seed, 8, 7));
interface Near extends Other {
  readonly look: Kin;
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
/** The bark that is inside has this colour, so the trunk that leads to it has it too. A birch is white, and is not gone into. */
const BARK = '#7a6a58';
const barked = (k: Kind | undefined): boolean => !!k?.made.includes('bark') && !/birch/.test(k.id);
/** How high up its trunk one comes to a tree, and how high its name stands beside it, in metres. */
const [BREAST, SIGN] = [1.35, 2.3];
/** What the outside of an animal is called, by its step in the tables of nature. */
export const COATS: Readonly<Record<string, string>> = {
  ...{ 'skin-human': 'skin', 'skin-mammal': 'skin', 'skin-frog': 'skin', 'skin-soft': 'skin', fur: 'fur' },
  ...{ feather: 'feathers', 'scale-reptile': 'scales', 'scale-fish': 'scales', 'shell-insect': 'shell' },
  bark: 'bark',
};
/** How long it takes to turn from the leaf to somebody else, in seconds. */
const TURNING = 1.5;
interface Crowd {
  readonly shape: Shape;
  readonly kind: number;
  /** Numbers of each: 3 place, 3 size, 3 turn and chance, 3 colour. */
  readonly data: number[];
  readonly outline: number;
  readonly sway: number;
  readonly reach: number;
  readonly own?: Mat;
  readonly two?: true;
  readonly pace?: number;
  readonly awake?: Kin['awake'];
  readonly person?: boolean;
  /** For what flies: how much of the time it beats its wings, and how broad they are in metres. */
  readonly beats?: number;
  readonly span?: number;
  /** Whether it is the one that was gone up to, which stands still. */
  readonly held?: true;
  readonly months?: readonly number[];
}
const EACH = 14;
/**
 * Numbers for each point of the ground: 3 place, 3 normal, 4 cover, how far the bank is, how soft the borders are, 4 for what is
 * bare, and for the rivers 4 for how far the middle is and 4 for half the width.
 */
const PARTS = [3, 3, 4, 3, 4, 4, 4] as const;
const POINT = 25;
/** From so many pixels on a thing is drawn with all its leaves, and below so many without an outline. */
const [FINE, SMALL] = [110, 7];
/** What lies round the tree over the spot is left free. */
const FREE = 5;
/** Points along one side of a tile, with one more all round that hangs down, so that no gap opens between two tiles. */
const NET = 35;
interface Laid {
  readonly vao: WebGLVertexArrayObject;
  readonly points: WebGLBuffer;
  own: Mat;
  off: Vec;
  used: number;
}
type Three = [number, number, number];
const blend = (a: Vec, b: Vec, u: number): Vec => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];

/** The known waters of a setting, as pieces of line in metres east and south of the spot, each with half its width. */
interface Waters {
  readonly at: Float32Array;
  readonly wides: Float32Array;
  readonly many: number;
}
function watersOf(s: Nature['settings'][number], home: ReturnType<typeof frameAt>): Waters {
  const parts = (s.known ?? []).flatMap((k) => {
    if (!k.line || (k.cover !== 'river' && k.cover !== 'sea')) return [];
    const flat = k.line.map((p) => {
      const [east, north] = inFrame(home, fromLonLat(p), EARTH);
      return [east, -north] as const;
    });
    return flat.slice(1).map((b, i) => ({ at: [...flat[i]!, ...b], half: (k.wide ?? 0) / 2 }));
  });
  if (parts.length > BANKS)
    throw new Error(`The waters of ${s.id} have ${parts.length} pieces, more than the ground can draw`);
  const wides = new Float32Array(BANKS);
  parts.forEach((p, i) => {
    wides[i] = p.half;
  });
  return { at: new Float32Array(parts.flatMap((p) => p.at)), wides, many: parts.length };
}
/** What has been read from the tables of nature. */
interface Known extends Found {
  readonly land: Land;
}
/** From so high the spot that the leaf is over goes along with the view, and below that it stays. */
const HOLD = 900;
/** From how many metres off a village draws whoever comes down. */
const HOME = 12_000;
const tint = (hex: string): Vec =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Vec;

/** So many metres from the spot somebody can be gone up to. */
const REACH = 60;
/** What there is to say of a kind that can be gone up to. The eye comes to the face of a person, which has no clothes on it. */
function told({ kinds, looks }: Known, kind: string): Pick<Other, 'name' | 'say' | 'person' | 'made'> {
  const { name, say, made } = kinds.get(kind)!;
  const person = looks[kind]!.shape === 'person';
  // nobody catches up with what is in the air
  if (looks[kind]!.shape === 'flier') return { name, say, person, made: '' };
  return { name, say, person, made: person ? 'skin-human' : (made.find((s) => COATS[s]) ?? '') };
}
/** Whoever is gone up to turns to the eye, and an animal shows its side. */
const facing = (look: Kin, seed: number): number =>
  (look.shape === 'person' ? -Math.PI / 2 : 0) +
  (look.shape === 'person' ? 0.3 : 0.6) * (chance(seed, 6, 25) - 0.5);
/**
 * How one of them walks and which shade its skin has, in one number from 0 to 1. For people it is the shade, and by how much it is
 * over that is the walk.
 */
function gaitOf(look: Kin, kind: string, seed: number, by: number): number {
  return look.shape === 'person' ? (shadeFor(kind, seed) + by * 0.98 + 0.01) / SHADES : by;
}
/** What one of a kind looks like, from close by and from further off. */
function drawingOf(look: Kin, kind: string, seed: number): Drawing {
  if (look.shape === 'person') return personOf(kind, chance(seed, 3, 9) < 0.5 ? 0 : 1);
  if (look.shape === 'beast') return beastOf(kind);
  return look.shape === 'flier' ? flierOf(kind, look.ratio) : creatureOf(kind, look.ratio);
}
const GOES: ReadonlySet<string> = new Set(['person', 'beast', 'creature', 'flier']);
/** So high over the ground one flies, in metres. */
const aloft = (look: Kin, seed: number): number => (look.shape === 'flier' ? 4 + 9 * chance(seed, 12, 7) : 0);
/** Where the eye meets somebody, when it comes down on them as it does on a leaf: on the face of a person, on the side of an animal. */
function skinOf({ look, kind, seed, at, tall, wide, turn, person, bole }: Near): Vec {
  const { fine, core } = bole ? { fine: bole, core: BREAST / tall } : drawingOf(look, kind, seed);
  const { corners: data } = fine;
  const order = orderOf(fine);
  const [c, s] = [Math.cos(turn[0]), Math.sin(turn[0])];
  const P = (corner: number): Vec => {
    const k = corner * STRIDE;
    let [x, y, z] = [data[k]! * wide, data[k + 1]! * tall, data[k + 2]! * wide];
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

/** The ground and all that stands on it, grown from the place and the date alone. */
export class Ground {
  readonly #chip: Chip;
  readonly #land: Program;
  readonly #stand: Program;
  readonly #sky: Program;
  readonly #order: { readonly buffer: WebGLBuffer; readonly count: number };
  readonly #shapes = new Map<
    string,
    { buffer: WebGLBuffer; count: number; vao: WebGLVertexArrayObject; each: WebGLBuffer }
  >();
  #known: Known | undefined;
  /** Until the tables of nature are there, nothing can be grown. */
  readonly came: Promise<void> = gather().then((found) => {
    this.#known = {
      ...found,
      land: new Land(found.nature, {
        hands: found.hands,
        known: () => [{ at: this.#around(this.#spot), wide: FREE }],
      }),
    };
  });
  get ready(): boolean {
    return !!this.#known;
  }
  /** Where all distances are measured from. It stays while the eye is anywhere near. */
  #home = frameAt(fromLonLat([0, 0]));
  #at: LonLat = [Number.NaN, 0];
  #waters = new Map<string, Waters | undefined>();
  /** Where the leaf is that one can go down to, in metres east and south of there. */
  #spot: readonly [east: number, south: number] = [0, 0];
  /** Whether there is water at that spot, and nothing dry near it. */
  wet = false;
  /** Whether the way down leads into the ground at the spot, and not into the leaf over it. */
  below = false;
  /** What the ground at the spot is made of, by its step in the tables of nature. */
  under: string | undefined;
  /** Who is near the spot, and the one of them that the eye goes to. */
  #near: readonly Near[] = [];
  #chosen: Near | undefined;
  /** How far the view has turned to that one, from 0 to 1, and where on it the eye goes to. */
  #turned = 0;
  #skin: Vec = [0, 0, 0];
  #eye: Vec = [0, 0, 0];
  get chosen(): Other | undefined {
    return this.#chosen;
  }
  /** Goes up to one of those who are near, or lets everybody walk on. */
  choose(key: string | undefined): void {
    const one = this.#near.find((n) => n.key === key);
    if (one) {
      this.#skin = skinOf(one);
      if (one.key !== this.#chosen?.key) this.#turned = 0;
      this.#chosen = one;
    } else this.#leaving = true;
    if (one) this.#leaving = false;
  }
  #leaving = false;
  /** Those who are near, and where their names stand, as the eye sees it. */
  others(view: Mat): readonly { other: Other; at: Vec; tall: number }[] {
    return this.#near.map((n) => {
      const { awake = 'any' } = n.look;
      const [x, z] = n.bole ? [0, 0] : this.#strolls(n, awake);
      const tall = n.bole ? Math.min(SIGN, n.tall / 2) : n.tall * 1.12;
      const still = n.key === this.#chosen?.key ? 1 - smooth(0, 1, this.#turned) : 1;
      const p = [x * still, tall, z * still].map((v, i) => v + n.at[i]! - this.#eye[i]!) as unknown as Vec;
      return { other: n, at: turned(view, p), tall };
    });
  }
  /** How far from its place one of them has walked. It is worked out here as the chip does it, in shaders.ts. */
  #strolls({ look, turn }: Near, awake: NonNullable<Kin['awake']>): readonly [number, number] {
    const pace = Math.max(1, Math.round((look.pace ?? 1) * 2)) / 2;
    const roam = 3 + pace * 2;
    const u =
      (this.#walked[awake === 'any' ? 'any' : awake === 'day' ? 'day' : 'night'] * pace) / (roam * 2.2) +
      turn[1] * 50;
    const [k, f] = [u - Math.sin(u), turn[1] * 9];
    return [
      (Math.cos(k) + 0.45 * Math.cos(2.3 * k + f)) * roam,
      (Math.sin(k) + 0.45 * Math.sin(1.7 * k + f)) * roam,
    ];
  }
  /** How high over the ground the point is that the eye goes down to. */
  #up = 0;
  get steps(): readonly Step[] {
    return this.#known?.steps ?? [];
  }
  settle(lon: number, lat: number): void {
    if (lon === this.#at[0] && lat === this.#at[1]) return;
    this.#at = [lon, lat];
    this.#home = frameAt(fromLonLat(this.#at));
    this.#waters.clear();
    this.#spot = [0, 0];
    this.#homely = false;
    this.#chosen = undefined;
    this.#near = [];
    this.#turned = 0;
    this.#stood = '';
    this.wet = false;
    for (const [tile, l] of this.#laid) Object.assign(l, this.#place(tile));
  }
  /** Where on today's map something is that is so many metres east and south. */
  #around([x, z]: readonly [number, number]): LonLat {
    const { at, east, north } = this.#home;
    const p = at.map((v, i) => v + (east[i]! * x - north[i]! * z) / EARTH);
    const l = Math.hypot(...p);
    return toLonLat([p[0]! / l, p[1]! / l, p[2]! / l]);
  }
  #seen: { key: string; scene: Scene | undefined } = { key: '', scene: undefined };
  /** What the place is like at a date. */
  scene(ago: number): Scene | undefined {
    const [year, old, known] = [2026 - ago, ago > 1e5, this.#known];
    // where an old sea was is known best from what has been grown there
    const at = old ? this.#around(this.#spot) : this.#at;
    const id = old ? known?.land.rules(at, this.#year)?.setting.id : undefined;
    const when = old ? ago.toPrecision(5) : Math.round(ago / 5);
    const key = [...at.map((x) => x!.toFixed(2)), when, id, known?.has(year)].join();
    if (key !== this.#seen.key)
      this.#seen = { key, scene: known?.scene(...(at as [number, number]), year, id) };
    return this.#seen.scene;
  }
  /** Whether anything with a leaf to go into grows at a spot at a date. */
  leafy(spot: Spot, ago: number): boolean {
    return !!this.#known?.scene(spot.lon, spot.lat, 2026 - ago)?.leaf;
  }
  dry(lon: number, lat: number, ago: number): boolean {
    return !!this.#known?.dry(lon, lat, 2026 - ago);
  }
  readonly #laid = new Map<Tile, Laid>();
  #frames = 0;
  #stood = '';
  #crowds: Crowd[] = [];
  /** How high the ground is at the spot. It follows the tiles as they get finer. */
  #base: number | undefined;

  constructor(chip: Chip) {
    this.#chip = chip;
    this.#land = chip.program(LAND);
    this.#stand = chip.program(STAND);
    this.#sky = chip.program(OVER);
    const { gl } = chip;
    const g: number[] = [];
    for (let i = 0; i < NET - 1; i++)
      for (let j = 0; j < NET - 1; j++) {
        const [a, b] = [i * NET + j, i * NET + j + 1];
        g.push(a, b, a + NET, b, b + NET, a + NET);
      }
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g), gl.STATIC_DRAW);
    this.#order = { buffer, count: g.length };
  }
  /** For looking at a moment: the eye is at once where it should be. */
  whole = false;
  #ask: (() => void) | undefined;
  /** Comes back when everything in the last view has been grown. After that it can be drawn with nothing missing. */
  async grown(): Promise<void> {
    for (let i = 0; this.#ask && i < 1000; i++) {
      this.#ask();
      if (!this.#known?.land.behind) return;
      await new Promise((r) => setTimeout(r, 16));
    }
  }

  /** The place that is looked at: the ground below the middle of the view, and from close by the leaf over the spot. */
  #aim(at: readonly [number, number], high: number, up: number): Vec {
    // a village can be some way off, so the eye sets out for it from higher up
    const u = this.#homely ? smooth(2e4, 900, high) : smooth(HOLD, 60, high);
    const [x, z] = this.#spot;
    const leaf: Vec = [at[0] + (x - at[0]) * u, (this.#base ?? 0) + up * u, at[1] + (z - at[1]) * u];
    const t = smooth(0, 1, this.#turned);
    return t ? (leaf.map((v, i) => v + (this.#skin[i]! - v) * t) as unknown as Vec) : leaf;
  }

  /** From the flat plane of a tile to the ways at the spot: east, up and south. */
  #place(tile: Tile): { own: Mat; off: Vec } {
    const t = frameAt(fromLonLat(tile.at));
    const { at, east, north } = this.#home;
    const to = (v: Vec): Vec => {
      const d = (a: Vec): number => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
      return [d(east), d(at), -d(north)];
    };
    const [e, u, n] = [to(t.east), to(t.at), to(t.north)];
    const [x, y, z] = inFrame(this.#home, t.at, EARTH);
    return { own: [e[0], u[0], -n[0], e[1], u[1], -n[1], e[2], u[2], -n[2]], off: [x, z, -y] };
  }

  /** Sends the net of a tile to the chip, once. */
  #lay(tile: Tile): Laid {
    const kept = this.#laid.get(tile);
    if (kept) {
      kept.used = this.#frames;
      return kept;
    }
    const { gl } = this.#chip;
    const { n, at, cover, soft, bank, shore, bare, aside, half } = tile.ground;
    const g = new Float32Array(NET * NET * POINT);
    const inner = (v: number): number => clamp(v - 1, 0, n - 1);
    const p = (i: number, j: number, c: number): number =>
      at[(clamp(i, 0, n - 1) * n + clamp(j, 0, n - 1)) * 3 + c]!;
    for (let i = 0; i < NET; i++)
      for (let j = 0; j < NET; j++) {
        const [a, b] = [inner(i), inner(j)];
        const k = (a * n + b) * 3;
        const [x, y, h] = [at[k]!, at[k + 1]!, at[k + 2]!];
        const edge = i === 0 || j === 0 || i === NET - 1 || j === NET - 1;
        const [ux, uy, uh] = [0, 1, 2].map((c) => p(a, b + 1, c) - p(a, b - 1, c)) as Three;
        const [vx, vy, vh] = [0, 1, 2].map((c) => p(a + 1, b, c) - p(a - 1, b, c)) as Three;
        const m: Three = [uy * vh - uh * vy, uh * vx - ux * vh, ux * vy - uy * vx];
        const l = (Math.hypot(...m) || 1) * (m[2] < 0 ? -1 : 1);
        const c = (a * n + b) * 4;
        g.set(
          [
            ...[x, h - (x * x + y * y) / 2 / EARTH - (edge ? tile.wide * 0.02 : 0), -y],
            ...[m[0] / l, m[2] / l, -m[1] / l],
            ...[0, 1, 2, 3].map((q) => cover[c + q]! / 255),
            clamp(bank[a * n + b]!, -1e6, 1e6),
            soft[a * n + b]! / 255,
            clamp(shore[a * n + b]!, -1e6, 1e6),
            ...[0, 1, 2, 3].map((q) => bare[c + q]! / 255),
            ...[0, 1, 2, 3].map((q) => clamp(aside[c + q]!, -1e6, 1e6)),
            ...[0, 1, 2, 3].map((q) => half[c + q]!),
          ],
          (i * NET + j) * POINT,
        );
      }
    const [vao, points] = [gl.createVertexArray()!, gl.createBuffer()!];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, g, gl.STATIC_DRAW);
    let from = 0;
    PARTS.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, POINT * 4, from);
      from += size * 4;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.#order.buffer);
    gl.bindVertexArray(null);
    const laid = { vao, points, ...this.#place(tile), used: this.#frames };
    this.#laid.set(tile, laid);
    return laid;
  }
  #forget(): void {
    if (this.#laid.size < 1200) return;
    const { gl } = this.#chip;
    for (const [tile, l] of this.#laid) {
      if (l.used > this.#frames - 60) continue;
      gl.deleteVertexArray(l.vao);
      gl.deleteBuffer(l.points);
      this.#laid.delete(tile);
    }
  }

  #year = Number.NaN;
  /** It is another age, so the rivers run elsewhere, and a dry spot has to be found again even from close by. */
  #anew = false;
  /**
   * The year that the ground is grown for. It follows the date in steps, so that a wood is not grown anew in every
   * picture while time runs. In deep time those are longer, so that the ground is there before its date has gone by.
   */
  #dated(year: number, speed: number): number {
    const old = this.#year;
    const step = Math.max(40, year < -1e5 ? Math.max(-year * 1e-4, speed / 2) : 0);
    if (!(Math.abs(year - this.#year) < step)) this.#year = year;
    if (Math.abs(this.#year - old) > 100) this.#anew = true;
    return this.#year;
  }

  /**
   * How high the ground is at the spot, from the finest tile that has it, and whether it is dry there. If it is not, the
   * nearest dry one is taken, as long as the eye is still high enough for that not to be a jump.
   */
  #level(tiles: readonly Tile[], at: readonly [number, number], high: number): void {
    // someone's village stays the one that is gone to, as long as nobody looks elsewhere
    const [ox, oz] = this.#from;
    const held = this.#homely && !this.#anew && high < 3e4;
    const due = this.whole || this.#frames % 12 === 0;
    const same = held && (!due || Math.hypot(at[0] - ox, at[1] - oz) < 300 + high * 0.15);
    if (high > HOLD && !this.wet && !same) this.#spot = [at[0], at[1]];
    let best: { level: number; high: number; wet: boolean } | undefined;
    let dry: { off: number; x: number; z: number } | undefined;
    // villages are looked for now and then, and not in every picture
    const homes: Vec[] = [];
    const free = high > HOLD * 0.4 || this.#anew;
    const wants = free && high < 6e4 && !same;
    const seeks = wants && high > HOLD && due;
    const [sx, sz] = high > HOLD && !same ? at : this.#spot;
    for (const tile of tiles) {
      const { off } = this.#lay(tile);
      const away = Math.hypot(off[0] - sx, off[2] - sz);
      const over = away < tile.wide && !(best && tile.level <= best.level);
      if (!over && !(wants && away < HOME + tile.wide)) continue;
      const { n, at: p, cover, bank, aside, half, whose, patch } = tile.ground;
      const lived = tile.settings.map((o) => o && this.#homes(o));
      let [near, k0] = [Number.POSITIVE_INFINITY, 0];
      const wet = (k: number, room = 6): boolean => {
        if (cover[k * 4 + 3]! > 110 || bank[k]! < room) return true;
        for (let q = 0; q < 4; q++)
          if (half[k * 4 + q]! > 1 && Math.abs(aside[k * 4 + q]!) < half[k * 4 + q]! + room) return true;
        return false;
      };
      for (let k = 0; k < n * n; k++) {
        const [x, z] = [p[k * 3]! + off[0], -p[k * 3 + 1]! + off[2]];
        const d = Math.hypot(x - sx, z - sz);
        if (d < near) [near, k0] = [d, k];
        if (wants && d < (dry?.off ?? 6000) && !wet(k, 32)) dry = { off: d, x, z };
        // where people live, and not in the midst of it, so that the houses are in front of whoever comes down
        if (seeks && d < HOME && lived[whose[k]!]?.[patch[k]!] && !wet(k, 12))
          homes.push(d < tile.wide / n ? [sx, sz, d] : [x, z, d]);
      }
      if (over && near < (tile.wide / n) * 1.5)
        best = { level: tile.level, high: p[k0 * 3 + 2]!, wet: wet(k0) };
    }
    if (!best) return;
    // one with much around it is worth going further for than a hut on its own
    let [home, least] = [undefined as Vec | undefined, Number.POSITIVE_INFINITY];
    for (const p of homes.slice(0, 600)) {
      const round = homes.filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 260).length;
      const cost = p[2] / 1000 - Math.min(round, 10) * 0.6;
      if (cost < least) [home, least] = [p, cost];
    }
    if (free && !same) {
      this.#from = [at[0], at[1]];
      this.wet = best.wet && !dry;
      if (home && high > HOLD) this.#spot = [home[0], home[1]];
      else if (best.wet && dry) this.#spot = [dry.x, dry.z];
      else if (high > HOLD) this.#spot = [at[0], at[1]];
      if (high > HOLD) this.#homely = !!home;
      this.#housed = false;
    } else if (best.wet && !same) this.wet = true; // whoever comes down fast can miss the height at which that is told
    const jumps = this.whole || this.#anew;
    if (this.#anew && !this.#known?.land.missing && !this.#known?.land.behind) this.#anew = false;
    const now = this.#base ?? best.high;
    this.#base = jumps || Math.abs(now - best.high) < 1e-3 ? best.high : now + (best.high - now) * 0.2;
  }

  /**
   * The house of the village that one comes down to: one near by with few trees before it, so that it can be seen. The spot is
   * a little in front of it. From higher up the houses are not there yet, and from lower down it would be a jump.
   */
  #housed = false;
  #before(tiles: readonly Tile[], year: number, high: number): void {
    const { land, looks } = this.#known!;
    if (!this.#homely || this.#housed || high > 2600 || high < HOLD || land.behind || land.missing) return;
    this.#housed = true;
    const [sx, sz] = this.#spot;
    const homes: Vec[] = [];
    const trees: (readonly [number, number])[] = [];
    for (const tile of tiles) {
      const { own, off } = this.#lay(tile);
      if (Math.hypot(off[0] - sx, off[2] - sz) > tile.wide + 700) continue;
      const { runs, at, wide, high: tall, from, to } = tile.things;
      for (const { kind, first, count } of runs) {
        const shape = looks[kind]?.shape;
        const home = shape === 'house';
        if (!home && shape !== 'broadleaf' && shape !== 'conifer' && shape !== 'palm') continue;
        for (let i = first; i < first + count; i++) {
          if (year < from[i]! || year > to[i]!) continue;
          const [a, b] = [at[i * 3]!, at[i * 3 + 1]!];
          const x = own[0] * a - own[2] * b + off[0];
          const z = own[6] * a - own[8] * b + off[2];
          if (Math.hypot(x - sx, z - sz) > 700) continue;
          if (home) homes.push([x, z, wide[i]!]);
          else if (tall[i]! > 3) trees.push([x, z]);
        }
      }
    }
    let least = Number.POSITIVE_INFINITY;
    for (const [x, z, wide] of homes) {
      const spot = [x - 3, z + wide / 2 + 9] as const;
      // the eye comes from the south, so what stands there would hide the house
      const before = ([a, b]: readonly number[]): boolean =>
        Math.abs(a! - x) < 18 && b! > z + 4 && b! < z + 80;
      const hidden = trees.filter(before).length + 2 * homes.filter(before).length;
      const round = homes.filter(([a, b]) => b < z + 4 && Math.hypot(a - x, b - z + 25) < 45).length;
      const cost = hidden * 2.5 - Math.min(round, 6) + Math.hypot(x - sx, z - sz) / 150;
      if (cost < least) [least, this.#spot] = [cost, spot];
    }
  }
  /** Which patches of a country people have their houses or tents on. */
  readonly #lived = new WeakMap<Setting, readonly boolean[]>();
  #homes(o: Setting): readonly boolean[] {
    const known = this.#lived.get(o);
    if (known) return known;
    const found = o.patches.map(({ holds }) =>
      holds.some(({ kind, many }) => {
        if (this.#known?.looks[kind]?.shape !== 'house') return false;
        return (typeof many === 'number' ? many : many[1]) > 100;
      }),
    );
    this.#lived.set(o, found);
    return found;
  }
  /** Whether the spot is a village that was near, and what was looked at when that was found. */
  #homely = false;
  #from: readonly [number, number] = [0, 0];

  readonly #numbers = new WeakMap<Tile, number>();
  #count = 0;
  #number(tile: Tile): number {
    if (!this.#numbers.has(tile)) this.#numbers.set(tile, this.#count++);
    return this.#numbers.get(tile)!;
  }

  /** How the ground leans at a spot of a tile: how much it goes up for each metre east, and for each metre south. */
  #slope(tile: Tile, x: number, y: number): readonly [number, number] {
    const { n, at } = tile.ground;
    const p = (i: number, j: number, c: number): number => at[(i * n + j) * 3 + c]!;
    const [ux, uy] = [p(0, n - 1, 0) - p(0, 0, 0), p(0, n - 1, 1) - p(0, 0, 1)];
    const [vx, vy] = [p(n - 1, 0, 0) - p(0, 0, 0), p(n - 1, 0, 1) - p(0, 0, 1)];
    const [dx, dy, size] = [x - p(0, 0, 0), y - p(0, 0, 1), ux * vy - uy * vx];
    const j = clamp(Math.round(((dx * vy - dy * vx) / size) * (n - 1)), 1, n - 2);
    const i = clamp(Math.round(((ux * dy - uy * dx) / size) * (n - 1)), 1, n - 2);
    const [a, b] = [p(i, j + 1, 2) - p(i, j - 1, 2), p(i + 1, j, 2) - p(i - 1, j, 2)];
    const k = (n - 1) / 2 / size;
    return [(a * vy - b * uy) * k, -(b * ux - a * vx) * k];
  }

  /** The finest tile over a spot, and the point of its net that is nearest. */
  #under(tiles: readonly Tile[], x: number, z: number): { tile: Tile; k: number; high: number } | undefined {
    let best: { tile: Tile; k: number; high: number } | undefined;
    for (const tile of tiles) {
      if (best && tile.level <= best.tile.level) continue;
      const { off } = this.#lay(tile);
      if (Math.hypot(off[0] - x, off[2] - z) > tile.wide) continue;
      const { n, at } = tile.ground;
      let [near, k] = [(tile.wide / n) * 1.5, -1];
      for (let i = 0; i < n * n; i++) {
        const d = Math.hypot(at[i * 3]! + off[0] - x, -at[i * 3 + 1]! + off[2] - z);
        if (d < near) [near, k] = [d, i];
      }
      if (k >= 0) best = { tile, k, high: at[k * 3 + 2]! };
    }
    return best;
  }
  /** What one goes into at a point of a tile. Out on open water that is not known yet. */
  #madeOf({ tile, k }: { tile: Tile; k: number }): string | undefined {
    const { settings, ground } = tile;
    const own = settings[ground.whose[k]!];
    const part = ground.patch[k]!;
    return own && part !== WATER ? ruled(own, part, tile.above).made : undefined;
  }
  /**
   * Two small groups of what lives in this country, near the spot. On the whole of the land animals are so few that one
   * could look for a day and not meet any. These are as likely as the rest, and the same whenever one comes back.
   */
  #company(known: Known, tiles: readonly Tile[]): readonly Near[] {
    const [sx, sz] = this.#spot;
    const here = this.#under(tiles, sx, sz);
    if (!here) return [];
    const { settings, ground } = here.tile;
    const seed = Math.round(this.#at[0] * 1e3) * 7 + Math.round(this.#at[1] * 1e3) * 13;
    const many = new Map<string, number>();
    for (const p of settings[ground.whose[here.k]!]?.patches ?? [])
      if (p.like !== 'water')
        for (const h of p.holds)
          if (known.looks[h.kind]?.pace) {
            const [a, b] = typeof h.many === 'number' ? [h.many, h.many] : h.many;
            many.set(h.kind, Math.max(many.get(h.kind) ?? 0, a + b));
          }
    const all = [...many]
      .map(([kind, n], i) => ({ kind, by: n ** 0.4 * (0.3 + chance(seed, i, 21)) }))
      .sort((a, b) => b.by - a.by);
    // where there are people, some of them are here too
    const people = (settings[ground.whose[here.k]!]?.patches ?? [])
      .flatMap((p) => p.holds.map((h) => h.kind))
      .find((kind) => known.looks[kind]?.shape === 'person');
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
        const on = this.#under(tiles, x, z) ?? here;
        const u = chance(i, 2, 25);
        const { at } = on.tile.ground;
        return {
          ...{ kind, key: `${kind} ${j}`, ...told(known, kind), seed: i },
          ...{ look, at: [x, on.high - 0.03 + aloft(look, i), z] as Vec },
          turn: [facing(look, i), gaitOf(look, kind, i, chance(i, 1, 5)), 0] as Vec,
          ...{ tall: mix(high[0], high[1], u), wide: mix(wide[0], wide[1], u) },
          lean: this.#slope(on.tile, at[on.k * 3]!, at[on.k * 3 + 1]!),
        };
      });
    });
  }

  /** Those who stand on the tiles, within a few steps of the spot. */
  #passing(known: Known, tiles: readonly Tile[], year: number): readonly Near[] {
    const [sx, sz] = this.#spot;
    const near: Near[] = [];
    for (const tile of tiles) {
      const { own, off } = this.#lay(tile);
      if (Math.hypot(off[0] - sx, off[2] - sz) > tile.wide + REACH) continue;
      const { things } = tile;
      for (const { kind, first, count } of things.runs) {
        const look = known.looks[kind];
        if (!look?.pace || look.shape === 'house' || look.shape === 'flier') continue;
        for (let i = first; i < first + count; i++) {
          const [a, b, h] = [0, 1, 2].map((c) => things.at[i * 3 + c]!) as Three;
          const at = [0, 1, 2].map(
            (r) => own[r * 3]! * a + own[r * 3 + 1]! * (h - 0.03) - own[r * 3 + 2]! * b + off[r]!,
          ) as unknown as Vec;
          const part = grown(year, things.from[i]!, things.to[i]!, known.nature.kinds[kind]!.grows);
          if (part < 0.5 || Math.hypot(at[0] - sx, at[2] - sz) > REACH) continue;
          const seed = things.seed[i]!;
          near.push({
            ...{ kind, key: `${kind} ${seed}`, ...told(known, kind), seed, look, at, loose: true },
            ...{ tall: things.high[i]! * part, wide: things.wide[i]! * part },
            lean: this.#slope(tile, a, b),
            turn: [facing(look, seed), gaitOf(look, kind, seed, chance(seed, 1, 7)), 0],
          });
        }
      }
    }
    return near;
  }

  /** A tree to go up to: the one that the leaf hangs from, or else the nearest one with bark that stands before the eye. */
  #tree(known: Known, s: Scene, tiles: readonly Tile[], year: number): readonly Near[] {
    const [sx, sz] = this.#spot;
    if (s.trees && s.tree && barked(known.kinds.get(s.tree))) {
      const { tall, wide, at, turn } = SPOT_TREE;
      const seed = Math.round(this.#at[0] * 1e3) * 3 + Math.round(this.#at[1] * 1e3) * 11;
      return [
        {
          ...{
            kind: s.tree,
            key: `${s.tree} here`,
            ...told(known, s.tree),
            seed,
            look: known.looks[s.tree]!,
          },
          ...{ at: [sx + at[0], (this.#base ?? 0) + at[1], sz + at[2]] as Vec, tall, wide, turn },
          ...{ lean: [0, 0] as const, bole: models.broadleaf[0]!.bole! },
        },
      ];
    }
    let best: Near | undefined;
    let least = REACH;
    for (const tile of tiles) {
      const { own, off } = this.#lay(tile);
      if (Math.hypot(off[0] - sx, off[2] - sz) > tile.wide + REACH) continue;
      const { things } = tile;
      for (const { kind, first, count } of things.runs) {
        const look = known.looks[kind];
        if (look?.shape !== 'broadleaf' && look?.shape !== 'conifer') continue;
        if (!barked(known.kinds.get(kind))) continue;
        for (let i = first; i < first + count; i++) {
          const [a, b] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
          const y = things.at[i * 3 + 2]! - (a * a + b * b) / 2 / EARTH - 0.03;
          const at = [0, 1, 2].map(
            (r) => own[r * 3]! * a + own[r * 3 + 1]! * y - own[r * 3 + 2]! * b + off[r]!,
          ) as unknown as Vec;
          // it is looked for a little way before the eye, where it can be seen from above
          const far = Math.hypot(at[0] - sx, at[2] - sz + 8);
          if (far > least) continue;
          const part = grown(year, things.from[i]!, things.to[i]!, known.nature.kinds[kind]!.grows);
          const tall = things.high[i]! * part;
          if (tall < 5) continue;
          least = far;
          const seed = things.seed[i]!;
          const list = models[look.shape];
          best = {
            ...{ kind, key: `${kind} ${seed}`, ...told(known, kind), seed, look, at, tall },
            wide: things.wide[i]! * part * (look.shape === 'broadleaf' ? 1.2 : 1),
            ...{ lean: [0, 0], turn: [things.turn[i]!, chance(seed, 1, 7), 0] },
            bole: list[Math.floor(chance(seed, 3, 7) * list.length)]!.bole!,
          };
        }
      }
    }
    return best ? [best] : [];
  }

  /** For how long those have walked that are up by day, by night and always, in seconds. */
  readonly #walked = { day: 0, night: 0, any: 0 };
  #last = { ago: 0, sec: 0 };
  /** Nobody is seen to hurry, however fast time goes, and when it stands still, they do too. */
  #walk(o: Look): void {
    const [went, watched] = [(this.#last.ago - o.ago) * 3.15576e7, o.sec - this.#last.sec];
    this.#last = { ago: o.ago, sec: o.sec };
    const by = clamp(went, 0, clamp(watched, 0, 0.1) * 3);
    this.#walked.day += by * o.light.day;
    this.#walked.night += by * (1 - o.light.day);
    this.#walked.any += by;
  }

  /** Everything that stands on the tiles, one crowd for each shape, and the tree over the spot with its leaf. */
  #grow(
    known: Known,
    s: Scene,
    tiles: readonly Tile[],
    high: number,
    year: number,
    inks: Look['inks'],
    eye: Vec,
    focal: number,
  ): void {
    // the leaf, and the tree that it hangs from
    const near =
      !s.leaf || this.wet ? 0 : high < 90 && !this.below && !this.#chosen ? 2 : high < HOLD ? 1 : 0;
    const [mx, mz] = near ? this.#spot : [0, 0];
    const far = high > 1300 ? 2 : high > 420 ? 1 : 0;
    // how fine each thing is drawn goes by how large it looks, which is worked out anew once the eye has moved by a part of its height
    const step = Math.log(Math.max(high, 1)) / Math.log(1.2);
    const pace = 1.2 ** Math.round(step) * 0.2;
    const stood = [
      Math.round(step),
      Math.round(eye[0] / pace),
      Math.round(eye[2] / pace),
      Math.round(focal / 50),
    ];
    const key = `${s.id} ${near} ${mx} ${mz} ${far} ${this.#chosen?.key} ${stood.join()} ${this.#base?.toFixed(2)} ${inks.paper![0]} ${tiles.map((t) => this.#number(t)).join()}`;
    if (key === this.#stood) return;
    this.#stood = key;
    this.#near =
      high < HOLD && !this.wet
        ? [
            ...this.#company(known, tiles),
            ...this.#passing(known, tiles, year),
            ...this.#tree(known, s, tiles, year),
          ]
        : [];
    // from close by nothing may move any more, however much finer the ground gets
    const held = this.#chosen;
    if (held) {
      const again = this.#near.find((n) => n.key === held.key);
      if (again && high > 3) [this.#chosen, this.#skin] = [again, skinOf(again)];
      else this.#near = [...this.#near.filter((n) => n !== again), held];
    }
    const crowds = new Map<string, Crowd>();
    const put = (
      shape: Shape,
      kind: number,
      reach: number,
      n: readonly number[],
      more: Partial<Crowd> = {},
    ): void => {
      const k = `${shape.key} ${kind}`;
      let c = crowds.get(k);
      if (!c) {
        c = { shape, kind, reach, data: [], outline: 1, sway: 0, ...more };
        crowds.set(k, c);
      }
      for (const v of n) c.data.push(v);
      c.data.push(lean[0], lean[1]);
    };
    let lean: readonly [number, number] = [0, 0];
    const { life, ochre, matter, warm, hot, paper, ink } = inks as Record<string, Vec>;
    const bark = blend(matter!, ochre!, 0.4);
    // what is alive keeps its own colour, only a little nearer to the page
    const goer = (
      look: Kin,
      kind: string,
      i: number,
      at: Vec,
      tall: number,
      wide: number,
      turn: Vec,
      by: number,
      held?: true,
    ): void => {
      const away = Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]);
      const { fine, plain } = drawingOf(look, kind, i);
      const m = (Math.max(tall, wide) * focal) / Math.max(away, 0.1) < 60 ? plain : fine;
      const { colours } = look;
      const colour = colours[Math.floor(chance(i, 9, 7) * colours.length)] ?? look.colour;
      const { pace = 1, awake = 'any' } = look;
      const steps = Math.max(1, Math.round(pace * 2));
      put(
        { ...m, key: `${m.key}/${awake}${steps}${held ? '/held' : ''}` },
        look.shape === 'person' ? 6 : 5,
        1e6,
        [...at, wide, tall, wide, ...turn, ...blend(tint(colour), by < 0.3 ? warm! : paper!, 0.22)],
        {
          ...{ pace: steps / 2, awake, person: look.shape === 'person', ...(held && { held }) },
          ...(look.shape === 'flier' && { beats: flierOf(kind, look.ratio).beats, span: wide }),
        },
      );
    };
    if (high < HOLD && !this.wet)
      for (const one of this.#near) {
        if (one.bole) {
          const { at, wide, tall, turn } = one;
          put(one.bole, 7, 1e6, [...at, wide, tall, wide, ...turn, ...blend(tint(BARK), paper!, 0.1)]);
          continue;
        }
        const held = one.key === this.#chosen?.key || undefined;
        if (one.loose && !held) continue;
        lean = one.lean;
        goer(
          one.look,
          one.kind,
          one.seed,
          one.at,
          one.tall,
          one.wide,
          one.turn,
          chance(one.seed, 4, 5),
          held,
        );
      }
    for (const tile of tiles) {
      const { own, off } = this.#lay(tile);
      const { things } = tile;
      for (const { kind, first, count } of things.runs) {
        const look = known.looks[kind];
        if (!look) continue;
        const { grows } = known.nature.kinds[kind]!;
        const goes = GOES.has(look.shape);
        const list = goes || look.shape === 'house' ? [] : models[look.shape as keyof typeof models];
        for (let i = first; i < first + count; i++) {
          const part = grown(year, things.from[i]!, things.to[i]!, grows);
          if (part < 0.03) continue;
          const [a, b] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
          const y = things.at[i * 3 + 2]! - (a * a + b * b) / 2 / EARTH - 0.03;
          const at = [0, 1, 2].map(
            (r) => own[r * 3]! * a + own[r * 3 + 1]! * y - own[r * 3 + 2]! * b + off[r]!,
          );
          if (high < 1000) lean = this.#slope(tile, a, b);
          const [tall, wide] = [things.high[i]! * part, things.wide[i]! * part];
          const away = Math.hypot(at[0]! - eye[0], at[1]! - eye[1], at[2]! - eye[2]);
          const large = (Math.max(tall, wide) * focal) / Math.max(away, 0.1);
          const by = (k: number): number => chance(things.seed[i]!, k, 7);
          // the last of the three says from how near it is there: 2 and its rank
          const turn = [things.turn[i]!, by(1), 2 + things.rank[i]!];
          if (look.shape === 'house') {
            if (large < 1.2) continue;
            const way = built[kind];
            if (way) {
              const f: Form = forms[way[0]];
              const deep = Math.min(wide * f.deep, f.most ?? 1e6);
              const age = by(2);
              const n = (k: number): number[] => {
                const c = tint(look.colours[k] ?? look.colour);
                return [
                  ...at,
                  wide,
                  tall,
                  deep,
                  ...turn,
                  ...blend(c, age < 0.5 ? warm! : paper!, 0.08 + 0.16 * age),
                ];
              };
              const more = { outline: far > 1 ? 0 : f.round ? 0.8 : 1 };
              const kind_ = f.round ? 0 : 2;
              if (f.walls) put(f.walls, kind_, 1e6, n(way[1]), more);
              if (f.roof) put(f.roof, kind_, 1e6, n(way[2]), more);
              if (f.holes && !far)
                put(f.holes, 4, 1e6, [...n(0).slice(0, 9), ...blend(ink!, paper!, 0.2)], { outline: 0 });
              continue;
            }
            const n = (tint: Vec): number[] => [...at, wide, tall / 1.62, 10, ...turn, ...tint];
            const brick = blend(blend(hot!, matter!, 0.42), by(2) < 0.2 ? paper! : warm!, 0.3);
            const outline = far > 1 ? 0 : 1;
            put(house.walls, 2, 1e6, n(brick), { outline });
            put(house.roof, 2, 1e6, n(blend(matter!, ink!, 0.12)), { outline });
            if (!far) put(house.holes, 4, 1e6, n(blend(ink!, paper!, 0.25)), { outline: 0 });
            continue;
          }
          if (goes) {
            const who = things.seed[i]!;
            const turn_: Vec = [turn[0]!, gaitOf(look, kind, who, turn[1]!), turn[2]!];
            const over: Vec = [at[0]!, at[1]! + aloft(look, who), at[2]!];
            if (this.#chosen?.key !== `${kind} ${who}`) goer(look, kind, who, over, tall, wide, turn_, by(4));
            continue;
          }
          const m = list[Math.floor(by(3) * list.length)]!;
          const cone = look.shape === 'conifer';
          const leafy = cone || look.shape === 'broadleaf';
          const green = blend(
            blend(life!, ochre!, 0.06 + 0.22 * by(4)),
            cone ? ink! : paper!,
            cone ? 0.14 : 0.14 * by(5),
          );
          const across = wide * (look.shape === 'broadleaf' ? 1.2 : 1);
          const row = [...at, across, tall, across, ...turn];
          // those that are in leaf in the same months change together
          const { months } = look;
          const own_ = (x: Shape): Shape => (months ? { ...x, key: `${x.key}/${months.join()}` } : x);
          const when = months && { months };
          if (m.plain && large < FINE) {
            const small = large < SMALL;
            put(own_(small ? (m.tiny ?? m.plain) : m.plain), 1, 1e6, [...row, ...green], {
              ...when,
              outline: small ? 0 : far > 1 ? 0.35 : 0.7,
            });
            continue;
          }
          if (m.wood) put(m.wood, 0, 1e6, [...row, ...bark], { sway: 0.2 });
          // what is low is a little darker than the ground that it stands on
          put(own_(m.green), leafy ? 1 : 0, 1e6, [...row, ...(leafy ? green : blend(green, ink!, 0.24))], {
            outline: leafy ? 1 : 0,
            sway: leafy ? 0.35 : 9,
            ...(!leafy && { two: true }),
            ...when,
          });
        }
      }
    }
    const level = this.#base ?? 0;
    lean = [0, 0];
    // ---- the tree over the spot, which the twig belongs to
    if (near && s.trees) {
      const m = models.broadleaf[0]!;
      const { at, tall, wide, turn } = SPOT_TREE;
      const row = [mx + at[0], level + at[1], mz + at[2], wide, tall, wide, ...turn];
      put(m.wood!, 0, 1e6, [...row, ...bark], { sway: 0.2 });
      put(m.green, 1, 1e6, [...row, ...blend(life!, ochre!, 0.1)], { sway: 0.35 });
    }
    // ---- the twig over the spot
    if (near > 1 && s.leaf) {
      const y = level + upOf(s);
      const { leaf } = s;
      const green = blend(life!, paper!, 0.12);
      put(twig, 0, 1e6, [mx, y, mz, 1, 1, 1, 0, 0.3, 0, ...bark], { outline: 1 });
      const blade = this.#leaf(leaf);
      for (const l of leaves)
        put(
          { ...blade, key: `${blade.key}/${leaves.indexOf(l)}` },
          3,
          1e6,
          [
            mx + l.at[0],
            y + l.at[1],
            mz + l.at[2],
            ...Array(3).fill(leaf.long * l.size),
            0,
            chance(leaves.indexOf(l), 1, 2),
            0,
            ...blend(green, ochre!, 0.2 * chance(leaves.indexOf(l), 5, 2)),
          ],
          { own: l.turn, two: true, outline: 0 },
        );
      // the one in the middle lies square to the light and to the eye
      const [c, d] = [Math.cos(LEAN), Math.sin(LEAN)];
      const turn: Mat = [1, 0, 0, 0, c, -d, 0, d, c];
      put(
        { ...blade, key: `${blade.key}/this` },
        3,
        1e6,
        [mx, y, mz, ...Array(3).fill(leaf.long), 0, 0.5, 0, ...green],
        { own: turn, two: true, outline: 0 },
      );
    }
    this.#crowds = [...crowds.values()];
    for (const c of this.#crowds) this.#send(c);
  }
  #blades = new Map<number, Shape>();
  #leaf({ lobes }: Leaf): Shape {
    if (!this.#blades.has(lobes)) this.#blades.set(lobes, leaf(lobes));
    return this.#blades.get(lobes)!;
  }
  #send(c: Crowd): void {
    const { gl } = this.#chip;
    let h = this.#shapes.get(c.shape.key);
    if (!h) {
      const [vao, buffer, each] = [gl.createVertexArray()!, gl.createBuffer()!, gl.createBuffer()!];
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, c.shape.corners, gl.STATIC_DRAW);
      const order = orderOf(c.shape);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
      let from = 0;
      [3, 3, 3, 2, 3].forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 56, from);
        from += n * 4;
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, each);
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(5 + i);
        gl.vertexAttribPointer(5 + i, 3, gl.FLOAT, false, EACH * 4, i * 12);
        gl.vertexAttribDivisor(5 + i, 1);
      }
      gl.enableVertexAttribArray(9);
      gl.vertexAttribPointer(9, 2, gl.FLOAT, false, EACH * 4, 48);
      gl.vertexAttribDivisor(9, 1);
      gl.bindVertexArray(null);
      h = { buffer, count: order.length, vao, each };
      this.#shapes.set(c.shape.key, h);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, h.each);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(c.data), gl.DYNAMIC_DRAW);
  }

  /** The rivers that were written down for this part of the Earth. The widest setting knows the whole of them. */
  #river(known: Known, year: number): Waters | undefined {
    const mine = known.nature.settings
      .filter(
        (w) =>
          w.known?.length && year >= (w.from ?? -1e99) && year < (w.to ?? 1e99) && w.where && 'at' in w.where,
      )
      .filter((w) => {
        const [x, y, z] = inFrame(this.#home, fromLonLat((w.where as { at: LonLat }).at), EARTH);
        return z > -1e6 && Math.hypot(x, y) < 4e5;
      })
      .map((w) => {
        if (!this.#waters.has(w.id)) this.#waters.set(w.id, watersOf(w, this.#home));
        return this.#waters.get(w.id)!;
      });
    return mine.sort((a, b) => b.many - a.many)[0];
  }

  draw(s: Scene, o: Look): void {
    const known = this.#known;
    if (o.fade < 0.01 || !known) return;
    this.#frames++;
    const { high, view: V } = o;
    const eyeAt = (): Vec => {
      const aim = this.#aim(o.at, high, this.#up);
      return [aim[0] + V[6] * high, aim[1] + V[7] * high, aim[2] + V[8] * high];
    };
    const up = this.wet || this.below ? 0 : upOf(s);
    this.#up = this.whole || high > 90 ? up : this.#up + (up - this.#up) * (1 - Math.exp(-o.dt * 5));
    if (this.#chosen) {
      if (high > 120) this.#leaving = true;
      this.#turned = this.whole ? 1 : clamp(this.#turned + ((this.#leaving ? -1 : 1) * o.dt) / TURNING);
      if (this.#leaving && !this.#turned) [this.#chosen, this.#leaving] = [undefined, false];
    }
    let eye = eyeAt();
    // whether a ball can be in the picture
    // the point that is looked at is not always in the middle of the page, so it goes by the corner furthest from it
    const [lx, ly, mx, my] = o.lens;
    const slack = Math.hypot((1 + Math.abs(mx)) / lx, (1 + Math.abs(my)) / ly) + 0.12;
    // all of it is told from the spot, and not from where the frame is: in the mountains that can lie a kilometre higher
    const sees =
      ([sx, sz]: readonly [number, number], floor: number) =>
      (p: Vec, wide: number): boolean => {
        // the ground at the spot is always wanted, because how high the eye goes is measured from it
        if (Math.hypot(p[0], p[1]) < wide) return true;
        const d: Vec = [p[0] + sx - eye[0], p[2] + floor - eye[1], sz - p[1] - eye[2]];
        const [x, y, z] = [0, 3, 6].map((r) => V[r]! * d[0] + V[r + 1]! * d[1] + V[r + 2]! * d[2]) as Three;
        return z < wide && Math.hypot(x, y) - wide * 1.5 < Math.max(0, -z) * slack;
      };
    const year = this.#dated(2026 - o.ago, o.speed);
    // the air hides what is further off than this, so nothing is grown there
    const over = Math.max(high * 0.02, V[7] * high);
    const air = 1100 + 26 * over + Math.sqrt(over) * 260;
    const look = (): readonly Tile[] => {
      const at = this.#around(this.#spot);
      const [sx, sz] = this.#spot;
      const floor = known.land.high(at);
      return known.land.look({
        // how high the eye is over the ground there, and not over the sea
        ...{ at, eye: [eye[0] - sx, sz - eye[2], eye[1] - floor], fine: 1 / o.focal },
        ...{ reach: Math.min(3e5, air * 5 + 4000), year, sees: sees([sx, sz], floor) },
      });
    };
    this.#ask = look;
    let tiles = look();
    this.#level(tiles, o.at, high);
    this.#before(tiles, year, high);
    // for one picture everything has to be in its place at once
    for (let i = 0; this.whole && i < 2; i++) {
      eye = eyeAt();
      tiles = look();
      this.#level(tiles, o.at, high);
    }
    const here = high < HOLD ? this.#under(tiles, ...this.#spot) : undefined;
    if (here) this.under = this.#madeOf(here);
    this.#grow(known, s, tiles, high, year, o.inks, eye, o.focal);
    eye = eyeAt();
    this.#eye = eye;
    const { gl } = this.#chip;
    const from = (p: Vec): Vec => [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    this.#walk(o);
    const { light } = o;
    const night = 1 - light.day;
    // from high up the whole country is in one light, and only from close by there is a sky over it
    const low = light.hours * smooth(9e4, 1.2e4, high);
    const { paper, sea, hot, ink } = o.inks as Record<string, Vec>;
    const dusky = blend(blend(paper!, sea!, o.dark ? 0.22 : 0.2), hot!, light.glow * 0.3);
    const late = o.dark ? blend(paper!, [0, 0, 0], 0.35) : blend(blend(paper!, sea!, 0.75), ink!, 0.28);
    const haze = blend(paper!, blend(dusky, late, night), low);
    const top = blend(
      paper!,
      blend(blend(paper!, sea!, o.dark ? 0.4 : 0.45), blend(late, ink!, o.dark ? 0 : 0.2), night),
      low,
    );
    if (low > 0.01)
      this.#chip.sheet(this.#sky, {
        ...{ lens: o.lens, page: o.page, haze, top, night: night * low, glow: light.glow * low },
        ...{ sun: light.sun, moon: light.moon, pole: light.pole, spin: light.spin, fade: low * o.fade },
        back: [V[0], V[3], V[6], V[1], V[4], V[7], V[2], V[5], V[8]],
      });
    const winter = s.snow * smooth(0.25, 0.8, light.winter);
    const same = {
      ...{ haze, night: night * low, glow: light.glow * low, snow: winter, sun: light.sun },
      ...{ view: V, lens: o.lens, fade: o.fade },
      near: [Math.log2(Math.max(high * 0.03, 1e-6)), Math.log2(6e5 + high * 4)],
      air,
      page: o.page,
      fine: 1 / o.focal,
    };
    this.#chip.nearest(() => {
      this.#chip.use(this.#land, {
        ...same,
        field: FIELD,
        level: this.#base ?? 0,
        corner: CORNER,
        // from far up the ground opens out from the spot, so that the coast on the globe is not lost before its time
        spread: high < 8e4 ? 1e9 : 2.4e5 * (8e4 / high) ** 1.1,
        // where the trees themselves are drawn, the ground under them is only ground
        crowns: smooth(1500, 5000, high),
        warmth: s.worked ? 0.3 : 0.9,
        autumn: s.snow > 0 && s.leaf ? leafed([4, 5, 6, 7, 8, 9, 10], light.season, o.south)[1] : 0,
      });
      const where = (name: string) => gl.getUniformLocation(this.#land.p, name);
      const [own, off, moved, streets, along] = ['own', 'off', 'moved', 'streets', 'along'].map(where) as [
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
      ];
      const water = this.#river(known, year);
      gl.uniform1i(where('many'), water?.many ?? 0);
      if (water?.many) {
        gl.uniform4fv(where('banks'), water.at);
        gl.uniform4fv(where('wides'), water.wides);
      }
      const cell = where('cell');
      for (const tile of tiles) {
        const l = this.#lay(tile);
        gl.uniform1f(cell, tile.wide / (tile.ground.n - 1));
        gl.uniformMatrix3fv(own, true, new Float32Array(l.own));
        gl.uniform3fv(off, new Float32Array(from(l.off)));
        gl.uniform3fv(moved, new Float32Array(l.off));
        const t = tile.streets;
        gl.uniform4f(streets, t?.over ?? 1e6, t?.up ?? 1e6, t?.x ?? 5e5, t?.y ?? 5e5);
        gl.uniform2f(along, t?.turn ?? 0, t?.wide ?? 0);
        gl.bindVertexArray(l.vao);
        gl.drawElements(gl.TRIANGLES, this.#order.count, gl.UNSIGNED_SHORT, 0);
      }
      if (o.fade < 0.99) return;
      const height = light.sun[1];
      const falls = high < 700 ? light.hours * smooth(0.02, 0.16, height) * 0.9 : 0;
      const told = (c: Crowd) => {
        const roam = c.pace ? 3 + c.pace * 2 : 0;
        const [leaves, turned] = c.months ? leafed(c.months, light.season, o.south) : [1, 0];
        const at = c.awake === 'day' ? 'day' : c.awake === 'any' || !c.awake ? 'any' : 'night';
        const gone = roam ? (this.#walked[at] * c.pace!) / (roam * 2.2) : 0;
        return {
          ...same,
          off: from([0, 0, 0]),
          own: c.own ?? STILL,
          reach: c.reach,
          sway: c.sway,
          kind: c.kind,
          lobes: s.leaf?.lobes ?? 0,
          clear: 17 * smooth(9, 26, high),
          // the others who stand about only make room for the eye itself
          bush:
            this.#chosen && !c.held && c.kind !== 7
              ? (c.kind > 4 ? 0.7 : 1.6) * clamp(high, 1.2, 6) * smooth(0, 0.3, this.#turned)
              : 0,
          stay: c.held ? smooth(0, 1, this.#turned) : 0,
          ...{ roam, leaves, turned, gone },
          // what is small beats its wings faster
          beats: c.beats ?? 0,
          beat: c.beats ? (gone * roam * 1.1) / Math.sqrt(c.span ?? 1) : 0,
          // people go in at night, and what hunts by night hides by day
          up: c.held
            ? 1
            : c.person
              ? smooth(0.25, 0.7, light.day)
              : c.awake === 'night'
                ? smooth(0.7, 0.3, light.day)
                : 1,
        };
      };
      if (falls > 0.01) {
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.MIN);
        for (const c of this.#crowds) {
          if (c.kind === 3 || c.kind === 4) continue;
          const h = this.#shapes.get(c.shape.key)!;
          gl.bindVertexArray(h.vao);
          this.#chip.use(this.#stand, { ...told(c), hull: 0, shade: falls });
          gl.drawElementsInstanced(gl.TRIANGLES, h.count, gl.UNSIGNED_SHORT, 0, c.data.length / EACH);
        }
        gl.blendEquation(gl.FUNC_ADD);
      }
      for (const c of this.#crowds) {
        const h = this.#shapes.get(c.shape.key)!;
        const n = c.data.length / EACH;
        gl.bindVertexArray(h.vao);
        const values = { ...told(c), shade: 0 };
        if (c.outline) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.FRONT);
          this.#chip.use(this.#stand, { ...values, hull: c.outline });
          gl.drawElementsInstanced(gl.TRIANGLES, h.count, gl.UNSIGNED_SHORT, 0, n);
          gl.disable(gl.CULL_FACE);
        }
        if (!c.two) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
        }
        this.#chip.use(this.#stand, { ...values, hull: 0 });
        gl.drawElementsInstanced(gl.TRIANGLES, h.count, gl.UNSIGNED_SHORT, 0, n);
        gl.disable(gl.CULL_FACE);
      }
    });
    this.#forget();
  }
}
