import { Maker, type Shape, STRIDE, type Vec } from '@hkp/solid';

/**
 * How people have built, in a few forms that each stand for many. One is a metre wide, a metre deep and a metre high with its
 * roof, and is drawn out to the size of its kind. The front, which has the door, looks along z.
 */
export interface Form {
  readonly walls?: Shape;
  readonly roof?: Shape;
  /** Doors and windows. By night some of them are lit. */
  readonly holes?: Shape;
  /** Round ones are shaded round, and have no edges to draw. */
  readonly round?: true;
  /** How deep it is against its width, and at most how many metres. */
  readonly deep: number;
  readonly most?: number;
}

const FLAT: readonly [Vec, Vec] = [
  [0, 5, 0],
  [3, 0, 0],
];
/** A roof with a ridge along x, from `low` up to `top`, that reaches `x` and `z` from the middle. */
function ridge(m: Maker, low: number, top: number, x: number, z: number, hip = 1): Maker {
  const [a, b, c, d]: readonly Vec[] = [
    [-x, low, z],
    [x, low, z],
    [x, low, -z],
    [-x, low, -z],
  ];
  const [l, r]: readonly Vec[] = [
    [-x * hip, top, 0],
    [x * hip, top, 0],
  ];
  const middle: Vec = [0, low, 0];
  m.face([a!, b!, r!, l!], middle, FLAT);
  m.face([c!, d!, l!, r!], middle, FLAT);
  m.face([b!, c!, r!], middle, FLAT);
  m.face([d!, a!, l!], middle, FLAT);
  // seen from below, under the eaves
  m.face([d!, c!, b!, a!], [0, top, 0], FLAT);
  return m;
}
/** Something round about an upright line: how far out it is at each height. */
const turned = (m: Maker, line: readonly (readonly [y: number, r: number])[], cols = 14): Maker =>
  m.tube(
    line.map(([y, r]) => ({ at: [0, y, 0] as Vec, tall: r, wide: r })),
    [0, 0, 1],
    cols,
  );
/** Puts what one maker has made into another, some way off. */
function moved(to: Maker, from: Maker, by: Vec): void {
  const n = from.corners;
  for (let i = 0; i < n.length; i += STRIDE) for (let k = 0; k < 3; k++) n[i + k]! += by[k]!;
  to.join(from.shape(''));
}
/** Openings in the front and the back wall: where, and half of how wide and how high. */
function open(m: Maker, z: number, list: readonly (readonly number[])[], back = true): Maker {
  for (const side of back ? [1, -1] : [1])
    for (const [x, y, w, h] of list) m.block([x!, y!, z * side], [w!, h!, 0.012]);
  return m;
}
/** The same in the walls at its two ends, which stand at these x. Whoever is on a square often sees a house from there. */
function ends(m: Maker, at: readonly number[], list: readonly (readonly number[])[], thick = 0.012): Maker {
  for (const x of at) for (const [z, y, w, h] of list) m.block([x, y!, z!], [thick, h!, w!]);
  return m;
}
/** Even rows of windows. */
const rows = (cols: number, floors: number, top: number, w: number, h: number): number[][] =>
  Array.from({ length: cols * floors }, (_, i) => [
    ((i % cols) + 0.5) / cols - 0.5,
    ((Math.floor(i / cols) + 0.5) / floors) * top,
    w,
    h,
  ]);

