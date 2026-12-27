/** Draws the young Moon from its form, with the new engine's room, the pens of the proofs, and its ground on a ball. */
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
import type { Fields } from '@hkp/data';
import { Brush, heldNow, Painter, type Picture, roomOf, STRAIGHT, unit } from '@hkp/engine';
import { mapsOf, onBall } from '../pens/globe.ts';
import { PAGE, pageOf, pensOf, withFiles } from '../pens/pens.ts';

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
  const painter = await Painter.make(device, PAGE);
  const whole = onBall(withFiles(form, record.files!, form.parts), await mapsOf(fields, 'moon'), 360);
  const brush = await Brush.make(
    painter.tray,
    { ...whole, parts: whole.parts.filter((p) => p.draw === 'solid') },
    file,
  );
  const [strokes, page] = await Promise.all([
    pensOf(device, painter, brush, whole, 0),
    pageOf(device, painter, format),
  ]);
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
      things: [{ brush, pose: () => ({ at: from, axes: STRAIGHT, by: 1 / across }), state }],
      ...{ shaded: { half: [1.05 / across, 1.05 / across], low: -1.05 / across, high: 1.05 / across } },
      hollow: 0.004,
    };
  };

  return {
    painter,
    bytes: () => brush.bytes + painter.bytes,
    draw(target: GPUTextureView, w: number, h: number, look: Look): void {
      painter.paint(page.of(w, h).createView(), w, h, picture(look, w, h));
      page.show(target, strokes);
    },
  };
};
