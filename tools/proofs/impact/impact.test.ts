import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import record from '../../../content/assets/great-impact/record.json';
import { fallen } from '../../../content/forms/great-impact/fall.ts';
import { chip } from '../../chip/chip.ts';
import { drawer } from './node.ts';
import type { Look } from './run.ts';

const { draws } = await chip();
const { at, moved } = record.body as unknown as Record<'at' | 'moved', readonly [number, number, number]>;

describe('the fall before the great impact', () => {
  const off = (hour: number) => fallen(at, moved, 1.02, hour);
  const place = (hour: number) => off(hour).map((x, i) => x + at[i]!);
  const long = (v: readonly number[]) => Math.hypot(...v);

  it('joins the computed way without a jump, and at almost its speed', () => {
    expect(long(off(0))).toBeLessThan(1e-9);
    const speed = off(-0.001).map((x) => -x / 0.001);
    expect(long(speed.map((x, i) => x - moved[i]!)) / long(moved)).toBeLessThan(0.05);
  });

  it('keeps its energy at nothing to spare, however long before', () => {
    for (const hour of [-0.5, -10, -960]) {
      const h = Math.abs(hour) * 1e-4;
      const [a, b] = [place(hour - h), place(hour + h)];
      const speed = long(a.map((x, i) => (b[i]! - x) / (2 * h)));
      const pull = 19.98 * 1.02;
      expect((speed ** 2 * long(place(hour))) / (2 * pull)).toBeCloseTo(1, 3);
    }
    expect(long(place(-960))).toBeGreaterThan(300);
  });
});

describe.skipIf(!draws)('the great impact, drawn from its form', () => {
  it('looks the same at an hour whichever way that hour was reached', { timeout: 60_000 }, async () => {
    const draw = await drawer(480, 270);
    const here: Look = { hour: 1.4, turn: 20, lift: 40, across: 7 };
    const first = await draw(here);
    await draw({ hour: 8, turn: 60, lift: 40, across: 10 });
    const again = await draw(here);
    const apart = Array.from(first.pixels, (x, i) => Math.abs(x - again.pixels[i]!));
    expect(Math.max(...apart.slice(0, 1e5))).toBeLessThanOrEqual(1);
  });

  it('has no hour at which the worlds are not there', { timeout: 60_000 }, async () => {
    const draw = await drawer(240, 135);
    for (const hour of [-5, 0, 0.1, 0.4, 1.7, 3.9, 9, 15]) {
      const across = hour < -1 ? 30 : 12;
      const { pixels } = await draw({ hour, turn: 30, lift: 40, across });
      let bright = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! > 90) bright++;
      expect(bright, `${hour} hours`).toBeGreaterThan(20);
      expect(bright, `${hour} hours`).toBeLessThan(pixels.length / 8);
    }
  });

  // `STILL='[{"hour":0.3,"turn":60,"lift":35,"across":5}]' npx vitest run tools/proofs/impact` leaves pictures in /tmp
  it.runIf(process.env.STILL)('can be looked at', { timeout: 600_000 }, async () => {
    const [w, h] = [960, 540];
    const draw = await drawer(w, h);
    for (const [i, s] of (JSON.parse(process.env.STILL!) as Look[]).entries()) {
      const { pixels } = await draw(s);
      const png = sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).removeAlpha();
      await writeFile(`/tmp/still-${i}.png`, await png.png().toBuffer());
    }
  });
});