/** Walls under a roof with a ridge. `eaves` is how high the walls are. */
function gable(name: string, eaves: number, over: number, hip: number, deep: number, most: number): Form {
  const h = eaves;
  const holes = open(new Maker(), 0.5, [
    [0.04, h * 0.42, 0.055, h * 0.42],
    [-0.28, h * 0.58, 0.04, h * 0.14],
    [0.31, h * 0.58, 0.04, h * 0.14],
  ]);
  // walls as high as these have a room at each end with a window of its own
  if (eaves > 0.5)
    ends(
      holes,
      [-0.5, 0.5],
      [-0.22, 0.22].map((z) => [z, h * 0.58, 0.055, h * 0.14]),
    );
  return {
    walls: new Maker().block([0, h / 2, 0], [0.5, h / 2, 0.5]).shape(`${name}-walls`),
    roof: ridge(new Maker(), h - 0.04, 1, 0.5 + over, 0.5 + over * 1.6, hip).shape(`${name}-roof`),
    ...{ holes: holes.shape(`${name}-holes`), deep, most },
  };
}
/** Walls with a flat roof and a low rim round it. */
function box(name: string, floors: number, cols: number, extra: (m: Maker) => void, deep: number): Form {
  const walls = new Maker().block([0, 0.44, 0], [0.5, 0.44, 0.5], 0.975);
  for (const s of [1, -1]) {
    walls.block([0, 0.915, 0.475 * s], [0.49, 0.045, 0.018]);
    walls.block([0.475 * s, 0.915, 0], [0.018, 0.045, 0.46]);
  }
  extra(walls);
  const holes = floors
    ? rows(cols, floors, 0.86, 0.26 / cols, 0.24 / floors)
    : [
        [0.12, 0.26, 0.06, 0.26],
        [-0.25, 0.62, 0.035, 0.05],
        [0.34, 0.62, 0.035, 0.05],
      ];
  const all = open(new Maker(), 0.5, holes, floors > 0);
  if (floors) ends(all, [-0.5, 0.5], rows(3, floors, 0.86, 0.07, 0.24 / floors));
  return { walls: walls.shape(`${name}-walls`), holes: all.shape(`${name}-holes`), deep };
}
/** Walls in steps, each smaller than the one below, with stairs in front and a house of the god on top. */
function steps(): Form {
  const walls = new Maker();
  const N = 5;
  for (let i = 0; i < N; i++) {
    const r = 0.5 - i * 0.075;
    walls.block([0, (i + 0.5) * 0.155, 0], [r, 0.0775, r], 0.95);
  }
  // the stairs lie on the front as one steep slope
  const [w, foot, head] = [0.09, 0.62, 0.17];
  const [a, b, c, d]: readonly Vec[] = [
    [-w, 0, foot],
    [w, 0, foot],
    [w, 0.775, head],
    [-w, 0.775, head],
  ];
  const middle: Vec = [0, 0.2, 0.2];
  walls.face([a!, b!, c!, d!], middle, FLAT);
  walls.face([b!, [w, 0, head], c!], middle, FLAT);
  walls.face([[-w, 0, head], a!, d!], middle, FLAT);
  walls.block([0, 0.88, 0], [0.13, 0.105, 0.1], 0.92);
  return {
    walls: walls.shape('steps-walls'),
    holes: open(new Maker(), 0.1, [[0, 0.85, 0.035, 0.07]], false).shape('steps-holes'),
    deep: 1,
  };
}

