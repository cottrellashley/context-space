import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { galaxy } from './facts.ts';

export default asset(galaxy, { draw, rate: 13 });
