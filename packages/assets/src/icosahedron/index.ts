import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { icosahedron } from './facts.ts';

export default asset(icosahedron, { draw, rate: 20 });
