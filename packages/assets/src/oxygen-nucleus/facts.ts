import { facts, guess } from '@hkp/engine';
import { CLUSTER } from './cluster.ts';

/** From this height on, in pixels, each proton and neutron draws itself, just as this drawing did until then. */
export const OPENS = 120;

export const oxygenNucleus = facts({
  id: 'oxygen-nucleus',
  name: 'the nucleus of an oxygen atom',
  say: 'Eight protons and eight neutrons, held together.',
  realm: 'matter',
  place: {
    size: 5.4e-15,
    complexity: 0.1,
    // stars put it together out of smaller ones, and the first of them came some 150 million years after the beginning
    life: { from: 13.65e9, rise: 1e8 },
    source: ['angeli-2013', 'cern-2026'],
  },
  values: {
    /** How far the speck has opened into what it is made of. */
    out: 0,
  },
  changes: {
    scale: [
      {
        at: 10,
        id: 'speck',
        say: 'Nearly all the weight of the atom is in this speck.',
        set: { out: 0 },
        source: ['mohr-2025', guess('Reckoned from what an electron, a proton and a neutron weigh.')],
      },
      {
        at: 34,
        id: 'cluster',
        say: 'Eight protons, which have a charge, and eight neutrons, which have none.',
        set: { out: 1 },
        source: [
          'nist-oxygen',
          guess('Where each of them is, is drawn for the eye. In truth they are never still.'),
        ],
      },
      {
        at: 700,
        id: 'star',
        say: 'They were put together inside a star.',
        set: {},
        source: 'cern-2026',
      },
    ],
    between: { out: 'linear' },
  },
  parts: CLUSTER.map(({ kind, at }, i) => ({
    id: `${kind}-${CLUSTER.slice(0, i + 1).filter((other) => other.kind === kind).length}`,
    asset: kind,
    is: 'made-of',
    at,
    opens: [OPENS, OPENS],
    loose: true,
  })),
});
