import { POINT } from '../draw/draw-body.ts';
import type { Body } from '../world/world.ts';
import { type Print, type Reach, sizeOf } from './print.ts';

/** What has been another drawing in each of so many pictures on end is taken to be one that will not stay as it is. */
export const RESTLESS = 3;
/** What is in the reader's hand comes before all that is not so many times larger. */
const HELD = 30;
/** What is drawn straight already counts for less, or the choice would go back and forth where it makes little difference. */
const STAYS = 0.7;
/** More milliseconds than anything takes to draw. */
const LONG = 1e3;

/** A thing on the screen or close beside it, and how it was last drawn. */
export interface Item {
  readonly body: Body;
  readonly reach: Reach;
  readonly print: Print;
  /** It would come out as another drawing now, whatever its size. */
  readonly isOld: boolean;
  /** How much longer it takes to draw than to show a print of it, in milliseconds. */
  readonly extra: number;
}

/** Whether something is being done to a thing by hand. */
export const isInHand = ({ body, print }: Item): boolean =>
  print.of !== undefined && print.of.view.hand !== body.view.hand;

export interface Choice {
  /** What is drawn straight on the page. */
  readonly straight: ReadonlySet<Print>;
  /** How much longer that takes than if there were prints of it, in milliseconds. */
  readonly time: number;
  /** Some of it may have a print in the next picture. */
  readonly isOpen: boolean;
}

/**
 * Choose what is drawn straight on the page, of all that is on the screen. The prints of the rest may cover so much `room`
 * together, in pixels, and there are `budget` milliseconds.
 */
export function choose(seen: readonly Item[], room: number, budget: number): Choice {
  // each line of a drawing that is only partly there would show through the others, and not so in a print
  const free = seen.filter(({ body }) => body.strength === 1 || body.view.px < POINT);
  const straight = new Set<Print>();
  let isOpen = false;
  for (const { print, isOld, extra } of free) {
    // it is not known yet of what has just come, or has just become another drawing, whether it will stay as it is
    const isNew = print.isBare && (isOld || !print.of) && print.restless < RESTLESS;
    if (isNew || extra === 0) straight.add(print);
    if (isNew && extra > 0) isOpen = true;
  }

  // What will not stay as it is needs no print, as long as there is time to draw all of it. If not, they take turns with
  // prints, all but the one that would be missed most.
  const first = (item: Item): number => item.body.frame.px * (isInHand(item) ? HELD : 1);
  const restless = free.filter(({ print }) => print.restless >= RESTLESS).sort((a, b) => first(b) - first(a));
  const timeOf = (items: readonly Item[]): number =>
    items.reduce((sum, { extra, print }) => sum + extra * (print.isBare ? STAYS : 1), 0);
  const chosen = timeOf(restless) <= budget ? restless : restless.slice(0, 1);
  for (const { print } of chosen) straight.add(print);

  // what there is no room for: first of all what gains the least by a print for the room it takes
  const others = seen
    .filter(({ print }) => !straight.has(print))
    .map(({ body, print, reach, extra }) => {
      const size = sizeOf(reach, 1);
      return { print, size, gain: (body.strength < 1 ? LONG ** 2 : Math.min(extra, LONG)) / size };
    });
  let over = others.reduce((sum, { size }) => sum + size, 0) - room;
  if (over > 0) others.sort((a, b) => a.gain - b.gain);
  for (const { print, size } of others) {
    if (over <= 0) break;
    over -= size;
    straight.add(print);
  }
  const time = timeOf(chosen);
  return { straight, time: Number.isFinite(time) ? time : 0, isOpen };
}
