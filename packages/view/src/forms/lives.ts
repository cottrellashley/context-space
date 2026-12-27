import { type Thing as Asset, things as assets, earth, type Plates, platesFrom } from '@hkp/assets/solid';
import { type Amount, amountAt, things as chosen, type Stage, type Thing } from '@hkp/chosen';
import { LOOKS } from '@hkp/minimap';
import { aboutY, aboutZ, after, ball, GRAIN, type Piece, type Vec } from '@hkp/solid';
import { type Form, type Life, type Living, sayDate, type Told } from '../form.ts';
import { facing, Pen } from './pen.ts';

const TAU = Math.PI * 2;
const clamp = (x: number): number => Math.min(1, Math.max(0, x));
/** From 0 to 1 while `x` goes from `a` to `b`. */
const soft = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const hash = (i: number, k: number): number => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A clock that gives each stage of a life the seconds that it deserves. */
function lifeOf(stages: readonly Pick<Stage, 'at' | 'watch'>[], last: number): Life {
  const from = stages.filter((s) => s.at > last);
  const marks = from.flatMap((s, i) => {
    const m = { at: s.at, to: from[i + 1]?.at ?? last, long: s.watch };
    // what is told of today is seen today. After that, the years until something changes go by quickly
    return s.at === 0
      ? [
          { ...m, to: 0 },
          { ...m, long: 2.5 },
        ]
      : [m];
  });
  const long = marks.reduce((sum, m) => sum + m.long, 0);
  return {
    long,
    at(seconds) {
      let s = Math.max(0, seconds);
      for (const m of marks) {
        if (s <= m.long) return m.at + (m.to - m.at) * (s / m.long);
        s -= m.long;
      }
      return last;
    },
    of(date) {
      let s = 0;
      for (const m of marks) {
        if (date > m.at || (date === m.at && date === m.to)) return s;
        if (date > m.to) return s + (m.long * (m.at - date)) / (m.at - m.to);
        s += m.long;
      }
      return s;
    },
    say: sayDate,
  };
}
const stageAt = (t: Thing, ago: number): Stage => t.stages.findLast((s) => s.at >= ago) ?? t.stages[0]!;
const saysOf = ({ name, say }: Stage): string => `${name}. ${say}`;

// ---- stars, drawn from what is known of each: how wide, how hot, and how far its gas has come
/** The two colours that a heat lies between. */
const glow = (kelvin: number): readonly ['hot' | 'warm', 'warm' | 'ice', number] =>
  kelvin < 6200 ? ['hot', 'warm', soft(3900, 5600, kelvin)] : ['warm', 'ice', soft(6200, 11000, kelvin)];
const amount = (a: Amount | undefined, ago: number): number => (a ? (amountAt(a, ago) ?? 0) : 0);
/** Gas that a star has thrown off: how far it has come, and how much of it can still be seen. */
function thrown(a: Amount | undefined, ago: number): readonly [across: number, seen: number] {
  const keys = a?.keys.filter((k) => k[1] !== null) ?? [];
  const [first, last] = [keys[0], keys.at(-1)];
  if (!first || !last || ago > first[0]) return [0, 0];
  if (ago > last[0]) return [amount(a, ago), 1];
  // after the last date that is known it goes on as it went, and thins away
  const [since, took] = [last[0] - ago, first[0] - last[0]];
  return [last[1]! * (1 + since / took), 1 - soft(0, 2, since / took)];
}
/** How large the map in the corner draws a neutron star and a black hole. */
const DRAWN: Readonly<Partial<Record<Stage['looks'], number>>> = {
  'neutron-star': 0.105,
  'black-hole': 0.165,
};
/** The same thing, so many times as large. */
const scaled = (pieces: readonly Piece[], k: number): Piece[] =>
  pieces.map((p) => {
    if ('grains' in p) {
      const g = p.grains.slice(0, p.count * GRAIN);
      for (let i = 0; i < g.length; i += GRAIN) {
        for (const j of [0, 1, 2, 6]) g[i + j]! *= k;
      }
      return { ...p, grains: g };
    }
    const size = p.size ?? 1;
    return {
      ...p,
      size: typeof size === 'number' ? size * k : ([size[0] * k, size[1] * k, size[2] * k] as const),
      ...(p.at && { at: [p.at[0] * k, p.at[1] * k, p.at[2] * k] as const }),
    };
  });

