import type { Land } from './land.ts';
import { add, EARTH, lay, unlay, type V3 } from './view.ts';

/** Drag to look about, scroll to go nearer or farther, and W A S D to go along. Speed grows with height. */
export function steer(canvas: HTMLCanvasElement, eye: { at: V3; turn: number; lean: number }, land: Land) {
  const keys = new Set<string>();
  addEventListener('keydown', (e: KeyboardEvent) => keys.add(e.key.toLowerCase()));
  addEventListener('keyup', (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  let held = false;
  let wheel = 0;
  const pull: [number, number] = [0, 0];
  canvas.addEventListener('pointerdown', (e) => {
    held = true;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', () => {
    held = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) return;
    pull[0] += e.movementX;
    pull[1] += e.movementY;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      wheel += e.deltaY;
    },
    { passive: false },
  );
  const speed: V3 = [0, 0, 0];
  return (dt: number) => {
    const ease = 1 - Math.exp(-dt * 14);
    eye.turn -= pull[0] * ease * 0.0022;
    eye.lean = Math.min(Math.max(eye.lean + pull[1] * ease * 0.0022, -1.55), 1.4);
    pull[0] -= pull[0] * ease;
    pull[1] -= pull[1] * ease;
    const on = (k: string) => (keys.has(k) ? 1 : 0);
    const go = on('w') + on('arrowup') - on('s') - on('arrowdown') - wheel * ease * 0.06;
    wheel -= wheel * ease;
    const aside = on('d') + on('arrowright') - on('a') - on('arrowleft');
    const rise = on('e') - on('q');
    const q = unlay(eye.at);
    const over = Math.max(q.h - Math.max(land.height(q.x, q.y), 0), 1.5);
    const fast = Math.min(over * 0.9 + 3, 4e6) * (keys.has('shift') ? 3 : 1);
    const c = Math.cos(eye.lean);
    const toward: V3 = [Math.sin(eye.turn) * c, Math.cos(eye.turn) * c, Math.sin(eye.lean)];
    const right: V3 = [Math.cos(eye.turn), -Math.sin(eye.turn), 0];
    const want: V3 = [0, 0, rise * fast];
    const smooth = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < 3; i++) {
      const w = want[i]! + (toward[i]! * go + right[i]! * aside) * fast;
      speed[i] = speed[i]! + (w - speed[i]!) * smooth;
    }
    eye.at = add(eye.at, speed, dt);
    const n = unlay(eye.at);
    const floor = Math.max(land.height(n.x, n.y), 0) + 1.6;
    if (n.h < floor) eye.at = lay(n.x, n.y, floor);
    if (n.h > 4 * EARTH) eye.at = lay(n.x, n.y, 4 * EARTH);
  };
}
