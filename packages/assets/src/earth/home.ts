import { type Ago, type Curve, curve, DEGREE } from '@hkp/engine';

/**
 * Where the reader looks from at each age, so that there is land to be seen: millions of years ago, and the longitude and the
 * latitude that face them. Longitudes go on past 180 where the land has gone that way.
 *
 * It is only a way of looking. How far round the globe a continent lay in deep time is not known, so nothing is lost by turning
 * with it.
 */
const VIEWS: readonly (readonly [ago: number, lon: number, lat: number])[] = [
  [0, 20, 20.6],
  [50, 15, 20.6],
  [100, 20, 20.6],
  [275, 10, 20.6],
  [325, -5, 10],
  [350, -15, -8],
  [400, -35, -22],
  [425, -60, -24],
  [475, -180, -26],
  [500, -182, -25],
  [525, -195, -24],
  [550, -235, -24],
  [600, -262, -14],
  [650, -250, -8],
  [700, -255, -4],
  [750, -258, 2],
  [800, -238, -8],
  [850, -231, -12],
  [900, -233, -4],
  [1000, -230, 8],
  [1050, -223, 12],
  [1100, -205, 16],
  [1200, -137, 18],
  [1300, -127, 18],
  [1500, -129, 18],
  [1700, -119, 18],
  [1800, -108, 18],
  [2600, -105, 18],
  [3000, -125, 18],
  [3500, -140, 18],
  [4000, -170, 18],
];

const line = (which: 1 | 2): Curve =>
  curve(VIEWS.map((view) => ({ at: view[0] * 1e6, value: view[which] * DEGREE })));
const lons = line(1);
const lats = line(2);

/** The longitude and the latitude that face the reader when they have not turned the globe, in radians. */
export const homeAt = (ago: Ago): readonly [lon: number, lat: number] => [lons.at(ago), lats.at(ago)];
