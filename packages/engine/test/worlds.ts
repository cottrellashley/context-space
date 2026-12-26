/**
 * Worlds made for testing. None of it is true. They are drawn in the hand of the site and weigh about what the drawings
 * of the library do, so that what is measured with them can be believed, and so that a picture of one is worth a look.
 */
import {
  type AnyAsset,
  arrived,
  asset,
  type Data,
  type Facts,
  type Form,
  facts,
  type Gesture,
  guess,
  type Hand,
  type Life,
  type Part,
  type Pen,
  part,
  STEP,
  seeded,
  TAU,
  type Trace,
  type Values,
  type View,
} from '../src/index.ts';

const made_up = guess('It was made up for a test.');

/** An asset with everything filled in that a test does not care about. */
export function make<V extends Values = Values, H = undefined, D extends Data = Data>(
  id: string,
  form: Form<V, H, D>,
  given: Partial<Omit<Facts<V>, 'id' | 'place'>> & { size?: number; life?: Life | 'always' } = {},
): AnyAsset {
  const { size = 1, life = 'always', ...rest } = given;
  return asset(
    facts<V>({
      id,
      name: `a ${id}`,
      say: `Something called ${id}.`,
      realm: 'matter',
      values: {} as V,
      place: { size, complexity: 0, life, source: made_up },
      ...rest,
    }),
    form,
  );
}

// ------------------------------------------------------------------------------------------------- drawings, light to heavy

const poly =
  (points: readonly (readonly [number, number])[], close = true): Trace =>
  (to) => {
    points.forEach(([x, y], i) => {
      if (i === 0) to.moveTo(x, y);
      else to.lineTo(x, y);
    });
    if (close) to.closePath();
  };
const ring =
  (x: number, y: number, r: number): Trace =>
  (to) => {
    to.moveTo(x + r, y);
    to.arc(x, y, r, 0, TAU);
  };

/** Things come about by growing on the spot. */
const grown = (pen: Pen, presence: number, draw: () => void): void => {
  if (presence >= 1) draw();
  else if (presence > 0.001) pen.at({ x: 0, y: 0, size: presence }, draw);
};

const PEBBLE = Array.from({ length: 11 }, (_, i) => {
  const a = (i / 11) * TAU;
  const r = 0.42 + 0.06 * Math.sin(3 * a + 1);
  return [r * Math.cos(a) * 1.12, r * Math.sin(a) * 0.8] as const;
});
function pebble(pen: Pen, { presence }: View): void {
  grown(pen, presence, () => {
    const edge = poly(PEBBLE);
    pen.clear(edge);
    pen.wash(edge, 'matter');
    pen.within(edge, () => {
      pen.hatch(ring(0.18, 0.12, 0.34), { angle: 0.9, gap: 0.045, weight: 0.5, strength: 0.8 });
      pen.hatch(ring(0.24, 0.2, 0.22), { angle: -0.6, gap: 0.05, weight: 0.45, strength: 0.7 });
    });
    pen.ink(edge, { weight: 1.1 });
  });
}

function leaf(pen: Pen, { presence, seconds }: View): void {
  grown(pen, presence, () => {
    pen.at({ x: 0, y: 0.45, size: 1, turn: 0.05 * Math.sin(seconds * 1.7) }, () => {
      const blade: Trace = (to) => {
        to.moveTo(0, 0);
        to.bezierCurveTo(0.42, -0.2, 0.3, -0.72, 0, -0.94);
        to.bezierCurveTo(-0.3, -0.72, -0.42, -0.2, 0, 0);
      };
      pen.clear(blade);
      pen.wash(blade, 'life');
      pen.within(blade, () => {
        pen.hatch((to) => to.rect(0, -1, 0.5, 1), { angle: 0.5, gap: 0.04, weight: 0.4, strength: 0.7 });
        pen.ink(
          (to) => {
            for (let i = 0; i < 9; i++) {
              const y = -0.1 - i * 0.09;
              for (const side of [-1, 1]) {
                to.moveTo(0, y);
                to.quadraticCurveTo(side * 0.14, y - 0.03, side * 0.4, y - 0.18);
              }
            }
          },
          { weight: 0.5 },
        );
      });
      pen.ink(blade);
      pen.ink((to) => {
        to.moveTo(0, 0.05);
        to.lineTo(0, -0.94);
      });
    });
  });
}

