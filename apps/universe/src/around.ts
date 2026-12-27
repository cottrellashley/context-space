import { aboutY, add, after, cross, long, type Mat, times, turned, unit, type Vec } from '@hkp/solid';
import galaxiesUrl from '../../../packages/assets/src/universe/data/around/galaxies.json?url';
import starsUrl from '../../../packages/assets/src/universe/data/around/stars.json?url';
import { size as sizeOfSpace } from './data.ts';
import { back, smooth } from './eye.ts';
import type { Chip, Held, Program } from './gl.ts';
import { AU, AWAY, galactic, ofSun, PARSEC, SUN_AT } from './places.ts';
import { GALAXIES, GRAIN, LIGHTS } from './shaders.ts';
import { dice, type Look } from './sky.ts';

/** Galaxies, as tools/cosmos/around.py writes them, from the nearest step of distance outwards, the brightest of each first. */
export interface Galaxies {
  readonly each: number;
  readonly step: number;
  /** Tenths of a degree, and thousandths of the logarithm of the distance in millions of parsecs. */
  readonly l: readonly number[];
  readonly b: readonly number[];
  readonly away: readonly number[];
  /** 0 for a ball, then a lens, a spiral, one with a bar, one without a form, and 5 for a cluster of stars. */
  readonly kind: readonly number[];
  /** The nearer ones, which come first, have a shape: how far out it goes in tenths of a thousand parsecs, how bright it is, and where its axis points. */
  readonly wide: readonly number[];
  readonly bright: readonly number[];
  readonly poleL: readonly number[];
  readonly poleB: readonly number[];
  /** The others lie in threads: half of the stroke of each along its own, in tenths of a million parsecs, and which way that goes. */
  readonly long: readonly number[];
  readonly alongL: readonly number[];
  readonly alongB: readonly number[];
}
/** Stars in the same way. Their directions are in hundredths of a degree and their distances in parsecs. */
export interface Stars {
  readonly each: number;
  readonly step: number;
  readonly l: readonly number[];
  readonly b: readonly number[];
  readonly away: readonly number[];
  /** Tenths of a magnitude, as it would be seen from ten parsecs, and from 0 for the hottest to 69 and more for the coolest. */
  readonly bright: readonly number[];
  readonly heat: readonly number[];
}

const D = Math.PI / 180;
const TAU = Math.PI * 2;
const EACH = 10;
const MPC = PARSEC * 1e6;
/** How far off the furthest things that can be seen are now, in millions of parsecs. */
export const EDGE = 14160;
/** Up to here the galaxies are measured, and from here on they are grown. */
const MEASURED = 300;
const STEP = 1.26;
/**
 * How the galaxies lie that nobody has measured: in threads between the knots where these meet, as they do where they have
 * been. The threads are drawn coarser than they are, or from far off nothing would be seen of them.
 */
const WEB = {
  /** So many knots for each step of distance, each with threads to the nearest others, and so many strokes to a thread. */
  knots: 90,
  threads: 3,
  strokes: 17,
};
/** How warm each kind of galaxy looks from far off, or how blue. */
const WARM = [0.3, 0.2, -0.1, -0.1, -0.3, 0.35];
/** The stars of the disc that are too far off to be in the list, in thousands of parsecs. */
const DISC = { each: 420, from: 0.42, to: 6.5 };
/** The cloud that comets come from, in distances of the Earth from the Sun. Nobody has seen it, but the comets have to come from somewhere. */
const COMETS = { each: 260, from: 60, to: 1e5, flat: 2000, round: 2e4 };

export const way = (l: number, b: number): Vec => [
  Math.cos(b * D) * Math.cos(l * D),
  Math.cos(b * D) * Math.sin(l * D),
  Math.sin(b * D),
];
/** Which of its step of distance each one is, from 0 for the brightest to 1 for the last that is kept. */
export function orders(away: readonly number[], each: number, step: number): number[] {
  const seen = new Map<number, number>();
  return away.map((a) => {
    const s = Math.floor((a / 1000) * (Math.LN10 / Math.log(step)) + 1e-6);
    const n = seen.get(s) ?? 0;
    seen.set(s, n + 1);
    return (n + 0.5) / each;
  });
}
/** Blue for the hot ones and warm for the cool ones, from -1 to 1. */
const tone = (heat: number): number =>
  heat < 20 ? -0.75 + heat * 0.025 : heat < 45 ? 0 : Math.min(0.85, (heat - 45) * 0.045);

