// An event is a time and a region, and a region is a point and a scale. The view is always at one event, and this file holds the way
// from any event to any other.
//
//   when   the year, with its fraction; 100.5 is the middle of AD 100
//   lon    degrees east, lat degrees north
//   scale  how many metres of the world the picture is high
//   turn   which way one looks, in degrees from north
//   rise   how steeply one looks down, in degrees
export const EARTH = 6371000, NOW = 2027;
const rad = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The direction of a spot from the middle of the Earth. */
export const direction = (lon, lat) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
export const spot = (d) => ({ lon: Math.atan2(d[1], d[0]) / rad, lat: Math.asin(clamp(d[2] / Math.hypot(...d), -1, 1)) / rad });
/** The axes on the ground at a spot: east, up and south. */
export const axes = (lon, lat) => { const [a, b, c, d] = [Math.sin(lon * rad), Math.cos(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad)]; return [[-a, b, 0], [d * b, d * a, c], [c * b, c * a, -d]]; };
const angle = (a, b) => 2 * Math.asin(clamp(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2, 0, 1));
export const metres = (a, b) => angle(direction(a.lon, a.lat), direction(b.lon, b.lat)) * EARTH;

// Time counts as one more direction in space. A year of our own age counts as 30 metres, and the further back, the less a year counts:
// 3,000 years ago half as much. All of time since the first oceans is then about as deep as a continent is wide, and a way through it
// rises until the change on the way can be followed.
const YEAR = 30, AGE = 3000;
export const depth = (when) => (when > NOW ? (NOW - when) * YEAR : YEAR * AGE * Math.log(1 + (NOW - when) / AGE));
export const year = (deep) => (deep < 0 ? NOW - deep / YEAR : NOW - AGE * (Math.exp(deep / YEAR / AGE) - 1));

/** The turn that the view really has: from afar north is always at the top. */
export const turned = (e) => ((((e.turn + 180) % 360) + 360) % 360 - 180) * (1 - above(e.scale)) * rad;
/** An event so many metres to the right and so many towards the one who looks. */
export const beside = (e, x, z) => { const a = turned(e), c = Math.cos(a), s = Math.sin(a), [u, v] = [x * c - z * s, x * s + z * c]; return { ...e, lat: clamp(e.lat - v / 111195, -84, 84), lon: ((e.lon + u / (111195 * Math.cos(e.lat * rad)) + 540) % 360) - 180 }; };
/** How far one has come from an event to another, in the view's own directions: to the right and towards the one who looks. */
export const apart = (a, b) => { const t = turned(a), c = Math.cos(t), s = Math.sin(t), u = ((((b.lon - a.lon + 540) % 360) + 360) % 360 - 180) * 111195 * Math.cos(a.lat * rad), v = (a.lat - b.lat) * 111195; return [u * c + v * s, v * c - u * s]; };

const RHO = 1.42; // how readily a way rises: more is steeper
/**
 * The way from one event to another. Of all ways it is the one on which the picture changes least, if a step along the ground, a step
 * in time and a step in scale each count by how much of the picture they move (van Wijk and Nuij, Smooth and efficient zooming and
 * panning, 2003). `long` is its length, and `at(s)` the event at a length `s`, at any one, forwards and backwards.
 */
export function way(a, b) {
  const A = direction(a.lon, a.lat), B = direction(b.lon, b.lat), th = angle(A, B), dt = depth(b.when) - depth(a.when), u1 = Math.hypot(th * EARTH, dt), w0 = a.scale, w1 = b.scale;
  let long, at;
  if (u1 < 1e-3 * Math.min(w0, w1)) { const k = Math.log(w1 / w0); long = Math.max(Math.abs(k) / RHO, 0.35); at = (s) => [s / long, w0 * Math.exp((k * s) / long)]; }
  else {
    const p = RHO ** 4 * u1 * u1, d = w1 * w1 - w0 * w0, r0 = -Math.asinh((d + p) / (2 * w0 * RHO * RHO * u1)), r1 = -Math.asinh((d - p) / (2 * w1 * RHO * RHO * u1));
    long = (r1 - r0) / RHO; at = (s) => [clamp(((w0 / (RHO * RHO)) * (Math.cosh(r0) * Math.tanh(RHO * s + r0) - Math.sinh(r0))) / u1, 0, 1), (w0 * Math.cosh(r0)) / Math.cosh(RHO * s + r0)];
  }
  const swing = ((((b.turn - a.turn) % 360) + 540) % 360) - 180, da = depth(a.when);
  return {
    long, from: a, to: b, u: u1,
    at(s) {
      if (s <= 0) return { ...a }; if (s >= long) return { ...b };
      const [f, scale] = at(s), k = smooth(0, 1, s / long), q = th < 1e-9 ? 0 : 1 / Math.sin(th), x = th < 1e-9 ? 1 - f : Math.sin((1 - f) * th) * q, y = th < 1e-9 ? f : Math.sin(f * th) * q;
      return { ...spot([A[0] * x + B[0] * y, A[1] * x + B[1] * y, A[2] * x + B[2] * y]), scale, when: year(da + dt * f), turn: a.turn + swing * k, rise: a.rise + (b.rise - a.rise) * k };
    },
  };
}
/** From afar one looks straight down on the Earth, with north at the top. How much of that there is at a scale. */
export const above = (scale) => smooth(Math.log(7e3), Math.log(9e5), Math.log(scale));
