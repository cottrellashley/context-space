import { Maker, type Shape, type Vec } from '@hkp/solid';
import { type Drawing, drawing, fitted, limb, MARK, smoothed, taper } from './fauna.ts';

/**
 * Dinosaurs, other reptiles, birds and whatever else goes on two legs. One body is drawn for all of them, along one line from
 * the end of the tail to the nose. What makes each what it is stands in a table. Lengths go by the height of the hips.
 */
interface Creature {
  /** How long the tail is, how thick at its root, and how far its end hangs down. */
  readonly tail: readonly [long: number, thick: number, drop: number];
  /** How long, and half of how deep and how wide the body is, and how far it is held up in front. */
  readonly body: readonly [long: number, deep: number, wide: number];
  readonly pitch?: number;
  readonly neck: readonly [long: number, rise: number, thick: number];
  readonly head: readonly [long: number, deep: number, wide: number, down: number];
  /** How far the nose narrows. */
  readonly nose?: number;
  readonly legs: 'two' | 'four' | 'pillars' | 'sprawl';
  readonly leg: number;
  /** The front legs of what goes on four, as a part of the hind ones. */
  readonly fore?: number;
  /** The arms of what goes on two. */
  readonly arm?: number;
  readonly foot?: number;
  readonly beak?: readonly [long: number, thick: number, hook: number];
  readonly wing?: number | undefined;
  readonly fan?: readonly [long: number, wide: number];
  readonly plates?: 'high' | 'low' | 'sail' | undefined;
  readonly spikes?: 'tail' | 'side';
  readonly horns?: 'three' | 'brow';
  readonly crest?: number;
  readonly ears?: number;
  readonly dome?: true;
  readonly coat?: 'plain';
  readonly bib?: true;
}
const HUNTER: Creature = {
  ...{
    tail: [2, 0.24, 0.1],
    body: [0.95, 0.31, 0.2],
    neck: [0.42, 0.95, 0.17],
    head: [0.5, 0.19, 0.12, 0.12],
  },
  ...{ nose: 0.62, legs: 'two', leg: 0.085, arm: 0.36 },
};
const RUNNER: Creature = {
  ...{
    tail: [1.9, 0.13, 0.05],
    body: [0.75, 0.19, 0.13],
    neck: [0.5, 1.1, 0.075],
    head: [0.33, 0.085, 0.055, 0.25],
  },
  ...{ nose: 0.4, legs: 'two', leg: 0.055, arm: 0.42 },
};
const FEATHERED: Creature = { ...RUNNER, wing: 0.55, fan: [0.5, 0.22] };
const DUCKBILL: Creature = {
  ...{ tail: [1.8, 0.27, 0.15], body: [1.2, 0.36, 0.25], pitch: -0.12, neck: [0.6, 0.85, 0.14] },
  ...{ head: [0.5, 0.14, 0.095, 0.35], nose: 0.8, legs: 'four', leg: 0.1, fore: 0.62 },
};
const GIANT: Creature = {
  ...{
    tail: [2.6, 0.26, 0.35],
    body: [1.25, 0.4, 0.3],
    neck: [2.1, 0.55, 0.13],
    head: [0.22, 0.08, 0.06, 0.4],
  },
  ...{ nose: 0.7, legs: 'pillars', leg: 0.12, fore: 0.98 },
};
const CROCODILE: Creature = {
  ...{
    tail: [3.4, 0.42, 0.5],
    body: [2.3, 0.46, 0.62],
    neck: [0.5, 0.05, 0.36],
    head: [1.35, 0.25, 0.36, 0.06],
  },
  ...{ nose: 0.36, legs: 'sprawl', leg: 0.15, plates: 'low' },
};
const WALKER: Creature = {
  ...{ tail: [0.5, 0.21, 0.16], body: [0.62, 0.27, 0.2], pitch: 0.12, neck: [0.8, 1.35, 0.055] },
  ...{ head: [0.13, 0.055, 0.045, 0.1], legs: 'two', leg: 0.036, beak: [0.12, 0.024, 0.1], wing: 0.6 },
};
const TALL: Creature = {
  ...WALKER,
  ...{ tail: [0.36, 0.11, 0.1], body: [0.42, 0.15, 0.11], neck: [0.62, 1.35, 0.032], leg: 0.017 },
  ...{ head: [0.09, 0.034, 0.028, 0.1], beak: [0.17, 0.014, 0], wing: 0.55, coat: 'plain' },
};
const FOWL: Creature = {
  ...{ tail: [0.62, 0.32, 0], body: [0.85, 0.4, 0.33], pitch: 0.2, neck: [0.6, 1.3, 0.11] },
  ...{ head: [0.2, 0.09, 0.075, 0.1], legs: 'two', leg: 0.05, beak: [0.13, 0.035, 0.3], wing: 0.8 },
  fan: [0.7, 0.3],
};
const PENGUIN: Creature = {
  ...{ tail: [0.8, 0.62, 0.95], body: [2.7, 0.85, 0.72], pitch: 1.42, neck: [0.6, 1.5, 0.4] },
  ...{
    head: [0.5, 0.33, 0.29, 0],
    legs: 'two',
    leg: 0.2,
    beak: [0.45, 0.07, 0.2],
    wing: 1.9,
    bib: true,
    coat: 'plain',
  },
};

