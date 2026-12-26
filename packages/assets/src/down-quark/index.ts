import { asset } from '@hkp/engine';
import { drawQuark } from '../_shared/water/quark.ts';
import { downQuark } from './facts.ts';

export default asset(downQuark, { draw: (pen, view) => drawQuark(pen, 'down', view), rate: () => 30 });
