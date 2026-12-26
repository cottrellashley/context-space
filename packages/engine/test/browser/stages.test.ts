import { describe, expect, it } from 'vitest';
import { DESK } from './browser.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

describe('two stages on a page', () => {
  it('each keep a time and a place of their own', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const [top, foot] = [document.createElement('div'), document.createElement('div')];
      for (const host of [top, foot]) {
        host.style.height = '400px';
        document.body.append(host);
      }
      const a = await lab.set({ world: 'ball', host: top });
      const b = await lab.set({ world: 'ball', host: foot, ago: 1e9 });
      await lab.rest();
      const before = b.drawn.length;
      a.stage.clock.travel(2e9, 0.3);
      a.stage.go('stone');
      await lab.rest();
      return {
        a: [a.stage.clock.ago, a.stage.camera.held.path],
        b: [b.stage.clock.ago, b.stage.camera.held.path],
        more: b.drawn.length - before,
      };
    });
    expect(seen).toEqual({ a: [2e9, 'stone'], b: [1e9, ''], more: 0 });
  });

  it('can share a clock, which then runs once and moves them both', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const { Clock, tempo } = lab.engine;
      const run = async (many: number) => {
        const clock = new Clock({ tempo: tempo([0, 1e9, 2e9, 3e9, 4e9, 5e9]), ago: 1e9 });
        const hosts = Array.from({ length: many }, () => document.createElement('div'));
        for (const host of hosts) {
          host.style.height = '250px';
          document.body.append(host);
        }
        const sets = [];
        for (const host of hosts) sets.push(await lab.set({ world: 'ball', host, clock }));
        await lab.rest();
        clock.glide(3);
        await lab.rest();
        const shown = sets.map(({ drawn }) => drawn.at(-1)!.ago);
        for (const set of sets) set.end();
        for (const host of hosts) host.remove();
        return { ago: clock.ago, shown };
      };
      return { one: await run(1), three: await run(3) };
    });
    // the glide is as long for three as for one, but for how the pictures fell
    expect(seen.three.ago / seen.one.ago).toBeCloseTo(1, 1);
    expect(seen.one.ago).toBeGreaterThan(1.8e9);
    expect(seen.three.shown).toEqual([seen.three.ago, seen.three.ago, seen.three.ago]);
  });
});

describe('a stage that is ended', () => {
  it('leaves nothing behind', async () => {
    const { page } = await open(DESK);
    const seen = await page.evaluate(async () => {
      const { inkLayer } = lab.engine;
      const host = document.createElement('div');
      host.style.height = '500px';
      document.body.append(host);
      const glass: import('../../src/index.ts').Layer<'webgl2'> = {
        name: 'glass',
        kind: 'webgl2',
        rate: 20,
        draw: () => false,
      };
      const before = { ears: new Set(lab.watched.ears.keys()), host: host.outerHTML };
      const set = await lab.set({ world: 'chart', host, layers: [glass, inkLayer()] });
      const gl = host.querySelector('canvas')!.getContext('webgl2')!;
      set.stage.clock.play(0.5);
      host.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, cancelable: true }));
      await lab.frames(10);
      set.end();
      // whatever a stage had under way is over at once, and not when it next comes round
      const { watched } = lab;
      const left = [...watched.ears].filter(([ear]) => !before.ears.has(ear)).map(([, name]) => name);
      return {
        left,
        waiting: watched.waiting.size,
        timers: watched.timers.size,
        host: [host.outerHTML, before.host],
        pixels: [...watched.canvases].reduce((sum, c) => sum + c.width * c.height, 0),
        glass: gl.isContextLost(),
      };
    });
    expect(seen.left).toEqual([]);
    expect(seen.waiting).toBe(0);
    expect(seen.timers).toBe(0);
    expect(seen.host[0]).toBe(seen.host[1]);
    expect(seen.pixels).toBe(0);
    expect(seen.glass).toBe(true);
  });
});
