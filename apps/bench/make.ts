/**
 * Builds what the bench shows, once in each way:
 *
 *     node apps/bench/make.ts
 */
import '../../tools/chip/raw.ts';
import { readFileSync } from 'node:fs';
import type { Build } from '@hkp/contract';
import { buildThing } from '../../tools/build/things.ts';

const root = new URL('../../', import.meta.url);
const build = JSON.parse(readFileSync(new URL('build.json', root), 'utf8')) as Build;
const { temple, TURN } = await import('./src/sounion.ts');
for (const near of ['whole', 'sides'] as const) {
  const to = new URL(`.cache/bench/${near}/temple/`, root).pathname;
  for (const { name, was, is, bytes } of buildThing(temple(), TURN, { ...build, near }, to)) {
    console.log(`${near} ${name}: ${is} of ${was} faces, ${(bytes / 1e6).toFixed(2)} MB`);
  }
}
