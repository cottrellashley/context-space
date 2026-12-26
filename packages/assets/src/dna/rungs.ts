import { clamp, ease, mix, type Pen, type Trace } from '@hkp/engine';
import { APART, on, RADIUS, TURNS } from './shape.ts';

/**
 * The order of the rungs, read from the top down. It is a real one. It stands, give or take a letter or two, in a gene
 * that nearly everything alive has, bacteria as well as us: the one for the smaller half of the ribosome.
 */
const ORDER = 'CCAGCAGCCGCGGTAA';
/** What each goes with, so that one strand says what the other is. */
const PAIRS: Readonly<Record<string, string>> = { A: 'T', T: 'A', G: 'C', C: 'G' };
/** These have two rings and reach further than the others, which have one. A long one always goes with a short one. */
const LONG = 'AG';
/** There are ten and a half to a turn. */
const RUNGS = [...ORDER].map((base, i) => ({ along: 0.04 + i / (10.5 * TURNS), base }));
/** How long a rung is when it is seen from the side, and how thick. */
const WHOLE = 2 * RADIUS * Math.sin(APART / 2);
const THICK = 0.028;

/** They reach across as the strands go by. Close to, each is seen to be two that meet, and then which two. */
export function rungs(pen: Pen, turn: number, written: number, open: number): void {
  const named = ease(pen.px, 470, 570);
  for (const { along, base } of RUNGS) {
    const grown = clamp((written - along) / 0.1);
    const [[x, y], [end]] = [on(along, turn), on(along, turn + APART)];
    const across = (u: number): number => mix(x, end, Math.min(u, grown));
    const meet = LONG.includes(base) ? 0.57 : 0.43;
    const halves = [
      { from: 0.04 * open, to: meet - 0.025 * open, name: base },
      { from: meet + 0.025 * open, to: 1 - 0.04 * open, name: PAIRS[base]! },
    ];
    for (const { from, to, name } of halves) {
      if (from >= grown) continue;
      const [start, stop] = [across(from), across(to)];
      const half: Trace = (sheet) => sheet.rect(start, y - (THICK * open) / 2, stop - start, THICK * open);
      if (open > 0) pen.clear(half);
      pen.ink(half, { weight: 0.7 });
      if (named === 0 || grown < to) continue;
      pen.at({ x: (start + stop) / 2, y, size: 1 }, () =>
        // it is seen from the side, as the rung is
        pen.stretch(Math.abs(end - x) / WHOLE, 1, () =>
          pen.letters(name, 0, 0, { size: 0.024 * named, face: 'body' }),
        ),
      );
    }
  }
}
