/**
 * Where everything in a molecule of water is: its atoms, the nucleus of an atom, and the quarks of a proton or a
 * neutron. The drop draws hundreds of molecules, the molecule draws one, and the atoms draw themselves. They have to be
 * alike to the last line, so they all take their places from here.
 */
import { type Placement, TAU } from '@hkp/engine';

// ------------------------------------------------------------------------------------------------------- the molecule

/** In metres, from the top of the oxygen to the bottom of the hydrogens, as far as their clouds reach. */
export const TALL = 3.2e-10;
/** How far the middle of a hydrogen is from the middle of the oxygen, in metres, and the angle between the two. */
export const BOND = 0.957e-10;
export const ANGLE = (104.5 * Math.PI) / 180;
/**
 * How wide the atoms are, in metres. An atom has no edge, so it has to be said what is meant. For oxygen it is how wide it
 * is where it holds on to another atom. For hydrogen it is twice the distance at which its electron is most often found.
 */
export const OXYGEN_WIDE = 1.32e-10;
export const HYDROGEN_WIDE = 1.06e-10;
/** The radius of the balls that they are drawn as while they are small, in their own units. It is that of a bond. */
export const OXYGEN_BALL = 0.66e-10 / OXYGEN_WIDE;
export const HYDROGEN_BALL = 0.31e-10 / HYDROGEN_WIDE;

/** The clouds reach 1.52 above the middle of the oxygen and 1.1 below those of the hydrogens, in units of 1e-10 m. */
const [ABOVE, BELOW] = [1.52e-10, 1.1e-10];
const down = BOND * Math.cos(ANGLE / 2);
const across = BOND * Math.sin(ANGLE / 2);
const middle = (ABOVE - down - BELOW) / 2;

/** Where the atoms are in the molecule. */
export const OXYGEN: Placement = { x: 0, y: middle / TALL, size: OXYGEN_WIDE / TALL };
export const HYDROGENS: readonly [Placement, Placement] = [
  { x: -across / TALL, y: (middle + down) / TALL, size: HYDROGEN_WIDE / TALL },
  { x: across / TALL, y: (middle + down) / TALL, size: HYDROGEN_WIDE / TALL },
];
/** The height of the molecule, in pixels, from which on its atoms draw themselves. Until then it draws them as they do. */
export const ATOMS_FROM = 110;

// ----------------------------------------------------------------------------------------------------------- the atoms

/** The nucleus in an atom. In truth it is a thousand times smaller than this, and more. */
export const NUCLEUS: Placement = { x: 0, y: 0, size: 0.02 };
/** The height of the atom from which on its nucleus draws itself, just as the atom did until then. */
export const NUCLEUS_FROM = 250;

// ---------------------------------------------------------------------------------------------- the proton and the neutron

/** How far each quark is from the middle, and how large the room round it is. It is itself a point in that room. */
const [OUT, ROOM] = [0.245, 0.2];

/** `way` is its side of the middle, as a share of the way round. It is turned so that the middle lies to its right. */
const quark = (way: number): Placement => ({
  x: OUT * Math.cos(way * TAU),
  y: OUT * Math.sin(way * TAU),
  size: ROOM,
  turn: (way + 0.5) * TAU,
});
/**
 * Three corners, a little uneven, because evenly spread they would look like a badge. In truth they are nowhere in
 * particular and never at rest. What moves in the drawing is what holds them.
 */
export const QUARKS = [quark(-0.27), quark(0.08), quark(0.4)] as const;
/** The middle, where what holds them comes together, as far from a quark as this in its own units. */
export const MIDDLE = OUT / ROOM;
/** The heights of the proton between which they come into view. */
export const QUARKS_OPEN = [190, 280] as const;
