import type { Step } from '@hkp/depths';
import { clamp } from '@hkp/engine';
import {
  frameAt,
  fromLonLat,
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
import { after, type Mat, type Shape, STILL, turned, type Vec } from '@hkp/solid';
import { smooth } from '../eye.ts';
import type { Chip, Program } from '../gl.ts';
import { type Crowd, Crowds, type Manner } from './crowds.ts';
import { type Light, leafed } from './light.ts';
import { leaf, leaves, models, twig } from './models.ts';
import { type Found, gather, type Look as Kin } from './nature.ts';
import {
  BARK,
  company,
  LEAN,
  type Near,
  type Other,
  passing,
  REACH,
  SPOT_TREE,
  skinOf,
  tree,
  type Under,
  under,
} from './near.ts';
import { boxOf, type Net, Nets } from './nets.ts';
import { CORNER, chance, FIELD, type Leaf, type Scene, type Spot } from './setting.ts';
import { BANKS, LAND, OVER, STAND } from './shaders.ts';
import { blend, boxed, type Eye, type Place, Things, tint } from './things.ts';

export { COATS, LEAN, type Other } from './near.ts';

const EARTH = 6.371e6;
/** Where on the twig the leaf hangs that the eye goes into, from the ground at the spot, in metres. */
const UP = 2.7;
const upOf = (s: Scene): number => (s.trees ? UP : s.leaf ? 0.45 : 0);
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
/** How high the name of a tree stands beside it, in metres. */
const SIGN = 2.3;
/** How long it takes to turn from the leaf to somebody else, in seconds. */
const TURNING = 1.5;
/** What lies round the tree over the spot is left free. */
const FREE = 5;
/** What a leaf looks like that hangs from the twig. */
const BLADE: Manner = { kind: 3, outline: [0, 0, 0], two: true };
/** So many tiles are kept, and those that nobody has looked at for so many pictures are let go of. */
const [KEEP, LONG] = [600, 60];
/** A tile, where it lies, and its ground on the chip once somebody has seen it. */
interface Laid extends Place {
  readonly tile: Tile;
  own: Mat;
  off: Vec;
  readonly middle: Vec;
  readonly half: Vec;
  net: Net | undefined;
  used: number;
}
type Three = [number, number, number];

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

/** The ground and all that stands on it, grown from the place and the date alone. */
export class Ground {
  readonly #chip: Chip;
  readonly #land: Program;
  readonly #stand: Program;
  readonly #sky: Program;
  readonly #nets: Nets;
  readonly #crowds: Crowds;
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
    this.#things = new Things(this.#crowds, found);
  });
  #things: Things | undefined;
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
    this.#met = '';
    this.#stood = [];
    this.wet = false;
    for (const l of this.#laid.values()) Object.assign(l, this.#place(l.tile));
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
    const [lon, lat] = this.#around(this.#spot);
    // where an old sea was is known best from what has been grown there
    const id = old ? known?.land.rules([lon, lat], this.#year)?.setting.id : undefined;
    const shore = known?.shore(lon, lat, year);
    const when = old ? ago.toPrecision(5) : Math.round(ago / 5);
    const water = shore?.is === 'lake' ? (shore.lake?.name ?? shore.size) : shore?.is;
    const key = [lon.toFixed(2), lat.toFixed(2), when, id, known?.has(year), water].join();
    if (key !== this.#seen.key) this.#seen = { key, scene: known?.scene(lon, lat, year, id) };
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
  /** How high the ground is at the spot. It follows the tiles as they get finer. */
  #base: number | undefined;

  constructor(chip: Chip) {
    this.#chip = chip;
    this.#land = chip.program(LAND);
    this.#stand = chip.program(STAND);
    this.#sky = chip.program(OVER);
    this.#nets = new Nets(chip);
    this.#crowds = new Crowds(chip);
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

  /** Finds out where a tile lies, once. */
  #lay(tile: Tile): Laid {
    let own = this.#laid.get(tile);
    if (!own) {
      own = { tile, ...this.#place(tile), ...boxOf(tile), net: undefined, used: 0 };
      this.#laid.set(tile, own);
    }
    own.used = this.#frames;
    return own;
  }
  #forget(): void {
    if (this.#laid.size < KEEP) return;
    for (const [tile, { used, net }] of this.#laid) {
      if (used > this.#frames - LONG) continue;
      if (net) this.#nets.drop(net);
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

  /** What one goes into at a point of a tile. Out on open water that is not known yet. */
  #madeOf({ tile, k }: Under): string | undefined {
    const { settings, ground } = tile;
    const own = settings[ground.whose[k]!];
    const part = ground.patch[k]!;
    return own && part !== WATER ? ruled(own, part, tile.above).made : undefined;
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

  #met = '';
  /** Finds out who is near the spot, whenever that can have changed. */
  #meet(known: Known, s: Scene, tiles: readonly Laid[], high: number, year: number): void {
    if (high >= HOLD || this.wet) {
      this.#met = '';
      this.#near = [];
      return;
    }
    const [sx, sz] = this.#spot;
    const level = this.#base ?? 0;
    const close = tiles.filter(({ tile, off }) => Math.hypot(off[0] - sx, off[2] - sz) < tile.wide + REACH);
    const key = `${s.id} ${sx} ${sz} ${year} ${this.#chosen?.key} ${close.map(({ tile }) => tile.id).join()}`;
    const held = this.#chosen;
    if (key === this.#met) {
      // the tree over the spot stands on the ground, which is known better and better
      const up = level - this.#stands;
      if (!up) return;
      this.#stands = level;
      this.#near = this.#near.map((n) => {
        if (!n.key.endsWith(' here') || (n.key === held?.key && high < 3)) return n;
        const own = { ...n, at: [n.at[0], n.at[1] + up, n.at[2]] as Vec };
        if (n.key === held?.key) {
          this.#chosen = own;
          this.#skin = [this.#skin[0], this.#skin[1] + up, this.#skin[2]];
        }
        return own;
      });
      return;
    }
    this.#met = key;
    this.#stands = level;
    const spot = { home: this.#at, at: this.#spot, high: level };
    this.#near = [
      ...company(known, close, spot),
      ...passing(known, close, spot, year),
      ...tree(known, s, close, spot, year),
    ];
    if (!held) return;
    // from close by nothing may move any more, however much finer the ground gets
    const again = this.#near.find((n) => n.key === held.key);
    if (again && high > 3) [this.#chosen, this.#skin] = [again, skinOf(again)];
    else this.#near = [...this.#near.filter((n) => n !== again), held];
  }
  /** How high the spot was when those who are near were put there. */
  #stands = 0;

  /** The numbers that the last crowds were put together from. */
  #stood: readonly unknown[] = [];
  /** Puts together what can be seen of all that stands about: on the tiles, near the spot, and the tree with its leaf. */
  #gather(s: Scene, tiles: readonly Laid[], o: Look, eye: Eye): void {
    const things = this.#things!;
    const { high } = o;
    // the leaf, and the tree that it hangs from
    const near =
      !s.leaf || this.wet ? 0 : high < 90 && !this.below && !this.#chosen ? 2 : high < HOLD ? 1 : 0;
    const held = this.#chosen;
    const { at, view, lens, shadow } = eye;
    const now: readonly unknown[] = [
      ...[near, this.#base, held, this.#near, s.id, o.inks.paper![0], eye.year, eye.far, eye.clear, eye.dpr],
      ...[
        ...at,
        ...view,
        ...lens,
        eye.focal,
        shadow && Math.round(shadow[0] * 20),
        shadow && Math.round(shadow[1] * 20),
      ],
      ...tiles,
    ];
    if (now.length === this.#stood.length && now.every((v, i) => v === this.#stood[i])) return;
    this.#stood = now;
    things.dye(o.inks);
    this.#crowds.whole = this.whole;
    this.#crowds.clear();
    // the nearest first, so that what they hide need not be coloured
    const far = new Map(
      tiles.map((l) => [l, Math.hypot(l.off[0] - at[0], l.off[1] - at[1], l.off[2] - at[2])]),
    );
    for (const l of [...tiles].sort((a, b) => far.get(a)! - far.get(b)!)) things.tile(l.tile, l, eye, held);
    const [paper, ochre, life] = ['paper', 'ochre', 'life'].map((k) => o.inks[k]!) as [Vec, Vec, Vec];
    for (const n of this.#near) {
      const { bole, tall, wide, turn } = n;
      if (bole) {
        const colour = blend(tint(BARK), paper, 0.1);
        things.one(
          bole,
          { kind: 7, outline: [1, 1, 1] },
          { at: n.at, size: [wide, tall, wide], turn, colour },
          eye,
        );
      } else if (n.key === held?.key) things.goer(n, chance(n.seed, 4, 5), eye, true);
      else if (!n.loose) things.goer(n, chance(n.seed, 4, 5), eye);
    }
    const [mx, mz] = this.#spot;
    const level = this.#base ?? 0;
    // ---- the tree over the spot, which the twig belongs to
    if (near && s.trees) {
      const { at: p, tall, wide, turn } = SPOT_TREE;
      const own = { at: [mx + p[0], level + p[1], mz + p[2]] as Vec, size: [wide, tall, wide] as Vec, turn };
      const { wood, green } = models.broadleaf[0]!;
      things.one(wood!, { kind: 0, outline: [1, 1, 1], sway: 0.2 }, { ...own, colour: things.bark }, eye);
      things.one(
        green,
        { kind: 1, outline: [1, 1, 1], sway: 0.35 },
        { ...own, colour: blend(life, ochre, 0.1) },
        eye,
      );
    }
    // ---- the twig over the spot
    if (near > 1 && s.leaf) {
      const y = level + upOf(s);
      const { long } = s.leaf;
      const green = blend(life, paper, 0.12);
      const wood = { at: [mx, y, mz], size: [1, 1, 1], turn: [0, 0.3, 0], colour: things.bark } as const;
      things.one(twig, { kind: 0, outline: [1, 1, 1] }, wood, eye);
      const { leaf } = s;
      const blade = [`leaf${leaf.lobes}`, () => this.#leaf(leaf)] as const;
      const hang = (name: string, own: Mat, p: Vec, size: number, by: number, colour: Vec): void =>
        things.one(
          blade,
          { ...BLADE, own },
          { at: [mx + p[0], y + p[1], mz + p[2]], size: [size, size, size], turn: [0, by, 0], colour },
          ...([eye, `/${name}`] as const),
        );
      leaves.forEach((l, i) => {
        hang(
          `${i}`,
          l.turn,
          l.at,
          long * l.size,
          chance(i, 1, 2),
          blend(green, ochre, 0.2 * chance(i, 5, 2)),
        );
      });
      // the one in the middle lies square to the light and to the eye
      const [c, d] = [Math.cos(LEAN), Math.sin(LEAN)];
      hang('this', [1, 0, 0, 0, c, -d, 0, d, c], [0, 0, 0], long, 0.5, green);
    }
    this.#crowds.send();
    if (this.#crowds.behind) this.#stood = [];
  }
  #blades = new Map<number, Shape>();
  #leaf({ lobes }: Leaf): Shape {
    if (!this.#blades.has(lobes)) this.#blades.set(lobes, leaf(lobes));
    return this.#blades.get(lobes)!;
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
        ...{ reach: Math.min(3e5, air * 5 + 4000), year, date: 2026 - o.ago, sees: sees([sx, sz], floor) },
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
    const laid = tiles.map((t) => this.#lay(t));
    const here = high < HOLD ? under(laid, ...this.#spot) : undefined;
    if (here) this.under = this.#madeOf(here);
    this.#meet(known, s, laid, high, year);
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
      const where = (name: string) => this.#land.at.get(name)?.u ?? null;
      const [own, off, moved, streets, along, cell] = [
        ...[where('own'), where('off'), where('moved')],
        ...[where('streets'), where('along'), where('cell')],
      ] as const;
      const water = this.#river(known, year);
      gl.uniform1i(where('many'), water?.many ?? 0);
      if (water?.many) {
        gl.uniform4fv(where('banks[0]'), water.at);
        gl.uniform4fv(where('wides[0]'), water.wides);
      }
      for (const l of laid) {
        const { tile, own: M, off: P } = l;
        const p = from(P);
        const [dx, dy, dz] = [-p[0], -p[1], -p[2]];
        const at: Vec = [
          M[0] * dx + M[3] * dy + M[6] * dz,
          M[1] * dx + M[4] * dy + M[7] * dz,
          M[2] * dx + M[5] * dy + M[8] * dz,
        ];
        if (!boxed(after(V, M), at, l, o.lens)) continue;
        l.net ??= this.#nets.lay(tile);
        gl.uniform1f(cell, tile.wide / (tile.ground.n - 1));
        gl.uniformMatrix3fv(own, true, M);
        gl.uniform3f(off, ...p);
        gl.uniform3f(moved, ...P);
        const t = tile.streets;
        gl.uniform4f(streets, t?.over ?? 1e6, t?.up ?? 1e6, t?.x ?? 5e5, t?.y ?? 5e5);
        gl.uniform2f(along, t?.turn ?? 0, t?.wide ?? 0);
        this.#nets.draw(l.net);
      }
      if (o.fade < 0.99) return;
      const [sx, sy, sz] = light.sun;
      const falls = high < 700 ? light.hours * smooth(0.02, 0.16, sy) * 0.9 : 0;
      const clear = 17 * smooth(9, 26, high);
      const far = high > 1300 ? 2 : high > 420 ? 1 : 0;
      this.#gather(s, laid, o, {
        ...{ at: eye, view: V, lens: o.lens, focal: o.focal, dpr: gl.drawingBufferWidth / o.page[0], year },
        ...{ far, clear: clear * 0.6 },
        // as in the shader
        shadow: falls > 0.01 ? [-sx / Math.max(sy, 0.1), -sz / Math.max(sy, 0.1)] : undefined,
      });
      const chip = this.#chip;
      chip.use(this.#stand, { ...same, off: from([0, 0, 0]), clear, lobes: s.leaf?.lobes ?? 0, reach: 1e6 });
      const turned_ = smooth(0, 1, this.#turned);
      const tell = ({ manner: c }: Crowd): void => {
        const roam = c.pace ? 3 + c.pace * 2 : 0;
        const [leaves, turned] = c.months ? leafed(c.months, light.season, o.south) : [1, 0];
        const at = c.awake === 'day' ? 'day' : c.awake === 'any' || !c.awake ? 'any' : 'night';
        const gone = roam ? (this.#walked[at] * c.pace!) / (roam * 2.2) : 0;
        chip.tell(this.#stand, {
          ...{ own: c.own ?? STILL, sway: c.sway ?? 0, kind: c.kind, roam, leaves, turned, gone },
          // the others who stand about only make room for the eye itself
          bush:
            this.#chosen && !c.held && c.kind !== 7
              ? (c.kind > 4 ? 0.7 : 1.6) * clamp(high, 1.2, 6) * smooth(0, 0.3, this.#turned)
              : 0,
          stay: c.held ? turned_ : 0,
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
        });
      };
      const all = this.#crowds;
      if (falls > 0.01) {
        chip.tell(this.#stand, { hull: 0, shade: falls });
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.MIN);
        for (const c of all.now) {
          if (c.manner.kind === 3 || c.manner.kind === 4) continue;
          tell(c);
          // a shadow is flat, so what is small can throw one that is a little plainer
          for (const p of c.parts) all.draw(c, p, p.grade ? 1 : 0);
          if (c.shade) all.draw(c, c.shade);
        }
        gl.blendEquation(gl.FUNC_ADD);
      }
      chip.tell(this.#stand, { shade: 0 });
      for (const c of all.now) {
        if (!c.parts.length) continue;
        tell(c);
        const outline = c.manner.outline[far];
        if (outline) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.FRONT);
          chip.tell(this.#stand, { hull: outline });
          for (const p of c.parts) all.draw(c, p);
          gl.disable(gl.CULL_FACE);
        }
        if (!c.manner.two) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
        }
        chip.tell(this.#stand, { hull: 0 });
        for (const p of c.parts) all.draw(c, p);
        gl.disable(gl.CULL_FACE);
      }
    });
    this.#forget();
  }
}
