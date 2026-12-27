import { creature, dinosaur } from './animals.ts';
import { brain, city, polyhedron } from './minds.ts';
import { earth, galaxy, system } from './sky.ts';
import { atom, cell, helix } from './small.ts';
import type { Thing } from './thing.ts';

export { creature, dinosaur } from './animals.ts';
export { type Plates, platesFrom } from './land.ts';
export { polyhedron } from './minds.ts';
export { earth, galaxy, system } from './sky.ts';
export { atom, between, cell } from './small.ts';
export * from './thing.ts';
/** Everything that is solid so far. */
export const things: readonly Thing[] = [
  atom,
  helix,
  galaxy,
  system,
  earth,
  cell,
  creature,
  dinosaur,
  brain,
  city,
  polyhedron,
];