export const forms = {
  thatch: gable('thatch', 0.42, 0.07, 0.72, 0.62, 7),
  tiled: gable('tiled', 0.62, 0.06, 1, 0.75, 12),
  /** A house with its narrow side to the lane, and floors that lean out over it. */
  timber: ((): Form => {
    const walls = new Maker();
    walls.block([0, 0.15, 0], [0.46, 0.15, 0.48]);
    walls.block([0, 0.42, 0], [0.49, 0.12, 0.5]);
    walls.block([0, 0.64, 0], [0.52, 0.1, 0.52]);
    // the ridge runs back from the lane, so the gable stands over the door
    const roof = new Maker();
    const [x, z, low] = [0.56, 0.54, 0.73];
    const [f, g]: readonly Vec[] = [
      [0, 1, z],
      [0, 1, -z],
    ];
    const middle: Vec = [0, low, 0];
    roof.face([[x, low, z], [x, low, -z], g!, f!], middle, FLAT);
    roof.face([[-x, low, -z], [-x, low, z], f!, g!], middle, FLAT);
    roof.face([[-x, low, z], [x, low, z], f!], middle, FLAT);
    roof.face([[x, low, -z], [-x, low, -z], g!], middle, FLAT);
    const holes = open(new Maker(), 0.505, [
      ...[-0.26, 0, 0.26].map((u) => [u, 0.43, 0.075, 0.05]),
      ...[-0.26, 0, 0.26].map((u) => [u, 0.64, 0.075, 0.045]),
      [0.22, 0.13, 0.08, 0.13],
      [-0.18, 0.16, 0.18, 0.06],
    ]);
    return {
      ...{ walls: walls.shape('timber-walls'), roof: roof.shape('timber-roof') },
      ...{ holes: holes.shape('timber-holes'), deep: 1.6, most: 14 },
    };
  })(),
  long: gable('long', 0.4, 0.02, 0.96, 0.3, 7),
  /** On posts over wet ground. */
  posts: ((): Form => {
    const walls = new Maker();
    for (const x of [-0.42, 0, 0.42])
      for (const z of [-0.42, 0.42]) walls.block([x, 0.15, z], [0.022, 0.15, 0.022]);
    walls.block([0, 0.43, 0], [0.5, 0.14, 0.46]);
    return {
      walls: walls.shape('posts-walls'),
      roof: ridge(new Maker(), 0.53, 1, 0.58, 0.62, 0.92).shape('posts-roof'),
      holes: open(new Maker(), 0.46, [
        [0, 0.42, 0.06, 0.11],
        [-0.3, 0.45, 0.05, 0.04],
        [0.3, 0.45, 0.05, 0.04],
      ]).shape('posts-holes'),
      ...{ deep: 0.7, most: 9 },
    };
  })(),
  /** Sun-dried brick, with the ends of the roof poles showing and a shed on the roof. */
  mud: box(
    'mud',
    0,
    0,
    (m) => {
      for (const x of [-0.36, -0.18, 0, 0.18, 0.36]) m.block([x, 0.79, 0.52], [0.012, 0.012, 0.035]);
      m.block([-0.24, 0.94, -0.22], [0.16, 0.06, 0.16]);
    },
    0.9,
  ),
  /** Rooms round an open court. */
  court: ((): Form => {
    const [walls, roof, holes] = [new Maker(), new Maker(), new Maker()];
    for (const s of [1, -1]) {
      walls.block([0, 0.36, 0.36 * s], [0.5, 0.36, 0.14]);
      walls.block([0.36 * s, 0.33, 0], [0.14, 0.33, 0.22]);
      moved(roof, ridge(new Maker(), 0.7, 1, 0.53, 0.18), [0, 0, 0.36 * s]);
    }
    open(holes, 0.5, [
      [0, 0.2, 0.07, 0.2],
      [-0.33, 0.42, 0.03, 0.05],
      [0.33, 0.42, 0.03, 0.05],
    ]);
    return {
      ...{ walls: walls.shape('court-walls'), roof: roof.shape('court-roof') },
      ...{ holes: holes.shape('court-holes'), deep: 1 },
    };
  })(),
  flats: box('flats', 5, 6, (m) => m.block([0.1, 0.95, 0], [0.1, 0.05, 0.12]), 0.45),
  /** A round wall under a cone of thatch. */
  drum: {
    walls: turned(new Maker(), [
      [0, 0.41],
      [0.46, 0.4],
    ]).shape('drum-walls'),
    roof: turned(new Maker(), [
      [0.4, 0.38],
      [0.38, 0.52],
      [0.68, 0.28],
      [0.96, 0.05],
      [1, 0.005],
    ]).shape('drum-roof'),
    holes: open(new Maker(), 0.4, [[0, 0.19, 0.075, 0.19]], false).shape('drum-holes'),
    ...{ round: true, deep: 1 },
  },
  /** Felt over a lattice. */
  felt: {
    walls: turned(new Maker(), [
      [0, 0.49],
      [0.55, 0.5],
    ]).shape('felt-walls'),
    roof: turned(new Maker(), [
      [0.52, 0.49],
      [0.55, 0.515],
      [0.82, 0.27],
      [0.95, 0.09],
      [1, 0.07],
      [1.001, 0.005],
    ]).shape('felt-roof'),
    holes: open(new Maker(), 0.49, [[0, 0.27, 0.07, 0.25]], false).shape('felt-holes'),
    ...{ round: true, deep: 1 },
  },
  /** Poles that meet at the top, under hides or bark. */
  cone: {
    walls: ((): Shape => {
      const m = turned(new Maker(), [
        [0, 0.5],
        [0.45, 0.28],
        [0.88, 0.055],
        [0.9, 0.01],
      ]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 2 * Math.PI;
        const [x, z] = [Math.cos(a), Math.sin(a)];
        m.tube(
          [0.8, 1].map((y) => ({
            at: [x * (0.9 - y) * 0.55, y, z * (0.9 - y) * 0.55] as Vec,
            ...{ tall: 0.01, wide: 0.01 },
          })),
          [z, 0, -x],
          4,
        );
      }
      return m.shape('cone-walls');
    })(),
    holes: ((): Shape => {
      const m = new Maker();
      m.face(
        [
          [-0.08, 0, 0.5],
          [0.08, 0, 0.5],
          [0, 0.36, 0.335],
        ],
        [0, 0.1, 0],
        FLAT,
      );
      return m.shape('cone-holes');
    })(),
    ...{ round: true, deep: 1 },
  },
  /** Bent boughs under mats, bark, grass, snow or earth. */
  dome: {
    walls: turned(
      new Maker(),
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * (Math.PI / 2);
        return [Math.sin(a), 0.5 * Math.cos(a) + 0.002] as const;
      }),
    ).shape('dome-walls'),
    holes: open(new Maker(), 0.475, [[0, 0.17, 0.1, 0.17]], false).shape('dome-holes'),
    ...{ round: true, deep: 1 },
  },
  /** Cloth, hides or leaves on poles, open at the front. */
  awning: ((): Form => {
    const roof = new Maker();
    const [f, m, b]: readonly (readonly [number, number])[] = [
      [0.8, 0.5],
      [1, 0.1],
      [0.02, -0.5],
    ];
    for (const [p, q] of [
      [f!, m!],
      [m!, b!],
    ] as const) {
      const four: readonly Vec[] = [
        [-0.5, p[0], p[1]],
        [0.5, p[0], p[1]],
        [0.5, q[0], q[1]],
        [-0.5, q[0], q[1]],
      ];
      roof.face(four, [0, 0, 0], FLAT);
      roof.face([...four].reverse(), [0, 2, 0], FLAT);
    }
    const walls = new Maker();
    for (const x of [-0.46, 0, 0.46]) {
      walls.block([x, 0.39, 0.47], [0.008, 0.39, 0.012]);
      walls.block([x, 0.49, 0.1], [0.008, 0.49, 0.012]);
    }
    return { walls: walls.shape('awning-walls'), roof: roof.shape('awning-roof'), deep: 0.55, most: 5 };
  })(),
  steps: steps(),
  /** A long hall with a tower at its end. */
  church: ((): Form => {
    const walls = new Maker();
    walls.block([0.1, 0.21, 0], [0.4, 0.21, 0.5]);
    walls.block([-0.38, 0.36, 0], [0.12, 0.36, 0.34]);
    const roof = new Maker();
    moved(roof, ridge(new Maker(), 0.41, 0.66, 0.42, 0.55), [0.1, 0, 0]);
    roof.block([-0.38, 0.86, 0], [0.125, 0.14, 0.35], 0.03);
    const holes = open(new Maker(), 0.5, [...[-0.14, 0.02, 0.18, 0.34].map((x) => [x, 0.23, 0.025, 0.11])]);
    // three high windows behind the altar, and the door and a window in the tower
    ends(
      holes,
      [0.5],
      [
        [-0.2, 0.22, 0.05, 0.1],
        [0, 0.24, 0.05, 0.13],
        [0.2, 0.22, 0.05, 0.1],
      ],
      0.004,
    );
    ends(
      holes,
      [-0.5],
      [
        [0, 0.09, 0.08, 0.09],
        [0, 0.5, 0.05, 0.09],
      ],
      0.004,
    );
    return {
      ...{ walls: walls.shape('church-walls'), roof: roof.shape('church-roof') },
      ...{ holes: holes.shape('church-holes'), deep: 0.42, most: 26 },
    };
  })(),
  /** Columns all round under a low gable. */
  columns: ((): Form => {
    const walls = new Maker();
    walls.block([0, 0.04, 0], [0.5, 0.04, 0.5]);
    walls.block([0, 0.36, 0], [0.36, 0.28, 0.28]);
    walls.block([0, 0.68, 0], [0.47, 0.045, 0.46]);
    for (let i = 0; i < 8; i++)
      for (const z of [-0.42, 0.42])
        walls.block([-0.44 + (i * 0.88) / 7, 0.36, z], [0.02, 0.28, 0.035], 0.85);
    for (const x of [-0.44, 0.44])
      for (const z of [-0.14, 0.14]) walls.block([x, 0.36, z], [0.02, 0.28, 0.035], 0.85);
    return {
      walls: walls.shape('columns-walls'),
      roof: ridge(new Maker(), 0.72, 1, 0.49, 0.49).shape('columns-roof'),
      deep: 0.5,
    };
  })(),
  /** A court and a hall, a dome over it, and a tower beside it. */
  mosque: ((): Form => {
    const walls = new Maker();
    walls.block([0, 0.15, -0.2], [0.5, 0.15, 0.3]);
    for (const s of [1, -1]) walls.block([0.47 * s, 0.09, 0.3], [0.03, 0.09, 0.2]);
    walls.block([0, 0.09, 0.48], [0.5, 0.09, 0.02]);
    walls.block([0.42, 0.42, 0.42], [0.035, 0.42, 0.035], 0.8);
    const roof = new Maker();
    const over = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 7) * (Math.PI / 2);
      return [0.3 + 0.24 * Math.sin(a), 0.19 * Math.cos(a) + 0.002] as const;
    });
    moved(roof, turned(new Maker(), over), [0, 0, -0.2]);
    roof.block([0.42, 0.92, 0.42], [0.03, 0.08, 0.03], 0.05);
    return {
      ...{ walls: walls.shape('mosque-walls'), roof: roof.shape('mosque-roof') },
      holes: open(
        new Maker(),
        0.105,
        [-0.3, -0.15, 0, 0.15, 0.3].map((x) => [x, 0.1, 0.045, 0.1]),
        false,
      ).shape('mosque-holes'),
      deep: 1,
    };
  })(),
  /** A square church under a dome on a drum, with the arms of a cross and three rounded ends. */
  domed: ((): Form => {
    const walls = new Maker();
    walls.block([0, 0.21, 0.02], [0.46, 0.21, 0.4]);
    // the arms stand higher than the corners between them
    walls.block([0, 0.28, 0.02], [0.17, 0.28, 0.44]);
    walls.block([0, 0.28, 0.02], [0.48, 0.28, 0.16]);
    for (const [x, r, h] of [
      [-0.3, 0.1, 0.32],
      [0, 0.15, 0.4],
      [0.3, 0.1, 0.32],
    ] as const)
      moved(
        walls,
        turned(new Maker(), [
          [0, r],
          [h, r],
        ]),
        [x, 0, -0.36],
      );
    moved(
      walls,
      turned(new Maker(), [
        [0.5, 0.18],
        [0.74, 0.18],
      ]),
      [0, 0, 0.02],
    );
    const roof = new Maker();
    const over = (r: number, foot: number, high: number, at: Vec) =>
      moved(
        roof,
        turned(
          new Maker(),
          Array.from({ length: 8 }, (_, i) => {
            const a = (i / 7) * (Math.PI / 2);
            return [foot + high * Math.sin(a), r * Math.cos(a) + 0.002] as const;
          }),
        ),
        at,
      );
    over(0.2, 0.74, 0.2, [0, 0, 0.02]);
    over(0.115, 0.32, 0.1, [-0.3, 0, -0.36]);
    over(0.165, 0.4, 0.13, [0, 0, -0.36]);
    over(0.115, 0.32, 0.1, [0.3, 0, -0.36]);
    roof.block([0, 0.435, 0.02], [0.475, 0.015, 0.415]);
    roof.block([0, 0.575, 0.02], [0.185, 0.015, 0.455]);
    moved(roof, ridge(new Maker(), 0.56, 0.68, 0.5, 0.185), [0, 0, 0.02]);
    return {
      ...{ walls: walls.shape('domed-walls'), roof: roof.shape('domed-roof') },
      holes: open(
        new Maker(),
        0.46,
        [
          [0, 0.13, 0.05, 0.13],
          [-0.07, 0.4, 0.022, 0.06],
          [0.07, 0.4, 0.022, 0.06],
        ],
        false,
      ).shape('domed-holes'),
      deep: 1,
    };
  })(),
  /** Two broad towers with a gate between them, and the halls behind. */
  pylon: ((): Form => {
    const walls = new Maker();
    for (const s of [1, -1]) walls.block([0.28 * s, 0.5, 0.42], [0.22, 0.5, 0.08], 0.86);
    walls.block([0, 0.33, 0.41], [0.08, 0.33, 0.05]);
    walls.block([0, 0.26, -0.08], [0.4, 0.26, 0.42]);
    return {
      walls: walls.shape('pylon-walls'),
      holes: open(new Maker(), 0.47, [[0, 0.24, 0.045, 0.24]], false).shape('pylon-holes'),
      deep: 1.3,
    };
  })(),
  /** A mill of many windows and one tall chimney. */
  works: ((): Form => {
    const walls = new Maker();
    walls.block([-0.05, 0.2, 0], [0.45, 0.2, 0.5]);
    walls.block([0.45, 0.5, 0], [0.03, 0.5, 0.1], 0.6);
    const holes = open(
      new Maker(),
      0.5,
      rows(9, 3, 0.38, 0.018, 0.035).map(([x, y, w, h]) => [x! * 0.86 - 0.05, y!, w!, h!]),
    );
    const side = rows(3, 3, 0.38, 0.055, 0.035).map(([z, ...rest]) => [z! * 0.86, ...rest]);
    ends(holes, [-0.5, 0.4], side, 0.004);
    return {
      walls: walls.shape('works-walls'),
      holes: holes.shape('works-holes'),
      ...{ deep: 0.35, most: 18 },
    };
  })(),
} satisfies Record<string, Form>;

