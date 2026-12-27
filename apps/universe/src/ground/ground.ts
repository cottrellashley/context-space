import type { Step } from '@hkp/depths';
import { clamp } from '@hkp/engine';
import { fromLonLat, inFrame, Land, type LonLat, type Nature, ruled, type Tile, WATER } from '@hkp/grow';
import { after, type Mat, type Shape, STILL, turned, type Vec } from '@hkp/solid';
import { smooth } from '../eye.ts';
import type { Chip, Program } from '../gl.ts';
import { BACK, before, hereAt, homesBy, landing, round } from './arrive.ts';
import { type Crowd, Crowds, type Manner } from './crowds.ts';
import { type At, EARTH, type Home, homeAt, type Lies, lie, onMap } from './lie.ts';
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
import { type Goal, Scout } from './scout.ts';
import { CORNER, chance, FIELD, type Leaf, type Scene, type Spot } from './setting.ts';
import { BANKS, LAND, OVER, STAND } from './shaders.ts';
import { type Actor, blend, boxed, type Eye, type Place, type Room, Things, tint } from './things.ts';
import { vehicleOf } from './vehicles.ts';
import { airOf, seenFrom } from './view.ts';

export { COATS, LEAN, type Other } from './near.ts';
export type { Actor } from './things.ts';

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
  /** How far all that stands about has come up out of the ground, from 0 to 1. Without this it is all there. */
  readonly risen?: number;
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
/** So far round the spot of a story nothing else stands, in metres. A house nearer than that could hide it. */
const SQUARE = 30;
/** So wide is the ground round the eye that nothing stands on, in metres, so that there is no tree before it. */
const CLEAR = 24;
/** What a leaf looks like that hangs from the twig. */
const BLADE: Manner = { kind: 3, outline: [0, 0, 0], two: true };
/** So many tiles are kept, and those that nobody has looked at for so many pictures are let go of. */
const [KEEP, LONG] = [600, 60];
/** A tile, where it lies, and its ground on the chip once somebody has seen it. */
interface Laid extends Place, Lies {
  own: Mat;
  off: Vec;
  readonly middle: Vec;
  readonly half: Vec;
  net: Net | undefined;
  used: number;
}

/** The known waters of a setting, as pieces of line in metres east and south of the spot, each with half its width. */
interface Waters {
  readonly at: Float32Array;
  readonly wides: Float32Array;
  readonly many: number;
}
function watersOf(s: Nature['settings'][number], home: Home): Waters {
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
  readonly lived: ReturnType<typeof homesBy>;
}
/** From so high the spot that the leaf is over goes along with the view, and below that it stays. */
const HOLD = 900;
/** So many squares of land are kept for whoever is at rest, and while somebody is on the way down. */
const [RESTING, FALLING] = [160, 700];
/** From so high up on the houses of a village are known one by one. */
const HOUSED = 2600;
/** Whoever is lower than this has arrived, and is not taken anywhere else any more. */
const THERE = 40;
/** So high up an eye waits before its spot is known, and before the ground there is grown. */
const [UNKNOWN, UNGROWN] = [2.5e4, 2000];