/** Which of them a kind is like, by its name in the tables. The first that fits is taken. */
const LIKE: readonly (readonly [RegExp, Creature])[] = [
  [
    /tyrannosaurus/,
    { ...HUNTER, neck: [0.4, 0.95, 0.21], head: [0.55, 0.23, 0.165, 0.1], arm: 0.17, leg: 0.1, nose: 0.75 },
  ],
  [/abelisaur/, { ...HUNTER, head: [0.4, 0.21, 0.12, 0.1], arm: 0.13, nose: 0.85, horns: 'brow' }],
  [/cryolophosaurus/, { ...HUNTER, crest: 0.1 }],
  [/allosaurus/, { ...HUNTER, horns: 'brow' }],
  [/theropod|dryptosaurus/, { ...HUNTER, arm: 0.46 }],
  [/postosuchus/, { ...HUNTER, legs: 'four', fore: 0.72, plates: 'low', pitch: -0.1, leg: 0.09 }],
  [/spinosaurus/, { ...HUNTER, head: [0.72, 0.13, 0.085, 0.12], nose: 0.45, plates: 'sail', arm: 0.5 }],
  [/velociraptor|dromaeosaur|leaellynasaura/, FEATHERED],
  [
    /ornithomimo/,
    { ...FEATHERED, neck: [0.8, 1.2, 0.055], head: [0.22, 0.06, 0.045, 0.3], beak: [0.08, 0.03, 0.1] },
  ],
  [/coelophysis/, RUNNER],
  [
    /plateosaurus/,
    {
      ...RUNNER,
      body: [1, 0.3, 0.21],
      tail: [1.9, 0.22, 0.1],
      neck: [0.95, 0.9, 0.09],
      leg: 0.09,
      head: [0.24, 0.075, 0.055, 0.3],
    },
  ],
  [/lambeosaur/, { ...DUCKBILL, crest: 0.13 }],
  [/iguanodon|edmontosaurus|hadrosaur/, DUCKBILL],
  [/brachiosaurus/, { ...GIANT, tail: [1.7, 0.24, 0.5], pitch: 0.24, fore: 1.22, neck: [2, 1.12, 0.14] }],
  [/diplodocus/, { ...GIANT, tail: [3.8, 0.27, 0.45], neck: [2.2, 0.22, 0.12] }],
  [/sauropod|titanosaur/, GIANT],
  [
    /stegosaurus/,
    {
      ...{ tail: [1.35, 0.24, 0.05], body: [1.35, 0.42, 0.24], pitch: -0.28, neck: [0.45, -0.1, 0.12] },
      ...{ head: [0.3, 0.085, 0.06, 0.4], nose: 0.6, legs: 'pillars', leg: 0.1, fore: 0.62 },
      ...{ plates: 'high', spikes: 'tail' },
    },
  ],
  [
    /triceratops/,
    {
      ...{ tail: [1.15, 0.26, 0.4], body: [1.45, 0.42, 0.33], pitch: -0.1, neck: [0.2, 0.1, 0.3] },
      ...{
        head: [0.75, 0.25, 0.2, 0.42],
        nose: 0.42,
        legs: 'pillars',
        leg: 0.13,
        fore: 0.82,
        horns: 'three',
      },
    },
  ],
  [
    /nodosaur|scutosaurus/,
    {
      ...{ tail: [1.5, 0.27, 0.45], body: [1.75, 0.44, 0.52], neck: [0.3, 0.1, 0.24] },
      ...{
        head: [0.42, 0.17, 0.17, 0.35],
        nose: 0.6,
        legs: 'pillars',
        leg: 0.12,
        fore: 0.86,
        spikes: 'side',
      },
      plates: 'low',
    },
  ],
  [
    /dimetrodon/,
    {
      ...{
        tail: [2, 0.26, 0.6],
        body: [1.9, 0.4, 0.36],
        neck: [0.25, 0.3, 0.27],
        head: [0.75, 0.26, 0.17, 0.15],
      },
      ...{ nose: 0.6, legs: 'sprawl', leg: 0.13, plates: 'sail' },
    },
  ],
  [
    /glyptodon/,
    {
      ...{
        tail: [1, 0.24, 0.35],
        body: [1.5, 0.5, 0.45],
        neck: [0.2, 0, 0.24],
        head: [0.45, 0.24, 0.18, 0.5],
      },
      ...{ nose: 0.75, legs: 'pillars', leg: 0.14, fore: 0.95, dome: true },
    },
  ],
  [/thoracosaurus|hyposaurus/, { ...CROCODILE, head: [1.7, 0.2, 0.27, 0.05], nose: 0.2 }],
  [/nothosaurus/, { ...CROCODILE, neck: [1.6, 0.3, 0.2], head: [0.7, 0.14, 0.15, 0.1], plates: undefined }],
  [
    /ichthyostega|amphibian/,
    { ...CROCODILE, tail: [2, 0.4, 0.5], head: [0.95, 0.22, 0.42, 0.05], nose: 0.75, plates: undefined },
  ],
  [
    /kangaroo/,
    {
      ...{ tail: [1.45, 0.19, 0.95], body: [1.05, 0.3, 0.2], pitch: 1.05, neck: [0.3, 1.3, 0.1] },
      ...{
        head: [0.32, 0.105, 0.08, 0.35],
        nose: 0.5,
        legs: 'two',
        leg: 0.075,
        arm: 0.4,
        foot: 1.5,
        ears: 0.26,
        coat: 'plain',
      },
    },
  ],
  [/penguin/, PENGUIN],
  [/cassowary/, { ...WALKER, crest: 0.12, body: [0.66, 0.29, 0.21] }],
  [
    /gastornis|terror-bird/,
    { ...WALKER, neck: [0.62, 1.3, 0.1], head: [0.22, 0.13, 0.085, 0.1], beak: [0.3, 0.1, 0.8], leg: 0.055 },
  ],
  [/moa/, { ...WALKER, body: [0.75, 0.33, 0.25], leg: 0.06, wing: undefined }],
  [/emu|rhea/, WALKER],
  [/egret|crane|ibis|shorebird/, TALL],
  [/peafowl|lyrebird/, { ...FOWL, neck: [0.85, 1.35, 0.075], fan: [2, 0.4] }],
  [/goose/, { ...FOWL, neck: [0.9, 1.35, 0.075], fan: [0.3, 0.2], beak: [0.2, 0.05, 0.1] }],
  [/pelican/, { ...FOWL, neck: [0.95, 1.4, 0.075], fan: [0.3, 0.2], beak: [0.65, 0.05, 0.1] }],
  [/turkey|capercaillie|chicken/, FOWL],
];

