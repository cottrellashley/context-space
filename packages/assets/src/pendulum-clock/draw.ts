import { ease, mix, type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { built } from '../_shared/coming.ts';
import { type Dot, disc, solid } from '../_shared/marks.ts';

/** The middle of the dial. The pendulum hangs from behind it. */
const DIAL = { x: 0, y: -0.24, radius: 0.165 };
/** The window the pendulum is seen through. */
const GLASS = box(-0.165, -0.045, 0.33, 0.445);
/** From where it hangs to the middle of the weight, and how far it swings to either side, in radians. */
const [LENGTH, SWING] = [0.49, 0.212];
const WEIGHT = 0.072;

const NUMERALS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
/** What it says before it has begun to go, in minutes after midnight: seven past ten. */
const SET = 607;

const wood: Trace = (to) => {
  to.moveTo(-0.235, 0.48);
  to.lineTo(-0.235, -0.4);
  to.quadraticCurveTo(-0.17, -0.41, 0, -0.52);
  to.quadraticCurveTo(0.17, -0.41, 0.235, -0.4);
  to.lineTo(0.235, 0.48);
  to.closePath();
};

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  built(pen, presence, () => clock(pen, px, seconds), -0.55, 0.5);
}

function clock(pen: Pen, px: number, seconds: number): void {
  solid(pen, wood, 'matter');
  pen.within(wood, () =>
    pen.hatch(box(0.165, -0.5, 0.2, 1), { angle: 0.8, gap: 0.034, weight: 0.5, strength: 0.8 }),
  );
  pen.ink(wood, { weight: 1.1 });

  pen.clear(GLASS);
  pen.within(GLASS, () => pendulum(pen, seconds));
  pen.ink(GLASS, { weight: 0.8 });

  pen.at({ x: DIAL.x, y: DIAL.y, size: DIAL.radius }, () => dial(pen, px, seconds));
}

function pendulum(pen: Pen, seconds: number): void {
  // a second from one side to the other, which is what a pendulum as long as this one takes
  const angle = SWING * Math.sin((seconds * TAU) / 2);
  const [x, y] = [DIAL.x + LENGTH * Math.sin(angle), DIAL.y + LENGTH * Math.cos(angle)];
  pen.ink(
    (to) => {
      to.moveTo(DIAL.x, DIAL.y);
      to.lineTo(x, y);
    },
    { weight: 0.9 },
  );
  solid(pen, disc(x, y, WEIGHT), 'warm', 0.01);
  pen.ink(disc(x, y, WEIGHT));
}

/** The point so far out from the middle of a dial, a share of the way round from the top. */
const onDial = (round: number, out: number): Dot => [
  Math.sin(round * TAU) * out,
  -Math.cos(round * TAU) * out,
];

/** Lines from one distance to another, evenly round a dial. */
const marks =
  (many: number, from: (i: number) => number, to: number): Trace =>
  (line) => {
    for (let i = 0; i < many; i++) {
      line.moveTo(...onDial(i / many, from(i)));
      line.lineTo(...onDial(i / many, to));
    }
  };

/** The dial, one unit from its middle to its edge. */
function dial(pen: Pen, px: number, seconds: number): void {
  const edge = disc(0, 0, 1);
  solid(pen, edge);
  pen.ink(edge);

  // from near there is room for numerals, and the marks of the hours draw back to the edge to let them in
  const near = ease(px, 190, 330);
  const inner = (hour: number): number => mix(hour % 3 === 0 ? 0.72 : 0.84, 0.91, near);
  pen.ink(marks(12, inner, mix(0.92, 0.96, near)), { weight: 0.75 });
  if (near > 0) {
    NUMERALS.forEach((numeral, hour) => {
      const [x, y] = onDial(hour / 12, 0.76);
      pen.at({ x, y, size: 1, turn: (hour / 12) * TAU }, () =>
        pen.letters(numeral, 0, 0, { size: 0.2 * near }),
      );
    });
    pen.at({ x: 0, y: -0.36, size: 0.2 * near }, () => secondsDial(pen, seconds));
  }

  const minutes = SET + seconds / 60;
  hand(pen, minutes / 720, 0.48);
  hand(pen, minutes / 60, 0.68);
  pen.fill(disc(0, 0, 0.07));
}

const hand = (pen: Pen, round: number, length: number, weight = 1.25): void =>
  pen.ink(
    (to) => {
      to.moveTo(0, 0);
      to.lineTo(...onDial(round, length));
    },
    { weight },
  );

/** The small dial that counts the swings. Its hand goes on by one each time the pendulum has passed the middle. */
function secondsDial(pen: Pen, seconds: number): void {
  const edge = disc(0, 0, 1);
  solid(pen, edge);
  pen.ink(edge, { weight: 0.6 });
  pen.ink(
    marks(12, () => 0.78, 1),
    { weight: 0.4 },
  );
  const since = seconds - 0.3;
  const swings = Math.floor(since) + ease(since - Math.floor(since), 0, 0.12);
  hand(pen, swings / 60, 0.74, 0.7);
}
