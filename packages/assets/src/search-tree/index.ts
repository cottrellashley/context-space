import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { searchTree } from './facts.ts';

export default asset(searchTree, { draw, rate: (px) => (px < 80 ? 12 : 24) });