type Ring = readonly [x: number, y: number, tall: number, wide: number, tilt?: number];
const along = (rings: readonly Ring[]): { at: Vec; tall: number; wide: number }[] =>
  rings.map(([x, y, tall, wide]) => ({ at: [x, y, 0], tall, wide }));

function drawn(id: string, c: Creature, fine: boolean, ratio: number): { shape: Shape; core: number } {
  const m = new Maker();
  const [steps, cols] = fine ? [5, 20] : [1, 8];
  const coat = c.coat ? MARK.coat : MARK.scales;
  const { pitch = 0, nose = 0.5 } = c;
  const [tl, tt, drop] = c.tail;
  const [bl, deep, wide] = c.body;
  const sprawl = c.legs === 'sprawl';
  /** The hips stand one high, but what goes low has its belly near the ground. */
  const H = 1;
  const go = (from: readonly [number, number], a: number, l: number): [number, number] => [
    from[0] + Math.cos(a) * l,
    from[1] + Math.sin(a) * l,
  ];
  // ---- the line of the back, from the hips on
  const hip: [number, number] = [0, H - (sprawl ? deep * 0.35 : 0)];
  const breast = go(hip, pitch, bl);
  const body = (u: number, more = 0): [number, number] => {
    const [x, y] = go(hip, pitch, bl * u);
    return [x, y + more];
  };
  const [nl, rise, nt] = c.neck;
  const neck: [number, number][] = [breast];
  // the neck bends up, and then lets the head look ahead
  for (let i = 1; i <= 4; i++)
    neck.push(go(neck[i - 1]!, pitch + (rise - pitch) * [0.55, 1, 1.12, 0.8][i - 1]!, nl / 4));
  const [hl, hd, hw, down] = c.head;
  const poll = neck[4]!;
  const face = (u: number): [number, number] => go(poll, -down, hl * u);
  const tail = (u: number): [number, number] => [
    -tl * u,
    hip[1] - drop * (0.4 * u + 0.6 * u * u) - 0.1 * tt * u,
  ];
  const neckAt = (i: number, k: number): Ring => {
    const thick = nt + (deep * 0.78 - nt) * k;
    return [...neck[i]!, thick, nt * 0.8 + (wide * 0.72 - nt * 0.8) * k];
  };
  const rings: Ring[] = [
    [...tail(1), tt * 0.03, tt * 0.03],
    [...tail(0.75), tt * 0.2, tt * 0.17],
    [...tail(0.45), tt * 0.48, tt * 0.4],
    [...tail(0.2), tt * 0.86, tt * 0.7],
    [...tail(0.02), (tt + deep) * 0.6, wide * 0.82],
    [...body(0.24, -0.02 * deep), deep * 0.95, wide * 0.97],
    [...body(0.52, -0.08 * deep), deep * 1.04, wide],
    [...body(0.82, -0.03 * deep), deep * 0.9, wide * 0.88],
    neckAt(1, 0.42),
    neckAt(2, 0.12),
    neckAt(3, 0),
    [...face(0.04), hd * 0.82, hw * 0.86],
    [...face(0.3), hd, hw],
    [...face(0.64), hd * (0.25 + 0.72 * nose), hw * (0.2 + 0.7 * nose)],
    [...face(0.93), hd * (0.12 + 0.66 * nose), hw * (0.12 + 0.62 * nose)],
    [...face(1), hd * 0.4 * nose, hw * 0.4 * nose],
  ];
  limb(m, along(smoothed(rings, steps)), cols, coat);

  // ---- legs. Two that stand across from each other step together
  const n = fine ? 9 : 5;
  const L = c.leg;
  const step = (hipY: number, way: number) => (p: Vec) => (way * 0.3 * Math.max(0, hipY - p[1])) / H;
  const toes = (x: number, z: number, long: number, way: (p: Vec) => number): void => {
    for (const a of fine ? [-0.45, 0, 0.45] : [0]) {
      const end: Vec = [x + Math.cos(a) * long, 0.012, z + Math.sin(a) * long];
      taper(
        m,
        [
          [x - long * 0.15, L * 0.6, z],
          [x + Math.cos(a) * long * 0.55, L * 0.4, z + Math.sin(a) * long * 0.55],
          end,
        ],
        L * 0.55,
        coat,
        1,
        6,
        way,
      );
    }
  };
  for (const s of [1, -1]) {
    const z = s * wide * 0.66;
    const way = step(H * 0.9, s);
    if (c.legs === 'two' || c.legs === 'four') {
      const f = c.foot ?? 1;
      limb(
        m,
        along(
          smoothed(
            [
              [-0.04, hip[1] - deep * 0.05, L * 1.6, L * 0.9],
              [0.05, H * 0.78, L * 2.3, L * 1.35],
              [0.2, H * 0.56, L * 1.45, L * 1.05],
              [0.04, H * 0.4, L * 0.95, L * 0.8],
              [-0.13, H * 0.24, L * 0.62, L * 0.6],
              [-0.03, H * 0.09, L * 0.6, L * 0.55],
              [0.03, L * 0.5, L * 0.62, L * 0.7],
            ],
            fine ? 3 : 1,
          ),
        ).map((p) => ({ ...p, at: [p.at[0], p.at[1], z * (0.8 + 0.2 * p.at[1])] as Vec })),
        n,
        coat,
        [0, 0, 1],
        way,
      );
      toes(0.03, z * 0.82, 0.2 * f + L, way);
    } else if (c.legs === 'pillars')
      limb(
        m,
        along([
          [0, 0, L * 1.15, L * 1.05],
          [0, 0.05, L * 1.1, L],
          [-0.03, 0.3, L * 0.95, L * 0.88],
          [0.03, 0.5, L * 1.15, L],
          [0.02, 0.8, L * 1.75, L * 1.2],
          [0, 1, L * 1.4, L * 0.7],
        ]).map((p) => ({ ...p, at: [p.at[0], p.at[1], z] as Vec })),
        n,
        coat,
        [0, 0, 1],
        way,
      );
    // ---- in front
    const front = body(0.86);
    if (c.legs === 'four' || c.legs === 'pillars') {
      const up = front[1] - deep * 0.1;
      const F = L * (0.55 + 0.4 * (c.fore ?? 1));
      const zf = s * wide * 0.62;
      limb(
        m,
        along([
          [front[0] + 0.02, 0, F * 1.05, F * 0.95],
          [front[0] + 0.02, up * 0.06, F, F * 0.9],
          [front[0] + 0.05, up * 0.32, F * 0.8, F * 0.75],
          [front[0] - 0.04, up * 0.58, F * 0.98, F * 0.88],
          [front[0], up * 0.86, F * 1.5, F],
          [front[0], up, F * 1.2, F * 0.6],
        ]).map((p) => ({ ...p, at: [p.at[0], p.at[1], zf] as Vec })),
        n,
        coat,
        [0, 0, 1],
        step(up * 0.9, -s),
      );
    }
    if (sprawl)
      for (const [x, y, phase, k] of [
        [0, hip[1], s, 1],
        [front[0], front[1], -s, 0.82],
      ] as const) {
        const out = wide * 0.7;
        const reach = 0.62 * k;
        limb(
          m,
          [
            [x, y - deep * 0.3, s * out, L * 1.5],
            [x + 0.05, y - deep * 0.3, s * (out + reach * 0.55), L * 1.15],
            [x + 0.02, 0.5 * k, s * (out + reach * 0.8), L * 0.9],
            [x + 0.06, 0.1, s * (out + reach * 0.85), L * 0.7],
            [x + 0.3 * k, 0.03, s * (out + reach * 0.95), L * 0.85],
            [x + 0.52 * k, 0.012, s * (out + reach), L * 0.35],
          ].map(([a, b, d, r]) => ({
            at: [a!, b!, d!] as Vec,
            tall: Math.min(r!, Math.max(b!, 0.01)),
            wide: r!,
          })),
          n,
          coat,
          [0, 0, 1],
          step(hip[1] * 0.8, phase),
        );
      }
    if (c.arm) {
      const at = body(0.93, -deep * 0.3);
      const a = c.arm;
      const zf = s * wide * 0.78;
      const elbow: Vec = [at[0] - a * 0.12, at[1] - a * 0.45, zf * 1.15];
      const hand: Vec = [at[0] + a * 0.35, at[1] - a * 0.72, zf * 1.05];
      taper(m, [[at[0], at[1], zf * 0.8], elbow, hand], L * 0.72, coat, 1, 6);
      for (const k of fine ? [-1, 0, 1] : [])
        taper(
          m,
          [
            hand,
            [hand[0] + a * 0.12, hand[1] - a * 0.05 + k * a * 0.03, hand[2] + k * a * 0.05],
            [hand[0] + a * 0.17, hand[1] - a * 0.16, hand[2] + k * a * 0.07],
          ],
          L * 0.2,
          MARK.dark,
          1,
          5,
        );
    }
    if (c.wing) {
      // folded along the side
      const w = c.wing;
      const from = body(0.86, deep * 0.3);
      const to: [number, number] = [
        from[0] - Math.cos(pitch) * w - 0.02,
        from[1] - Math.sin(pitch) * w - deep * 0.35,
      ];
      limb(
        m,
        [0, 0.18, 0.5, 0.8, 1].map((u) => ({
          at: [
            from[0] + (to[0] - from[0]) * u,
            from[1] + (to[1] - from[1]) * u,
            s * wide * (0.9 + 0.22 * Math.sin(u * 3) - 0.3 * u ** 3),
          ] as Vec,
          tall: deep * [0.3, 0.62, 0.66, 0.36, 0.02][Math.round(u * 4 + 0.1)]!,
          wide: 0.045 * wide + 0.02,
        })),
        n,
        MARK.under,
      );
    }
    if (fine) {
      const [ex, ey] = face(0.32);
      const r = Math.min(hd * 0.17, 0.035);
      limb(
        m,
        [-1, -0.6, 0, 0.6, 1].map((u) => ({
          at: [ex, ey + hd * 0.38 + u * r, s * hw * 0.88] as Vec,
          tall: r * Math.sqrt(Math.max(1e-3, 1 - u * u)),
          wide: r * 0.7 * Math.sqrt(Math.max(1e-3, 1 - u * u)),
        })),
        8,
        MARK.dark,
      );
      // the line of the mouth
      if (!c.beak)
        limb(
          m,
          [0.3, 0.6, 0.97].map((u) => {
            const [x, y] = face(u);
            const k = u < 0.4 ? 1 : 0.2 + (u < 0.7 ? 0.72 : 0.62) * nose;
            return { at: [x, y - hd * 0.32 * k, s * hw * 0.9 * k] as Vec, tall: hd * 0.03, wide: hd * 0.03 };
          }),
          5,
          MARK.dark,
        );
    }
    if (c.horns === 'three') {
      const [x, y] = face(0.36);
      taper(
        m,
        [
          [x, y + hd * 0.7, s * hw * 0.62],
          [x + 0.18, y + hd * 1.3, s * hw * 0.85],
          [x + 0.46, y + hd * 1.75, s * hw * 0.8],
        ],
        0.05,
        MARK.horn,
        1,
        7,
      );
    }
    if (c.horns === 'brow') {
      const [x, y] = face(0.42);
      taper(
        m,
        [
          [x - 0.03, y + hd * 0.6, s * hw * 0.6],
          [x, y + hd * 0.95, s * hw * 0.72],
          [x + 0.02, y + hd * 1.25, s * hw * 0.75],
        ],
        hd * 0.2,
        MARK.under,
        1,
        6,
      );
    }
    if (c.ears) {
      const [x, y] = face(0.1);
      taper(
        m,
        [
          [x, y + hd * 0.5, s * hw * 0.5],
          [x - 0.02, y + hd * 0.7 + c.ears * 0.5, s * hw * 0.95],
          [x - 0.02, y + hd * 0.7 + c.ears, s * hw],
        ],
        0.05,
        coat,
        0.5,
        6,
      );
    }
    if (c.spikes === 'tail')
      for (const u of [0.8, 0.92]) {
        const [x, y] = tail(u);
        taper(
          m,
          [
            [x, y, 0],
            [x - 0.08, y + 0.1, s * 0.16],
            [x - 0.18, y + 0.16, s * 0.32],
          ],
          0.035,
          MARK.horn,
          1,
          6,
        );
      }
    if (c.spikes === 'side')
      for (const u of [0.2, 0.45, 0.7, 0.95]) {
        const [x, y] = body(u);
        const long = 0.14 + 0.2 * u;
        taper(
          m,
          [
            [x, y, s * wide * 0.85],
            [x + 0.03, y + 0.02, s * (wide + long * 0.5)],
            [x + 0.05, y + 0.04, s * (wide + long)],
          ],
          0.06,
          MARK.horn,
          1,
          6,
        );
      }
  }

  // ---- along the middle
  if (c.horns === 'three') {
    const [x, y] = face(0.04);
    // the frill is a shield that leans back over the neck
    limb(
      m,
      [0, 0.25, 0.6, 0.88, 1].map((u) => ({
        at: [x + 0.06 - 0.34 * u, y + hd * 0.2 + 0.58 * u, 0] as Vec,
        tall: 0.045,
        wide: [0.2, 0.36, 0.44, 0.3, 0.05][Math.round(u * 4)]!,
      })),
      fine ? 24 : 8,
      MARK.under,
    );
    const [a, b] = face(0.86);
    taper(
      m,
      [
        [a, b + hd * 0.3, 0],
        [a + 0.05, b + hd * 0.75, 0],
        [a + 0.07, b + hd * 1.1, 0],
      ],
      0.045,
      MARK.horn,
      1,
      6,
    );
  }
  if (c.beak) {
    const [long, thick, hook] = c.beak;
    const [x, y] = face(0.86);
    const [a, b] = [Math.cos(down), -Math.sin(down)];
    taper(
      m,
      [
        [x, y, 0],
        [x + a * long * 0.55, y + b * long * 0.55, 0],
        [x + a * long * 0.92, y + b * long * 0.92 - thick * 0.3 * hook, 0],
        [x + a * long, y + b * long - thick * (0.2 + hook), 0],
      ],
      Math.max(thick, hd * 0.6),
      MARK.horn,
      0.7,
      8,
    );
  }
  if (c.crest) {
    const [x, y] = face(0.2);
    limb(
      m,
      [0, 0.4, 0.8, 1].map((u) => ({
        at: [x - 0.1 * u, y + hd * 0.7 + c.crest! * u, 0] as Vec,
        tall: hl * 0.3 * (1 - 0.75 * u),
        wide: hw * 0.25 * (1 - 0.6 * u),
      })),
      8,
      MARK.under,
    );
  }
  if (c.fan) {
    const [long, broad] = c.fan;
    const [x, y] = c.tail[0] > 1 ? tail(0.72) : tail(0.4);
    limb(
      m,
      [0, 0.3, 0.7, 0.93, 1].map((u) => ({
        at: [x - long * u, y - 0.12 * long * u * (tl > 1 ? 0.3 : 1), 0] as Vec,
        tall: 0.014,
        wide: broad * [0.2, 0.5, 0.95, 0.9, 0.3][Math.round(u * 4)]!,
      })),
      fine ? 12 : 6,
      MARK.under,
    );
  }
  if (c.bib)
    limb(
      m,
      [-0.02, 0.05, 0.25, 0.5, 0.75, 0.95, 1.02].map((u, i) => {
        const [x, y] = body(u);
        const k = [0.05, 0.5, 0.86, 1, 0.86, 0.5, 0.05][i]!;
        return { at: [x + deep * 0.32, y, 0] as Vec, tall: deep * 0.86 * k, wide: wide * 0.8 * k };
      }),
      cols,
      MARK.white,
    );
  if (c.dome)
    limb(
      m,
      [-1, -0.92, -0.65, -0.3, 0.1, 0.5, 0.82, 0.96, 1].map((u) => {
        const r = Math.sqrt(Math.max(0.001, 1 - u * u));
        const [x, y] = body(0.5 + u * 0.62);
        return { at: [x, y - 0.12 + 0.2 * r, 0] as Vec, tall: deep * 1.35 * r, wide: wide * 1.32 * r };
      }),
      cols,
      MARK.scales,
    );
  /** The height of the back over a place along the body, or behind it on the tail. */
  const back = (u: number): readonly [number, number] => {
    if (u < 0) {
      const [x, y] = tail(-u);
      return [x, y + tt * Math.max(0.05, 1 + u * 1.15)];
    }
    const [x, y] = body(u);
    return [x, y + deep * (0.98 - 0.25 * Math.max(0, u - 0.7))];
  };
  if (c.plates === 'high')
    for (let i = 0; i < 15; i++) {
      const u = -0.75 + (i / 14) * 1.85;
      const [x, y] = back(Math.min(1, u));
      const size = 0.1 + 0.3 * Math.exp(-(((u - 0.25) / 0.5) ** 2));
      const side = (i % 2 ? 1 : -1) * 0.05;
      limb(
        m,
        [0, 0.35, 0.7, 1].map((v) => ({
          at: [x + (u > 1 ? 0.12 : 0) - 0.04 * v, y - 0.04 + size * 1.25 * v, side * (1 + v)] as Vec,
          tall: size * [0.3, 0.52, 0.36, 0.02][Math.round(v * 3)]!,
          wide: 0.016,
        })),
        fine ? 8 : 4,
        MARK.under,
      );
    }
  if (c.plates === 'low' && fine)
    for (let i = 0; i < 26; i++) {
      const u = -0.85 + (i / 25) * 1.8;
      const [x, y] = back(u);
      const size = 0.045 + 0.06 * (1 - Math.abs(u) * 0.6);
      for (const z of u < -0.35 ? [0] : [-0.36, -0.12, 0.12, 0.36])
        taper(
          m,
          [
            [x + size * 0.7, y - size * 0.5 - Math.abs(z) * deep * 0.3, z * wide],
            [x - size * 0.6, y + size * 0.55 - Math.abs(z) * deep * 0.3, z * wide],
          ],
          size * 0.7,
          MARK.under,
          0.4,
          4,
        );
    }
  if (c.plates === 'sail') {
    const tall = 0.85;
    limb(
      m,
      Array.from({ length: fine ? 22 : 8 }, (_, i) => {
        const u = i / ((fine ? 22 : 8) - 1);
        const [x, y] = back(-0.12 + u * 1.1);
        const h = tall * Math.sin(Math.PI * Math.min(1, 0.03 + u * 0.95)) ** 0.7;
        // the ribs stand out a little in the skin between them
        return {
          at: [x, y + h * 0.42 - 0.03, 0] as Vec,
          tall: h * 0.5 + 0.02,
          wide: 0.012 + 0.014 * (i % 2),
        };
      }),
      fine ? 16 : 8,
      MARK.under,
    );
  }

  // what is long goes by its length, and a bird by its height
  const data = m.corners;
  let [low, high, far, near] = [9, 0, 9, -9];
  for (let i = 0; i < data.length; i += 14) {
    [far, near] = [Math.min(far, data[i]!), Math.max(near, data[i]!)];
    [low, high] = [Math.min(low, data[i + 1]!), Math.max(high, data[i + 1]!)];
  }
  const upright = c.wing !== undefined && tl < 1 ? true : !!c.ears || /moa/.test(id);
  const [ux, uy] = upright ? [ratio / high, 1 / high] : [1 / (near - far), 1 / (near - far) / ratio];
  const mid = body(0.42);
  fitted(data, ux, uy, mid[0]);
  return { shape: m.shape(`creature-${id}${fine ? '' : '-far'}`), core: mid[1] * uy };
}

