import { Maker, type Shape, unit, type Vec } from '@hkp/solid';
// the skins in `@hkp/depths` take their shade from this number
import { roll } from '../../../../packages/depths/src/levels/chance.ts';
import { type Drawing, fitted, limb, MARK, type Sway, taper } from './fauna.ts';

/**
 * People. One body is drawn for all of them, in metres, 1.65 m tall. What they wear is written down as a few words for each
 * people and time, after what the tables of `@hkp/nature` say about their looks. These are likely clothes and not a record.
 */
interface Dress {
  /** How far down the main cloth goes, in metres from the ground, and how wide it falls. Without it the chest is bare. */
  readonly hem?: number;
  readonly flare?: number;
  readonly sleeve?: 'none' | 'half' | 'full';
  readonly legs?: 'bare' | 'trousers' | 'breeches';
  readonly feet?: 'bare' | 'shoes' | 'boots';
  /** A cloth round the hips, for those who wear little else. */
  readonly loin?: number;
  readonly head?:
    | 'round'
    | 'cocked'
    | 'straw'
    | 'cone'
    | 'turban'
    | 'cloth'
    | 'cap'
    | 'hood'
    | 'felt'
    | 'top';
  /** Covered in hair, for those who lived before people did. */
  readonly fur?: true;
  readonly apron?: true;
  readonly belt?: true;
  readonly cloak?: true;
  readonly beard?: true;
  readonly hair?: 'short' | 'long' | 'bun';
}
type Pair = readonly [Dress, Dress];
const FURRED: Pair = [{ fur: true }, { fur: true }];
const LITTLE: Pair = [
  { loin: 0.62, hair: 'short' },
  { loin: 0.55, hair: 'long' },
];
const HIDES: Pair = [
  { hem: 0.66, sleeve: 'full', legs: 'trousers', feet: 'shoes', belt: true, hair: 'long', beard: true },
  { hem: 0.4, flare: 0.03, sleeve: 'full', legs: 'trousers', feet: 'shoes', hair: 'long' },
];
const FURS: Pair = [
  { hem: 0.58, flare: 0.05, sleeve: 'full', legs: 'trousers', feet: 'boots', head: 'hood' },
  { hem: 0.45, flare: 0.07, sleeve: 'full', legs: 'trousers', feet: 'boots', head: 'hood' },
];
const CLOAK: Pair = [
  { loin: 0.6, cloak: true, hair: 'short', beard: true },
  { hem: 0.5, sleeve: 'none', cloak: true, hair: 'long' },
];
const TUNIC: Pair = [
  { hem: 0.5, flare: 0.05, sleeve: 'half', feet: 'shoes', belt: true, hair: 'short', beard: true },
  { hem: 0.12, flare: 0.08, sleeve: 'half', feet: 'shoes', belt: true, hair: 'bun' },
];
const WRAPS: Pair = [
  { loin: 0.35, hair: 'short', head: 'turban' },
  { hem: 0.1, flare: 0.06, sleeve: 'none', hair: 'bun' },
];
const ROBES: Pair = [
  { hem: 0.1, flare: 0.07, sleeve: 'full', feet: 'shoes', head: 'turban', beard: true },
  { hem: 0.06, flare: 0.1, sleeve: 'full', feet: 'shoes', head: 'cloth' },
];
const JACKETS: Pair = [
  { hem: 0.72, flare: 0.03, sleeve: 'full', legs: 'trousers', head: 'cone', hair: 'bun' },
  { hem: 0.68, flare: 0.04, sleeve: 'full', legs: 'trousers', hair: 'bun' },
];
const BELTED: Pair = [
  { hem: 0.14, flare: 0.04, sleeve: 'full', feet: 'shoes', belt: true, hair: 'bun' },
  { hem: 0.08, flare: 0.05, sleeve: 'full', feet: 'shoes', belt: true, hair: 'bun' },
];
const STEPPE: Pair = [
  {
    hem: 0.36,
    flare: 0.07,
    sleeve: 'full',
    legs: 'trousers',
    feet: 'boots',
    belt: true,
    head: 'felt',
    beard: true,
  },
  {
    hem: 0.24,
    flare: 0.07,
    sleeve: 'full',
    legs: 'trousers',
    feet: 'boots',
    belt: true,
    head: 'felt',
    hair: 'long',
  },
];
const MIDDLE: Pair = [
  { hem: 0.52, flare: 0.06, sleeve: 'full', legs: 'trousers', feet: 'shoes', belt: true, head: 'hood' },
  { hem: 0.05, flare: 0.13, sleeve: 'full', feet: 'shoes', head: 'cloth', belt: true },
];
const FARM: Pair = [
  { hem: 0.74, sleeve: 'full', legs: 'breeches', feet: 'shoes', head: 'round', hair: 'long' },
  { hem: 0.09, flare: 0.17, sleeve: 'half', feet: 'shoes', head: 'cap', apron: true, hair: 'bun' },
];
const TOWN: Pair = [
  { hem: 0.55, flare: 0.09, sleeve: 'full', legs: 'breeches', feet: 'shoes', head: 'cocked', hair: 'long' },
  FARM[1],
];
const NEW: Pair = [
  { hem: 0.8, sleeve: 'full', legs: 'trousers', feet: 'shoes', hair: 'short' },
  { hem: 0.84, sleeve: 'half', legs: 'trousers', feet: 'shoes', hair: 'long' },
];
const DRESSES: readonly (readonly [RegExp, string, Pair])[] = [
  [/australopithecus/, 'furred', FURRED],
  [/philadelphia-towns|free-black/, 'town', TOWN],
  [/pennsylvania-farmer|enslaved-penn|early-modern-europe/, 'farm', FARM],
  [
    /settler|ranch-rider|port-people|enslaved-plantation/,
    'settler',
    [
      {
        hem: 0.8,
        sleeve: 'full',
        legs: 'trousers',
        feet: 'boots',
        head: 'round',
        beard: true,
        hair: 'short',
      },
      { hem: 0.09, flare: 0.14, sleeve: 'full', feet: 'shoes', head: 'cloth', hair: 'bun' },
    ],
  ],
  [
    /1800s/,
    '1800s',
    [
      { hem: 0.6, flare: 0.05, sleeve: 'full', legs: 'trousers', feet: 'shoes', head: 'top', beard: true },
      { hem: 0.04, flare: 0.2, sleeve: 'full', feet: 'shoes', cloak: true, hair: 'bun' },
    ],
  ],
  [
    /modern-farm|modern-herder/,
    'worker',
    [
      { ...NEW[0], feet: 'boots', head: 'felt' },
      { ...NEW[1], head: 'cloth' },
    ],
  ],
  [/modern/, 'new', NEW],
  [/medieval|herder-europe/, 'middle', MIDDLE],
  [
    /lenape/,
    'lenape',
    [
      { hem: 0.62, flare: 0.03, sleeve: 'full', legs: 'trousers', feet: 'shoes', hair: 'long' },
      { hem: 0.45, flare: 0.04, sleeve: 'full', legs: 'trousers', feet: 'shoes', cloak: true, hair: 'long' },
    ],
  ],
  [/arctic|taiga|north-east|ice-age-north|reindeer/, 'furs', FURS],
  [
    /erectus|san-|lake-forager|forest-forager|forager-india|southeast-asia$|guinea|tropical|amazon|islander|aboriginal|dry-lands/,
    'little',
    LITTLE,
  ],
  [/gunditjmara|khoekhoe|maori|guanaco/, 'cloak', CLOAK],
  [/mongol|steppe|tibet|himalaya/, 'steppe', STEPPE],
  [/farmer-china|farmer-japan|korea|neolithic-china/, 'jackets', JACKETS],
  [/townsperson-china|townsperson-japan|ainu/, 'belted', BELTED],
  [/islamic|herder-near-east|sahel|swahili|townsperson-west-africa/, 'robes', ROBES],
  [/india|bantu|farmer-west|east-africa|ethiopia|malagasy/, 'wraps', WRAPS],
  [
    /nile/,
    'nile',
    [
      { loin: 0.5, hair: 'short' },
      { hem: 0.12, flare: 0.02, sleeve: 'none', hair: 'long' },
    ],
  ],
  [/hunter|forager|ice-age|woodland|gatherer|jomon|salmon/, 'hides', HIDES],
];
const OTHERWISE = ['tunic', TUNIC] as const;

