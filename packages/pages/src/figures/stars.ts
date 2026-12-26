import { LOOKS, surfaceOf } from '@hkp/minimap';
import { aboutX, Engraver } from '@hkp/solid';
import type { Figure } from '../types.ts';

/** The star at each of its stages, from the same drawings as the map. The sizes are not to scale with each other. */
const AGES: readonly (readonly [id: string, age: number, size: number])[] = [
  ['supergiant', 1e6, 1.25],
  ['supergiant', 8.02e6, 1.02],
  ['supergiant', 9e6, 0.96],
  ['supergiant', 1.05e7, 0.96],
];
const PX = 78;
export function stars(): Figure {
  const beside = AGES.map(() => {
    const c = document.createElement('canvas');
    c.className = 'side-star';
    c.setAttribute('aria-hidden', 'true');
    return c;
  });
  // one drawing surface for all of them, since a browser allows only a few
  const sheet = document.createElement('canvas');
  const engraver = Engraver.on(sheet, surfaceOf(false));
  let was: boolean | undefined;
  let sec = 20;
  return {
    beside,
    show({ dark, dt }) {
      if (!engraver) return;
      if (was !== dark) engraver.surface = surfaceOf(dark);
      was = dark;
      sec += dt;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      engraver.begin(PX * AGES.length, PX, dpr, sec);
      AGES.forEach(([id, age, size], i) => {
        engraver.thing(`${id}${i}`, LOOKS[id]!.pieces({ ago: 0, age, sec, px: PX * size }), {
          at: [PX * (i + 0.5), PX / 2, 0],
          px: PX * size,
          turn: aboutX(0.1),
          ink: 1,
        });
      });
      const side = Math.round(PX * dpr);
      beside.forEach((c, i) => {
        if (c.width !== side) [c.width, c.height] = [side, side];
        const g = c.getContext('2d')!;
        g.clearRect(0, 0, side, side);
        g.drawImage(sheet, i * PX * dpr, 0, side, side, 0, 0, side, side);
      });
    },
  };
}
