import { type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { built } from '../_shared/coming.ts';
import { disc, solid } from '../_shared/marks.ts';

/** The middle of the dial. The pendulum hangs from behind it. */
const DIAL = { x: 0, y: -0.24, radius: 0.165 };
/** The window the pendulum is seen through. */
const GLASS = box(-0.165, -0.045, 0.33, 0.445);
/** From where it hangs to the middle of the weight, and how far it swings to either side, in radians. */
const [LENGTH, SWING] = [0.49, 0.212];
const WEIGHT = 0.072;

const wood: Trace = (to) => {
  to.moveTo(-0.235, 0.48);
  to.lineTo(-0.235, -0.4);
  to.quadraticCurveTo(-0.17, -0.41, 0, -0.52);
  to.quadraticCurveTo(0.17, -0.41, 0.235, -0.4);
  to.lineTo(0.235, 0.48);
  to.closePath();
};

export function draw(pen: Pen, { seconds, presence }: View): void {
  built(pen, presence, () => clock(pen, seconds), -0.55, 0.5);
}

function clock(pen: Pen, seconds: number): void {
  solid(pen, wood, 'matter');
  pen.within(wood, () =>
    pen.hatch(box(0.165, -0.5, 0.2, 1), { angle: 0.8, gap: 0.034, weight: 0.5, strength: 0.8 }),
  );
  pen.ink(wood, { weight: 1.1 });

  pen.clear(GLASS);
  pen.within(GLASS, () => {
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
  });
  pen.ink(GLASS, { weight: 0.8 });

  const dial = disc(DIAL.x, DIAL.y, DIAL.radius);
  solid(pen, dial);
  pen.ink(dial);
  // the hours. Every third is longer
  const onDial = (angle: number, out: number): [x: number, y: number] => [
    DIAL.x + Math.sin(angle) * DIAL.radius * out,
    DIAL.y - Math.cos(angle) * DIAL.radius * out,
  ];
  pen.ink(
    (to) => {
      for (let hour = 0; hour < 12; hour++) {
        const angle = (hour / 12) * TAU;
        to.moveTo(...onDial(angle, hour % 3 === 0 ? 0.72 : 0.84));
        to.lineTo(...onDial(angle, 0.92));
      }
    },
    { weight: 0.75 },
  );
  pen.ink(
    (to) => {
      to.moveTo(DIAL.x - 0.38 * DIAL.radius, DIAL.y - 0.3 * DIAL.radius);
      to.lineTo(DIAL.x, DIAL.y);
      to.lineTo(DIAL.x + 0.36 * DIAL.radius, DIAL.y - 0.58 * DIAL.radius);
    },
    { weight: 1.25 },
  );
  pen.fill(disc(DIAL.x, DIAL.y, 0.006));
}
