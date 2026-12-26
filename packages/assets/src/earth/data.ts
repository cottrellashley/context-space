import {
  type Amount,
  type Depths,
  Detail,
  file,
  type Plates,
  Riders,
  Rings,
  readCurves,
  readDepths,
  readOutlines,
  readPlates,
} from '@hkp/engine';
import { type Lights, readLights } from './people.ts';

/** The land and the plates it rides on, with fewer corners to draw the smaller it is. */
export interface Land extends Plates {
  readonly detail: Detail;
}

/** What is known of the Earth of today more finely than the plates have it. */
export interface Today {
  readonly coast: Detail;
  readonly lake: Detail;
  /** The ice that lies on land, but for the south, and the ice that floats beside the land of the south. */
  readonly ice: Rings;
  readonly shelf: Rings;
  /** The edges of both with their corners at even distances, for the strokes that stand on them. */
  readonly feet: Rings;
}

export const land = file(new URL('./data/plates.json', import.meta.url).href, (raw): Land => {
  const plates = readPlates(raw);
  return { ...plates, detail: new Detail(plates.rings) };
});

export const today = file(new URL('./data/today.json', import.meta.url).href, (raw): Today => {
  const kinds = readOutlines(raw);
  const of = (kind: string): Rings => kinds[kind] ?? new Rings();
  // the far south is white from coast to coast and needs no edge of its own on land
  const ice = only(of('ice'), (z) => z > -0.86);
  const shelf = of('shelf');
  const feet = new Rings();
  for (const some of [ice, shelf]) {
    const even = some.evenly(0.012);
    for (let ring = 0; ring < even.count; ring++) {
      // round a small glacier there would be nothing but strokes
      if (even.caps[ring * 4 + 3]! < 0.05) continue;
      for (let i = even.starts[ring]! * 3; i < even.starts[ring + 1]! * 3; i += 3) {
        feet.push(even.points[i]!, even.points[i + 1]!, even.points[i + 2]!);
      }
      feet.close();
    }
  }
  return { coast: new Detail(of('coast')), lake: new Detail(of('lake')), ice, shelf, feet };
});

/** Those of some rings whose middle lies where it is asked for. */
function only(rings: Rings, where: (z: number) => boolean): Rings {
  const some = new Rings();
  for (let ring = 0; ring < rings.count; ring++) {
    if (!where(rings.caps[ring * 4 + 2]!)) continue;
    for (let i = rings.starts[ring]! * 3; i < rings.starts[ring + 1]! * 3; i += 3) {
      some.push(rings.points[i]!, rings.points[i + 1]!, rings.points[i + 2]!);
    }
    some.close();
  }
  return some;
}

/** Sea level, the edges of the ice, how much of the land is green, and more, at every moment. */
export const amounts = file(
  new URL('./data/curves.json', import.meta.url).href,
  (raw): Readonly<Record<string, Amount>> => readCurves(raw),
);

/** The large deserts. */
export const deserts = file(
  new URL('./more/ground.json', import.meta.url).href,
  (raw): Rings => readOutlines(raw).desert ?? new Rings(),
);

/** How far inside the ice sheets each place was, every 2,500 years for the last eighty thousand. */
export const sheets = file(
  new URL('./more/ice.json', import.meta.url).href,
  (raw): Depths => readDepths(raw),
);

/** How high the ground lies beside today's coasts, in metres above the sea. */
export const shelves = file(
  new URL('./more/shelf.json', import.meta.url).href,
  (raw): Depths => readDepths(raw),
);

/** The larger towns of today, for their lights. */
export const lights = file(
  new URL('./more/lights.json', import.meta.url).href,
  (raw): Lights => readLights(raw),
);

/** Today's coasts with the plates they stand on. Both have to have arrived. */
export function ridersOf(now: Today | undefined, old: Land | undefined): Riders | undefined {
  if (!now || !old) return undefined;
  let made = riders.get(now);
  if (!made) {
    made = new Riders(now.coast, old);
    riders.set(now, made);
  }
  return made;
}
const riders = new WeakMap<Today, Riders>();