/** Where somebody is on the way to, at a date that is told in years before 2026, and how many years go by in a second meanwhile. */
export interface Bound extends Omit<Goal, 'year' | 'date'> {
  readonly ago: number;
  readonly speed?: number;
}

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
  readonly came: Promise<void>;
  #takes(found: Found): void {
    this.#known = {
      ...found,
      lived: homesBy(found.looks),
      land: new Land(found.nature, {
        hands: found.hands,
        // where the spot is, and where the eye will be
        known: () => {
          const [x, z] = this.#spot;
          return [
            { at: onMap(this.#home, [x, z]), wide: FREE },
            { at: onMap(this.#home, [x, z + BACK]), wide: CLEAR },
          ];
        },
      }),
    };
    this.#things = new Things(this.#crowds, found);
  }
  #things: Things | undefined;
  get ready(): boolean {
    return !!this.#known;
  }
  /** How many squares of the last view are still to be grown. */
  get behind(): number {
    return this.#known?.land.behind ?? 0;
  }
  /** Where all distances are measured from. It stays while the eye is anywhere near. */
  #home = homeAt([0, 0]);
  #at: LonLat = [Number.NaN, 0];
  #waters = new Map<string, Waters | undefined>();
  /** Where the leaf is that one can go down to, in metres east and south of there. */
  #spot: readonly [east: number, south: number] = [0, 0];
  get spot(): At {
    return this.#spot;
  }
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
  /** Whoever is in the story that is being told here. They stand on the ground, and are no part of what grew on it. */
  cast: readonly Actor[] = [];
  /** Where each of them stands, once there is ground under them. */
  #standing = new Map<string, Vec>();
  /** Where the head of an actor is, as the eye sees it, and how high they are. */
  actor(id: string, view: Mat): { at: Vec; tall: number } | undefined {
    const a = this.cast.find((one) => one.id === id);
    const at = a && this.#standing.get(id);
    if (!at) return undefined;
    const tall = this.#things!.tallness(a.kind, this.#year);
    return {
      at: turned(view, [at[0] - this.#eye[0], at[1] + tall - this.#eye[1], at[2] - this.#eye[2]]),
      tall,
    };
  }
  named(kind: string): string | undefined {
    return vehicleOf(kind, this.#year)?.called ?? this.#known?.kinds.get(kind)?.name;
  }
  /** What is known to have been at a place in a year, by the names in the tables of nature. */
  async kinds(lon: number, lat: number, year: number): Promise<ReturnType<Found['held']>> {
    await this.came;
    return this.#known!.held(lon, lat, year);
  }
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
    this.#home = homeAt(this.#at);
    this.#waters.clear();
    this.#spot = [0, 0];
    this.#homely = this.#housed = false;
    [this.#scout, this.#sent] = [undefined, ''];
    this.#chosen = undefined;
    this.#near = [];
    this.#turned = 0;
    this.#met = '';
    this.#stood = [];
    this.wet = false;
    for (const l of this.#laid.values()) Object.assign(l, lie(this.#home, l.tile));
  }
  #seen: { key: string; scene: Scene | undefined } = { key: '', scene: undefined };
  /** What the place is like at a date. */
  scene(ago: number): Scene | undefined {
    const [year, old, known] = [2026 - ago, ago > 1e5, this.#known];
    const [lon, lat] = onMap(this.#home, this.#spot);
    // where an old sea was is known best from what has been grown there, if that is for about the same date
    const here = old && Math.abs(year - this.#year) < ago * 0.01;
    const id = here ? known?.land.rules([lon, lat], this.#year)?.setting.id : undefined;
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

  /** One that is made after another draws in the same way and grows from the same rules, for a date of its own. */
  constructor(chip: Chip, first?: Ground) {
    this.#chip = chip;
    this.#land = first ? first.#land : chip.program(LAND);
    this.#stand = first ? first.#stand : chip.program(STAND);
    this.#sky = first ? first.#sky : chip.program(OVER);
    this.#nets = new Nets(chip);
    this.#crowds = new Crowds(chip);
    this.came = (first ? first.came.then(() => first.#known!) : gather()).then((found) => this.#takes(found));
  }
  /** The ground of the same place at another date. It can be grown while this one is still on the page. */
  beside(): Ground {
    return new Ground(this.#chip, this);
  }
  /** Nobody looks at it, so nothing on it has to go smoothly. */
  #away = true;
  /** Nobody looks at it any more. It stays as it is, in case they come back. */
  leave(): void {
    this.#away = true;
    [this.#chosen, this.#turned, this.#leaving, this.below] = [undefined, 0, false, false];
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

  /** How far the eye still has to go after another spot was chosen, in metres east and south. It gets there within a second. */
  #lag: At = [0, 0];
  /** Chooses another spot, without a jump. */
  #move(to: At, high: number): void {
    const [x, z] = this.#spot;
    this.#spot = to;
    if (this.#away) {
      [this.#lag, this.#base] = [[0, 0], undefined];
      return;
    }
    const u = this.whole ? 0 : smooth(2e4, 900, high);
    this.#lag = [this.#lag[0] + (x - to[0]) * u, this.#lag[1] + (z - to[1]) * u];
  }
  /** The place that is looked at: the ground below the middle of the view, and from close by the leaf over the spot. */
  #aim(at: readonly [number, number], high: number, up: number): Vec {
    // a village can be some way off, so the eye sets out for it from higher up
    const u = this.#homely ? smooth(2e4, 900, high) : smooth(HOLD, 60, high);
    const [x, z] = this.#spot;
    const [ox, oz] = this.#lag;
    const leaf: Vec = [
      at[0] + (x - at[0]) * u + ox,
      (this.#base ?? 0) + up * u,
      at[1] + (z - at[1]) * u + oz,
    ];
    const t = smooth(0, 1, this.#turned);
    return t ? (leaf.map((v, i) => v + (this.#skin[i]! - v) * t) as unknown as Vec) : leaf;
  }

  /** Finds out where a tile lies, once. */
  #lay(tile: Tile): Laid {
    let own = this.#laid.get(tile);
    if (!own) {
      own = { ...lie(this.#home, tile), ...boxOf(tile), net: undefined, used: 0 };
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
   * How high the ground is at the spot, and where that is for whoever comes nearer by hand. It goes along with the view, but from
   * less high up a village near by draws them, and if it is wet there, the nearest dry ground does.
   */
  #level(laid: readonly Laid[], at: At, high: number): void {
    const [up, due] = [high > HOLD, this.whole || this.#frames % 12 === 0];
    // someone's village stays the one that is gone to, as long as nobody looks elsewhere
    const held = this.#homely && !this.#anew && high < 3e4;
    const away = Math.hypot(at[0] - this.#from[0], at[1] - this.#from[1]);
    // and whoever has a scout ahead leaves it to that one
    const same = !!this.#scout || (held && (!due || away < 300 + high * 0.15));
    if (up && !this.wet && !same) this.#spot = at;
    const free = (high > HOLD * 0.4 || this.#anew) && !same;
    const from = up && !same ? at : this.#spot;
    const here = hereAt(laid, from);
    if (!here) return;
    if (free) {
      // villages are looked for now and then, and not in every picture
      const { dry, home } = high < 6e4 ? round(laid, from, up && due ? this.#known!.lived : undefined) : {};
      this.#from = at;
      this.wet = here.wet && !dry;
      if (home) this.#move(home, high);
      else if (here.wet && dry) this.#spot = dry;
      else if (up) this.#spot = at;
      if (up) this.#homely = !!home;
      this.#housed = false;
    } else if (here.wet && !same) this.wet = true; // whoever comes down fast can miss the height at which that is told
    const jumps = this.whole || this.#anew;
    if (this.#anew && !this.#known?.land.missing && !this.#known?.land.behind) this.#anew = false;
    const now = this.#base ?? here.high;
    this.#base = jumps || Math.abs(now - here.high) < 1e-3 ? here.high : now + (here.high - now) * 0.2;
  }

  /**
   * Where exactly one comes down to where people live, as soon as that is known: on a square of the town, with something to see
   * behind it, or else in front of a house of the village.
   */
  #housed = false;
  #arrive(laid: readonly Laid[], year: number, high: number): void {
    if (!this.#homely || this.#housed || this.#scout || high < THERE) return;
    const { looks } = this.#known!;
    const spot = this.#spot;
    const to = landing(laid, spot, year, looks) ?? (high < HOUSED && before(laid, spot, year, looks));
    if (!to) return;
    this.#housed = true;
    this.#move(to, high);
  }

  /** Whoever has gone ahead of somebody who is still far up, what they were sent for, and where they set out. */
  #scout: Scout | undefined;
  #sent = '';
  #start: At = [0, 0];
  /**
   * No eye should come lower than this yet, in metres. Before it is known where to come down to, it can still turn there from far
   * up, and before the ground is there, there is nothing to see from close by.
   */
  get floor(): number {
    const { found = true, there = true } = this.#scout ?? {};
    return found ? (there ? 0 : UNGROWN) : UNKNOWN;
  }
  /**
   * Somebody is on the way down to the ground, and the eye is `high` by now. What they will see is grown before they are there.
   * Without a goal nobody is on the way any more, but what is not there yet is still waited for. Whoever comes from another age
   * comes from the same spot, or `back` to the one that they had left.
   */
  expect(goal: Bound | undefined, high: number, start?: At | 'back'): void {
    if (!this.#known) return;
    if (goal) {
      const sent = [...this.#at, goal.ago, goal.high, start].join();
      if (sent !== this.#sent) {
        const year = this.#dated(2026 - goal.ago, 0);
        const stays = start === 'back' || (!start && this.#homely && this.#housed && !this.#anew);
        this.#send(goal, year, sent, stays ? this.#spot : undefined, stays ? undefined : (start as At));
      }
    } else if (this.#scout?.there) {
      [this.#scout, this.#sent] = [undefined, ''];
      this.#known.land.keep = RESTING;
    }
    this.#scouted(high);
  }
  /**
   * The same for somebody who comes down by hand. `to` is what the hand is over, in metres east and south of where the ground is
   * measured from. A hand is not still, so nobody is sent again before it has gone some way, and close to the ground the spot stays.
   */
  lead(goal: Bound, to: At, high: number): void {
    if (!this.#known) return;
    const year = this.#dated(2026 - goal.ago, goal.speed ?? 0);
    const sent = [...this.#at, year].join();
    const away = (from: At): boolean => Math.hypot(to[0] - from[0], to[1] - from[1]) > 300 + high * 0.15;
    if (sent !== this.#sent || away(this.#start)) {
      const stays = high < HOLD || (this.#homely && this.#housed && !this.#anew && !away(this.#from));
      if (!stays) [this.#spot, this.#homely, this.#housed] = [to, false, false];
      this.#send(goal, year, sent, stays ? this.#spot : undefined, to);
    }
    this.#scouted(high);
  }
  #send({ ago, ...goal }: Bound, year: number, sent: string, chosen?: At, start: At = [0, 0]): void {
    const { land, looks, lived } = this.#known!;
    const field = {
      ...{ land, looks, lived },
      around: (at: At) => onMap(this.#home, at),
      lay: (tile: Tile) => this.#lay(tile),
    };
    this.#scout = new Scout(field, { ...goal, year, date: 2026 - ago }, start, chosen);
    this.#sent = sent;
    this.#start = start;
    land.keep = FALLING;
  }
  /** The scout goes on, and what they have found is where one comes down to. */
  #scouted(high: number): void {
    const scout = this.#scout;
    if (!scout) return;
    const looked = scout.found;
    // when there is something of it to be seen already, every other time is for that
    if (!looked || high > 1e5 || this.#away || this.#frames % 2) scout.step(high);
    if (looked || !scout.found) return;
    this.#move(scout.spot, high);
    [this.#homely, this.#housed, this.#from, this.wet] = [scout.moved, true, this.#start, scout.wet];
    this.#anew = false;
  }
  /** Whether the spot is a village that was near, and what was looked at when that was found. */
  get homely(): boolean {
    return this.#homely;
  }
  #homely = false;
  #from: At = [0, 0];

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
      ...this.cast,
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
    const [mx, mz] = this.#spot;
    const level = this.#base ?? 0;
    const rooms: Room[] = this.cast.flatMap(({ kind, at: [x, y] }) => {
      const wide = this.#known!.looks[kind]?.shape === 'house' && this.#known!.nature.kinds[kind]!.wide[0];
      return wide ? [{ at: [mx + x, level, mz - y] as Vec, wide: wide * 0.8 }] : [];
    });
    if (this.cast.length) rooms.push({ at: [mx, level, mz], wide: SQUARE });
    const seen = rooms.length ? { ...eye, rooms } : eye;
    for (const l of [...tiles].sort((a, b) => far.get(a)! - far.get(b)!)) things.tile(l.tile, l, seen, held);
    const [paper, ochre, life] = ['paper', 'ochre', 'life'].map((k) => o.inks[k]!) as [Vec, Vec, Vec];
    for (const n of this.cast.length ? [] : this.#near) {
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
    // ---- whoever is in a story
    this.#standing.clear();
    for (const a of this.cast) {
      const [x, z] = [mx + a.at[0], mz - a.at[1]];
      const p: Vec = [x, (under(tiles, x, z)?.high ?? level) - 0.03, z];
      this.#standing.set(a.id, p);
      things.actor(a, p, eye);
    }
    // ---- the tree over the spot, which the twig belongs to
    // a story has the room round the spot to itself
    if (near && s.trees && !this.cast.length) {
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
    if (near > 1 && s.leaf && !this.cast.length) {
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
    this.#away = false;
    const { high, view: V } = o;
    const left = this.whole ? 0 : Math.exp(-o.dt * 3);
    this.#lag = Math.hypot(...this.#lag) > 0.01 ? [this.#lag[0] * left, this.#lag[1] * left] : [0, 0];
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
    const year = this.#dated(2026 - o.ago, o.speed);
    const look = (): readonly Laid[] => {
      const [x, z] = this.#spot;
      const at = onMap(this.#home, [x, z]);
      // all of it is told from the ground at the spot, which in the mountains can lie a kilometre over the sea
      const own: Vec = [eye[0] - x, eye[1] - known.land.high(at), eye[2] - z];
      const tiles = known.land.look({ at, year, date: 2026 - o.ago, ...seenFrom({ ...o, eye: own }) });
      return tiles.map((t) => this.#lay(t));
    };
    this.#ask = look;
    let laid = look();
    this.#level(laid, o.at, high);
    this.#arrive(laid, year, high);
    // for one picture everything has to be in its place at once
    for (let i = 0; this.whole && i < 2; i++) {
      eye = eyeAt();
      laid = look();
      this.#level(laid, o.at, high);
    }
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
      air: airOf(o),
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
      chip.use(this.#stand, {
        ...{ ...same, off: from([0, 0, 0]), clear, lobes: s.leaf?.lobes ?? 0, reach: 1e6 },
        rise: o.risen ?? 1,
      });
      const turned_ = smooth(0, 1, this.#turned);
      const tell = ({ manner: c }: Crowd): void => {
        const roam = c.pace ? 3 + c.pace * 2 : 0;
        const [leaves, turned] = c.months ? leafed(c.months, light.season, o.south) : [1, 0];
        const at = c.awake === 'day' ? 'day' : c.awake === 'any' || !c.awake ? 'any' : 'night';
        const gone = roam ? (this.#walked[at] * c.pace!) / (roam * 2.2) : 0;
        chip.tell(this.#stand, {
          ...{ own: c.steps?.own ?? c.own ?? STILL, walk: c.steps?.walk ?? [0, 0] },
          ...{ sway: c.sway ?? 0, kind: c.kind, roam, leaves, turned, gone },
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
          up:
            c.held || c.steps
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