const SPIRAL = Array.from({ length: 150 }, (_, i) => {
  const a = i * 0.13;
  const r = 0.03 * Math.exp(a * 0.145);
  return [r * Math.cos(a) + 0.06, r * Math.sin(a)] as const;
});
function shell(pen: Pen, { presence }: View): void {
  grown(pen, presence, () => {
    const last = SPIRAL.slice(-49);
    pen.clear(poly(last));
    pen.wash(poly(last), 'ochre');
    pen.ink(
      (to) => {
        for (let i = 49; i < SPIRAL.length; i += 4) {
          const [x, y] = SPIRAL[i]!;
          const [u, v] = SPIRAL[i - 48]!;
          to.moveTo(u, v);
          to.quadraticCurveTo((x + u) / 2 + 0.02, (y + v) / 2 - 0.02, x, y);
        }
      },
      { weight: 0.5 },
    );
    pen.ink(poly(SPIRAL, false), { weight: 1.1 });
  });
}

function dust(pen: Pen, { presence, seconds }: View): void {
  const random = seeded(7);
  const points: number[] = [];
  for (let i = 0; i < 260 * presence; i++) {
    const a = random() * TAU + seconds * 0.2;
    const r = 0.48 * Math.sqrt(random());
    points.push(r * Math.cos(a), r * Math.sin(a) * 0.62);
  }
  pen.dots(points, 0.008);
}

const TWIGS = (() => {
  const random = seeded(3);
  const lines: [number, number, number, number, number][] = [];
  const grow = (x: number, y: number, a: number, long: number, level: number): void => {
    const u = x + Math.cos(a) * long;
    const v = y + Math.sin(a) * long;
    lines.push([x, y, u, v, level]);
    if (level === 6) return;
    for (const turn of [-0.42, 0.36]) grow(u, v, a + turn + (random() - 0.5) * 0.3, long * 0.76, level + 1);
  };
  grow(0, 0.48, -Math.PI / 2, 0.24, 0);
  return lines;
})();
function tree(pen: Pen, { presence, seconds }: View): void {
  const sway = 0.01 * Math.sin(seconds * 1.3);
  for (let level = 0; level <= 6; level++) {
    const much = part(presence, level / 7, (level + 1) / 7);
    if (much <= 0) break;
    pen.ink(
      (to) => {
        for (const [x, y, u, v, at] of TWIGS) {
          if (at !== level) continue;
          const lean = (h: number): number => sway * (0.48 - h) * 3;
          to.moveTo(x + lean(y), y);
          to.lineTo(x + (u - x) * much + lean(v), y + (v - y) * much);
        }
      },
      { weight: Math.max(0.4, 1.8 - level * 0.3) },
    );
  }
  if (presence > 0.9) {
    const leaves = TWIGS.filter(([, , , , level]) => level === 6).flatMap(([, , u, v]) => [u, v]);
    pen.dots(leaves, 0.018 * part(presence, 0.9, 1), 'ink2');
  }
}

function tablet(pen: Pen, { presence }: View): void {
  grown(pen, presence, () => {
    const slab: Trace = (to) => to.rect(-0.4, -0.48, 0.8, 0.96);
    pen.clear(slab);
    pen.wash(slab, 'mathsFlat');
    pen.ink(slab, { ink: 'maths' });
    ['one', 'two', 'three', 'four'].forEach((word, i) => {
      pen.letters(word, 0, -0.3 + i * 0.2, { size: 0.15, ink: 'maths', face: i === 0 ? 'display' : 'ui' });
    });
  });
}

