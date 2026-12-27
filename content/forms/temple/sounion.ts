import { BLUE, type Life, MARBLE, type P3, POROS, RED, RUBBLE, Yard } from './masonry.ts';

/**
 * The temple of Poseidon at Sounion, stone by stone. x runs along it to its front, a little south of east. y runs to
 * its north side. 0 is the middle of its floor.
 *
 * Measured: W. B. Dinsmoor, "The Temple of Ares at Athens", Hesperia 9, 1940, which gives this temple beside it, and
 * J. Paga and M. Miles, "The Archaic Temple of Poseidon at Sounion", Hesperia 85, 2016. Which stones still stand: an
 * open scan of 2017. When they fell: G. Wheler in 1676, R. Chandler in 1765 and travellers of 1825 and 1826. Years
 * between those are guesses, and are marked so below.
 */

const FLOOR = [31.15, 13.48] as const; //         the top step
const IN = 0.56; //                               from its edge to the middle of a column
const BAY = 2.522;
const FOOT = 1.043 / 2; //                        half the width of a column at its foot, and at its neck
const NECK = 0.79 / 2;
const TALL = 6.024;
const CAPITAL = 0.49;
const FLUTES = 16;
const STEPS = [0.36, 0.36, 0.38] as const;
const TREAD = 0.355;
const BEAM = 0.836; //                            the plain beam, the frieze with its three-part blocks, and the cornice
const FRIEZE = 0.829;
const EAVES = 0.335;
const GLYPH = 0.518;
const HALF = 0.5; //                              half the thickness of the beam
const REACH = 0.481; //                           how far the cornice stands out
const TILE = 0.6725;
export const TOP = TALL + BEAM + FRIEZE + EAVES;

const X = FLOOR[0] / 2 - IN;
const Y = FLOOR[1] / 2 - IN;
/** Middles of the columns along a side. The outer two bays are narrower, so that the frieze can end in a full block. */
const columns = (n: number, half: number) => {
  const inner = (n - 3) * BAY;
  const outer = (2 * half - inner) / 2;
  const at = [-half];
  for (let i = 0; i < n - 2; i++) at.push(-half + outer + i * BAY);
  return [...at, half];
};
const LONG = columns(13, X);
const WIDE = columns(6, Y);

/** One of the four sides. `u` runs along it, `out` away from the middles of its columns, and z is up. */
interface Side {
  name: 'north' | 'south' | 'east' | 'west';
  out: P3;
  along: P3;
  from: number;
  half: number;
  at: readonly number[];
  put(u: number, out: number, z: number): P3;
}
const side = (name: Side['name'], out: P3, from: number, at: readonly number[]): Side => {
  const along: P3 = [out[1], -out[0], 0];
  const put = (u: number, o: number, z: number): P3 => [
    out[0] * (from + o) + along[0] * u,
    out[1] * (from + o) + along[1] * u,
    z,
  ];
  return { name, out, along, from, half: at.at(-1)!, at, put };
};
const SIDES = [
  side('south', [0, -1, 0], Y, LONG),
  side('north', [0, 1, 0], Y, LONG),
  side('east', [1, 0, 0], X, WIDE),
  side('west', [-1, 0, 0], X, WIDE),
];

