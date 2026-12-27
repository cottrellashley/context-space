import { bead, GRAIN, type Piece } from '@hkp/solid';
import type { Form, Living, Numbers, Told } from '../form.ts';
import { sayNumber } from '../form.ts';
import {
  BOHR,
  energy,
  HARTREE,
  type Here,
  lit,
  look,
  type Mix,
  nameOf,
  place,
  reach,
  type State,
  TICK,
  waveOf,
} from './hydrogen.ts';

/** The clock of this one counts in attoseconds. */
const TICKS = 1e18 * TICK;
const MOST = 5600;
/** Seconds of watching that it takes to go from one state to another. In nature it takes millions of swings. */
const JUMP = 6;
/** Seconds of watching for one swing of the cloud. */
const SWING = 1.5;

const first = (n: Numbers): State => ({ n: n.n!, l: n.l!, m: n.m! });
const second = (n: Numbers): State => ({ n: n.n2!, l: n.l2!, m: n.m2! });
/** Metres from the foot of the picture to its head, so that nearly all of the cloud is in it. */
const tallFor = (n: number): number => 1.9 * BOHR * reach(n);
const tallOf = (n: Numbers): number => tallFor(Math.max(n.n!, n.share ? n.n2! : 1));
const same = (a: State, b: State): boolean => a.n === b.n && a.l === b.l && a.m === b.m;
function mixOf(n: Numbers): Mix {
  const [a, b] = [first(n), second(n)];
  if (!n.share || same(a, b)) return [{ state: a, much: 1 }];
  return [
    { state: a, much: Math.sqrt(1 - n.share) },
    { state: b, much: Math.sqrt(n.share) },
  ];
}
/** From one mix to another by the shortest way, so that all of it together always stays the whole. */
function between(a: Mix, b: Mix, u: number): Mix {
  const all = [...a.map((p) => p.state), ...b.map((p) => p.state)].filter(
    (s, i, every) => every.findIndex((o) => same(o, s)) === i,
  );
  const of = (mix: Mix, s: State): number => mix.find((p) => same(p.state, s))?.much ?? 0;
  const angle = Math.acos(
    Math.min(
      1,
      all.reduce((sum, s) => sum + of(a, s) * of(b, s), 0),
    ),
  );
  if (angle < 1e-4) return b;
  const [p, q] = [Math.sin((1 - u) * angle) / Math.sin(angle), Math.sin(u * angle) / Math.sin(angle)];
  return all
    .map((state) => ({ state, much: p * of(a, state) + q * of(b, state) }))
    .filter((o) => o.much > 0.004);
}

class Cloud implements Living {
  #mix: Mix;
  #goal: Mix;
  #from: Mix;
  /** How far it is on its way to another state, from 0 to 1, and what comes after that. */
  #way = 1;
  #long = JUMP;
  #next: { mix: Mix; long: number }[] = [];
  #numbers: Numbers;
  /** For each point: where it is in Bohr radii, how old it is in seconds, and how old it gets. */
  readonly #p = new Float64Array(MOST * 5);
  readonly #grains = new Float32Array((MOST + 40) * GRAIN);
  #many = 0;
  readonly #here: Here = { dense: 0, most: 0, vx: 0, vy: 0, vz: 0 };

  constructor(numbers: Numbers) {
    this.#numbers = numbers;
    this.#mix = this.#goal = this.#from = mixOf(numbers);
  }

