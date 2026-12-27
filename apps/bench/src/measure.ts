/** Runs that a person would make, drawn as fast as they come, with how long the chip and the page took for each picture. */
import type { MomentText } from '@hkp/contract';
import type { Left, Painter } from '@hkp/engine';
import type { Look } from './sounion.ts';

/** Draws a view, and says what is not done yet. `pace` is how many years go by in a second, and `clock` counts seconds. */
export type Paint = (
  ...[look, size, view, pace, clock]: [Look, readonly [number, number], GPUTextureView, number, number]
) => Left;

/** One of the ways to draw. */
export interface Way {
  readonly name: string;
  readonly painter: Painter;
  readonly paint: Paint;
}

const part = (all: readonly number[], at: number): number =>
  Number(
    (all.toSorted((a, b) => a - b)[Math.min(all.length - 1, Math.floor(all.length * at))] ?? 0).toFixed(2),
  );

/** Lets the page breathe. It does not wait for the screen, because a browser holds that back while nobody looks. */
const next = (): Promise<void> => {
  const { port1, port2 } = new MessageChannel();
  return new Promise((done) => {
    port1.onmessage = () => done();
    port2.postMessage(0);
  });
};

/** The year in words that a moment can be made of. */
export const dayOf = (year: number): MomentText => {
  const whole = Math.floor(year);
  const month = Math.min(12, Math.floor((year - whole) * 12) + 1);
  const day = Math.min(28, Math.floor(((year - whole) * 12 + 1 - month) * 28) + 1);
  return `${whole}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/** What happens in each run, 60 pictures to a second. */
export const RUNS: Readonly<{
  [name: string]: {
    readonly pictures: number;
    readonly pace?: number;
    readonly at: (i: number, from: Look) => Look;
  };
}> = {
  'the hour goes by': { pictures: 60, at: (i, l) => ({ ...l, hour: 7 + i / 6 }) },
  'one width a second': {
    pictures: 120,
    at: (i, l) => ({ ...l, east: (i / 60) * l.across, north: (i / 90) * l.across }),
  },
  'twice as close every half second': {
    pictures: 105,
    at: (i, l) => ({ ...l, across: 150 * 2 ** (-i / 30) }),
  },
  'twice as far every half second': { pictures: 105, at: (i, l) => ({ ...l, across: 13.3 * 2 ** (i / 30) }) },
  'two years a second while it is built': {
    ...{ pictures: 150, pace: 2 },
    at: (i, l) => ({ ...l, when: dayOf(-443.5 + i / 30) }),
  },
  'a century a second': {
    pictures: 150,
    pace: 100,
    at: (i, l) => ({ ...l, when: dayOf(-430 + (i * 100) / 60) }),
  },
};

export const measured = async (
  device: GPUDevice,
  format: GPUTextureFormat,
  ways: readonly Way[],
  from: Look,
  size: readonly [number, number],
): Promise<readonly object[]> => {
  const target = device.createTexture({
    ...{ size: [...size], format, usage: GPUTextureUsage.RENDER_ATTACHMENT },
  });
  const view = target.createView();
  const out: object[] = [];
  let clock = 0;
  const one = async (way: Way, look: Look, pace = 0) => {
    const began = performance.now();
    clock += 1 / 60;
    const left = way.paint(look, size, view, pace, clock);
    const page = performance.now() - began;
    await device.queue.onSubmittedWorkDone();
    await way.painter.timer.coming;
    await next();
    return { left, page, chip: way.painter.timer.whole };
  };
  for (const [run, { pictures, pace, at }] of Object.entries(RUNS)) {
    for (const way of ways) {
      // the run begins at rest, with all that it shows in place
      for (let i = 0; i < 400; i++) {
        const { missing, soon, rough } = (await one(way, at(0, from))).left;
        if (missing + soon + rough === 0 && i > 40) break;
      }
      const [chip, page, passes] = [[] as number[], [] as number[], new Map<string, number[]>()];
      let [without, most] = [0, 0];
      for (let i = 0; i < pictures; i++) {
        const p = await one(way, at(i, from), pace);
        chip.push(p.chip);
        page.push(p.page);
        if (p.left.missing) without++;
        most = Math.max(most, p.left.missing);
        for (const [name, ms] of way.painter.timer.last) passes.set(name, [...(passes.get(name) ?? []), ms]);
      }
      out.push({
        ...{ size: size.join('x'), run, how: way.name },
        ...{ chip: [part(chip, 0.5), part(chip, 0.95), part(chip, 1)] },
        ...{ page: [part(page, 0.5), part(page, 0.95), part(page, 1)] },
        ...{ waiting: `${without} of ${pictures}`, most },
        passes: Object.fromEntries(
          [...passes].map(([name, all]) => [name, [part(all, 0.5), part(all, 0.95)]]),
        ),
      });
    }
  }
  target.destroy();
  return out;
};

/**
 * Draws a run as a sheet of small pictures, four in a row, to see how each of them becomes the next. It starts at the
 * picture `from` and takes every `by`th one.
 */
export const filmed = async (
  device: GPUDevice,
  to: GPUTexture,
  way: Way,
  look: Look,
  { run, from = 0, by = 1 }: { readonly run: string; readonly from?: number; readonly by?: number },
): Promise<void> => {
  const { pace = 0, at } = RUNS[run]!;
  const size = [Math.floor(to.width / 4), Math.floor((to.width / 4) * 0.64)] as const;
  const { RENDER_ATTACHMENT, COPY_SRC } = GPUTextureUsage;
  const small = device.createTexture({
    ...{ size: [...size], format: to.format, usage: RENDER_ATTACHMENT | COPY_SRC },
  });
  const count = 4 * Math.floor(to.height / size[1]);
  // time runs for a while beforehand, so that the first picture is one from the middle
  for (let i = from - 60; i < from + count * by; i++) {
    way.paint(at(i, look), size, small.createView(), pace, i / 60);
    const k = (i - from) / by;
    if (k < 0 || !Number.isInteger(k)) continue;
    const encoder = device.createCommandEncoder();
    const origin = [(k % 4) * size[0], Math.floor(k / 4) * size[1]];
    encoder.copyTextureToTexture({ texture: small }, { texture: to, origin }, [...size]);
    device.queue.submit([encoder.finish()]);
  }
  await device.queue.onSubmittedWorkDone();
  small.destroy();
};
