import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, it } from 'vitest';
import type { Look } from './run.ts';

const BLOCK = process.env.BLOCK ?? '.cache/fields/block';

describe('the young Moon, drawn from its form', () => {
  // `STILL='[{"age":4100,"turn":20,"lift":10,"across":2.6}]' npx vitest run tools/proofs/moon` leaves pictures in /tmp
  it.runIf(process.env.STILL)('can be looked at', { timeout: 600_000 }, async () => {
    const { drawer } = await import('./node.ts');
    const [w, h] = (process.env.SIZE ?? '1280x720').split('x').map(Number) as [number, number];
    const draw = await drawer(w, h, BLOCK);
    for (const [i, s] of (JSON.parse(process.env.STILL!) as Look[]).entries()) {
      const { pixels } = await draw(s);
      const png = sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).removeAlpha();
      await writeFile(`/tmp/still-${i}.png`, await png.png().toBuffer());
    }
  });
});
