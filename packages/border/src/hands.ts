import type { Writer } from './panel.ts';

/** What hands can do to a view. */
export interface Handled {
  drag(dx: number, dy: number): void;
  zoom(by: number, x: number, y: number): void;
  tap(x: number, y: number): void;
  back(): void;
}
/** Dragging, pinching, the wheel, touches and keys, for a world that has a panel of its own. */
export function hands({
  root,
  canvas,
  names,
  view,
  touched,
}: {
  readonly root: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly names: Writer;
  readonly view: Handled;
  touched(): void;
}): void {
  const points = new Map<number, { x: number; y: number; sx: number; sy: number; moved: boolean }>();
  let pinch = 0;
  const at = (e: MouseEvent): [number, number] => {
    const b = root.getBoundingClientRect();
    return [e.clientX - b.x, e.clientY - b.y];
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = at(e);
    points.set(e.pointerId, { x, y, sx: x, sy: y, moved: false });
    pinch = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = points.get(e.pointerId);
    if (!p) return;
    const [x, y] = at(e);
    const [dx, dy] = [x - p.x, y - p.y];
    if (Math.hypot(x - p.sx, y - p.sy) > 5) p.moved = true;
    [p.x, p.y] = [x, y];
    if (points.size === 1) {
      if (p.moved) view.drag(dx, dy);
      return;
    }
    const [a, b] = [...points.values()] as [typeof p, typeof p];
    a.moved = b.moved = true;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    view.drag(dx / 2, dy / 2);
    if (pinch) view.zoom(pinch / d, (a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch = d;
  });
  const up = (e: PointerEvent): void => {
    const p = points.get(e.pointerId);
    points.delete(e.pointerId);
    pinch = 0;
    if (!p || p.moved || e.type !== 'pointerup' || points.size) return;
    const to = names.at(p.x, p.y);
    if (to) to();
    else view.tap(p.x, p.y);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      touched();
      const by = Math.max(-140, Math.min(140, e.deltaY * (e.deltaMode ? 24 : 1)));
      view.zoom(Math.exp(by * (e.ctrlKey ? 0.012 : 0.0028)), ...at(e));
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (by) view.drag(by[0]!, by[1]!);
    else if (e.key === '+' || e.key === '=') view.zoom(0.75, canvas.clientWidth / 2, canvas.clientHeight / 2);
    else if (e.key === '-') view.zoom(1.33, canvas.clientWidth / 2, canvas.clientHeight / 2);
    else if (e.key === 'Escape') view.back();
    else return;
    // the universe has the same keys, and they were meant for this
    e.stopPropagation();
    e.preventDefault();
  });
}
