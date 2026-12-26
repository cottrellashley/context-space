/**
 * Pictures without a browser, for tests and for sheets of an asset over its life. The canvas is Skia, which is what
 * Chrome draws with.
 */
import { type Canvas, createCanvas } from '@napi-rs/canvas';
import { lifeOf } from '../asset/evaluate.ts';
import { entry, Library } from '../asset/library.ts';
import type { AnyAsset, Life, State, Supply } from '../asset/types.ts';
import { allHere } from '../data/supply.ts';
import { CanvasPen } from '../draw/canvas-pen.ts';
import { drawBody } from '../draw/draw-body.ts';
import { type Inks, PAPER } from '../draw/inks.ts';
import { type Ago, sayAgo } from '../time/ago.ts';
import type { Tempo } from '../time/tempo.ts';
import { type Now, World } from '../world/world.ts';

export interface Shot {
  readonly ago?: Ago;
  /** Its height in pixels. */
  readonly px?: number;
  readonly seconds?: number;
  readonly complexity?: number;
  readonly hand?: unknown;
  readonly inks?: Inks;
  readonly dpr?: number;
  /** What is round it, as a share of its height on each side. */
  readonly margin?: number;
  /** How time passes. Left out, slowly enough that the picture is of the moment itself. */
  readonly pace?: Tempo;
}

const INSTANT: Tempo = {
  stops: [0, 13.8e9],
  first: 0,
  last: 13.8e9,
  // ten thousand years to a step, so that nothing lingers and nothing is run together
  stepAt: (ago) => ago / 1e4,
  agoAt: (step) => step * 1e4,
};

export const nowAt = (ago: Ago, seconds: number, pace: Tempo = INSTANT): Now => ({
  ago,
  span: [ago, ago],
  pace,
  seconds,
});

/** Load what an asset fetches for some moments, so that all of it is at hand when they are drawn one after another. */
export async function gather(asset: AnyAsset, moments: readonly { ago: Ago; px: number }[]): Promise<void> {
  const data = Object.values(asset.form.data ?? {}) as Supply[];
  const ask = (): void => {
    for (const supply of data) for (const need of moments) supply.get(need);
  };
  ask();
  // a list of files may have to come before it is known which of them is wanted
  while (await allHere()) ask();
}

/** One asset, drawn as the stage would draw it, on its own. */
export async function shoot(asset: AnyAsset, shot: Shot = {}, library?: Library): Promise<Canvas> {
  const { ago = 0, px = 200, seconds = 0, inks = PAPER, dpr = 1, margin = 0.15 } = shot;
  const all = library ?? new Library([entry(asset)]);
  await all.load(asset.facts.id);
  const world = new World({ library: all, root: asset.facts.id });
  if (shot.complexity !== undefined) world.setDial(world.root, shot.complexity);
  if (shot.hand !== undefined) world.setHand(world.root, shot.hand);
  const [left, right, top, bottom] = asset.facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
  const width = Math.ceil((right - left + 2 * margin) * px);
  const height = Math.ceil((bottom - top + 2 * margin) * px);
  const canvas = createCanvas(Math.ceil(width * dpr), Math.ceil(height * dpr));
  const context = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const pen = new CanvasPen(context, inks, dpr);
  const frame = { x: (margin - left) * px, y: (margin - top) * px, px, turn: 0 };
  const draw = (): void => {
    context.fillStyle = inks.paper;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const now = nowAt(ago, seconds, shot.pace);
    for (const body of world.survey(world.root, frame, { width, height }, now)) drawBody(pen, body);
  };
  draw();
  // what is in it, and what that fetches, is sent for when it is first looked at
  while (await allHere()) draw();
  return canvas;
}

const pixels = (canvas: Canvas): Uint8ClampedArray =>
  canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
    .data as unknown as Uint8ClampedArray;

/** How different two pictures are, as the share of the whole picture that would have to go from paper to ink. */
export function difference(a: Canvas, b: Canvas): number {
  if (a.width !== b.width || a.height !== b.height) return 1;
  const p = pixels(a);
  const q = pixels(b);
  let sum = 0;
  for (let i = 0; i < p.length; i += 4) {
    sum += Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!);
  }
  return sum / (255 * 3 * (p.length / 4));
}

export interface Jump {
  readonly along: 'time' | 'scale' | 'complexity';
  readonly at: number;
  readonly much: number;
}

/** More than this between two moments that are as good as the same is a jump. */
const JUMP = 0.004;

/**
 * Look for a place where the picture jumps. It is drawn all along an axis, and wherever two neighbours differ the gap
 * is halved again and again. If the difference is a change it goes away with the gap. If it stays, it is a jump.
 */
