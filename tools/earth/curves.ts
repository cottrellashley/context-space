/**
 * Makes the curves and the moments of the Earth, the Moon and life from what was gathered by hand.
 *
 *   node tools/earth/curves.ts
 *
 * `evidence/gathered.json` has the Earth as a whole, and `evidence/early.json` has its birth, the Moon and life. To
 * change one of them, change it there and run this again.
 */
import { readFileSync } from 'node:fs';
import {
  ago,
  type GatheredCurve,
  type GatheredEvent,
  publish,
  publishCurves,
  publishMoments,
} from '../evidence.ts';

type Curves = Readonly<Record<string, GatheredCurve>>;
interface Asset {
  readonly curves: Curves;
  readonly stages: readonly GatheredEvent[];
}
interface Basin {
  readonly name: string;
  readonly ma: number;
  readonly low: number | null;
  readonly high: number | null;
  readonly lon: number;
  readonly lat: number;
  readonly diameter_km: number;
  readonly confidence: string;
  readonly source: string;
  readonly place_source: string;
}

const read = (file: string) => JSON.parse(readFileSync(new URL(`evidence/${file}`, import.meta.url), 'utf8'));
const whole: { readonly curves: Curves; readonly events: readonly GatheredEvent[] } = read('gathered.json');
const { earth, moon, life }: { earth: Asset; moon: Asset & { basins: readonly Basin[] }; life: Asset } =
  read('early.json').assets;

publishCurves('earth', { ...whole.curves, ...earth.curves });
publishMoments('earth', [...whole.events, ...earth.stages]);
publishCurves('moon', { distance: whole.curves.moon_distance!, ...moon.curves });
publishMoments('moon', moon.stages);
publishCurves('life', life.curves);
publishMoments('life', life.stages);

publish('moon', 'basins.json', 'basins@1', (cite) => ({
  basins: moon.basins.map((b) => ({
    name: b.name,
    at: ago(b.ma),
    range: [ago(b.high ?? b.ma), ago(b.low ?? b.ma)],
    lon: b.lon,
    lat: b.lat,
    km: b.diameter_km,
    source: cite(b.source),
    place: cite(b.place_source),
    sure: b.confidence,
  })),
}));
console.log(`moon: ${moon.basins.length} basins`);
