/**
 * A disc of gas and dust round a young star, with planets in it that press their mark on the gas.
 *
 * It is drawn from above and from the side by one shape: a bell of dust that stands over each spot of the disc. How high
 * the bell is, how much dust it holds and how much light comes to it are worked out as pictures round the disc, so a line
 * of sight needs only a few steps. Radii are told as logarithms, because the disc goes from 0.07 to 110 times the
 * distance of the Earth, and each part of it matters as much as the next.
 */
import { form, metres, type Now, SECONDS, swept, type The } from '@hkp/contract';
import column from './column.wgsl?raw';
import disc from './disc.wgsl?raw';
import dust from './dust.wgsl?raw';
import face from './face.wgsl?raw';
import flow from './flow.wgsl?raw';
import glow from './glow.wgsl?raw';
import shade from './shade.wgsl?raw';

const AU = metres('1 au');
const DAY = 86_400;

/** The planets that a record can name. Each has a place, a mark on the gas and a heat of its own. */
const PLANETS = ['first', 'second', 'third', 'fourth'] as const;

const planet = (name: string, which: string) => ({
  [`${name}_at`]: { about: `How far out the ${which} planet goes round`, unit: 'au', usual: 5, least: 0.1 },
  [`${name}_round`]: { about: `How far round the ${which} planet was at noon on 1 January 2000`, usual: 0 },
  [`${name}_mark`]: {
    about: `Which mark the ${which} planet leaves on the gas: a picture of \`wakes\`, counted from 1, or between two`,
    usual: 0,
    least: 0,
    most: 3,
  },
  [`${name}_glow`]: {
    about: `The light that the ${which} planet gives off, against the Sun of today`,
    usual: 0,
    least: 0,
  },
});

/** Where a planet is. It goes round once in the time that Kepler's law gives for a star like the Sun. */
const where = (now: Now, { numbers: n }: The, name: string): number[] => {
  const at = n[`${name}_at`]!;
  const { round, arc } = swept(now, (at ** 1.5 * SECONDS) / DAY, n[`${name}_round`]!);
  return [at, round, arc, n[`${name}_mark`]!];
};

export default form({
  id: 'dust-disc',
  about: 'A disc of gas and dust round a young star, and the lanes that planets clear in it.',
  draws: ['protoplanetary-disc'],
  asks: {
    fine: {
      about: 'How much fine dust there is. It hides the disc, and shines in the light of the star',
      least: 0,
    },
    pebbles: { about: 'How many pebbles there are, in the same measure. They lie in a thin sheet', least: 0 },
    inner: { about: 'Where the disc begins', unit: 'au', least: 0.01 },
    soft: { about: 'How soft that edge is, as a share of its distance', usual: 0.2, least: 0.01, most: 1 },
    outer: { about: 'Where the disc thins out', unit: 'au' },
    snow: { about: 'Outside this the dust has ice on it', unit: 'au', usual: 2 },
    thick: { about: 'How thick the disc is at 1 au, as a share of the distance', usual: 0.03 },
    flare: { about: 'How much thicker it is farther out, as a power of the distance', usual: 0.25 },
    neighbour: { about: 'Light of a hot star near by, against sunlight at the Earth', usual: 0, least: 0 },
    ...planet('first', 'first'),
    ...planet('second', 'second'),
    ...planet('third', 'third'),
    ...planet('fourth', 'fourth'),
  },
  gives: {
    /** How many au go into 1 of this space. */
    au: 'f32',
    /** Fine dust, pebbles, how thick at 1 au, and how it flares. */
    dust: 'vec4f',
    /** Where it begins and thins out, how soft the first is, and where ice begins. */
    edge: 'vec4f',
    neighbour: 'f32',
    /** The light of each planet. */
    glows: 'vec4f',
    /** For each planet: how far out, how far round, how much of a round in this picture, and its mark. */
    first: 'vec4f',
    second: 'vec4f',
    third: 'vec4f',
    fourth: 'vec4f',
  },
  state: (now, the) => {
    const n = the.numbers;
    const [first, second, third, fourth] = PLANETS.map((p) => where(now, the, p));
    return {
      au: the.radius / AU,
      dust: [n.fine!, n.pebbles!, n.thick!, n.flare!],
      edge: [n.inner!, n.outer!, n.soft!, n.snow!],
      neighbour: n.neighbour!,
      glows: PLANETS.map((p) => n[`${p}_glow`]!),
      ...{ first: first!, second: second!, third: third!, fourth: fourth! },
    };
  },
  tempo: '0.125 years',

  pictures: {
    wakes: { from: 'wakes', format: 'rg16float', shape: 'stack', size: [1024, 456, 3], edge: 'repeat' },
    column: { step: true, format: 'rgba16float', size: [768, 384], edge: 'repeat' },
    face: { step: true, format: 'rgba16float', size: [256, 192], edge: 'repeat' },
    shade: { step: true, format: 'rgba16float', shape: 'solid', size: [256, 24, 128], edge: 'repeat' },
  },
  /** The marks as they are all the way round on average, for planets that go round too quickly to be seen. */
  lists: { means: { from: 'means', of: 'vec2f', count: 456 * 3 } },
  steps: [
    { fills: 'column', when: 'state', shader: disc + column },
    { fills: 'shade', when: 'state', rounds: 8, shader: disc + shade },
    { fills: 'face', when: 'state', shader: disc + face },
  ],
  parts: [
    { draw: 'volume', within: { box: [1, 1, 0.42] }, shader: disc + dust },
    { draw: 'strokes', on: { sheet: [56, 4] }, shader: disc + flow },
    { draw: 'sparks', count: PLANETS.length, shader: disc + glow },
  ],
});
