import { writeFile } from 'node:fs/promises';
import { type Moment, moment, order } from '@hkp/contract';
import { cross, dot, Frames, into, less, long } from '@hkp/engine';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { chip } from '../../chip/chip.ts';
import { dateAt, LASTS, lookAt, onLine, PARTS } from './line.ts';
import { drawer } from './node.ts';
import { assets, FRAMES } from './things.ts';

const { draws } = await chip();
const none = async () => new ArrayBuffer(0);
const spans = assets(none).map((a) => a.record.regions[0]!.region.time.map((t) => moment(t!)) as Moment[]);

describe('the line of time', () => {
  it('only ever goes forwards, and finds a date again', () => {
    let last = dateAt(0);
    for (let i = 1; i <= 2000; i++) {
      const next = dateAt(i / 2000);
      expect(order(last, next)).toBeLessThan(0);
      last = next;
    }
    for (const x of [0.1, 0.3, 0.45, 0.5, 0.65, 0.9]) expect(onLine(dateAt(x))).toBeCloseTo(x, 6);
  });

  it('has something to show on every date', () => {
    for (let i = 0; i <= 2000; i++) {
      const when = dateAt(i / 2000);
      expect(spans.some(([a, b]) => order(when, a!) >= 0 && order(b!, when) > 0)).toBe(true);
    }
  });

  it('takes the eye along without a jump', () => {
    const where = new Frames(FRAMES);
    const step = 1 / LASTS / 60;
    let last = lookAt(where, 0, 0).eye;
    for (let x = step; x < 1; x += step) {
      const { eye, when } = lookAt(where, x, 0);
      // how much wider the view became, how far its middle went in it, and how far it turned
      expect(Math.abs(Math.log(eye.across / last.across))).toBeLessThan(0.08);
      if (eye.in === last.in) {
        expect(long(less(eye.at, last.at)) / eye.across).toBeLessThan(0.05);
        expect(Math.acos(Math.min(1, dot(eye.axes[2], last.axes[2])))).toBeLessThan(0.02);
      } else {
        const p = where.pose(last.in, eye.in, when);
        const back = last.axes[2].map((_, k) =>
          [0, 1, 2].reduce((sum, i) => sum + p.axes[i]![k]! * last.axes[2][i]!, 0),
        ) as unknown as typeof eye.at;
        expect(Math.acos(Math.min(1, dot(eye.axes[2], back)))).toBeLessThan(0.02);
      }
      expect(long(less(cross(eye.axes[0], eye.axes[1]), eye.axes[2]))).toBeLessThan(1e-9);
      expect(long(into(eye.axes, eye.axes[0]))).toBeCloseTo(1, 9);
      last = eye;
    }
  });
});

describe.skipIf(!draws)('the birth of the Solar System', () => {
  it('goes from each part to the next without a break', { timeout: 120_000 }, async () => {
    const [w, h] = [480, 270];
    const { at } = await drawer(w, h);
    const ends = spans.flat().map(onLine);
    const seams = [...ends, ...PARTS.map(([until]) => until)].filter((x) => x > 1e-4 && x < 1 - 1e-4);
    const apart: { [x: string]: number } = {};
    for (const x of new Set(seams)) {
      const [a, b] = [await at(x - 1e-7, 1 / LASTS), await at(x + 1e-7, 1 / LASTS)];
      apart[x.toFixed(4)] = a.reduce((sum, v, i) => sum + Math.abs(v - b[i]!), 0) / a.length;
    }
    if (process.env.TELL) await writeFile('/tmp/seams.json', JSON.stringify(apart, null, 1));
    // out of 255, on average over the picture
    for (const [x, much] of Object.entries(apart)) expect(much, `at ${x}`).toBeLessThan(1.5);
  });

  // `STILL='[0.1, 0.4]' npx vitest run tools/proofs/birth` leaves pictures in /tmp
  it.runIf(process.env.STILL)('can be looked at', { timeout: 600_000 }, async () => {
    const [w, h] = [960, 540];
    const { at } = await drawer(w, h);
    for (const [i, x] of (JSON.parse(process.env.STILL!) as number[]).entries()) {
      const pixels = await at(x, process.env.HOLD ? 0 : 1 / LASTS);
      const png = sharp(pixels, { raw: { width: w, height: h, channels: 4 } })
        .removeAlpha()
        .png();
      await writeFile(`/tmp/b-${String(i).padStart(2, '0')}.png`, await png.toBuffer());
    }
  });
});
