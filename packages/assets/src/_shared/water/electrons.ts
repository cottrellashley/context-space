/**
 * The cloud of electrons round a nucleus, laid down in dots. A dot is a place where an electron might be found, so
 * there are many where it is found often. The dots come and go, one at a time, and the cloud stays.
 */
import { clamp, ease, mix, once, type Pen, seeded, TAU } from '@hkp/engine';

/** Electrons that share a shell: how many, the number of the shell, and how closely the nucleus holds them. */
export interface Shell {
  readonly electrons: number;
  readonly shell: 1 | 2;
  /** Slater's exponent, for lengths in units of `BOHR`. */
  readonly held: number;
}

/** How far from the nucleus of a hydrogen atom its electron is most often found, in metres. */
export const BOHR = 5.29177e-11;
/** Further out than this there is hardly an electron to be found, and a drawing has to end somewhere. In metres. */
export const EDGE = 1.62e-10;

export interface Cloud {
  readonly shells: readonly Shell[];
  readonly electrons: number;
  /** How wide the atom is taken to be, in metres. Its drawing is as wide as one unit. */
  readonly wide: number;
  /** The radius of the hard ball that it is drawn as while it is small, in units. */
  readonly ball: number;
  /** How far out the i-th of `STEPS` equal shares of the electrons lies, in units, as it is seen from one side. */
  readonly reach: () => Float64Array;
}
const STEPS = 512;

/** The electrons of an atom that nothing else is near to, as seen from one side. */
export function cloudOf(shells: readonly Shell[], { wide, ball }: Pick<Cloud, 'wide' | 'ball'>): Cloud {
  const electrons = shells.reduce((sum, { electrons }) => sum + electrons, 0);
  const reach = once(() => {
    const parts = 180;
    // close together near the nucleus, where the inner electrons are
    const radius = (i: number): number => (EDGE / BOHR) * (i / parts) ** 2;
    const share = Array.from({ length: parts }, (_, i) => {
      const [r, across] = [radius(i + 0.5), radius(i + 1) - radius(i)];
      return shells.reduce((sum, { electrons, shell, held }) => {
        const all = [2, 24][shell - 1]! / (2 * held) ** (2 * shell + 1);
        return sum + (electrons * r ** (2 * shell) * Math.exp(-2 * held * r) * across) / all;
      }, 0);
    });
    /** How many of them are seen within a distance of the nucleus, wherever they are in front of it or behind it. */
    const within = Array.from({ length: parts + 1 }, (_, j) => {
      const near = radius(j);
      return share.reduce((sum, much, i) => {
        const r = radius(i + 0.5);
        return sum + much * (near >= r ? 1 : 1 - Math.sqrt(1 - (near / r) ** 2));
      }, 0);
    });
    const table = new Float64Array(STEPS + 1);
    for (let i = 0, j = 1; i <= STEPS; i++) {
      const wanted = (within[parts]! * i) / STEPS;
      while (j < parts && within[j]! < wanted) j++;
      const [low, high] = [within[j - 1]!, within[j]!];
      const r = mix(radius(j - 1), radius(j), clamp((wanted - low) / (high - low || 1)));
      table[i] = (r * BOHR) / wide;
    }
    return table;
  });
  return { shells, electrons, wide, ball, reach };
}

/** Two numbers that fill a square more evenly than chance would, however many are taken, and from wherever on. */
const [ACROSS, ROUND] = [0.7548776662466927, 0.5698402909980532];
/** And how far each dot is off from there, so that they lie as a hand would put them down, and not in rows. */
const OFF = once(() => {
  const chance = seeded(16);
  return Float64Array.from({ length: 1998 }, () => chance() - 0.5);
});
/** So many dots come in a second for every electron. */
const COME = 14;
/** The most dots there are for one electron. */
const MOST = 300;

export interface Dots {
  readonly seconds: number;
  /** How far it has left that ball. At 0 every dot is on the edge of it, and they are its outline. */
  readonly much: number;
  readonly presence: number;
  /** Nearer to the middle than this there are none, because something else is drawn there. In units. */
  readonly from?: number;
}

/** The largest dot there is, from its middle to its edge, in pixels, and into how many sizes they are sorted. */
const LARGEST = 0.74;
const SIZES = 4;

/** Lay a cloud down round 0, 0, for a drawing as wide as the atom. */
export function drawCloud(pen: Pen, cloud: Cloud, { seconds, much, presence, from = 0 }: Dots): void {
  const [reach, off] = [cloud.reach(), OFF()];
  // the tone stays the same as the atom grows, until there are enough dots, and from then on they thin out
  const scale = (pen.px / cloud.wide) * 1e-10;
  const count = cloud.electrons * Math.min(MOST, 0.016 * scale * scale) * presence;
  const first = seconds * COME * cloud.electrons;
  const apart = 1 / Math.sqrt(count);
  const largest = LARGEST / pen.px;
  // they come out of the outline: as long as nothing has left it there is only the line
  const lined = largest * ease(much, 0, 0.15);
  const sorted: number[][] = Array.from({ length: SIZES }, () => []);
  for (let k = Math.ceil(first); k < first + count; k++) {
    const share = (((k * ACROSS) % 1) + (off[k % 999]! + 0.5) * apart) % 1;
    const step = Math.floor(share * STEPS);
    const far = reach[step]!;
    if (far < from) continue;
    // near the nucleus they are smaller, so that however close they lie each of them can be seen
    const own = Math.sqrt((reach[step + 1]! ** 2 - far * far) * Math.PI * STEPS) * apart;
    const age = (k - first) / count;
    const grown = Math.sqrt(Math.min(1, 6 * age, 6 * (1 - age)));
    const radius = mix(lined, Math.min(largest, 0.4 * own), much) * grown;
    // those that go furthest in are the first to leave the outline, so that it is never an empty ring
    const out = mix(cloud.ball * presence, far, ease(much, 0.35 * share, 0.65 + 0.35 * share));
    const angle = (k * ROUND + off[999 + (k % 999)]! * apart) * TAU;
    sorted[Math.ceil((radius / largest) * SIZES) - 1]?.push(out * Math.cos(angle), out * Math.sin(angle));
  }
  sorted.forEach((points, i) => {
    pen.dots(points, (largest * (i + 1)) / SIZES);
  });
}
