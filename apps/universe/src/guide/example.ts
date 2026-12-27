import type { Story } from '@hkp/guide';

const at = [-83.099, 42.41] as const;
const then = { at, across: 14, year: 1913.7658 } as const;
/** A story that needs no agent. It is told from the records of the Ford Model T, and everybody in it is an example. */
export const example: Story = {
  title: 'The cars come to the workers',
  cast: [
    { id: 'car-1', form: 'modern-car', name: 'A car' },
    { id: 'car-2', form: 'modern-car', name: 'A car' },
    { id: 'car-3', form: 'modern-car' },
    { id: 'ann', form: 'townsperson-1800s', name: 'A worker' },
    { id: 'ben', form: 'townsperson-1800s', name: 'A worker' },
    { id: 'cal', form: 'townsperson-1800s' },
    { id: 'dot', form: 'townsperson-1800s' },
    { id: 'works', form: 'factory-chimney-1800s', name: 'A factory' },
  ],
  scenes: [
    {
      view: { at: [-83.066, 42.368], across: 14, year: 1908.8 },
      lasts: 12,
      say: 'Detroit, 1908. The first Model Ts are built by hand, eleven in the first month.',
      from: ['ford-model-t'],
      points: ['car-1'],
      moves: [
        { who: 'car-1', path: [[0, 5]], turn: 0 },
        {
          who: 'ann',
          path: [
            [-6, 1],
            [-2.6, 3],
          ],
          to: 4,
          faces: 'car-1',
        },
        {
          who: 'ben',
          path: [
            [7, 8],
            [2.4, 7],
          ],
          from: 1,
          to: 5,
          faces: 'car-1',
        },
        {
          who: 'cal',
          path: [
            [5, 0.5],
            [1, 2.8],
          ],
          from: 3,
          to: 8,
          faces: 'car-1',
        },
      ],
    },
    {
      view: { at: [-83.066, 42.368], across: 14, year: 1908.8 },
      lasts: 10,
      say: 'The car stays where it is. Everybody who has something to do on it has to walk there and back.',
      own: true,
      points: ['ben'],
      moves: [
        { who: 'car-1', path: [[0, 5]], turn: 0 },
        {
          who: 'ann',
          path: [
            [-2.6, 3],
            [-7.5, 1],
            [-2.6, 3],
          ],
          faces: 'car-1',
        },
        {
          who: 'ben',
          path: [
            [2.4, 7],
            [7.5, 5],
            [2.6, 4],
          ],
          faces: 'car-1',
        },
        {
          who: 'cal',
          path: [
            [1, 2.8],
            [4, 0],
            [0, 2.8],
          ],
          from: 1,
          faces: 'car-1',
        },
      ],
    },
    {
      view: then,
      lasts: 14,
      say: 'Highland Park, October 1913. The cars now come to the workers, and not the workers to the cars.',
      from: ['moving-assembly-line', 'ford-model-t'],
      points: ['car-2'],
      moves: [
        {
          who: 'car-1',
          path: [
            [-1, 5],
            [10, 5],
          ],
        },
        {
          who: 'car-2',
          path: [
            [-6.5, 5],
            [4.5, 5],
          ],
        },
        {
          who: 'car-3',
          path: [
            [-12, 5],
            [-1, 5],
          ],
        },
        { who: 'ann', path: [[-4, 2.8]], faces: 'car-3' },
        { who: 'ben', path: [[0, 2.6]], faces: 'car-2' },
        { who: 'cal', path: [[4, 2.8]], faces: 'car-1' },
        { who: 'dot', path: [[1.5, 7.4]], faces: 'car-2' },
        { who: 'works', path: [[-4, 24]] },
      ],
    },
    {
      view: { to: 'ford-model-t', across: 2e6, year: 1913.7658 },
      lasts: 10,
      say: 'About fifteen million were built. They were so much alike, and made so quickly, that ordinary people could buy one.',
      from: ['ford-model-t'],
      points: ['ford-model-t'],
    },
  ],
};
