import { type Pen, TAU, type View } from '@hkp/engine';
import type { pendulum } from './facts.ts';

export function draw(pen: Pen, { seconds, presence }: View<typeof pendulum.values>): void {
  const angle = 0.5 * Math.cos(seconds * 3.1) * presence;
  const x = 0.7 * Math.sin(angle);
  const y = -0.45 + 0.7 * Math.cos(angle);
  pen.ink((to) => {
    to.moveTo(0, -0.45);
    to.lineTo(x, y);
  });
  pen.fill((to) => to.arc(x, y, 0.06, 0, TAU));
}
