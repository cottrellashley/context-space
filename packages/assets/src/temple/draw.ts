import type { Pen, Trace, View } from '@hkp/engine';
import { type Box, box } from '../_shared/boxes.ts';
import { built } from '../_shared/coming.ts';
import { pairs, poly, solid } from '../_shared/marks.ts';

/** What lies level: the beam on the columns, and the three steps below them. */
const COURSES: readonly Box[] = [
  [-0.6, -0.18, 1.2, 0.1],
  [-0.6, 0.305, 1.2, 0.055],
  [-0.64, 0.36, 1.28, 0.055],
  [-0.68, 0.415, 1.36, 0.06],
];
/** The columns are all of one height, and stand this far apart. */
const [HEAD, TALL, GAP] = [-0.08, 0.385, 0.092];
const COLUMNS = [-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].map((x): Box => [x - 0.044, HEAD, 0.088, TALL]);
/** Three lines are enough to make a column round. They are shares of the way across it. */
const FLUTES = [0.34, 0.62, 0.8];

const GABLE = pairs([-0.62, -0.18, 0, -0.45, 0.62, -0.18]);
/** The field within the gable, which is where the statues went. */
const FIELD = pairs([-0.45, -0.205, 0, -0.395, 0.45, -0.205]);

const gable: Trace = (to) => poly(to, GABLE);
const field: Trace = (to) => poly(to, FIELD);

export function draw(pen: Pen, { presence }: View): void {
  built(pen, presence, () => temple(pen), -0.5, 0.52);
}

function temple(pen: Pen): void {
  solid(pen, gable, 'mind');
  for (const stone of [...COURSES, ...COLUMNS]) solid(pen, box(...stone), 'mind', 0);

  // it is dark in between the columns. The first line lies under the beam, and the last one on the step
  pen.at({ x: 0, y: HEAD, size: 1 }, () =>
    pen.hatch(
      (to) => {
        for (const [x] of COLUMNS.slice(1)) to.rect(x - GAP, 0, GAP, TALL);
      },
      { angle: 0, gap: TALL / 15, weight: 0.55, strength: 0.95, ink: 'mind' },
    ),
  );
  pen.ink(
    (to) => {
      for (const [x, y, width, height] of COLUMNS) {
        for (const across of FLUTES) {
          to.moveTo(x + width * across, y + 0.03);
          to.lineTo(x + width * across, y + height - 0.005);
        }
      }
    },
    { weight: 0.45, ink: 'mind' },
  );

  pen.hatch(field, { angle: 0.9, gap: 0.036, weight: 0.5, strength: 0.75, ink: 'mind' });
  pen.ink(field, { weight: 0.6, ink: 'mind' });

  // the frieze: a line along the beam, and a block over every column and every gap
  pen.ink(
    (to) => {
      to.moveTo(-0.6, -0.135);
      to.lineTo(0.6, -0.135);
      for (let i = -6; i <= 6; i++) {
        to.moveTo(i * 0.09, -0.135);
        to.lineTo(i * 0.09, -0.085);
      }
    },
    { weight: 0.55, ink: 'mind' },
  );

  for (const stone of [...COURSES, ...COLUMNS]) pen.ink(box(...stone), { weight: 0.95, ink: 'mind' });
  pen.ink(gable, { weight: 0.95, ink: 'mind' });
}
