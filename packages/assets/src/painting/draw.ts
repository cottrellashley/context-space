import { ease, mix, type Pen, seeded, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { swing } from '../_shared/coming.ts';
import { disc, pairs, poly, solid } from '../_shared/marks.ts';

/** Half the width and half the height of the frame, and of the picture in it. */
const FRAME = [0.58, 0.44] as const;
const PICTURE = [0.46, 0.32] as const;

/** The pieces of the frame that are in the shade: the one at the top, and the one on the right, from its outer edge. */
const [HEAD, SIDE] = [
  pairs([-0.58, -0.44, 0.58, -0.44, 0.46, -0.32, -0.46, -0.32]),
  pairs([0, -0.44, 0, 0.44, -0.12, 0.32, -0.12, -0.32]),
];

/** A row of beads is carved all the way round the frame, half way between its edges. They are seen from near. */
const BEADS = ((): number[] => {
  const [half, tall] = [(FRAME[0] + PICTURE[0]) / 2, (FRAME[1] + PICTURE[1]) / 2];
  const [across, down] = [52, 38];
  const beads: number[] = [];
  for (let i = 0; i <= across; i++) {
    const x = mix(-half, half, i / across);
    beads.push(x, -tall, x, tall);
  }
  for (let i = 1; i < down; i++) {
    const y = mix(-tall, tall, i / down);
    beads.push(-half, y, half, y);
  }
  return beads;
})();

/** The picture is of hills by a lake, with the sun over them. The far shore lies this low. */
const SHORE = 0.17;
const [SUN_X, SUN_Y, SUN] = [0.2, -0.1, 0.1];
const HILLS = pairs([-0.5, 0.12, -0.22, -0.2, -0.05, 0.02, 0.05, -0.06, 0.395, SHORE, -0.5, SHORE]);
/** The sides of the hills that the sun does not reach: from the top of each, down to the shore and back. */
const SHADED = [
  pairs([-0.22, -0.2, -0.27, -0.04, -0.23, 0.04, -0.3, SHORE, -0.5, SHORE, -0.5, 0.12]),
  pairs([0.05, -0.06, 0.02, 0.04, 0.05, 0.1, 0, SHORE, -0.12, SHORE, -0.05, 0.02]),
];
/** Two lines of ripples on the lake: how low each lies, and where it begins and ends. */
const RIPPLES = [
  [0.215, -0.3, 0.36],
  [0.26, -0.4, 0.42],
] as const;

/** Trees on the shore, as seen from near: where each stands, and how tall it is. */
const TREES = ((): { x: number; tall: number }[] => {
  const random = seeded(8);
  const trees = [];
  for (let x = -0.44; x < -0.02; x += 0.014 + random() * 0.03) {
    trees.push({ x, tall: 0.025 + random() * 0.03 });
  }
  return trees;
})();
/** The light of the sun on the water: how low each streak of it lies, how far aside, and half its width. */
const GLITTER = ((): { x: number; y: number; half: number }[] => {
  const random = seeded(3);
  return Array.from({ length: 8 }, (_, i) => ({
    x: SUN_X + (random() - 0.5) * 0.03,
    y: SHORE + 0.014 + i * 0.0165,
    half: 0.03 + 0.05 * random() + i * 0.003,
  }));
})();

export function draw(pen: Pen, { px, presence }: View): void {
  // it hangs from a nail, and swings on it until it is at rest
  swing(pen, presence, () => painting(pen, ease(px, 200, 360)), 0.5, 0, -0.5);
}

const around = ([half, tall]: readonly [number, number]): Trace => box(-half, -tall, 2 * half, 2 * tall);

/** `near` is how far it has shown what can be seen of it only from near, from 0 to 1. */
function painting(pen: Pen, near: number): void {
  solid(pen, around(FRAME), 'mind', 0);
  const grain = { gap: 0.04, weight: 0.5, strength: 0.7, ink: 'mind' };
  pen.hatch((to) => poly(to, HEAD), { angle: 0, ...grain });
  // the lines at the side go on from those at the top, so they lie as far in from the edge
  pen.at({ x: FRAME[0], y: 0, size: 1 }, () =>
    pen.hatch((to) => poly(to, SIDE), { angle: TAU / 4, ...grain }),
  );
  if (near > 0) pen.dots(BEADS, 0.0042 * near, 'mind');

  pen.clear(around(PICTURE));
  pen.within(around(PICTURE), () => picture(pen, near));

  pen.ink(around(PICTURE), { weight: 0.8, ink: 'mind' });
  pen.ink(around(FRAME), { weight: 1.15, ink: 'mind' });
  // the frame is joined at its corners
  pen.ink(
    (to) => {
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        to.moveTo(x * FRAME[0], y * FRAME[1]);
        to.lineTo(x * PICTURE[0], y * PICTURE[1]);
      }
    },
    { weight: 0.6, ink: 'mind' },
  );
}

function picture(pen: Pen, near: number): void {
  const sun = disc(SUN_X, SUN_Y, SUN);
  pen.wash(sun, 'warm', { shift: 0 });
  pen.ink(sun, { weight: 0.7, ink: 'mind' });

  const hills: Trace = (to) => poly(to, HILLS);
  const tone = { gap: 0.036, weight: 0.5, strength: 0.8, ink: 'mind' };
  solid(pen, hills);
  pen.hatch(hills, { angle: 0.9, ...tone });
  for (const side of near > 0 ? SHADED : []) {
    // the shade goes up the hill from the shore
    pen.within(box(-0.5, SHORE - 0.4 * near, 1, 0.4 * near), () =>
      pen.hatch((to) => poly(to, side), { angle: 0.35, ...tone }),
    );
  }
  pen.ink(hills, { weight: 0.85, ink: 'mind' });
  for (const { x, tall } of near > 0 ? TREES : []) {
    const top = SHORE - tall * near;
    pen.fill((to) => {
      to.moveTo(x - 0.007, SHORE);
      to.quadraticCurveTo(x - 0.004, mix(SHORE, top, 0.6), x, top);
      to.quadraticCurveTo(x + 0.004, mix(SHORE, top, 0.6), x + 0.007, SHORE);
    }, 'mind');
  }

  pen.ink(
    (to) => {
      to.moveTo(-0.5, SHORE);
      to.lineTo(0.5, SHORE);
      for (const [y, from, till] of RIPPLES) {
        to.moveTo(from, y);
        to.lineTo(till, y);
      }
    },
    { weight: 0.55, ink: 'mind' },
  );
  for (const { x, y, half } of near > 0 ? GLITTER : []) {
    const streak: Trace = (to) => {
      to.moveTo(x - half * near, y);
      to.quadraticCurveTo(x, y - 0.007, x + half * near, y);
      to.quadraticCurveTo(x, y + 0.007, x - half * near, y);
    };
    solid(pen, streak, 'warm', 0);
    pen.ink(streak, { weight: 0.45, ink: 'mind' });
  }
}
