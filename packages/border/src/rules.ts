/**
 * The part of mathematics that explains what happens in the universe. It is a circle on the map of the mind, inside
 * mathematics. A thing follows a rule, a rule is one case of a wider one, and other things follow the same. To go up in the
 * circle is to go from one case to what is true of many. Nothing here has a date.
 */
export interface Rule {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  /** Where it is in the circle, from -1 to 1 across and down. */
  readonly at: readonly [number, number];
  /** The wider rule that this is a case of. */
  readonly of?: string;
  /** What is before the distance in the formula. */
  readonly formula?: string;
  readonly picture: 'waves' | 'push' | 'pull' | 'curve' | 'threads' | 'orbit' | 'light';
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
export const rules: readonly Rule[] = [
  {
    ...{ id: 'rule-spreading', name: 'Weaker with distance', at: [0, -0.7], picture: 'waves', source: HYPER },
    say: 'What spreads evenly from a point has more room to fill the further it goes.',
    formula: '1',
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
    ...{ formula: 'F = k q Q', found: 'electric-force-law', source: APS },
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
    formula: 'F = G m M',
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
    ...{ formula: 'B = k L', source: HYPER },
  },
  {
    ...{
      id: 'rule-threads',
      name: 'Threads on the string',
      at: [-0.64, 0.74],
      of: 'rule-electric',
      picture: 'threads',
    },
    say: 'Every thread has the same kind of charge, so they push each other away and stand up.',
    ...{ seen: 'kite-experiment', found: 'electric-force-law', source: FRANKLIN },
  },
  {
    ...{
      id: 'rule-orbit',
      name: 'A moon on its way round',
      at: [0, 0.74],
      of: 'rule-gravity',
      picture: 'orbit',
    },
    say: 'With this rule the path closes, and the moon comes round to where it was.',
    ...{ seen: 'moon', source: BERTRAND },
  },
  {
    ...{
      id: 'rule-starlight',
      name: 'The light of a star',
      at: [0.64, 0.74],
      of: 'rule-brightness',
      picture: 'light',
    },
    say: 'Twice as far away, the same light has four times the area to cover.',
    ...{ seen: 'sun', source: HYPER },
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
export const ruleOf = (id: string | undefined): Rule | undefined => rules.find((r) => r.id === id);

/** What a reader can change. In the universe the power is 2. */
export interface Knobs {
  readonly power: number;
  /** How much charge there is on the string, from 0 to 1. */
  readonly charge: number;
}
export const TRUE: Knobs = { power: 2, charge: 0.7 };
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