type Round = readonly [y: number, x: number, deep: number, wide: number];
const TALL = 1.65;
/** The middle of the head. */
const HEAD: Vec = [0.012, 1.53, 0];

/** So far the head reaches from its middle in a direction: a long oval with a nose, a brow, eyes set back and a chin. */
function skull([x, y, z]: Vec): number {
  const r = 1 / Math.hypot(x / 0.094, y / (y > 0 ? 0.115 : 0.118), z / 0.076);
  const bell = (a: number, b: number, wa: number, wb: number): number =>
    x > 0 ? Math.exp(-(((y - a) / wa) ** 2) - ((Math.abs(z) - b) / wb) ** 2) : 0;
  return (
    r *
    (1 +
      0.2 * bell(-0.2, 0, 0.13, 0.13) +
      0.1 * bell(-0.02, 0, 0.18, 0.09) +
      0.05 * bell(0.2, 0.3, 0.1, 0.34) -
      0.075 * bell(0.03, 0.36, 0.12, 0.17) +
      0.05 * bell(-0.52, 0, 0.12, 0.26) +
      0.09 * bell(-0.93, 0, 0.17, 0.3) -
      // the cheeks go in towards the jaw
      0.06 * bell(-0.6, 0.62, 0.3, 0.25))
  );
}

