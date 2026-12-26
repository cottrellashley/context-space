import { describe, expect, it } from 'vitest';
import { useLab } from './use-lab.ts';

const open = useLab();

describe('a WebGL context that is lost', () => {
  it('leaves the rest of the picture standing, and is drawn on again when it comes back', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const told: string[] = [];
      let gl: WebGL2RenderingContext | undefined;
      const field: import('../../src/index.ts').Layer<'webgl2'> = {
        name: 'field',
        kind: 'webgl2',
        start(context) {
          gl = context;
          told.push('start');
        },
        draw(context) {
          told.push(context.isContextLost() ? 'draw on nothing' : 'draw');
          context.clearColor(1, 0, 0, 1);
          context.clear(context.COLOR_BUFFER_BIT);
          return false;
        },
        stop() {
          told.push('stop');
        },
      };
      const set = await lab.set({ world: 'ball', layers: [field, lab.engine.inkLayer()] });
      const loss = gl!.getExtension('WEBGL_lose_context')!;
      const first = told.splice(0);
      loss.loseContext();
      await lab.frames(3);
      const [lost, ink] = [told.splice(0), lab.inked(set)];
      set.stage.clock.step(0.1);
      await lab.frames(3);
      const without = told.splice(0);
      loss.restoreContext();
      await lab.frames(5);
      const back = told.splice(0);
      // and it is lost once more, and the stage is ended before it comes back
      gl!.getExtension('WEBGL_lose_context')!.loseContext();
      await lab.frames(3);
      told.length = 0;
      set.end();
      return { first, lost, ink, without, back, end: told };
    });
    expect(seen.first[0]).toBe('start');
    expect(new Set(seen.first.slice(1))).toEqual(new Set(['draw']));
    expect(seen.lost).toEqual(['stop']);
    expect(seen.ink).toBeGreaterThan(0.001);
    expect(seen.without).toEqual([]);
    expect(seen.back[0]).toBe('start');
    expect(seen.back[1]).toBe('draw');
    expect(seen.end).toEqual([]);
  });
});

describe('a 2D canvas that is lost', () => {
  it('is drawn on again when it comes back, with every drawing that was kept', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const set = await lab.set({ world: 'ball', fill: 0.5 });
      await lab.rest();
      const before = lab.inked(set);
      const canvas = set.host.querySelector('canvas')!;
      // as when a phone takes the memory of a page that is out of sight: what was on every canvas is gone
      for (const one of lab.watched.canvases) {
        const { width, height } = one;
        one.getContext('2d')!.clearRect(0, 0, width, height);
      }
      canvas.dispatchEvent(new Event('contextlost', { cancelable: true }));
      await lab.frames(2);
      canvas.dispatchEvent(new Event('contextrestored'));
      await lab.rest();
      return { before, after: lab.inked(set) };
    });
    expect(seen.before).toBeGreaterThan(0.001);
    expect(seen.after).toBeCloseTo(seen.before, 6);
  });
});

describe('a drawing with a mistake in it', () => {
  it('spoils neither what is beside it nor what comes after it', async () => {
    const { page, errors } = await open();
    const seen = await page.evaluate(async () => {
      const { make, broken } = lab.worlds;
      const page = make(
        'page',
        { draw: () => {} },
        {
          parts: [
            { id: 'broken', asset: 'broken', is: 'inside', at: { x: 0, y: -0.25, size: 0.4 }, opens: [1, 2] },
            { id: 'stone', asset: 'grain', is: 'inside', at: { x: 0, y: 0.25, size: 0.4 }, opens: [1, 2] },
          ],
        },
      );
      const set = await lab.set({ assets: [page, broken, lab.fixtures.grain], fill: 0.9, ago: 0.5e9 });
      const share = () => {
        const { x, y } = lab.frameOf(set, 'stone')!;
        return [lab.inkAt(set, x, y)[3]!, lab.inked(set)] as const;
      };
      const well = share();
      const drawn = set.drawn.length;
      // through the moments at which it cannot be drawn, and out again on the other side
      set.stage.clock.set(1.5e9);
      await lab.frames(4);
      const bad = share();
      const { clock } = set.stage;
      clock.glide(0.4);
      await lab.settle(set);
      const during = set.drawn.length - drawn;
      clock.set(0.5e9);
      await lab.rest();
      return { well, bad, after: share(), during };
    });
    expect(seen.well[0]).toBe(255);
    // the stone beside it is still whole
    expect(seen.bad[0]).toBe(255);
    expect(seen.during).toBeGreaterThan(10);
    expect(seen.after[0]).toBe(255);
    expect(seen.after[1]).toBeCloseTo(seen.well[1], 6);
    // it is said once, and not for every picture
    const said = errors.splice(0);
    expect(said.length).toBe(1);
    expect(said[0]).toContain('broken');
  });
});

describe('a layer with a mistake in it', () => {
  it('is no reason for the others to go without', async () => {
    const { page, errors } = await open();
    const seen = await page.evaluate(async () => {
      const bad: import('../../src/index.ts').Layer<'2d'> = {
        name: 'bad',
        kind: '2d',
        place: () => {
          throw new Error('It does not know where its words are.');
        },
        draw: () => {
          throw new Error('It cannot draw.');
        },
      };
      const set = await lab.set({ world: 'ball', layers: [bad, lab.engine.inkLayer()] });
      const { clock } = set.stage;
      const before = [lab.inked(set), set.drawn.length] as const;
      clock.glide(1);
      await lab.settle(set);
      return { ink: before[0], more: set.drawn.length - before[1], ago: clock.ago };
    });
    expect(seen.ink).toBeGreaterThan(0.001);
    expect(seen.more).toBeGreaterThan(10);
    expect(seen.ago).toBeGreaterThan(0);
    const said = errors.splice(0);
    expect(said.length).toBe(1);
    expect(said[0]).toContain('bad');
  });
});

describe('a page that is put away', () => {
  it('takes up where it was and does not leap ahead', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const set = await lab.set({ world: 'chart', fill: 0.97, ago: 1e6 });
      const { clock } = set.stage;
      clock.play(0.5);
      await lab.frames(10);
      // the browser gives no pictures to a page that is not seen
      const { requestAnimationFrame: ask } = window;
      const waiting: FrameRequestCallback[] = [];
      window.requestAnimationFrame = (call) => waiting.push(call);
      await new Promise((done) => setTimeout(done, 100));
      const before = clock.pace.stepAt(clock.ago);
      const drawn = set.drawn.length;
      await new Promise((done) => setTimeout(done, 900));
      const away = set.drawn.length - drawn;
      window.requestAnimationFrame = ask;
      for (const call of waiting) ask(call);
      await lab.frames(1);
      const after = clock.pace.stepAt(clock.ago);
      await lab.frames(10);
      const on = clock.pace.stepAt(clock.ago);
      return { away, leap: after - before, on: on - after };
    });
    expect(seen.away).toBe(0);
    expect(seen.leap).toBeLessThan(0.06);
    expect(seen.on).toBeGreaterThan(0.03);
  });
});
