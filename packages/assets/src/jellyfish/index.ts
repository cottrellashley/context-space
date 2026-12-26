import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { jellyfish } from './facts.ts';

export default asset(jellyfish, { draw, rate: 24 });
