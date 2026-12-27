/**
 * Turns the raw numbers of the baker into plates. A plate is one square of the page in one state: four small pictures in
 * one file. The file begins with how many there are and how many bytes each has.
 *
 * 0. Colour without light.
 * 1. Side by side, in grey: which way the dot faces, east and up on the page, and how open it is to the sky. For land it is
 *    half as fine, because nobody sees the difference.
 * 2. Side by side, in grey: how dark it has to be before ink is laid, and the outline.
 * 3. Side by side, and exact. First from when to when the Sun reaches the dot, and what kind of thing it is. Then from when to
 *    when it does so again, and when the dot came to look like this, if anything changes in this plate. Buildings have two
 *    more, for a third and a fourth stretch of light.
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
/** What was there before this state, and the years between which it became this one. */
export interface Before {
  from: number;
  until: number;
  /** The state that was shown before, and then those between that were baked and are not shown. */
  raws: readonly Raw[];
}
/** How far from a change an outline can still change with it, in dots. */
const BESIDE = 4;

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
  const columns = stretches;
  const hard = Buffer.alloc(W * H * columns * 3);
  let changed = 0;
  let deep = 0;
  const was = before?.raws[0];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (row * TALL + y) * raw.wide + column * WIDE + x;
      const [m, d, line] = [i * 16, i * 12, y * W];
      for (let k = 0; k < 3; k++) colour[(line + x) * 3 + k] = made[m + k]!;
      const kind = made[m + 3]!;
      soft[line * 3 + x] = made[m + 4]!;
      soft[line * 3 + W + x] = made[m + 5]!;
      soft[line * 3 + 2 * W + x] = days[d + 8]!;
      ink[line * 2 + x] = made[m + 6]!;
      ink[line * 2 + W + x] = made[m + 7]!;
      if (kind === 3 && made[m + 6]! > 245) deep++;
      let times: number[] = [...days.subarray(d, d + 2 * Math.min(4, days[d + 9]!))];
      if (times.length > stretches * 2) times = fewer(times, stretches);
      const put = (k: number, c: number, v: number) => {
        hard[(line * columns + k * W + x) * 3 + c] = v;
      };
      for (let k = 0; k < stretches; k++) {
        // a stretch that is not there begins when the day ends, and ends when it begins
        put(k, 0, minutes(times[k * 2] ?? 255));
        put(k, 1, minutes(times[k * 2 + 1] ?? 0));
      }
      put(0, 2, kind * 80);
      // 255 means that nothing has changed here
      put(1, 2, 255);
      if (!before || !was) continue;
      // the last change counts
      let came = made.readFloatLE(m + 8);
      for (let k = before.raws.length - 1; k > 0 && came <= before.from; k--)
        came = before.raws[k]!.made.readFloatLE(m + 8);
      if (came <= before.from && Math.abs(made[m + 7]! - was.made[m + 7]!) > 24) {
        // the outline changes with the thing beside it
        let least = BESIDE + 1;
        for (let v = -BESIDE; v <= BESIDE; v++)
          for (let u = -BESIDE; u <= BESIDE; u++) {
            const [c, l] = [column * WIDE + x + u, row * TALL + y + v];
            const far = Math.hypot(u, v);
            if (far >= least || c < 0 || l < 0 || c >= raw.wide || l >= raw.tall) continue;
            const there = made.readFloatLE((l * raw.wide + c) * 16 + 8);
            if (there > before.from) [least, came] = [far, there];
          }
      }
      const isNew = came > before.from;
      if (isNew)
        put(1, 2, Math.min(254, Math.round(((came - before.from) / (before.until - before.from)) * 254)));
      const other = (a: Buffer, b: Buffer, at: number, most: number) => Math.abs(a[at]! - b[at]!) > most;
      if (
        isNew ||
        other(made, was.made, m + 1, 10) ||
        other(days, was.days, d, 6) ||
        other(days, was.days, d + 1, 6)
      )
        changed++;
    }
  const facing = grey(soft, 3);
  const parts = await Promise.all([
    sharp(colour, { raw: { width: W, height: H, channels: 3 } })
      .webp({ quality: 70, effort: 4 })
      .toBuffer(),
    stretches > 2
      ? facing.webp({ quality: 58, effort: 4 }).toBuffer()
      : halved(soft, W, H, 3).webp({ quality: 84, effort: 4 }).toBuffer(),
    grey(ink, 2).webp({ quality: 62, effort: 4 }).toBuffer(),
    sharp(hard, { raw: { width: W * columns, height: H, channels: 3 } })
      .webp({ lossless: true, quality: 70, effort: 4 })
      .toBuffer(),
  ]);
  const head = Buffer.alloc(4 * (parts.length + 1));
  head.writeUInt32LE(parts.length, 0);
  for (const [i, p] of parts.entries()) head.writeUInt32LE(p.length, 4 * (i + 1));
  return { file: Buffer.concat([head, ...parts]), changed: changed / (W * H), sea: deep >= W * H * 0.999 };
}

/** The times of light in steps of about ten minutes, which take half the room. Its ends stay as they are. */
const minutes = (t: number) => (t > 252 ? 255 : Math.round(Math.round(t / 3.5) * 3.5));

/** Pictures side by side, each half as fine. */
function halved(from: Buffer, w: number, h: number, columns: number) {
  const out = Buffer.alloc((w / 2) * (h / 2) * columns);
  for (let y = 0; y < h / 2; y++)
    for (let x = 0; x < (w / 2) * columns; x++) {
      const i = y * 2 * w * columns + x * 2;
      const sum = from[i]! + from[i + 1]! + from[i + w * columns]! + from[i + w * columns + 1]!;
      out[(y * w * columns) / 2 + x] = Math.round(sum / 4);
    }
  return sharp(out, { raw: { width: (w / 2) * columns, height: h / 2, channels: 1 } });
}
