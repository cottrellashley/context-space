/** What the tests find on the page. They put stages on it and ask what became of them. */
import * as engine from '../../../src/index.ts';
import * as fixtures from '../../fixtures.ts';
import * as worlds from '../../worlds.ts';
import type { Watched } from '../watch.ts';

const { Clock, controls, entry, inkLayer, Library, Stage, tempo, World } = engine;

export const AGES = [0, 6e3, 3e5, 1.5e8, 6e8, 3.8e9, 4.6e9, 13.6e9, 13.79962e9, 13.8e9];

/** The worlds there are, each with what is in it. The first is what the others are in. */
const SHELVES = {
  ball: () => [fixtures.ball, fixtures.stone, fixtures.grain],
  chart: worlds.chart,
  nest: () => worlds.nest(),
  knob: () => [worlds.knob],
  slab: () => [worlds.slab],
  planet: () => [worlds.planet],
  broken: () => [worlds.broken],
} satisfies Record<string, () => engine.AnyAsset[]>;

export interface Setting {
  readonly world?: keyof typeof SHELVES;
  readonly assets?: readonly engine.AnyAsset[];
  /** Left out, the stage fills the window. */
  readonly host?: HTMLElement;
  /** Left out, all of them. */
  readonly controls?: engine.ControlOptions | false;
  readonly layers?: readonly engine.AnyLayer[];
  readonly ago?: number;
  readonly fill?: number;
  readonly clock?: engine.Clock;
  readonly outside?: (asset: string) => engine.Outside | undefined;
}

/** One picture, as it was drawn. */
export interface Drawn {
  readonly t: number;
  readonly ago: number;
  readonly held: string;
  readonly frame: engine.Frame;
  readonly hurried: boolean;
  readonly dt: number;
}

export interface Set {
  readonly stage: engine.Stage;
  readonly host: HTMLElement;
  readonly drawn: Drawn[];
  /** Take it all away again. */
  end(): void;
}

/** Put a stage on the page, with everything it shows at hand, and wait until it has been drawn and looked at. */
async function set(setting: Setting = {}): Promise<Set> {
  const assets = setting.assets ?? SHELVES[setting.world ?? 'ball']();
  const library = new Library(assets.map(entry));
  await Promise.all(library.ids.map((id) => library.load(id)));
  const host = setting.host ?? document.createElement('div');
  if (!setting.host) {
    host.className = 'full';
    document.body.append(host);
  }
  const world = new World({
    library,
    root: assets[0]!.facts.id,
    ...(setting.outside && { outside: setting.outside }),
  });
  const clock = setting.clock ?? new Clock({ tempo: tempo(AGES), ago: setting.ago ?? 0 });
  const stage = new Stage({
    host,
    world,
    clock,
    layers: setting.layers ?? [inkLayer()],
    ...(setting.fill !== undefined && { fill: setting.fill }),
  });
  const release = setting.controls === false ? () => {} : controls(stage, setting.controls);
  const drawn: Drawn[] = [];
  const deaf = stage.onPicture((picture) => {
    drawn.push({
      t: performance.now(),
      ago: picture.now.ago,
      held: stage.camera.held.path,
      frame: stage.camera.frame,
      hurried: picture.hurried,
      dt: picture.dt,
    });
  });
  const made: Set = {
    stage,
    host,
    drawn,
    end() {
      deaf();
      release();
      stage.end();
      if (!setting.host) host.remove();
    },
  };
  lab.sets.push(made);
  await frames(5);
  return made;
}

const { watched } = window as unknown as { watched: Watched };

/** Wait until nothing on the page is waiting for a picture. Gives up after some seconds, and says so. */
async function rest(seconds = 8): Promise<boolean> {
  const until = performance.now() + seconds * 1000;
  let quiet = 0;
  while (performance.now() < until) {
    await watched.frame();
    quiet = watched.waiting.size === 0 && watched.timers.size === 0 ? quiet + 1 : 0;
    if (quiet >= 4) return true;
  }
  return false;
}

/** Let some pictures of the browser's own go by. */
async function frames(many: number): Promise<void> {
  for (let i = 0; i < many; i++) await watched.frame();
}

/** Where a thing is on the screen now, and undefined if it is not. */
const frameOf = (of: Set, path: string): engine.Frame | undefined =>
  of.stage.bodies.find((body) => body.path === path)?.frame;

/** The colour of the ink at a point of a stage, in CSS pixels: red, green, blue and how much of it there is. */
function inkAt(of: Set, x: number, y: number, layer = 'ink'): number[] {
  const canvas = of.host.querySelector<HTMLCanvasElement>(`canvas[data-layer="${layer}"]`)!;
  const dpr = canvas.width / of.host.clientWidth;
  const context = canvas.getContext('2d')!;
  return [...context.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data];
}

/** How much ink there is on a stage, as a share of what it would take to cover it. */
function inked(of: Set, layer = 'ink'): number {
  const canvas = of.host.querySelector<HTMLCanvasElement>(`canvas[data-layer="${layer}"]`)!;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  let sum = 0;
  for (let i = 3; i < data.length; i += 4) sum += data[i]!;
  return sum / (255 * (data.length / 4));
}

/** Wait until time and the camera have stopped, whatever moves by itself on the stage. Says whether they have. */
async function settle(of: Set = lab.sets[0]!, seconds = 8): Promise<boolean> {
  const { clock, camera } = of.stage;
  const until = performance.now() + seconds * 1000;
  let quiet = 0;
  while (performance.now() < until) {
    await watched.frame();
    quiet = clock.moving || camera.moving || of.stage.touched ? 0 : quiet + 1;
    if (quiet > 4) return true;
  }
  return false;
}

const found = {
  engine,
  worlds,
  fixtures,
  watched,
  sets: [] as Set[],
  set,
  settle,
  rest,
  frames,
  frameOf,
  inkAt,
  inked,
};
declare global {
  var lab: typeof found;
}
globalThis.lab = found;
