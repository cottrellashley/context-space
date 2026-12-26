/**
 * Where a thing is drawn within another. The whole is one unit tall with its middle at 0, 0, x runs right and y runs
 * down. `size` is the height of the part, in the same units, and `turn` is in radians, clockwise.
 */
export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly turn?: number;
}

/** The same thing for the screen: where the middle of a thing is in CSS pixels, how tall it is, and how far turned. */
export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly px: number;
  readonly turn: number;
}

/** Where a part is on the screen, given where the whole is. */
export function into(whole: Frame, place: Placement): Frame {
  const [x, y] = toScreen(whole, place.x, place.y);
  return { x, y, px: whole.px * place.size, turn: whole.turn + (place.turn ?? 0) };
}

/** Where the whole is on the screen, given where a part of it is. */
export function outOf(part: Frame, place: Placement): Frame {
  const px = part.px / place.size;
  const turn = part.turn - (place.turn ?? 0);
  const cos = Math.cos(turn) * px;
  const sin = Math.sin(turn) * px;
  return {
    x: part.x - (place.x * cos - place.y * sin),
    y: part.y - (place.x * sin + place.y * cos),
    px,
    turn,
  };
}

/** From the units of a thing to the screen. */
export function toScreen(frame: Frame, x: number, y: number): [number, number] {
  if (frame.turn === 0) return [frame.x + x * frame.px, frame.y + y * frame.px];
  const cos = Math.cos(frame.turn) * frame.px;
  const sin = Math.sin(frame.turn) * frame.px;
  return [frame.x + x * cos - y * sin, frame.y + x * sin + y * cos];
}

/** From the screen to the units of a thing. */
export function fromScreen(frame: Frame, x: number, y: number): [number, number] {
  const dx = (x - frame.x) / frame.px;
  const dy = (y - frame.y) / frame.px;
  if (frame.turn === 0) return [dx, dy];
  const cos = Math.cos(frame.turn);
  const sin = Math.sin(frame.turn);
  return [dx * cos + dy * sin, dy * cos - dx * sin];
}
