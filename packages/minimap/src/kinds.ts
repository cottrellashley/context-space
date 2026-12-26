/** What the reader can select, by type. The words and the dates here are a first set, until the researched list is in. */
export interface Kind {
  readonly id: string;
  /** What it is called on the map. In a type that has many kinds this is the kind, and not the name of the one we show. */
  readonly name: string;
  readonly group: GroupId;
  /** When it began, in years before today. Before that it is drawn pale. */
  readonly from: number;
  /** How large it is drawn against the others. The true sizes would not fit on any page. */
  readonly size: number;
}
export type GroupId = 'universe' | 'galaxy' | 'stars' | 'solar-system' | 'planets';
export interface Group {
  readonly id: GroupId;
  readonly name: string;
  /** Which of its kinds stands for all of them, when the map shows every type. */
  readonly lead: string;
}

export const GROUPS: readonly Group[] = [
  { id: 'universe', name: 'The universe', lead: 'universe' },
  { id: 'galaxy', name: 'The Milky Way', lead: 'galaxy' },
  { id: 'stars', name: 'Stars', lead: 'sun' },
  { id: 'solar-system', name: 'The Solar System', lead: 'solar-system' },
  { id: 'planets', name: 'Planets', lead: 'earth' },
];

export const KINDS: readonly Kind[] = [
  { id: 'universe', name: 'The universe', group: 'universe', from: 13.787e9, size: 1.1 },
  { id: 'galaxy', name: 'The Milky Way', group: 'galaxy', from: 13.6e9, size: 1.15 },
  { id: 'red-dwarf', name: 'Red dwarf', group: 'stars', from: 4.85e9, size: 0.55 },
  { id: 'sun', name: 'The Sun', group: 'stars', from: 4.568e9, size: 0.78 },
  { id: 'supergiant', name: 'Supergiant', group: 'stars', from: 9e6, size: 1.2 },
  { id: 'neutron-star', name: 'Neutron star', group: 'stars', from: 972, size: 0.9 },
  { id: 'black-hole', name: 'Black hole', group: 'stars', from: 13.2e9, size: 1.12 },
  { id: 'solar-system', name: 'The Solar System', group: 'solar-system', from: 4.568e9, size: 1.25 },
  { id: 'venus', name: 'Venus', group: 'planets', from: 4.51e9, size: 0.95 },
  { id: 'earth', name: 'The Earth', group: 'planets', from: 4.55e9, size: 1 },
  { id: 'moon', name: 'The Moon', group: 'planets', from: 4.5e9, size: 0.5 },
  { id: 'mars', name: 'Mars', group: 'planets', from: 4.55e9, size: 0.72 },
  { id: 'exoplanet', name: 'Exoplanet', group: 'planets', from: 7.6e9, size: 0.95 },
  { id: 'hot-jupiter', name: 'Hot Jupiter', group: 'planets', from: 6e9, size: 1.2 },
];