const HOUSES = (() => {
  const random = seeded(11);
  return Array.from({ length: 34 }, () => {
    const x = -0.48 + random() * 0.88;
    const high = 0.12 + random() * 0.42;
    return [x, 0.45 - high, 0.05 + random() * 0.06, high] as const;
  }).sort((a, b) => a[1] - b[1]);
})();
/** It grows all through its life, so it is another picture at every moment. */
function town(pen: Pen, { presence, now }: View<{ grown: number }>): void {
  HOUSES.forEach(([x, y, wide, high], i) => {
    const much = part(presence * now.grown * HOUSES.length, i, i + 1);
    if (much <= 0) return;
    const wall: Trace = (to) => to.rect(x, y + high * (1 - much), wide, high * much);
    pen.clear(wall);
    pen.wash(wall, 'warm', { shift: 0.012 });
    pen.ink(wall, { weight: 0.6 });
    for (let k = 0; k < 4; k++) {
      pen.fill((to) => to.rect(x + wide * 0.3, y + high * (0.2 + k * 0.18), wide * 0.3, high * 0.06), 'ink2');
    }
  });
}

interface Spin {
  readonly turn: number;
  readonly speed: number;
  readonly held: boolean;
}
/** It turns under the finger, and goes on turning when it is let go. All of it can be taken hold of. */
export const spinning: Hand<Values, Spin> = {
  hint: 'Drag to turn it.',
  start: { turn: 0, speed: 0, held: false },
  on(state, gesture) {
    if (gesture.kind === 'grab') return { ...state, speed: 0, held: true };
    if (gesture.kind === 'drag') return { ...state, turn: state.turn + gesture.dx * 2, held: true };
    if (gesture.kind === 'release') return { ...state, speed: gesture.vx * 2, held: false };
    return state;
  },
  step(state) {
    if (state.held || state.speed === 0) return state;
    const speed = Math.abs(state.speed) < 0.02 ? 0 : state.speed * 0.985;
    return { ...state, turn: state.turn + state.speed * STEP, speed };
  },
};
function globe(pen: Pen, { presence, seconds, hand }: View<Values, Spin>): void {
  grown(pen, presence, () => {
    const disc = ring(0, 0, 0.48);
    pen.clear(disc);
    pen.wash(disc, 'sea');
    pen.within(disc, () => {
      pen.ink(
        (to) => {
          const turn = (hand?.turn ?? 0) + seconds * 0.15;
          for (let i = 0; i < 9; i++) {
            const a = ((((i / 9) * Math.PI + turn) % Math.PI) + Math.PI) % Math.PI;
            const x = Math.cos(a);
            to.moveTo(0, -0.48);
            to.ellipse(0, 0, 0.48 * Math.abs(x), 0.48, 0, -Math.PI / 2, Math.PI / 2, x < 0);
          }
        },
        { weight: 0.5, ink: 'ink2' },
      );
      pen.hatch(
        (to) => {
          to.rect(-1, -1, 2, 2);
          to.moveTo(0.4, -0.12);
          to.arc(-0.1, -0.12, 0.5, 0, TAU, true);
        },
        { angle: 0, gap: 0.03, weight: 0.6 },
      );
    });
    pen.ink(disc, { weight: 1.2 });
  });
}

/** Every kind of drawing there is here, and how many pictures a second it asks for. One in eight changes all the time. */
const KINDS: readonly [name: string, form: Form<any, any, any>, changes?: true][] = [
  ['pebble', { draw: pebble }],
  ['leaf', { draw: leaf, rate: 13 }],
  ['shell', { draw: shell }],
  ['globe', { draw: globe, hand: spinning, rate: 12 }],
  ['tablet', { draw: tablet }],
  ['dust', { draw: dust, rate: 13 }],
  ['tree', { draw: tree, rate: 9 }],
  ['town', { draw: town }, true],
];

// -------------------------------------------------------------------------------------------------- a chart of a hundred

/** The heights of the rows of the chart, as shares of it. A row of things as large as it is tall is set in each. */
const ROWS = [0.15, 0.062, 0.048, 0.098, 0.036, 0.034, 0.075, 0.027, 0.026, 0.115, 0.034];
/** How wide the chart is against its height: that of a phone. */
const WIDE = 0.462;

