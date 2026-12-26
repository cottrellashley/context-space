import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { tree } from './facts.ts';

export default asset(tree, { draw, rate: 9 });
