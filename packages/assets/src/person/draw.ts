import type { Pen, View } from '@hkp/engine';
import { nearer } from '../_shared/coming.ts';
import { walker } from '../_shared/walker.ts';

export function draw(pen: Pen, { seconds, presence }: View): void {
  nearer(pen, presence, () => walker(seconds).draw(pen), -0.2);
}
