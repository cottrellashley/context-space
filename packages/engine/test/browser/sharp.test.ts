import { describe, expect, it } from 'vitest';
import { useLab } from './use-lab.ts';

const open = useLab();

describe('a device that is short of time', () => {
  it('draws with fewer pixels while things move, and with all of them when they rest', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      // it takes as long as there are pixels: about forty milliseconds for all of them
      const heavy: import('../../src/index.ts').Layer<'2d'> = {
        name: 'heavy',
        kind: '2d',
        draw(_, { dpr }) {
          const until = performance.now() + 4.4 * dpr ** 2;
          while (performance.now() < until);
          return false;
        },
      };
      const { stage, host } = await lab.set({ world: 'ball', layers: [heavy], controls: false });
      const canvas = host.querySelector('canvas')!;
      const widths = async (many: number, act: () => void) => {
        const found: number[] = [];
        stage.touched = true;
        for (let i = 0; i < many; i++) {
          act();
          await lab.frames(1);
          found.push(canvas.width);
        }
        stage.touched = false;
        await lab.rest();
        return { least: Math.min(...found), end: canvas.width };
      };
      let way = 1;
      const moved = await widths(90, () => {
        way = -way;
        stage.clock.step(0.02 * way + 0.001);
      });
      // a finger that comes down and is lifted again has moved nothing
      const touched = await widths(4, () => stage.wake());
      return { moved, touched };
    });
    expect(seen.moved.least).toBeLessThan(1000);
    expect(seen.moved.end).toBe(1170);
    expect(seen.touched).toEqual({ least: 1170, end: 1170 });
  });
});

describe('a finger that has come to rest on the glass', () => {
  it('has a picture under it that is as sharp as any', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const set = await lab.set({ world: 'chart', fill: 0.97, controls: false });
      const { stage } = set;
      const hurried = () => set.drawn.at(-1)!.hurried;
      stage.touched = true;
      for (let i = 0; i < 4; i++) {
        stage.camera.zoom(1.01, 195, 422);
        stage.wake();
        await lab.frames(1);
      }
      const moving = [hurried(), lab.differs(set)] as const;
      await lab.frames(30);
      const resting = [hurried(), lab.differs(set)] as const;
      stage.touched = false;
      return { moving, resting };
    });
    expect(seen.moving[0]).toBe(true);
    expect(seen.resting[0]).toBe(false);
    expect(seen.resting[1]).toBeLessThan(seen.moving[1] / 2);
  });
});
