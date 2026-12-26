import { type AnyAsset, asset } from '@hkp/engine';
import { amounts, basins, craters, seas } from './data.ts';
import { draw } from './draw.ts';
import { moon } from './facts.ts';
import { hand } from './hand.ts';

const made: AnyAsset = asset(moon, {
  draw,
  hand,
  data: { seas, craters, basins, amounts },
  rate: (px: number) => (px < 120 ? 12 : 24),
});

export default made;
