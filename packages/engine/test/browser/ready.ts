import type { Page } from 'playwright-core';
import type { Frame } from '../../src/index.ts';
import type { Drawn } from './page/lab.ts';

/** A drag over this many pixels is one step of time, on a phone that is 844 tall. */
export const STEP = 844 * 0.16;

/** What of a setting can be sent to the page from here. */
interface Plain {
  readonly world?: 'ball' | 'chart' | 'nest' | 'knob' | 'slab' | 'planet' | 'broken';
  readonly ago?: number;
  readonly fill?: number;
  readonly controls?: { readonly time?: boolean; readonly depth?: boolean; readonly hands?: boolean };
}

/** Put a world on the page to try a hand on, and give back what a test asks of it. */
export async function ready(page: Page, setting: Plain = {}) {
  await page.evaluate(async (given) => {
    await lab.set(given);
    await lab.frames(2);
  }, setting as object);
  const now = () =>
    page.evaluate(() => {
      const { clock, camera, chosen } = lab.sets[0]!.stage;
      return { ago: clock.ago, steps: clock.pace.stepAt(clock.ago), held: camera.held.path, chosen };
    });
  return {
    ago: async (): Promise<number> => (await now()).ago,
    /** How many steps back in time it is, at the pace of the moment. */
    steps: async (): Promise<number> => (await now()).steps,
    held: async (): Promise<string> => (await now()).held,
    chosen: async (): Promise<string | undefined> => (await now()).chosen,
    /** Where a thing is on the screen. */
    frame: async (path = ''): Promise<Frame> => {
      const frame = await page.evaluate((p) => lab.frameOf(lab.sets[0]!, p), path);
      if (!frame) throw new Error(`There is no ${path} on the screen.`);
      return frame;
    },
    /** What the reader has done to a thing. */
    hand: <T>(path = ''): Promise<T> =>
      page.evaluate((p) => {
        const { world } = lab.sets[0]!.stage;
        return world.handOf(world.find(p)!);
      }, path) as Promise<T>,
    drawn: (): Promise<Drawn[]> => page.evaluate(() => lab.sets[0]!.drawn),
    /** Wait until time and the camera have stopped. */
    settle: (): Promise<boolean> => page.evaluate(() => lab.settle()),
    frames: (n: number): Promise<void> => page.evaluate((count) => lab.frames(count), n),
    zoom: async (by: number): Promise<void> => {
      await page.evaluate((much) => {
        const { stage } = lab.sets[0]!;
        stage.camera.zoom(much);
        stage.wake();
      }, by);
      await page.evaluate(() => lab.settle());
    },
  };
}
