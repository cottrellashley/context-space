import { clamp, type Globe, hills, mix, mixInk, type Pen, partLog, Ruling } from '@hkp/engine';
import { chalkAt, shadeAt } from '../_shared/light.ts';

const ruling = new Ruling();
const swirl = [hills(41), hills(42)] as const;

/** From one engraved line to the next, in pixels. */
const gapOf = (px: number): number => mix(2.8, 5.4, partLog(px, 60, 1600));

/**
 * The tone of the globe, made of its own parallels. They swell in the shade and thin to nothing in the light. While the ground is
 * molten they are carried off their course by it, and are drawn in ochre.
 */
export function drawTone(pen: Pen, globe: Globe, molten: number, seconds: number): void {
  const { px, inks } = pen;
  const round = clamp(globe.round);
  // a flat map has no shade, only an even tone; and what glows has no side that is dark
  const even = inks.board ? 0.1 : 0.08;
  const dark = inks.board ? chalkAt : shadeAt;
  const small = mix(0.72, 1, partLog(px, 30, 160));
  const glow = molten * 0.75;
  const tone = (x: number, y: number, z: number, lat: number, lon: number): number => {
    const shade = mix(even, dark(x, y, z), round) * small;
    if (glow <= 0) return shade;
    const c = Math.cos(lat);
    const wave = swirl[1](
      c * Math.cos(lon) * 3.1,
      c * Math.sin(lon) * 3.1,
      Math.sin(lat) * 3.1 + seconds * 0.02,
    );
    return mix(shade, clamp(0.26 + 0.42 * wave) * (0.6 + 0.4 * (1 - z)), glow);
  };
  const push =
    molten > 0
      ? (lat: number, lon: number): number => {
          const c = Math.cos(lat);
          const [x, y, z] = [c * Math.cos(lon), c * Math.sin(lon), Math.sin(lat)];
          return molten * c * 0.17 * swirl[0](x * 2.3, y * 2.3, z * 2.3 + seconds * 0.03);
        }
      : undefined;
  const ink = mixInk(inks.line.ink, inks.line.ochre, clamp(molten * 1.2));
  ruling.draw(globe, { gap: gapOf(px) / px, px, tone, push }, (part) => pen.fill(part, ink));
}
