/**
 * The part of mathematics that explains what happens in the universe. It is a circle on the map of the mind, inside
 * mathematics. A thing follows a rule, a rule is one case of a wider one, and other things follow the same. To go up in the
 * circle is to go from one case to what is true of many. Nothing here has a date.
 */
export interface Rule {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  /** Where it is in the circle, from -1 to 1 across and down. What is not about the universe is further out than that. */
  readonly at: readonly [number, number];
  /** The wider rule that this is a case of. */
  readonly of?: string;
  /** What is before the distance in the formula. */
  readonly formula?: string;
  readonly picture: 'waves' | 'push' | 'pull' | 'curve' | 'threads' | 'orbit' | 'light' | 'cloud' | 'polygon';
  /** What a reader can change about it. */
  readonly change: readonly (keyof Knobs)[];
  /** Mathematics that it is written with. */
  readonly uses?: string;
  /** What else in either world leads to it, by name. A thing that it is `seen` in need not be here. */
  readonly about?: readonly string[];
  /** Something in the universe that follows it. */
  readonly seen?: string;
  /** The idea in the mind of whoever found it. */
  readonly found?: string;
  readonly source: { readonly title: string; readonly url: string };
}
const HYPER = {
  title: 'HyperPhysics, Inverse square law',
  url: 'https://hyperphysics.gsu.edu/hbase/forces/isq.html',
};
const APS = {
  title: 'American Physical Society, Coulomb measures the electric force',
  url: 'https://www.aps.org/apsnews/2016/06/coulomb-measures-electric-force',
};
const BERTRAND = {
  title: 'Wikipedia, Bertrand’s theorem',
  url: 'https://en.wikipedia.org/wiki/Bertrand%27s_theorem',
};
const FRANKLIN = {
  title: 'The Franklin Institute, Benjamin Franklin and the kite experiment',
  url: 'https://fi.edu/benjamin-franklin/kite-key-experiment',
};
const HYDROGEN = {
  title: 'HyperPhysics, The most probable radius',
  url: 'https://hyperphysics.gsu.edu/hbase/quantum/hydr.html',
};
const POLYGONS = {
  title: 'Joel Feldman, Archimedes’ computation of pi',
  url: 'https://personal.math.ubc.ca/~feldman/m120/archimedesPi.pdf',
};
export const rules: readonly Rule[] = [
  {
    ...{ id: 'rule-spreading', name: 'Weaker with distance', at: [0, -0.7], picture: 'waves', source: HYPER },
    say: 'What spreads evenly from a point has more room to fill the further it goes.',
    ...{ formula: '1', change: ['power'], uses: 'rule-pi' },
  },
  {
    ...{
      id: 'rule-electric',
      name: 'Electric force',
      at: [-0.64, 0.02],
      of: 'rule-spreading',
      picture: 'push',
    },
    say: 'Two charges of the same kind push each other away, and less so when they are further apart.',
    ...{ formula: 'F = k q Q', found: 'electric-force-law', source: APS, change: ['power'] },
    about: ['mind:em', 'electric-force-law', 'lightning-is-electricity'],
  },
  {
    ...{
      id: 'rule-gravity',
      name: 'Gravity',
      at: [0, 0.02],
      of: 'rule-spreading',
      picture: 'pull',
      source: HYPER,
    },
    say: 'Any two things pull each other together, and less so when they are further apart.',
    ...{ formula: 'F = G m M', change: ['power'] },
  },
  {
    ...{
      id: 'rule-brightness',
      name: 'Brightness',
      at: [0.64, 0.02],
      of: 'rule-spreading',
      picture: 'curve',
    },
    say: 'A light looks fainter the further away it is.',
    ...{ formula: 'B = k L', source: HYPER, change: ['power'] },
  },
  {
    ...{
      id: 'rule-threads',
      name: 'Threads on the string',
      at: [-0.66, 0.74],
      of: 'rule-electric',
      picture: 'threads',
    },
    say: 'Every thread has the same kind of charge, so they push each other away and stand up.',
    ...{ seen: 'kite-experiment', found: 'electric-force-law', source: FRANKLIN },
    change: ['charge', 'power'],
  },
  {
    ...{
      id: 'rule-orbit',
      name: 'A moon on its way round',
      at: [0.22, 0.74],
      of: 'rule-gravity',
      picture: 'orbit',
    },
    say: 'With this rule the path closes, and the moon comes round to where it was.',
    ...{ seen: 'moon', source: BERTRAND, change: ['power'] },
  },
  {
    ...{
      id: 'rule-cloud',
      name: 'The cloud of an electron',
      at: [-0.22, 0.74],
      of: 'rule-electric',
      picture: 'cloud',
    },
    say: 'The nucleus pulls the electron in. The rule tells where it is likely to be found, and not where it is.',
    ...{ seen: 'atom-in-a-leaf', found: 'electron-wave-rule', source: HYDROGEN, change: ['pull'] },
    about: ['mind:quantum', 'electron', 'electron-wave-rule', 'atoms-have-parts'],
  },
  {
    ...{
      id: 'rule-starlight',
      name: 'The light of a star',
      at: [0.66, 0.74],
      of: 'rule-brightness',
      picture: 'light',
    },
    say: 'Twice as far away, the same light has four times the area to cover.',
    ...{ seen: 'sun', source: HYPER, change: ['power'] },
  },
  {
    // it is not a rule about the universe, so it is outside the circle
    ...{ id: 'rule-pi', name: 'Pi', at: [1.36, -0.7], picture: 'polygon', source: POLYGONS },
    say: 'How many times the width of a circle goes round it. Nothing in the universe is quite round, and much comes close.',
    ...{ found: 'pi-between-two-numbers', change: ['sides'], about: ['pi-between-two-numbers'] },
  },
];
/** The circle itself, which has a name of its own on the map. */
export const CIRCLE = {
  id: 'rule-physical',
  name: 'The mathematics of physics',
  say: 'The part of mathematics that explains what happens in the universe.',
  /** Where its middle is on the map of the mind, and how far it reaches across and down. */
  at: [-0.45, -0.61],
  wide: [0.105, 0.09],
} as const;
/** How wide a view is in which one rule is seen best, as a share of the whole map. */
const CLOSE = 1 / 50;
/** Where each rule is on the map of the mind, and the circle. */
export const ruleSpots = [
  { id: CIRCLE.id, x: CIRCLE.at[0], y: CIRCLE.at[1], r: 0, across: 1 / 12.5 },
  ...rules.map((r) => ({
    ...{ id: r.id, x: CIRCLE.at[0] + r.at[0] * 0.092, y: CIRCLE.at[1] + r.at[1] * 0.07 },
    ...{ r: 0, across: CLOSE },
  })),
];
export const isRule = (id: string | undefined): boolean => id === CIRCLE.id || !!ruleOf(id);
/** Whether it is one of those that the universe follows. */
export const inCircle = (r: Rule): boolean => Math.hypot(...r.at) < 1.1;
export const ruleOf = (id: string | undefined): Rule | undefined => rules.find((r) => r.id === id);

