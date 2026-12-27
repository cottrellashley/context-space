import { add, times, type Vec } from '@hkp/solid';
import data from '../data/molecules.json' with { type: 'json' };
import type { Kind } from '../levels/electrons.ts';
import { bound, type Matter, type Placed } from './matter.ts';

/** The long molecules of living things. They run across the page, along x. Lengths are in ångströms. */

type Atoms = readonly (readonly [Kind, number, number, number])[];
type Frame = readonly [Vec, Vec, Vec];
/** A chain of a protein goes round a line. This is one piece of it, and how it comes again. */
interface Round {
  readonly turn: number;
  readonly step: number;
  /** For each of the residues in the piece, its N, C, C and O, and how it stands for what hangs on it. */
  readonly residues: readonly { readonly atoms: Atoms; readonly frame: Frame }[];
}
const side = data.side as unknown as Readonly<Record<string, Atoms>>;
const { coil, strand, triple } = data.helix as unknown as Readonly<
  Record<'coil' | 'strand', { turn: number; step: number; atoms: Atoms; frame: Frame }>
> & { readonly triple: { turn: number; step: number; atoms: Atoms; frame: readonly Frame[] } };
const one = (r: typeof coil): Round => ({ ...r, residues: [{ atoms: r.atoms, frame: r.frame }] });
const COIL = one(coil);
/** In a flat sheet each residue looks the other way than the one before it, by exactly half a turn. */
const STRAND: Round = { ...one(strand), turn: -Math.PI };
const TRIPLE: Round = {
  ...triple,
  residues: triple.frame.map((frame, i) => ({ atoms: triple.atoms.slice(i * 4, i * 4 + 4), frame })),
};

const spun = ([x, y, z]: Vec, a: number): Vec => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [x, y * c - z * s, y * s + z * c];
};
/** One chain, and what hangs on each of its residues. */
interface Chain {
  readonly main: readonly Placed[];
  readonly sides: readonly (readonly Placed[])[];
}
const moved = ({ main, sides }: Chain, to: (at: Vec) => Vec): Chain => {
  const all = (atoms: readonly Placed[]): Placed[] => atoms.map((a) => ({ kind: a.kind, at: to(a.at) }));
  return { main: all(main), sides: sides.map(all) };
};
/** A piece of one chain from one end to the other. A letter stands for one residue. */
function chainOf(round: Round, letters: string, long: number, turned = 0, from = 0): Chain {
  const main: Placed[] = [];
  const sides: Placed[][] = [];
  const n = round.residues.length;
  const many = Math.ceil(long / round.step);
  // the piece that was worked out lies some way from the beginning of its line
  const start = Math.floor(round.residues[0]!.atoms[0]![1] / round.step);
  for (let i = -many; i <= many; i++)
    round.residues.forEach(({ atoms, frame }, k) => {
      const at = (v: Vec): Vec => {
        const p = spun(v, round.turn * (i - start) + turned);
        return [p[0] + round.step * (i - start), p[1], p[2]];
      };
      for (const [kind, x, y, z] of atoms) main.push({ kind, at: at([x, y, z]) });
      const place = (((i * n + k + from) % letters.length) + letters.length) % letters.length;
      const [, cx, cy, cz] = atoms[1]!;
      const own = side[letters[place]!]?.map(([kind, x, y, z]): Placed => {
        const off = add(add(times(frame[0], x), frame[1], y), frame[2], z);
        return { kind, at: at(add([cx, cy, cz], off)) };
      });
      if (own) sides.push(own);
    });
  return { main, sides };
}

/** So near two atoms can come that are not bound to each other. */
const NEAR = 2.9;
/** All atoms of many chains. Where there is no room for what hangs on one of them, only its first carbon is left. */
function fitted(chains: readonly Chain[]): Placed[] {
  const out: Placed[] = [];
  const cells = new Map<number, { readonly at: Vec; readonly of: number }[]>();
  const cell = (v: number): number => Math.floor(v / NEAR) + 512;
  const put = (a: Placed, of: number): void => {
    if (Math.hypot(...a.at) > REACH + 8) return;
    out.push(a);
    const k = (cell(a.at[0]) * 1024 + cell(a.at[1])) * 1024 + cell(a.at[2]);
    const own = cells.get(k);
    if (own) own.push({ at: a.at, of });
    else cells.set(k, [{ at: a.at, of }]);
  };
  const free = ({ at }: Placed, of: number): boolean => {
    const [i, j, l] = at.map(cell) as [number, number, number];
    for (let a = i - 1; a < i + 2; a++)
      for (let b = j - 1; b < j + 2; b++)
        for (let c = l - 1; c < l + 2; c++)
          for (const p of cells.get((a * 1024 + b) * 1024 + c) ?? [])
            if (p.of !== of && Math.hypot(...add(p.at, at, -1)) < NEAR) return false;
    return true;
  };
  chains.forEach((c, n) => {
    for (const a of c.main) put(a, n);
  });
  chains.forEach((c, n) => {
    for (const own of c.sides)
      for (const a of own.every((p) => free(p, n)) ? own : own.slice(0, 1)) put(a, n);
  });
  return out;
}