/** The same chance every time, from 0 to 1. */
const chance = (...n: number[]) => {
  let h = 2166136261;
  for (const v of n) h = Math.imul(h ^ Math.round(v * 1000), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

/**
 * When each part was set. The work is dated to 444 to 440 BC. The order is the one that every such building needs. The
 * months are a guess.
 */
const WORK = {
  base: -443.9,
  floor: -443.55,
  column: -443.3,
  wall: -443.1,
  beam: -442.2,
  frieze: -441.9,
  eaves: -441.6,
  gable: -441.35,
  tile: -441.0,
};

/** What is known of single columns. They are counted from the front, on each long side. */
function columnLife(
  where: 'north' | 'south' | 'east' | 'west',
  number: number,
): { gone?: number; back?: number; until?: number } {
  if (where === 'south' && number >= 2 && number <= 10) return {};
  if (where === 'north') {
    if (number === 3) return {}; //                                 stood when each traveller came
    if (number === 4 || number === 5) return { gone: 1825.1, back: 1958, until: 1958 };
    if (number === 6 || number === 7) return { gone: number === 7 ? 1690 : 1759.5, back: 1958, until: 1958 };
    if (number === 2) return { gone: 1640, back: 1958, until: 1958 }; //  the years of the last three are guesses
  }
  // all others were gone in 1676. How long before is not known
  return { gone: 900 + 640 * chance(number, where.length), until: 1650 };
}

/** Which bays of the beam still lie on their columns, counted by the column nearer the front. */
const beamStays = (where: Side['name'], bay: number) =>
  (where === 'south' && bay >= 2 && bay <= 9) || (where === 'north' && bay >= 3 && bay <= 6);

const GROUND = { north: -3.7, south: -1.35, east: -1.9, west: -3.1 } as const;

function column(
  yard: Yard,
  at: readonly [number, number],
  out: P3,
  where: Side['name'] | 'porch',
  life: { gone?: number; back?: number; until?: number },
  keep?: number,
): void {
  const shaft = TALL - CAPITAL;
  const drums = 9;
  const order = chance(at[0], at[1]);
  const start = WORK.column + 0.7 * order;
  let z = 0;
  const wide = (h: number) => FOOT + (NECK - FOOT) * (h / shaft);
  const ground = where === 'porch' ? -0.2 : GROUND[where];
  // a column falls away from the building, and its drums lie in a row
  const lean = 0.3 * (chance(at[0], 3) - 0.5);
  const lie = (h: number, k: number, r: number): NonNullable<Life['lay']> => {
    const far = 1.3 + h * 1.02 + 0.35 * chance(k, at[0], at[1]);
    return {
      at: [
        at[0] + out[0] * far + out[1] * far * lean,
        at[1] + out[1] * far - out[0] * far * lean,
        ground + r * 0.92,
      ],
      roll: [out[1] * -1.5708, out[0] * 1.5708, (chance(k, at[1]) - 0.5) * 0.9],
      until: life.until ?? 1650,
    };
  };
  for (let k = 0; k < drums; k++) {
    const h = (shaft / drums) * (1 + 0.16 * (chance(k, at[0], at[1]) - 0.5));
    const top = k === drums - 1 ? shaft : z + h;
    const [r0, r1] = [wide(z), wide(top)];
    const stays = keep !== undefined && top < keep;
    const l: Life = { set: start + k * 0.03 };
    if (life.gone !== undefined && !stays) l.gone = life.gone + 0.002 * (drums - k);
    if (life.back !== undefined) l.back = life.back + k * 0.05;
    if (l.gone) l.lay = lie((z + top) / 2, k, r0);
    yard.begin([at[0], at[1], (z + top) / 2], l);
    const e = 0.006;
    yard.fluted(
      [at[0], at[1], 0],
      [
        [r0 - e, z],
        [r0, z + e],
        [r0 + (r1 - r0) * 0.33, z + (top - z) * 0.33],
        [r0 + (r1 - r0) * 0.67, z + (top - z) * 0.67],
        [r1, top - e],
        [r1 - e, top],
      ],
      FLUTES,
      0.072,
    );
    z = top;
  }
  const l: Life = { set: start + drums * 0.03 };
  if (life.gone !== undefined && !(keep !== undefined && TALL < keep)) l.gone = life.gone;
  if (life.back !== undefined) l.back = life.back + 0.6;
  if (l.gone) l.lay = lie(shaft + 0.2, 99, 0.5);
  yard.begin([at[0], at[1], shaft + CAPITAL / 2], l);
  yard.fluted(
    [at[0], at[1], 0],
    [
      [NECK - 0.006, shaft],
      [NECK, shaft + 0.006],
      [NECK - 0.002, shaft + 0.075],
    ],
    FLUTES,
    0.072,
    false,
  );
  const rings: [number, number][] = [[NECK - 0.02, shaft + 0.075]];
  for (let i = 0; i < 4; i++) {
    const [r, b] = [NECK + i * 0.011, shaft + 0.075 + i * 0.0125];
    rings.push([r + 0.004, b + 0.002], [r + 0.009, b + 0.0105], [r + 0.003, b + 0.0125]);
  }
  // the cushion: steep and nearly straight, then quickly in under the slab
  const wideTop = 0.568;
  for (const [f, g] of [
    [0, 0],
    [0.3, 0.27],
    [0.6, 0.55],
    [0.82, 0.76],
    [0.94, 0.88],
    [1, 0.95],
    [0.985, 1],
  ] as const) {
    rings.push([NECK + 0.044 + (wideTop - NECK - 0.044) * f, shaft + 0.126 + 0.174 * g]);
  }
  yard.turned([at[0], at[1], 0], rings, 48);
  yard.block(
    [at[0] - 0.575, at[1] - 0.575, shaft + 0.3],
    [at[0] + 0.575, at[1] + 0.575, TALL],
    MARBLE,
    0.006,
    0.4,
  );
}

const box = (
  yard: Yard,
  s: Side,
  u: readonly [number, number],
  o: readonly [number, number],
  z: readonly [number, number],
  kind = MARBLE,
  edge = 0.006,
  cut = 0.6,
) => {
  const [a, b] = [s.put(u[0], o[0], z[0]), s.put(u[1], o[1], z[1])];
  yard.block(
    [Math.min(a[0], b[0]), Math.min(a[1], b[1]), z[0]],
    [Math.max(a[0], b[0]), Math.max(a[1], b[1]), z[1]],
    kind,
    edge,
    cut,
  );
};

/** Drops of stone under the beam and the cornice. They stand for the pegs of a wooden roof. */
const drops = (
  yard: Yard,
  s: Side,
  u: number,
  o: number,
  z: number,
  count: number,
  wide: number,
  tall: number,
) => {
  for (let i = 0; i < count; i++) {
    const p = s.put(u - wide / 2 + (wide * (i + 0.5)) / count, o, z);
    yard.turned(
      p,
      [
        [0.0005, -tall],
        [0.021, -tall],
        [0.017, 0],
      ],
      8,
    );
  }
};

/** The number of the column nearer the front, for a bay of a long side. */
const bayOf = (s: Side, i: number) => (s.name === 'north' ? 12 - i : i + 1);

function above(yard: Yard, s: Side): void {
  const flank = s.name === 'north' || s.name === 'south';
  const end = flank ? s.half + HALF : s.half - HALF;
  const order = (u: number) => 0.25 * chance(u, s.from) + (flank ? 0 : 0.1);
  const down = (u: number, early: number, late: number) =>
    early + (late - early) * chance(u * 7.3, s.from, late);
  const z = [TALL, TALL + BEAM, TALL + BEAM + FRIEZE, TOP] as const;

  // the beam: two slabs side by side over each bay
  for (let i = 0; i + 1 < s.at.length; i++) {
    const u0 = i === 0 ? -end : s.at[i]!;
    const u1 = i === s.at.length - 2 ? end : s.at[i + 1]!;
    const bay = bayOf(s, i);
    const mid = (u0 + u1) / 2;
    const stays = beamStays(s.name, bay);
    for (const slab of [0, 1]) {
      const l: Life = { set: WORK.beam + order(mid) + slab * 0.02 };
      const lost = stays && slab === 1 && s.name === 'south' && bay !== 9; // of the southern row the outer slabs are gone
      if (!stays || lost)
        l.gone = Math.min(
          down(mid, 700, 1400),
          ...[bay, bay + 1].map((n) => (columnLife(s.name, n).gone ?? 9999) - 0.01),
        );
      else if (s.name === 'north' && bay > 3) {
        l.gone = Math.min(...[bay, bay + 1].map((n) => columnLife('north', n).gone ?? 9999)) - 0.01;
        l.back = 1959.2;
      }
      yard.begin(s.put(mid, slab ? 0.25 : -0.25, (z[0] + z[1]) / 2), l);
      box(yard, s, [u0, u1], slab ? [0.004, HALF] : [-HALF, -0.004], [z[0], z[1] - (slab ? 0.076 : 0)]);
      if (slab)
        box(yard, s, [u0 - 0.0, u1 + 0.0], [0.004, HALF + 0.045], [z[1] - 0.076, z[1]], RED, 0.003, 0.8);
      if (!slab) continue;
      for (const t of glyphs(s)) {
        if (t < u0 || t >= u1) continue;
        box(
          yard,
          s,
          [t - GLYPH / 2, t + GLYPH / 2],
          [HALF, HALF + 0.04],
          [z[1] - 0.143, z[1] - 0.076],
          BLUE,
          0.003,
        );
        drops(yard, s, t, HALF + 0.02, z[1] - 0.143, 6, GLYPH, 0.025);
      }
    }
  }

  // the frieze: blocks with three bars, and plain slabs between them
  const g = glyphs(s);
  for (const [i, t] of g.entries()) {
    const l: Life = { set: WORK.frieze + order(t), gone: down(t, 650, 1300) };
    yard.begin(s.put(t, 0.2, (z[1] + z[2]) / 2), l);
    const cap = 0.112;
    const cutIn = 0.045;
    const w = GLYPH / 2;
    const line: [number, number][] = [[t - w, HALF - cutIn]];
    const bar = GLYPH / 9;
    line.push([t - w + bar * 0.75, HALF]);
    for (const k of [-1, 1]) {
      const c = t + k * bar * 1.55;
      line.push([c - bar * 0.78, HALF], [c, HALF - cutIn], [c + bar * 0.78, HALF]);
    }
    line.push([t + w - bar * 0.75, HALF], [t + w, HALF - cutIn]);
    for (let k = 0; k + 1 < line.length; k++) {
      const [p, q] = [line[k]!, line[k + 1]!];
      yard.sheet(
        s.put(q[0], q[1], z[1]),
        s.put(p[0], p[1], z[1]),
        s.put(p[0], p[1], z[2] - cap),
        s.put(q[0], q[1], z[2] - cap),
        BLUE,
        1,
        2,
      );
    }
    for (const k of [-1, 1]) {
      const [a, b] = [HALF - cutIn, 0.1];
      const e = t + k * w;
      if (k > 0)
        yard.sheet(
          s.put(e, b, z[1]),
          s.put(e, a, z[1]),
          s.put(e, a, z[2] - cap),
          s.put(e, b, z[2] - cap),
          BLUE,
        );
      else
        yard.sheet(
          s.put(e, a, z[1]),
          s.put(e, b, z[1]),
          s.put(e, b, z[2] - cap),
          s.put(e, a, z[2] - cap),
          BLUE,
        );
    }
    box(yard, s, [t - w - 0.002, t + w + 0.002], [0.1, HALF + 0.012], [z[2] - cap, z[2]], BLUE, 0.003);
    box(yard, s, [t - w, t + w], [-HALF, 0.1], [z[1], z[2]], MARBLE);
    const next = g[i + 1];
    if (next === undefined) continue;
    const m = (t + next) / 2;
    yard.begin(s.put(m, 0.2, (z[1] + z[2]) / 2), {
      set: WORK.frieze + order(t) + 0.02,
      gone: down(m, 650, 1300),
    });
    box(yard, s, [t + w, next - w], [0.1, HALF - 0.075], [z[1], z[2] - 0.09], MARBLE, 0.002);
    box(yard, s, [t + w, next - w], [0.1, HALF - 0.055], [z[2] - 0.09, z[2]], MARBLE, 0.002);
    box(yard, s, [t + w, next - w], [-HALF, 0.09], [z[1], z[2]], MARBLE);
  }

  // the cornice. Its underside slopes like a roof, and carries flat plates with drops
  const slope = 0.25;
  const soffit = (o: number) => z[2] + 0.115 - (o - HALF) * slope;
  const edge = HALF + REACH;
  const outline: [number, number][] = [
    [-HALF, z[2]],
    [HALF - 0.02, z[2]],
    [HALF + 0.025, z[2] + 0.05],
    [HALF + 0.03, soffit(HALF + 0.03)],
    [edge - 0.05, soffit(edge - 0.05)],
    [edge - 0.05, soffit(edge) - 0.02],
    [edge - 0.01, soffit(edge) - 0.02],
    [edge - 0.01, z[3] - 0.075],
    [edge + 0.025, z[3] - 0.055],
    [edge + 0.025, z[3] - 0.02],
    [edge + 0.005, z[3]],
    [-HALF, z[3]],
  ];
  const marks: number[] = [];
  for (const [i, t] of g.entries()) {
    marks.push(t);
    if (i + 1 < g.length) marks.push((t + g[i + 1]!) / 2);
  }
  const zero = (v: P3): P3 => [v[0], v[1], 0];
  for (let i = 0; i < marks.length; i += 2) {
    const u0 = i === 0 ? -(s.half + (flank ? edge : HALF - 0.004)) : (marks[i - 1]! + marks[i]!) / 2;
    const u1 =
      i + 2 >= marks.length ? s.half + (flank ? edge : HALF - 0.004) : (marks[i + 1]! + marks[i + 2]!) / 2;
    const l: Life = { set: WORK.eaves + order(u0), gone: down(u0, 600, 1200) };
    yard.begin(s.put((u0 + u1) / 2, 0.3, (z[2] + z[3]) / 2), l);
    yard.drawn(
      outline,
      zero(s.put(u0, 0, 0)),
      zero(s.put(u1, 0, 0)),
      s.out,
      [0, 0, 1],
      [0, 0, RED, 0, RED, 0, 0, 0, 0, 0, 0],
    );
    for (const t of [marks[i]!, marks[i + 1]]) {
      if (t === undefined) continue;
      const [a, b] = [HALF + 0.045, edge - 0.06];
      const w = GLYPH / 2;
      const under = (o: number) => soffit(o) - 0.05;
      const p = (u: number, o: number, up: boolean) => s.put(u, o, up ? soffit(o) : under(o));
      yard.sheet(p(t - w, a, false), p(t - w, b, false), p(t + w, b, false), p(t + w, a, false), BLUE);
      yard.sheet(p(t + w, b, false), p(t - w, b, false), p(t - w, b, true), p(t + w, b, true), BLUE);
      yard.sheet(p(t - w, b, false), p(t - w, a, false), p(t - w, a, true), p(t - w, b, true), BLUE);
      yard.sheet(p(t + w, a, false), p(t + w, b, false), p(t + w, b, true), p(t + w, a, true), BLUE);
      for (const r of [0.17, 0.5, 0.83])
        drops(yard, s, t, a + (b - a) * r, under(a + (b - a) * r), 6, GLYPH, 0.02);
    }
  }
}

/** Middles of the three-bar blocks along a side: one over each column, one between, and one at each corner. */
function glyphs(s: Side): number[] {
  const last = s.half + HALF - GLYPH / 2;
  const over = [-last, ...s.at.slice(1, -1), last];
  return over.flatMap((t, i) => (i + 1 < over.length ? [t, (t + over[i + 1]!) / 2] : [t]));
}

function gables(yard: Yard): void {
  const reach = Y + HALF + REACH;
  const rise = (y: number) => (reach - Math.abs(y)) / 4;
  for (const f of [1, -1]) {
    const face = f * (X + HALF - 0.06);
    const cuts = [-5.9, -4.6, -3.2, -1.9, -0.65, 0.65, 1.9, 3.2, 4.6, 5.9];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i]!, cuts[i + 1]!];
      yard.begin([face, (a + b) / 2, TOP + 0.5], {
        set: WORK.gable + 0.1 * chance(i, f),
        gone: 560 + 400 * chance(i, f, 2),
      });
      const shape: [number, number][] = [
        [a, TOP],
        [b, TOP],
        [b, TOP + rise(b)],
      ];
      if (a < 0 && b > 0) shape.push([0, TOP + rise(0)]);
      shape.push([a, TOP + rise(a)]);
      const back = face - f * 0.45;
      // the outline turns left as seen from its far end
      if (f > 0) yard.drawn(shape, [back, 0, 0], [face, 0, 0], [0, 1, 0], [0, 0, 1], RED);
      else {
        const turned = shape.map(([y, z]) => [-y, z] as [number, number]).reverse();
        yard.drawn(turned, [back, 0, 0], [face, 0, 0], [0, -1, 0], [0, 0, 1], RED);
      }
    }
    // the sloping cornice, with the gutter on it
    const edge = X + HALF + REACH;
    for (const h of [1, -1]) {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const [a, b] = [reach * (1 - i / n), reach * (1 - (i + 1) / n)];
        yard.begin([f * (edge - 0.3), (h * (a + b)) / 2, TOP + rise((a + b) / 2)], {
          set: WORK.gable + 0.15 + 0.02 * i,
          gone: 540 + 300 * chance(i, f, h),
        });
        const k = Math.sqrt(17) / 4;
        const outline: [number, number][] = [
          [X + HALF - 0.06, 0],
          [edge - 0.05, -0.0],
          [edge - 0.05, -0.025],
          [edge - 0.01, -0.025],
          [edge - 0.01, 0.13],
          [edge + 0.025, 0.15],
          [edge + 0.03, 0.2],
          [edge + 0.045, 0.24],
          [edge + 0.075, 0.3],
          [edge + 0.075, 0.42],
          [edge + 0.045, 0.435],
          [edge + 0.02, 0.24],
          [X + HALF - 0.06, 0.24],
        ].map(([o, z]) => [o!, z! * k] as [number, number]);
        const [p, q]: [P3, P3] = [
          [0, h * a, TOP + rise(a)],
          [0, h * b, TOP + rise(b)],
        ];
        const kinds = [0, 0, 0, RED, 0, BLUE, 0, 0, 0, 0, 0, 0, 0];
        // out crossed with up has to give the way that the stone is drawn
        if (f * h > 0) yard.drawn(outline, p, q, [f, 0, 0], [0, 0, 1], kinds);
        else yard.drawn(outline, q, p, [f, 0, 0], [0, 0, 1], kinds);
      }
    }
  }
}

