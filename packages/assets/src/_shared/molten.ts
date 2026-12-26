import { clamp, hills } from '@hkp/engine';

const swirl = [hills(41), hills(42)] as const;

/** How dark the lines are that are engraved on molten ground. They swell and thin with the currents in it, which move slowly. */
export function moltenAt(z: number, lat: number, lon: number, seconds: number): number {
  const c = Math.cos(lat) * 3.1;
  const wave = swirl[1](c * Math.cos(lon), c * Math.sin(lon), Math.sin(lat) * 3.1 + seconds * 0.02);
  return clamp(0.26 + 0.42 * wave) * (0.6 + 0.4 * (1 - z));
}

/** How far the currents carry a line off its course, as an angle. */
export function carried(lat: number, lon: number, seconds: number): number {
  const c = Math.cos(lat);
  return (
    0.17 *
    c *
    swirl[0](c * Math.cos(lon) * 2.3, c * Math.sin(lon) * 2.3, Math.sin(lat) * 2.3 + seconds * 0.03)
  );
}
