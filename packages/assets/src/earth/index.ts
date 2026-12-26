import { type AnyAsset, asset } from '@hkp/engine';
import { borders } from './borders.ts';
import { amounts, deserts, land, lights, sheets, shelves, today } from './data.ts';
import { draw } from './draw.ts';
import { earth } from './facts.ts';
import { START } from './pose.ts';

const made: AnyAsset = asset(earth, {
  draw,
  hand: { hint: 'Drag to turn it. Touch it to unroll it.', start: START, on: (state) => state },
  data: { land, today, amounts, deserts, sheets, shelves, lights, borders },
  rate: (px: number) => (px < 120 ? 12 : px < 400 ? 20 : 30),
});

export default made;
