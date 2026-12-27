import { ball, bead, type Many, type Piece, type Tint, type Vec } from '@hkp/solid';
import { many, pip } from '../levels/build.ts';
import { roll } from '../levels/chance.ts';
import type { Kind } from '../levels/electrons.ts';
import type { Form } from './form.ts';
import type { Matter } from './matter.ts';
import { sight } from './tiles.ts';

/** How large the ball of each atom is drawn, in ångströms: two that are bound just touch. */
export const SIZE: Readonly<Record<Kind, number>> = {
  H: 0.36,
  C: 0.77,
  N: 0.72,
  O: 0.7,
  Na: 1.3,
  Mg: 1.2,
  Al: 1.12,
  Si: 0.98,
  P: 1.0,
  S: 1.02,
  Cl: 1.45,
  K: 1.6,
  Ca: 1.45,
  Fe: 1.2,
};
/** An atom has no colour. These are only for telling one from another. */
export const COLOUR: Readonly<Record<Kind, Tint>> = {
  H: ['paper', 'ice', 0.6],
  C: ['paper', 'ink', 0.32],
  N: 'sea',
  O: 'hot',
  Na: ['mind', 'paper', 0.2],
  Mg: ['life', 'ink', 0.18],
  Al: ['matter', 'sea', 0.5],
  Si: 'ochre',
  P: 'warm',
  S: ['ochre', 'paper', 0.25],
  Cl: 'life',
  K: 'mind',
  Ca: ['life', 'paper', 0.35],
  Fe: ['hot', 'ink', 0.38],
};
/** They are drawn as far as so many ångströms, and tremble when the page is no taller than so many. */
const [FAR, LIVELY] = [34, 20];

/** Atoms as balls that touch. From close by they go, and the clouds of their electrons are left. */
export const atomsOf =
  (matter: Matter): Form =>
  ({ id, seed }) => {
    const all = matter.round(FAR);
    const kinds = [...new Set(all.map((a) => a.kind))];
    const sets = kinds.map((kind) => {
      const own = all.filter((a, i) => i && a.kind === kind);
      return {
        kind,
        far: own.map((a) => Math.hypot(...a.at)),
        at: own.map((a) => a.at),
        still: many(
          `${id}/${kind}`,
          own.map((a) => ({ at: a.at, size: SIZE[kind] })),
        ),
        moved: new Float32Array(own.length * 8),
      };
    });
    let version = 0;
    return (seen) => {
      const { tall, sec } = seen;
      const reach = sight(seen, tall * 0.4);
      const lively = tall < LIVELY;
      if (lively) version++;
      return [
        ...sets.map((s, n): Piece => {
          const beyond = s.far.findIndex((r) => r > reach);
          const count = beyond < 0 ? s.far.length : beyond;
          let which: Many = { ...s.still, count };
          if (lively) {
            // nothing is ever quite still
            const k = 0.07 * Math.min(1, (LIVELY - tall) / 8);
            for (let i = 0; i < count; i++) {
              const p = s.at[i]!;
              const w = (a: number): number =>
                k * Math.sin(sec * (3 + 3 * roll(i, a, seed + n)) + 6.3 * roll(i, a + 3, seed + n));
              s.moved.set([p[0] + w(0), p[1] + w(1), p[2] + w(2), SIZE[s.kind], 0, 0, 0, 1], i * 8);
            }
            which = { key: `${id}/${s.kind}/moved`, version, data: s.moved, count };
          }
          return { shape: tall < 13 ? bead : pip, wash: COLOUR[s.kind], fine: 0.75, many: which };
        }),
        { shape: ball, size: SIZE[matter.kind], wash: COLOUR[matter.kind] },
      ];
    };
  };
/** Where the atoms round the reader's own are, for the clouds of their electrons. */
export const othersOf = (matter: Matter) => (): (() => readonly Vec[]) => {
  const still = matter.form ? undefined : matter.round(6).map((a) => a.at);
  return () => still ?? matter.round(6).map((a) => a.at);
};
