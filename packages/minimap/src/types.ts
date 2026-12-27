/**
 * What the map shows of the physical world: types of thing, one step more general than anything the universe can go to.
 * Each has a place by how large such a thing is and how organised it is, and the disc round it holds its kinds.
 */
export interface Type {
  readonly id: string;
  /** What the reader sees. */
  readonly name: string;
  /** What belongs to it, as the tags of the records. */
  readonly tags: readonly string[];
  /** Years before today that the first of them came about, whether or not there is one to go to. */
  readonly from: number;
  /** How large such a thing is: a power of ten, in metres. */
  readonly size: number;
  /** How organised it is, in the bands of the mountain. Above five it is in the mesh between the summit and the mind. */
  readonly level: number;
  /** On which side of its point the name stands. */
  readonly side: 'left' | 'right' | 'above';
  /** A moment has no length on this chart, so those that lie near the date count. In years, and as a part of the date. */
  readonly within?: readonly [years: number, part: number];
}

/** The bands of the mountain, from its foot: fields and particles, matter, molecules, life, brains. */
export const BANDS = 5;
/** Everything here is set by hand. The dates are rounded: when the first such thing was there to be seen. */
export const TYPES: readonly Type[] = [
  {
    id: 'particles',
    name: 'Particles',
    tags: ['matter'],
    from: 13.787e9,
    size: -20,
    level: 0.6,
    side: 'left',
  },
  { id: 'cells', name: 'Cells', tags: ['cell'], from: 3.8e9, size: -4.6, level: 3.42, side: 'left' },
  { id: 'animals', name: 'Animals', tags: ['animal'], from: 6e8, size: -2.2, level: 4.4, side: 'left' },
  { id: 'people', name: 'People', tags: ['human'], from: 3e5, size: 0.2, level: 5, side: 'left' },
  { id: 'made', name: 'Made things', tags: ['made-thing'], from: 5000, size: 1, level: 6.15, side: 'left' },
  {
    ...{ id: 'events', name: 'Events', tags: ['event'], from: 6000, size: 4.2, level: 5.75, side: 'right' },
    within: [12, 0.02],
  },
  { id: 'nations', name: 'Nations', tags: ['state'], from: 5100, size: 6.3, level: 6.75, side: 'right' },
  { id: 'lands', name: 'Lands', tags: ['landform'], from: 4.45e9, size: 5.4, level: 1.5, side: 'right' },
  {
    // one disc for all of them. To split it, give each part its own line with its own tags
    ...{ id: 'bodies', name: 'Bodies\nin space', from: 13.6e9, size: 8.6, level: 2.9, side: 'right' },
    tags: ['planet', 'moon', 'star', 'black-hole', 'comet', 'nebula'],
  },
  {
    ...{ id: 'galaxies', name: 'Galaxies', from: 13.6e9, size: 20.6, level: 1.62, side: 'above' },
    tags: ['galaxy', 'system', 'universe'],
  },
];

/** The marks on the rule of time, from now to the beginning. Between two of them time goes by powers of ten. */
export const SHEETS: readonly { readonly ago: number; readonly name: string }[] = [
  { ago: 0, name: 'today' },
  { ago: 250, name: 'the age of revolutions' },
  { ago: 6000, name: 'the first cities' },
  { ago: 3e5, name: 'the first people' },
  { ago: 1.5e8, name: 'the dinosaurs' },
  { ago: 6e8, name: 'the first animals' },
  { ago: 3.8e9, name: 'the first cells' },
  { ago: 4.56e9, name: 'the Sun and Earth' },
  { ago: 1.36e10, name: 'the first stars' },
  { ago: 1.37866e10, name: 'the first atoms' },
  { ago: 1.3787e10, name: 'the Big Bang' },
];
const log = (ago: number): number => Math.log(ago + 30);
/** How far along the rule a date lies: 0 is today and each mark is one more. */
export function deepOf(ago: number): number {
  const t = Math.max(0, Math.min(SHEETS.at(-1)!.ago, ago));
  const i = Math.max(0, SHEETS.findIndex((s, k) => k > 0 && t <= s.ago) - 1);
  const [a, b] = [log(SHEETS[i]!.ago), log(SHEETS[i + 1]!.ago)];
  return i + (log(t) - a) / (b - a);
}
export function agoAt(deep: number): number {
  const p = Math.max(0, Math.min(SHEETS.length - 1, deep));
  const i = Math.min(SHEETS.length - 2, Math.floor(p));
  if (p === i) return SHEETS[i]!.ago;
  const [a, b] = [log(SHEETS[i]!.ago), log(SHEETS[i + 1]!.ago)];
  return Math.max(0, Math.exp(a + (b - a) * (p - i)) - 30);
}
