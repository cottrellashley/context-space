/**
 * Small worlds that go round a young star, and run into one another until a few are left.
 *
 * Their ways were worked out beforehand, and are told at a row of moments. Between two moments a world goes round a whole
 * number of times and a bit. So the chip can say where it is on any day of forty million years, and two that run into one
 * another are in the same place when they do. While years go by one at a time, each world draws the way it has come. While
 * thousands go by at once, all of its way round is seen, and its long axis turns too quickly to follow: then a world is
 * drawn as the band that it sweeps.
 */
import {
  form,
  type MomentText,
  metres,
  moment,
  type Now,
  SECONDS,
  secondsBetween,
  type The,
} from '@hkp/contract';
import marks from './marks.wgsl?raw';
import rounds from './rounds.wgsl?raw';
import ways from './ways.wgsl?raw';

/** The most that a record may hold. */
const WORLDS = 24;
const MOMENTS = 214;
const MEETS = 19;
/** How many of its ellipses a world is drawn as when they turn too quickly, and how many bits of rubble a meeting shows. */
const SWAYS = 7;
const BITS = 48;

/** The last moment of the row, and how many years before it each of them was. */
interface Row {
  readonly ends: MomentText;
  readonly before: readonly number[];
  /** Which of the worlds becomes the Earth. */
  readonly earth: number;
}

/** Which moment of the row was the last one, and how far along the date is from there to the next. */
export const alongRow = (now: Pick<Now, 'when'>, { ends, before }: Row) => {
  const left = secondsBetween(now.when, moment(ends)) / SECONDS;
  let [low, high] = [0, before.length - 1];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (before[mid]! >= left) low = mid;
    else high = mid;
  }
  const long = before[low]! - before[low + 1]!;
  const part = Math.min(1, Math.max(0, (before[low]! - left) / long));
  const gone = part * long;
  return { row: low, part, gone, left: long - gone, until: before[low]!, next: before[low + 1]! };
};

/** Parts of the way from one moment to the next. A chip can multiply them by whole turns and lose nothing. */
const STEPS = 2 ** 24;

export default form({
  id: 'small-worlds',
  about:
    'Small worlds that go round a young star and run into one another, with the rubble that each blow throws out.',
  draws: ['small-worlds'],
  asks: {},
  gives: {
    /** How many au go into 1 of this space. */
    au: 'f32',
    /** The last moment of the row, and how far along it is to the next. */
    row: 'u32',
    part: 'f32',
    /** The same way along in whole steps, and what is left of a step. */
    steps: 'u32',
    rest: 'f32',
    /** Years since the last moment and until the next, and how many years before the end each of the two is. */
    gone: 'f32',
    left: 'f32',
    until: 'f32',
    next: 'f32',
    earth: 'u32',
    /** From 0 to 1 while the last gas goes and the worlds come into view. */
    clear: 'f32',
  },
  state: (now: Now, the: The) => {
    const body = the.record.body as Row;
    const at = alongRow(now, body);
    const steps = Math.min(STEPS - 1, Math.floor(at.part * STEPS));
    return {
      ...at,
      ...{ au: the.radius / metres('1 au'), steps, rest: at.part * STEPS - steps, earth: body.earth },
      clear: at.row > 0 ? 1 : at.part,
    };
  },
  tempo: '0.1 years',
  lists: {
    orbits: { from: 'orbits', of: 'vec4f', count: MOMENTS * WORLDS * 3 },
    meets: { from: 'meets', of: 'vec4f', count: MEETS * 3 },
  },
  parts: [
    { draw: 'strokes', on: { kept: WORLDS * SWAYS + MEETS * BITS, pieces: 96 }, shader: rounds + ways },
    { draw: 'sparks', count: WORLDS + MEETS, shader: rounds + marks },
  ],
});
