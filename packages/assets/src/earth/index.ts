import { asset } from '@hkp/engine';
import { amounts, deserts, land, sheets, shelves, today } from './data.ts';
import { draw } from './draw.ts';
import { earth } from './facts.ts';
import { START } from './pose.ts';

export default asset(earth, {
  draw,
  hand: { hint: 'Drag to turn it. Touch it to unroll it.', start: START, on: (state) => state },
  data: { land, today, amounts, deserts, sheets, shelves },
  rate: (px) => (px < 120 ? 12 : px < 400 ? 20 : 30),
});