const made = new Map<string, Drawing>();
/** What an animal looks like that is not like a sheep or a horse. `ratio` is how high it is for its length, or for a bird its breadth. */
export function creatureOf(id: string, ratio: number): Drawing {
  let own = made.get(id);
  if (!own) {
    const c =
      LIKE.find(([like]) => like.test(id))?.[1] ??
      (/crocodile|caiman|alligator|suchus/.test(id) ? CROCODILE : RUNNER);
    let core: number | undefined;
    const make = (fine: boolean): Shape => {
      const { shape, core: high } = drawn(id, c, fine, ratio);
      if (fine) core = high;
      return shape;
    };
    own = drawing(`creature-${id}`, make, () => core ?? drawn(id, c, true, ratio).core);
    made.set(id, own);
  }
  return own;
}

/** What flies: how broad the wings are at the body and at their tips, how far they lie back, and what it has for a tail and a beak. */
interface Flier {
  readonly root: number;
  readonly tip: number;
  readonly back: number;
  readonly body: readonly [long: number, thick: number];
  readonly tail: readonly [long: number, wide: number];
  readonly beak: number;
  readonly neck?: number;
  readonly legs?: number;
  /** How much of the time it beats its wings. */
  readonly beats: number;
  readonly fingers?: true;
}
const SONG: Flier = {
  root: 0.3,
  tip: 0.08,
  back: 0.14,
  body: [0.5, 0.075],
  tail: [0.24, 0.09],
  beak: 0.05,
  beats: 1,
};
const FLIERS: readonly (readonly [RegExp, Flier])[] = [
  [
    /pteranodon/,
    { root: 0.17, tip: 0.01, back: 0.1, body: [0.2, 0.032], tail: [0.03, 0.01], beak: 0.2, beats: 0.25 },
  ],
  [
    /pterosaur/,
    { root: 0.2, tip: 0.01, back: 0.12, body: [0.26, 0.04], tail: [0.3, 0.008], beak: 0.09, beats: 0.8 },
  ],
  [
    /flying-fox/,
    { root: 0.3, tip: 0.05, back: 0.1, body: [0.24, 0.05], tail: [0.01, 0.01], beak: 0.01, beats: 0.9 },
  ],
  [
    /albatross|petrel/,
    { root: 0.11, tip: 0.02, back: 0.1, body: [0.34, 0.05], tail: [0.07, 0.04], beak: 0.05, beats: 0.12 },
  ],
  [
    /condor|eagle/,
    {
      root: 0.2,
      tip: 0.13,
      back: 0.02,
      body: [0.34, 0.048],
      tail: [0.14, 0.1],
      beak: 0.03,
      beats: 0.2,
      fingers: true,
    },
  ],
  [
    /pelican/,
    {
      root: 0.18,
      tip: 0.1,
      back: 0.05,
      body: [0.34, 0.06],
      tail: [0.06, 0.05],
      beak: 0.17,
      beats: 0.4,
      fingers: true,
    },
  ],
  [
    /egret|crane|ibis/,
    {
      root: 0.22,
      tip: 0.13,
      back: 0.03,
      body: [0.36, 0.045],
      tail: [0.08, 0.06],
      beak: 0.09,
      neck: 0.24,
      legs: 0.26,
      beats: 0.8,
      fingers: true,
    },
  ],
  [/macaw|archaeopteryx/, { ...SONG, tail: [0.5, 0.045] }],
  [/pigeon/, { ...SONG, tail: [0.32, 0.05], back: 0.2, tip: 0.03 }],
];
function winged(id: string, b: Flier, fine: boolean, ratio: number): Shape {
  const m = new Maker();
  const [long, thick] = b.body;
  const { neck = 0 } = b;
  const n = fine ? 12 : 6;
  limb(
    m,
    along(
      smoothed(
        [
          [-long * 0.5, 0, thick * 0.12, thick * 0.2],
          [-long * 0.28, 0, thick * 0.6, thick * 0.62],
          [0, -thick * 0.1, thick, thick],
          [long * 0.24, 0, thick * 0.82, thick * 0.8],
          [long * 0.36 + neck * 0.3, thick * 0.2, thick * (neck ? 0.3 : 0.62), thick * (neck ? 0.3 : 0.6)],
          [long * 0.44 + neck, thick * 0.3, thick * 0.55, thick * 0.5],
          [long * 0.52 + neck, thick * 0.2, thick * 0.3, thick * 0.26],
        ],
        fine ? 4 : 1,
      ),
    ),
    n,
    MARK.coat,
  );
  const front = long * 0.5 + neck;
  taper(
    m,
    [
      [front - 0.02, thick * 0.22, 0],
      [front + b.beak * 0.5, thick * 0.18, 0],
      [front + b.beak, thick * 0.02, 0],
    ],
    thick * 0.28,
    MARK.horn,
    0.8,
    6,
  );
  const [tl, tw] = b.tail;
  limb(
    m,
    [0, 0.3, 0.75, 0.95, 1].map((u) => ({
      at: [-long * 0.42 - tl * u, 0, 0] as Vec,
      tall: 0.006,
      wide: tw * [0.3, 0.55, 1, 0.9, 0.5][Math.round(u * 4)]!,
    })),
    8,
    MARK.under,
  );
  if (b.legs)
    for (const s of [1, -1])
      taper(
        m,
        [
          [-long * 0.3, -thick * 0.3, s * thick * 0.3],
          [-long * 0.3 - b.legs, -thick * 0.2, s * thick * 0.25],
        ],
        0.009,
        MARK.dark,
        1,
        5,
      );
  for (const s of [1, -1]) {
    // from the body out to the tip, thin and a little arched
    const rows = fine ? 14 : 5;
    limb(
      m,
      Array.from({ length: rows + 1 }, (_, i) => {
        const u = i / rows;
        const chord =
          (b.root + (b.tip - b.root) * u ** 1.3) * (u > 0.93 ? 0.6 : 1) * (0.93 + 0.07 * Math.cos(u * 30));
        return {
          at: [
            long * 0.2 - b.root * 0.4 - b.back * u * u + 0.05 * Math.sin(u * 3.1),
            0.045 * Math.sin(u * 2.4),
            s * (thick * 0.5 + (0.5 - thick * 0.5) * u),
          ] as Vec,
          tall: chord * 0.5,
          wide: 0.007 * (1.3 - u),
        };
      }),
      fine ? 10 : 6,
      MARK.coat,
      [0, 1, 0],
      (p) => 0.55 * Math.max(0, Math.abs(p[2]) - thick) ** 1.25,
    );
    if (b.fingers && fine)
      for (let k = 0; k < 5; k++) {
        const x = long * 0.2 - b.root * 0.4 - b.back - b.tip * 0.45 + (k / 4) * b.tip * 0.9;
        taper(
          m,
          [
            [x, 0.03, s * 0.46],
            [x - 0.012 + 0.008 * k, 0.036, s * 0.5],
            [x - 0.02 + 0.012 * k, 0.045, s * (0.545 - 0.006 * Math.abs(k - 2.5))],
          ],
          0.013,
          MARK.under,
          0.3,
          5,
          (p) => 0.55 * (Math.abs(p[2]) - thick) ** 1.25,
        );
      }
  }
  fitted(m.corners, 1, 1 / ratio, 0, 1 / ratio);
  return m.shape(`flier-${id}${fine ? '' : '-far'}`);
}
const flying = new Map<string, Drawing & { readonly beats: number }>();
/** What a bird looks like in the air, and how much of the time it beats its wings. */
export function flierOf(id: string, ratio: number): Drawing & { readonly beats: number } {
  const b = FLIERS.find(([like]) => like.test(id))?.[1] ?? SONG;
  let own = flying.get(id);
  if (!own) {
    own = Object.assign(
      drawing(
        `flier-${id}`,
        (fine) => winged(id, b, fine, ratio),
        () => 0,
      ),
      { beats: b.beats },
    );
    flying.set(id, own);
  }
  return own;
}
