import { rateOf } from '../asset/evaluate.ts';
import { CanvasPen } from '../draw/canvas-pen.ts';
import { POINT } from '../draw/draw-body.ts';
import type { Inks } from '../draw/inks.ts';
import type { Body } from '../world/world.ts';
import { choose, type Item, isInHand, RESTLESS } from './choice.ts';
import { Costs } from './costs.ts';
import type { Layer, Picture } from './layer.ts';
import { type Print, pixelOf, reachOf, sizeOf } from './print.ts';
import { Prints } from './prints.ts';

/** How long the inking may take in one picture, in milliseconds: while things move, and when they have come to rest. */
const BUDGET = { moving: 4, resting: 7 };
/** While things move a print is shown until it is this many times larger or smaller than it was made. */
const SOFT = 1.06;
/** The same for one that takes longer to make than there is time for. */
const SOFTER = 1.3;
/** Stretched more than this it is a blot, and nothing is better, unless it has come to that under the reader's eyes. */
const BLOT = 3;
/** What would have to be drawn straight for want of a print, or is in the reader's hand, comes before all that can wait. */
const FIRST = 1e6;
/** As much of that as there is time for in so many milliseconds. It would take about as long to draw it straight. */
const LATEST = 60;
/** How much of the memory of the device the prints may take, in screens. */
const ROOM = 5;
/** What is there no more than this can come a picture or two late. Nobody will miss it. */
const FAINT = 0.25;
/** Where so many pictures a second come by themselves, whatever has to wait can wait for those. */
const OFTEN = 20;

/** One whose print has to be made, and how much: the more the larger it is and the longer it has waited. */
interface Want extends Item {
  readonly much: number;
}

/**
 * The drawings.
 *
 * A thing can be drawn straight on the page in every picture, or inked once as a print that is then only put where the
 * thing is. A print is the quicker way for a thing that takes long to draw and stays as it is, and a phone could not show
 * a whole chart without them. It is of no use for what is drawn in no time, or is another drawing in every picture.
 *
 * There is only so much time in a picture. A print there is no time to make again is shown as it was, at the size and
 * in the place the thing has now, and has its turn in one of the next pictures. A drawing that is a little behind is better
 * than a picture that is late. A thing that has no print yet is drawn straight until it has one, so nothing is missing.
 */
