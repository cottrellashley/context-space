import { facts, guess } from '@hkp/engine';

export const tangentVector = facts({
  id: 'tangent-vector',
  name: 'a tangent vector',
  say: 'Which way something is going at one place, and how fast.',
  realm: 'maths',
  place: {
    size: null,
    complexity: 0.87,
    life: 'always',
    source: guess(
      'Whatever moves has a direction and a speed at each place, whether or not anybody has thought of it.',
    ),
  },
  values: {
    /** How far the other curves that share the arrow have come apart. */
    others: 0,
    /** How much there is of the net, and of the two numbers. */
    net: 0,
  },
  changes: {
    complexity: [
      {
        at: 0,
        id: 'arrow',
        say: 'A point runs along a curve. The arrow says which way it is going there, and how fast.',
        set: { others: 0, net: 0 },
        source: 'littlejohn-2012',
      },
      {
        at: 0.5,
        id: 'others',
        say: 'Other curves go through the point the same way and as fast. They all share the one arrow.',
        set: { others: 1, net: 0 },
        source: 'littlejohn-2012',
      },
      {
        at: 1,
        id: 'net',
        say: 'A net gives the arrow two numbers. Turn it or bend it, and they change. The arrow does not.',
        set: { others: 0, net: 1 },
        source: 'littlejohn-2012',
      },
    ],
  },
  bounds: [-0.72, 0.72, -0.62, 0.62],
});
