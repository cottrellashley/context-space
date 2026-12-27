import { ball, bead, COPY, type Many, type Piece, type Tint, type Vec } from '@hkp/solid';
import { nearby, pip } from '../levels/build.ts';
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
      const still = nearby(
        `${id}/${kind}`,
        own.map((a) => ({ at: a.at, size: SIZE[kind] })),
      );
      // how each of them trembles: how quickly, and where in that it begins, for each of the three ways
      const swing = Float32Array.from({ length: own.length * 6 }, (_, k) =>
        roll(Math.floor(k / 6), k % 6, seed + 1),
      );
      return { kind, still, swing, moved: still(0).data.slice() };
    });
    let version = 0;
    return (seen) => {
      const { tall, sec } = seen;
      const reach = sight(seen, Math.min(1, tall * 0.4));
      const lively = tall < LIVELY;
      if (lively) version++;
      return [
        ...sets.map(({ kind, still, swing, moved }): Piece => {
          let many: Many = still(reach);
          if (lively) {
            // nothing is ever quite still
            const k = 0.07 * Math.min(1, (LIVELY - tall) / 8);
            for (let i = 0; i < many.count; i++)
              for (let a = 0; a < 3; a++)
                moved[i * COPY + a] =
                  many.data[i * COPY + a]! +
                  k * Math.sin(sec * (3 + 3 * swing[i * 6 + a]!) + 6.3 * swing[i * 6 + a + 3]!);
            many = { key: `${id}/${kind}/moved`, version, data: moved, count: many.count };
          }
          return { shape: tall < 13 ? bead : pip, wash: COLOUR[kind], fine: 0.75, many };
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
