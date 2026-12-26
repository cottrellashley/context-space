import type { AnyFacts } from '@hkp/engine';

/** In CSS pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Some part of the screen. */
export interface Room extends Size {
  readonly left: number;
  readonly top: number;
}

/** Nothing is shown smaller than this, in pixels. An asset has to be good at this height, and at none below it. */
export const SMALLEST = 24;

/** How tall a drawing can be so that all of it is within some room, when its middle is in the middle of it. */
export function fitIn(facts: AnyFacts, room: Size): number {
  const [left, right, top, bottom] = facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
  const across = room.width / (2 * Math.max(-left, right));
  const down = room.height / (2 * Math.max(-top, bottom));
  return Math.max(SMALLEST, Math.min(across, down));
}

/**
 * Where the stage has to lie, so that its middle is the middle of the room that the words leave, and so that it still
 * covers the whole screen. The camera knows only one middle, and a drawing beside words would look out of place in the
 * middle of the screen.
 */
export function groundFor(room: Room, screen: Size): Room {
  const x = room.left + room.width / 2;
  const y = room.top + room.height / 2;
  const across = Math.ceil(Math.max(x, screen.width - x));
  const down = Math.ceil(Math.max(y, screen.height - y));
  return { left: Math.round(x) - across, top: Math.round(y) - down, width: 2 * across, height: 2 * down };
}
