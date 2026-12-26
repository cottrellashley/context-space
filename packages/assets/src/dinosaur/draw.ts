import { clamp, ease, type Pen, type Trace, type View } from '@hkp/engine';
import { nearer } from '../_shared/coming.ts';
import { curve } from '../_shared/curve.ts';
import { type Dot, disc, flow, poly } from '../_shared/marks.ts';
import { ruled } from '../_shared/ruled.ts';
import { back, FAR, FLANK, front, type Leg, NEAR, OUTLINE, type Step, THROAT, UNDERSIDE } from './shape.ts';

/** Its head goes a little up and down as it walks, and its neck with it. */
const nodding = (seconds: number) => {
  const nod = 0.014 * Math.sin(0.9 * seconds);
  return ([x, y]: Dot): Dot => [x, y + nod * clamp((-0.47 - x) / 0.28)];
};

interface Walking {
  readonly shape: Trace;
  /** Its lines, from where they come out of the body. */
  readonly edge: Trace;
  readonly claws: Trace;
}

/**
 * It walks as elephants do. A hind leg takes its step, then the front leg of the same side, and then those two of the
 * other side.
 */
function walking(leg: Leg, order: number, seconds: number, clawed: number): Walking {
  const turn = 1.5 * seconds + 1.7 * order;
  const step: Step = [0.045 * Math.sin(turn), 0.014 * Math.max(0, -Math.cos(turn))];
  const [up, down] = [curve(front(leg, step)), curve(back(leg, step))];
  const [toe, sole] = up[0]!;
  return {
    shape: (to) => poly(to, [...up, ...down]),
    edge(to) {
      const lines = [...down.filter(([, y]) => y >= leg.out[1]), ...up.filter(([, y]) => y >= leg.out[0])];
      poly(to, lines, false);
    },
    claws(to) {
      for (const from of [0.004, 0.028, 0.052]) {
        to.moveTo(toe + from, sole);
        to.quadraticCurveTo(toe + from + 0.004, sole - 0.05 * clawed, toe + from + 0.022, sole);
      }
    },
  };
}

const together =
  (all: readonly Trace[]): Trace =>
  (to) => {
    for (const one of all) one(to);
  };

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const nod = nodding(seconds);
  const clawed = ease(px, 120, 260);
  const [far, near] = [FAR, NEAR].map((legs, side) =>
    legs.map((leg, i) => walking(leg, 2 * side + i, seconds, clawed)),
  ) as [Walking[], Walking[]];
  const outline = OUTLINE.map(nod);
  const body: Trace = (to) => flow(to, outline, true);
  const legs = together([...far, ...near].map(({ shape }) => shape));
  const nearLegs = together(near.map(({ shape }) => shape));

  // one wash for all of it, out of register on the body only, for its legs are too thin for that
  const whole = together([body, legs]);
  const washed: Trace = (to) => {
    flow(
      to,
      outline.map(([x, y]): Dot => [x + 0.035, y + 0.03]),
      true,
    );
    legs(to);
  };

  const all = (): void => {
    pen.clear(whole);
    pen.within(whole, () => pen.wash(washed, 'life', { shift: 0 }));

    const behind = (): void => {
      for (const { shape, edge } of far) {
        ruled(pen, shape, { angle: 1.2, gap: 0.03, weight: 0.55, strength: 0.85 });
        pen.ink(edge, { weight: 0.95 });
      }
      if (clawed > 0) pen.ink(far[1]!.claws, { weight: 0.6 });
    };
    pen.within(nearLegs, () => pen.within(body, behind, 'outside'), 'outside');

    const trunk = (): void => {
      pen.within(body, () => {
        ruled(pen, (to) => poly(to, UNDERSIDE), { angle: 1, gap: 0.032, weight: 0.55, strength: 0.8 });
        ruled(pen, (to) => poly(to, THROAT), { angle: -0.4, gap: 0.032, weight: 0.55, strength: 0.8 });
        ruled(pen, (to) => flow(to, FLANK, true), { angle: 0.25, gap: 0.05, weight: 0.4, strength: 0.6 });
      });
      pen.ink(body, { weight: 1.15 });
    };
    pen.within(nearLegs, trunk, 'outside');

    pen.within(nearLegs, () =>
      ruled(pen, (to) => to.rect(-1, 0.22, 2, 1), { angle: 1.2, gap: 0.058, weight: 0.5, strength: 0.5 }),
    );
    for (const { edge } of near) pen.ink(edge, { weight: 1.05 });
    if (clawed > 0) pen.ink(near[1]!.claws, { weight: 0.6 });

    pen.fill(disc(...nod([-0.825, -0.468]), Math.max(0.9 / pen.px, 0.012)));
    pen.ink(
      (to) => {
        to.moveTo(...nod([-0.9, -0.447]));
        to.lineTo(...nod([-0.835, -0.44]));
      },
      { weight: 0.6 },
    );
  };
  nearer(pen, presence, all, 0.8);
}