class Star implements Living {
  readonly #thing: Thing;
  readonly #widest: number;
  readonly #last: number;
  readonly #rays = new Pen(40);
  readonly #gas = new Pen(1500);
  readonly #glow = new Pen(700);
  constructor(thing: Thing) {
    this.#thing = thing;
    this.#widest = Math.max(...thing.amounts.across.keys.map((k) => k[1] ?? 0));
    this.#last = endOf(thing);
  }

  /** How tall the picture has to be for the star alone. One that is a hundred times as wide is not drawn as large as that. */
  #body(ago: number): number {
    const half = amount(this.#thing.amounts.across, ago) / 2;
    const drawn = DRAWN[stageAt(this.#thing, ago).looks];
    return half / (drawn ?? Math.max(0.12, 0.4 * ((2 * half) / this.#widest) ** 0.13));
  }
  /** Metres from the foot of the picture to its head. Gas that is flying off makes it more for a while. */
  tallAt(ago: number): number {
    const body = this.#body(ago);
    const [gas, seen] = thrown(this.#thing.amounts.cloud, ago);
    if (!seen) return body;
    const stage = stageAt(this.#thing, ago);
    const i = this.#thing.stages.indexOf(stage);
    const gone = (stage.at - ago) / (stage.at - (this.#thing.stages[i + 1]?.at ?? this.#last));
    // once the burst is over it goes in, to what is left in the middle. Later on the cloud is seen first
    const first = this.#thing.stages[i - 1]?.looks === 'burst';
    const u = stage.looks === 'burst' ? 0 : first ? soft(0.08, 0.5, gone) : soft(0.4, 0.75, gone);
    return Math.exp(Math.log(Math.max(gas * 1.15, body)) * (1 - u) + Math.log(body) * u);
  }

  pieces({ t: ago, sec, tall, turn, px }: Told): readonly Piece[] {
    const { looks } = stageAt(this.#thing, ago);
    const { across, kelvin, cloud } = this.#thing.amounts;
    const heat = amount(kelvin, ago);
    const r = amount(across, ago) / 2 / tall;
    const [gas, seen] = thrown(cloud, ago);
    const out: Piece[] = [];
    // from close by, the cloud is all round and too thin to see
    const near = gas ? soft(6, 1.6, gas / tall) : 0;
    if (gas / 2 / tall > r && seen * near > 0.01)
      out.push(...this.#cloud(gas / 2 / tall, heat, sec, seen * near));
    if (looks === 'gas-cloud') {
      // gas falls in from all sides on to what is to be a star
      const pen = this.#gas.begin();
      for (let i = 0; i < 1300; i++) {
        const u = 1 - ((hash(i, 1) + sec * 0.05 * (0.6 + hash(i, 2))) % 1);
        const [y, a] = [2 * hash(i, 3) - 1, hash(i, 4) * TAU + (1 - u) * 1.6];
        const s = Math.sqrt(1 - y * y);
        const d: Vec = [Math.cos(a) * s, y * (0.35 + 0.65 * u), Math.sin(a) * s];
        const far = r + (0.62 - r) * u;
        const on = (k: number): Vec => [d[0] * k, d[1] * k, d[2] * k];
        pen.line(on(far), on(far + 0.014), 0.75 * Math.min(1, u * 6, (1 - u) * 5));
      }
      out.push(pen.piece('ink', 1.15));
    }
    const drawn = DRAWN[looks];
    if (drawn && r / drawn > 0.04) {
      const its = LOOKS[looks]!.pieces({ ago, age: 0, sec, px });
      return [...out, ...scaled(its, r / drawn)];
    }
    const small = Math.max(r, 2.2 / px);
    out.push({
      shape: ball,
      size: small,
      turn: aboutY(sec * 0.1),
      wash: glow(heat),
      skin: 'star',
      how: [1 - soft(3600, 5200, heat), 0, 0, 0],
      outline: 1.1,
    });
    const pen = this.#rays.begin();
    const many = 34;
    const reach = 0.02 + 0.03 * Math.min(1, small * 2.5);
    for (let i = 0; i < many; i++) {
      const a = (i / many) * TAU + sec * 0.04;
      const l = reach * (0.75 + 0.55 * (i % 2) + 0.25 * Math.sin(sec * 1.7 + i * 2.4));
      const d = facing(turn, [Math.cos(a), Math.sin(a), 0]);
      const on = (k: number): Vec => [d[0] * k, d[1] * k, d[2] * k];
      pen.line(on(small + 0.016), on(small + 0.016 + l), 0.85);
    }
    out.push(pen.piece('ink', 1.2));
    return out;
  }

  /** What it has thrown off: a skin of threads that thins as it grows. */
  #cloud(gas: number, heat: number, sec: number, seen: number): Piece[] {
    const [cold, hot] = [this.#gas.begin(), this.#glow.begin()];
    for (let i = 0; i < 2100; i++) {
      const [y, a] = [2 * hash(i, 5) - 1, hash(i, 6) * TAU];
      const s = Math.sqrt(1 - y * y);
      const d: Vec = [Math.cos(a) * s, y, Math.sin(a) * s];
      // it is thickest near its edge, and comes in lumps
      const lump = Math.sin(d[0] * 7 + 2 * Math.sin(d[1] * 6)) + Math.sin(d[1] * 8 + 2 * Math.sin(d[2] * 7));
      if (lump < -0.55) continue;
      const far = gas * (0.62 + 0.38 * hash(i, 7) ** 0.45 + 0.05 * lump) * (1 + 0.004 * Math.sin(sec + i));
      const long = gas * (0.018 + 0.03 * hash(i, 8));
      const on = (k: number): Vec => [d[0] * k, d[1] * k, d[2] * k];
      const inner = far < gas * 0.86;
      (inner && hash(i, 9) < 0.5 + (heat > 2e4 ? 0.3 : 0) ? hot : cold).line(
        on(far - long),
        on(far + long),
        (0.35 + 0.5 * hash(i, 10)) * seen,
      );
    }
    return [cold.piece('ink', 1.1), hot.piece('hot', 1.3)];
  }

  words({ t }: Told): string {
    return saysOf(stageAt(this.#thing, t));
  }
}

/** The future is drawn for the stars, whose ends are known. The last stage is given as long again as it has been going. */
const endOf = (t: Thing): number => {
  const last = t.stages.at(-1)!.at;
  if (t.ends !== undefined && last < 0) return t.ends;
  return last > 0 ? 0 : last - Math.max(Math.abs(last) * 0.08, 10);
};

/** Its history, with the words about the burst from when the gas begins to fly off. */
function told(t: Thing): Thing {
  const first = t.amounts.cloud?.keys[0]?.[0];
  if (first === undefined) return t;
  const stages = t.stages.map((s, i) =>
    s.looks === 'burst' && first > s.at && first < (t.stages[i - 1]?.at ?? 0) ? { ...s, at: first } : s,
  );
  return { ...t, stages };
}
function starForm(its: Thing): Form {
  const t = told(its);
  const life = lifeOf(t.stages, endOf(t));
  const measured = new Star(t);
  return {
    id: t.id,
    name: t.name,
    say: `${t.say} It is seen as it changes from its beginning to its end.`,
    numbers: {},
    clock: life,
    tall: (_, ago) => measured.tallAt(ago),
    stand: [0, 0.12],
    begin: () => new Star(t),
  };
}

/** With its Moon, which the map in the corner leaves out. */
const EARTH: (typeof LOOKS)[string] = {
  tip: 0.12,
  pieces: ({ ago, sec, px }) => scaled(earth.pieces({ ago, sec, px, presence: 1, sway: 0, since: 99 }), 0.86),
};

/** What the map in the corner draws, with the words and the dates of the history that is written for it. */
function lookForm(t: Thing): Form | undefined {
  const look = t.id === 'earth' ? EARTH : LOOKS[t.id];
  if (!look) return undefined;
  const stages = t.stages.filter((s) => s.at > 0);
  return {
    id: t.id,
    name: t.name,
    say: `${t.say} It is seen as it changes from its beginning until today.`,
    numbers: {},
    clock: lifeOf(stages, 0),
    stand: [0, look.tip ?? 0.1],
    wide: (look.tip ?? 0) > 0.3 ? 1.25 : 1,
    begin: () => {
      // the land is a large file, which a page without an Earth does not need
      if (t.id === 'earth')
        platesFrom(async () => (await import('@hkp/assets/plates')).default as unknown as Plates);
      return {
        pieces: ({ t: ago, sec, px }) => {
          const at = Math.max(0, ago);
          if (stageAt(t, at).looks === 'molten' && t.id !== 'earth')
            return [
              {
                shape: ball,
                size: 0.4 * (0.7 + 0.3 * soft(t.began, t.began - 3e7, at)),
                turn: after(aboutZ(0.2), aboutY(sec * 0.12)),
                wash: 'matter',
                skin: 'moon',
                how: [1, 0, 0, 0],
                outline: 1.2,
              },
            ];
          return look.pieces({ ago: at, age: t.began - at, sec, px });
        },
        words: ({ t: ago }) => saysOf(stageAt(t, Math.max(0, ago))),
      };
    },
  };
}

// ---- what is not in the sky
const TOLD: Readonly<Record<string, Partial<Form> & { readonly say: string }>> = {
  dna: {
    name: 'A piece of DNA',
    say: 'Two strands are wound about each other, with a rung between them for each letter.',
    // fifteen rungs, a third of a nanometre apart
    tall: () => 5.1e-9,
  },
  cell: {
    name: 'A living cell',
    say: 'A cell is open at the front, so that its parts are seen. It divides now and then.',
  },
  creature: {
    name: 'The line that leads to us',
    say: 'One animal changes from a worm to a fish, and on to a person.',
  },
  dinosaur: {
    name: 'The dinosaurs',
    say: 'One animal changes as the dinosaurs did, from the first to the last.',
  },
  brain: { name: 'A brain', say: 'A brain is seen from the side. Its folds grow deeper with time.' },
  polyhedron: {
    name: 'Two solids that are each other’s partner',
    say: 'A solid with twelve faces changes into one with twenty, and back.',
  },
};
/** The dates that their drawings change by. The time from one to the next takes as long to watch, wherever it is. */
const HISTORY: Readonly<Record<string, readonly number[]>> = {
  // it grows a nucleus and lodgers
  cell: [2.2e9, 1.75e9, 1.5e9, 0],
  creature: [6.2e8, 5.6e8, 5.18e8, 4.2e8, 3.75e8, 3.1e8, 2.2e8, 6.5e7, 2.3e7, 4e6, 3e5, 0],
  dinosaur: [2.31e8, 1.9e8, 1.5e8, 1e8, 6.9e7, 6.6052e7],
  brain: [9e7, 2.5e7, 6e6, 1.5e6, 2e5, 0],
};

function assetForm(a: Asset): Form | undefined {
  const told = TOLD[a.id];
  if (!told) return undefined;
  const dates = HISTORY[a.id];
  return {
    id: a.id,
    name: a.name,
    numbers: {},
    ...(dates && {
      clock: lifeOf(
        dates.slice(0, -1).map((at) => ({ at, watch: 4 })),
        dates.at(-1)!,
      ),
    }),
    stand: [0, a.tip ?? 0.06],
    ...told,
    begin: () => {
      let touched = -99;
      let now = 0;
      return {
        pieces: ({ t, sec, px }) => {
          now = sec;
          const since = sec - touched;
          const sway = since < 6 ? Math.exp(-since * 1.1) * Math.sin(since * 7) : 0;
          return a.pieces({ ago: dates ? Math.max(0, t) : 0, sec, px, presence: 1, sway, since });
        },
        touch: () => {
          touched = now;
        },
      };
    },
  };
}

const STARS = new Set(['star', 'black-hole']);
export const lives: readonly Form[] = [
  ...chosen.map((t) => (STARS.has(t.type) ? starForm(t) : lookForm(t))),
  ...assets.map(assetForm),
].filter((f) => f !== undefined);
