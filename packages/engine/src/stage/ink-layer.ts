import { rateOf } from '../asset/evaluate.ts';
import { onArrival } from '../data/supply.ts';
import { CanvasPen } from '../draw/canvas-pen.ts';
import { drawBody } from '../draw/draw-body.ts';
import type { Inks } from '../draw/inks.ts';
import type { Body } from '../world/world.ts';
import type { Layer, Picture } from './layer.ts';

/** A drawing wider than this, in CSS pixels, is made afresh each time and not kept. */
const LARGEST = 440;
/** How long the inking of kept drawings may take in one picture while things move, in milliseconds. */
const BUDGET = 5;
/** While things move, a kept drawing may be shown this much larger or smaller than it was made. */
const GIVE = 1.3;
const MARGIN = 6;

/** A drawing that is kept, and what it was made from. The same view gives the same picture, so it can be used again. */
interface Print {
  readonly canvas: HTMLCanvasElement;
  readonly pen: CanvasPen;
  readonly inks: Inks;
  readonly dpr: number;
  /** What it was made from, or nothing if it has not been made yet. */
  of: Body | undefined;
  beat: number;
  arrivals: number;
  /** Where the middle of the thing is on the canvas, in CSS pixels. */
  x: number;
  y: number;
  /** When it was last made, and when it was last shown, counted in pictures. */
  made: number;
  shown: number;
}

/**
 * The drawings. Large ones are drawn afresh for every picture. Small ones are inked once and printed until something
 * about them changes, which is what lets a phone show a whole chart of them moving at once.
 */
export function inkLayer(
  options: { readonly name?: string; readonly only?: (body: Body) => boolean } = {},
): Layer<'2d'> {
  const prints = new Map<string, Print>();
  let pen: CanvasPen | undefined;
  let arrivals = 0;
  let count = 0;
  let forget: (() => void) | undefined;

  const beatOf = (body: Body, picture: Picture): number =>
    picture.still ? 0 : Math.floor(body.view.seconds * rateOf(body.form, body.frame.px));

  /** The print for a body, if it is one that is kept. It may still have to be inked. */
  const keep = (body: Body, picture: Picture): Print | undefined => {
    const [left, right, top, bottom] = boundsOf(body);
    if (Math.max(right - left, bottom - top) * body.frame.px > LARGEST || body.frame.turn !== 0) {
      prints.delete(body.path);
      return undefined;
    }
    let print = prints.get(body.path);
    if (!print || print.inks !== picture.inks || print.dpr !== picture.dpr) {
      const canvas = print?.canvas ?? document.createElement('canvas');
      const { inks, dpr } = picture;
      print = {
        canvas,
        pen: new CanvasPen(canvas.getContext('2d')!, inks, dpr),
        inks,
        dpr,
        of: undefined,
        beat: 0,
        arrivals,
        x: 0,
        y: 0,
        made: 0,
        shown: 0,
      };
      prints.set(body.path, print);
    }
    print.shown = count;
    return print;
  };

  const isFresh = (print: Print, body: Body, picture: Picture): boolean =>
    print.of !== undefined &&
    print.arrivals === arrivals &&
    print.beat === beatOf(body, picture) &&
    print.of.form === body.form &&
    print.of.strength === body.strength &&
    alike(print.of.view, body.view);

  /** Whether an old print will do for now: it shows the same thing, at about the same size. */
  const willDo = (print: Print, body: Body): boolean =>
    print.of !== undefined &&
    print.of.form === body.form &&
    Math.max(body.frame.px / print.of.frame.px, print.of.frame.px / body.frame.px) < GIVE;

  const make = (print: Print, body: Body, picture: Picture): void => {
    const [left, right, top, bottom] = boundsOf(body);
    const { px } = body.frame;
    const width = Math.ceil(((right - left) * px + 2 * MARGIN) * picture.dpr);
    const height = Math.ceil(((bottom - top) * px + 2 * MARGIN) * picture.dpr);
    const { canvas } = print;
    // a canvas that is large enough is wiped and used again, because making one is slow
    if (canvas.width < width || canvas.height < height || canvas.width > width * 1.6) {
      canvas.width = Math.ceil(width * 1.12);
      canvas.height = Math.ceil(height * 1.12);
    } else print.pen.canvas.clearRect(0, 0, canvas.width, canvas.height);
    print.x = MARGIN - left * px;
    print.y = MARGIN - top * px;
    drawBody(print.pen, body, { x: print.x, y: print.y, px, turn: 0 });
    print.of = body;
    print.beat = beatOf(body, picture);
    print.arrivals = arrivals;
    print.made = count;
  };

  return {
    name: options.name ?? 'ink',
    kind: '2d',
    start() {
      // what was drawn before something came has to be drawn again with it, and so has what was lettered without its font
      const came = (): void => {
        arrivals++;
      };
      const deaf = onArrival(came);
      document.fonts?.addEventListener('loadingdone', came);
      forget = () => {
        deaf();
        document.fonts?.removeEventListener('loadingdone', came);
      };
    },
    draw(context, picture) {
      const { screen, dpr, inks } = picture;
      if (pen?.canvas !== context || pen.inks !== inks || pen.dpr !== dpr)
        pen = new CanvasPen(context, inks, dpr);
      count++;
      const bodies = options.only ? picture.bodies.filter(options.only) : picture.bodies;
      const kept = bodies.map((body) => keep(body, picture));

      // While things move the time for inking is short, and it goes to the prints that have waited longest. A drawing
      // that is a little behind is better than a picture that is late.
      let behind = false;
      const began = performance.now();
      const stale = bodies
        .flatMap((body, i) => {
          const print = kept[i];
          return print && !isFresh(print, body, picture) ? [{ print, body }] : [];
        })
        .sort((a, b) => a.print.made - b.print.made);
      for (const { print, body } of stale) {
        if (picture.hurried && willDo(print, body) && performance.now() - began > BUDGET) behind = true;
        else make(print, body, picture);
      }

      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, Math.ceil(screen.width * dpr), Math.ceil(screen.height * dpr));
      bodies.forEach((body, i) => {
        const print = kept[i];
        if (!print) {
          drawBody(pen!, body);
          return;
        }
        const by = body.frame.px / print.of!.frame.px;
        // on whole pixels when it is at its own size, so that its lines stay as sharp as they were made
        const at = (v: number): number => (by === 1 ? Math.round(v * dpr) : v * dpr);
        context.drawImage(
          print.canvas,
          at(body.frame.x - print.x * by),
          at(body.frame.y - print.y * by),
          print.canvas.width * by,
          print.canvas.height * by,
        );
      });
      for (const [path, print] of prints) if (count - print.shown > 240) prints.delete(path);
      return behind;
    },
    stop() {
      forget?.();
      for (const print of prints.values()) print.canvas.width = print.canvas.height = 0;
      prints.clear();
      pen = undefined;
    },
  };
}

const boundsOf = (body: Body): readonly [number, number, number, number] =>
  body.facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];

/** Whether two views would give the same drawing. The seconds are left to the beat of the drawing. */
const alike = (a: Body['view'], b: Body['view']): boolean =>
  a.px === b.px &&
  a.presence === b.presence &&
  a.open === b.open &&
  a.complexity === b.complexity &&
  a.hand === b.hand &&
  a.ago === b.ago &&
  a.span[0] === b.span[0] &&
  a.span[1] === b.span[1];
