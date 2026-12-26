import { clamp, ease, mix, type Pen, type Trace, type View } from '@hkp/engine';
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
  /** Folds in its skin behind a front leg and before a hind one, where it bends. */
  readonly folds: Trace;
}

/** How far down a leg each fold is, and how far it goes across. */
const ELBOW = [
  { at: 0.46, long: 0.3 },
  { at: 0.52, long: 0.42 },
  { at: 0.57, long: 0.26 },
];
const KNEE = [
  { at: 0.4, long: 0.2 },
  { at: 0.46, long: 0.34 },
  { at: 0.52, long: 0.24 },
];

/**
 * It walks as elephants do. A hind leg takes its step, then the front leg of the same side, and then those two of the
 * other side.
 */
function walking(leg: Leg, order: number, seconds: number, clawed: number, folded: number): Walking {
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
    folds(to) {
      const hind = order % 2 === 1;
      for (const { at, long } of hind ? KNEE : ELBOW) {
        const i = Math.round(at * (up.length - 1));
        const [behind, before] = [down[i]!, up[up.length - 1 - i]!];
        const [from, over] = hind ? [before, behind] : [behind, before];
        const end: Dot = [mix(from[0], over[0], long * folded), mix(from[1], over[1], long * folded) - 0.012];
        to.moveTo(...from);
        to.quadraticCurveTo((from[0] + end[0]) / 2, from[1] + 0.006, ...end);
      }
    },
  };
}

/** Its eye and its mouth, and from close to a nostril, an eyelid and a light in the eye. */
function face(pen: Pen, nod: (at: Dot) => Dot, near: number): void {
  const eye = Math.max(0.9 / pen.px, 0.012);
  const line = (...[from, bend, to]: readonly [Dot, Dot, Dot]): Trace => {
    const [a, b, c] = [nod(from), nod(bend), nod(to)];
    return (sheet) => {
      sheet.moveTo(...a);
      sheet.quadraticCurveTo(...b, ...c);
    };
  };
  pen.fill(disc(...nod([-0.825, -0.468]), eye));
  pen.ink(line([-0.9, -0.447], [-0.87, -0.4435], [-0.835, mix(-0.44, -0.4425, near)]), { weight: 0.6 });
  if (near === 0) return;
  pen.clear(disc(...nod([-0.829, -0.472]), 0.0034 * near));
  pen.ink(line([-0.846, -0.471], [-0.826, -0.489], [-0.804, -0.468]), { weight: 0.55 * near });
  pen.ink(line([-0.886, -0.474], [-0.882, -0.479], [-0.874, -0.477]), { weight: 0.8 * near });
}

const together =
  (all: readonly Trace[]): Trace =>
  (to) => {
    for (const one of all) one(to);
  };

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const nod = nodding(seconds);
  const clawed = ease(px, 120, 260);
  /** How much one sees of what is only seen from close to. */
  const near = ease(px, 260, 480);
  const [away, by] = [FAR, NEAR].map((legs, side) =>
    legs.map((leg, i) => walking(leg, 2 * side + i, seconds, clawed, near)),
  ) as [Walking[], Walking[]];
  const outline = OUTLINE.map(nod);
  const body: Trace = (to) => flow(to, outline, true);
  const legs = together([...away, ...by].map(({ shape }) => shape));
  const nearLegs = together(by.map(({ shape }) => shape));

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
      for (const { shape, edge } of away) {
        ruled(pen, shape, { angle: 1.2, gap: 0.03, weight: 0.55, strength: 0.85 });
        pen.ink(edge, { weight: 0.95 });
      }
      if (clawed > 0) pen.ink(away[1]!.claws, { weight: 0.6 });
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
    for (const { edge } of by) pen.ink(edge, { weight: 1.05 });
    if (clawed > 0) pen.ink(by[1]!.claws, { weight: 0.6 });

    // the folds are so fine at first that they do not look like specks
    const fine = 0.55 * ease(near, 0, 0.4);
    if (near > 0) for (const { folds } of by) pen.ink(folds, { weight: fine });
    face(pen, nod, near);
  };
  nearer(pen, presence, all, 0.8);
}
