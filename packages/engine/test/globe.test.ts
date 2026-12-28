import { cellAt, type Form, form, type Moment, moment, upAt, type Vec3, type View } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { chip } from '../../../tools/chip/chip.ts';
import { pictureOf } from '../../../tools/chip/picture.ts';
import { EACH, MIDDLE, type Patch, topsOf } from '../src/globe/patch.ts';
import { cellsIn, FIRST, grainOf, Lay, sightOf } from '../src/globe/seen.ts';
import { Brush, dot, heldNow, Painter, type Picture, roomOf, STRAIGHT, seenOn, unit } from '../src/index.ts';
import { clipOf, type Room } from '../src/where/room.ts';
import { type MadeUpMap, madeUpMaps } from './made-up.ts';

const { device, draws } = await chip();
const MOON = 1_737_400;
const [A, B] = [moment('2 Ga'), moment('1 Ga')];
const YEARS = 1e9;

interface Look {
  /** How many radii the view is wide. */
  readonly across: number;
  /** Which spot of the ball is in the middle, in degrees, or its own middle if none is given. */
  readonly on?: readonly [lon: number, lat: number];
  /** From where it is looked at: so many degrees round and up from straight above that spot. */
  readonly tilt?: readonly [number, number];
}
const roomAt = ({ across, on, tilt: [round, up] = [0, 0] }: Look, size: readonly [number, number]): Room => {
  const [lon, lat] = on ?? [40, 20];
  const at = on ? (upAt(lon, lat).map((v) => v * MOON) as unknown as Vec3) : ([0, 0, 0] as const);
  const view = { in: 'moon', at, across: across * MOON, when: A, turn: lon + round - 180, lift: lat + up };
  return roomOf(view as View, { id: 'moon', kind: 'space' }, { turn: 0, lift: 45 }, size);
};
/** The middle of the ball in a room. */
const middleOf = (r: Room): Vec3 => r.pose.at.map((v) => -v / r.pose.by) as unknown as Vec3;

describe('the cells of a globe that somebody sees', () => {
  const tops = topsOf([MOON, MOON]);
  const size = [160, 120] as const;
  const looks: readonly Look[] = [
    { across: 2.6 },
    { across: 40 },
    { across: 0.7, on: [-80, 18] },
    { across: 0.02, on: [45, 4], tilt: [30, 50] },
    // flat over the ground, so that some of it lies under the eye and behind it
    { across: 0.3, on: [200, -30], tilt: [0, 84] },
    { across: 0.001, on: [158, -60], tilt: [-20, 10] },
  ];
  const found = (look: Look) => {
    const room = roomAt(look, size);
    const globe = { at: middleOf(room), axes: STRAIGHT, by: 1 / room.pose.by };
    const lay = new Lay({ room, flat: 0, radius: MOON, globe });
    const pixel = 2 / (room.high * size[1]);
    return { room, cells: cellsIn(lay, sightOf(room), pixel, tops, [0, 0]) };
  };

  it('leaves nothing out that is on the picture', () => {
    for (const look of looks) {
      const { room, cells } = found(look);
      const clip = clipOf(room);
      const middle = middleOf(room);
      const names = new Set(cells.map((c) => c.patch.name));
      const holds = (up: Vec3): boolean => {
        // down from the top until a cell is drawn
        let patch: Patch | undefined = tops.find((t) => inside(t, up));
        while (patch && !names.has(patch.name)) patch = patch.kids.find((k) => inside(k, up));
        return patch !== undefined;
      };
      let seen = 0;
      // lines of sight all over the picture, and where each meets the ball
      for (const spot of seenOn(room, middle, MOON / room.pose.by)) {
        const [x, y, , w] = [0, 1, 2, 3].map(
          (i) => clip[i]! * spot[0] + clip[4 + i]! * spot[1] + clip[8 + i]! * spot[2] + clip[12 + i]!,
        );
        if (Math.abs(x! / w!) > 1 || Math.abs(y! / w!) > 1) continue;
        seen++;
        expect(holds(unit(spot.map((v, k) => v - middle[k]!) as unknown as Vec3))).toBe(true);
      }
      expect(seen).toBeGreaterThan(20);
    }
  });

  it('are as fine as the pixels on them, and never so large that a cubic does not follow the ball', () => {
    for (const look of looks) {
      const { room, cells } = found(look);
      expect(cells.length).toBeLessThan(100);
      for (const { patch, step } of cells) {
        const { level } = patch.cell;
        expect(level).toBeGreaterThanOrEqual(FIRST);
        expect(grainOf(level, MOON) / step).toBeLessThanOrEqual(Math.SQRT2);
        for (const t of [0, 0.3, 0.8, 1]) {
          const [x, y, z] = patch.at(t, 1 - t / 3);
          const m = patch.spots.subarray(MIDDLE * EACH + 3);
          const off = Math.abs(Math.hypot(x! + m[0]!, y! + m[1]!, z! + m[2]!) - MOON);
          expect(off).toBeLessThan(grainOf(level, MOON) / 4);
        }
      }
      expect(room.pose.by).toBe(look.across * MOON);
    }
  });
});

