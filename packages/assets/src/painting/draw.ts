import { type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { swing } from '../_shared/coming.ts';
import { disc, pairs, poly, solid } from '../_shared/marks.ts';

/** Half the width and half the height of the frame, and of the picture in it. */
const FRAME = [0.58, 0.44] as const;
const PICTURE = [0.46, 0.32] as const;

/** The two pieces of the frame that are in the shade: the one at the top and the one on the right. */
const [HEAD, SIDE] = [
  pairs([-0.58, -0.44, 0.58, -0.44, 0.46, -0.32, -0.46, -0.32]),
  pairs([0.58, -0.44, 0.58, 0.44, 0.46, 0.32, 0.46, -0.32]),
];

const SUN = disc(0.2, -0.1, 0.1);
const HILLS = pairs([-0.5, 0.12, -0.22, -0.2, -0.05, 0.02, 0.05, -0.06, 0.5, 0.24, 0.5, 0.4, -0.5, 0.4]);
/** Water in front of the hills: how low each line lies, and where it begins and ends. */
const WATER = [
  [0.17, -0.44, 0.44],
  [0.215, -0.3, 0.36],
  [0.26, -0.4, 0.42],
] as const;

export function draw(pen: Pen, { presence }: View): void {
  // it hangs from a nail, and swings on it until it is at rest
  swing(pen, presence, () => painting(pen), 0.5, 0, -0.5);
}

const around = ([half, tall]: readonly [number, number]): Trace => box(-half, -tall, 2 * half, 2 * tall);

function painting(pen: Pen): void {
  solid(pen, around(FRAME), 'mind', 0);
  const grain = { gap: 0.04, weight: 0.5, strength: 0.7, ink: 'mind' };
  pen.hatch((to) => poly(to, HEAD), { angle: 0, ...grain });
  pen.hatch((to) => poly(to, SIDE), { angle: TAU / 4, ...grain });

  pen.clear(around(PICTURE));
  pen.within(around(PICTURE), () => {
    pen.wash(SUN, 'warm', { shift: 0 });
    pen.ink(SUN, { weight: 0.7, ink: 'mind' });
    const hills: Trace = (to) => poly(to, HILLS);
    solid(pen, hills);
    pen.hatch(hills, { angle: 0.9, gap: 0.036, weight: 0.5, strength: 0.8, ink: 'mind' });
    pen.ink(hills, { weight: 0.85, ink: 'mind' });
    pen.ink(
      (to) => {
        for (const [y, from, till] of WATER) {
          to.moveTo(from, y);
          to.lineTo(till, y);
        }
      },
      { weight: 0.55, ink: 'mind' },
    );
  });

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