/** A galaxy that comes near enough to have a shape: where it is and how wide, in millions of parsecs, how bright, and how it lies. */
interface Large {
  readonly at: Vec;
  readonly wide: number;
  readonly bright: number;
  readonly kind: number;
  readonly frame: Mat;
}

/** What lies round us at every size, from the comets of the Sun to the edge of what can be seen. docs/sky.md tells how. */
export class Around {
  readonly #chip: Chip;
  readonly #lights: Program;
  readonly #shaped: Program;
  readonly #grain: Program;
  readonly #held: Record<'near' | 'galaxies' | 'grown' | 'stars' | 'disc' | 'comets', Held>;
  readonly #forms: readonly Held[];
  #large: readonly Large[] = [];
  /** The directions of the Galaxy as they are today. Other galaxies keep to them while the Sun goes round. */
  readonly #today = galactic(ofSun(SUN_AT));

  constructor(chip: Chip) {
    this.#chip = chip;
    this.#lights = chip.program(LIGHTS);
    this.#shaped = chip.program(GALAXIES);
    this.#grain = chip.program(GRAIN);
    const held = (data: Float32Array): Held => {
      const h = chip.grains();
      chip.fill(h, data, data.length / EACH, false);
      return h;
    };
    this.#held = {
      near: chip.grains(),
      galaxies: chip.grains(),
      stars: chip.grains(),
      grown: held(grown()),
      disc: held(disc()),
      comets: held(comets()),
    };
    this.#forms = [0, 1, 2, 3, 4].map((kind) => held(form(kind)));
  }

  /** The two lists of what has been measured. The page works without them, and they come in when they are here. */
  async read(): Promise<void> {
    const get = async <T>(url: string): Promise<T> => (await fetch(url)).json() as Promise<T>;
    await Promise.all([
      get<Galaxies>(galaxiesUrl).then((g) => this.#galaxies(g)),
      get<Stars>(starsUrl).then((s) => this.#stars(s)),
    ]);
  }
  #galaxies(g: Galaxies): void {
    const order = orders(g.away, g.each, g.step);
    const shaped = g.wide.length;
    const places = g.l.map((l, i): Vec => {
      const p = times(way(l / 10, g.b[i]! / 10), 10 ** (g.away[i]! / 1000));
      // they are measured from the Sun, and here the middle of our own galaxy is the middle
      return [p[0] - AWAY / MPC, p[1], p[2]];
    });
    const all = places.map((p, i): Row => {
      const kind = g.kind[i]!;
      if (i < shaped) {
        const axis = times(way(g.poleL[i]!, g.poleB[i]!), g.wide[i]! / 10000);
        // the smallest ones are faint for their size
        return [
          p,
          axis,
          kind === 5 ? 0.6 : 0.35 + 0.65 * smooth(-12, -20, g.bright[i]! / 10),
          order[i]!,
          kind,
          1,
        ];
      }
      const n = i - shaped;
      return [p, times(way(g.alongL[n]!, g.alongB[n]!), g.long[n]! / 10), 1, order[i]!, WARM[kind]!, 1];
    });
    this.#chip.fill(this.#held.near, rows(all.slice(0, shaped)), shaped, false);
    this.#chip.fill(this.#held.galaxies, rows(all.slice(shaped)), all.length - shaped, false);
    const some = dice(5);
    this.#large = places.slice(0, shaped).flatMap((p, i): Large[] => {
      // from nearer than this it would never be large on the page
      if (g.kind[i] === 5 || g.wide[i]! / 10000 < long(p) * 0.0025) return [];
      const y = way(g.poleL[i]!, g.poleB[i]!);
      const x = unit(cross(y, Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      const z = cross(x, y);
      const lies: Mat = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
      return [
        {
          ...{ at: turned(this.#today, p), wide: g.wide[i]! / 10000, bright: g.bright[i]! / 10 },
          ...{ kind: g.kind[i]!, frame: after(after(this.#today, lies), aboutY(some() * TAU)) },
        },
      ];
    });
  }
  #stars(s: Stars): void {
    const order = orders(s.away, s.each, s.step);
    const rows = new Float32Array(s.l.length * EACH);
    s.l.forEach((l, i) => {
      const p = times(way(l / 100, s.b[i]! / 100), 10 ** (s.away[i]! / 1000));
      rows.set([...p, 0, 0, 0, s.bright[i]! / 10, order[i]!, tone(s.heat[i]!), 0], i * EACH);
    });
    this.#chip.fill(this.#held.stars, rows, s.l.length, false);
  }

  #draw(
    h: Held,
    o: Look,
    frame: Mat,
    from: Vec,
    unit_: number,
    fade: number,
    more: object = {},
    how = this.#lights,
  ): void {
    if (fade < 0.01 || !h.count) return;
    this.#chip.use(how, {
      view: after(o.view, frame),
      off: times(turned(back(frame), from), -1 / o.high),
      ...{ size: unit_ / o.high, grown: 1, full: 1, power: 3, most: 0, limit: -99, close: 0, fade },
      ...more,
    });
    this.#chip.each(h);
  }

  /** The other galaxies. Space itself was smaller, so they were closer together. `from` is how far the eye is from the middle of ours. */
  galaxies(o: Look, from: Vec): void {
    const { ago, high } = o;
    const there = smooth(13.75e9, 13.5e9, ago) * 0.3 + smooth(13.45e9, 12.6e9, ago) * 0.7;
    const fade = there * smooth(2e20, 3e21, high);
    if (fade < 0.01) return;
    const s = sizeOfSpace(ago);
    // from outside all of it is seen at once
    const more = { grown: s, full: Math.max(1, high / (EDGE * MPC * s)), most: 9 };
    if (high < MEASURED * MPC * 9) {
      this.#draw(this.#held.galaxies, o, this.#today, from, MPC, fade, more);
      this.#draw(this.#held.near, o, this.#today, from, MPC, fade, more, this.#shaped);
    }
    if (high > (MEASURED * MPC * s) / 13) this.#draw(this.#held.grown, o, this.#today, from, MPC, fade, more);
    if (high < 4e24) this.#shapes(o, from, fade, s);
  }
  /** Those that are near enough to have a shape are drawn as our own galaxy is, from the side that they show us. */
  #shapes(o: Look, from: Vec, fade: number, s: number): void {
    const near: { px: number; off: Vec; g: Large }[] = [];
    for (const g of this.#large) {
      const far = long(g.at);
      const at = times(g.at, MPC * (1 + (s - 1) * smooth(1.5, 6, far)));
      const off = add(at, from, -1);
      const v = turned(o.view, off);
      const px = (o.focal * g.wide * MPC) / Math.max(1, -v[2]);
      if (v[2] < 0 && px > 11) near.push({ px, off, g });
    }
    near.sort((a, b) => b.px - a.px);
    for (const { px, off, g } of near.slice(0, 24)) {
      const h = this.#forms[g.kind]!;
      const wide = g.wide * MPC;
      this.#chip.use(this.#grain, {
        view: after(o.view, g.frame),
        off: times(turned(back(g.frame), off), 1 / wide),
        ...{ size: 1, wide: 0.55 + 0.4 * smooth(6, 60, px), least: 0.8, most: 14 },
        fade: fade * smooth(11, 17, px) * (0.25 + 0.75 * smooth(-12, -20, g.bright)),
      });
      this.#chip.each(h, 40 + px * px * (g.kind === 0 || g.kind === 4 ? 0.3 : 0.9));
    }
  }

  /** The stars of our own galaxy that are round the Sun, and those that can be seen from where the eye is. */
  stars(o: Look, sun: Vec, fromSun: Vec): void {
    const { ago, high } = o;
    const there = smooth(1.3e10, 1.2e10, ago);
    const away = long(fromSun);
    const frame = galactic(sun);
    if (high > 3e18 && high < 3e20 && away < 6e20)
      this.#draw(this.#held.disc, o, frame, fromSun, PARSEC * 1000, there * smooth(3e20, 1e20, high), {
        ...{ power: 2, most: 9 },
      });
    if (away < 1e20)
      this.#draw(this.#held.stars, o, frame, fromSun, PARSEC, there * smooth(1e20, 3e19, away), {
        // how bright a star is at the height of the eye, against how bright it is from ten parsecs
        limit: 5.5 - 5 * Math.log10(high / (10 * PARSEC)),
        close: 2e15 / high,
      });
  }
  /** Where comets come from. The large planets threw them there when they were made. */
  comets(o: Look, frame: Mat, fromSun: Vec): void {
    const { ago, high } = o;
    if (high < 1e13 || high > 1e18 || long(fromSun) > 3e18) return;
    this.#draw(
      this.#held.comets,
      o,
      frame,
      fromSun,
      AU,
      smooth(4.52e9, 4.2e9, ago) * smooth(1e13, 6e13, high),
      // more of those near the middle are shown than of anything else, so that from outside it has the shape of a cloud
      { power: 1.3 },
    );
  }
}

