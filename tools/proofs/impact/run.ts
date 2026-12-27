/**
 * Draws the great impact from its form. The new engine lays down the faces of the worlds and draws them with its ink. What it
 * cannot do yet is done here: the ways of bits that were kept, and how far the eye closes when a world glows.
 */
import {
  type Form,
  type Frame,
  type Moment,
  metres,
  moment,
  type Now,
  type Record,
  reader,
  SECONDS,
  secondsLater,
  type Track,
  type Vec3,
  type View,
} from '@hkp/contract';
import { Brush, heldNow, Painter, type Picture, roomOf, STRAIGHT, unit } from '@hkp/engine';
import { PAGE, pageOf, pensOf, withFiles } from '../pens/pens.ts';

const EARTH = metres('6371 km');
/** The way to the Sun in the axes of the computation, and what arrives from it. It was a third weaker than today. */
const SUN: Vec3 = unit([-0.62, -0.7, 0.36]);
const SUNLIGHT: Vec3 = [0.7, 0.7, 0.7];

const FRAME = { id: 'earth-moon', kind: 'space' } as unknown as Frame;

export interface Look {
  /** Hours since the two worlds touched. */
  readonly hour: number;
  /** Degrees round and up, and how many radii of the Earth the view is wide. */
  readonly turn: number;
  readonly lift: number;
  readonly across: number;
  /** Hours that go by in a second. */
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
  const solid = form.parts.filter((p) => p.draw === 'solid');
  const brush = await Brush.make(painter.tray, withFiles(form, record.files!, solid), file);
  const numbers = Object.fromEntries(
    Object.entries(form.asks ?? {}).map(([name, ask]) => {
      const track = record.numbers?.[name] as Track | undefined;
      return [name, track === undefined ? () => ask.usual! : reader(track)];
    }),
  );
  // how much of the Earth has melted at each kept moment, and how hot that is
  const middles = new Float32Array(await file(record.files!.middles!));
  const dazzle = (hour: number): number => {
    const rows = middles.length / 40;
    let k = 0;
    while (k < rows - 2 && middles[(k + 1) * 40 + 3]! <= hour) k++;
    const [a, b] = [middles[k * 40 + 3]!, middles[(k + 1) * 40 + 3]!];
    const f = Math.min(1, Math.max(0, (hour - a) / (b - a)));
    const [much, warm] = [36, 37].map((i) => middles[k * 40 + i]! * (1 - f) + middles[(k + 1) * 40 + i]! * f);
    const heat = 250 * 2 ** (6 * warm!);
    const face = 1150 + 1250 * (1 - Math.exp(-Math.max(heat - 2300, 0) / 3000));
    return (much! * 46_239 * Math.expm1(26_560 / 5772)) / Math.expm1(26_560 / face);
  };

  const [strokes, page] = await Promise.all([
    pensOf(device, painter, brush, form, 8),
    pageOf(device, painter, format),
  ]);
  const touched = moment((record.body as { touched: string }).touched);
  /** Everything that a picture of the impact follows from. */
  const picture = ({ hour, turn, lift, across, pace = 0 }: Look, w: number, h: number): Picture => {
    const when: Moment = secondsLater(touched, hour * 3600);
    const wide = across * EARTH;
    const view: View = { ...{ in: 'earth-moon', at: [0, 0, 0], across: wide, when }, turn, lift };
    const r = roomOf(view, FRAME, { turn: 0, lift: 45 }, [w, h]);
    const held = heldNow(when, wide, [0, 0, 0], 'earth-moon');
    const now: Now = { ...held, pace: (pace * 3600) / SECONDS, shutter: (Math.abs(pace) * 60) / SECONDS };
    const told = Object.fromEntries(Object.entries(numbers).map(([name, f]) => [name, f(when) as number]));
    const state = brush.state(now, record, EARTH, told);
    // an eye closes as things get brighter, but not all the way
    const exposure = 1.15 * (1 + dazzle(state.hour as number) / 0.3) ** -0.66;
    return {
      ...{ room: r, now },
      light: { sun: SUN, sunlight: SUNLIGHT, sky: [0.004, 0.004, 0.005], exposure, night: 1 },
      things: [{ brush, pose: () => ({ at: [0, 0, 0], axes: STRAIGHT, by: 1 / across }), state }],
      shaded: { half: [7 / across, 7 / across], low: -2 / across, high: 2 / across },
      hollow: 0.01,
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
