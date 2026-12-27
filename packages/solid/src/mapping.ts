/**
 * How the space is laid on the page. There is one mapping for everything: the things, their sizes, and every line of
 * the field. So when the reader goes to a thing, its place travels to the middle, the space round it opens, and the
 * lines that ran by it are still the ones that run by it.
 *
 * It takes the whole of the space to the whole of the page, and it never folds. A place that lies the fraction t of
 * the way from the focus to the edge lands the fraction g(t) of the way from the centre to the edge, in the same
 * direction. g rises steeply at first, the more so the deeper the reader is.
 */
export interface Lay {
  /** The page it fills: left, top, width, height. The space at rest is laid on the same rectangle. */
  readonly box: readonly [x: number, y: number, w: number, h: number];
  /** The place in the space that the reader is at. */
  readonly focus: readonly [number, number];
  /** Where on the page that place is shown. */
  readonly centre: readonly [number, number];
  /** 0 is the whole of the space at rest. */
  readonly depth: number;
}

/** Strikes and pulls, on top of the mapping: how far each has spread, how strong it is, how much it draws in. */
export interface Bend {
  readonly at: readonly [number, number];
  readonly reach: number;
  readonly pull: number;
  readonly ring: number;
  readonly push: number;
}

const POWER = 5;

/** How far it is to the edge from a place, in a direction. The corners are rounded, so that no line gets a kink. */
function edge(box: Lay['box'], x: number, y: number, u: number, v: number): number {
  const across = u > 0 ? u / Math.max(1, box[0] + box[2] - x) : -u / Math.max(1, x - box[0]);
  const down = v > 0 ? v / Math.max(1, box[1] + box[3] - y) : -v / Math.max(1, y - box[1]);
  return 1 / (across ** POWER + down ** POWER) ** (1 / POWER);
}

export function laid(lay: Lay, x: number, y: number): [number, number] {
  const dx = x - lay.focus[0];
  const dy = y - lay.focus[1];
  const r = Math.hypot(dx, dy);
  if (r < 1e-3) return [lay.centre[0] + dx, lay.centre[1] + dy];
  const [u, v] = [dx / r, dy / r];
  const t = r / edge(lay.box, lay.focus[0], lay.focus[1], u, v);
  const far =
    edge(lay.box, lay.centre[0], lay.centre[1], u, v) * ((t * (1 + lay.depth)) / (1 + lay.depth * t));
  return [lay.centre[0] + u * far, lay.centre[1] + v * far];
}

/** How much larger the space is at a place than it is at rest. */
export function stretch(lay: Lay, x: number, y: number): number {
  const e = 3;
  const [a, b, c, d] = [laid(lay, x - e, y), laid(lay, x + e, y), laid(lay, x, y - e), laid(lay, x, y + e)];
  const area = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  return Math.sqrt(Math.max(0, area)) / (2 * e);
}

/** How deep to go for the space at a place to be so many times larger. */
export function depthFor(lay: Omit<Lay, 'depth'>, times: number): number {
  let ratio = 0;
  for (let i = 0; i < 16; i++) {
    const [u, v] = [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)];
    ratio += edge(lay.box, ...lay.centre, u, v) / edge(lay.box, ...lay.focus, u, v) / 16;
  }
  return Math.max(0, times / ratio - 1);
}

export const BENDS = 14;

/** The same in the words of a shader. */
export const MAPPING = `
  uniform vec4 box; uniform vec4 lay; uniform float depth; uniform vec4 bendAt[${BENDS}]; uniform vec2 bendHow[${BENDS}];
  float edgeOf(vec2 p, vec2 d) {
    float a = d.x > 0. ? d.x / max(1., box.x + box.z - p.x) : -d.x / max(1., p.x - box.x), b = d.y > 0. ? d.y / max(1., box.y + box.w - p.y) : -d.y / max(1., p.y - box.y);
    return 1. / pow(pow(a, ${POWER}.) + pow(b, ${POWER}.), ${1 / POWER});
  }
  vec2 laid(vec2 p) {
    vec2 d = p - lay.xy; float r = length(d), t, far; if (r < 1e-3) return lay.zw + d; d /= r;
    t = r / edgeOf(lay.xy, d); far = edgeOf(lay.zw, d) * t * (1. + depth) / (1. + depth * t); return lay.zw + d * far;
  }
  // on top of it, what is heavy draws in and a strike goes by as a ring
  vec2 bent(vec2 p) {
    vec2 q = p;
    for (int i = 0; i < ${BENDS}; i++) { vec4 b = bendAt[i]; if (b.z < 1.) continue; vec2 d = p - b.xy; float r = length(d), k = r / b.z, w = (r - bendHow[i].x) / 40.;
      if (k < 1.) q -= d * b.w * (1. - k * k) * (1. - k * k); q += d / max(r, 1.) * bendHow[i].y * exp(-w * w); }
    return q;
  }`;