/** Whether a cell holds a direction. */
const inside = (p: Patch, up: Vec3): boolean => {
  const { face, level, x, y } = p.cell;
  const own = cellAt(up, level);
  return own.face === face && own.x === x && own.y === y;
};

/** How high the made-up ground is, here and in a shader. */
const high = ([x, y, z]: Vec3): number =>
  3000 * Math.sin(5 * x + 1) * Math.cos(4 * y) + 900 * Math.sin(23 * z + 5 * x);
const HIGH = `fn high(p: vec3f) -> f32 {
  return 3000.0 * sin(5.0 * p.x + 1.0) * cos(4.0 * p.y) + 900.0 * sin(23.0 * p.z + 5.0 * p.x);
}`;
/** How many years ago each place was made anew at the second date. */
const ago = ([x, y, z]: Vec3): number => (0.5 + 0.45 * Math.sin(3 * x + 2 * y) * Math.cos(2 * z)) * YEARS;
const AGO = `fn ago(p: vec3f) -> f32 {
  return (0.5 + 0.45 * sin(3.0 * p.x + 2.0 * p.y) * cos(2.0 * p.z)) * ${YEARS.toFixed(1)};
}`;

const ground = (id: string, shader: string, maps?: Form['maps']): Form =>
  form({
    ...{ id, about: 'Made up', draws: [], asks: {}, ...(maps && { maps }) },
    parts: [{ draw: 'ground', between: [-20_000, 20_000], shader }],
  });
/** Bare ground that is brighter the higher it lies. */
const BRIGHT = `fn ground(at: Ground) -> Surface {
  var s = plain(vec3f(0.35 + at.height / 16000.0), at.normal);
  s.rough = 1.0;
  s.hand = BARE;
  return s;
}`;

const SIZE = [120, 90] as const;
// one painter for all, because the ink takes long to compile. The maps that it asks are those of the picture
let maps = madeUpMaps('moon', []);
const painter =
  draws && (await Painter.make(device, 'rgba8unorm', { maps: { at: (...asked) => maps.at(...asked) } }));

const paint = async (of: Form, all: readonly MadeUpMap[], when: Moment, look: Look, shade = false) => {
  if (!painter) throw new Error('Nothing can be drawn here.');
  maps = madeUpMaps('moon', all);
  const brush = await Brush.make(painter.tray, of);
  const room = roomAt(look, SIZE);
  const at = middleOf(room);
  const by = MOON / room.pose.by;
  const picture: Picture = {
    ...{ room, now: heldNow(when, room.pose.by, room.pose.at, 'moon') },
    light: { sun: unit([0.5, -0.8, 0.3]), sunlight: [1, 1, 1], sky: [0, 0, 0], exposure: 1.5, night: 0 },
    things: [
      {
        ...{ brush, pose: () => ({ at, axes: STRAIGHT, by }), state: {}, name: 'ground' },
        globe: { id: 'moon', radii: [MOON, MOON], when },
      },
    ],
    ...(shade && { shaded: { spots: seenOn(room, at, by, by * 0.01), on: at } }),
    hollow: 0,
  };
  // until all tiles are there, and none of them is still taking the place of another
  for (let i = 0; i < 40; i++) {
    const image = await pictureOf(device, SIZE, (view) => void painter.paint(view, ...SIZE, picture));
    if (!painter.tray.atlas.coming) {
      const bytes = await image.raw().toBuffer();
      // at night all pictures are the same
      if (new Set(bytes).size < 20) throw new Error('There is nothing to be seen.');
      return bytes;
    }
    await new Promise((go) => setTimeout(go, 120));
  }
  throw new Error('The tiles never came.');
};
/** How much of a picture differs from another by more than a little. */
const others = (a: Uint8Array, b: Uint8Array, most = 12): number =>
  a.filter((v, i) => Math.abs(v - b[i]!) > most).length / a.length;

