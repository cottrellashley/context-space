import { ease, mix, type Pen, type Sheet, type Trace, type View } from '@hkp/engine';
import { nearer, nth } from '../_shared/coming.ts';
import { type Dot, flow, solid } from '../_shared/marks.ts';
import { ruled } from '../_shared/ruled.ts';
import { frill } from './frill.ts';

/** Half the width of the bell when it is at rest. */
const WIDE = 0.36;
const SCALLOPS = 6;
/** Where each rib is, from -1 at the left edge of the bell to 1 at the right. */
const RIBS = [-0.62, -0.3, 0, 0.3, 0.62];
const ARMS = [-0.06, 0.05];
/** How far an arm reaches to each side where it begins, once it is seen to be a frill and not a line. */
const FRILL = 0.036;

interface Thread {
  readonly x: number;
  readonly long: number;
  /** How far it is ahead of the others in waving. */
  readonly ahead: number;
}
const TENTACLES = Array.from(
  { length: 9 },
  (_, i): Thread => ({
    x: 0.0725 * (i - 4),
    long: 0.42 + 0.17 * Math.sin(2.3 * i + 1),
    ahead: 1.7 * i,
  }),
);
/** Finer ones between those, for which there is room on a large screen. */
const FINER = Array.from(
  { length: 8 },
  (_, i): Thread => ({
    x: 0.0725 * (i - 3.5),
    long: 0.3 + 0.14 * Math.sin(3.1 * i),
    ahead: 1.7 * i + 2.5,
  }),
);

const steps = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => i / n);

/** From the left edge of the bell over the top to the right one, and back along the scallops of its rim. */
const bell =
  (wide: number): Trace =>
  (to) => {
    to.moveTo(-wide, -0.06);
    to.bezierCurveTo(-1.02 * wide, -0.34, -0.55 * wide, -0.5, 0, -0.5);
    to.bezierCurveTo(0.55 * wide, -0.5, 1.02 * wide, -0.34, wide, -0.06);
    for (let i = 1; i <= SCALLOPS; i++) {
      const [middle, end] = [1 - (2 * i - 1) / SCALLOPS, 1 - (2 * i) / SCALLOPS];
      to.quadraticCurveTo(wide * middle, 0.015, wide * end, -0.06);
    }
    to.closePath();
  };

function rib(to: Sheet, where: number, wide: number): void {
  to.moveTo(0.24 * where * wide, -0.485);
  to.quadraticCurveTo(1.35 * where * wide, -0.36, 1.12 * where * wide, -0.05);
}

/** It draws its bell in, again and again, and what hangs from it trails behind. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const wide = WIDE - 0.03 * Math.sin(2.2 * seconds);
  const outline = bell(wide);

  const hanging = ({ x, long, ahead }: Thread, much = 1): Dot[] =>
    steps(24).map((step) => {
      const u = step * much;
      const wave = 0.034 * u * Math.sin(9 * u + ahead - 2.4 * seconds);
      return [(x * wide * (1 - 0.15 * u)) / WIDE + wave, u * long - 0.05];
    });
  const swing = (x: number, u: number): number => x + 0.045 * Math.sin(7 * u + 40 * x - 2 * seconds);
  const arm = (x: number): Dot[] => steps(20).map((u) => [swing(x, u), 0.38 * u - 0.08]);
  const swimming = (): void => {
    const more = ease(px, 220, 440);
    pen.ink(
      (to) => {
        FINER.forEach((thread, i) => {
          const long = nth(more, (i * 3) % FINER.length, FINER.length, 3);
          if (long > 0) flow(to, hanging(thread, long));
        });
      },
      { weight: 0.5 },
    );
    pen.ink(
      (to) => {
        for (const thread of TENTACLES) flow(to, hanging(thread));
      },
      { weight: 0.75 },
    );
    const open = ease(px, 240, 520);
    for (const x of ARMS) {
      if (open > 0) frill(pen, (u) => [swing(x, u), 0.38 * u - 0.08], FRILL * open, 40 * x - 1.6 * seconds);
      pen.ink((to) => flow(to, arm(x)), { weight: mix(1.2, 0.5, open) });
    }
    solid(pen, outline, 'life');
    // a rib ends where the rim is, wherever that has got to
    pen.within(outline, () =>
      pen.ink((to) => RIBS.forEach((where) => void rib(to, where, wide)), { weight: 0.6 }),
    );
    const away: Trace = (to) => {
      rib(to, 0.4, wide);
      to.lineTo(1, 0.1);
      to.lineTo(1, -0.6);
      to.lineTo(0, -0.6);
      to.closePath();
    };
    pen.within(outline, () => ruled(pen, away, { angle: 0.9, gap: 0.036, strength: 0.7 }));
    pen.ink(outline, { weight: 1.1 });
  };
  nearer(pen, presence, swimming, 0, 0.5, 0, 0);
}