/** What a reader can change. In the universe the power is 2. */
export interface Knobs {
  readonly power: number;
  /** How much charge there is on the string, from 0 to 1. */
  readonly charge: number;
  /** How hard the nucleus pulls, as so many times that of hydrogen. */
  readonly pull: number;
  /** How many sides there are to the shapes on both sides of the circle. */
  readonly sides: number;
}
export const TRUE: Knobs = { power: 2, charge: 0.7, pull: 1, sides: 6 };
/** Once round a shape of so many sides, for a circle 1 wide: from inside the circle, and from outside it. */
export const round = (sides: number): readonly [number, number] => [
  sides * Math.sin(Math.PI / sides),
  sides * Math.tan(Math.PI / sides),
];
/** How much is left at so many times the distance. */
export const left = (times: number, power: number): number => times ** -power;

// ------------------------------------------------------------------------------------------------------- the rule at work

/** From the kite at the top right down to the key. */
export function stringAt(s: number): readonly [number, number] {
  const u = 1 - s;
  return [u * u * 0.86 + 2 * u * s * 0.12 - s * s * 0.72, -u * u * 0.8 + 2 * u * s * 0.42 + s * s * 0.62];
}
const COUNT = 30;
const LONG = 0.21;
/** The distance at which the push is the same whatever the power is. */
const EVEN = 0.16;
/**
 * The loose threads of the string. Each has some charge at its tip, and all of them push each other by the rule. A thread
 * that is not pushed lies along the string. It is a simple run of the rule and not a model of real hemp.
 */
