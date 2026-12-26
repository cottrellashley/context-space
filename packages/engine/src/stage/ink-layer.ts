import { rateOf } from '../asset/evaluate.ts';
import { CanvasPen } from '../draw/canvas-pen.ts';
import { POINT } from '../draw/draw-body.ts';
import type { Inks } from '../draw/inks.ts';
import type { Body } from '../world/world.ts';
import type { Layer, Picture } from './layer.ts';
import { type Print, pixelOf, type Reach, reachOf, sizeOf } from './print.ts';
import { Prints } from './prints.ts';

/** How long the inking may take in one picture, in milliseconds: while things move, and when they have come to rest. */
const BUDGET = { moving: 4, resting: 8 };
/** While things move a print is shown until it is this many times larger or smaller than it was made. */
const SOFT = 1.06;
/** The same for one that takes longer to make than there is time for. */
const SOFTER = 1.3;
/** Stretched more than this it is a blot, and nothing is better, unless it has come to that under the reader's eyes. */
const BLOT = 3;
/** What is new, or in the reader's hand, comes before everything that has not waited for this many pictures. */
const SOON = 30;
/** What cannot be shown as it is comes before everything, and what is only beside the screen comes last. */
const MUST = 1e9;
const LAST = 1e-6;
/** How much of the memory of the device the prints may take, in screens. */
const ROOM = 5;
/**
 * What has been another drawing in this many pictures on end is not kept, if it covers this share of the screen. It would
 * be a second canvas and one more copy for every picture, and none of them would ever be used again.
 */
const RESTLESS = 3;
const LARGE = 0.25;

/** A thing that is to be shown, and what of it. */
interface Item {
  readonly body: Body;
  readonly reach: Reach;
}

/** One whose print has to be made again, and how much: the more the larger it is and the longer it has waited. */
interface Want extends Item {
  readonly print: Print;
  readonly much: number;
}

/**
 * The drawings. Each is inked once and printed until something changes that it looks at, which is what lets a phone show
 * a whole chart of them moving at once.
 *
 * There is only so much time in a picture. What there is no time for is shown as it was last inked, at the size and in
 * the place it has now, and has its turn in one of the next pictures. A drawing that is a little behind is better than
 * a picture that is late.
 */