function roof(yard: Yard): void {
  const reach = Y + HALF + REACH;
  const long = X + HALF + REACH - 0.02;
  const many = Math.round((2 * long) / TILE);
  const w = (2 * long) / many;
  const rows = 8;
  for (const h of [1, -1]) {
    const at = (x: number, down: number, up: number): P3 => {
      const c = 4 / Math.sqrt(17);
      return [x, h * (reach + 0.03 - down * c), TOP + 0.02 + down * (c / 4) + up];
    };
    const slope = ((reach + 0.03) * Math.sqrt(17)) / 4;
    const step = slope / rows;
    const quad = (a: P3, b: P3, c: P3, d: P3) => (h > 0 ? yard.sheet(b, a, d, c) : yard.sheet(a, b, c, d));
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < many; i++) {
        const x = -long + i * w;
        const set = WORK.tile + 0.5 * (r / rows) + 0.1 * chance(i, h) + 0.0002 * i;
        const gone = 480 + 260 * chance(i, r, h) ** 0.6;
        const [d0, d1] = [r * step, Math.min((r + 1) * step + 0.05, slope)];
        yard.begin(at(x + w / 2, (d0 + d1) / 2, 0), { set, gone });
        const lift = 0.055;
        quad(at(x, d0, lift), at(x + w, d0, lift), at(x + w, d1, 0.02), at(x, d1, 0.02));
        quad(at(x, d0, 0), at(x + w, d0, 0), at(x + w, d0, lift), at(x, d0, lift));
        // the tile that covers the joint
        const c = 0.105;
        const [t0, t1] = [0.135, 0.1];
        quad(at(x - c, d0, lift), at(x, d0, t0), at(x, d1, t1), at(x - c, d1, 0.02));
        quad(at(x, d0, t0), at(x + c, d0, lift), at(x + c, d1, 0.02), at(x, d1, t1));
        quad(at(x - c, d0, 0.0), at(x, d0, 0.0), at(x, d0, t0), at(x - c, d0, lift));
        quad(at(x, d0, 0.0), at(x + c, d0, 0.0), at(x + c, d0, lift), at(x, d0, t0));
        if (r > 0) continue;
        // a leaf stands at the end of each row
        const leaf: [number, number][] = [
          [-0.1, 0],
          [-0.115, 0.08],
          [-0.09, 0.17],
          [-0.045, 0.235],
          [0, 0.26],
          [0.045, 0.235],
          [0.09, 0.17],
          [0.115, 0.08],
          [0.1, 0],
        ];
        for (let k = 0; k + 1 < leaf.length; k++) {
          const [p, q] = [leaf[k]!, leaf[k + 1]!];
          quad(
            at(x + p[0], d0 - 0.02, 0),
            at(x + q[0], d0 - 0.02, 0),
            at(x + q[0], d0 - 0.02, q[1]),
            at(x + p[0], d0 - 0.02, p[1]),
          );
          quad(
            at(x + p[0], d0 - 0.02, p[1]),
            at(x + q[0], d0 - 0.02, q[1]),
            at(x + q[0], d0 + 0.04, q[1]),
            at(x + p[0], d0 + 0.04, p[1]),
          );
        }
      }
  }
  const top = TOP + 0.02 + (reach + 0.03) / 4;
  for (let i = 0; i < many; i++) {
    const [a, b] = [-long + i * w, -long + (i + 1) * w];
    yard.begin([(a + b) / 2, 0, top], { set: WORK.tile + 0.75 + 0.002 * i, gone: 500 + 200 * chance(i, 5) });
    yard.drawn(
      [
        [-0.2, 0.0],
        [0.2, 0.0],
        [0.17, 0.1],
        [0, 0.17],
        [-0.17, 0.1],
      ],
      [a, 0, top],
      [b, 0, top],
      [0, 1, 0],
      [0, 0, 1],
      MARBLE,
      true,
      1,
    );
  }
}

