import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { atom } from './facts.ts';

export default asset(atom, { draw, rate: 13 });