// a chip made of software takes its time, and more of it when others want it too
describe.skipIf(!draws)('the ground of a globe, drawn', { timeout: 60_000 }, () => {
  const rise: MadeUpMap = { of: 'height', dates: [[A, (up) => [high(up)]]], step: 0.5, finest: 2 };
  const read =
    'fn height(at: Ground) -> f32 { return rise(at); }\nfn slope(at: Ground) -> vec2f { return rise_slope(at); }\n';
  const measured = ground('measured', read + BRIGHT, { rise: { of: 'height', usual: 0 } });
  const known = ground('known', `${HIGH}\nfn height(at: Ground) -> f32 { return high(at.up); }\n${BRIGHT}`);

  it.each([
    ['whole', { across: 2.6 }],
    ['from close by', { across: 0.3, on: [-60, 37] }],
    ['at its edge', { across: 0.5, on: [10, 20], tilt: [70, 0] }],
  ] as const)('is as its map says, %s', async (_, look) => {
    const [a, b] = [await paint(measured, [rise], A, look), await paint(known, [], A, look)];
    expect(others(a, b)).toBeLessThan(0.003);
  });

  it('shows curves and not squares where a map holds numbers without a mean', async () => {
    // one kind of ground on either side of a line that runs aslant through the middle of the picture
    const [lon, lat] = [-60, 37];
    const line = unit(upAt(lon + 90, 0).map((v, i) => v + 0.7 * upAt(lon, lat + 90)[i]!) as unknown as Vec3);
    const side = (of: string) =>
      `fn ground(at: Ground) -> Surface { return plain(vec3f(select(0.2, 0.7, ${of} > 0.5)), at.normal); }`;
    const kinds: MadeUpMap = {
      ...{ of: 'kind', mean: 'nearest', step: 1, finest: 0 },
      dates: [[A, (up) => [dot(up, line) > 0 ? 1 : 0]]],
    };
    // the numbers lie ten pixels apart
    const look = { across: 0.055, on: [lon, lat] } as const;
    const coarse = ground('coarse', side('kind(at)'), { kind: { of: 'kind', usual: 0 } });
    const sharp = ground(
      'sharp',
      side(`dot(at.up, vec3f(${line.map((v) => v.toFixed(8)).join(', ')})) + 0.5`),
    );
    const [a, b] = [await paint(coarse, [kinds], A, look), await paint(sharp, [], A, look)];
    /** Where the bright kind begins in each row. */
    const edges = (p: Uint8Array) =>
      Array.from({ length: SIZE[1] }, (_, y) =>
        p.subarray(y * SIZE[0] * 3, (y + 1) * SIZE[0] * 3).findIndex((v, i) => i % 3 === 0 && v > 225),
      );
    const off = edges(a).map((x, y) => Math.abs(x - edges(b)[y]!) / 3);
    expect(Math.max(...off)).toBeLessThan(4);
  });

  it('is never in its own shade', async () => {
    for (const look of [{ across: 2.6 }, { across: 0.3, on: [-20, 30] }] as const) {
      const ball = ground('ball', BRIGHT);
      const [a, b] = [await paint(ball, [], A, look, true), await paint(ball, [], A, look)];
      expect(others(a, b)).toBeLessThan(0.002);
    }
  });

  const since: MadeUpMap = { of: 'since', dates: [[B, (up) => [ago(up)]]], step: 50_000, finest: 2 };
  const anew = { rise: { of: 'height', usual: 0, since: 'since' } } as const;
  /** Where a place has been made anew by a date, it has the ground of the second date. */
  const turned = (left: number, before: string): Form =>
    ground(
      'turned',
      `${HIGH}\n${AGO}\nfn height(at: Ground) -> f32 { return select(${before}, high(at.up) + 6000.0, ago(at.up) >= ${left.toFixed(1)}); }\nfn slope(at: Ground) -> vec2f { return vec2f(0.0); }\n${BRIGHT}`,
    );
  const level =
    'fn height(at: Ground) -> f32 { return rise(at); }\nfn slope(at: Ground) -> vec2f { return vec2f(0.0); }\n';

  it('goes over from one date to the next at each place on its own day', async () => {
    const two: MadeUpMap = {
      ...{ of: 'height', step: 0.5, finest: 2 },
      dates: [
        [A, (up) => [high(up)]],
        [B, (up) => [high(up) + 6000]],
      ],
    };
    const both: MadeUpMap = { ...since, dates: [[A, () => [0]], since.dates[0]!] };
    const a = await paint(ground('anew', level + BRIGHT, anew), [two, both], moment('1.45 Ga'), {
      across: 2.6,
    });
    const b = await paint(turned(0.45 * YEARS, 'high(at.up)'), [], A, { across: 2.6 });
    // the maps have a number every kilometre or so, so the line between the two is not quite where it was
    expect(others(a, b)).toBeLessThan(0.02);
  });

  it('is as the first map of all says from that day on, and not all at once', async () => {
    const one: MadeUpMap = { ...rise, dates: [[B, (up) => [high(up) + 6000]]] };
    const a = await paint(ground('first', level + BRIGHT, anew), [one, since], moment('1.45 Ga'), {
      across: 2.6,
    });
    const b = await paint(turned(0.45 * YEARS, '0.0'), [], A, { across: 2.6 });
    expect(others(a, b)).toBeLessThan(0.02);
    // nothing says for how long it was so, so nothing is known before
    const bare = ground('unknown', level + BRIGHT, { rise: { of: 'height', usual: 0 } });
    const c = await paint(bare, [one], moment('1.45 Ga'), { across: 2.6 });
    const d = await paint(ground('nothing', BRIGHT), [], A, { across: 2.6 });
    expect(others(c, d)).toBeLessThan(0.002);
  });
});
