import { facts, fromYear, guess } from '@hkp/engine';

export const violin = facts({
  id: 'violin',
  name: 'a violin',
  say: 'The strings make hardly any noise by themselves, and the wooden body is what you hear.',
  realm: 'mind',
  place: {
    size: 0.52,
    complexity: 0.8,
    life: { from: fromYear(1550) },
    source: [
      'arkenberg-2002',
      'wolfe-2026',
      guess('It is fifty-nine centimetres from the scroll to the foot.'),
    ],
  },
  values: {},
  bounds: [-0.435, 0.32, -0.505, 0.55],
});
