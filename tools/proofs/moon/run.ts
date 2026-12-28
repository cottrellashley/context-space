/** Draws the young Moon from its form, with the new engine, and its ground on a ball. */
import {
  type Form,
  type Frame,
  type Moment,
  metres,
  moment,
  type Now,
  type Record,
  SECONDS,
  secondsLater,
  type Vec3,
  type View,
} from '@hkp/contract';
import { type Fields, mapsFrom } from '@hkp/data';
import { Brush, heldNow, Painter, type Picture, roomOf, STRAIGHT, seenOn, unit } from '@hkp/engine';

const MOON = metres('1737.4 km');
const FRAME = { id: 'moon', kind: 'space' } as unknown as Frame;
const FIRST = moment('4600 Ma');

export interface Look {
  /** How many million years ago. */
  readonly age: number;
  /** Degrees round and up, and how many radii of the Moon the view is wide. */
  readonly turn: number;
  readonly lift: number;
  readonly across: number;
  /** Where the middle of the view is, in radii of the Moon. */
  readonly at?: Vec3;
  /** Where the Sun stands, in degrees round and up. */
  readonly sun?: readonly [number, number];
  /** Million years that go by in a second. */
  readonly pace?: number;
}

export const makeRun = async (
  device: GPUDevice,
  form: Form,
  record: Record,
  file: (name: string) => Promise<ArrayBuffer>,
  fields: Fields,
  format: GPUTextureFormat,
) => {
  const painter = await Painter.make(device, format, { maps: mapsFrom(fields) });
  const brush = await Brush.make(painter.tray, form, file, record.files);
  const numbers = Object.fromEntries(
    Object.entries(form.asks ?? {}).map(([name, ask]) => [name, ask.usual ?? 0]),
  );

  /** Everything that a picture of the Moon follows from. */
  const picture = (look: Look, w: number, h: number): Picture => {
    const { age, turn, lift, across, at = [0, 0, 0], sun = [-68, 10], pace = 0 } = look;
    const when: Moment = secondsLater(FIRST, (4600 - age) * 1e6 * SECONDS);
    const wide = across * MOON;
    const middle = at.map((x) => x * MOON) as unknown as Vec3;
    const view: View = { ...{ in: 'moon', at: middle, across: wide, when }, turn, lift };
    const room = roomOf(view, FRAME, { turn: 0, lift: 45 }, [w, h]);
    const years = pace * 1e6;
    const now: Now = { ...heldNow(when, wide, middle, 'moon'), pace: years, shutter: Math.abs(years) / 60 };
    const state = brush.state(now, record, MOON, numbers);
    const from = at.map((x) => -x / across) as unknown as Vec3;
    const [round, up] = sun.map((d) => (d * Math.PI) / 180) as [number, number];
    const toward = unit([Math.cos(up) * Math.cos(round), Math.cos(up) * Math.sin(round), Math.sin(up)]);
    return {
      ...{ room, now },
      light: {
        sun: toward,
        sunlight: [0.75, 0.75, 0.75],
        sky: [0, 0, 0],
        exposure: 2.4,
        night: 1,
      },
      things: [
        {
          ...{ brush, pose: () => ({ at: from, axes: STRAIGHT, by: 1 / across }), state },
          globe: { id: 'moon', radii: [MOON, MOON], when },
        },
      ],
      // its highest hills stand out by a hundredth of its radius
      ...{ shaded: { spots: seenOn(room, from, 1 / across, 0.01 / across), on: from }, hollow: 0 },
    };
  };

  return {
    painter,
    bytes: () => brush.bytes + painter.bytes,
    draw(target: GPUTextureView, w: number, h: number, look: Look): void {
      painter.paint(target, w, h, picture(look, w, h));
    },
  };
};