export function inkLayer(
  options: { readonly name?: string; readonly only?: (body: Body) => boolean } = {},
): Layer<'2d'> {
  const prints = new Prints();
  let costs = new Costs();
  let inks: Inks | undefined;
  /** What is on the page now, from the back to the front. Nothing, if that is not known. */
  let page: { readonly items: readonly Item[]; readonly size: string } | undefined;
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
  const carefully = <T>({ facts }: Body, draw: () => T): T | undefined => {
    try {
      return draw();
    } catch (error) {
      if (!said.has(facts.id)) console.error(`The drawing of ${facts.id} has a mistake in it.`, error);
      said.add(facts.id);
      return undefined;
    }
  };

  const itemOf = (body: Body, { screen }: Picture): Item => {
    const { form, frame, view, path } = body;
    const reach = reachOf(body, screen);
    const print = prints.get(path);
    const { of, last, looked } = print;
    const rate = rateOf(form, frame.px);
    const isTurned = (was: Body): boolean => was.form !== form || was.frame.turn !== frame.turn;
    const isOld = of !== undefined && (isTurned(of) || !looked.isSame(view, rate, true));
    // one that is the same now and then all the same is no less restless for it
    if (last && (isTurned(last) || !looked.isStill(last.view, view, rate))) {
      print.restless = Math.min(print.restless + 1, 2 * RESTLESS);
    } else print.restless = Math.max(print.restless - 2, 0);
    print.last = body;
    // what is beside the screen is as good as on it, and yet the first to go
    print.shown = reach.isOn ? count : count - 1;
    const screens = sizeOf(reach, 1) / (screen.width * screen.height);
    return { body, reach, print, isOld, extra: costs.extra(body, screens, print.isBare) };
  };

  /** Whether the print of a thing will do for this picture. */
  const willDo = ({ body, print, isOld }: Item, picture: Picture): boolean => {
    if (!print.covers(body, picture.screen)) return false;
    if (isAlone(picture)) return (!isOld || print.made === count) && print.isExact(body, picture.dpr);
    return picture.hurried || print.stretchTo(body) <= BLOT;
  };

  /** How much a thing should have its print made. 0 if it is as good as new, or will do while things move. */
  const wantOf = (item: Item, picture: Picture): number => {
    const { body, print, isOld } = item;
    const weight = Math.sqrt(body.frame.px);
    const isMissing = !willDo(item, picture);
    if (isMissing ? body.strength >= FAINT : isInHand(item)) return FIRST * weight;
    if (isMissing || isOld) return weight * (count - print.made);
    const much =
      Math.abs(Math.log(print.stretchTo(body))) / Math.log(print.took > BUDGET.moving ? SOFTER : SOFT);
    if (picture.hurried) return much > 1 ? weight * much : 0;
    return print.isExact(body, picture.dpr) ? 0 : weight * (1 + much);
  };

  /** Make the prints that are wanted most, as far as there is time. Says whether any of them has to wait. */
  const ink = (
    wants: readonly Want[],
    picture: Picture,
    on: CanvasRenderingContext2D,
    budget: number,
  ): boolean => {
    const { dpr, screen } = picture;
    const room = ROOM * screen.width * screen.height * dpr * dpr;
    const began = performance.now();
    let isFirst = true;
    for (const { body, reach, print, isOld, much } of [...wants].sort((a, b) => b.much - a.much)) {
      const isLate = performance.now() - began > (much >= FIRST ? Math.max(budget, LATEST) : budget);
      // one is made however little time there is, or those that wait would wait for ever
      if (isLate && !(isFirst && reach.isOn)) return reach.isOn || budget > 0;
      const more = sizeOf(reach, dpr) - print.pixels;
      // what is only beside the screen is made ready if there is room for it as well
      if (!reach.isOn && prints.pixels + more > room) continue;
      isFirst = false;
      prints.shrink(room - more, count);
      // one that was drawn straight on the page looks the same as a print
      if (reach.isOn && (!print.isBare || isOld || body.strength < 1)) page = undefined;
      const ms = carefully(body, () => print.make(body, reach, picture, on));
      if (ms !== undefined) costs.drew(body, ms, print.took);
      print.made = count;
    }
    return false;
  };

  /** Put everything on the page, from the back to the front. */
  const lay = (
    items: readonly Item[],
    straight: ReadonlySet<Print>,
    picture: Picture,
    on: CanvasRenderingContext2D,
  ): void => {
    const { inks, dpr } = picture;
    on.setTransform(1, 0, 0, 1, 0, 0);
    on.clearRect(0, 0, on.canvas.width, on.canvas.height);
    const pen = new CanvasPen(on, inks, dpr);
    for (const item of items) {
      const { body, print, isOld } = item;
      if (!straight.has(print)) {
        if (willDo(item, picture)) {
          print.show(on, body, picture);
          continue;
        }
        if (body.strength < FAINT) continue;
      }
      const start = performance.now();
      const { x, y, px, turn } = body.frame;
      const frame = { x: pixelOf(x, picture) / dpr, y: pixelOf(y, picture) / dpr, px, turn };
      if (isOld || !print.of) print.made = count;
      carefully(body, () => print.pass(pen, body, frame, !isOld));
      costs.drew(body, performance.now() - start);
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
      count++;
      // the two surfaces are never mixed, so what was inked for the other one is of no use
      if (inks !== picture.inks) forget();
      inks = picture.inks;
      const items = picture.bodies
        .filter((body) => (body.form || body.view.px < POINT) && options.only?.(body) !== false)
        .map((body) => itemOf(body, picture));
      const seen = items.filter(({ reach }) => reach.isOn);

      const { width, height } = picture.screen;
      const budget = picture.hurried ? BUDGET.moving : BUDGET.resting;
      const { straight, time, isOpen } = choose(seen, ROOM * width * height, budget);
      const wants = items.flatMap((item): Want[] => {
        const { body, reach, print, isOld, extra } = item;
        if (straight.has(print)) return [];
        if (isAlone(picture))
          return reach.isOn && body.strength < 1 && !willDo(item, picture) ? [{ ...item, much: 1 }] : [];
        // what is beside the screen may come on to it next
        if (!reach.isOn)
          return print.isBare && !isOld && print.restless === 0 && extra > 0 ? [{ ...item, much: 0 }] : [];
        const much = wantOf(item, picture);
        return much > 0 ? [{ ...item, much }] : [];
      });
      const isBehind = ink(
        wants,
        picture,
        context,
        isAlone(picture) ? Number.POSITIVE_INFINITY : budget - time,
      );

      const size = `${context.canvas.width} ${context.canvas.height}`;
      const isKept =
        page?.size === size &&
        isSame(page.items, seen) &&
        // a print that will do is on the page, and so is what was drawn straight, unless it has changed since
        seen.every((item) =>
          item.print.isBare ? !item.isOld : !straight.has(item.print) && willDo(item, picture),
        );
      if (!isKept) lay(seen, straight, picture, context);
      page = { items: seen, size };
      prints.tidy(count);
      const isOften = seen.some(({ body: { form, frame } }) => rateOf(form, frame.px) >= OFTEN);
      return (isBehind || isOpen) && (picture.still || !isOften);
    },
    stop() {
      deafen?.();
      forget();
      inks = undefined;
      costs = new Costs();
    },
  };
}

/** Whether a picture was asked for by itself. Nothing comes after it, so everything has to be as it should in it. */
const isAlone = ({ hurried, dt }: Picture): boolean => !hurried && dt === 0;

/** Whether the same things are in the same places, and there as much. */
const isSame = (a: readonly Item[], b: readonly Item[]): boolean =>
  a.length === b.length &&
  a.every(({ body: { path, strength, frame } }, i) => {
    const other = b[i]!.body;
    const { x, y, px, turn } = other.frame;
    const isThere = frame.x === x && frame.y === y && frame.px === px && frame.turn === turn;
    return isThere && path === other.path && strength === other.strength;
  });
