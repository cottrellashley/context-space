import { form } from '@hkp/contract';
import grain from '../earth/grain.wgsl?raw';
import near from './near.wgsl?raw';

export default form({
  id: 'sea',
  about:
    'The face of the sea from close by, with its floor where it is shallow, as high as it stood at a date.',
  draws: ['sea'],
  asks: {
    level: { about: 'How high the sea stood against today', unit: 'm', usual: 0, least: -140, most: 10 },
  },
  // a hand's breadth is the least that anybody sees of a coast that moves
  holds: (now, { numbers }) => {
    const year = now.when.day / 365.2425 + 2000;
    const long = Math.abs(numbers.level!) > 2 ? 10 : 100;
    const from = Math.floor(year / long) * long;
    return [from, from + long];
  },
  maps: { rise: { of: 'height', usual: -4000 } },
  parts: [{ draw: 'ground', between: [-140, 10], shader: [grain, near].join('\n') }],
});
