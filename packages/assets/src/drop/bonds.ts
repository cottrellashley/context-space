/**
 * What holds the water together: a hydrogen of one molecule holds on to the oxygen of another as long as that is near
 * and straight ahead. The molecules drift, and so each lets go now and then and finds another to hold.
 */
import { ease } from '@hkp/engine';
import { HYDROGENS, OXYGEN } from '../_shared/water/parts.ts';
import { APART, atoms, crowd, crowdAt } from './crowd.ts';

export interface Bond {
  /** The middle of the hydrogen, and the middle of the oxygen it holds on to. */
  readonly from: readonly [x: number, y: number];
  readonly to: readonly [x: number, y: number];
  /** How well it holds, from 0 to 1. */
  readonly holds: number;
}

/** From the hydrogen to the oxygen, against the usual way from one oxygen to the next: it holds well, and not at all. */
const [CLOSE, FAR] = [0.66, 0.9];
/** How straight ahead the oxygen is: not enough, and quite enough. It is 1 when the three are in one line. */
const [ASKEW, STRAIGHT] = [0.72, 0.93];

/** Everything that holds after so many seconds, if only by a little. */
export function bondsAt(seconds: number): Bond[] {
  const { places, calm } = crowdAt(seconds);
  const [oxygens, still] = [atoms(places, OXYGEN), atoms(calm, OXYGEN)];
  return HYDROGENS.flatMap((atom) => {
    const hydrogens = atoms(places, atom);
    return atoms(calm, atom).flatMap(([x, y], i) => {
      const [ax, ay] = [x - still[i]![0], y - still[i]![1]];
      return crowd()[i]!.near.flatMap((j) => {
        const [dx, dy] = [still[j]![0] - x, still[j]![1] - y];
        const long = Math.hypot(dx, dy);
        const ahead = (dx * ax + dy * ay) / (long * Math.hypot(ax, ay));
        const holds = ease(ahead, ASKEW, STRAIGHT) * (1 - ease(long / APART, CLOSE, FAR));
        return holds > 0 ? [{ from: hydrogens[i]!, to: oxygens[j]!, holds }] : [];
      });
    });
  });
}
