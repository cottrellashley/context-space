/** The things of the birth of the Solar System, and how bright those are that glow. */
import { type Frame, type Moment, moment, type Record, SECONDS, secondsBetween } from '@hkp/contract';
import { eased, mix } from '@hkp/engine';
import impact from '../../../content/assets/great-impact/asset.json';
import blows from '../../../content/assets/moon-blows/asset.json';
import worlds from '../../../content/assets/small-worlds/asset.json';
import disc from '../../../content/assets/solar-birth-disc/asset.json';
import earth from '../../../content/assets/young-earth/asset.json';
import discForm from '../../../content/forms/dust-disc/dust-disc.ts';
import impactForm from '../../../content/forms/great-impact/great-impact.ts';
import moonForm from '../../../content/forms/moon-blows/moon-blows.ts';
import worldsForm from '../../../content/forms/small-worlds/small-worlds.ts';
import earthForm from '../../../content/forms/young-earth/young-earth.ts';
import earthFrame from '../../../content/frames/earth.json';
import bothFrame from '../../../content/frames/earth-moon.json';
import galaxyFrame from '../../../content/frames/milky-way.json';
import moonFrame from '../../../content/frames/moon.json';
import systemFrame from '../../../content/frames/solar-system.json';
import universeFrame from '../../../content/frames/universe.json';
import type { Asset } from './scene.ts';

export const FRAMES = [
  universeFrame,
  galaxyFrame,
  systemFrame,
  bothFrame,
  earthFrame,
  moonFrame,
] as unknown as readonly Frame[];

/** All of them. `file` gets a file of the asset in a folder of that name. */
export const assets = (file: (folder: string, name: string) => Promise<ArrayBuffer>): readonly Asset[] =>
  (
    [
      ['solar-birth-disc', disc, discForm],
      ['small-worlds', worlds, worldsForm],
      ['great-impact', impact, impactForm],
      ['young-earth', earth, earthForm],
      ['moon-blows', blows, moonForm],
    ] as const
  ).map(([folder, record, form]) => ({
    record: record as unknown as Record,
    form,
    file: (name) => file(folder, name),
  }));

/** How bright a face so hot is, against white paper in the Sun. */
const bright = (kelvin: number) => (46_239 * Math.expm1(26_560 / 5772)) / Math.expm1(26_560 / kelvin);

/** What a form tells of a date while time stands still. */
const plain = (form: Asset['form'], record: Record, radius: number) => {
  const usual = Object.fromEntries(Object.entries(form.asks!).map(([n, a]) => [n, a.usual ?? 0]));
  const the = { record, radius, numbers: { ...usual, ...record.numbers } };
  return (when: Moment) => form.state!({ when, shutter: 0 } as never, the as never);
};

export const SHINES = {
  'great-impact': async ({ file, record }: Asset) => {
    // how much of the Earth has melted at each kept moment, and how hot that is
    const middles = new Float32Array(await file(record.files!.middles!));
    const rows = middles.length / 40;
    const touched = moment((record.body as { touched: string }).touched);
    const touch = record.numbers!.touch as number;
    return (when: Moment) => {
      const hour = touch + secondsBetween(touched, when) / 3600;
      let k = 0;
      while (k < rows - 2 && middles[(k + 1) * 40 + 3]! <= hour) k++;
      const [a, b] = [middles[k * 40 + 3]!, middles[(k + 1) * 40 + 3]!];
      const f = Math.min(1, Math.max(0, (hour - a) / (b - a)));
      const [much, warm] = [36, 37].map(
        (i) => middles[k * 40 + i]! * (1 - f) + middles[(k + 1) * 40 + i]! * f,
      );
      const heat = 250 * 2 ** (6 * warm!);
      // as in the form, it cools to the heat of rock vapour in the last hours
      const settled = eased(11.5, 15.1, hour);
      const melted = 1150 + 1250 * (1 - Math.exp(-Math.max(heat - 2300, 0) / 3000));
      return much! * bright(mix(melted, 2150, settled));
    };
  },
  'moon-blows': async ({ form, record }: Asset) => {
    const state = plain(form, record, 1.7374e6);
    return (when: Moment) => {
      const { fresh, bare } = state(when) as { fresh: number; bare: number };
      return fresh * bright(2100) + bare * 0.05;
    };
  },
  'young-earth': async ({ form, record }: Asset) => {
    const state = plain(form, record, 6.371e6);
    return (when: Moment) => {
      const { vapour, molten } = state(when) as { vapour: number; molten: number };
      return vapour * bright(2150) + (1 - vapour) * molten * 0.05;
    };
  },
};
export const years = (a: Moment, b: Moment) => secondsBetween(a, b) / SECONDS;
