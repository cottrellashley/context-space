import { asset } from '@hkp/engine';
import { drawQuark } from '../_shared/water/quark.ts';
import { upQuark } from './facts.ts';

export default asset(upQuark, { draw: (pen, view) => drawQuark(pen, 'up', view), rate: () => 30 });