/**
 * Which form each kind has, and which of the colours of its kind are the walls' and the roof's. What is not here is a brick
 * house with chimneys.
 */
export type Built = readonly [form: keyof typeof forms, walls: number, roof: number];
const each = (form: keyof typeof forms, walls: number, roof: number, ids: string): Record<string, Built> =>
  Object.fromEntries(ids.split(' ').map((id) => [id, [form, walls, roof] as const]));
export const built: Readonly<Record<string, Built>> = {
  ...each(
    'awning',
    1,
    0,
    'bough-shelter-australia leaf-shelter-asia-east brush-windbreak toldo-southern palm-lean-to black-tent black-tent-tibet-east',
  ),
  ...each(
    'dome',
    0,
    0,
    'stone-house-australia grass-hut-san-africa leaf-hut-forest-africa branch-hut-lake-africa mat-hut-herder-africa mat-house-khoekhoe-africa herder-hut-india bender-tent-steppe-east bark-hut-forager pit-house-north tule-house-west snow-house-arctic sod-house-arctic wigwam-woodland round-stone-house-natufian pit-house-southwest earth-lodge-plains store-maori-pacific',
  ),
  ...each(
    'cone',
    0,
    0,
    'hide-tent-east pit-house-jomon-japan hide-tent-ice-age taiga-pole-tent skin-tent-arctic tipi-plains maloca-communal-house roundhouse-iron-age pit-house-farmer-japan',
  ),
  ...each('drum', 0, 1, 'round-house-africa granary-africa pit-house-yangshao-china mississippian-house'),
  ...each('drum', 1, 0, 'round-house-new-guinea-pacific'),
  ...each('felt', 0, 1, 'ger-mongol-east yurt-felt'),
  ...each(
    'thatch',
    0,
    1,
    'mud-house-india daub-house-europe-old timber-house-madagascar pole-thatch-house-mesoamerica andean-stone-house andean-city-wall-house street-house-forest-africa trypillia-house',
  ),
  ...each(
    'thatch',
    1,
    0,
    'peasant-house-medieval thatched-house-korea minka-japan chise-ainu-japan thatched-house-pacific whare-maori-pacific modern-camp-shelter homestead-australia barn-thatch-europe',
  ),
  ...each('thatch', 2, 0, 'turf-house-iceland'),
  ...each('long', 0, 0, 'low-house-herder-africa longhouse-iroquoian plank-house-northwest-coast'),
  ...each('long', 1, 0, 'longhouse-first-farmers-europe byre-house-north'),
  ...each('long', 0, 2, 'modern-farm-shed'),
  ...each('posts', 0, 1, 'stilt-house-hemudu-china stilt-house-southeast-asia longhouse-southeast-asia'),
  ...each(
    'mud',
    0,
    0,
    'flat-roof-house-africa stone-house-ethiopia-africa coral-house-africa stone-house-himalaya-india brick-house-indus-india mudbrick-house-near-east nile-mudbrick-house oasis-house-mud town-house-mudbrick-old egyptian-town-house stone-house-aztec pueblo-stone-house islamic-courtyard-house modern-block-house-tin-roof town-house-india',
  ),
  ...each('court', 0, 1, 'roman-villa courtyard-house-classical tiled-house-south-china'),
  ...each('court', 0, 2, 'courtyard-house-north-china'),
  ...each('tiled', 1, 0, 'town-house-china'),
  ...each('tiled', 0, 2, 'town-house-japan log-house-north-europe log-town-house-east adobe-house-spanish'),
  ...each('tiled', 0, 1, 'colonial-town-house-latin port-house-pacific'),
  ...each('tiled', 0, 2, 'modern-house-family slave-cabin-plantation barn-timber-america pennsylvania-barn'),
  ...each('tiled', 0, 1, 'plantation-great-house sod-frame-house-prairie'),
  ...each('timber', 0, 2, 'half-timbered-town-house'),
  ...each(
    'flats',
    0,
    0,
    'apartment-block-roman tenement-stone-1800s modern-flats-block modern-shop-office-block',
  ),
  ...each(
    'steps',
    0,
    0,
    'temple-angkor-asia-east temple-tower-mudbrick maya-temple-pyramid platform-mound-america',
  ),
  ...each('church', 0, 2, 'stone-church-village cathedral-stone church-baroque-latin'),
  ...each('domed', 0, 2, 'church-domed-east'),
  ...each('columns', 0, 1, 'temple-columns-classical'),
  ...each('mosque', 0, 1, 'mosque-town'),
  ...each('pylon', 0, 0, 'temple-pylon-egypt'),
  ...each('works', 0, 0, 'factory-chimney-1800s sugar-mill-plantation'),
};
