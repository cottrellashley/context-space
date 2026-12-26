/** A proton or a neutron: a ball while it is small, and as the reader goes in a hollow with three quarks in it. */
import { ease, easeLog, mix, type Pen, TAU, type Tone, type Trace } from '@hkp/engine';
import { disc } from '../marks.ts';
import { tint } from '../tint.ts';

export type Kind = 'proton' | 'neutron';

/** The colour of each, and whether it is charged and so has a plus sign. */
const KINDS: { readonly [kind in Kind]: { readonly tone: Tone; readonly plus: boolean } } = {
  proton: { tone: 'ochre', plus: true },
  neutron: { tone: 'matter', plus: false },
};

/** What the drawing is told, out of the view of the asset it is for. */
export interface Look {
  /** How far it has turned from a ball into a hollow, from 0 to 1. */
  readonly inside: number;
  readonly seconds: number;
  readonly turn: number;
  readonly presence: number;
  /** How heavy its lines are against those of the drawing it is in, if it is drawn there. */
  readonly line?: number;
}

/** A line lighter than this would be grey, and not a line. */
const FINEST = 0.24;

export function drawNucleon(pen: Pen, kind: Kind, look: Look): void {
  const { tone, plus } = KINDS[kind];
  const { inside, seconds, turn, presence, line = 1 } = look;
  const { px } = pen;
  const wide = 0.5 * presence;
  // It trembles as long as it is small, to the side it is turned to, and all of a nucleus are turned another way.
  const loose = 0.035 * (1 - ease(px, 90, 160));
  const at = { x: loose * Math.sin(4.1 * seconds), y: loose * Math.sin(5.3 * seconds + 1), size: 1 };
  pen.at({ ...at, turn: -turn }, () => {
    const lit = ease(px, 5, 10);
    if (lit < 1) speck(pen, tone, wide, lit);
    else shell(pen, tone, wide, inside);
    // its outline comes apart into dots, because it has no edge that anybody could touch
    const apart = ease(inside, 0.1, 1);
    const dash = apart > 0 && { dash: [mix(7, 0.05, apart), 3.6 * apart] };
    pen.ink(disc(0, 0, wide), { ...dash, weight: line * mix(1, 0.9, apart) * ease(px, 5, 8) });
    // what makes it look hard goes, each line getting finer until it is as fine as a line can be
    const hard = 1 - ease(inside, 0.05, 0.5);
    if (hard <= FINEST) return;
    shade(pen, wide, hard, line);
    if (plus && px > 14) sign(pen, 0.13 * presence * ease(px, 14, 24), hard * line);
  });
}

/** While it is a speck it is solid, whichever of the two it is. Then the light comes over it, from the left and above. */
function speck(pen: Pen, tone: Tone, wide: number, lit: number): void {
  pen.fill(disc(0, 0, wide), 'ochre');
  const light = tint(0, 0, wide, -1.53 * wide * (1 - lit));
  pen.clear(light);
  pen.wash(light, tone, { shift: 0 });
}

/**
 * Its colour. It covers what is behind it, as a ball does. Later there is a hole in the middle, and that grows until
 * there is nothing left but the outline, so that the reader sees through it to whatever is there.
 */
function shell(pen: Pen, tone: Tone, wide: number, inside: number): void {
  const hole = 0.75 * easeLog(pen.px, 620, 2600);
  if (hole >= wide) return;
  if (hole > 0) {
    const ring: Trace = (to) => {
      disc(0, 0, wide)(to);
      to.moveTo(hole, 0);
      to.arc(0, 0, hole, 0, TAU, true);
    };
    pen.clear(ring);
    pen.wash(ring, tone, { shift: 0 });
    return;
  }
  pen.clear(disc(0, 0, wide));
  pen.wash(tint(0, 0, wide, 0.024 * (1 - ease(inside, 0.6, 1))), tone, { shift: 0 });
}

/** The side that is away from the light, in lines that follow the edge. */
function shade(pen: Pen, wide: number, much: number, line: number): void {
  const gap = Math.max(0.042, 3 / pen.px);
  for (let k = 1; k * gap < 0.24; k++) {
    const half = 1.35 - 4.2 * k * gap;
    const radius = wide - k * gap;
    if (half <= 0 || radius <= 0) return;
    const points: number[] = [];
    for (let i = 0; i <= 24; i++) {
      const angle = TAU / 8 + mix(-half, half, i / 24);
      points.push(radius * Math.cos(angle), radius * Math.sin(angle));
    }
    const weight = much * mix(0.95, 0.4, (k * gap) / 0.24);
    pen.swell(points, (i) => {
      const heavy = weight * (1 - ease(Math.abs(i / 12 - 1), 0.2, 1));
      return heavy < FINEST / 2 ? 0 : heavy * line;
    });
  }
}

function sign(pen: Pen, arm: number, weight: number): void {
  const cross: Trace = (to) => {
    to.moveTo(-arm, 0);
    to.lineTo(arm, 0);
    to.moveTo(0, -arm);
    to.lineTo(0, arm);
  };
  pen.ink(cross, { weight });
}
