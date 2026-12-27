import { readFile, writeFile } from 'node:fs/promises';
import type { Vec3 } from '@hkp/contract';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import form from '../../../content/forms/moon-blows/moon-blows.ts';
import { chip } from '../../chip/chip.ts';
import { drawer, fieldsIn } from './node.ts';
import type { Look } from './run.ts';

const { draws } = await chip();
/** The maps that the page of this proof shows. */
const BLOCK = process.env.BLOCK ?? 'public/birth/moon-maps';
const RADIUS = 1737.4;
const NEVER = 0xffff;

const numbers = async (name: string) => {
  const b = await readFile(new URL(`../../../content/assets/moon-blows/${name}`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const [list, rims, places] = await Promise.all(['blows.bin', 'rims.bin', 'places.bin'].map(numbers));
const whole = new Int16Array(list!);
const real = new Float32Array(list!);
const blows = Array.from({ length: list!.byteLength / 16 }, (_, i) => {
  const [x, y, z] = [0, 1, 2].map((k) => whole[i * 8 + k]! / 32767) as [number, number, number];
  const long = Math.hypot(x, y, z);
  const up: Vec3 = [x / long, y / long, z / long];
  // lava that came up is on the list too, but it only covers what lies lower
  const lava = ((new Uint32Array(list!, i * 16 + 4, 1)[0]! >> 24) & 3) === 2;
  return { up, wide: real[i * 4 + 2]!, age: real[i * 4 + 3]!, lava };
});

describe('the blows on the Moon', () => {
  it('are as many as the form says', () => {
    expect(form.lists?.blows).toMatchObject({ count: blows.length });
    expect(form.lists?.rims).toMatchObject({ count: rims!.byteLength / 8 });
    expect(form.lists?.places).toMatchObject({ count: places!.byteLength / 4 });
  });

  it('come in the order in which they fell', () => {
    for (let i = 1; i < blows.length; i++) expect(blows[i]!.age).toBeLessThanOrEqual(blows[i - 1]!.age);
  });

  it('break only rims that were there before them', () => {
    const strokes = new Uint32Array(rims!);
    const broken = new Uint32Array(places!);
    for (let s = 0; s < strokes.length; s += 2) {
      const own = strokes[s]! & 0xffff;
      const first = strokes[s + 1]! & 0xffffff;
      for (let k = 0; k < 9; k++) {
        const by = broken[first + k]! & 0xffff;
        if (by !== NEVER) expect(by, `stroke ${s / 2}`).toBeGreaterThan(own);
      }
    }
  });

  it('change the ground on the day they fall', async () => {
    const fields = await fieldsIn(BLOCK);
    const dates = Object.keys(fields.file.fields)
      .filter((id) => id.startsWith('moon-since-'))
      .map((id) => Number(id.slice(11)))
      .sort((a, b) => b - a);
    expect(dates.length).toBe(12);
    let seen = 0;
    for (const [k, date] of dates.entries()) {
      const field = fields.get(`moon-since-${date}`)!;
      const fell = blows.filter((b) => b.age >= date && b.age < (dates[k - 1] ?? 9999));
      for (const b of fell.filter((one) => one.wide > 60 && !one.lava)) {
        // where a wider one fell close by between the same two dates, the ground turns with that one
        const near = fell.some((o) => {
          if (o === b || o.wide < b.wide) return false;
          const along = o.up[0] * b.up[0] + o.up[1] * b.up[1] + o.up[2] * b.up[2];
          return Math.acos(Math.min(1, along)) * RADIUS < o.wide + b.wide / 2;
        });
        if (near) continue;
        seen++;
        const since = (await field.value(b.up))!.is[0]! / 1e6;
        expect(Math.abs(since - (b.age - date)), `${b.wide} km, ${b.age} Ma`).toBeLessThan(0.51);
      }
    }
    expect(seen).toBeGreaterThan(100);
  });
});

describe.skipIf(!draws)('the young Moon, drawn from its form', () => {
  const here: Look = { age: 4100, turn: 180, lift: 5, across: 2.3, pace: 5 };

  it('draws the same picture for a date, whichever way that date was reached', {
    timeout: 60_000,
  }, async () => {
    const draw = await drawer(320, 320, BLOCK);
    const first = await draw(here);
    await draw({ ...here, age: 3300, pace: 40 });
    const again = await draw(here);
    expect(Buffer.compare(Buffer.from(first.pixels), Buffer.from(again.pixels))).toBe(0);
  });

  it('does not jump where one map takes over from another', { timeout: 60_000 }, async () => {
    const draw = await drawer(320, 320, BLOCK);
    // nothing fell on these dates themselves
    for (const date of [4050, 3900, 3700]) {
      const [a, b] = [await draw({ ...here, age: date + 1e-4 }), await draw({ ...here, age: date - 1e-4 })];
      const others = a.pixels.filter((v, i) => Math.abs(v - b.pixels[i]!) > 24).length;
      expect(others / a.pixels.length, `${date} Ma`).toBeLessThan(0.002);
    }
  });

  // `STILL='[{"age":4100,"turn":20,"lift":10,"across":2.6}]' npx vitest run tools/proofs/moon` leaves pictures in /tmp
  it.runIf(process.env.STILL)('can be looked at', { timeout: 600_000 }, async () => {
    const [w, h] = (process.env.SIZE ?? '1280x720').split('x').map(Number) as [number, number];
    const draw = await drawer(w, h, BLOCK);
    for (const [i, s] of (JSON.parse(process.env.STILL!) as Look[]).entries()) {
      const { pixels } = await draw(s);
      const png = sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).removeAlpha();
      await writeFile(`/tmp/still-${i}.png`, await png.png().toBuffer());
    }
  });
});
