import { ease, mix, type Pen, type Sheet, TAU, type Trace, type View } from '@hkp/engine';
import { about, nth, slow } from '../_shared/coming.ts';
import { curve } from '../_shared/curve.ts';
import { between, flow, poly, solid } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';
import { ruled } from '../_shared/ruled.ts';
import type { brain } from './facts.ts';
import { fromTheShade, slope, slopes } from './relief.ts';
import { CENTRAL, CEREBELLUM, FOLDS, OUTLINE, STEM, SYLVIAN } from './shape.ts';

/** In the order they come in, which is all over the brain and not from one end of it to the other. */
const LINES = FOLDS.map((_, i) => curve(FOLDS[(i * 11) % FOLDS.length]!));
const SLOPES = fromTheShade([...FOLDS, SYLVIAN, CENTRAL].map((fold) => slope(curve(fold))));
/** Something is always running along a few of the folds. When it comes to the end of one it goes on along another. */
const RUNNING = 4;

const ink = 'mind';
const stem: Trace = (to) => flow(to, STEM, true);
const cerebellum = oval(CEREBELLUM.x, CEREBELLUM.y, CEREBELLUM.rx, CEREBELLUM.ry, CEREBELLUM.turn);
const outline: Trace = (to) => flow(to, OUTLINE);

/** All of it but the side that the light falls on. */
const underside =
  (deep: number): Trace =>
  (to) => {
    const lit = mix(1.4, 1, deep);
    to.rect(-1, -1, 2, 2);
    to.moveTo(0.59 * lit - 0.05, -0.12);
    to.ellipse(-0.05, -0.12, 0.59 * lit, 0.375 * lit, 0, 0, TAU, true);
  };

function stemAndCerebellum(pen: Pen): void {
  solid(pen, stem, 'mind');
  ruled(pen, stem, { angle: 1.3, gap: 0.036, weight: 0.55, ink, strength: 0.7 });
  pen.ink(stem, { ink });
  solid(pen, cerebellum, 'mind');
  ruled(pen, cerebellum, { angle: -0.12, gap: 0.03, weight: 0.55, ink, strength: 0.9 });
  pen.ink(cerebellum, { ink });
}

/** Close to, the folds are seen to be deep, and the whole to be round. */
function relief(pen: Pen, deep: number): void {
  if (deep === 0) return;
  const lines = { angle: 0.95, gap: 0.0125, weight: 0.5, ink } as const;
  pen.within(outline, () => {
    pen.hatch((to) => slopes(to, SLOPES, deep), lines);
    pen.hatch(underside(deep), lines);
  });
}

/** It folds in on itself as it comes about. When it is very small there is room for only some of the folds. */
function folds(pen: Pen, px: number, presence: number): void {
  const much = ease(presence, 0.3, 1) * mix(0.4, 1, ease(px, 16, 48));
  const drawn = (to: Sheet): void => {
    LINES.forEach((line, i) => {
      poly(to, between(line, 0, nth(much, i, LINES.length, 6)), false);
    });
  };
  pen.ink(drawn, { weight: 0.82, ink });
}

function running(pen: Pen, seconds: number, presence: number): void {
  const long = 0.6 * ease(presence, 0.9, 1);
  const lit = (to: Sheet): void => {
    for (let i = 0; i < RUNNING; i++) {
      const time = 0.62 * seconds + 0.27 * i;
      const line = LINES[(23 * Math.floor(time) + 8 * i) % LINES.length]!;
      const head = 1.6 * (time % 1);
      poly(to, between(line, head - long, head), false);
    }
  };
  pen.ink(lit, { weight: 1.9, ink });
}

/** It was longer and flatter once: pressed down on the place where the stem comes in. */
function pressed(pen: Pen, round: number, all: () => void): void {
  if (round === 1) {
    all();
    return;
  }
  const y = 0.16;
  pen.at({ x: 0, y, size: 1 }, () =>
    pen.stretch(mix(1.03, 1, round), mix(0.89, 1, round), () => pen.at({ x: 0, y: -y, size: 1 }, all)),
  );
}

export function draw(pen: Pen, view: View<typeof brain.values>): void {
  const all = (): void => {
    stemAndCerebellum(pen);
    solid(pen, outline, 'mind', 0.03);
    relief(pen, ease(view.px, 240, 480) * ease(view.presence, 0.8, 1));
    folds(pen, view.px, view.presence);
    running(pen, view.seconds, view.presence);
    pen.ink((to) => flow(to, SYLVIAN), { weight: 1.3, ink });
    pen.ink((to) => flow(to, CENTRAL), { ink });
    pen.ink(outline, { weight: 1.25, ink });
  };
  about(pen, 0, 0, slow(view.presence), () => pressed(pen, view.now.round, all));
}