/** So far on each side of the reader's atom there is something, and so much of what lies nearer to the reader is left out. */
const [REACH, ABOVE] = [38, 3.2];
/** What the reader comes to is the foremost carbon that holds three others, of those that are not far from the middle. */
function matterOf(all: readonly Placed[]): Matter {
  const middle = all.filter((a) => Math.hypot(a.at[0], a.at[1]) < 6);
  const holds = (a: Placed): number =>
    middle.filter((b) => b !== a && Math.hypot(...add(a.at, b.at, -1)) < 1.62).length;
  const first = middle
    .filter((a) => a.kind === 'C' && Math.hypot(a.at[0], a.at[1]) < 4 && holds(a) > 2)
    .reduce((a, b) => (b.at[2] - 0.4 * Math.abs(b.at[0]) > a.at[2] - 0.4 * Math.abs(a.at[0]) ? b : a));
  const round = all
    .map((a) => ({ kind: a.kind, at: add(a.at, first.at, -1) }))
    .map((a) => ({ ...a, far: Math.hypot(...a.at) }))
    .filter((a) => a.far < REACH)
    .sort((a, b) => a.far - b.far);
  const near = round.slice(0, 12);
  return {
    kind: 'C',
    bonds: bound('C', near),
    round: (far) => round.filter((a) => a.far <= far && (a.at[2] < ABOVE || a.far < 2.3)),
  };
}
const kept = new Map<string, Matter>();
const once =
  (name: string, make: () => readonly Placed[]): (() => Matter) =>
  () => {
    let held = kept.get(name);
    if (!held) {
      held = matterOf(make());
      kept.set(name, held);
    }
    return held;
  };
/** Spots in rows, each row between the spots of the one before it, as far as they are seen. The first is the middle one. */
const packed = (apart: number, down = apart * 0.866): readonly (readonly [y: number, z: number])[] => {
  const out: [number, number][] = [];
  for (let k = 0; k * down < REACH; k++)
    for (let i = -Math.ceil(REACH / apart); i <= REACH / apart; i++)
      out.push([(i + (k % 2 ? 0.5 : 0)) * apart, -k * down]);
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
};

/** Each coil is turned a little further than the one before it, and is at another letter, so that all have room. */
const [PHASE, NEXT] = [1.9, 11];
/** Proteins that are wound into coils and lie side by side, as in hair and wool. */
export const coils = (name: string, letters: string): (() => Matter) =>
  once(name, () =>
    fitted(
      packed(9.8).map(([y, z], n) =>
        moved(chainOf(COIL, letters, REACH + 6, n * PHASE, n * NEXT), (p) => add(p, [0, y, z])),
      ),
    ),
  );

/** From one strand of a sheet to the next, how far on the next one is, and from one sheet to the next. */
const [BESIDE, ON, SHEET] = [4.86, 1.82, 10.2];
/** Proteins that are stretched out, side by side in flat sheets, each the other way round than the one beside it. */
export const sheets = (name: string, letters: string): (() => Matter) =>
  once(name, () => {
    const { atoms } = STRAND.residues[0]!;
    // the oxygens reach for the strands beside them, so what hangs on the chain stands up from the sheet and down
    const [, , y, z] = atoms[3]!;
    const flat = -Math.atan2(z, y);
    const out: Chain[] = [];
    for (let k = 0; k * SHEET < REACH; k++)
      for (let i = -Math.ceil(REACH / BESIDE); i <= REACH / BESIDE; i++) {
        const back = i & 1;
        out.push(
          moved(chainOf(STRAND, letters, REACH + 6, flat, i * 7 + k * 5), ([px, py, pz]) => [
            (back ? ON - px : px) + k * 1.7,
            (back ? -py : py) + i * BESIDE + k * 2.4,
            pz - k * SHEET,
          ]),
        );
      }
    return fitted(out);
  });

/** Three chains wound round one another, as in skin, bone and the scales of a fish. */
export const threes = (name: string, letters: string): (() => Matter) =>
  once(name, () => {
    const turn = (TRIPLE.turn - 2 * Math.PI) / 3;
    const strands = [0, 1, 2].map((n) =>
      moved(chainOf(TRIPLE, letters, REACH + 10), (v) =>
        add(spun(v, turn * n), [(TRIPLE.step / 3) * n, 0, 0]),
      ),
    );
    return fitted(
      packed(13.6).flatMap(([y, z], n) =>
        strands.map((s) => moved(s, (v) => add(spun(v, n * 2.2), [(n * 5.3) % 8.6, y, z]))),
      ),
    );
  });

/** Chains of sugar rings, side by side as in a crystal. */
export const sugars = (which: keyof typeof data.chain): (() => Matter) =>
  once(which, () => {
    const { sides, atoms } = data.chain[which] as unknown as {
      sides: readonly [Vec, Vec, Vec];
      atoms: Atoms;
    };
    const [a, b, c] = sides;
    const out: Placed[] = [];
    const n = [a, b, c].map((v) => Math.ceil(REACH / Math.hypot(...v)) + 1) as [number, number, number];
    for (let i = -n[0]; i <= n[0]; i++)
      for (let j = -n[1]; j <= n[1]; j++)
        for (let k = -n[2]; k <= 0; k++)
          for (const [kind, x, y, z] of atoms)
            out.push({ kind, at: add(add(times(a, x + i), b, y + j), c, z + k) });
    return out;
  });
