import {
  type Ago,
  clamp,
  DEGREE,
  ease,
  fromYear,
  type Globe,
  type Pen,
  partLog,
  TAU,
  towards,
} from '@hkp/engine';

/**
 * Where the ships came down from which people have walked on the Moon, and when. They are Apollo 11, 12, 14, 15, 16 and 17. The
 * places are those of the source `nasa-apollo-sites`, and each date is a year and the part of it that had passed.
 */
const LIST: readonly (readonly [lon: number, lat: number, year: number])[] = [
  [23.47314, 0.67416, 1969.55],
  [-23.4219, -3.0128, 1969.88],
  [-17.47194, -3.64589, 1971.1],
  [3.6333, 26.13239, 1971.58],
  [15.5011, -8.9734, 1972.3],
  [30.7723, 20.1911, 1972.95],
];

const visits = LIST.map(([lon, lat, year]) => ({
  at: towards(lon * DEGREE, lat * DEGREE),
  when: fromYear(year),
}));

/** The first of them came a little after the one moment, and the last a little before the other. */
export const FIRST_VISIT: Ago = fromYear(1969.5);
export const LAST_VISIT: Ago = fromYear(1973.3);

/** The places where people have been, as the small rings that the cities of the Earth have too. */
export function drawVisits(pen: Pen, globe: Globe, ago: Ago): void {
  if (ago > FIRST_VISIT) return;
  const { inks, px } = pen;
  const large = partLog(px, 170, 270);
  if (large <= 0) return;
  const radius = (1.7 + 1.7 * partLog(px, 270, 1200)) * large;
  const each = (far: number) => (to: { moveTo(x: number, y: number): void; arc: CanvasPath['arc'] }) => {
    for (const { at, when } of visits) {
      const come = ease(when - ago, 0, 0.35);
      if (come <= 0 || !globe.see(at)) continue;
      // it goes round the edge of the Moon, and does not stop short at it
      const size = far * come * clamp(globe.z * 8);
      if (size * px < 0.2) continue;
      to.moveTo(globe.x + size, globe.y);
      to.arc(globe.x, globe.y, size, 0, TAU);
    }
  };
  pen.fill(each((radius + 0.9) / px), inks.paper);
  pen.fill(each(radius / px), inks.line.mind);
  const middle = radius - 1.5;
  if (middle > 0.4) pen.fill(each(middle / px), inks.paper);
}
