// Where everything is. World units are those of the site's own chart; the ground under it, mathematics, is new.
import { step, clamp } from "./camera.js";

// how wide the universe was at each of the ten sheets, today being 1
export const WIDTH = [1, 1, 1, 0.99, 0.96, 0.75, 0.70, 0.05, 0.0009, 0];

// between two sheets the width follows a smooth curve that passes through both and never turns back (Fritsch and Carlson, 1980)
const SLOPE = WIDTH.map((v, i) => { const a = i ? v - WIDTH[i - 1] : 0, b = i < 9 ? WIDTH[i + 1] - v : 0; return a * b > 0 ? 2 * a * b / (a + b) : 0; });
export const grown = (t) => { const i = clamp(Math.floor(t), 0, 8), u = clamp(t - i, 0, 1), v = 1 - u; return Math.max(0, WIDTH[i] * v * v * (1 + 2 * u) + SLOPE[i] * u * v * v + WIDTH[i + 1] * u * u * (3 - 2 * u) - SLOPE[i + 1] * u * u * v); };

const EARTHS = ["earth", "earlierEarth", "oceanEarth", "youngEarth"];
const MATHS = "mathematics", LOGIC = "logic";
// the subjects of mathematics and logic. What physics leans on stands highest, and what it all leans on lies lowest
const GROUND = {
  geometry: [420, 672], diffeq: [70, 690], probability: [860, 700], information: [1150, 730], analysis: [205, 900], algebra: [610, 912], statistics: [1010, 900], optimization: [-190, 830],
  games: [1290, 900], numbers: [760, 1060], combinatorics: [1000, 1120], calculus: [60, 1100], sets: [450, 1230], categories: [820, 1270], computability: [30, 1330], logic: [300, 1390], reason: [560, 1470], philmath: [840, 1450] };
const GROUND_ART = [["icosahedron", 420, 606, 84], ["attractor", 70, 612, 100], ["dice", 860, 630, 74], ["primes", 760, 984, 88], ["braces", 450, 1168, 66], ["quantifiers", 300, 1322, 62]];

export function makeWorld(D, wide) {
  const L = D[wide ? "wide" : "tall"], key = wide ? "wide" : "tall";
  const W = L.w, line = wide ? 470 : 400, H = wide ? 552 : 460, size = wide ? 0.80 : 0.78;
  const place = wide ? (x, y) => [x, y] : (x, y) => [(x - 420) * 0.42 + W / 2, (y - 470) * 0.80 + 400], shrink = wide ? 1 : 0.52;
  const maths = { l: place(-620, 0)[0], t: line, r: place(1460, 0)[0], b: place(0, 1580)[1] };

  const things = [];
  const put = (name, field, x, y, s, from, to, more = {}) => things.push({ name, field, x, y, s, from, to, ...more });
  for (const [name, th] of Object.entries(D.things)) if (!EARTHS.includes(name)) put(name, th.field, th[key][0], th[key][1], th[key][2] * size, th.on[0], th.on[1]);
  const E = D.things.earth, earth = { name: "earth", field: "earth", x: E[key][0], y: E[key][1], s: E[key][2] * size * 1.04, from: 6, to: 0, globe: true }; things.push(earth);
  for (const [name, x, y, s] of GROUND_ART) { const p = place(x, y); put(name, MATHS, p[0], p[1], s * shrink, 9, 0, { ground: true }); }

  // a field opens into its figures. The ones that are not on the chart come out beside the one that is, as there is room for them
  const main = { physics: "atom", chemistry: "molecule", life: "cell", earth: "earth", psychology: "brain", language: "book", arts: "violin", economics: "ship", society: "city", history: "temple", computing: "phone", mathematics: "icosahedron", logic: "quantifiers", philosophy: "eye" };
  const find = (name, field) => things.find((t) => t.name === name && !t.ground && (!field || t.field === field) && t.to === 0);
  const stands = [];                                                                         // where a list of plates hangs
  for (const [f, v] of Object.entries(D.fields)) {
    if (f === MATHS || f === LOGIC) continue; const A = find(main[f]); let side = 0;
    for (const g of v.figures) {
      let t = find(g.draw, f) || (f === "chemistry" && find("snowflake")) || null; if (t && t.name !== g.draw) t = null;
      if (!t) { const k = side++, flip = A.x > W * 0.72 ? -1 : 1, s = A.s * 0.44, x = A.x + flip * A.s * (k % 2 ? -1.02 : 1.02), y = A.y + A.s * (0.08 + 0.62 * Math.floor(k / 2)); put(g.draw, f, x, y, s, A.from, A.to, { inner: true }); t = things[things.length - 1]; }
      stands.push({ t, field: f, plates: g.plates });
    }
  }

  const ground = Object.entries(GROUND).map(([id, [x, y]]) => ({ id, x: place(x, y)[0], y: place(x, y)[1], ...D.plates[id] })), at = Object.fromEntries(ground.map((p) => [p.id, p]));
  const lines = []; for (const p of ground) for (const n of p.needs) if (at[n]) lines.push([at[n], p]);

  // the maps of ideas, each in its own place: geometry in mathematics, field theory under the particle that needs it
  const G = place(420, 690), k = (wide ? 0.27 : 0.125), P = D.things.particle[key], lay = (id, x, y, s) => { const N = D.maps[id], X = Object.values(N).map((n) => n.x), Y = Object.values(N).map((n) => n.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const nodes = Object.fromEntries(Object.entries(N).map(([i, n]) => [i, { ...n, id: i, x: x + (n.x - (x0 + x1) / 2) * s, y: y + (n.y - y0) * s }])); return { id, nodes, s, x, y: y + (y1 - y0) * s / 2, w: (x1 - x0) * s, h: (y1 - y0) * s }; };
  const spread = {}; { const off = { integral: [0, 0], renormalization: [640, 0], flow: [1420, 60], gauge: [2020, 60] }; for (const [i, n] of Object.entries(D.maps.fieldtheory)) spread[i] = { ...n, x: n.x + off[n.map][0], y: n.y + off[n.map][1] }; D.maps.fieldtheory = spread; for (const n of Object.values(spread)) n.map = "all"; }
  const maps = [lay("geometry", G[0], G[1] + (wide ? 16 : 13), k), lay("fieldtheory", P[0] + (wide ? 2 : 1.2), P[1] + P[2] * size * 0.62 + (wide ? 7 : 5), (wide ? 78 : 36) / 2440)];

  const string = wide ? { ax: 330, bx: 640, y: 506 } : { ax: 196, bx: 306, y: 424 };
  const V = find("violin");
  return {
    W, H, line, wide, maths, things, stands, main, ground, lines, maps, string, violin: V, earth, L, key,
    find, names: D.names.filter((n) => true).map((n) => ({ ...n, x: n[key][0], y: n[key][1], left: n[key][2] === "left" })),
    // how much of a thing there is at a moment. It follows from the moment alone, so it is the same from either side
    here(t, th) { if (th.globe) return 1 - step(6.02, 6.2, t); const g = th.from >= 9 ? 1 : 1 - step(th.from + 0.18, th.from + 0.62, t), o = th.to <= 0 ? 1 : step(th.to - 0.62, th.to - 0.18, t); return Math.min(g, o); },
    // how broad the pile is, q sheets back from the one on top. The one on top is the chart, which keeps its size
    breadth(t, q) { const near = step(0, 1, q); return W * (1 - near + near * grown(t + q)); },
  };
}