  #go(mix: Mix, long: number): void {
    [this.#from, this.#goal, this.#way, this.#long] = [this.#mix, mix, 0, long];
  }
  /** A wave of light goes by, and shakes it. */
  touch(): void {
    if (this.#way < 1) return;
    const { n, l, m } = first(this.#numbers);
    const up: State = { n: Math.min(6, n + 1), l: l + 1, m };
    this.#go(between(this.#goal, [{ state: up, much: 1 }], 0.36), 0.9);
    this.#next = [
      { mix: this.#goal, long: 1.6 },
      { mix: mixOf(this.#numbers), long: 3 },
    ];
  }

  pace(): number {
    const [a, b] = [
      Math.min(...this.#mix.map((p) => p.state.n)),
      Math.max(...this.#mix.map((p) => p.state.n)),
    ];
    const turns = Math.max(...this.#mix.map((p) => Math.abs(p.state.m)));
    const calm = turns ? (2 * Math.PI * b ** 4) / turns / 13 : (2 * Math.PI * b ** 3) / 9;
    if (a === b) return calm * TICKS;
    const swing = (2 * Math.PI) / (energy(b) - energy(a)) / SWING;
    // how much of a swing there is to see
    const both = Math.min(1, 4 * Math.min(...this.#mix.map((p) => p.much)));
    return calm ** (1 - both) * swing ** both * TICKS;
  }

  pieces(told: Told): readonly Piece[] {
    if (told.numbers !== this.#numbers) {
      const [was, now] = [mixOf(this.#numbers), mixOf(told.numbers)];
      this.#numbers = told.numbers;
      if (
        was.length !== now.length ||
        was.some((p, i) => !same(p.state, now[i]!.state) || p.much !== now[i]!.much)
      ) {
        this.#next = [];
        this.#go(now, was.length === 1 && now.length === 1 ? JUMP : 0.6);
      }
    }
    if (this.#way < 1) {
      this.#way = Math.min(1, this.#way + told.went / this.#long);
      const u = this.#way;
      this.#mix = u >= 1 ? this.#goal : between(this.#from, this.#goal, u * u * (3 - 2 * u));
      const next = u >= 1 ? this.#next.shift() : undefined;
      if (next) this.#go(next.mix, next.long);
    }
    this.#move(told);
    return [this.#draw(told), { shape: bead, size: 0.0075, wash: 'hot', outline: 0.9 }];
  }

  #move({ t, dt, went, px }: Told): void {
    const p = this.#p;
    const want = Math.round(Math.min(MOST, 1300 + px * 8.5));
    const time = t / TICKS;
    const step = dt / TICKS;
    const born = (i: number, age: number): void => {
      const at = place(this.#mix, time, Math.random);
      p[i] = at[0];
      p[i + 1] = at[1];
      p[i + 2] = at[2];
      p[i + 4] = 3 + 5 * Math.random();
      p[i + 3] = age * p[i + 4]!;
    };
    for (; this.#many < want; this.#many++) born(this.#many * 5, Math.random());
    this.#many = want;
    if (!went) return;
    const one = this.#mix.length === 1 ? this.#mix[0]!.state : undefined;
    const here = this.#here;
    // on the way to another state the old points make room sooner
    const older = went * (this.#way < 1 ? 2.4 : 1);
    for (let i = 0; i < want * 5; i += 5) {
      p[i + 3]! += older;
      if (p[i + 3]! >= p[i + 4]!) {
        born(i, 0);
        continue;
      }
      const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
      if (one) {
        if (!one.m) continue;
        // a state of its own only turns, faster the nearer to the axis
        const a = Math.max(-0.12, Math.min(0.12, (one.m * step) / (x * x + y * y + 1e-3)));
        const [c, s] = [Math.cos(a), Math.sin(a)];
        p[i] = c * x - s * y;
        p[i + 1] = s * x + c * y;
      } else {
        look(this.#mix, time - step / 2, x, y, z, here);
        const v = Math.hypot(here.vx, here.vy, here.vz) * step;
        const k = v > 0.6 ? (step * 0.6) / v : step;
        p[i] = x + here.vx * k;
        p[i + 1] = y + here.vy * k;
        p[i + 2] = z + here.vz * k;
      }
    }
  }

  #draw({ tall, turn, px }: Told): Piece {
    const [p, g] = [this.#p, this.#grains];
    const size = BOHR / tall;
    const half = Math.max(0.0052, 1.5 / px);
    let n = 0;
    for (let i = 0; i < this.#many * 5; i += 5) {
      const [x, y, z] = [p[i]! * size, p[i + 2]! * size, -p[i + 1]! * size];
      const q = Math.hypot(x, z) + 1e-6;
      // the middle of the cloud is drawn darkest, as in a cut through it, and what is in front of and behind it is pale
      const deep = turn[6] * x + turn[7] * y + turn[8] * z;
      const cut = Math.exp(-((deep / 0.11) ** 2));
      const [age, life] = [p[i + 3]!, p[i + 4]!];
      const there = Math.min(1, age / 0.6, (life - age) / 0.8);
      const j = n++ * GRAIN;
      g[j] = x;
      g[j + 1] = y;
      g[j + 2] = z;
      g[j + 3] = z / q;
      g[j + 4] = 0;
      g[j + 5] = -x / q;
      g[j + 6] = half * (0.7 + 0.6 * ((i * 0.618) % 1));
      g[j + 7] = there * (0.2 + 0.72 * cut);
    }
    // the upright line that it turns about
    for (const side of [1, -1])
      for (let k = 0; k < 8; k++) g.set([0, side * (0.4 + k * 0.012), 0, 0, 1, 0, 0.0062, 0.7], n++ * GRAIN);
    return { grains: g, count: n, wash: 'ink', width: 1.15 };
  }

  /** The state that it is leaving and the one that it is going to. */
  get #jump(): readonly [State, State] | undefined {
    const [a, b] = [this.#from[0]!.state, this.#goal[0]!.state];
    const one = this.#from.length === 1 && this.#goal.length === 1;
    return one && this.#way < 1 && !this.#next.length && !same(a, b) ? [a, b] : undefined;
  }
  /** The picture goes in or out as the cloud does. */
  tall(): number {
    if (!this.#jump) return tallOf(this.#numbers);
    const [near, far] = this.#mix.toSorted((a, b) => a.state.n - b.state.n);
    if (!far) return tallFor(near!.state.n);
    const u = Math.min(1, Math.max(0, (far.much ** 2 - 0.02) / 0.4));
    return tallFor(near!.state.n) * (tallFor(far.state.n) / tallFor(near!.state.n)) ** u;
  }

  words(told: Told): string {
    const jump = this.#jump;
    if (jump) {
      const [a, b] = jump;
      if (!lit(a, b)) return `On its way from ${nameOf(a)} to ${nameOf(b)}.`;
      const wave = `${sayNumber(waveOf(a, b) * 1e9, 4)} nanometres`;
      return b.n > a.n
        ? `It takes in light of ${wave}, and goes from ${nameOf(a)} to ${nameOf(b)}.`
        : `It gives off light of ${wave}, and goes from ${nameOf(a)} to ${nameOf(b)}.`;
    }
    const n = told.numbers;
    if (n.share && !same(first(n), second(n)))
      return `It is in ${nameOf(first(n))} and in ${nameOf(second(n))} at once, and the cloud swings.`;
    const free = sayNumber(-energy(n.n!) * HARTREE);
    return `The state ${nameOf(first(n))}. It takes ${free} electronvolts to pull it off.`;
  }
}

export const electron: Form = {
  id: 'electron',
  name: 'The electron in a hydrogen atom',
  say: 'A cloud of fine strokes round a point. It is darkest where the electron is most likely to be found.',
  numbers: {
    n: { name: '*n*, how far out it reaches', from: 1, to: 5, at: 1, step: 1 },
    l: { name: '*l*, cuts through the middle', from: 0, to: 4, at: 0, step: 1 },
    m: { name: '*m*, how it goes round', from: -4, to: 4, at: 0, step: 1 },
    share: {
      name: 'How much of it is in the second state',
      from: 0,
      to: 1,
      at: 0,
      rare: true,
      say: (v) => `${Math.round(v * 100)} in a hundred`,
    },
    n2: { name: '*n* of the second state', from: 1, to: 5, at: 2, step: 1, rare: true },
    l2: { name: '*l* of the second state', from: 0, to: 4, at: 1, step: 1, rare: true },
    m2: { name: '*m* of the second state', from: -4, to: 4, at: 0, step: 1, rare: true },
  },
  limits(key, n) {
    if (key === 'l') return [0, n.n! - 1];
    if (key === 'l2') return [0, n.n2! - 1];
    if (key === 'm') return [-n.l!, n.l!];
    if (key === 'm2') return [-n.l2!, n.l2!];
    const { from, to } = this.numbers[key]!;
    return [from, to];
  },
  clock: {
    pace: () => 100,
    say: (t: number) =>
      t < 1e4 ? `${sayNumber(Math.floor(t), 6)} attoseconds` : `${(t / 1000).toFixed(1)} femtoseconds`,
  },
  tall: tallOf,
  wide: 1,
  stand: [0.5, 0.22],
  spin: 0.09,
  begin: (n) => new Cloud(n),
};