const thing = (i: number): AnyAsset => {
  const [kind, form, changes] = KINDS[(i * 5 + (i >> 3)) % KINDS.length]!;
  // they come about one after another, all through time
  const from = 13.5e9 * 0.8 ** (i % 60) + 200;
  const state = (at: number, id: string, grown: number) => {
    return { at, id, say: 'It has grown so far.', set: { grown }, source: made_up };
  };
  return make(`${kind}-${i}`, form, {
    life: { from, rise: from / 12 },
    ...(changes && {
      values: { grown: 1 },
      changes: {
        time: [state(from, 'young', 0.2), state(0, 'old', 1)],
        between: { grown: 'log' },
      },
    }),
  });
};

/** A page of specimens, small and large, each with a life of its own. */
export function chart(): AnyAsset[] {
  const parts: Part[] = [];
  const things: AnyAsset[] = [];
  let y = -0.5 + 0.03;
  for (const high of ROWS) {
    const many = Math.floor((WIDE - 0.02) / high);
    const gap = (WIDE - 0.02) / many;
    for (let i = 0; i < many; i++) {
      const one = thing(things.length);
      things.push(one);
      parts.push({
        id: one.facts.id,
        asset: one.facts.id,
        is: 'inside',
        at: { x: -WIDE / 2 + 0.01 + (i + 0.5) * gap, y: y + high / 2, size: high * 0.84 },
        opens: [10, 60],
      });
    }
    y += high + 0.02;
  }
  const page = make(
    'chart',
    {
      draw: (pen) => pen.ink((to) => to.rect(-WIDE / 2, -0.5, WIDE, 1), { weight: 0.6, ink: 'rule2' }),
    },
    { parts, bounds: [-WIDE / 2, WIDE / 2, -0.5, 0.5], size: 1e27 },
  );
  return [page, ...things];
}

/** A page with the same number of things in each of its rows, all of them open to see. */
export function rows(things: readonly AnyAsset[], columns: number, turn = 0): AnyAsset[] {
  const many = Math.ceil(things.length / columns);
  const side = Math.min(WIDE / columns, 1 / many);
  const parts = things.map(
    ({ facts }, i): Part => ({
      id: facts.id,
      asset: facts.id,
      is: 'inside',
      at: {
        x: ((i % columns) - (columns - 1) / 2) * side,
        y: (Math.floor(i / columns) - (many - 1) / 2) * side,
        size: side * 0.9,
        turn,
      },
      opens: [1, 2],
    }),
  );
  const page = make(
    'page',
    { draw: () => {} },
    { parts, bounds: [-WIDE / 2, WIDE / 2, -0.5, 0.5], size: 1e27 },
  );
  return [page, ...things];
}

// ------------------------------------------------------------------------------------------------ things to take hold of

/** What a thing was told, so that a test can read it back. */
export interface Told {
  readonly x: number;
  readonly y: number;
  readonly all: readonly Gesture[];
}
const listening = (over?: (state: Told, x: number, y: number) => boolean): Hand<Values, Told> => ({
  hint: 'Move it.',
  start: { x: 0, y: 0, all: [] },
  on(state, gesture) {
    const all = [...state.all, gesture];
    return gesture.kind === 'drag' ? { x: gesture.x, y: gesture.y, all } : { ...state, all };
  },
  ...(over && { over }),
});
const knobbed = (pen: Pen, { hand }: View<Values, Told>): void => {
  pen.ink(ring(0, 0, 0.45), { weight: 0.5, ink: 'rule2' });
  pen.clear(ring(hand.x, hand.y, 0.08));
  pen.wash(ring(hand.x, hand.y, 0.08), 'maths');
  pen.ink(ring(hand.x, hand.y, 0.08), { ink: 'maths' });
};

/** A knob that can be put anywhere. Only the knob can be taken hold of. */
export const knob = make('knob', {
  draw: knobbed,
  hand: listening((state, x, y) => Math.hypot(x - state.x, y - state.y) < 0.14),
});
/** The same, and all of it can be taken hold of. */
export const slab = make('slab', { draw: knobbed, hand: listening() });

