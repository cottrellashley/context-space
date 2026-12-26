/**
 * How long a picture takes, and where the time goes: `npm run bench`.
 *
 * A hundred bodies, small and large, on a phone of 390 by 844 with three pixels to one. It is run as fast as this
 * machine goes, and again with the processor slowed four times, which stands for a middling phone. The time is what the
 * page's own thread needs for one picture. The budget is 8 ms without the slowing.
 */
import { PHONE, startLab, type Tab } from './browser.ts';

interface Timing {
  /** Milliseconds for each picture: all of the script, and the parts of it. */
  readonly all: number[];
  readonly survey: number[];
  readonly ink: number[];
  /** From one picture to the next. */
  readonly gap: number[];
  readonly bodies: number;
}

/** What moves, for so many pictures. It is sent to the page as text. */
const MOVES = {
  'time, slowly': 'stage.clock.step(0.006 * way)',
  'time, quickly': 'stage.clock.step(0.04 * way)',
  'time, close to': 'stage.clock.step(0.006 * way)',
  'depth, in and out': 'stage.camera.zoom(Math.exp(0.016 * way), 150, 300)',
  'across, close to': 'stage.camera.pan(5 * way, 0)',
  'time and depth': 'stage.clock.step(0.02 * way); stage.camera.zoom(Math.exp(0.016 * way), 150, 300)',
  'nothing but what lives': '',
} as const;

async function measure(tab: Tab, move: keyof typeof MOVES, pictures: number): Promise<Timing> {
  await tab.page.evaluate(async () => {
    for (const set of lab.sets) set.end();
    lab.sets.length = 0;
  });
  return tab.page.evaluate(
    async ({ act, name, count }) => {
      const ink = lab.engine.inkLayer();
      const spent = { survey: 0, ink: 0 };
      const timed = <A extends unknown[], R>(part: keyof typeof spent, call: (...args: A) => R) => {
        return (...args: A): R => {
          const began = performance.now();
          const given = call(...args);
          spent[part] += performance.now() - began;
          return given;
        };
      };
      const draw = ink.draw.bind(ink);
      ink.draw = timed('ink', draw);
      const set = await lab.set({ world: 'chart', fill: 0.97, ago: 2e6, layers: [ink], controls: false });
      const { stage } = set;
      stage.world.survey = timed('survey', stage.world.survey.bind(stage.world));
      if (name.includes('close')) stage.camera.zoom(3.2, 150, 300);
      const step = new Function('stage', 'way', act) as (of: typeof stage, way: number) => void;
      stage.touched = act !== '';
      const timing = {
        all: [] as number[],
        survey: [] as number[],
        ink: [] as number[],
        gap: [] as number[],
        bodies: 0,
      };
      lab.watched.spent = 0;
      let last = await lab.watched.frame();
      for (let i = 0; i < count; i++) {
        // back and forth, so that it ends where it began and nothing runs out
        if (act) step(stage, Math.floor(i / 45) % 2 === 0 ? 1 : -1);
        const now = await lab.watched.frame();
        timing.gap.push(now - last);
        last = now;
        // the first few are spent on getting going
        if (lab.watched.spent > 0 && i > 5) {
          timing.all.push(lab.watched.spent);
          timing.survey.push(spent.survey);
          timing.ink.push(spent.ink);
        }
        lab.watched.spent = spent.survey = spent.ink = 0;
        timing.bodies = Math.max(timing.bodies, stage.bodies.length);
      }
      stage.touched = false;
      return timing;
    },
    { act: MOVES[move] as string, name: move as string, count: pictures },
  );
}

const at = (list: readonly number[], share: number): number => {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
};
const ms = (n: number): string => n.toFixed(1).padStart(6);

const bench = await startLab(process.env.HKP_GPU ? ['--enable-gpu', '--ignore-gpu-blocklist'] : []);
const rows: string[] = [];
const say = (line: string): void => {
  rows.push(line);
  console.log(line);
};
const only = process.argv[2];
for (const slower of [1, 4]) {
  say(slower === 1 ? 'As fast as this machine goes' : `\nWith the processor slowed ${slower} times`);
  say(
    `${''.padEnd(24)}${'bodies'.padStart(7)}   usual  1 in 20  worst    survey    ink   other   main thread   apart`,
  );
  for (const move of Object.keys(MOVES) as (keyof typeof MOVES)[]) {
    if (only && !move.includes(only)) continue;
    const tab = await bench.open(PHONE);
    await tab.cdp.send('Performance.enable');
    // once without counting, so that the browser has made its code quick
    await measure(tab, move, 90);
    await tab.cdp.send('Emulation.setCPUThrottlingRate', { rate: slower });
    const busy = async (): Promise<number> => {
      const { metrics } = await tab.cdp.send('Performance.getMetrics');
      return metrics.find((m) => m.name === 'TaskDuration')!.value * 1000;
    };
    const before = await busy();
    const t = await measure(tab, move, slower === 1 ? 360 : 180);
    const thread = (await busy()) - before;
    const other = t.all.map((all, i) => all - t.survey[i]! - t.ink[i]!);
    say(
      `${move.padEnd(24)}${String(t.bodies).padStart(7)}  ${ms(at(t.all, 0.5))}   ${ms(at(t.all, 0.95))} ${ms(at(t.all, 1))}    ` +
        `${ms(at(t.survey, 0.5))} ${ms(at(t.ink, 0.5))}  ${ms(at(other, 0.5))}        ${ms(thread / t.gap.length)}  ${ms(at(t.gap, 0.5))}`,
    );
    await tab.close();
  }
}
await bench.close();
