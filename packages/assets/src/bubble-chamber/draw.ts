import { contour, ease, type Pen, type View } from '@hkp/engine';
import { meeting } from '../_shared/tracks.ts';

/** Where the particles meet, how large it is, how it is turned, and by how many seconds it is ahead of the first. */
const MEETINGS = [
  [-0.505, 0.163, 1.098, 0, 0],
  [0.321, -0.503, 0.539, 0.42, 2.1],
  [0.377, 0.562, 0.608, -0.38, 7.9],
  [-0.765, 0.576, 0.451, 0.16, 5.2],
  [-0.509, -0.468, 0.431, -0.5, 9.8],
] as const;

/** The same thing over and over, each time in a moment of its own. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  // close to, a track is seen for what it is
  const bubbles = ease(px, 180, 420);
  MEETINGS.forEach(([x, y, size, turn, ahead], i) => {
    const much = ease(presence, i * 0.11, 0.56 + i * 0.11);
    if (much === 0) return;
    // a small one is drawn with finer lines, and bubbles are a little wider than a line
    const fine = Math.min(1, contour(px * size) / contour(px)) * (1 + 0.3 * bubbles);
    pen.at({ x, y, size, turn }, () =>
      meeting(pen, { px, seconds: seconds + ahead, presence: much }, { fine, bubbles }),
    );
  });
}
