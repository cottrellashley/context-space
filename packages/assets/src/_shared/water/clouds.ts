/** What is known of the electrons in the two atoms that water is made of. */
import { cloudOf } from './electrons.ts';
import { HYDROGEN_BALL, HYDROGEN_WIDE, OXYGEN_BALL, OXYGEN_WIDE } from './parts.ts';

export const OXYGEN_CLOUD = cloudOf(
  [
    { electrons: 2, shell: 1, held: 7.6579 },
    { electrons: 2, shell: 2, held: 2.2458 },
    { electrons: 4, shell: 2, held: 2.2266 },
  ],
  { wide: OXYGEN_WIDE, ball: OXYGEN_BALL },
);

export const HYDROGEN_CLOUD = cloudOf([{ electrons: 1, shell: 1, held: 1 }], {
  wide: HYDROGEN_WIDE,
  ball: HYDROGEN_BALL,
});
