import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, it } from 'vitest';
import { chip } from '../../chip/chip.ts';
import { LASTS } from './line.ts';
import { drawer } from './node.ts';

const { draws } = await chip();
describe.skipIf(!draws)('the birth of the Solar System', () => {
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
