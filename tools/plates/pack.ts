/**
 * Turns the raw numbers of the baker into plates. A plate is one square of the page in one state: four small pictures in
 * one file. The file begins with how many there are and how many bytes each has.
 *
 * 0. Colour without light.
 * 1. Side by side, in grey: which way the dot faces, east and up on the page, and how open it is to the sky.
 * 2. Side by side: how dark it has to be before ink is laid, and the outline.
 * 3. Side by side and exact: what kind of thing it is, and from when to when the Sun reaches it, twice or four times. If the
 *    plate has something to change, there is one more: when the dot came to look like this.
 */
import sharp from 'sharp';
import { FULL, TALL, WIDE } from '../../apps/cape/src/page.ts';

/** A whole block of squares in one state, as the baker sends it. */
export interface Raw {
  wide: number;
  tall: number;
  /** For each dot 16 bytes: colour and kind, then facing, ink and outline, then two numbers: when it came, and its height. */
  made: Buffer;
  /** For each dot 12 bytes: four times from when to when, then the share of the sky, and how many stretches there are. */
  days: Buffer;
}
export interface Plate {
  file: Buffer;
  /** How much of it differs from the plate before, 0 to 1. */
  changed: number;
  /** Nothing but deep water. */
  sea: boolean;
}
/** The state before this one, and the years between which it became this one. */
export interface Before {
  from: number;
  until: number;
  raw: Raw;
}

const [W, H] = FULL;

/** Fewer stretches of light. The shortest stretch or the shortest gap goes first: either way both its ends go. */
export function fewer(times: readonly number[], most: number): number[] {
  const left = [...times];
  while (left.length > most * 2) {
    const gaps = left.slice(1).map((t, i) => t - left[i]!);
    left.splice(gaps.indexOf(Math.min(...gaps)), 2);
  }
  return left;
}

const grey = (data: Buffer, columns: number) =>
  sharp(data, { raw: { width: W * columns, height: H, channels: 1 } });

export async function pack(
  raw: Raw,
  column: number,
  row: number,
  stretches: 2 | 4,
  before?: Before,
): Promise<Plate> {
  const { made, days } = raw;
  const colour = Buffer.alloc(W * H * 3);
  const soft = Buffer.alloc(W * H * 3);
  const ink = Buffer.alloc(W * H * 2);
  const columns = 1 + stretches * 2 + (before ? 1 : 0);
  const hard = Buffer.alloc(W * H * columns);
  let changed = 0;
  let deep = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (row * TALL + y) * raw.wide + column * WIDE + x;
      const [m, d, line] = [i * 16, i * 12, y * W];
      made.copy(colour, (line + x) * 3, m, m + 3);
      const kind = made[m + 3]!;
      soft[line * 3 + x] = made[m + 4]!;
      soft[line * 3 + W + x] = made[m + 5]!;
      soft[line * 3 + 2 * W + x] = days[d + 8]!;
      ink[line * 2 + x] = made[m + 6]!;
      ink[line * 2 + W + x] = made[m + 7]!;
      hard[line * columns + x] = kind * 80;
      if (kind === 3 && made[m + 6]! > 245) deep++;
      let times: number[] = [...days.subarray(d, d + 2 * Math.min(4, days[d + 9]!))];
      if (times.length > stretches * 2) times = fewer(times, stretches);
      for (let k = 0; k < stretches * 2; k++)
        // a stretch that is not there begins when the day ends, and ends when it begins
        hard[line * columns + (1 + k) * W + x] = times[k] ?? (k % 2 ? 0 : 255);
      if (!before) continue;
      const came = made.readFloatLE(m + 8);
      const isNew = came > before.from;
      // 255 means that nothing has changed here
      hard[line * columns + (columns - 1) * W + x] = isNew
        ? Math.min(254, Math.round(((came - before.from) / (before.until - before.from)) * 254))
        : 255;
      const was = before.raw;
      const moved = Math.abs(made[m + 1]! - was.made[m + 1]!) > 10 || Math.abs(days[d]! - was.days[d]!) > 6;
      if (isNew || moved || Math.abs(days[d + 1]! - was.days[d + 1]!) > 6) changed++;
    }
  const parts = await Promise.all([
    sharp(colour, { raw: { width: W, height: H, channels: 3 } })
      .webp({ quality: 76, effort: 5 })
      .toBuffer(),
    grey(soft, 3).webp({ quality: 74, effort: 5 }).toBuffer(),
    grey(ink, 2).webp({ quality: 76, effort: 5 }).toBuffer(),
    grey(hard, columns).webp({ lossless: true, effort: 5 }).toBuffer(),
  ]);
  const head = Buffer.alloc(4 * (parts.length + 1));
  head.writeUInt32LE(parts.length, 0);
  for (const [i, p] of parts.entries()) head.writeUInt32LE(p.length, 4 * (i + 1));
  return { file: Buffer.concat([head, ...parts]), changed: changed / (W * H), sea: deep >= W * H * 0.999 };
}
