/**
 * Makes the curves and the moments of the universe, the galaxy, the Solar System and the Sun.
 *
 *   node tools/cosmos/curves.ts
 *
 * To change one of them, change `evidence/cosmos.json` and run this again.
 */
import { readFileSync } from 'node:fs';
import { type GatheredCurve, type GatheredEvent, publishCurves, publishMoments } from '../evidence.ts';

interface Gathered {
  readonly assets: Readonly<
    Record<
      string,
      { readonly curves: Readonly<Record<string, GatheredCurve>>; readonly stages: readonly GatheredEvent[] }
    >
  >;
}

const here = new URL('evidence/cosmos.json', import.meta.url);
const gathered: Gathered = JSON.parse(readFileSync(here, 'utf8'));
for (const [asset, { curves, stages }] of Object.entries(gathered.assets)) {
  publishCurves(asset, curves);
  publishMoments(asset, stages);
}
