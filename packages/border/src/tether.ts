type Point = readonly [number, number];

/** The line from the rules in the mind to the thing in the universe that follows them. It lies over both. */
export class Tether {
  readonly root = document.createElement('canvas');
  readonly #c = this.root.getContext('2d')!;
  constructor() {
    this.root.className = 'tether';
    this.root.setAttribute('aria-hidden', 'true');
  }
  /** In pixels of the page. On a phone the mind is on top, and the line goes down along the edge. */
  draw(o: {
    readonly w: number;
    readonly h: number;
    readonly dpr: number;
    readonly ink: string;
    readonly paper: string;
    readonly hi: string;
    readonly from: Point | undefined;
    readonly to: Point | undefined;
    readonly phone: boolean;
  }): void {
    const [pw, ph] = [Math.round(o.w * o.dpr), Math.round(o.h * o.dpr)];
    if (this.root.width !== pw || this.root.height !== ph) [this.root.width, this.root.height] = [pw, ph];
    const c = this.#c;
    c.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    c.clearRect(0, 0, o.w, o.h);
    if (!o.from || !o.to) return;
    const [[x0, y0], [x1, y1]] = [o.from, o.to];
    c.beginPath();
    c.moveTo(x0, y0);
    if (o.phone) {
      const edge = 7;
      const r = Math.max(0, Math.min(18, x0 - edge));
      c.lineTo(edge + r, y0);
      c.quadraticCurveTo(edge, y0, edge, y0 + r);
      c.lineTo(edge, Math.max(y0 + r, y1 - 18));
      c.quadraticCurveTo(edge, y1, Math.min(edge + 18, x1), y1);
      c.lineTo(x1, y1);
    } else {
      const bend = Math.max(40, (x0 - x1) * 0.45);
      // it comes down on the thing, because the name of it is on the right
      c.bezierCurveTo(x0 - bend, y0, x1 + 14, y1 - 130, x1, y1);
    }
    c.lineCap = c.lineJoin = 'round';
    for (const [style, wide] of [
      [o.paper, 4.5],
      [o.ink, 1.6],
    ] as const) {
      c.strokeStyle = style;
      c.lineWidth = wide;
      c.stroke();
    }
    c.beginPath();
    c.arc(x1, y1, 5, 0, 7);
    c.fillStyle = o.hi;
    c.fill();
    c.stroke();
  }
}