/** It turns when it is dragged, and all of it can be taken hold of. It has a life, so that there is time to go through. */
export const planet = make('planet', { draw: globe, hand: spinning }, { life: { from: 4e9, rise: 1e8 } });

// ----------------------------------------------------------------------------------------------- very far in and far out

/** One thing in another, each a thousandth of the last: forty-two powers of ten from the first to the last. */
export const LEVELS = 14;
export const nest = (ratio = 1e-3, levels = LEVELS): AnyAsset[] =>
  Array.from({ length: levels + 1 }, (_, i) =>
    make(
      `level-${i}`,
      {
        draw(pen) {
          pen.clear((to) => to.rect(-0.5, -0.5, 1, 1));
          pen.ink((to) => to.rect(-0.5, -0.5, 1, 1));
          pen.letters(String(i), -0.3, 0.3, { size: 0.2 });
        },
      },
      {
        size: 1e27 * ratio ** i,
        ...(i < levels && {
          parts: [
            // off to one side, so that a place that is lost shows
            { id: 'in', asset: `level-${i + 1}`, is: 'made-of', at: { x: 0.21, y: -0.13, size: ratio } },
            { id: 'by', asset: 'pebble', is: 'inside', at: { x: -0.2, y: -0.2, size: ratio } },
          ] satisfies Part[],
        }),
      },
    ),
  ).concat(make('pebble', { draw: pebble }));

/** Two of the same side by side, so that there is a way from deep in the one to deep in the other. */
export const twins = (ratio = 1e-3, levels = 7): AnyAsset[] => [
  make(
    'twins',
    { draw: (pen) => pen.ink((to) => to.rect(-0.5, -0.5, 1, 1)) },
    {
      size: 1e27,
      parts: [
        { id: 'left', asset: 'level-0', is: 'inside', at: { x: -0.24, y: 0.1, size: 0.3 } },
        { id: 'right', asset: 'level-0', is: 'inside', at: { x: 0.25, y: -0.2, size: 0.3, turn: 3 } },
      ],
    },
  ),
  ...nest(ratio, levels),
];

/** A thing much wider than it is tall, as many are. */
export const boat = make(
  'boat',
  {
    draw(pen, { presence }) {
      grown(pen, presence, () => {
        const hull: Trace = (to) => {
          to.moveTo(-1.2, 0.1);
          to.bezierCurveTo(-0.8, 0.55, 0.8, 0.55, 1.2, 0.05);
          to.closePath();
        };
        pen.wash(hull, 'ochre');
        pen.ink(hull);
        pen.ink((to) => {
          to.moveTo(0, 0.1);
          to.lineTo(0, -0.5);
          to.lineTo(0.7, 0);
          to.lineTo(0, 0);
        });
      });
    },
  },
  { bounds: [-1.22, 1.22, -0.52, 0.52] },
);

// ------------------------------------------------------------------------------------------------------- and the awkward

/** It cannot be drawn between two moments, as when somebody has made a mistake. */
export const broken = make(
  'broken',
  {
    draw(pen, { ago }) {
      pen.within(ring(0, 0, 0.1), () => {
        if (ago > 1e9 && ago < 2e9) throw new Error('This drawing has a mistake in it.');
        pen.fill(ring(0, 0, 0.5));
      });
      pen.ink(ring(0, 0, 0.5));
    },
  },
  { life: { from: 13e9 } },
);

/** What it draws has to be fetched. It comes when it is let. */
export function letter(): { asset: AnyAsset; arrive(word: string): void } {
  let word: string | undefined;
  return {
    asset: make('letter', {
      data: { word: { get: () => word } },
      draw(pen, { data }) {
        pen.ink((to) => to.rect(-0.5, -0.5, 1, 1));
        if (data.word) pen.letters(data.word as string, 0, 0, { size: 0.4 });
      },
    }),
    arrive(given) {
      word = given;
      arrived();
    },
  };
}