/** A row for the chip: where, which way it is drawn out and how far, how dark, which of its step, its colour, and whether space carries it along. */
type Row = [at: Vec, long: Vec, bright: number, order: number, tone: number, loose: number];
const rows = (list: readonly Row[]): Float32Array => {
  const out = new Float32Array(list.length * EACH);
  list.forEach(([at, d, ...rest], i) => {
    out.set([...at, ...d, ...rest], i * EACH);
  });
  return out;
};
/** For each step of distance so many, each of them somewhere in it. */
function* stepsOf(from: number, to: number, each: number): Generator<readonly [near: number, order: number]> {
  for (let near = from; near < to * 0.999; near *= STEP)
    for (let i = 0; i < each; i++) yield [near, (i + 0.5) / each];
}
const anyWay = (some: () => number): Vec => {
  const a = some() * TAU;
  const z = some() * 2 - 1;
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z];
};

/** The galaxies beyond those that are in the list, as far as anything can be seen, and at the edge the first light. */
export function grown(): Float32Array {
  const some = dice(11);
  const gauss = (): number => some() + some() + some() + some() - 2;
  const out: Row[] = [];
  const shells: { p: Vec; r: number }[][] = [];
  for (let near = MEASURED / STEP; near < EDGE; near *= STEP) {
    const mine: { p: Vec; r: number }[] = [];
    const others = [...(shells.at(-1) ?? []), ...mine];
    for (let i = 0; i < WEB.knots; i++) {
      // of a few places the one that is furthest from the knots that are there already
      let best: { p: Vec; r: number } | undefined;
      let most = -1;
      for (let k = 0; k < 4; k++) {
        const r = Math.min(EDGE, near * Math.cbrt(1 + (STEP ** 3 - 1) * some()));
        const p = times(anyWay(some), r);
        const far = others.reduce((a, o) => Math.min(a, long(add(o.p, p, -1)) / r), 9);
        if (far > most) [best, most] = [{ p, r }, far];
      }
      mine.push(best!);
      others.push(best!);
    }
    shells.push(mine);
  }
  const knots = shells.flat();
  const N = WEB.knots;
  const tied = new Set<number>();
  knots.forEach((a, i) => {
    const s = Math.floor(i / N);
    const near: { j: number; far: number }[] = [];
    for (let j = Math.max(0, s - 1) * N; j < Math.min(knots.length, (s + 2) * N); j++)
      if (j !== i) near.push({ j, far: long(add(knots[j]!.p, a.p, -1)) / (a.r + knots[j]!.r) });
    near.sort((p, q) => p.far - q.far);
    for (const { j } of near.slice(0, WEB.threads)) tied.add(Math.min(i, j) * knots.length + Math.max(i, j));
    if (a.r > MEASURED)
      for (let k = 0; k < 7; k++)
        out.push([
          add(a.p, [gauss() * 0.02 * a.r, gauss() * 0.02 * a.r, gauss() * 0.02 * a.r]),
          [0, 0, 0],
          1,
          some() ** 1.5,
          0.3 * some(),
          1,
        ]);
  });
  for (const t of tied) {
    const [a, b] = [knots[Math.floor(t / knots.length)]!.p, knots[t % knots.length]!.p];
    const ab = add(b, a, -1);
    const l = long(ab);
    // it sags a little to one side
    const bend = times(cross(unit(ab), anyWay(some)), l * 0.16 * some());
    const m = Math.round(WEB.strokes * (0.7 + 0.6 * some()));
    for (let k = 0; k < m; k++) {
      const v = some();
      const u = v < 0.5 ? 0.5 * (2 * v) ** 1.5 : 1 - 0.5 * (2 - 2 * v) ** 1.5;
      const mid = 4 * u * (1 - u);
      const c = add(add(a, ab, u), bend, mid);
      const r = long(c);
      const w = r * (0.004 + 0.012 * mid);
      const p = add(c, [gauss() * w, gauss() * w, gauss() * w]);
      const d = add(ab, bend, 4 * (1 - 2 * u));
      if (r > MEASURED && r < EDGE)
        out.push([p, times(unit(d), r * (0.004 + 0.008 * some())), 1 - 0.4 * mid, some(), 0, 1]);
    }
  }
  for (let i = 0; i < 2600; i++)
    out.push([times(anyWay(some), EDGE * (0.985 + 0.015 * some())), [0, 0, 0], 0.8, some() * 0.9, 0.75, 1]);
  return rows(out);
}
/** The stars of the disc round the Sun, along the arms that they lie in. x is towards the middle of the Galaxy. */
export function disc(): Float32Array {
  const some = dice(17);
  const gauss = (): number => some() + some() + some() + some() - 2;
  const out: Row[] = [];
  const R0 = AWAY / PARSEC / 1000;
  for (const [near, order] of stepsOf(DISC.from, DISC.to, DISC.each)) {
    for (let tries = 0; tries < 40; tries++) {
      const r = near * Math.sqrt(1 + (STEP ** 2 - 1) * some());
      const a = some() * TAU;
      const [x, y] = [r * Math.cos(a) - R0, r * Math.sin(a)];
      const R = Math.hypot(x, y);
      // the arms of the disc in sky.ts, which are told from the axis that the Sun is half a radian past
      const at = SUN_AT - Math.atan2(y, -x);
      const off = at - 0.5 - Math.log(R / 2.8) / Math.tan(12.8 * D);
      const [two, four] = [Math.max(0, Math.cos(2 * off)), Math.max(0, Math.cos(4 * off))];
      if (some() > Math.exp((R0 - R) / 4 - 0.6) * (0.3 + 0.5 * two ** 4 + 0.4 * four ** 3)) continue;
      const l = (0.008 + 0.02 * some()) * near;
      const t: Vec = [(-y / R) * l, (x / R) * l, 0];
      out.push([
        [r * Math.cos(a), r * Math.sin(a), gauss() * 0.16],
        t,
        0.8,
        order,
        some() < 0.25 ? 0.4 : some() < 0.2 ? -0.5 : 0,
        0,
      ]);
      break;
    }
  }
  return rows(out);
}
export function comets(): Float32Array {
  const some = dice(23);
  const out: Row[] = [];
  for (const [near, order] of stepsOf(COMETS.from, COMETS.to, COMETS.each)) {
    const r = near * Math.cbrt(1 + (STEP ** 3 - 1) * some());
    const [x, z, y] = anyWay(some);
    // near the planets it lies flat as their paths do, and far out the pull of the Galaxy has made it round
    const flat = 0.16 + 0.84 * smooth(Math.log(COMETS.flat), Math.log(COMETS.round), Math.log(r));
    out.push([times(unit([x, y * flat, z]), r), [0, 0, 0], 1, order, -0.75, 0]);
  }
  return rows(out);
}

