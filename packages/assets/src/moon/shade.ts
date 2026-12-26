import { clamp, facing, Globe, mix, type Pen, partLog, Ruling } from '@hkp/engine';
import { lit, SUN } from '../_shared/light.ts';

const ruling = new Ruling();
/** A globe with its pole towards the Sun. The lines round that pole are those along which the light falls evenly. */
const sunward = new Globe();
const TO_SUN = facing(0, Math.asin(SUN[2]), Math.atan2(SUN[0], SUN[1]));

/** How dark it is at a place, from nothing in the light. There is no air on the Moon, so the night begins at once. */
function nightAt(x: number, y: number, z: number): number {
  const high = lit(x, y, z);
  const dark = clamp((0.2 - high) / 0.34);
  const edge = 1 - clamp(z);
  // some light comes back from the Earth, and keeps the far edge from closing up
  return 0.62 * dark * dark * (3 - 2 * dark) * (1 - 0.35 * edge * edge * edge);
}

/**
 * The dark side, hatched along the edge of the night. On the blackboard the night is the board itself, so there the lines take the
 * chalk away.
 */
export function drawNight(pen: Pen, size: number, much: number): void {
  if (much <= 0) return;
  const { px, inks } = pen;
  sunward.set(TO_SUN, 1, size);
  const gap = mix(2.5, 4.6, partLog(px, 40, 1600)) / px;
  const most = (inks.board ? 1.35 : 1) * mix(0.8, 1, partLog(px, 30, 160)) * much;
  ruling.draw(
    sunward,
    { gap, px, tone: (x, y, z) => nightAt(x, y, z) * most, between: [-1.5, 0.22] },
    (part) => pen.fill(part, inks.board ? inks.paper : 'ink'),
  );
}