/** The steps, the floor and what lies under them. */
function base(yard: Yard): void {
  const rowsOf = (half: number, piece: number) => {
    const n = Math.round((2 * half) / piece);
    return Array.from(
      { length: n },
      (_, i) => [-half + (2 * half * i) / n, -half + (2 * half * (i + 1)) / n] as const,
    );
  };
  // stones towards the back were carried off long ago. The scan shows where they end
  const taken = (x: number, y: number, k: number) => {
    const from = y < -5 ? -7 : y > 5 ? -1.5 : 4.5;
    return x < from + k * 1.2 - 0.8 * chance(x, y) ? 900 + 800 * chance(x, y, k) : undefined;
  };
  let z = 0;
  for (const [k, tall] of STEPS.entries()) {
    const [hx, hy] = [FLOOR[0] / 2 + k * TREAD, FLOOR[1] / 2 + k * TREAD];
    const deep = k === 0 ? 1.18 : 0.72;
    for (const f of [1, -1]) {
      for (const [a, b] of rowsOf(hx, BAY / 2)) {
        const gone = taken((a + b) / 2, f * hy, k);
        yard.begin([(a + b) / 2, f * (hy - deep / 2), z - tall / 2], {
          set: WORK.base + 0.3 - k * 0.12 + 0.08 * chance(a, f),
          ...(gone && { gone }),
        });
        const y = [f * hy, f * (hy - deep)].sort((p, q) => p - q);
        yard.block([a + 0.001, y[0]!, z - tall], [b - 0.001, y[1]!, z], MARBLE, 0.007);
      }
      for (const [a, b] of rowsOf(hy - deep, BAY / 2)) {
        const gone = f < 0 ? 900 + 700 * chance(a, k) : k === 0 && Math.abs(a) < 5 ? undefined : undefined;
        yard.begin([f * (hx - deep / 2), (a + b) / 2, z - tall / 2], {
          set: WORK.base + 0.3 - k * 0.12 + 0.08 * chance(b, f),
          ...(gone && { gone }),
        });
        const x = [f * hx, f * (hx - deep)].sort((p, q) => p - q);
        yard.block([x[0]!, a + 0.001, z - tall], [x[1]!, b - 0.001, z], MARBLE, 0.007);
      }
    }
    z -= tall;
  }
  const [fx, fy] = [FLOOR[0] / 2 - 1.18, FLOOR[1] / 2 - 1.18];
  for (const [a, b] of rowsOf(fx, 1.02))
    for (const [c, d] of rowsOf(fy, 1.0)) {
      const [x, y] = [(a + b) / 2, (c + d) / 2];
      const gone =
        x < (Math.abs(y) < 3.4 ? 6 : 1) - 2.5 * chance(a, c, 3) ? 850 + 700 * chance(a, c) : undefined;
      yard.begin([x, y, -0.12], { set: WORK.floor + 0.2 * chance(a, c, 1), ...(gone && { gone }) });
      yard.block([a + 0.001, c + 0.001, -0.26], [b - 0.001, d - 0.001, 0], MARBLE, 0.004, 1.1);
    }
  // the older temple's stones were used again under the new one
  const [bx, by] = [FLOOR[0] / 2 + 2 * TREAD + 0.12, FLOOR[1] / 2 + 2 * TREAD + 0.12];
  for (let c = 0; c < 7; c++) {
    const [low, high] = [-1.1 - (c + 1) * 0.43, -1.1 - c * 0.43];
    for (const f of [1, -1]) {
      for (const [a, b] of rowsOf(bx, 1.24)) {
        const s = ((c % 2) * (b - a)) / 2;
        yard.begin([(a + b) / 2 + s, f * (by - 0.4), (low + high) / 2], { set: WORK.base - 0.4 + c * -0.02 });
        const o = 0.05 * chance(a, c, f);
        const y = [f * (by - o), f * (by - 0.8)].sort((p, q) => p - q);
        yard.block(
          [Math.max(a + s, -bx) + 0.004, y[0]!, low + 0.003],
          [Math.min(b + s, bx) - 0.004, y[1]!, high],
          POROS,
          0.02,
        );
      }
      for (const [a, b] of rowsOf(by - 0.8, 1.24)) {
        yard.begin([f * (bx - 0.4), (a + b) / 2, (low + high) / 2], { set: WORK.base - 0.4 + c * -0.02 });
        const o = 0.05 * chance(b, c, f);
        const x = [f * (bx - o), f * (bx - 0.8)].sort((p, q) => p - q);
        yard.block([x[0]!, a + 0.004, low + 0.003], [x[1]!, b - 0.004, high], POROS, 0.02);
      }
    }
  }
  yard.begin([0, 0, -1.3], { set: WORK.base - 0.3 });
  yard.sheet(
    [-bx + 0.5, -by + 0.5, -1.13],
    [bx - 0.5, -by + 0.5, -1.13],
    [bx - 0.5, by - 0.5, -1.13],
    [-bx + 0.5, by - 0.5, -1.13],
    RUBBLE,
    60,
    26,
  );

  // the terrace that the temple stands on
  const [tx, ty] = [40.8 / 2, 21.2 / 2];
  for (const [a, b] of rowsOf(tx, 1.3))
    for (const [c, d] of rowsOf(ty, 0.95)) {
      const [x, y] = [(a + b) / 2, (c + d) / 2];
      if (Math.abs(x) < bx - 0.3 && Math.abs(y) < by - 0.3) continue;
      const kept = y < -8 && x > -8 && chance(a, c) > 0.45;
      yard.begin([x, y, -1.2], {
        set: WORK.base - 0.1 + 0.1 * chance(a, c),
        ...(!kept && { gone: 700 + 900 * chance(a, c, 2) }),
      });
      yard.block(
        [a + 0.004, c + 0.004, -1.32],
        [b - 0.004, d - 0.004, -1.105 - 0.012 * chance(a, c, 5)],
        POROS,
        0.015,
        1.4,
      );
    }
  for (let c = 0; c < 9; c++) {
    const [low, high] = [-1.32 - (c + 1) * 0.42, -1.32 - c * 0.42];
    const wall = (p: P3, q: P3, x: number) => {
      const gone = high > -3.0 - 0.5 * chance(x, c) ? 800 + 800 * chance(p[0], p[1], c) : undefined;
      yard.begin([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (low + high) / 2], {
        set: WORK.base - 0.6 - 0.02 * c,
        ...(gone && { gone }),
      });
      yard.block([p[0], p[1], low + 0.003], [q[0], q[1], high], POROS, 0.022, 0.7);
    };
    for (const [a, b] of rowsOf(tx, 1.2)) {
      wall([a + 0.004, ty - 0.62, 0], [b - 0.004, ty - 0.04 * chance(a, c), 0], a);
      if (c < 6) wall([a + 0.004, -ty + 0.04 * chance(a, c), 0], [b - 0.004, -ty + 0.62, 0], a);
    }
    for (const [a, b] of rowsOf(ty - 0.62, 1.2)) {
      wall([-tx + 0.04 * chance(b, c), a + 0.004, 0], [-tx + 0.62, b - 0.004, 0], b);
      if (c < 6) wall([tx - 0.62, a + 0.004, 0], [tx - 0.04 * chance(b, c), b - 0.004, 0], b);
    }
  }
}