export async function jumpAlong(
  draw: (x: number) => Promise<Canvas>,
  xs: readonly number[],
): Promise<{ at: number; much: number } | undefined> {
  const shots = new Map<number, Canvas>();
  const at = async (x: number): Promise<Canvas> => {
    let shot = shots.get(x);
    if (!shot) {
      shot = await draw(x);
      shots.set(x, shot);
    }
    return shot;
  };
  const gaps: { a: number; b: number; much: number }[] = [];
  for (let i = 1; i < xs.length; i++) {
    const much = difference(await at(xs[i - 1]!), await at(xs[i]!));
    if (much > JUMP) gaps.push({ a: xs[i - 1]!, b: xs[i]!, much });
  }
  gaps.sort((p, q) => q.much - p.much);
  for (const gap of gaps.slice(0, 12)) {
    let { a, b, much } = gap;
    for (let i = 0; i < 26 && much > JUMP; i++) {
      const middle = (a + b) / 2;
      if (middle === a || middle === b) break;
      const shot = await draw(middle);
      const first = difference(await at(a), shot);
      const second = difference(shot, await at(b));
      shots.set(middle, shot);
      if (first > second) b = middle;
      else a = middle;
      much = Math.max(first, second);
    }
    if (much > JUMP) return { at: (a + b) / 2, much };
  }
  return undefined;
}

/** The moments an asset is worth looking at: its states, its beginning and its end, and between them. */
export function momentsOf(asset: AnyAsset, between = 6): number[] {
  const life = asset.facts.place.life as Life | 'always';
  const states = (asset.facts.changes?.time ?? []) as readonly State[];
  const marks = new Set<number>(states.map((s) => s.at));
  if (life === 'always') marks.add(0);
  else {
    const { from, whole, going, to } = lifeOf(life);
    for (const m of [from, whole, going, to]) marks.add(m);
  }
  const sorted = [...marks].sort((a, b) => a - b);
  return sorted.flatMap((m, i) =>
    i === 0
      ? [m]
      : Array.from({ length: between }, (_, k) => {
          const before = sorted[i - 1]!;
          return before + ((m - before) * (k + 1)) / between;
        }),
  );
}

/** Every jump there is in an asset, along each axis it changes along. There should be none. */
export async function jumpsOf(asset: AnyAsset, library?: Library, px = 150): Promise<Jump[]> {
  const jumps: Jump[] = [];
  const { changes } = asset.facts;
  const hold = async (
    along: Jump['along'],
    xs: readonly number[],
    shot: (x: number) => Shot,
  ): Promise<void> => {
    const found = await jumpAlong((x) => shoot(asset, shot(x), library), xs);
    if (found) jumps.push({ along, ...found });
  };
  const moments = momentsOf(asset);
  await gather(
    asset,
    moments.map((ago) => ({ ago, px })),
  );
  if (moments.length > 1) await hold('time', moments, (ago) => ({ ago, px }));
  if (changes?.complexity) {
    const xs = Array.from({ length: 41 }, (_, i) => i / 40);
    await hold('complexity', xs, (complexity) => ({ complexity, px, ago: middleOf(asset) }));
  }
  return jumps;
}

/** A moment at which all of it is there. */
export function middleOf(asset: AnyAsset): Ago {
  const life = asset.facts.place.life as Life | 'always';
  if (life === 'always' || life.to === undefined) return 0;
  const { whole, going } = lifeOf(life);
  return (whole + going) / 2;
}

/** Many pictures on one sheet, with a line of type under each. */
export async function sheet(
  asset: AnyAsset,
  shots: readonly (Shot & { readonly label?: string })[],
  options: { readonly columns?: number; readonly library?: Library } = {},
): Promise<Canvas> {
  const made = await Promise.all(shots.map((shot) => shoot(asset, shot, options.library)));
  const columns = Math.min(options.columns ?? 6, made.length);
  const dpr = shots[0]?.dpr ?? 1;
  const w = Math.max(96 * dpr, ...made.map((m) => m.width));
  const tall = Math.max(...made.map((m) => m.height));
  const h = tall + 26 * dpr;
  const canvas = createCanvas(w * columns, h * Math.ceil(made.length / columns));
  const c = canvas.getContext('2d');
  c.fillStyle = shots[0]?.inks?.paper ?? PAPER.paper;
  c.fillRect(0, 0, canvas.width, canvas.height);
  made.forEach((shot, i) => {
    const x = (i % columns) * w;
    const y = Math.floor(i / columns) * h;
    c.drawImage(shot, x + (w - shot.width) / 2, y + (tall - shot.height) / 2);
    c.fillStyle = shots[i]?.inks?.line.muted ?? PAPER.line.muted;
    c.font = `${12 * dpr}px serif`;
    c.textAlign = 'center';
    c.fillText(shots[i]!.label ?? sayAgo(shots[i]!.ago ?? 0), x + w / 2, y + tall + 14 * dpr);
  });
  return canvas;
}

/** How far a drawing goes beyond the bounds it gives, in its own units, at a moment. 0 if it keeps to them. */
export async function spillOf(asset: AnyAsset, shot: Shot = {}, library?: Library): Promise<number> {
  const { px = 200, inks = PAPER } = shot;
  const margin = 0.6;
  const canvas = await shoot(asset, { ...shot, px, inks, margin, dpr: 1 }, library);
  const [left, right, top, bottom] = asset.facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
  const data = pixels(canvas);
  const [r, g, b] = [data[0]!, data[1]!, data[2]!];
  let spill = 0;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      if (Math.abs(data[i]! - r) + Math.abs(data[i + 1]! - g) + Math.abs(data[i + 2]! - b) < 24) continue;
      const u = (x + 0.5) / px - margin + left;
      const v = (y + 0.5) / px - margin + top;
      spill = Math.max(spill, left - u, u - right, top - v, v - bottom);
    }
  }
  // the width of a line lies on both sides of it, and is not counted
  return Math.max(0, spill - 2 / px);
}
