import type { Pen, View } from '@hkp/engine';
import { meeting } from '../_shared/tracks.ts';

export function draw(pen: Pen, view: View): void {
  pen.at({ x: -0.299, y: 0.127, size: 0.98 }, () => meeting(pen, view));
}