/** A galaxy of each kind, one unit wide: a ball of old stars, a lens, a spiral, one with a bar, and one without a form. */
function form(kind: number): Float32Array {
  const some = dice(31 + kind);
  const gauss = (): number => some() + some() + some() + some() - 2;
  const N = 1500;
  const out = new Float32Array(N * EACH);
  const lumps = Array.from({ length: 6 }, (): Vec => [gauss() * 0.7, gauss() * 0.12, gauss() * 0.5]);
  const turns = kind === 3 ? Math.tan(19 * D) : Math.tan(15 * D);
  for (let i = 0; i < N; i++) {
    const u = some();
    let p: Vec;
    let hot = -1;
    if (kind === 0) {
      p = times(anyWay(some), 0.9 * u ** 2.2);
      p = [p[0], p[1] * 0.75, p[2]];
    } else if (kind === 4) {
      const c = lumps[Math.floor(some() * lumps.length)]!;
      const w = i % 2 ? 0.24 : 0.48;
      p = [c[0] + gauss() * w, (c[1] + gauss() * w) * 0.4, c[2] + gauss() * w];
    } else if (u < (kind === 1 ? 0.4 : 0.2)) {
      const w = kind === 1 ? 0.24 : 0.12;
      p = [gauss() * w, gauss() * w * 0.6, gauss() * w];
      hot = long(p) < 0.12 ? 0.82 : -1;
    } else if (kind === 3 && u < 0.34) p = [gauss() * 0.3, gauss() * 0.03, gauss() * 0.07];
    else {
      const from = kind === 3 ? 0.3 : 0.12;
      const r = from + (1 - from) * some() ** 0.85;
      const arm = kind !== 1 && some() < 0.82;
      const a = arm
        ? Math.floor(some() * 2) * Math.PI + Math.log(r / from) / turns + gauss() * (0.16 + 0.3 * some() ** 2)
        : some() * TAU;
      p = [Math.cos(a) * r, gauss() * 0.025, -Math.sin(a) * r];
    }
    const r = Math.hypot(p[0], p[2]) || 1;
    const d: Vec = kind === 0 || kind === 4 ? anyWay(some) : [p[2] / r, 0, -p[0] / r];
    out.set([...p, ...d, 0.012 + 0.03 * some(), 0.8 + 0.8 * some() ** 4, 0.3 + 0.55 * some(), hot], i * EACH);
  }
  return out;
}
