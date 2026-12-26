import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { book } from './facts.ts';

export default asset(book, { draw, rate: 24 });