export class Threads {
  readonly #roots = Array.from({ length: COUNT }, (_, i) => {
    const s = 0.06 + (0.9 * i) / COUNT;
    const [a, b] = [stringAt(s), stringAt(s + 0.01)];
    return { at: a, way: Math.atan2(b[1] - a[1], b[0] - a[0]), side: i % 2 ? 1 : -1 };
  });
  /** How far each stands up from the string, in radians. */
  readonly #up = new Float64Array(COUNT);
  /** Where each thread begins and ends. */
  get lines(): readonly (readonly [x0: number, y0: number, x1: number, y1: number])[] {
    return this.#roots.map(({ at: [x, y], way, side }, i) => {
      const a = way + side * this.#up[i]!;
      return [x, y, x + LONG * Math.cos(a), y + LONG * Math.sin(a)];
    });
  }
  /** How far they stand up on average, from 0 for flat to 1 for straight out. */
  get stands(): number {
    return this.#up.reduce((a, b) => a + b, 0) / COUNT / (Math.PI / 2);
  }
  step(dt: number, { power, charge }: Knobs): void {
    const lines = this.lines;
    const turn = lines.map(([x0, y0, x1, y1], i) => {
      let [fx, fy] = [0, 0];
      // the string has some of the charge as well, where each of the others begins
      for (const [j, [a, b, c, d]] of lines.entries())
        for (const [x, y, part] of [
          [c, d, j === i ? 0 : 1],
          [a, b, 0.6],
        ] as const) {
          if (!part) continue;
          const [dx, dy] = [x1 - x, y1 - y];
          const r = Math.max(0.03, Math.hypot(dx, dy));
          const f = (part * charge * charge * left(r / EVEN, power)) / r;
          fx += dx * f;
          fy += dy * f;
        }
      return ((x1 - x0) * fy - (y1 - y0) * fx) * this.#roots[i]!.side;
    });
    for (const [i, t] of turn.entries()) {
      const next = this.#up[i]! + Math.min(0.05, dt) * 5 * (t * 6 - this.#up[i]!);
      this.#up[i] = Math.min(1.5, Math.max(0.02, next));
    }
  }
}

/** How far from the nucleus the electron of hydrogen is found most often, in the picture. */
const NEAREST = 0.26;
/**
 * Where an electron would be found, if somebody looked again and again. How often it is found at some distance follows the
 * rule for the lowest state of one electron. The nearest and the likeliest distance is as many times less as the pull is more.
 */
export class Cloud {
  readonly dots: { readonly way: readonly [number, number, number]; readonly far: number; age: number }[] =
    [];
  #due = 0;
  /** A distance from the nucleus, as chance has it. It is NEAREST that comes up most. */
  static far(chance: () => number = Math.random): number {
    // the sum of three such waits has just the shape of the rule: r² times a fall by the same share at each step
    return (-Math.log((1 - chance()) * (1 - chance()) * (1 - chance())) / 2) * NEAREST;
  }
  step(dt: number): void {
    for (const d of this.dots) d.age += dt;
    while (this.dots[0] && this.dots[0].age > 9) this.dots.shift();
    this.#due += Math.min(0.1, dt) * 70;
    for (; this.#due > 1; this.#due--) {
      const z = 2 * Math.random() - 1;
      const a = Math.random() * 2 * Math.PI;
      const w = Math.sqrt(1 - z * z);
      this.dots.push({ way: [w * Math.cos(a), w * Math.sin(a), z], far: Cloud.far(), age: 0 });
    }
  }
}

/** One thing that goes round another by the rule. It begins again when it has fallen in or flown away. */
export class Orbit {
  at: [number, number] = [0.86, 0];
  way: [number, number] = [0, 0];
  readonly trail: [number, number][] = [];
  #power = 0;
  #rest = 0;
  begin(power: number): void {
    this.#power = power;
    this.at = [0.86, 0];
    this.way = [0, -0.76 * Math.sqrt(this.pull(0.86) * 0.86)];
    this.trail.length = 0;
    this.#rest = 0;
  }
  pull(r: number): number {
    return 0.9 * left(r / 0.6, this.#power);
  }
  step(dt: number, { power }: Knobs): void {
    if (power !== this.#power) this.begin(power);
    const r = Math.hypot(...this.at);
    if (r < 0.13 || r > 1.25) {
      this.#rest += dt;
      if (this.#rest > 1.6) this.begin(power);
      return;
    }
    const n = 12;
    const h = Math.min(0.05, dt) / n;
    for (let i = 0; i < n; i++) {
      const [x, y] = this.at;
      const far = Math.max(0.05, Math.hypot(x, y));
      const a = this.pull(far) / far;
      this.way = [this.way[0] - x * a * h, this.way[1] - y * a * h];
      this.at = [x + this.way[0] * h, y + this.way[1] * h];
    }
    this.trail.push([...this.at]);
    if (this.trail.length > 1500) this.trail.shift();
  }
}