function drawn(name: string, k: 0 | 1, d: Dress, fine: boolean): Shape {
  const m = new Maker();
  const cols = fine ? 20 : 8;
  /** A part that stands upright, by its rounds from below to above. */
  const upright = (rounds: readonly Round[], mark: number, z = 0, n = cols, sway?: Sway): void => {
    limb(
      m,
      rounds.map(([y, x, tall, wide]) => ({ at: [x, y, z], tall, wide })),
      n,
      mark,
      [0, 0, 1],
      sway,
    );
  };
  const between = (a: Round, b: Round, u: number): Round =>
    a.map((v, i) => v + (b[i]! - v) * u) as unknown as Round;
  const woman = k === 1;
  const skin = d.fur ? MARK.coat : MARK.skin;
  // ---- the body
  const body: readonly Round[] = [
    [0.8, 0, 0.09, woman ? 0.15 : 0.14],
    [0.9, -0.01, 0.105, woman ? 0.168 : 0.15],
    [1.04, 0, 0.085, woman ? 0.12 : 0.135],
    [1.16, 0.005, woman ? 0.1 : 0.098, woman ? 0.135 : 0.155],
    [1.25, 0.01, woman ? 0.112 : 0.105, woman ? 0.148 : 0.17],
    [1.325, -0.004, 0.086, woman ? 0.15 : 0.172],
    [1.362, -0.007, 0.07, woman ? 0.12 : 0.138],
    [1.39, -0.009, 0.056, 0.08],
    [1.41, -0.01, 0.05, 0.055],
    [1.47, 0.0, 0.05, 0.05],
  ];
  upright([[0.78, 0, 0.001, 0.001], ...body], skin);
  // ---- legs and feet
  const legs = d.legs ?? 'bare';
  const feet = d.feet ?? 'bare';
  for (const z of [0.082, -0.082]) {
    upright(
      [
        [0.05, -0.022, 0.034, 0.03],
        [0.1, -0.022, 0.034, 0.03],
        [0.3, -0.02, 0.05, 0.044],
        [0.42, 0, 0.046, 0.042],
        [0.48, 0.004, 0.052, 0.048],
        [0.7, 0, 0.074, 0.066],
        [0.88, -0.005, 0.085, 0.07],
      ],
      skin,
      z,
      fine ? 12 : 6,
    );
    const shoe = feet === 'bare' ? skin : MARK.dark;
    const w = feet === 'bare' ? 1 : 1.18;
    limb(
      m,
      (
        [
          [-0.075, 0.03, 0.004, 0.01],
          [-0.065, 0.033, 0.032 * w, 0.028],
          [-0.02, 0.045, 0.045 * w, 0.034],
          [0.06, 0.03, 0.03 * w, 0.042],
          [0.13, 0.02, 0.02 * w, 0.044],
          [0.17, 0.016, 0.014 * w, 0.03],
          [0.18, 0.014, 0.002, 0.004],
        ] as const
      ).map(([x, y, tall, wide]) => ({ at: [x, Math.max(y, tall), z] as Vec, tall, wide: wide * w })),
      fine ? 10 : 6,
      shoe,
    );
    if (feet === 'boots')
      upright(
        [
          [0.05, -0.02, 0.047, 0.044],
          [0.2, -0.02, 0.052, 0.05],
          [0.36, -0.015, 0.062, 0.058],
          [0.365, -0.015, 0.05, 0.05],
        ],
        MARK.dark,
        z,
        fine ? 12 : 6,
      );
    if (legs !== 'bare') {
      const end = legs === 'breeches' ? 0.43 : feet === 'boots' ? 0.33 : 0.09;
      const tight = legs === 'breeches' ? 0.056 : 0.064;
      upright(
        [
          [end, -0.01, tight * 0.8, tight * 0.75],
          [end + 0.005, -0.01, tight, tight],
          [Math.max(0.48, end + 0.05), 0.002, 0.067, 0.064],
          [0.7, 0, 0.088, 0.08],
          [0.92, -0.005, 0.1, 0.078],
        ],
        MARK.under,
        z,
        fine ? 12 : 6,
      );
      // stockings
      if (legs === 'breeches')
        upright(
          [
            [0.06, -0.022, 0.039, 0.035],
            [0.12, -0.022, 0.038, 0.034],
            [0.3, -0.02, 0.054, 0.048],
            [0.44, 0, 0.05, 0.047],
          ],
          MARK.white,
          z,
          fine ? 12 : 6,
        );
    }
  }
  if (legs !== 'bare')
    upright(
      [
        [0.79, -0.004, 0.06, 0.1],
        [0.82, -0.004, 0.108, 0.158],
        [0.94, -0.008, 0.112, 0.168],
        [1.04, 0, 0.095, 0.145],
        [1.045, 0, 0.08, 0.13],
      ],
      MARK.under,
    );
  // ---- arms and hands
  const wide = woman ? 0.165 : 0.185;
  for (const s of [1, -1]) {
    // the arms go against the legs
    const swing: Sway = (p) => s * 0.22 * Math.max(0.001, 1.33 - p[1]);
    const arm: readonly (readonly [Vec, number])[] = [
      [[-0.008, 1.335, s * (wide - 0.075)], 0.03],
      [[-0.008, 1.325, s * (wide - 0.035)], 0.046],
      [[-0.008, 1.3, s * (wide - 0.002)], 0.05],
      [[-0.01, 1.23, s * (wide + 0.02)], 0.045],
      [[-0.018, 1.09, s * (wide + 0.042)], 0.038],
      [[0.0, 1.03, s * (wide + 0.045)], 0.037],
      [[0.035, 0.93, s * (wide + 0.044)], 0.032],
      [[0.07, 0.82, s * (wide + 0.035)], 0.024],
    ];
    const n = fine ? 10 : 5;
    const less = woman ? 0.86 : 1;
    limb(
      m,
      arm.map(([at, r]) => ({ at, tall: r * less, wide: r * less })),
      n,
      skin,
      [0, 0, 1],
      swing,
    );
    limb(
      m,
      (
        [
          [0.068, 0.83, 0.022, 0.018],
          [0.08, 0.79, 0.036, 0.018],
          [0.092, 0.75, 0.04, 0.017],
          [0.1, 0.7, 0.034, 0.014],
          [0.1, 0.655, 0.022, 0.011],
          [0.098, 0.645, 0.003, 0.003],
        ] as const
      ).map(([x, y, tall, thin]) => ({
        at: [x, y, s * (wide + 0.032)] as Vec,
        tall: tall * less,
        wide: thin,
      })),
      n,
      skin,
      [0, 0, 1],
      swing,
    );
    if (fine)
      taper(
        m,
        [
          [0.1, 0.79, s * (wide + 0.026)],
          [0.128, 0.75, s * (wide + 0.02)],
          [0.132, 0.715, s * (wide + 0.018)],
        ],
        0.014,
        skin,
        1,
        7,
        swing,
      );
    if (d.hem !== undefined && d.sleeve && d.sleeve !== 'none') {
      const upTo = d.sleeve === 'half' ? 6 : 8;
      const line = arm
        .slice(0, upTo)
        .map(([at, r]) => ({ at, tall: r * less + 0.013, wide: r * less + 0.013 }));
      const last = line[line.length - 1]!;
      limb(
        m,
        [
          ...line,
          { at: last.at.map((v, i) => v - (i === 1 ? 0.004 : 0)) as unknown as Vec, tall: 0.02, wide: 0.02 },
        ],
        n,
        MARK.coat,
        [0, 0, 1],
        swing,
      );
      if (legs === 'breeches' || d.apron) {
        // the shirt comes out under the sleeve
        const at = last.at;
        upright(
          [
            [at[1] - 0.035, at[0] + 0.01, 0.034, 0.034],
            [at[1] - 0.015, at[0] + 0.004, 0.044, 0.044],
            [at[1] + 0.01, at[0], 0.03, 0.03],
          ],
          MARK.white,
          at[2],
          n,
          swing,
        );
      }
    }
  }
  // ---- the clothes
  const over = (more: number, from: number, to: number): Round[] =>
    body.filter(([y]) => y >= from && y <= to).map(([y, x, a, b]) => [y, x, a + more, b + more]);
  if (d.hem !== undefined) {
    const { hem, flare = 0.02 } = d;
    const hip: Round = [0.9, -0.006, 0.124, 0.18];
    const low: Round = [hem, 0, 0.12 + flare, 0.17 + flare * 1.05];
    const skirts: Round[] =
      hem < 0.86
        ? [0, 0.35, 0.7, 1].map((u) => {
            const r = between(low, hip, u);
            return [
              r[0],
              r[1],
              r[2] - 0.02 * Math.sin(u * 3.14) * flare * 8,
              r[3] - 0.02 * Math.sin(u * 3.14) * flare * 8,
            ];
          })
        : [];
    upright(
      [
        ...(skirts[0] ? [[skirts[0][0] + 0.01, 0, skirts[0][2] * 0.8, skirts[0][3] * 0.8] as Round] : []),
        ...skirts,
        ...over(d.belt || d.apron ? 0.014 : 0.022, 1, 1.39),
        [1.41, -0.01, 0.062, 0.07],
        [1.408, -0.01, 0.05, 0.055],
      ],
      MARK.coat,
    );
    if (d.belt || d.apron)
      upright(
        [
          [1.02, 0, 0.09, 0.13],
          [1.022, 0, 0.106, woman ? 0.142 : 0.156],
          [1.052, 0, 0.106, woman ? 0.142 : 0.156],
          [1.054, 0, 0.09, 0.13],
        ],
        d.apron ? MARK.white : MARK.dark,
      );
    if (d.apron) {
      // it lies over the front of the skirt
      const rows = 6;
      const bend = 9;
      m.skin(
        (i, j) => {
          const u = i / rows;
          const y = 0.22 + (1.03 - 0.22) * u;
          const at =
            y > 0.9
              ? between(hip, [1.04, 0, 0.099, 0.134], (y - 0.9) / 0.14)
              : between(low, hip, (y - hem) / (0.9 - hem));
          const back = j > bend ? 1 : 0;
          const a = ((back ? 2 * bend + 1 - j : j) / bend - 0.5) * (1.9 - 0.4 * u);
          const r = back ? -0.01 : 0.012;
          return [at[1] + Math.cos(a) * (at[2] + r), y, -Math.sin(a) * (at[3] + r)];
        },
        rows,
        2 * bend + 2,
        () => [MARK.white, 0],
      );
    }
    // a neckcloth, or a kerchief over the shoulders
    if (legs === 'breeches')
      upright(
        [
          [1.385, 0.006, 0.05, 0.05],
          [1.39, 0.006, 0.066, 0.062],
          [1.43, 0.004, 0.062, 0.058],
          [1.435, 0.004, 0.045, 0.045],
        ],
        MARK.white,
      );
    if (d.apron)
      upright(
        [
          [1.23, 0.01, 0.12, 0.13],
          [1.3, 0.006, 0.118, 0.17],
          [1.365, -0.004, 0.09, 0.155],
          [1.4, -0.006, 0.068, 0.085],
          [1.415, -0.004, 0.058, 0.06],
        ],
        MARK.white,
      );
  }
  if (d.loin !== undefined)
    upright(
      [
        [d.loin + 0.01, 0, 0.09, 0.14],
        [d.loin, 0, 0.125, 0.178],
        [0.9, -0.006, 0.12, 0.178],
        [woman ? 1.3 : 1.0, 0, woman ? 0.12 : 0.098, 0.158],
        [woman ? 1.302 : 1.002, 0, 0.08, 0.13],
      ],
      MARK.coat,
    );
  if (d.cloak)
    // open in front
    m.skin(
      (i, j) => {
        const u = i / 7;
        const y = 0.42 + 0.975 * u;
        const n = 13;
        const back = j > n ? 1 : 0;
        const a = Math.PI + ((back ? 2 * n + 1 - j : j) / n - 0.5) * 4.3;
        const [x, z] = [0.17 - 0.03 * u - 0.09 * u ** 6, 0.27 - 0.03 * u - 0.15 * u ** 5];
        const r = (back ? 0.93 : 1) * (1 + 0.03 * Math.sin(a * 7) * (1 - u));
        return [-0.01 + Math.cos(a) * x * r, y, -Math.sin(a) * z * r];
      },
      7,
      28,
      () => [d.hem === undefined ? MARK.coat : MARK.under, 0],
    );

  // ---- the head
  const [rows, round] = fine ? [30, 40] : [8, 10];
  const shell = (r: (n: Vec) => number, mark: number, a = rows, b = round): void => {
    m.skin(
      (i, j) => {
        const t = (i / a) * Math.PI;
        const f = (j / b) * Math.PI * 2;
        const n: Vec = [Math.sin(t) * Math.cos(f), -Math.cos(t), -Math.sin(t) * Math.sin(f)];
        const l = r(n);
        return [HEAD[0] + n[0] * l, HEAD[1] + n[1] * l, HEAD[2] + n[2] * l];
      },
      a,
      b,
      () => [mark, 0],
    );
  };
  shell(skull, MARK.skin);
  const ease = (a: number, b: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  /** Hair and cloths leave the face free: there they lie under the skin. */
  const hairy = (thick: number, brow: number, side: number, down: number): void =>
    shell((n) => {
      const face = ease(side - 0.12, side + 0.12, n[0]) * ease(brow + 0.1, brow - 0.1, n[1]);
      const under = ease(down + 0.12, down - 0.12, n[1]);
      return skull(n) * (1 + thick - (thick + 0.16) * Math.max(face, under));
    }, MARK.hair);
  const { head, hair = 'short' } = d;
  if (head !== 'hood') hairy(hair === 'short' ? 0.07 : 0.1, 0.55, 0.12, hair === 'short' ? -0.35 : -0.75);
  if (hair === 'bun' && head !== 'hood')
    limb(
      m,
      [-1, -0.7, 0, 0.7, 1].map((u) => ({
        at: [-0.1, 1.56 + 0.042 * u, 0],
        tall: 0.042 * Math.sqrt(Math.max(0.001, 1 - u * u)),
        wide: 0.045 * Math.sqrt(Math.max(0.001, 1 - u * u)),
      })),
      fine ? 12 : 6,
      MARK.hair,
    );
  if (hair === 'long')
    upright(
      [
        [woman ? 1.26 : 1.36, -0.085, 0.004, 0.03],
        [woman ? 1.3 : 1.38, -0.082, 0.026, 0.06],
        [1.42, -0.062, 0.034, 0.068],
        [1.5, -0.05, 0.045, 0.078],
        [1.57, -0.045, 0.04, 0.07],
      ],
      MARK.hair,
    );
  if (d.beard && !woman)
    shell((n) => {
      const jaw = ease(-0.42, -0.62, n[1]) * ease(-0.05, 0.25, n[0]);
      const mouth = Math.exp(-(((n[1] + 0.56) / 0.07) ** 2) - (n[2] / 0.26) ** 2);
      return skull(n) * (0.9 + 0.2 * jaw * (1 - 0.9 * mouth));
    }, MARK.hair);
  if (fine) {
    const on = (n: Vec, more = 0): Vec => {
      const u = unit(n);
      const l = skull(u) + more;
      return [HEAD[0] + u[0] * l, HEAD[1] + u[1] * l, HEAD[2] + u[2] * l];
    };
    const bead = (at: Vec, deep: number, tall: number, across: number, mark: number): void =>
      limb(
        m,
        [-1, -0.75, -0.35, 0, 0.35, 0.75, 1].map((u) => {
          const r = Math.sqrt(Math.max(0.0005, 1 - u * u));
          return { at: [at[0], at[1] + u * tall, at[2]], tall: deep * r, wide: across * r };
        }),
        12,
        mark,
      );
    for (const s of [1, -1]) {
      const eye = on([0.86, 0.035, s * 0.36], -0.0035);
      bead(eye, 0.007, 0.0062, 0.0135, MARK.white);
      bead([eye[0] + 0.0037, eye[1], eye[2]], 0.0042, 0.0056, 0.0056, MARK.dark);
      // the lids and the brows
      const arc = (y: number, more: number, r: number, mark: number, bow: number): void =>
        limb(
          m,
          [0, 0.2, 0.5, 0.8, 1].map((u) => ({
            at: on([0.86, y + bow * Math.sin(u * 3.1), s * (0.18 + 0.36 * u)], more),
            tall: r * (0.3 + Math.sin(0.2 + u * 2.7)),
            wide: r * (0.3 + Math.sin(0.2 + u * 2.7)),
          })),
          6,
          mark,
          [1, 0, 0],
        );
      arc(0.075, 0.002, 0.0022, MARK.hair, 0.035);
      arc(0.21, 0.001, 0.0034, MARK.hair, 0.05);
      // an ear
      if (head !== 'hood')
        limb(
          m,
          [-1, -0.7, 0, 0.6, 1].map((u) => ({
            at: [HEAD[0] - 0.008 - 0.006 * u, HEAD[1] - 0.012 + 0.03 * u, s * 0.079],
            tall: 0.017 * Math.sqrt(Math.max(0.002, 1 - u * u)) * (1 + 0.2 * u),
            wide: 0.008 * Math.sqrt(Math.max(0.002, 1 - u * u)),
          })),
          8,
          skin,
        );
    }
    for (const [y, r] of [
      [-0.5, 0.0042],
      [-0.575, 0.0052],
    ] as const)
      limb(
        m,
        [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => ({
          at: on(
            [0.85, y + 0.02 * (r < 0.005 ? -1 : 1) * u * u + (r < 0.005 ? -0.012 : 0.02) * u * u, 0.25 * u],
            0,
          ),
          tall: r * Math.sqrt(1.02 - u * u),
          wide: r * Math.sqrt(1.02 - u * u),
        })),
        7,
        MARK.lips,
        [1, 0, 0],
      );
  }

  // ---- what is on the head
  const crown = HEAD[1] + 0.062;
  const disc = (y: number, r: number, bent: (a: number) => number, mark: number, inner = 0.09): void => {
    const n = fine ? 32 : 10;
    // from the crown out over the top and back below
    const way = [
      [inner, 0.004],
      [r * 0.7, 0.004],
      [r, 0.002],
      [r, -0.002],
      [r * 0.7, -0.004],
      [inner, -0.004],
    ] as const;
    m.skin(
      (i, j) => {
        const a = (j / n) * Math.PI * 2;
        const [q, h] = way[way.length - 1 - i]!;
        const u = (q - inner) / (r - inner);
        return [HEAD[0] + Math.cos(a) * q * 1.08, y + h + bent(a) * u * u, -Math.sin(a) * q];
      },
      way.length - 1,
      n,
      () => [mark, 0],
    );
  };
  const hat = (tall: number, foot: number, top: number, mark: number): void =>
    upright(
      [
        [crown - 0.004, HEAD[0], foot * 0.9, foot * 0.8],
        [crown, HEAD[0], foot * 1.1, foot],
        [crown + tall * 0.75, HEAD[0], top * 1.1, top],
        [crown + tall, HEAD[0], top * 0.9, top * 0.8],
        [crown + tall * 1.03, HEAD[0], 0.004, 0.004],
      ],
      mark,
    );
  if (head === 'round' || head === 'straw') {
    const mark = name === 'farm' ? MARK.horn : MARK.dark;
    disc(crown, 0.185, (a) => 0.012 * Math.cos(2 * a) - 0.01, mark);
    hat(0.105, 0.091, 0.074, mark);
  }
  if (head === 'cocked') {
    disc(crown + 0.002, 0.17, (a) => 0.035 + 0.055 * Math.cos(3 * a + Math.PI) ** 1, MARK.dark);
    hat(0.09, 0.091, 0.078, MARK.dark);
  }
  if (head === 'top') {
    disc(crown, 0.135, (a) => 0.01 * Math.cos(2 * a), MARK.dark);
    hat(0.17, 0.09, 0.092, MARK.dark);
  }
  if (head === 'cone')
    upright(
      [
        [crown - 0.03, HEAD[0], 0.06, 0.06],
        [crown - 0.045, HEAD[0], 0.235, 0.235],
        [crown + 0.02, HEAD[0], 0.14, 0.14],
        [crown + 0.12, HEAD[0], 0.008, 0.008],
      ],
      MARK.horn,
    );
  if (head === 'felt') hat(0.1, 0.092, 0.07, MARK.under);
  if (head === 'cap') {
    hat(0.095, 0.1, 0.086, MARK.white);
    disc(crown, 0.112, (a) => 0.006 * Math.cos(12 * a), MARK.white);
  }
  if (head === 'turban')
    for (const [y, r, tilt] of [
      [0.0, 0.026, 0.02],
      [0.034, 0.026, -0.02],
      [0.062, 0.022, 0.012],
    ] as const) {
      const n = fine ? 28 : 9;
      const ring = 0.088 - y * 0.5;
      m.skin(
        (i, j) => {
          const [a, b] = [(j / n) * Math.PI * 2, (i / 8) * Math.PI * 2];
          const q = ring + r * Math.cos(b) * -1;
          return [
            HEAD[0] + Math.cos(a) * q * 1.12,
            crown + y + tilt * Math.cos(a) - r * 0.95 * Math.sin(b),
            -Math.sin(a) * q,
          ];
        },
        8,
        n,
        () => [MARK.white, 0],
      );
    }
  if (head === 'turban') hat(0.095, 0.06, 0.05, MARK.white);
  if (head === 'cloth' || head === 'hood') {
    const mark = head === 'hood' ? MARK.under : MARK.white;
    shell((n) => {
      const face = ease(0.3, 0.55, n[0]) * ease(0.72, 0.5, n[1]);
      return skull(n) * (1.17 - 0.3 * face);
    }, mark);
    upright(
      [
        [1.3, -0.02, 0.11, 0.15],
        [1.33, -0.02, 0.112, 0.16],
        [1.39, -0.02, 0.086, 0.115],
        [1.46, -0.03, 0.07, 0.085],
        [1.5, -0.035, 0.06, 0.08],
      ],
      mark,
    );
  }

  // whatever hangs below the hips goes along with the legs, and a skirt less in its middle
  const { data } = m.shape('');
  for (let i = 0; i < data.length; i += 14)
    if (!data[i + 10] && data[i + 1]! < 0.88)
      data[i + 10] = Math.max(-1, Math.min(1, -data[i + 2]! * 14)) * 0.4 * (0.88 - data[i + 1]!);
  // from metres into a body that is one tall and one wide
  fitted(data, 1 / 0.5, 1 / TALL);
  return { key: `folk-${name}${k}${fine ? '' : '-far'}`, version: 0, data };
}

const made = new Map<string, Drawing>();
/** What one of a people looks like, one of two. */
export function personOf(kind: string, k: 0 | 1): Drawing {
  const [name, pair] = (DRESSES.find(([like]) => like.test(kind))?.slice(1) ?? OTHERWISE) as [string, Pair];
  const key = `${name}${k}`;
  let own = made.get(key);
  if (!own) {
    own = { fine: drawn(name, k, pair[k], true), plain: drawn(name, k, pair[k], false), core: 0.9 };
    made.set(key, own);
  }
  return own;
}

/** From very dark to very pale, as in `@hkp/depths`. The skin that one goes into has the same shade as the drawing. */
export const SHADES = 8;
/** Between which two shades the people of a kind mostly are. These are guesses from where they lived. */
const SKINS: readonly (readonly [RegExp, readonly [number, number]])[] = [
  [/enslaved-roman/, [3, 6]],
  [
    /enslaved|free-black|erectus|australopithecus|aboriginal|gunditjmara|guinea|bantu|west-africa|sahel|east-africa|forest-forager-africa|lake-forager|swahili/,
    [0, 2],
  ],
  [/ice-age|forager-forest-europe|ethiopia|malagasy|india$/, [1, 3]],
  [
    /san-|khoekhoe|nile|islander|maori|southeast-asia|amazon|tropical|mesoamerica|himalaya|first-american/,
    [3, 4],
  ],
  [
    /lenape|woodland|plains|andes|pueblo|acorn|salmon|guanaco|dry-lands|arctic|tibet|indus|islamic|near-east|ancient-east/,
    [3, 5],
  ],
  [/china|korea|japan|mongol|north-east|taiga|classical|early-steppe|herder-steppe/, [5, 6]],
  [/ranch|port-people|modern/, [0, 7]],
  [/europe|medieval|settler|1800s|philadelphia|pennsylvania|reindeer/, [6, 7]],
];
export function shadeOf(kind: string, u: number): number {
  const [a, b] = SKINS.find(([like]) => like.test(kind))?.[1] ?? [2, 5];
  return a + Math.min(b - a, Math.floor(u * (b - a + 1)));
}
/** The first number from `seed` on whose skin has this shade all the way down. */
export function seedOf(shade: number, seed: number): number {
  let n = seed;
  while (Math.floor(roll(n, 77, 5) * SHADES) !== shade) n += 7919;
  return n;
}
