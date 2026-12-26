import { ease, hills, type Sheet, TAU, type Trace } from '@hkp/engine';

/** How far from round it still is. Only when it is large enough does its own weight pull it into a ball. */
export const uneven = (size: number): number => 0.3 * (1 - ease(size, 0.1, 0.5));

const lumps = hills(63);

/** The outline of a body that is not round yet, about 0, 0. */
export function lumpy(radius: number, much: number, turn: number): Trace {
  return (to: Sheet) => {
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * TAU;
      const [c, s] = [Math.cos(a + turn), Math.sin(a + turn)];
      const far = radius * (1 + much * (0.7 * lumps(c * 1.1, s * 1.1, 3) + 0.4 * lumps(c * 2.7, s * 2.7, 9)));
      if (i === 0) to.moveTo(far * Math.cos(a), far * Math.sin(a));
      else to.lineTo(far * Math.cos(a), far * Math.sin(a));
    }
    to.closePath();
  };
}
