import { crc32, deflateSync } from 'node:zlib';
import { cellAt, type Vec3 } from '@hkp/contract';
import { type FieldAbout, levelFor, readerOf, spotIn } from '@hkp/data';
import { Before } from './disk.ts';

export interface Sight {
  readonly lon: number;
  readonly lat: number;
  /** How wide the picture is on the ground, in metres. */
  readonly across: number;
  readonly pixels: number;
  /** The coarsest numbers that may be used, in metres. Without it, they are as fine as the pixels. */
  readonly grain?: number;
}

/**
 * Draws a field from its tiles, as it is seen from straight above with the sun low on the left. It is a way to look at what
 * was built, and nothing that the site shows. A gap between two tiles would be seen at once, because light finds every edge.
 */
export function look(out: string, id: string, about: FieldAbout, sight: Sight): Uint8Array {
  const { lon, lat, across, pixels: n } = sight;
  const [disk, radius] = [new Before(out, Before.lines(out, id), 256), about.radius];
  const level = levelFor(sight.grain ?? across / n, radius);
  const [a, b] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  const east: Vec3 = [-Math.sin(a), Math.cos(a), 0];
  const north: Vec3 = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)];
  const up: Vec3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
  const [bands, read] = [about.bands.length, readerOf(about.mean)];
  const [is, on] = [new Float64Array(n * n * bands).fill(Number.NaN), new Uint8Array(n * n)];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [e, s] = [((x + 0.5) / n - 0.5) * (across / radius), (0.5 - (y + 0.5) / n) * (across / radius)];
      const deep = 1 - e * e - s * s;
      if (deep <= 0) continue;
      on[y * n + x] = 1;
      const d = [0, 1, 2].map(
        (k) => east[k]! * e + north[k]! * s + up[k]! * Math.sqrt(deep),
      ) as unknown as Vec3;
      const line = disk.best(cellAt(d, level));
      if (!line) continue;
      const { step, bands: lists } = disk.grid(line);
      const [i, j] = spotIn(line.cell, d);
      for (let k = 0; k < bands; k++) is[(y * n + x) * bands + k] = read(lists[k]!, step, i, j);
    }
  }
  const pixel = across / n;
  // slopes are drawn steeper when much is seen at once, as on any map with shaded hills
  const steep = about.of === 'height' ? Math.max(1, Math.min(12, across / 4e5)) : 0;
  const PAPER = [251, 248, 241];
  const picture = new Uint8Array(n * (n * 3 + 1));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const at = y * n + x;
      const to = y * (n * 3 + 1) + 1 + x * 3;
      let colour = PAPER;
      if (on[at] && bands === 3) colour = [0, 1, 2].map((k) => (is[at * 3 + k] ?? 0) * 255);
      else if (on[at] && !Number.isNaN(is[at * bands]!)) {
        const v = is[at * bands]!;
        const right = x + 1 < n ? is[(at + 1) * bands]! : Number.NaN;
        const below = y + 1 < n ? is[(at + n) * bands]! : Number.NaN;
        const [dx, dy] = [right - v || 0, below - v || 0].map((d) => (d * steep) / pixel) as [number, number];
        const light = (0.62 + dx * 0.55 + dy * 0.55) / Math.hypot(1, dx, dy);
        const k = Math.max(0.12, Math.min(1, light + 0.12));
        colour = [236 * k, 231 * k, 220 * k];
      } else if (on[at]) colour = [214, 206, 188];
      for (let k = 0; k < 3; k++) picture[to + k] = colour[k]!;
    }
  }
  return png(picture, n);
}

/** The smallest file that every program can open as a picture: rows of red, green and blue. */
function png(rows: Uint8Array, n: number): Uint8Array {
  const part = (name: string, data: Uint8Array): Buffer => {
    const body = Buffer.concat([Buffer.from(name), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(n, 0);
  head.writeUInt32BE(n, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    ...[part('IHDR', head), part('IDAT', deflateSync(rows)), part('IEND', new Uint8Array())],
  ]);
}
