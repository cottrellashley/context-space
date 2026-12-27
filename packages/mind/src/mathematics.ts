import type { Idea } from './idea.ts';

/**
 * The first few places of mathematics. A rule has no date, but finding it has one, and the land shows when people had
 * it. A thing once shown stays shown, so none of these sinks again. Years before 1 count as astronomers do: -249 is 250 BC.
 */
export const mathematics: readonly Idea[] = [
  { id: 'mathematics', name: 'Mathematics', since: -299 },
  {
    id: 'geometry',
    name: 'Geometry from a few axioms',
    in: 'mathematics',
    since: -299,
    holds: [{ place: 'Alexandria', at: [29.9, 31.2], from: -299, note: 'Euclid writes the Elements' }],
    source: 'https://mathshistory.st-andrews.ac.uk/Strick/euclid.pdf',
  },
  {
    id: 'pi-between-two-numbers',
    name: 'Pi is between two numbers',
    in: 'mathematics',
    since: -249,
    from: ['geometry'],
    holds: [{ place: 'Syracuse', at: [15.29, 37.06], from: -249, note: 'Archimedes measures the circle' }],
    source: 'https://mathshistory.st-andrews.ac.uk/Biographies/Archimedes',
  },
  { id: 'rule-physical', name: 'The mathematics of physics', in: 'mathematics', since: 1687, rule: true },
  {
    id: 'rule-gravity',
    name: 'Gravity',
    in: 'rule-physical',
    since: 1687,
    from: ['geometry'],
    rule: true,
    holds: [{ place: 'London', at: [-0.13, 51.51], from: 1687, note: 'Newton’s Principia is published' }],
    source: 'https://www.aps.org/apsnews/2000/07/isaac-newton-principia',
  },
  {
    id: 'electric-force-law',
    name: 'Electric force',
    in: 'rule-physical',
    since: 1785,
    rule: true,
    holds: [
      { place: 'Paris', at: [2.35, 48.86], from: 1785, note: 'Coulomb measures the push between charges' },
    ],
    source: 'https://www.aps.org/apsnews/2016/06/coulomb-measures-electric-force',
  },
  {
    id: 'electron-wave-rule',
    name: 'The wave of an electron',
    in: 'rule-physical',
    since: 1926,
    from: ['electric-force-law'],
    rule: true,
    holds: [{ place: 'Zürich', at: [8.54, 47.37], from: 1926, note: 'Schrödinger publishes the rule' }],
    source: 'https://mathshistory.st-andrews.ac.uk/Biographies/Schrodinger',
  },
];
