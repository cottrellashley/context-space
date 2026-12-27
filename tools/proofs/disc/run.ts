/** Draws the disc that the planets formed in from its form, with the new engine. */
import {
  type Form,
  type Frame,
  type Keys,
  type Moment,
  metres,
  moment,
  type Now,
  type Record,
  reader,
  type Track,
  type Vec3,
  type View,
} from '@hkp/contract';
import {
  Brush,
  heldNow,
  Painter,
  type Picture,
  roomOf,
  STAR,
  STRAIGHT,
  starlight,
  starOf,
  starState,
} from '@hkp/engine';
import frame from '../../../content/frames/solar-system.json';

const AU = metres('1 au');
const FRAME = frame as unknown as Frame;

export interface Look {
  /** Million years after the first solids. */
  readonly m: number;
  /** Degrees round and up, and how many au the view is wide. */
  readonly turn: number;
  readonly lift: number;
  readonly across: number;
  /** Years that go by in a second. */
  readonly pace?: number;
}

/** So many million years after the first solids. */
export const after = (million: number): Moment => moment(`${4568.42 - million} Ma`);

export const makeRun = async (
  device: GPUDevice,
  form: Form,
  record: Record,
  file: (name: string) => Promise<ArrayBuffer>,
  format: GPUTextureFormat,
  finer = 1,
) => {
  const painter = await Painter.make(device, format);
  const [brush, star] = await Promise.all([
    Brush.make(painter.tray, form, file, record.files, finer),
    Brush.make(painter.tray, STAR),
  ]);
  const sun = starOf(FRAME.lamp!);
  const usual = Object.fromEntries(Object.entries(form.asks ?? {}).map(([n, a]) => [n, a.usual ?? 0]));
  const readers = Object.entries(record.numbers ?? {}).map(
    ([n, t]) => [n, reader(t as Track | Keys)] as const,
  );
  const radius = metres((record.regions[0]!.region.place as { radius: string }).radius);

  /** Everything that a picture of the disc follows from. */
  const picture = ({ m, turn, lift, across, pace = 0 }: Look, w: number, h: number): Picture => {
    const when = after(m);
    const wide = across * AU;
    const view: View = { ...{ in: 'solar-system', at: [0, 0, 0], across: wide, when }, turn, lift };
    const room = roomOf(view, FRAME, { turn: 0, lift: 45 }, [w, h]);
    const held = heldNow(when, wide, [0, 0, 0], 'solar-system');
    const now: Now = { ...held, pace, shutter: Math.abs(pace) / 60 };
    const numbers = { ...usual, ...Object.fromEntries(readers.map(([n, r]) => [n, r(when)])) };
    const its = sun(when);
    const here = { at: [0, 0, 0] as Vec3, axes: STRAIGHT };
    // the eye opens as the view gets wider, because light falls off with the distance from the star
    const open = across / 12.7;
    return {
      ...{ room, now },
      light: {
        ...{ sun: [0, 0, 1], sunlight: [0, 0, 0], sky: [0, 0, 0], night: 1 },
        exposure: 20 * Math.min(open, 1) ** 0.8 * Math.max(open, 1) ** 0.55,
        lamp: { at: [0, 0, 0], radius: its.radius / wide, light: starlight(its, wide) },
      },
      things: [
        {
          ...{ brush, state: brush.state(now, record, radius, numbers) },
          pose: () => ({ ...here, by: radius / wide }),
        },
        { brush: star, state: starState(its), pose: () => ({ ...here, by: its.radius / wide }) },
      ],
      ...{ shaded: { half: [1, 1], low: -1, high: 1 }, hollow: 0.01 },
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
