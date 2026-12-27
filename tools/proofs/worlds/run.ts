/** Draws the small worlds from their form, with the new engine's room and the pens of the proofs. */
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
  type View,
} from '@hkp/contract';
import { Brush, heldNow, Painter, type Picture, roomOf, STRAIGHT } from '@hkp/engine';
import { PAGE, pageOf, pensOf, withFiles } from '../pens/pens.ts';

const AU = metres('1 au');
/** How many au go into 1 of the form's space. */
const RADIUS = 2.6;
const FRAME = { id: 'solar-system', kind: 'space' } as unknown as Frame;

export interface Look {
  /** Years before the last great blow. */
  readonly before: number;
  /** Degrees round and up, and how many au the view is wide. */
  readonly turn: number;
  readonly lift: number;
  readonly across: number;
  /** Where the middle of the view is, in au. */
  readonly at?: readonly [number, number, number];
  /** Years that go by in a second. */
  readonly pace?: number;
}

export const makeRun = async (
  device: GPUDevice,
  form: Form,
  record: Record,
  file: (name: string) => Promise<ArrayBuffer>,
  format: GPUTextureFormat,
) => {
  const painter = await Painter.make(device, PAGE);
  const brush = await Brush.make(painter.tray, withFiles(form, record.files!, []), file);
  const [strokes, page] = await Promise.all([
    pensOf(
      device,
      painter,
      brush,
      form,
      96,
      'Spark(vec3f(0.0), 0.00465 / state.au, vec3f(4000.0, 3300.0, 2200.0))',
    ),
    pageOf(device, painter, format),
  ]);
  const ends = moment((record.body as { ends: string }).ends);

  /** Everything that a picture of the worlds follows from. */
  const picture = (look: Look, w: number, h: number): Picture => {
    const { before, turn, lift, across, at = [0, 0, 0], pace = 0 } = look;
    const when: Moment = secondsLater(ends, -before * SECONDS);
    const wide = across * AU;
    const middle = at.map((x) => x * AU) as [number, number, number];
    const view: View = { ...{ in: 'solar-system', at: middle, across: wide, when }, turn, lift };
    const room = roomOf(view, FRAME, { turn: 0, lift: 45 }, [w, h]);
    const now: Now = { ...heldNow(when, wide, middle, 'solar-system'), pace, shutter: Math.abs(pace) / 60 };
    const state = brush.state(now, record, RADIUS * AU, {});
    const from = at.map((x) => -x / across) as [number, number, number];
    return {
      ...{ room, now },
      light: { sun: [0, 0, 1], sunlight: [0.7, 0.7, 0.7], sky: [0, 0, 0], exposure: 1, night: 1 },
      things: [{ brush, pose: () => ({ at: from, axes: STRAIGHT, by: RADIUS / across }), state }],
      ...{ shaded: { half: [1, 1], low: -1, high: 1 }, hollow: 0.01 },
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
