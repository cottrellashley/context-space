/** The bench: the temple at Sounion, on a plot of ground. */
import {
  type Angle,
  type Form,
  type Frame,
  type MomentText,
  moment,
  type Record as Thing,
} from '@hkp/contract';
import { Brush, type Files, type Made, type Picture, type Tray, withMade } from '@hkp/engine';
import record from '../../../content/assets/temple-of-poseidon/asset.json' with { type: 'json' };
import { make, STANDS } from '../../../content/assets/temple-of-poseidon/make.ts';
import marble from '../../../content/assets/temple-of-poseidon/marble.wgsl?raw';
import { built } from '../../../content/forms/built/form.ts';
import { plot } from './ground.ts';
import { sceneOf } from './scene.ts';

/** Where the middle of the temple's floor is. The floor lies 71.28 m above the sea. */
const AT = [24.02459, 37.650212, 71.28] as const;
/** The model lies along x, to its front. North is y, and this is how far y is turned from it. */
export const TURN = record.facing - 90;
/** The form of the temple. Its shapes are the whole model. */
export const temple = (): Form => built({ id: 'temple', about: record.name, make, surface: marble });

export interface Look {
  readonly when: MomentText;
  /** Hours since midnight, by the Sun. */
  readonly hour: number;
  readonly across: number;
  readonly east?: number;
  readonly north?: number;
  readonly turn?: number;
  readonly lift?: number;
}

/** `files` brings what the build has made of the temple. Without it the browser makes the whole model itself. */
export const sounion = async (tray: Tray, frames: readonly Frame[], angle: Angle, files?: Files) => {
  const words = files && new TextDecoder().decode(await files('made.json'));
  const form = words ? withMade(temple(), JSON.parse(words) as Made) : temple();
  const [stones, ground] = await Promise.all([Brush.make(tray, form, files), Brush.make(tray, plot)]);
  const scene = sceneOf(frames, angle, [
    { brush: stones, record: record as unknown as Thing, at: AT, turn: TURN, reach: 45 },
    {
      ...{ brush: ground, record: record as unknown as Thing, at: AT, turn: TURN, reach: 570 },
      numbers: { half: 400, long: STANDS.long, wide: STANDS.wide, low: -3.6 },
    },
  ]);
  const picture = (
    { when, hour, across, east = 0, north = 0, ...way }: Look,
    size: readonly [number, number],
  ): Picture => {
    const day = moment(when);
    // noon by the Sun is earlier in the east
    const second = (hour - AT[0] / 15) * 3600;
    const at = [
      AT[0] + east / (111_320 * Math.cos((AT[1] * Math.PI) / 180)),
      AT[1] + north / 110_990,
      AT[2] + 4,
    ] as const;
    return scene({ at, across, when: moment({ day: day.day, second }), ...way }, size);
  };
  return { picture, bytes: stones.bytes + ground.bytes };
};
