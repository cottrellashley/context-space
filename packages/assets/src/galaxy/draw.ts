import { clamp, ease, once, type Pen, seeded, TAU, type View } from '@hkp/engine';
import { past, slow } from '../_shared/coming.ts';

/** How far the arms reach, from the middle. */
const REACH = 0.68;
/** We see it at a slant, so it is less than half as tall as it is wide. */
const SLANT = 0.44;
/** The bright middle: half its width, and half its height. */
const CORE = [0.062, 0.04] as const;

/** So many stars are in the arms, so many are anywhere, and so many are close about the middle. */
const [ARMS, FIELD, BULGE] = [620, 230, 170];
const FEW = ARMS + FIELD + BULGE;
/** A large one has up to so many times as many, and finer. */
const MOST = 6;

/** It winds itself out from the middle. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const grown = slow(presence);
  const reach = REACH * (0.1 + 0.9 * grown);
  const turn = seconds * 0.1 - 2.6 * (1 - grown);
  const times = clamp((px / 150) ** 1.3, 1, MOST);
  const usual = Math.max(0.42 / px, 1 / 104 / times ** 0.7);
  // a small one has fewer, or it would be a smudge
  const room = ease(px, 56, 92);

  pen.at({ x: 0, y: 0, size: 1, turn: -0.4 }, () => {
    pen.fill((to) => {
      for (const { out, angle, size, comes } of stars().slice(0, Math.round(FEW * times))) {
        if (comes > presence * 1.25) continue;
        const there = Math.round(comes * FEW) % 5 > 2 && size < 1.4 ? room : 1;
        if (there === 0) continue;
        const x = Math.cos(angle - turn) * out * reach;
        const y = Math.sin(angle - turn) * out * reach * SLANT;
        to.moveTo(x + size * usual * there, y);
        to.arc(x, y, size * usual * there, 0, TAU);
      }
      const middle = past(clamp(presence * 2)) / times ** 0.35;
      to.moveTo(CORE[0] * middle, 0);
      to.ellipse(0, 0, CORE[0] * middle, CORE[1] * middle, 0, 0, TAU);
    });
  });
}

interface Star {
  /** From 0 in the middle to 1 at the end of an arm. */
  readonly out: number;
  readonly angle: number;
  /** 1 is a usual star. */
  readonly size: number;
  /** When it comes while the whole comes about, from 0 to 1. The arms are first. */
  readonly comes: number;
}

/** The few that are always drawn, and after them the others, of every kind in the same shares. */
const stars = once((): Star[] => {
  const random = seeded(17);
  /** From -1 to 1, and more often near 0. */
  const near = (): number => (random() + random() + random() - 1.5) / 1.5;
  const star = (i: number): Star => {
    const comes = i / FEW;
    if (i < ARMS) {
      const along = random() ** 0.62;
      const out = 0.1 + 0.9 * along;
      // an arm turns through the same angle each time it gets so many times farther out
      const angle = Math.log(out / 0.1) * 1.95 + (i % 2) * Math.PI + near() * (0.62 - 0.22 * along);
      return {
        comes,
        angle,
        out: out * (1 + near() * 0.05),
        size: random() < 0.07 ? 1.5 : 0.7 + random() * 0.45,
      };
    }
    if (i < ARMS + FIELD) {
      return { comes, out: random() ** 0.75 * 0.98, angle: random() * TAU, size: 0.5 + random() * 0.25 };
    }
    return { comes, out: Math.abs(near()) * 0.17, angle: random() * TAU, size: 0.85 };
  };
  const few = Array.from({ length: FEW }, (_, i) => star(i));
  const others = Array.from({ length: FEW * (MOST - 1) }, () => star(Math.floor(random() * FEW)));
  return [...few, ...others];
});
