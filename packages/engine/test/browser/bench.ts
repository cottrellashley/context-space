/**
 * How long a picture takes, and where the time goes: `npm run bench`, or `npm run bench depth` for the moves with that
 * word in them.
 *
 * A hundred bodies, small and large, on a phone of 390 by 844 with three pixels to one. It is run as fast as this
 * machine goes, and again with the processor slowed four times, which stands for a middling phone. The budget is 8 ms of
 * script for a picture without the slowing.
 *
 * There is no graphics chip here, so the processor also puts the ink on the canvas. On a phone the chip does that, and
 * the time beside the script is not the page's to spend. That part of it is told apart.
 */
import { PHONE, startLab, type Tab } from './browser.ts';

/** Close up to a town, at a time when it grows. It is larger than the screen, and another drawing in every picture. */
const INSIDE = "stage.clock.set(3e9); stage.go('town-3', { seconds: 0, fill: 2.6 })";
/** What moves, and what is looked at. The script is sent to the page as text, and `way` is 1 there and -1 back. */
const MOVES: Readonly<Record<string, { readonly act: string; readonly at?: string }>> = {
  'time, slowly': { act: 'stage.clock.step(0.006 * way)' },
  'time, quickly': { act: 'stage.clock.step(0.04 * way)' },
  'depth, in and out': { act: 'stage.camera.zoom(Math.exp(0.016 * way), 150, 300)' },
  'across, in both': { act: 'stage.camera.pan(5 * way, 4 * way)' },
  'time and depth': {
    act: 'stage.clock.step(0.02 * way); stage.camera.zoom(Math.exp(0.016 * way), 150, 300)',
  },
  'close to: time': { act: 'stage.clock.step(0.006 * way)', at: 'stage.camera.zoom(3.2, 150, 300)' },
  'close to: depth': {
    act: 'stage.camera.zoom(Math.exp(0.016 * way), 150, 300)',
    at: 'stage.camera.zoom(3.2, 150, 300)',
  },
  'inside a town: time': {
    act: 'stage.clock.step(0.006 * way)',
    at: INSIDE,
  },
  'inside a town: across': {
    act: 'stage.camera.pan(5 * way, 4 * way)',
    at: INSIDE,
  },
  'nothing but what lives': { act: '' },
};

/** Milliseconds for each picture. */
interface Timing {
  readonly script: number[];
  /** Of the script, what went on finding what is on the screen, and on putting ink on the canvas. */
  readonly survey: number[];
  readonly raster: number[];
  /** From one picture to the next. */
  readonly apart: number[];
  readonly bodies: number;
  /** The fewest pixels that were used, as a share of what the screen has in a line. */
  readonly least: number;
}

async function measure(tab: Tab, name: string, pictures: number): Promise<Timing> {
  await tab.page.evaluate(() => {
    for (const set of lab.sets) set.end();
    lab.sets.length = 0;
  });
  return tab.page.evaluate(
    async ({ act, at, count }) => {
      const spent = { survey: 0, raster: 0 };
      const timed = (part: keyof typeof spent, of: object, method: string): (() => void) => {
        const own = of as Record<string, (...args: unknown[]) => unknown>;
        const real = own[method]!;
        own[method] = function (this: unknown, ...args: unknown[]) {
          const began = performance.now();
          const given = real.apply(this, args);
          spent[part] += performance.now() - began;
          return given;
        };
        return () => {
          own[method] = real;
        };
      };
      const set = await lab.set({ world: 'chart', fill: 0.97, ago: 2e6, controls: false });
      const { stage } = set;
      const step = (what: string) => new Function('stage', 'way', what) as (of: object, way: number) => void;
      step(at)(stage, 1);
      stage.wake();
      await lab.frames(20);
      timed('survey', stage.world, 'survey');
      const undo = timed('raster', CanvasRenderingContext2D.prototype, 'drawImage');
      const move = step(act);
      const canvas = set.host.querySelector('canvas')!;
      const [script, survey, raster, apart] = [[], [], [], []] as number[][];
      let [bodies, least] = [0, 1];
      stage.touched = act !== '';
      lab.watched.spent = 0;
      let last = await lab.watched.frame();
      for (let i = 0; i < count; i++) {
        // back and forth, so that it ends where it began and nothing runs out
        if (act) {
          move(stage, Math.floor(i / 45) % 2 === 0 ? 1 : -1);
          stage.wake();
        }
        const now = await lab.watched.frame();
        apart!.push(now - last);
        last = now;
        // the first few are spent on getting going, and in some nothing was drawn
        if (i > 5 && spent.survey > 0) {
          script!.push(lab.watched.spent);
          survey!.push(spent.survey);
          raster!.push(spent.raster);
        }
        lab.watched.spent = spent.survey = spent.raster = 0;
        bodies = Math.max(bodies, stage.bodies.length);
        least = Math.min(least, canvas.width / 1170);
      }
      stage.touched = false;
      undo();
      return { script, survey, raster, apart, bodies, least } as {
        script: number[];
        survey: number[];
        raster: number[];
        apart: number[];
        bodies: number;
        least: number;
      };
    },
    { act: MOVES[name]!.act, at: MOVES[name]!.at ?? '', count: pictures },
  );
}

const at = (list: readonly number[], share: number): number => {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
};

const bench = await startLab();
const only = process.argv[2] ?? '';
for (const slower of [1, 4]) {
  console.log(slower === 1 ? 'As fast as this machine goes' : `\nWith the processor slowed ${slower} times`);
  const heads = ['bodies', 'usual', '1 in 20', 'worst', 'survey', 'inking', 'on canvas', 'apart', 'pixels'];
  console.log(''.padEnd(24) + heads.map((head) => head.padStart(10)).join(''));
  for (const name of Object.keys(MOVES).filter((move) => move.includes(only))) {
    const tab = await bench.open(PHONE);
    // once without counting, so that the browser has made its code quick
    await measure(tab, name, 90);
    await tab.cdp.send('Emulation.setCPUThrottlingRate', { rate: slower });
    const { script, survey, raster, apart, bodies, least } = await measure(
      tab,
      name,
      slower === 1 ? 360 : 180,
    );
    const inking = script.map((all, i) => all - survey[i]! - raster[i]!);
    const times = [at(script, 0.5), at(script, 0.95), at(script, 1)];
    const parts = [survey, inking, raster, apart].map((list) => at(list, 0.5));
    const row = [
      String(bodies),
      ...[...times, ...parts].map((ms) => ms.toFixed(1)),
      `${Math.round(least * 100)}%`,
    ];
    console.log(name.padEnd(24) + row.map((cell) => cell.padStart(10)).join(''));
    await tab.close();
  }
}
await bench.close();