/** How the temple stands: the way its front faces, from north through east, and half the length and width of its terrace. */
export const STANDS = { turn: 104.7, long: 20.9, wide: 11.1 };

/** The house of the god inside the columns. */
function house(yard: Yard): void {
  const [y0, y1] = [3.22, 4.0];
  const [front, back] = [LONG[10]!, LONG[2]!];
  const courses = [0.9, ...Array.from({ length: 14 }, () => 0.4137)];
  const topOf = TALL + 0.67;
  const wall = (low: P3, high: P3, course: number, keep: boolean) => {
    const m: P3 = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2];
    const l: Life = { set: WORK.wall + course * 0.055 + 0.03 * chance(m[0], m[1]) };
    if (!keep) l.gone = 1550 - 40 * course - 220 * chance(m[0], m[1], course);
    yard.begin(m, l);
    yard.block(low, high, MARBLE, 0.005, 0.7);
  };
  let z = 0;
  for (const [c, tall] of courses.entries()) {
    const high = Math.min(z + tall, topOf);
    const piece = 1.26;
    // each long wall ends in a pier
    const pier = 0.92;
    const [from, to] = [back + pier, front - pier];
    const n = Math.round((to - from) / piece);
    for (const f of [1, -1]) {
      const y = [f > 0 ? y0 : -y1, f > 0 ? y1 : -y0] as const;
      // at the front the northern pier still stands, and most of the southern one
      wall([to + 0.001, y[0] - 0.02, z + 0.001], [front, y[1] + 0.02, high], c, f > 0 || c < 14);
      wall([back, y[0] - 0.02, z + 0.001], [from - 0.001, y[1] + 0.02, high], c, false);
      for (let i = 0; i < n + (c % 2); i++) {
        const shift = c % 2 ? 0.5 : 0;
        const a = Math.max(from, from + ((i - shift) * (to - from)) / n);
        const b = Math.min(to, from + ((i + 1 - shift) * (to - from)) / n);
        wall([a + 0.001, y[0], z + 0.001], [b - 0.001, y[1], high], c, f < 0 && c === 0 && a > -3);
      }
    }
    for (const [x, door] of [
      [5.9, true],
      [-6.3, false],
    ] as const)
      for (const f of [1, -1])
        for (let i = 0; i < 3; i++) {
          const a = f * ((i * y0) / 3);
          const b = f * (((i + 1) * y0) / 3);
          if (door && i === 0 && z < 4.7) {
            const jamb = f * 1.15;
            if (Math.abs(b) > 1.15)
              wall([x - 0.4, Math.min(jamb, b), z + 0.001], [x + 0.4, Math.max(jamb, b), high], c, false);
            continue;
          }
          const [p, q] = [door && z < 4.7 && Math.abs(a) < 1.15 ? f * 1.15 : a, b].sort((s, t) => s - t);
          wall([x - 0.4, p! + 0.001, z + 0.001], [x + 0.4, q! - 0.001, high], c, false);
        }
    z = high;
  }
  // two columns stand between the ends of the walls, at the front and at the back
  const antis = 1.27;
  for (const [x, f] of [
    [front, 1],
    [back, -1],
  ] as const) {
    for (const h of [1, -1]) {
      const stays = f > 0 && h > 0;
      const life = stays
        ? {}
        : f > 0
          ? { gone: 1826.3, until: 1826.8 }
          : { gone: 1200 + 200 * chance(h, 9), until: 1600 };
      column(yard, [x, h * antis], [f, 0, 0], 'porch', life);
    }
    // a beam lies over them, and at the front it runs on to the outer columns
    const cuts = [-Y + 0.5, -3.6, -antis, antis, 3.6, Y - 0.5];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const keep = f > 0 && cuts[i]! >= antis;
      yard.begin([x, (cuts[i]! + cuts[i + 1]!) / 2, TALL + BEAM / 2], {
        set: WORK.beam + 0.15 + 0.01 * i,
        ...(!keep && { gone: f > 0 ? 1300 + 200 * chance(i, 4) : 900 + 250 * chance(i, 4) }),
      });
      yard.block(
        [x - 0.42, cuts[i]! + 0.002, TALL + 0.001],
        [x + 0.42, cuts[i + 1]! - 0.002, TALL + BEAM],
        MARBLE,
        0.006,
      );
      yard.begin([x, (cuts[i]! + cuts[i + 1]!) / 2, TALL + BEAM + FRIEZE / 2], {
        set: WORK.frieze + 0.15 + 0.01 * i,
        gone: 700 + 300 * chance(i, 6),
      });
      yard.block(
        [x - 0.36, cuts[i]! + 0.002, TALL + BEAM + 0.001],
        [x + 0.36, cuts[i + 1]! - 0.002, TALL + BEAM + FRIEZE],
        MARBLE,
        0.006,
      );
    }
  }
  // the ceiling over the walk behind the columns
  const c = TALL + BEAM + FRIEZE - 0.02;
  for (const f of [1, -1])
    for (let i = 0; i < 24; i++) {
      const x = -X + 0.6 + (i * (2 * X - 1.2)) / 23;
      yard.begin([x, f * 4.8, c], { set: WORK.eaves + 0.1 + 0.005 * i, gone: 560 + 300 * chance(i, f) });
      yard.block(
        [x - 0.19, f > 0 ? 3.9 : -Y + 0.48, c - 0.34],
        [x + 0.19, f > 0 ? Y - 0.48 : -3.9, c],
        MARBLE,
        0.006,
        1,
      );
      yard.block(
        [x - 0.62, f > 0 ? 3.9 : -Y + 0.48, c],
        [x + 0.62, f > 0 ? Y - 0.48 : -3.9, c + 0.1],
        BLUE,
        0.004,
        1,
      );
    }
}

