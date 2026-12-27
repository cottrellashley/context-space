/**
 * Turns the raw numbers of the baker into plates. A plate is one square of the page in one state: a few small pictures
 * in one file. Its first number says how many there are, and the next ones how many bytes each has.
 *
 * 0. Colour without light.
 * 1. Side by side, in grey: which way the dot faces, east and up on the page, and how open it is to the sky.
 * 2. Side by side: how dark it has to be before ink is laid, and the outline.
 * 3. Side by side and exact: what kind of thing it is, and from when to when the Sun reaches it, twice or four times. In a
 *    plate that has something to change there is one more: when the dot came to look like this.
 */
import sharp from 'sharp';
import { EDGE, FULL, TALL, WIDE } from '../../apps/cape/src/page.ts';

export interface Raw {
  wide: number;
  tall: number;
  made: Buffer;
  days: Buffer;
}
export interface Plate {
  file: Buffer;
  /** How much of it differs from the plate before, 0 to 1. */
  changed: number;
  /** Nothing but deep water. */
  sea: boolean;
}

const [W, H] = FULL;
const TIMES = 12;
const DAY = 17;

/** The stretches of light of one dot, as few as asked for. The shortest gaps and the shortest stretches go first. */
export function fewer(found: number[], most: number): number[] {
  const s = [...found];
  while (s.length > most * 2) {
    let least = 1;
    let which = 0;
    for (let i = 0; i + 1 < s.length; i++) {
      if (s[i + 1]! - s[i]! < least) {
        least = s[i + 1]! - s[i]!;
        which = i;
      }
    }
    // taking away a stretch or the gap between two of them is the same: both its ends go
    s.splice(which, 2);
  }
  return s;
}

const byte = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
const grey = (data: Buffer, columns: number) =>
  sharp(data, { raw: { width: W * columns, height: H, channels: 1 } });

/** One square out of a block. `from` and `until` are the years between which something may have changed. */
export async function pack(
  raw: Raw,
  column: number,
  row: number,
  stretches: 2 | 4,
  span?: { from: number; until: number; before: Raw },
): Promise<Plate> {
  const made = new Uint8Array(raw.made.buffer, raw.made.byteOffset, raw.made.length);
  const came = new Float32Array(raw.made.buffer, raw.made.byteOffset, raw.made.length / 4);
  const days = new Float32Array(raw.days.buffer, raw.days.byteOffset, raw.days.length / 4);
  const many = new Int32Array(raw.days.buffer, raw.days.byteOffset, raw.days.length / 4);
  const was = span && new Uint8Array(span.before.made.buffer, span.before.made.byteOffset, raw.made.length);
  const wasDays =
    span && new Float32Array(span.before.days.buffer, span.before.days.byteOffset, raw.days.length / 4);
  const colour = Buffer.alloc(W * H * 3);
  const soft = Buffer.alloc(W * H * 3);
  const ink = Buffer.alloc(W * H * 2);
  const columns = 1 + stretches * 2 + (span ? 1 : 0);
  const hard = Buffer.alloc(W * H * columns);
  let changed = 0;
  let wet = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (row * TALL + y) * raw.wide + column * WIDE + x;
      const o = y * W + x;
      const at = i * 16;
      for (let k = 0; k < 3; k++) colour[o * 3 + k] = made[at + k]!;
      const line = y * W;
      const kind = made[at + 3]!;
      soft[line * 3 + x] = made[at + 4]!;
      soft[line * 3 + W + x] = made[at + 5]!;
      const [seen, whole] = [days[i * DAY + 3]!, days[i * DAY + 4]!];
      soft[line * 3 + 2 * W + x] = byte(255 * (whole > 0 ? seen / whole : 1));
      ink[line * 2 + x] = made[at + 6]!;
      ink[line * 2 + W + x] = made[at + 7]!;
      hard[line * columns + x] = kind * 80;
      if (kind === 3 && made[at + 6]! > 245) wet++;
      const n = Math.min(many[i * DAY + 2]!, TIMES);
      const found: number[] = [];
      for (let k = 0; k < n; k++) found.push(days[i * DAY + 5 + k]!);
      if (found.length % 2) found.push(1);
      const kept = fewer(found, stretches);
      for (let k = 0; k < stretches * 2; k++)
        // a stretch that is not there begins at the end of the day and ends at its start
        hard[line * columns + (1 + k) * W + x] = k < kept.length ? byte(kept[k]! * 255) : k % 2 ? 0 : 255;
      if (span && was && wasDays) {
        const c = came[i * 4 + 2]!;
        const new_ = c > span.from;
        // 255 means that nothing has changed here
        hard[line * columns + (columns - 1) * W + x] = new_
          ? Math.min(254, byte(((c - span.from) / (span.until - span.from)) * 254))
          : 255;
        const other =
          Math.abs(made[at + 1]! - was[at + 1]!) > 12 ||
          Math.abs(many[i * DAY + 2]! - new Int32Array(wasDays.buffer, wasDays.byteOffset)[i * DAY + 2]!) > 1;
        if (new_ || other) changed++;
      }
    }
  const parts = await Promise.all([
    sharp(colour, { raw: { width: W, height: H, channels: 3 } })
      .webp({ quality: 78, effort: 5 })
      .toBuffer(),
    grey(soft, 3).webp({ quality: 80, effort: 5 }).toBuffer(),
    grey(ink, 2).webp({ quality: 80, effort: 5 }).toBuffer(),
    grey(hard, columns).webp({ lossless: true, effort: 5 }).toBuffer(),
  ]);
  const head = Buffer.alloc(4 * (parts.length + 1));
  head.writeUInt32LE(parts.length, 0);
  for (const [i, p] of parts.entries()) head.writeUInt32LE(p.length, 4 * (i + 1));
  return { file: Buffer.concat([head, ...parts]), changed: changed / (W * H), sea: wet >= W * H * 0.999 };
}

export { EDGE };
