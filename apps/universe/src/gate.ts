/**
 * The mini-map is a page of its own and draws for as long as it is open. While the reader is out in the world it should
 * rest, so what it asks to be done at the next frame is kept for it until it is looked at again. This has to be loaded
 * before the map is.
 */
const real = window.requestAnimationFrame.bind(window);
let shut = false;
let waiting: FrameRequestCallback[] = [];
window.requestAnimationFrame = (f) => {
  if (!shut) return real(f);
  waiting.push(f);
  return 0;
};
export const nextFrame = real;
export function rest(on: boolean): void {
  shut = on;
  if (on) return;
  const go = waiting;
  waiting = [];
  for (const f of go) real(f);
}