export function inkLayer(
  options: { readonly name?: string; readonly only?: (body: Body) => boolean } = {},
): Layer<'2d'> {
  const prints = new Prints();
  let inks: Inks | undefined;
  /** What is on the page now, from the back to the front. Nothing, if that is not known. */
  let page: { readonly items: readonly Item[]; readonly size: string } | undefined;
  /** What is drawn straight on the page: what there is no room to keep, and what it would be of no use to keep. */
  let loose: ReadonlySet<string> = new Set();
  /** How long that took in the last picture, in milliseconds. */
  let passed = 0;
  /** The pictures so far. */
  let count = 0;
  let deafen: (() => void) | undefined;
  /** The assets whose drawings have a mistake in them that has been spoken of. */
  const said = new Set<string>();

  const forget = (): void => {
    prints.clear();
    page = undefined;
  };

  /** Draw something that may have a mistake in it, which is said once and is no reason for the others to go without. */
  const carefully = ({ facts }: Body, draw: () => void): void => {
    try {
      draw();
    } catch (error) {
      if (said.has(facts.id)) return;
      said.add(facts.id);
      console.error(`The drawing of ${facts.id} has a mistake in it.`, error);
    }
  };

  /** Whether the thing would come out as another drawing now, whatever its size. */
  const isOld = ({ of, looked }: Print, { form, frame, view }: Body): boolean =>
    of !== undefined && (of.form !== form || !looked.isSame(view, rateOf(form, frame.px), true));

  /** How much a print has to be made again. 0 if it is as good as new, or will do while things move. */
  const wantOf = (print: Print, body: Body, { screen, dpr, hurried }: Picture): number => {
    const { frame, view, path } = body;
    const weight = Math.sqrt(frame.px);
    const stretch = print.stretchTo(body);
    // what was drawn straight on the page in the last picture must not be missing from this one
    if (!print.of || print.isBare || (!hurried && stretch > BLOT))
      return loose.has(path) ? MUST : SOON * weight;
    if (!print.covers(body, screen)) return MUST;
    if (isOld(print, body)) {
      return weight * (count - print.made) * (print.of.view.hand === view.hand ? 1 : SOON);
    }
    const much = Math.abs(Math.log(stretch)) / Math.log(print.took > BUDGET.moving ? SOFTER : SOFT);
    if (hurried) return much > 1 ? weight * much : 0;
    return print.isExact(body, dpr) ? 0 : weight * (1 + much);
  };

  /** Make the prints that are wanted most, as far as there is time. Says whether any of them has to wait. */
  const ink = (wants: Want[], picture: Picture, on: CanvasRenderingContext2D, budget: number): boolean => {
    const room = roomFor(picture);
    const began = performance.now();
    let isBehind = false;
    wants.sort((a, b) => b.much - a.much);
    wants.forEach(({ body, reach, print, much }, i) => {
      if (i > 0 && much < MUST && performance.now() - began > budget) {
        isBehind = true;
        return;
      }
      prints.makeRoom(sizeOf(reach, picture.dpr) - print.pixels, room, count);
      carefully(body, () => print.make(body, reach, picture, on));
      print.made = count;
      page = undefined;
    });
    return isBehind;
  };

  /** Put everything on the page, from the back to the front. */
  const lay = (items: readonly Item[], picture: Picture, on: CanvasRenderingContext2D): void => {
    on.setTransform(1, 0, 0, 1, 0, 0);
    on.clearRect(0, 0, on.canvas.width, on.canvas.height);
    const { inks, dpr } = picture;
    const pen = new CanvasPen(on, inks, dpr);
    passed = 0;
    for (const { body } of items) {
      const print = prints.get(body.path);
      if (loose.has(body.path)) {
        const began = performance.now();
        const { x, y, px, turn } = body.frame;
        const frame = { x: pixelOf(x, picture) / dpr, y: pixelOf(y, picture) / dpr, px, turn };
        carefully(body, () => print.pass(pen, body, frame));
        print.made = count;
        passed += performance.now() - began;
      } else print.show(on, body, picture);
    }
  };

  return {
    name: options.name ?? 'ink',
    kind: '2d',
    start() {
      // a phone can take what is on the canvases of a page that is out of sight, and does not say so
      const back = (): void => {
        page = undefined;
      };
      // what was lettered without its font has to be lettered again
      document.fonts?.addEventListener('loadingdone', forget);
      document.addEventListener('visibilitychange', back);
      deafen = () => {
        document.fonts?.removeEventListener('loadingdone', forget);
        document.removeEventListener('visibilitychange', back);
      };
    },
    draw(context, picture) {
      const { screen, hurried, still } = picture;
      count++;
      // the two surfaces are never mixed, so what was inked for the other one is of no use
      const isTurned = inks !== picture.inks;
      if (isTurned) forget();
      inks = picture.inks;
      // nothing comes after a picture that is asked for by itself, so everything has to be in it
      const isWhole = isTurned || still || (picture.dt === 0 && !hurried);
      const budget = isWhole ? Number.POSITIVE_INFINITY : hurried ? BUDGET.moving : BUDGET.resting;

      const items = picture.bodies.flatMap((body): Item[] => {
        const isMine = (body.form || body.view.px < POINT) && options.only?.(body) !== false;
        return isMine ? [{ body, reach: reachOf(body, screen) }] : [];
      });
      const seen = items.filter(({ reach }) => reach.isOn);
      const straight = tooLarge(seen, picture);

      const wants: Want[] = [];
      for (const { body, reach } of isWhole ? seen : items) {
        const print = prints.get(body.path);
        print.shown = reach.isOn ? count : count - 1;
        print.restless = isOld(print, body) && print.made === count - 1 ? print.restless + 1 : 0;
        const isLarge = sizeOf(reach, picture.dpr) > (LARGE / ROOM) * roomFor(picture);
        if (print.restless >= RESTLESS && isLarge && body.strength === 1) straight.add(body.path);
        if (straight.has(body.path)) continue;
        const much = wantOf(print, body, picture);
        // what is beside the screen is made ready if there is time, because it may come on to it next
        if (much > 0) wants.push({ body, reach, print, much: reach.isOn ? much : LAST });
      }
      loose = straight;
      const isBehind = ink(wants, picture, context, budget - passed);

      const size = `${context.canvas.width} ${context.canvas.height}`;
      if (loose.size > 0 || page?.size !== size || !isSame(page.items, seen)) lay(seen, picture, context);
      page = { items: seen, size };
      prints.tidy(count);
      return isBehind;
    },
    stop() {
      deafen?.();
      forget();
      inks = undefined;
    },
  };
}

/** How many pixels of the device all the prints together may have. */
const roomFor = ({ screen, dpr }: Picture): number => ROOM * screen.width * screen.height * dpr * dpr;

/** What has to go without a print if there is not room for all of them: the largest, because there are few of those. */
function tooLarge(items: readonly Item[], picture: Picture): Set<string> {
  const found = new Set<string>();
  const sizes = items.map(({ body, reach }) => ({ path: body.path, size: sizeOf(reach, picture.dpr) }));
  let over = sizes.reduce((sum, { size }) => sum + size, 0) - roomFor(picture);
  if (over <= 0) return found;
  for (const { path, size } of sizes.sort((a, b) => b.size - a.size)) {
    if (over <= 0) break;
    over -= size;
    found.add(path);
  }
  return found;
}

/** Whether the same things are in the same places, and there as much. */
const isSame = (a: readonly Item[], b: readonly Item[]): boolean =>
  a.length === b.length &&
  a.every(({ body: { path, strength, frame } }, i) => {
    const other = b[i]!.body;
    const { x, y, px, turn } = other.frame;
    const isThere = frame.x === x && frame.y === y && frame.px === px && frame.turn === turn;
    return isThere && path === other.path && strength === other.strength;
  });
