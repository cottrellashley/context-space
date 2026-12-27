/**
 * What the map shows: types of thing, one step more general than anything the universe or the mind can go to. Each has
 * a place by how large such a thing is and how organised it is, and the disc round it holds its kinds.
 */
export interface Type {
  readonly id: string;
  /** What the reader sees. */
  readonly name: string;
  /** What belongs to it, as the tags of the records. */
  readonly tags: readonly string[];
  /** Years before today that the first of them came about, whether or not there is one to go to. */
  readonly from: number;
  /** Where it stands on the chart: along by scale and up by complexity, each from 0 to 1. On a phone it is another place. */
  readonly wide: Point;
  readonly tall: Point;
  /** Its height against the others. */
  readonly size: number;
  /** 0 matter, 1 life, 2 mind, 3 mathematics: the colour of the field round it. */
  readonly phase: 0 | 1 | 2 | 3;
  /** What they came out of. The field flows this way. */
  readonly out: readonly string[];
  readonly pull?: number;
  readonly turn?: number;
  /** A moment has no length on this chart, so those that lie near the date count. In years, and as a part of the date. */
  readonly within?: readonly [years: number, part: number];
}
export type Point = readonly [number, number];

/** Everything here is set by hand. The dates are rounded: when the first such thing was there to be seen. */
export const TYPES: readonly Type[] = [
  {
    ...{ id: 'particles', name: 'Particles', tags: ['matter'], from: 13.787e9, size: 1, phase: 0 },
    ...{ wide: [0.1, 0.15], tall: [0.17, 0.12], out: [], turn: 0.9 },
  },
  {
    ...{ id: 'cells', name: 'Cells', tags: ['cell'], from: 3.8e9, size: 1, phase: 1 },
    ...{ wide: [0.27, 0.36], tall: [0.17, 0.38], out: ['particles', 'lands'] },
  },
  {
    ...{ id: 'animals', name: 'Animals', tags: ['animal'], from: 6e8, size: 1.2, phase: 1 },
    ...{ wide: [0.41, 0.4], tall: [0.46, 0.4], out: ['cells'] },
  },
  {
    ...{ id: 'people', name: 'People', tags: ['human'], from: 3e5, size: 1.25, phase: 2 },
    ...{ wide: [0.45, 0.72], tall: [0.38, 0.65], out: ['animals'] },
  },
  {
    ...{ id: 'made', name: 'Made things', tags: ['made-thing'], from: 5000, size: 1, phase: 2 },
    ...{ wide: [0.58, 0.87], tall: [0.6, 0.88], out: ['people'] },
  },
  {
    ...{ id: 'events', name: 'Events', tags: ['event'], from: 6000, size: 0.9, phase: 2 },
    ...{ wide: [0.64, 0.6], tall: [0.66, 0.63], out: ['people'], within: [12, 0.02] },
  },
  {
    ...{ id: 'lands', name: 'Lands', tags: ['landform'], from: 4.45e9, size: 1, phase: 0 },
    ...{ wide: [0.6, 0.17], tall: [0.47, 0.13], out: ['bodies'] },
  },
  {
    ...{ id: 'nations', name: 'Nations', tags: ['state'], from: 5100, size: 1, phase: 2 },
    ...{ wide: [0.79, 0.82], tall: [0.86, 0.8], out: ['people', 'lands'] },
  },
  {
    // one disc for all of them. To split it, give each part its own line with its own tags
    ...{ id: 'bodies', name: 'Bodies in space', from: 13.6e9, size: 1.3, phase: 0 },
    ...{ tags: ['planet', 'moon', 'star', 'black-hole', 'comet', 'nebula'] },
    ...{ wide: [0.79, 0.33], tall: [0.78, 0.37], out: ['particles'], pull: 0.6, turn: 0.7 },
  },
  {
    ...{
      id: 'galaxies',
      name: 'Galaxies',
      tags: ['galaxy', 'system', 'universe'],
      from: 13.6e9,
      size: 1.2,
      phase: 0,
    },
    ...{ wide: [0.92, 0.17], tall: [0.82, 0.14], out: ['bodies'], turn: 1.1 },
  },
  {
    ...{ id: 'ideas', name: 'Ideas', tags: ['field'], from: 5200, size: 1.1, phase: 3 },
    ...{ wide: [0.17, 0.8], tall: [0.17, 0.83], out: ['people'], turn: 0.3 },
  },
];

/** The sheets of the stack, from now to the beginning. Between two of them time goes by powers of ten. */
export const SHEETS: readonly { readonly ago: number; readonly name: string; readonly when: string }[] = [
  { ago: 0, name: 'everything there is to study', when: 'Today' },
  { ago: 250, name: 'the age of revolutions', when: '250 years ago' },
  { ago: 6000, name: 'the first cities', when: '6,000 years ago' },
  { ago: 3e5, name: 'the first people', when: '300,000 years ago' },
  { ago: 1.5e8, name: 'the dinosaurs', when: '150 million years ago' },
  { ago: 6e8, name: 'the first animals', when: '600 million years ago' },
  { ago: 3.8e9, name: 'the first cells', when: '3.8 billion years ago' },
  { ago: 4.56e9, name: 'the Sun and Earth', when: '4.6 billion years ago' },
  { ago: 1.36e10, name: 'the first stars', when: '13.6 billion years ago' },
  { ago: 1.37866e10, name: 'the first atoms', when: '380,000 years later' },
  { ago: 1.3787e10, name: 'the Big Bang', when: '13.8 billion years ago' },
];
const log = (ago: number): number => Math.log(ago + 30);
/** How far down the stack a date lies: 0 is the sheet of today. */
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
/** The name of the age that a date belongs to. */
export const ageOf = (ago: number): string => SHEETS[Math.round(deepOf(ago))]!.name;