export interface Temple {
  corners: Float32Array<ArrayBuffer>;
  threes: Uint32Array<ArrayBuffer>;
  rows: Float32Array<ArrayBuffer>;
  stones: number;
}

export function temple(grade: 0 | 1 | 2 = 0): Temple {
  const yard = new Yard(grade);
  base(yard);
  for (const s of SIDES) {
    const flank = s.name === 'north' || s.name === 'south';
    for (const [i, u] of s.at.entries()) {
      if (!flank && (i === 0 || i === s.at.length - 1)) continue; // the corners belong to the long sides
      const p = s.put(u, 0, 0);
      const number = flank ? (s.name === 'north' ? 13 - i : i + 1) : i;
      // the south side runs towards the back, and the north side towards the front
      const broken = s.name === 'north' && number === 8;
      column(
        yard,
        [p[0], p[1]],
        s.out,
        s.name,
        broken ? { gone: 1500, until: 1650 } : columnLife(s.name, number),
        broken ? 1.5 : undefined,
      );
    }
    above(yard, s);
  }
  house(yard);
  gables(yard);
  roof(yard);
  return {
    corners: new Float32Array(yard.corners),
    threes: new Uint32Array(yard.threes),
    rows: new Float32Array(yard.rows),
    stones: yard.stones,
  };
}
