// Context Space. One picture, drawn from one set of points.
//
// Every world is a globe, and lies inside a small part of the one before it. So the page is mathematics; in it is the globe of
// the physical world, which takes in only the little of mathematics that matter obeys, the laws; in that is mind, and in mind is
// mathematics again. That is the chart, where the mountain of matter can be read against size. In the regress the mountain opens
// and mind is seen in the heart of it, mathematics in the heart of mind, matter in the heart of mathematics, without end. In the
// laws the water rises, and the one edge the chart can hold opens into a cube.
//
// Two canvases lie under the names and marks: `canvas` holds the picture and is drawn when something in it changes; `front` holds
// what never keeps still (water, light on the paths, the forms adrift in mathematics) and is drawn on every frame.
//
// `root` is the shadow root the page is set in. Returns a function that stops everything it started.
let spaceSeen = false;      // the picture grows from the Big Bang the first time it is opened, and not again
let travelled = false;      // the way to go in is explained until it has been used
function initStudies(root) {
  "use strict";
  const $ = (q) => root.querySelector(q), $$ = (q) => Array.from(root.querySelectorAll(q));
  const box = $(".space"), store = $("#s-data");
  if (!box || !store) return () => {};
  const D = JSON.parse(store.textContent), stage = $(".stage"), canvas = $("canvas.back"), front = $("canvas.front"), ctx = canvas.getContext("2d"), fx = front.getContext("2d"), marks = $(".marks");
  const dock = $(".dock"), say = $(".say"), rule = $("#s-time"), about = $(".about"), info = $(".info");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ================================================================ small mathematics
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const geo = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));      // even steps of zoom, not of size
  const mod3 = (n) => ((n % 3) + 3) % 3;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // the same scatter every time
  const chance = (() => { let a = 20261222; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();

  // ================================================================ colour, mixed in OKLab so a ramp is even to the eye
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const gam = (c) => Math.round(clamp(c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055, 0, 1) * 255);
  function lab(hex) {
    const n = parseInt(hex.trim().slice(1), 16), r = lin(n >> 16), g = lin((n >> 8) & 255), b = lin(n & 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function css(c, a) {
    const l = Math.pow(c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], 3), m = Math.pow(c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], 3), s = Math.pow(c[0] - 0.0894841775 * c[1] - 1.291485548 * c[2], 3);
    const r = gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), g = gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), b = gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
    return a == null ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${clamp(a, 0, 1).toFixed(3)})`;
  }
  const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
  let C = null;
  function readColours() {
    const cs = getComputedStyle(box), get = (n) => lab(cs.getPropertyValue(n));
    C = { worlds: ["mat", "mind", "math"].map((k) => ({ sky: get(`--sx-${k}-sky`), high: get(`--sx-${k}-high`), line: get(`--sx-${k}-line`) })), ink: get("--ink"), paper: get("--paper"), hi: get("--hi") };
    C.dark = C.paper[0] < 0.5;
    // the body of a world, when it is what surrounds you
    for (const w of C.worlds) w.body = mix(w.sky, w.high, C.dark ? 0.12 : 0.11);
    C.display = cs.getPropertyValue("--f-display").trim(); C.ui = cs.getPropertyValue("--f-ui").trim();
    box.classList.toggle("board", C.dark);
  }

  // ================================================================ the three skylines
  // Each is a height from 0 to 1 over powers of ten, counted from the size under the summit. Matter's is what is known: the most
  // organised thing at each size. Mind's is a run of waves and mathematics' a bell; the ladders drawn for those two are placeholders.
  const U0 = -36, U1 = 36, M = 289, DU = (U1 - U0) / (M - 1), SIZE0 = -0.15, uAt = (i) => U0 + DU * i;
  const LEVEL = [0, 0.16, 0.37, 0.58, 0.79, 1];                      // where each level of organisation ends, as a share of the height
  const levelAt = (n) => { const k = clamp(Math.floor(n), 0, 4); return LEVEL[k] + (n - k) * (LEVEL[k + 1] - LEVEL[k]); };
  function pchip(pts) {
    const n = pts.length, x = pts.map((p) => p[0]), y = pts.map((p) => p[1]), h = [], d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) { h.push(x[i + 1] - x[i]); d.push((y[i + 1] - y[i]) / h[i]); }
    for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    return (v) => {
      if (v <= x[0]) return y[0];
      if (v >= x[n - 1]) return y[n - 1];
      let i = 0;
      while (v > x[i + 1]) i++;
      const t = (v - x[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h[i] * m[i + 1];
    };
  }
  function blur(a, sig) {
    const r = Math.ceil(sig * 3), k = [];
    let sum = 0;
    for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sig * sig)); k.push(v); sum += v; }
    return a.map((_, i) => { let v = 0; for (let j = -r; j <= r; j++) v += k[j + r] * a[clamp(i + j, 0, a.length - 1)]; return v / sum; });
  }
  const grid = (f) => Array.from({ length: M }, (_, i) => f(uAt(i)));
  const matter = (() => {
    const f = pchip([[-35.4, 0], [-33, 0.07], [-28, 0.135], [-15, 0.17], [-10, 0.37], [-7, 0.58], [-4, 0.79], [-1.8, 0.98], [-0.15, 1], [1.5, 0.98], [2.9, 0.83], [7.2, 0.74], [8.8, 0.58], [18, 0.34], [24, 0.13], [26, 0.035], [27, 0]].map((k) => [k[0] - SIZE0, k[1]]));
    const a = blur(grid(f), 3), top = Math.max(...a);
    return a.map((v) => v / top);
  })();
  const swell = (u, wd, ph) => Math.exp(-Math.pow(Math.abs(u) / (u < 0 ? wd * 0.8 : wd * 1.1), 2.4)) * (0.63 + 0.37 * Math.cos(TAU * u / 21 + ph));
  const bell = (u, sg) => Math.exp(-u * u / (2 * sg * sg));
  const SKY = [matter, grid((u) => swell(u, 24, 0)), grid((u) => bell(u, 7.6))];
  // the lines a mountain is drawn with: its skyline as it might have stood when it was lower
  const N = 24, STRATA = SKY.map((P, w) => Array.from({ length: N + 1 }, (_, i) => {
    const g = i / N;
    if (w === 2) return grid((u) => g * bell(u, 7.6 * (1 + 0.55 * (1 - g))));
    if (w === 1) return grid((u) => g * swell(u, 24 * (1 + 0.3 * (1 - g)), (1 - g) * 1.6));
    const q = blur(P, 2 + 26 * (1 - g)), top = Math.max(...q);
    return P.map((v, k) => Math.min(v, g * q[k] / top));
  }));
  // the same lines as shares of the skyline, to draw the mountain of matter while it is still growing
  const SHARE = STRATA[0].map((l) => l.map((v, i) => (matter[i] > 1e-4 ? v / matter[i] : 0)));
  // how far out the side of the middle peak is, at a share of its height
  function flank(w, y, side) {
    const P = SKY[w];
    let i = Math.round((0 - U0) / DU);
    while (i > 0 && i < M - 1 && P[i] > y) i += side;
    return uAt(i);
  }
  // the mountain of matter as far as it has grown: the skyline of today under a ceiling that rises with time
  const ceiling = (p) => { const i = clamp(Math.floor(p), 0, LAST - 1); return lerp(D.stops[i].top, D.stops[i + 1].top, smooth(p - i)); };
  function grown(p) {
    const top = ceiling(p);
    if (top >= 5) return null;
    const cap = levelAt(top), k = 0.02 + 0.035 * Math.min(1, cap * 2);
    return { cap, full: smooth((top - 4.1) / 0.9), line: matter.map((v, n) => { const u = uAt(n), c = Math.max(Math.min(cap, 0.175), cap * (1.09 - 0.42 * Math.min(1, cap * 2.4) * Math.pow(u / 17, 2))), a = Math.exp(-v / k), b = Math.exp(-c / k); return Math.max(0, Math.min(v, -k * Math.log(a + b))); }) };
  }

  // ================================================================ the state, and how it moves
  // T: where in the loop you stand (0 matter, 1 mind, 2 mathematics, 3 matter again, and on). m: 0 the chart, 1 the regress.
  // d: how far the water has risen, 1 in the laws. p: the rule of time, in stops. q: how much of the path is drawn. c, h, G: which
  // constants are switched on. Everything in the picture is a function of these.
  const LAST = D.stops.length - 1;
  const S = { T: 0, m: 0, d: 0, p: LAST, q: 1, c: 0, h: 0, G: 0 };
  const goal = Object.assign({}, S), aim = Object.assign({}, S), speed = {}, RATE = { T: 6.4, m: 6, d: 6.2, p: 11, q: 3.4, c: 11, h: 11, G: 11 };
  for (const k in S) speed[k] = 0;
  let view = "chart", base = 0, path = D.start, picked = null, told = null, letGo = 0, held = "", tween = null, alive = true, frame = 0, before = 0;
  const VIEW = { chart: { m: 0, d: 0 }, regress: { m: 1, d: 0 }, laws: { m: 0, d: 1 } };
  const byId = new Map(D.points.map((p) => [p.id, p]));
  const pathOf = () => D.paths.find((q) => q.id === path) || null;
  // Each follows a critically damped spring to a mark that is itself on its way to the goal. That starts gently and stops
  // gently, never overshoots, and lets a new goal be given at any moment.
  function step(dt) {
    let moving = false;
    if (tween) {
      tween.t += dt;
      const t = clamp(tween.t / tween.len, 0, 1);
      S.p = goal.p = aim.p = tween.at(t); speed.p = 0;
      if (t >= 1) { const done = tween.done; tween = null; done(); }
      moving = true;
    }
    for (const k in S) {
      if (k === held) { moving = true; continue; }
      const w = RATE[k], e = Math.exp(-w * dt);
      aim[k] = goal[k] + (aim[k] - goal[k]) * Math.exp(-w * 1.15 * dt);
      const x = S[k] - aim[k], v = speed[k] + w * x;
      if (Math.abs(S[k] - goal[k]) < 2e-4 && Math.abs(speed[k]) < 2e-3) { S[k] = aim[k] = goal[k]; speed[k] = 0; continue; }
      S[k] = aim[k] + (x + v * dt) * e; speed[k] = (speed[k] - w * v * dt) * e;
      moving = true;
    }
    return moving;
  }

  // What is chosen changes at once; what is drawn comes and goes. `beat` is the time since the last frame, 0 for no movement.
  let beat = 0, fading = false, gone = null;
  function ease(from, to) {
    if (!beat) return to;
    const x = to + (from - to) * Math.exp(-beat / 0.09);
    if (Math.abs(x - to) < 0.02) return to;
    fading = true;
    return x;
  }

  // ---- a knock runs outward through the lines, the water and the marks, and dies away
  const quakes = [];
  function knock(x, y, a) {
    if (still.matches) return;
    quakes.push({ x, y, a, t: 0 }); if (quakes.length > 4) quakes.shift();
    for (const q of shapes.values()) if (q.on > 0.5) { const p = a * 0.42 * Math.exp(-Math.hypot(q.x - x, q.y - y) / 170); q.va += q.x < x ? -p : p; q.vb += p * 0.4; }
  }
  const shift = [0, 0];
  function jolt(x, y) {
    shift[0] = shift[1] = 0;
    for (const q of quakes) {
      const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy) || 1, g = (d - q.t * 460) / 40;
      if (g > 3 || g < -3) continue;
      const a = q.a * Math.exp(-q.t * 2.6) * Math.exp(-g * g) / d;
      shift[0] += dx * a; shift[1] += dy * a;
    }
    return shift;
  }
  // ---- the cube can be spun. It turns freely while it is fast, and swings back to its place as it slows
  const spin = { a: 0, b: 0, va: 0, vb: 0, held: false };
  function swing(dt) {
    let moving = spin.held;
    for (const [x, v] of [["a", "va"], ["b", "vb"]]) {
      if (spin.held) continue;
      const rest = Math.round(spin[x] / TAU) * TAU, off = spin[x] - rest;
      if (Math.abs(off) < 1e-3 && Math.abs(spin[v]) < 1e-2) { spin[x] = 0; spin[v] = 0; continue; }
      const loose = smooth((Math.abs(spin[v]) - 3) / 3);
      spin[v] += (-(1 - loose) * 34 * off - lerp(5.2, 0.9, loose) * spin[v]) * dt;
      spin[x] += spin[v] * dt; moving = true;
    }
    return moving;
  }
  const turned = () => Math.max(Math.abs(spin.a - Math.round(spin.a / TAU) * TAU), Math.abs(spin.b - Math.round(spin.b / TAU) * TAU));

  // ================================================================ the composition, for the size of the page
  let W = 0, H = 0, L = null;
  function measure() {
    const r = stage.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    W = Math.max(280, r.width); H = Math.max(300, r.height);
    for (const c of [canvas, front]) if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const wide = (W >= 860 && W > H * 1.12) || (W >= 640 && H < 480), short = wide && H < 560;
    box.classList.toggle("wide", wide); box.classList.toggle("short", short);
    const top = wide ? (short ? 2 : 10) : 48, foot = wide ? (short ? 6 : 16) : dock.offsetHeight + 4, free = H - top - foot;
    const type = clamp(Math.min(W / 2, free / 2) * 0.106, 13, 36), ring = type * 1.42;                        // the legend outside the rim, and the room it takes
    const xc = W / 2 - (short ? 32 : 0), middle = (G) => top + ring + G + Math.max(0, free - ring - 2 * G) * 0.42;
    let G = Math.min(W / 2 - (wide ? 40 : clamp(W * 0.016, 5, 14)), (free - ring) / 2, 620);
    // where the words and the controls stand in the corners, the globe keeps clear of them
    const corners = [];
    if (wide) {
      const a = say.getBoundingClientRect(), b = $(".rows").getBoundingClientRect(), line = parseFloat(getComputedStyle(say).lineHeight) || 20, pad = r.bottom - b.bottom;
      corners.push([0, H - pad - line * 4, a.right - r.left, H], [b.left - r.left, H - pad - b.height * 0.86, W, H]);
      const clear = () => corners.every((c) => { const x = c[0] ? c[0] : c[2], y = c[1]; return Math.hypot(xc - x, Math.max(0, y - middle(G))) > G + 6; });
      while (G > 110 && !clear()) G -= 2;
    }
    const gc = middle(G);
    L = { W, H, wide, short, top, foot, type, ring, G, xc, gc, dpr, corners, sig: 0.4,
      // the chart, with everything counted from the middle of the globe in radii of it: the shore, the height of the mountain, the moon of
      // mind and in it the sun of mathematics; and the same once the water has risen
      shore: [0.46, -0.35], tall: [0.72, 0.31], kx: 0.0256, moon: [[0, -0.255, 0.565], [0, -0.61, 0.215]], sun: [[-0.285, -0.425, 0.175], [-0.065, -0.645, 0.112]],
      // the regress, where the mountain is nearer and has the next world in the heart of it
      open: { shore: 0.46, tall: 0.88, kx: 0.0345, soft: 0.72 },
      // what is left behind goes by faster than the rest, and in the end takes in the whole page
      rush: Math.max(0.9, 1.15 * Math.hypot(W / 2, Math.max(gc, H - gc)) / (G / 0.4) - 0.45) };
    const e0 = G * 0.31, e1 = G * (wide ? 0.66 : 0.665);
    L.cube = { small: { e: e0, G: G * 0.24, c: [-e0 * 0.36, G * 0.095] }, large: { e: e1, G: G * (wide ? 0.60 : 0.635), c: [-e1 * 0.40, G * (wide ? 0.17 : 0.28)] } };
  }

  // Where every world is, for a state: a globe (x, y and radius R), the shore in it (Y), and the size of its mountain (kx to a power
  // of ten, tall). `hole` is where the mountain opens for the next world.
  function worlds(s) {
    const F = [], j0 = Math.floor(s.T + 1e-6), m = s.m, G = L.G, sig = L.sig, at = (a) => [0, 1, 2].map((i) => (i === 2 ? geo(a[0][2], a[1][2], s.d) : lerp(a[0][i], a[1][i], s.d)));
    const born = 1 - Math.pow(1 - clamp(s.p / 0.7, 0, 1), 3), dawn = smooth((s.p - 6) / 1.3), noon = smooth((s.p - 7.7) / 1), moon = at(L.moon), sun = at(L.sun);
    for (let j = j0 - 2; j < j0 + 5; j++) {
      const r = j - s.T, i = j - base;
      let x = L.xc, y = L.gc, R = G * Math.pow(sig, r);
      if (m < 1) {
        const c = i <= 0 ? [0, 0, Math.pow(sig, i)] : i === 1 ? moon : i === 2 ? sun : [sun[0], sun[1], 1e-3];
        x = lerp(L.xc + c[0] * G, x, m); y = lerp(L.gc + c[1] * G, y, m); R = geo(c[2] * G, R, m);
      }
      if (r < 0) R *= 1 + L.rush * smooth(-r);
      if (i === 0 && born < 1) R *= Math.max(0.004, born);
      if (i === 1 && dawn < 1) { y = lerp(L.gc + (L.shore[0] - L.tall[0] * 0.8) * G, y, dawn); R = dawn > 0 ? geo(1, R, dawn) : 0; }
      if (i === 2 && noon < 1) R *= noon;
      F.push({ j, r, i, w: mod3(j), x, y, R, k: R / G });
    }
    for (let n = 0; n < F.length; n++) {
      const f = F[n], next = F[n + 1], o = L.open;
      f.X = f.x; f.Y = f.y + o.shore * f.R; f.kx = o.kx * f.R; f.tall = o.tall * f.R; f.rise = 1; f.opened = 1;
      if (f.i === 0 && m < 1) {
        f.Y = lerp(f.y + lerp(L.shore[0], L.shore[1], s.d) * f.R, f.Y, m); f.kx = lerp(L.kx * f.R, f.kx, m); f.tall = lerp(lerp(L.tall[0], L.tall[1], s.d) * f.R, f.tall, m);
        f.opened = smooth((m - 0.08) / 0.92);
      } else if (f.i === 1) f.rise = f.opened = m;
      f.hole = next && next.R > 0.5 ? { x: next.x, y: next.y, r: next.R * f.opened, l: o.soft * f.R } : { x: f.x, y: f.y, r: 0, l: 1 };
      f.around = smooth((-f.r - 0.3) / 0.6);                                  // 1 when it is what surrounds the page
    }
    return F;
  }
  const worldAt = (F, j) => F.find((f) => f.j === j) || null;

  // A round hole opens in a mountain and everything about it moves straight outward to make room, the near parts most. Nothing is
  // torn and no line crosses another, so what lay in order round the place still does.
  const spot = [0, 0];
  function part(x, y, h) {
    if (h.r > 0.2) { const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy) || 1e-6, t = 1 + h.r * Math.exp(-d / h.l) / d; x = h.x + dx * t; y = h.y + dy * t; }
    spot[0] = x; spot[1] = y;
    return spot;
  }
  // and back again: how high in a mountain a place on the page is, 0 if it is not in the rock
  function within(f, x, y) {
    const h = f.hole;
    if (h.r > 0.2) {
      const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy);
      if (d < h.r) return 0;
      let q = Math.max(0, d - h.r);
      for (let i = 0; i < 5; i++) { const e = h.r * Math.exp(-q / h.l); q -= (q + e - d) / (1 - e / h.l); }
      x = h.x + dx / d * q; y = h.y + dy / d * q;
    }
    const n = Math.round(((x - f.X) / f.kx - U0) / DU), t = (f.Y - y) / (f.tall * f.rise);
    return n > 0 && n < M && t > 0 && t < SKY[f.w][n] ? t : 0;
  }
  const upon = (f, u, y) => part(f.X + u * f.kx, f.Y - y * f.tall * f.rise, f.hole);

  // Where a point falls. `n` says which copy of it: the loop comes round every three worlds.
  function place(p, n, F, s) {
    if (p.on != null) {                                            // the laws hang from the ground of a physical world
      const f = worldAt(F, 3 * n);
      return f && Object.assign(corner(p, f, s), { at: 3 * n });
    }
    const j = p.w + 3 * n, f = worldAt(F, j), chart = j - p.w === base ? 1 - s.m : 0;
    if (p.h >= 0.75) return between(j, (p.h - 0.75) / 0.25, p.x, F, s);
    if (!f) return null;
    const y = levelAt(p.h / 0.15), pad = 5 / Math.max(1, f.kx);
    const u = clamp(p.size != null ? p.size - SIZE0 : (p.x - 0.568) * 61.6, flank(p.w, y, -1) + pad, flank(p.w, y, 1) - pad), [px, py] = upon(f, u, y);
    const q = { x: px, y: py, k: f.k, r: f.r, up: y, at: j };
    if (chart > 0 && p.w === 1) {                                 // in the chart the things of mind stand one over another in its moon
      const t = p.h / 0.75, R = f.R, x = f.x + (p.x - 0.13) * R * 1.3 + R * (0.01 + 0.13 * Math.pow(t, 1.5)), yy = f.y + R * (0.14 - 0.94 * t);
      q.x = lerp(q.x, x, chart); q.y = lerp(q.y, yy, chart); q.k = lerp(q.k, 1, chart);
    }
    if (chart > 0 && p.w === 2) { q.x = lerp(q.x, f.x, chart); q.y = lerp(q.y, f.y + f.R * 0.12, chart); q.k = lerp(q.k, 0.62, chart); }
    return q;
  }
  // Between two worlds, from the summit of the one before (v = 0) to the ground of the one after (v = 1). In the regress that is the way
  // in: over the top, through the wall, and down inside the rim. In the chart it is the air about the summit.
  function between(j, v, across, F, s, lane) {
    const f = worldAt(F, j), g = worldAt(F, j + 1);
    if (!g) return null;
    const a = -Math.PI / 2 + Math.PI * Math.pow(v, 1.2) * 0.98 + 0.06, R = g.R * (lerp(1.5, 0.88, smooth(v / 0.56)) - (lane || 0) * smooth(v / 0.4) + (across - 0.5) * 0.07);
    const q = { x: g.x + Math.cos(a) * R, y: g.y + Math.sin(a) * R, k: g.k, r: g.r, up: 1, mesh: true, at: j }, chart = j - mod3(j) === base ? 1 - s.m : 0;
    if (chart > 0 && mod3(j) === 0 && f) {
      // across says which side of the summit and how far down it; the nearer to mind, the farther from the rock
      const [tx, ty] = upon(f, 0, 1), room = Math.min(g.R, f.tall * 0.8), a = across - 0.5, o = Math.abs(a), x0 = tx + (a < 0 ? -1 : 1) * room * (0.1 + o + 0.12 * v), y0 = ty + room * (0.07 + 0.95 * o - 0.1 * v);
      q.x = lerp(q.x, x0, chart); q.y = lerp(q.y, y0, chart); q.k = lerp(q.k, 1, chart);
    }
    if (chart > 0 && mod3(j) === 1) { const b = 2.3; q.x = lerp(q.x, g.x + g.R * Math.cos(b), chart); q.y = lerp(q.y, g.y + g.R * Math.sin(b), chart); q.k = lerp(q.k, 1, chart); }
    return q;
  }
  // A corner of the cube. One edge lies on the line of sizes, from small things to large ones; the other two go down and toward you.
  function corner(p, f, s) {
    const on = p.on.split(" "), c = on.includes("c") ? 0.5 : -0.5, h = on.includes(D.constants[1].sym) ? -0.5 : 0.5, g = on.includes("G") ? 0.5 : -0.5;
    const a = L.cube, deep = f.i === 0 && s.m < 1 ? s.d * (1 - s.m) : 0, z = (k) => lerp(a.small[k], a.large[k], deep), e = z("e"), tall = z("G"), cx = lerp(a.small.c[0], a.large.c[0], deep), cy = lerp(a.small.c[1], a.large.c[1], deep);
    let x = h * e, y = g * tall, w = c * e;
    if (f.i === 0 && (spin.a || spin.b)) {
      const ca = Math.cos(spin.a), sa = Math.sin(spin.a), cb = Math.cos(spin.b), sb = Math.sin(spin.b), x1 = x * ca + w * sa, w1 = w * ca - x * sa;
      x = x1; w = w1 * cb + y * sb; y = y * cb - w1 * sb;
    }
    const mid = lerp(0.6, 0.2, deep) * L.kx * L.G - cx * lerp(0.2, 0.12, deep);
    return { x: f.X + f.k * (mid + x + w / e * cx), y: f.Y + f.k * (tall / 2 + cy / 2 + y + w / e * cy), k: f.k, r: f.r, up: 0, cube: true, back: (-x * cx - y * cy) / e + w };
  }

  // ================================================================ drawing the worlds
  // One line of a mountain. A line far off is drawn with fewer points, and no point is spent beyond the page.
  function trace(c, line, f, shaken) {
    const st = f.k < 0.09 ? 6 : f.k < 0.2 ? 4 : f.k < 0.5 ? 2 : 1, hs = f.tall * f.rise, h = f.hole;
    let px = 0, py = 0, on = false;
    for (let i = 0; i < M; i += st) {
      let [x, y] = part(f.X + f.kx * uAt(i), f.Y - line[i] * hs, h);
      if (shaken) { const q = jolt(x, y); x += q[0]; y += q[1]; }
      if (!on) { c.moveTo(x, y); on = true; } else c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x; py = y;
    }
    c.lineTo(px, py);
  }
  const SEA = Array.from({ length: 46 }, () => [chance(), chance()]);
  const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); };

  function drawGlobe(F, n, s) {
    const f = F[n];
    if (f.R < 0.6) return;
    const all = f.R > Math.hypot(W, H) * 1.05;
    ctx.save();
    if (!all) { disc(ctx, f.x, f.y, f.R); ctx.clip(); }
    drawWorld(F, n, s);
    ctx.restore();
    if (all) return;
    // the rim, with a shade inside it: this is an opening, and the world is in it
    const c = C.worlds[f.w], a = 1 - f.around;
    if (f.R > 9 && a > 0.02) {
      if (f.i === 1 && s.m < 1) for (let i = 1; i < 15; i++) {
        const w = f.R * 0.16 * Math.pow(i / 14, 1.6);
        disc(ctx, f.x, f.y, f.R - w / 2); ctx.strokeStyle = thinning(f, c.line, (C.dark ? 0.0125 : 0.0102) * a, s); ctx.lineWidth = w; ctx.stroke();
      } else {
        const g = ctx.createRadialGradient(f.x, f.y, f.R * 0.84, f.x, f.y, f.R);
        g.addColorStop(0, css(c.line, 0)); g.addColorStop(0.6, css(c.line, 0.018 * a)); g.addColorStop(1, css(c.line, (C.dark ? 0.16 : 0.13) * a));
        ctx.fillStyle = g; disc(ctx, f.x, f.y, f.R); ctx.fill();
      }
    }
    disc(ctx, f.x, f.y, f.R); ctx.strokeStyle = f.i === 1 && s.m < 1 ? thinning(f, c.line, 0.85 * a, s) : css(c.line, 0.85 * a); ctx.lineWidth = clamp(1.7 * Math.pow(f.k, 0.45), 0.5, 1.8); ctx.stroke();
  }

  // in the chart the moon of mind thins to nothing toward the mountain it rises from, because there is no border there
  function thinning(f, colour, a, s) {
    const g = ctx.createLinearGradient(0, f.y - f.R, 0, f.y + f.R);
    for (const [t, v] of [[0, 1], [0.56, 1], [0.7, 0.72], [0.84, 0.2], [0.93, 0], [1, 0]]) g.addColorStop(t, css(colour, a * lerp(v, 1, s.m)));
    return g;
  }

  let F = null;                     // the worlds as they were last drawn
  let quiet = [];                   // where names stand in the water, found when the names are placed
  function drawWorld(F, n, s) {
    const f = F[n], next = F[n + 1], c = C.worlds[f.w], prev = C.worlds[mod3(f.w + 2)], stay = 1 - f.around, shaken = quakes.length > 0 && f.k > 0.3;
    const x0 = Math.max(-2, f.x - f.R), y0 = Math.max(-2, f.y - f.R), wide = Math.min(W + 2, f.x + f.R) - x0, high = Math.min(H + 2, f.y + f.R) - y0;
    ctx.fillStyle = f.i === 1 && s.m < 1 ? thinning(f, c.sky, 1, s) : css(c.sky); ctx.fillRect(x0, y0, wide, high);
    if (next) drawGlobe(F, n + 1, s);
    // the sea it stands in is where the world before it runs into this one
    if (stay > 0.01 && f.rise > 0.01) {
      const g = ctx.createLinearGradient(0, f.Y, 0, f.Y + Math.max(2, (f.y + f.R - f.Y) * lerp(0.42, 0.3, s.d)));
      g.addColorStop(0, css(prev.sky, 0)); g.addColorStop(0.5, css(prev.sky, 0.82 * f.rise * stay)); g.addColorStop(1, css(prev.sky, f.rise * stay));
      ctx.fillStyle = g; ctx.fillRect(x0, f.Y, wide, Math.max(0, y0 + high - f.Y));
      ctx.beginPath();
      const half = Math.sqrt(Math.max(0, f.R * f.R - (f.Y - f.y) * (f.Y - f.y)));
      ctx.moveTo(f.x - half, f.Y); ctx.lineTo(f.x + half, f.Y);
      if (f.R < L.G * 0.8) for (let i = 1; i < 6; i++) { const y = f.Y + (f.y + f.R - f.Y) * i / 6.4, l = half * (0.9 - 0.13 * i), o = half * (SEA[i][0] - 0.5) * 0.5; ctx.moveTo(f.x + o - l * 0.7, y); ctx.lineTo(f.x + o + l * 0.2, y); ctx.moveTo(f.x + o + l * 0.36, y); ctx.lineTo(f.x + o + l * 0.62, y); }
      ctx.strokeStyle = css(prev.line, 0.42 * f.rise * stay * smooth(f.R / 16)); ctx.lineWidth = clamp(0.9 * Math.pow(f.k, 0.4), 0.35, 0.95); ctx.stroke();
    }
    // the mountain, open where the next world is
    if (f.rise > 0.01) {
      const g0 = f.i === 0 ? grown(s.p) : null, sky = g0 ? g0.line : SKY[f.w], hs = f.tall * f.rise, peak = g0 ? g0.cap : 1, h = f.hole, crest = part(f.X, f.Y - hs * peak, h)[1];
      ctx.save();
      if (h.r > 0.5) { ctx.beginPath(); ctx.rect(x0 - 2, y0 - 2, wide + 4, high + 4); ctx.arc(h.x, h.y, h.r, 0, TAU, true); ctx.clip("evenodd"); }
      if (f.around < 1) {
        ctx.beginPath(); trace(ctx, sky, f, shaken);
        const a = part(f.X + f.kx * U1, f.Y, h); ctx.lineTo(a[0], a[1] + 0.5); trace(ctx, GROUND, f, false); ctx.closePath();
        const g = ctx.createLinearGradient(0, f.Y, 0, crest);
        for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, css(mix(c.sky, c.high, Math.pow(t, 1.35)), Math.min(1, 0.25 + t * 3))); }
        ctx.fillStyle = g; ctx.fill();
      }
      if (f.around > 0.01) { ctx.fillStyle = css(c.body, f.around); ctx.fillRect(x0, y0, wide, high); }
      const gap = hs * peak / N, lw = clamp(0.95 * Math.pow(f.k, 0.35), 0.3, 1.05), a0 = f.X - 35.3 * f.kx, a1 = f.X + (f.w === 0 ? 27 : 35.3) * f.kx;
      if (f.around < 0.999 || still.matches) for (let i = 1; i <= N; i++) {      // what surrounds the page is drawn in front, where it streams
        const t = i / N, by = i % 8 === 0 ? 8 : i % 4 === 0 ? 4 : i % 2 === 0 ? 2 : 1;
        const show = (i === N ? stay : 1) * (i === N ? 1 : smooth((gap * by - 1.5) / 1.6));
        if (show < 0.03) continue;
        ctx.beginPath(); trace(ctx, i === N ? sky : g0 ? sky.map((v, k) => v * lerp(1 / (1 + (v / peak) * (1 / t - 1)), SHARE[i][k], g0.full)) : STRATA[f.w][i], f, shaken);
        const a = lerp(i === N ? 0.92 : 0.10 + 0.42 * Math.pow(t * (g0 ? 0.35 + 0.65 * peak : 1), 1.2), C.dark ? 0.2 : 0.24, f.around) * show;
        if (f.around > 0.5 || f.kx * 27 > f.R * 0.92) ctx.strokeStyle = css(c.line, a);
        else {                                                    // where they can be seen, the shoreline thins out at the two ends of the island
          const e = ctx.createLinearGradient(a0, 0, a1, 0);
          e.addColorStop(0, css(c.line, 0)); e.addColorStop(0.06, css(c.line, a)); e.addColorStop(0.93, css(c.line, a)); e.addColorStop(1, css(c.line, 0));
          ctx.strokeStyle = e;
        }
        ctx.lineWidth = i === N ? lw * 1.2 : lw; ctx.stroke();
      }
      // the light of the world inside falls on the rock about it
      if (h.r > 5 && f.around < 0.98 && next) {
        const lit = C.worlds[next.w], w = h.r * 0.2, g = ctx.createRadialGradient(h.x, h.y, h.r, h.x, h.y, h.r + w);
        g.addColorStop(0, css(lit.sky, (C.dark ? 0.55 : 0.8) * f.opened * stay)); g.addColorStop(1, css(lit.sky, 0));
        ctx.fillStyle = g; disc(ctx, h.x, h.y, h.r + w); ctx.fill();
      }
      ctx.restore();
    }
    if (f.w === 0 && stay > 0.02) drawCube(f, s, stay * smooth((f.R - 16) / 12));
    const ruled = f.i === 0 && f.k > 0.9 && stay > 0.9 ? (1 - s.m) * (1 - smooth((s.d - 0.55) / 0.3)) : 0;
    if (ruled > 0.02) {                                            // the measure of size, along the shore
      ctx.beginPath();
      for (let e = -30; e <= 20; e += 10) { const x = f.X + (e - SIZE0) * f.kx; ctx.moveTo(x, f.Y); ctx.lineTo(x, f.Y + (e === 0 ? 7 : 4.5)); }
      ctx.strokeStyle = css(C.worlds[2].line, 0.75 * ruled); ctx.lineWidth = 1; ctx.stroke();
    }
    legends(f, F[n - 1], s);
  }
  const GROUND = new Array(M).fill(0);

  // ---- the names of the worlds are set round their rims, like the legend of a coin: the world's own inside at the top, the name of
  // the water at the foot, and outside at the top the name of the world it lies in
  const advances = new Map();
  function advance(face, text) {
    const key = face + text;
    let a = advances.get(key);
    if (!a) { ctx.font = face.replace("$", "100"); a = [0]; for (let i = 1; i <= text.length; i++) a.push(ctx.measureText(text.slice(0, i)).width / 100); advances.set(key, a); }
    return a;
  }
  const wideOf = (parts) => parts.reduce((v, [t, z, face]) => v + advance(face, t)[t.length] * z, 0);
  const written = new Map();         // the legends as they were last set
  function engrave(c, parts, x, y, R, mid, colour) {
    const under = Math.sin(mid) > 0 ? -1 : 1, d = L.dpr;
    written.set(parts.map((q) => q[0]).join(""), { x, y, R, mid, half: wideOf(parts) / R / 2, z: parts[0][1] });
    let t = mid - under * wideOf(parts) / 2 / R;
    c.save(); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = colour;
    for (const [text, z, face] of parts) {
      const a = advance(face, text);
      c.font = face.replace("$", z.toFixed(2));
      for (let i = 0; i < text.length; i++) {
        const w = (a[i + 1] - a[i]) * z, m = t + under * w / 2 / R, co = Math.cos(m), si = Math.sin(m);
        c.setTransform(-si * under * d, co * under * d, -co * under * d, -si * under * d, (x + co * R) * d, (y + si * R) * d);
        c.fillText(text[i], 0, 0);
        t += under * w / R;
      }
    }
    c.restore();
  }
  const NAME = () => `400 $px ${C.display}`, GLOSS = () => `italic 400 $px ${C.ui}`, SMALL = () => `400 $px ${C.ui}`;
  const sizeOf = (f) => Math.max(L.type * Math.pow(f.R / L.G, 0.46), Math.min(10.5, f.R * 0.34));
  function legendOf(f) {
    const w = D.worlds[f.w], z = sizeOf(f), face = z < 14 ? SMALL() : NAME(), parts = [[w.name, z, face]], more = [[", " + w.gloss, z * (z < 14 ? 0.9 : 0.68), GLOSS()]], R = f.R - z * 1.12;
    if (wideOf(parts.concat(more)) / R < (f.i !== 1 ? 1.75 : f.opened < 0.5 && f.R < L.G * 0.5 ? 1.1 : L.wide ? 1.75 : 1.35)) parts.push(...more);
    return { parts, R, z };
  }
  function footOf(f) {
    const m = D.worlds[mod3(f.w + 2)].mesh;
    let l = null;
    for (const [k, gloss] of [[L.wide ? 0.88 : 0.82, m.gloss], [0.76, m.gloss], [0.88, m.short || m.gloss]]) {      // smaller, or in fewer words, where the rim is short
      const z = Math.max(12.5, L.type * k), R = f.R - z * 0.62;
      l = { parts: [[m.name.charAt(0).toUpperCase() + m.name.slice(1), z, NAME()], [", " + gloss, Math.max(10.5, z * 0.7), GLOSS()]], R, z };
      if (wideOf(l.parts) / R < 1.75) break;
    }
    return l;
  }
  function legends(f, outer, s) {
    const c = C.worlds[f.w], seen = smooth((f.R - 20) / 3) * (f.r < 0 ? 1 - smooth(-f.r / 0.4) : 1) * (f.i === 0 ? smooth((f.k - 0.6) / 0.4) : f.i < 3 && s.m < 1 ? 1 - smooth((s.d - 0.58) / 0.25) * (1 - s.m) : 1), here = (1 - smooth(Math.abs(f.r) / 0.35)) * smooth((f.k - 0.7) / 0.3);
    if (seen > 0.02) { const l = legendOf(f); engrave(ctx, l.parts, f.x, f.y, l.R, -Math.PI / 2, css(c.line, seen)); }
    if (here > 0.02) {
      const l = footOf(f);
      engrave(ctx, l.parts, f.x, f.y, l.R, Math.PI / 2, css(C.worlds[mod3(f.w + 2)].line, here));
    }
  }
  // the legend outside the rim is set last, over the lines of the world it names
  function surround(c, F, s) {
    const f = F.find((g) => Math.abs(g.r) < 0.5), a = f ? (1 - smooth(Math.abs(f.r) / 0.35)) : 0;
    if (a < 0.02) return;
    const l = outerOf(f, s);
    engrave(c, l.parts, f.x, f.y, l.R, -Math.PI / 2, css(C.worlds[mod3(f.w + 2)].line, a));
  }
  // it is there before the globe is, which grows to meet it
  const outerOf = (f, s) => { const w = D.worlds[mod3(f.w + 2)], z = L.type; return { parts: [[w.name, z, NAME()], [", " + w.gloss, z * 0.68, GLOSS()]], R: (f.i === 0 && s.m < 0.5 ? L.G : f.R) + z * 0.5, z }; };

  // seen from above, through the water: the corner farthest from the eye is the only one hidden
  const EDGES = [["cm", "qm"], ["cm", "sr"], ["qm", "fieldtheory"], ["sr", "fieldtheory"], ["cm", "ng"], ["sr", "gr"], ["fieldtheory", "qg"], ["ng", "gr"], ["qg", "gr"], ["qm", "qmg"], ["qmg", "ng"], ["qmg", "qg"]];
  function drawCube(f, s, a) {
    if (a < 0.02) return;
    const line = C.worlds[2].line, at = {}, deep = f.i === 0 ? s.d * (1 - s.m) : 0, lw = clamp(1.25 * Math.pow(f.k, 0.4), 0.4, 1.5);
    let far = null;
    for (const p of D.points) if (p.on != null) { const q = at[p.id] = corner(p, f, s); if (quakes.length) { const j = jolt(q.x, q.y); q.x += j[0]; q.y += j[1]; } if (!far || q.back < at[far].back) far = p.id; }
    ctx.lineCap = "round"; ctx.lineWidth = lw;
    for (const [i, j] of EDGES) {
      const back = i === far || j === far;
      ctx.beginPath(); ctx.moveTo(at[i].x, at[i].y); ctx.lineTo(at[j].x, at[j].y);
      ctx.strokeStyle = css(line, a * (back ? lerp(0.24, 0.4, deep) : lerp(0.6, 0.95, deep)));
      ctx.setLineDash(back ? [2.2 * lw, 3.2 * lw] : []); ctx.stroke();
    }
    ctx.setLineDash([]);
    const lamp = f.i === 0 ? smooth((deep - 0.6) / 0.35) : 0;
    if (lamp > 0.02) {
      const p = lawAt([s.c > 0.5, s.h > 0.5, s.G > 0.5]), [x, y] = lampAt(at, s), r = p.doors.length ? 15 : p.id === "qg" ? 13 : 8.5;
      disc(ctx, x, y, r); ctx.fillStyle = css(C.hi, lamp); ctx.fill();
      ctx.strokeStyle = css(C.ink, lamp); ctx.lineWidth = 1.5; ctx.stroke();
    }
  }
  function lampAt(at, s) {
    let x = 0, y = 0;
    for (const q of D.points) if (q.on != null) { const on = q.on.split(" "), v = (on.includes("c") ? s.c : 1 - s.c) * (on.includes(D.constants[1].sym) ? s.h : 1 - s.h) * (on.includes("G") ? s.G : 1 - s.G); x += at[q.id].x * v; y += at[q.id].y * v; }
    return [x, y];
  }

  // ================================================================ the paths
  // a smooth line through points: a centripetal Catmull-Rom spline, which never loops back on itself. Between two corners of the
  // cube it runs straight, because there it is a line of the cube's own.
  function spline(P) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const b = P[i], c = P[i + 1], flat = b.cube && c.cube, k = (b.k + c.k) / 2;
      if (flat) { out.push(Object.assign([b.x, b.y, lerp(b.x, c.x, 1 / 3), lerp(b.y, c.y, 1 / 3), lerp(b.x, c.x, 2 / 3), lerp(b.y, c.y, 2 / 3), c.x, c.y], { to: c, k })); continue; }
      const a = P[i - 1] && !(P[i - 1].cube && b.cube) ? P[i - 1] : { x: 2 * b.x - c.x, y: 2 * b.y - c.y }, d = P[i + 2] || { x: 2 * c.x - b.x, y: 2 * c.y - b.y };
      const t = (p, q) => Math.max(1e-3, Math.pow(Math.hypot(q.x - p.x, q.y - p.y), 0.5)), t1 = t(a, b), t2 = t(b, c), t3 = t(c, d);
      const m1 = (z) => t2 * ((b[z] - a[z]) / t1 - (c[z] - a[z]) / (t1 + t2) + (c[z] - b[z]) / t2), m2 = (z) => t2 * ((c[z] - b[z]) / t2 - (d[z] - b[z]) / (t2 + t3) + (d[z] - c[z]) / t3);
      out.push(Object.assign([b.x, b.y, b.x + m1("x") / 3, b.y + m1("y") / 3, c.x - m2("x") / 3, c.y - m2("y") / 3, c.x, c.y], { to: c, k }));
    }
    return out;
  }
  const bez = (g, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [a * g[0] + b * g[2] + c * g[4] + d * g[6], a * g[1] + b * g[3] + c * g[5] + d * g[7]]; };
  // the first part of a curve
  function cut(g, t) {
    const l = (a, b) => a + (b - a) * t, q = [];
    for (const o of [0, 1]) { const a = l(g[o], g[o + 2]), b = l(g[o + 2], g[o + 4]), c = l(g[o + 4], g[o + 6]), d = l(a, b), e = l(b, c); q[o] = g[o]; q[o + 2] = a; q[o + 4] = d; q[o + 6] = l(d, e); }
    return q;
  }
  // On its way up from the cube a path keeps clear of the corner it does not pass through. `astray` is how far inside that corner
  // the flank stands, `veering` the side the path is to pass on (1 inside, -1 outside) and `veer` how far it has moved there.
  let veer = 1, veering = 1;
  const astray = (f, s) => corner(byId.get("cm"), f, s).x - f.X - (flank(0, 0.5, 1) + 0.5) * f.kx;
  // The points a path runs through, with the turns it takes on the way. To the summit it keeps to the side of the mountain; and from one
  // world into the next it goes the way the coordinate does, over the top, in through the wall and round inside the rim to the ground.
  function course(chain, n, F, s, lean) {
    const out = [], f = worldAt(F, 3 * n);
    const climb = (side, ys) => {
      const room = lerp(3, 21, smooth((s.d - 0.6) / 0.35)) * Math.min(1, f.k);
      for (const y of ys) {
        let [x, yy] = upon(f, y < 1 ? flank(0, y, side) + side * 0.5 : 0, y);
        if (side > 0 && y < 0.6 && s.m < 1) x -= (1 - s.m) * room * lean * Math.exp(-Math.pow(astray(f, s) / room, 2));
        out.push({ x, y: yy, k: f.k, r: f.r, turn: true });
      }
    };
    chain.forEach((id, i) => {
      const p = byId.get(id), q = place(p, n, F, s), from = i ? byId.get(chain[i - 1]) : null;
      if (from && f && p.w === 0 && p.h >= 0.75) climb(from.on != null ? 1 : -1, from.on != null ? [0.5, 0.78] : s.m > 0.02 ? [0.55, 0.8, 1] : [0.55, 0.8]);
      if (from && f && q && from.w === 0 && from.h < 0.75 && p.w === 1 && s.m > 0.001) {
        const a = out[out.length - 1];
        for (const v of [0.14, 0.3, 0.46, 0.62, 0.78, 0.94]) { const b = between(3 * n, v, 0.5, F, s, 0.13); out.push({ x: lerp(lerp(a.x, q.x, v), b.x, s.m), y: lerp(lerp(a.y, q.y, v), b.y, s.m), k: lerp(1, b.k, s.m), r: b.r, turn: true }); }
      }
      if (q) out.push(Object.assign({}, q, { id }));
    });
    if (quakes.length) for (const q of out) { const j = jolt(q.x, q.y); q.x += j[0]; q.y += j[1]; }
    return out;
  }
  // how far along a path the things exist yet, as a number of its stretches
  function reach(segs, s) {
    let n = 0;
    for (const g of segs) { const id = g.to.id || (segs.slice(segs.indexOf(g)).find((h) => h.to.id) || g).to.id, t = s.p >= LAST || !id ? 1 : clamp((s.p - byId.get(id).since) / 0.35 + 0.6, 0, 1); n += t; if (t < 1) break; }
    return n;
  }
  let wires = [];                   // the paths as they were last drawn, for the light that runs along them
  function drawPath(F, s) {
    veer = ease(veer, veering); wires = [];
    if (gone) { gone.a = ease(gone.a, 0); if (gone.a < 0.02) gone = null; else drawWay(gone.way, gone.a, F, Object.assign({}, s, { q: gone.q })); }
    if (pathOf()) drawWay(pathOf(), 1, F, s);
  }
  function drawWay(way, shown, F, s) {
    const lawful = way.chains.some((c) => c.some((id) => byId.get(id).on != null)), lit = shown * (lawful ? 1 : 1 - smooth(s.d * 1.6));
    if (lit < 0.01) return;
    for (let n = Math.floor((s.T - 2) / 3); n <= Math.floor(s.T / 3) + 1; n++) {
      const near = n === copyOf(s.T), deeper = n > Math.round(base / 3) ? s.m : 1;
      if (deeper < 0.03) continue;
      for (const chain of way.chains) {
        const pts = course(chain, n, F, s, veer), k = Math.max(0, ...pts.filter((q) => q.r > -0.5).map((q) => q.k));
        if (pts.length < 2 || k < 0.05 || byId.get(chain[0]).since > s.p + 0.2) continue;
        const segs = spline(pts), upto = Math.min(reach(segs, s), near ? s.q * segs.length : segs.length), a = deeper * lit;
        if (upto <= 0.001) continue;
        const run = (colour, z) => {
          ctx.strokeStyle = colour;
          for (let i = 0; i < upto; i++) { const g = upto - i < 1 ? cut(segs[i], upto - i) : segs[i]; ctx.lineWidth = z * clamp(Math.pow(segs[i].k, 0.55), 0.1, 1.25); ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.bezierCurveTo(g[2], g[3], g[4], g[5], g[6], g[7]); ctx.stroke(); }
        };
        ctx.save(); ctx.lineCap = ctx.lineJoin = "round";
        if (C.dark) run(css(C.hi, 0.95 * a), 2.6); else { run(css(C.hi, a), 8); run(css(C.ink, 0.92 * a), 1.5); }
        ctx.restore();
        if (near && shown === 1 && upto > segs.length - 0.02) wires.push(segs);
      }
      const tied = near ? lit * smooth((s.q - 0.9) / 0.1) : 0;
      if (tied < 0.02) continue;
      ctx.save(); ctx.lineCap = "round"; ctx.setLineDash([0.1, 5]); ctx.lineWidth = 1.7;
      for (const l of way.links) {
        const p1 = byId.get(l.a), p2 = byId.get(l.b), a = place(p1, n, F, s), b = place(p2, n, F, s), born = smooth((s.p - Math.max(p1.since, p2.since)) / 0.3 + 0.5);
        if (!a || !b || a.r < -0.4 || born < 0.02) continue;
        const sun = p2.w === 2 && worldAt(F, 2 + 3 * n);           // the tie that closes the loop, from the laws up to mathematics, comes to its rim
        if (sun) { const dx = a.x - sun.x, dy = a.y - sun.y, d = Math.hypot(dx, dy) || 1, z = sun.R * 1.02; b.x = sun.x + dx / d * z; b.y = sun.y + dy / d * z; }
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, far = p2.w === 2, side = far || dx < 0 ? 1 : -1, bend = Math.min(far ? 90 : 40, len * (far ? 0.2 : 0.16)) * side;
        ctx.lineWidth = 1.7 * clamp(Math.pow(Math.min(a.k, 1), 0.5), 0.3, 1);
        ctx.strokeStyle = css(far ? C.worlds[2].line : C.ink, (far ? 0.7 : 0.55) * tied * born);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2 - dy / len * bend, (a.y + b.y) / 2 + dx / len * bend, b.x, b.y); ctx.stroke();
      }
      ctx.restore();
    }
  }
  // the loop comes round every three worlds, so every point has copies; this is the one nearest to where the reader stands
  const copyOf = (T) => Math.round((T - 0.95) / 3);
  function copy(p, F, s) {
    const n0 = copyOf(s.T);
    for (let n = n0 - 1; n <= n0 + 1; n++) { const q = place(p, n, F, s); if (q && q.r > -0.62 && q.r <= 2.38) return q; }
    return null;
  }

  // ================================================================ names and marks, set in type over the picture
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  // the two ends of the measure of size
  const ends = [[-35, "10<sup>\u221235</sup> m"], [26.6, "10<sup>26</sup> m"]].map(([e, t], i) => { const b = el("div", `end e${i}`, `<span>${t}</span>`); marks.append(b); return { b, e, i }; });
  const endSpot = (o, F) => { const f = worldAt(F, base) || F[2], y = f.Y + 6, half = Math.sqrt(Math.max(0, f.R * f.R - Math.pow(y + 13 - f.y, 2))) - 6; return { x: o.i ? Math.min(f.X + (o.e - SIZE0) * f.kx + 14, f.x + half) : Math.max(f.X + (o.e - SIZE0) * f.kx, f.x - half), y }; };
  const dots = D.points.map((p) => {
    const b = el("button", "pt"), lab = el("span", "lab");
    b.type = "button"; b.dataset.id = p.id;
    b.append(el("i", "dot", p.num ? esc(p.num) : p.id === "qg" ? "?" : ""), lab);
    marks.append(b);
    b.addEventListener("click", (e) => { e.stopPropagation(); if (performance.now() - letGo < 60) return; const d = dotOf.get(p.id); if (d.q) knock(d.q.x, d.q.y, 4); pick(picked === p.id ? null : p.id); });
    return { p, b, lab, ox: 12, oy: 0, w: 0, h: 0, text: "", fit: 1, la: 0 };
  });
  const dotOf = new Map(dots.map((d) => [d.p.id, d]));

  // a name that is replaced fades where it stands
  function leave(d) {
    if (!d.text || d.la < 0.1 || still.matches || !d.lab.animate || d.b.style.visibility === "hidden") return 0;
    const old = d.lab.cloneNode(true);
    old.style.fontStyle = getComputedStyle(d.lab).fontStyle;
    old.setAttribute("aria-hidden", "true"); old.classList.add("old"); d.b.append(old);
    old.animate([{ opacity: d.la }, { opacity: 0 }], { duration: 260, easing: "ease-out", fill: "forwards" }).onfinish = () => old.remove();
    return -3;                                                          // and the new one waits until it has nearly gone
  }
  function label(d) {
    const p = d.p, way = pathOf(), on = way && way.chains.some((c) => c.includes(p.id)), near = way && way.links.some((l) => l.b === p.id || l.a === p.id);
    d.on = !!on; d.near = !on && !!near; d.goal = way && way.goal === p.id;
    let text = "";
    const lawful = way && way.chains.some((c) => c.some((id) => byId.get(id).on != null));
    if (on && !(view === "laws" && p.on == null && !lawful)) text = ((!L.wide || L.short) && way.short && way.short[p.id]) || way.as[p.id];
    else if (p.on != null) text = view === "laws" ? p.name : "";
    else if (view === "laws") text = picked === p.id ? p.name : "";
    else if (near || picked === p.id || !way) text = way ? p.name : p.label;
    const slim = !L.wide && view === "regress" && p.on == null && !p.lines && / /.test(text), form = text + (slim ? "|" : "");
    const from = form !== d.form ? leave(d) : 0;
    d.b.className = "pt" + (on ? " on" : "") + (d.near ? " near" : "") + (d.goal ? " goal" : "") + (picked === p.id ? " sel" : "") + (p.doors.length ? " door" : "") + (p.on != null ? " law" : "") + (p.id === "qg" ? " unknown" : "") + (text ? " named" : "");
    if (form !== d.form) {
      d.form = form; d.text = text; d.fresh = true; d.la = from;
      d.lab.innerHTML = p.lines && text === p.name && (!L.wide || p.on == null || /in$/.test(CORNER[p.id])) ? p.lines.map(esc).join("<br>")
        : slim ? esc(text).replace(/^(a|an|the) (\S+)$/, "$1&nbsp;$2").replace(/ (?=\S+$)/, "<br>").replace("&nbsp;", " ")
        : esc(text).replace("quantum mechanics, then quantum electro", L.wide ? "quantum<br>mechanics, then quantum<br>electro" : "quantum mechanics,<br>then quantum electro").replace(/^(quantum|classical) electro/, L.wide ? (p.id === "sr" ? "$1<br>electro" : "$1 electro") : "$1<br>electro-<br>");
    }
    d.b.setAttribute("aria-label", [p.name].concat(p.also).join(", ") + (p.doors.length ? ", opens a plate" : ""));
    d.b.setAttribute("aria-pressed", String(picked === p.id));
  }

  let resting = true;
  const snap = (v) => (resting ? Math.round(v * L.dpr) / L.dpr : v.toFixed(2));
  const vary = (d, name, v) => { if (d[name] !== v) { d[name] = v; d.b.style.setProperty(name, v); } };     // a name is painted again only when it has to be
  // the colour of the picture at a place, for the halo a name is set on
  function ground(x, y, F, s) {
    let c = C.worlds[2].body;
    for (const f of F) {
      if (f.around > 0.5) { c = C.worlds[f.w].body; continue; }
      if (f.R < 8 || Math.hypot(x - f.x, y - f.y) > f.R) break;
      c = f.rise > 0.5 && y > f.Y + 6 ? C.worlds[mod3(f.w + 2)].sky : C.worlds[f.w].sky;
      if (s.m > 0.5 && y < f.Y) { const h = f.hole, d = Math.hypot(x - h.x, y - h.y); if (d > h.r && d < h.r + f.R * 0.2) c = mix(c, C.worlds[f.w].high, 0.34); }
    }
    return c;
  }
  function overlay(F, s) {
    const seen = new Map(drifting(F, s).map((o) => [o[0], o]));
    for (const [id, q] of shapes) {
      const o = seen.get(id), on = !!o && o[4] > 0.5;
      q.e.style.visibility = on ? "visible" : "hidden";
      if (on) { const r = Math.max(20, o[3] * 1.12); q.e.style.width = q.e.style.height = `${(2 * r).toFixed(1)}px`; q.e.style.transform = `translate(${(o[1] - r).toFixed(1)}px,${(o[2] - r).toFixed(1)}px)`; }
    }
    const way = pathOf(), lawful = !!way && way.chains.some((c) => c.some((id) => byId.get(id).on != null)), off = smooth((turned() - 0.08) / 0.3);
    for (const d of dots) {
      const q = copy(d.p, F, s), other = !d.on && !d.near;
      let a = 0, fit = 1;
      // how much a mark belongs to what is being looked at
      if (d.p.on != null) fit = other ? smooth((s.d - 0.55) / 0.35) : 1;                   // the other corners show only when the cube is open
      else if (path && other && picked !== d.p.id && !d.p.doors.length) fit = 0;
      else if (!lawful && !d.p.doors.length) fit = 1 - smooth(s.d * 1.6);
      else if (other) fit = 1 - 0.8 * s.d;
      d.fit = ease(d.fit, fit);
      if (q) {
        const born = smooth((s.p - d.p.since) / 0.25 + 0.5), size = q.k, big = smooth((size - (d.p.doors.length ? 0.22 : q.cube ? 0.2 : 0.1)) / 0.12);
        a = big * (q.r < 0 ? 1 - smooth((-q.r - (q.mesh ? 0.2 : 0)) / 0.55) : 1) * born;
        a *= d.fit;
        if (quakes.length) { const j = jolt(q.x, q.y); q.x += j[0]; q.y += j[1]; }
        if (q.y > H + 20 || q.y < -20 || q.x < -20 || q.x > W + 20) a = 0;
      }
      d.q = q; d.a = a;
      d.b.style.visibility = a < 0.02 ? "hidden" : "visible";
      if (a < 0.02) { d.la = 0; continue; }
      d.b.style.transform = `translate(${snap(q.x)}px,${snap(q.y)}px)`;
      d.b.style.opacity = a.toFixed(3);
      vary(d, "--k", clamp(Math.pow(q.k, 0.3), 0.62, 1).toFixed(2));
      const la = d.text && !d.mute ? (q.cube ? (d.on ? 1 : smooth((s.d - 0.6) / 0.35)) * smooth((q.k - 0.5) / 0.3) * (1 - off) : 1) * smooth((q.k - 0.2) / 0.1) * (q.r < 0 ? 1 - smooth(-q.r / 0.3) : 1) * (d.on && s.q < 1 ? smooth((s.q - 0.75) / 0.25) : 1) : 0;
      d.la = ease(d.la, la);
      if (d.la > 0.02) vary(d, "--halo", css(ground(q.x + d.ox + d.w / 2, q.y + d.oy + d.h / 2, F, s)));
      d.lab.style.opacity = Math.max(0, d.la).toFixed(3);
    }
    for (const o of ends) { const f = worldAt(F, base), a = f && !(o.hide && s.d < 0.6 && s.m < 0.5) ? (1 - smooth(s.m * 2)) * (1 - smooth((s.d - 0.55) / 0.3)) * (1 - smooth(Math.abs(s.T - base) * 3)) * smooth((f.k - 0.8) / 0.2) : 0; o.b.style.visibility = a < 0.02 ? "hidden" : "visible"; o.b.style.opacity = a.toFixed(3); if (a >= 0.02) { const q = endSpot(o, F); o.b.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; } }
  }

  // ---- finding room for the names: each is tried on every side of its mark, where the picture will come to rest ----
  const CORNER = { cm: "e", qm: "w", sr: "nw-in", fieldtheory: "w", ng: "e", qmg: "ne-in", gr: "s", qg: "s" };
  function arrange() {
    dots.forEach(label);
    const s = Object.assign({}, goal, { q: 1, p: LAST }), F = worlds(s), nPath = copyOf(s.T), taken = [], line = [], all = [], land = worldAt(F, 3 * nPath);
    if (land) veering = astray(land, s) >= (view === "laws" ? 0 : 4) ? 1 : -1;
    const hit = (a, b, pad) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + pad) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + pad);
    const f0 = F.find((f) => f.r > -0.5), ring = (x, y, R, w) => { const m = clamp(Math.round(R * TAU / 7), 12, 400); for (let i = 0; i < m; i++) line.push([x + R * Math.cos(i / m * TAU), y + R * Math.sin(i / m * TAU), w]); };
    // the rims, the legends set round them and the marks themselves are there already
    for (const f of F) {
      if (f.r < -0.5 || f.R < 20) continue;
      ring(f.x, f.y, f.R, 5);
      for (const l of f === f0 ? [legendOf(f), outerOf(f, s)] : [legendOf(f)]) {
        const half = wideOf(l.parts) / l.R / 2;
        for (let a = -half; a <= half; a += 9 / l.R) { const x = f.x + Math.sin(a) * (l.R + l.z * 0.3), y = f.y - Math.cos(a) * (l.R + l.z * 0.3); taken.push([x - 6, y - l.z * 0.62, x + 6, y + l.z * 0.62, 2]); }
      }
    }
    const foot = [], l = footOf(f0), R = l.R - l.z * 0.3, half = wideOf(l.parts) / l.R / 2;
    for (let a = -half; a <= half; a += 9 / R) { const x = f0.x + Math.sin(a) * R, y = f0.y + Math.cos(a) * R; foot.push([x - 4, y - l.z * 0.5, x + 4, y + l.z * 0.5, 2]); }
    taken.push(...foot);
    for (const o of ends) { const q = endSpot(o, F), w = o.b.firstChild.offsetWidth, h = o.b.firstChild.offsetHeight; o.rect = [o.i ? q.x - w : q.x, q.y, o.i ? q.x : q.x + w, q.y + h]; }
    const measured = s.m < 0.5 && s.d < 0.6 && !ends.some((o) => foot.some((t) => hit(o.rect, t, 0) > 0));
    for (const o of ends) { o.hide = !measured; if (measured) taken.push([o.rect[0] - 8, o.rect[1], o.rect[2] + 8, o.rect[3], 3]); }
    for (const c of L.corners) taken.push([...c, 3]);
    for (const [, x, y, r] of drifting(F, s)) taken.push([x - r, y - r, x + r, y + r, 2]);
    for (const d of dots) {
      const q = d.end = copy(d.p, F, s);
      if (!q || q.k < 0.12 || q.y > H) continue;
      const r = d.p.doors.length ? 12 : 4;
      if (d.on || d.near || d.p.doors.length || (d.p.on == null ? !path : view === "laws")) taken.push([q.x - r, q.y - r, q.x + r, q.y + r, 3, d]);   // a name must not cover another mark
      if (d.text && q.k > 0.2 && q.r > -0.3 && !(q.cube && q.k < 0.6)) all.push(d);   // a cube seen small keeps its path and leaves out its names
    }
    const way = pathOf(), sample = (g) => { const m = clamp(Math.ceil(Math.hypot(g[6] - g[0], g[7] - g[1]) / 5), 3, 60); for (let i = 0; i <= m; i++) line.push([...bez(g, i / m), 16]); };
    if (way) for (const chain of way.chains) spline(course(chain, nPath, F, s, veering)).forEach(sample);
    const cube = F.find((f) => f.w === 0 && f.r > -0.5 && f.r < 1.5);
    if (cube) for (const [i, j] of EDGES) { const a = corner(byId.get(i), cube, s), b = corner(byId.get(j), cube, s); for (let n = 0; n <= 8; n++) line.push([lerp(a.x, b.x, n / 8), lerp(a.y, b.y, n / 8), 3]); }
    // the ink of a mountain thickens with height, so a name is better in the open; crossing the line of the ground is worst
    const rock = F.filter((f) => f.r > -0.5 && f.r < 1.5 && f.rise > 0.5);
    for (const f of rock) for (let i = 0; i < M; i += 2) { const [x, y] = part(f.X + f.kx * uAt(i), f.Y - SKY[f.w][i] * f.tall, f.hole); if (SKY[f.w][i] > 0.02) line.push([x, y, 1.6]); }
    const low = L.wide ? H - 10 : H - L.foot + 2;
    const cost = (b, d, bias) => {
      const my = (b[1] + b[3]) / 2;
      let c = bias + 60 * (Math.max(0, 5 - b[0]) + Math.max(0, b[2] - (W - 5)) + Math.max(0, L.top - 2 - b[1]) + Math.max(0, b[3] - low));
      for (const t of d.about) c += hit(b, t, 2) * 0.25 * t[4];
      for (const o of all) if (o !== d && o.on && Math.abs(o.end.y - my) + 1 < Math.abs(d.end.y - my) && Math.abs(o.end.x - d.end.x) < 60) c += 14;
      for (const p of d.cross) if (p[0] > b[0] - 3 && p[0] < b[2] + 3 && p[1] > b[1] + 1 && p[1] < b[3] - 1) c += p[2];
      for (const f of rock) for (let i = 0; i < 6; i++) { const t = within(f, lerp(b[0], b[2], i / 5), my); if (t > 0) c += 3.4 + 20 * t; if (f === f0 && Math.abs(my - f.Y) < 6) c += 3; }
      return c;
    };
    for (const d of all) { d.lab.classList.toggle("small", !d.end.cube && (d.end.k < 0.6 || (!L.wide && !!d.p.num && s.m < 0.5))); d.lab.style.textAlign = "left"; d.w = d.lab.offsetWidth; d.h = d.lab.offsetHeight; d.rect = null; }
    // only what is within reach of a name can be in its way
    for (const d of all) { const x = d.w + 40, y = d.h + 40, near = (a, b, c, e) => c > d.end.x - x && a < d.end.x + x && e > d.end.y - y && b < d.end.y + y; d.cross = line.filter((p) => near(p[0], p[1], p[0], p[1])); d.about = taken.filter((t) => t[5] !== d && near(t[0], t[1], t[2], t[3])); }
    const tries = (d) => {
      const g = d.p.doors.length ? 16 : d.goal ? 12 : 9, w = d.w, h = d.h, q = d.end;
      if (d.p.num && s.m < 0.5) {                                 // about the sun
        const f = worldAt(F, base + 2), R = f.R + 5, x = f.x - q.x, y = f.y - q.y;
        return [[x - w / 2, y + R, 0], [x - w * 0.2, y + R - 2, 2], [x - w * 0.8, y + R - 2, 2], [x + R * 0.8, y + R * 0.4, 4], [x - R * 0.8 - w, y + R * 0.4, 4], [x - R - w, y - h / 2, 5], [x + R, y - h / 2, 5]];
      }
      if (d.p.on != null && s.d > 0.3) {
        const in1 = 8, o = { e: [g + 4, -4], w: d.p.id === "qm" ? [-w - Math.min(38, L.cube.large.e * 0.27), -3] : [-g - w, -8], s: [-w / 2, 10], "nw-in": [-g - w, in1], "ne-in": [g, -h - in1 + 2] }[CORNER[d.p.id]];
        const own = d.p.id === "qm" && d.on ? [[g, 2, 0], [5, -h - 5, 1], [o[0], o[1], 26]] : [[o[0], o[1], 0]];
        return [...own, [-w - g, -h / 2, 6], [g, -h / 2, 6], [-w / 2, g + 2, 6], [-w / 2, -g - h, 6], [2, -g - h, 6], [-w - 2, -g - h, 6], [g, g - 4, 6], [-w - g, g - 4, 6]];
      }
      const left = d.p.w === 1 && q.r > 0.5 && s.m < 0.5 ? false : q.mesh && s.m > 0.5 ? true : q.x < (f0 ? f0.X : L.xc) + 4, out = [];
      for (const dy of [0, -3, 3, -5, 5, -8, 8, -12, 12, -16, 16]) { out.push([g, -h / 2 + dy, (left ? 9 : 0) + Math.abs(dy) * 0.6], [-g - w, -h / 2 + dy, (left ? 0 : 9) + Math.abs(dy) * 0.6]); }
      for (const k of [0, 0.2, 0.4, 0.6, 0.8]) { out.push([-w * (1 - k) + g - 4, -h - 8, 7 + k * (left ? 6 : -3)], [-w * (1 - k) + g - 4, 8, 8 + k * (left ? 6 : -3)]); }
      // a point low on the land may be named under the shore
      if (f0 && f0.Y - q.y > 4 && f0.Y - q.y < 46) for (const k of [0, 0.25, 0.5]) out.push([-w * (1 - k) + 6, f0.Y - q.y + 5, 9 + k * 4]);
      return out;
    };
    // what each place costs by itself is worked out once; what the other names add to it changes as they move
    for (const d of all) { d.tries = tries(d); d.at = d.tries.map((t) => [d.end.x + t[0], d.end.y + t[1], d.end.x + t[0] + d.w, d.end.y + t[1] + d.h]); d.own = d.tries.map((t, i) => cost(d.at[i], d, t[2])); }
    const total = (d, i, but) => { let c = d.own[i]; for (const o of all) if (o !== d && o !== but && o.rect) c += hit(d.at[i], o.rect, 2) * 1.2; return c; };
    const put = (d, i, c) => { d.pick = i; d.ox = d.tries[i][0]; d.oy = d.tries[i][1]; d.rect = d.at[i]; d.cost = c; };
    for (let round = 0, moved = true; round < 6 && moved; round++) {
      moved = false;
      for (const d of all) {
        let best = 0, least = Infinity;
        for (let i = 0; i < d.tries.length; i++) { const c = total(d, i); if (c < least) { least = c; best = i; } }
        if (!round || best !== d.pick) moved = true;
        put(d, best, least);
      }
    }
    // two names that stand in each other's way are moved together
    for (let round = 0; round < 3; round++) for (const d of all) if (d.cost > 8) for (const o of all) {
      if (o === d || Math.abs(o.end.x - d.end.x) > 110 || Math.abs(o.end.y - d.end.y) > 60) continue;
      const da = d.tries.map((_, i) => total(d, i, o)), oa = o.tries.map((_, i) => total(o, i, d)), floor = Math.min(...oa);
      let least = Infinity, i = 0, j = 0, over = 0;
      da.forEach((a, m) => { if (a + floor < least) oa.forEach((b, n) => { if (a + b >= least) return; const h = hit(d.at[m], o.at[n], 2) * 1.2, c = a + b + 2 * h; if (c < least) { least = c; i = m; j = n; over = h; } }); });
      put(d, i, da[i] + over); put(o, j, oa[j] + over);
    }
    // where there is no room for a name the mark goes without, unless it is on the path and near
    for (const d of dots) d.mute = false;
    for (const d of all) if (picked !== d.p.id && (d.p.on == null || s.m > 0.5) && d.cost > (d.end.k < 0.6 ? 26 : d.p.on != null ? 34 : d.on || d.near ? 400 : L.G < 150 ? 60 : 110)) { d.mute = true; d.rect = null; }
    quiet = all.filter((d) => d.rect && d.rect[3] > f0.Y).map((d) => d.rect).concat(measured ? ends.map((o) => o.rect) : []);
    for (const d of all) if (d.fresh) d.lab.style.transition = "none";                       // a new name appears in its place, one that stays moves to it
    for (const d of all) {
      d.lab.style.transform = `translate(${Math.round(d.ox)}px,${Math.round(d.oy)}px)`;
      d.lab.style.textAlign = d.ox + d.w < 2 ? "right" : d.ox < 0 && d.ox + d.w > 4 ? "center" : "left";
    }
    void stage.offsetWidth;
    for (const d of all) if (d.fresh) { d.lab.style.transition = ""; d.fresh = false; }
  }

  // ================================================================ what never keeps still
  // Drawn over the picture on every frame: the lines of the world outside, which stream round the globe; the forms adrift in
  // mathematics; the water; the light that runs along a path; the dust that matter settled out of; and the first light of all.
  let clock = 0, flow = 0;
  const inkOf = (w) => C.worlds[w].line;

  // ---- a few of the forms of mathematics, as lines in space
  const FORMS = (() => {
    const run = (n, f, shut) => Array.from({ length: n + (shut ? 1 : 0) }, (_, i) => f((i % n) / (shut ? n : n - 1) * TAU));
    const trefoil = [run(110, (t) => [(Math.sin(t) + 2 * Math.sin(2 * t)) / 3, (Math.cos(t) - 2 * Math.cos(2 * t)) / 3, -Math.sin(3 * t) / 2.2], true)];
    const g = (1 + Math.sqrt(5)) / 2, q = Math.hypot(1, g), ico = [];
    for (const a of [-1, 1]) for (const b of [-g, g]) { ico.push([0, a / q, b / q], [a / q, b / q, 0], [b / q, 0, a / q]); }
    const near = (P, d) => { const out = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (Math.abs(Math.hypot(...P[i].map((v, k) => v - P[j][k])) - d) < 1e-3) out.push([P[i], P[j]]); return out; };
    const tess = Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].map((b) => (i >> b & 1 ? 0.5 : -0.5)));
    const strip = [run(120, (t) => { const u = t * 2, v = 0.34; return [(0.7 + v * Math.cos(u / 2)) * Math.cos(u), (0.7 + v * Math.cos(u / 2)) * Math.sin(u), v * Math.sin(u / 2)]; }, true), ...Array.from({ length: 26 }, (_, i) => { const u = i / 26 * TAU, p = (v) => [(0.7 + v * Math.cos(u / 2)) * Math.cos(u), (0.7 + v * Math.cos(u / 2)) * Math.sin(u), v * Math.sin(u / 2)]; return [p(-0.34), p(0.34)]; })];
    // the Hopf fibration: circles, one over each point of a sphere, every two of them linked
    const hopf = [];
    for (const [th, m] of [[1.12, 16]]) for (let i = 0; i < m; i++) {
      const f = i / m * TAU, a = Math.cos(th / 2), b = Math.sin(th / 2);
      hopf.push(run(34, (t) => { const x = a * Math.cos(t + f), y = a * Math.sin(t + f), z = b * Math.cos(t), w = b * Math.sin(t), d = 1 - w; return [x / d * 0.46, y / d * 0.46, z / d * 0.46]; }, true));
    }
    const roots = []; [[0.209, 0], [0.3383, 0], [0.4158, 6], [0.5027, 6], [0.618, 0], [0.6728, 6], [0.8134, 6], [1, 0]].forEach(([r, o]) => { for (let i = 0; i < 30; i++) { const a = (i * 12 + o) / 360 * TAU; roots.push([r * Math.cos(a), r * Math.sin(a)]); } });
    return { hopf: { lines: hopf }, trefoil: { lines: trefoil, heavy: true }, tesseract: { lines: near(tess, 1), four: true }, solid: { lines: near(ico, 2 / q), heavy: true }, strip: { lines: strip }, roots: { dots: roots } };
  })();
  // Each of them can be turned by hand, goes on turning when it is let go, and says what it is
  const shapes = new Map(D.forms.map((f) => {
    const e = el("button", "form"), q = { f, e, x: 0, y: 0, r: 1, on: 0, a: 0, b: 0, va: 0, vb: 0, held: false };
    e.type = "button"; e.dataset.id = f.id; e.setAttribute("aria-label", f.name); marks.append(e);
    e.addEventListener("click", (ev) => { ev.stopPropagation(); if (performance.now() - letGo < 60) return; hurry(); q.va += 7; q.vb += 2.6; ping(q.x, q.y, q.r * 1.4, inkOf(2)); tell(told === f.id ? null : f.id); });
    return [f.id, q];
  }));
  function form(c, q, a) {
    const f = FORMS[q.f.id], { x, y, r } = q, t = clock, chosen = told === q.f.id, colour = chosen && C.dark ? C.hi : inkOf(2);
    const p = t * 0.23 + q.a + r, o = t * 0.31 + q.b + r * 0.7, cp = Math.cos(p), sp = Math.sin(p), co = Math.cos(o), so = Math.sin(o);
    if (f.dots) {
      const z = t * 0.08 + q.a - q.b, cz = Math.cos(z), sz = Math.sin(z), dots = new Path2D(), halo = new Path2D(), s = clamp(r / 34, 0.8, 1.9) * (chosen ? 0.62 : 0.5);
      for (const [u, v] of f.dots) { const px = x + (u * cz - v * sz) * r, py = y + (u * sz + v * cz) * r; dots.moveTo(px + s, py); dots.arc(px, py, s, 0, TAU); if (chosen) { halo.moveTo(px + s * 3.4, py); halo.arc(px, py, s * 3.4, 0, TAU); } }
      if (chosen && !C.dark) { c.fillStyle = css(C.hi, a); c.fill(halo); }
      c.fillStyle = css(colour, a * 0.95); c.fill(dots); return;
    }
    // each line is drawn in two strengths, the half nearer the eye the darker
    const two = [new Path2D(), new Path2D()], cw = Math.cos(t * 0.4 + q.a * 0.5), sw = Math.sin(t * 0.4 + q.a * 0.5);
    for (const line of f.lines) {
      let px = 0, py = 0, pz = 0;
      line.forEach((q, i) => {
        let [u, v, w] = q;
        if (f.four) { const h = q[3], u1 = u * cw - h * sw, h1 = u * sw + h * cw, k = 1 / (1.9 - h1); u = u1 * k * 1.25; v *= k * 1.25; w *= k * 1.25; }
        const x1 = u * cp + w * sp, z1 = w * cp - u * sp, y1 = v * co - z1 * so, z2 = v * so + z1 * co, k = r * 1.05 / (1 - z2 * 0.18), nx = x + x1 * k, ny = y + y1 * k;
        if (i) { const g = two[pz + z2 > 0 ? 1 : 0]; g.moveTo(px, py); g.lineTo(nx, ny); }
        px = nx; py = ny; pz = z2;
      });
    }
    c.lineCap = "round";
    if (chosen && !C.dark) { c.lineWidth = f.heavy ? 6 : 4; c.strokeStyle = css(C.hi, a); c.stroke(two[0]); c.stroke(two[1]); }      // what is chosen carries the reader's mark
    c.lineWidth = f.heavy ? 1.3 : 0.8; c.strokeStyle = css(colour, a * 0.42); c.stroke(two[0]); c.lineWidth *= 1.15; c.strokeStyle = css(colour, a); c.stroke(two[1]);
  }
  // where they drift: about the edges of the page, clear of the globe and of the words
  function stations() {
    const G = L.G, out = [];
    if (L.wide) {
      const x = (W / 2 - G) * 0.5, r = Math.min(x * 0.5, H * 0.105, 92);
      if (r > 20) out.push(["hopf", x * 0.92, H * 0.36, r * 1.18], ["solid", x * 0.62, H * 0.62, r * 0.7], ["roots", W - x * 0.95, H * 0.34, r * 1.12], ["trefoil", W - x * 0.72, H * 0.6, r * 0.78]);
      if (r > 52) out.push(["tesseract", x * 1.72, H * 0.145, r * 0.62], ["strip", W - x * 1.7, H * 0.13, r * 0.6]);
    } else {
      const r = clamp(W * 0.078, 20, 58), low = L.gc + G * 0.93;
      out.push(["hopf", W - r * 1.5, L.gc - G * 1.0, r * 1.15], ["roots", r * 1.45, Math.min(low, H - L.foot - r - 2), r * 1.12], ["strip", W - r * 1.45, Math.min(low, H - L.foot - r - 2), r]);
      if (W > 600) out.push(["tesseract", r * 1.6, L.gc - G * 0.98, r]);
    }
    return out;
  }
  // Where they are now, and how plainly they can be seen: about the page while mathematics is what lies outside the globe; in its own
  // sky, about the hill that holds the physical world, for someone who stands on it.
  const SKYWARD = [["hopf", -0.73, -0.245, 0.13], ["roots", 0.68, -0.4, 0.14], ["trefoil", -0.83, 0.06, 0.085], ["tesseract", 0.82, 0.07, 0.085]];
  function drifting(F, s) {
    const out = [], n = shell(F), away = mod(s.T + 1.5, 3) - 1.5, about = n && F[n].w === 2 ? 1 - smooth(Math.abs(away) / 0.4) : 0;
    if (about > 0.02) for (const [id, x, y, r] of stations()) out.push([id, x + 5 * Math.sin(clock * 0.21 + y), y + 5 * Math.cos(clock * 0.17 + x), r, about]);
    const f = F.find((g) => Math.abs(g.r) < 0.5), a = f && f.w === 2 ? (1 - smooth(Math.abs(f.r) / 0.35)) * smooth((f.k - 0.8) / 0.2) : 0;
    if (a > 0.02) for (const [id, u, v, r] of SKYWARD) out.push([id, f.x + u * f.R + 4 * Math.sin(clock * 0.2 + v * 9), f.y + v * f.R + 4 * Math.cos(clock * 0.23 + u * 7), r * f.R, a]);
    return out;
  }
  function adrift(c, F, s) {
    const all = drifting(F, s), f = F.find((g) => Math.abs(g.r) < 0.5);
    for (const q of shapes.values()) q.on = 0;
    if (!all.length || !f) return;
    c.save(); c.beginPath(); if (f.w !== 2) c.rect(-4, -4, W + 8, H + 8); c.arc(f.x, f.y, f.R, 0, TAU, true); c.clip("evenodd");
    for (const [id, x, y, r, a] of all) { const q = shapes.get(id), j = jolt(x, y); q.x = x + j[0]; q.y = y + j[1]; q.r = r; q.on = a; form(c, q, (told === id ? 1 : C.dark ? 0.62 : 0.6) * a); }
    c.restore();
  }

  // ---- the world outside: its lines come up from below, part round the globe and stream on
  const wave = new Float32Array(M), motes = Array.from({ length: 90 }, () => ({ x: chance(), y: chance(), z: chance(), s: 0.5 + 0.7 * chance() }));
  const shell = (F) => { let n = 0; while (F[n + 1] && F[n + 1].around > 0.999) n++; return n; };
  function outside(F, s) {
    const i = shell(F), f = F[i], g = F[i + 1];
    if (!i) return;
    const n = 30, c = inkOf(f.w), y = L.wide ? H : H - L.foot, ink = fx.createLinearGradient(0, y - 30, 0, y + 20), a = C.dark ? 0.24 : 0.27;
    ink.addColorStop(0, css(c, a)); ink.addColorStop(1, css(c, L.wide ? a : a * 0.3));
    fx.save(); fx.beginPath(); fx.rect(-4, -4, W + 8, H + 8); if (g.R > 0.5) fx.arc(g.x, g.y, g.R, 0, TAU, true); fx.clip("evenodd");
    fx.strokeStyle = ink; fx.lineWidth = 0.95; fx.beginPath();
    for (let i = 0; i < n; i++) {
      const t = (i + flow) / n * N, k = Math.floor(t), p = STRATA[f.w][k], q = STRATA[f.w][Math.min(N, k + 1)], z = t - k;
      for (let j = 0; j < M; j++) wave[j] = p[j] + (q[j] - p[j]) * z;
      trace(fx, wave, f, quakes.length > 0);
    }
    fx.stroke();
    fx.fillStyle = css(c, C.dark ? 0.6 : 0.5); fx.beginPath();
    for (let i = 0; i < (L.wide ? 90 : 46); i++) {
      const m = motes[i], y0 = L.gc + (0.5 - mod(m.y + clock * (0.006 + 0.012 * m.z), 1)) * H * 1.3, [x, yy] = part(L.xc + (m.x - 0.5) * W * 1.05 + 9 * Math.sin(clock * 0.3 * (0.6 + m.z) + i), y0, f.hole);
      if (yy > y + 6 && !L.wide) continue;
      fx.moveTo(x + m.s, yy); fx.arc(x, yy, m.s, 0, TAU);
    }
    fx.fill();
    fx.restore();
    surround(fx, F, s);
  }
  const mod = (a, n) => ((a % n) + n) % n;

  // no theory has been found for the last corner of the cube, and the light there does not settle
  function unsettled(F, s) {
    const f = worldAt(F, base), a = f && view === "laws" ? smooth((s.d - 0.85) / 0.15) * smooth((s.c * s.h * s.G - 0.85) / 0.15) : 0;
    if (a < 0.02) return;
    const q = corner(byId.get("qg"), f, s);
    for (const [r, v, n] of [[21, 0.7, 5], [28, -0.45, 9]]) { fx.beginPath(); fx.arc(q.x, q.y, r + 1.5 * Math.sin(clock * 3.1 + r), clock * v, clock * v + TAU); fx.setLineDash([TAU * r / n * 0.45, TAU * r / n * 0.55]); fx.strokeStyle = css(C.dark ? C.hi : C.ink, a * (0.3 + 0.25 * Math.sin(clock * 5 + r))); fx.lineWidth = 1.3; fx.stroke(); }
    fx.setLineDash([]);
  }

  // ---- the water is never quite still: long strokes that drift, each row at its own pace
  function water(F, s) {
    const f = F.find((g) => Math.abs(g.r) < 0.5), a = f ? (1 - smooth(Math.abs(f.r) / 0.4)) * smooth((f.k - 0.8) / 0.2) * f.rise : 0;
    if (a < 0.02) return;
    const c = inkOf(mod3(f.w + 2)), rows = L.wide ? 9 : 7, foot = f.y + f.R - L.type * 1.25, unit = f.R * 0.2;
    fx.save(); disc(fx, f.x, f.y, f.R - L.type * 1.2); fx.clip(); fx.lineCap = "round";
    for (let n = 1; n < rows; n++) {
      const t = Math.pow(n / rows, 1.15), y = lerp(f.Y, foot, t), dir = n % 2 ? 1 : -1, pace = (4 + 5 * SEA[n][0]) * dir, wide = unit * lerp(2.6, 0.9, t), turn = wide * 3.1;
      fx.beginPath();
      const first = Math.floor((f.x - f.R - clock * pace) / turn) - 1, last = Math.ceil((f.x + f.R - clock * pace) / turn);
      for (let i = first; i <= last; i++) {
        const q = SEA[mod(i * 7 + n * 11, 46)], l = wide * (0.5 + 0.9 * q[0]);
        let x0 = i * turn + clock * pace + q[1] * turn * 0.4, x1 = x0 + l;
        for (const o of quiet) if (y > o[1] - 3 && y < o[3] + 3 && x1 > o[0] - 8 && x0 < o[2] + 8) { if (o[0] - 8 - x0 > x1 - o[2] - 8) x1 = o[0] - 8; else x0 = o[2] + 8; }
        if (x1 - x0 < 7) continue;
        const h = 1.6 * Math.sin(clock * 0.9 + i + n * 1.7), d = x1 - x0, j = jolt((x0 + x1) / 2, y), jx = j[0], jy = j[1];
        fx.moveTo(x0 + jx, y + jy); fx.bezierCurveTo(x0 + d * 0.3 + jx, y - h + jy * 1.6, x0 + d * 0.7 + jx, y + h + jy * 1.6, x1 + jx, y + jy);
      }
      fx.strokeStyle = css(c, 0.34 * a * Math.pow(1 - t * 0.8, 0.8) * (1 - 0.45 * s.d)); fx.lineWidth = 0.9; fx.stroke();
    }
    fx.restore();
  }

  // ---- light runs along the path from where it starts to where it arrives, and each mark answers as it passes
  let laid = null, tracks = [];
  const pings = [];
  const ping = (x, y, r, colour) => { if (!still.matches && pings.length < 24) pings.push({ x, y, r, colour, t: 0 }); };
  function survey() {
    laid = wires;
    tracks = wires.map((segs) => {
      const P = []; let l = 0;
      segs.forEach((g, i) => { const m = clamp(Math.ceil(Math.hypot(g[6] - g[0], g[7] - g[1]) / 7), 2, 40); for (let j = i ? 1 : 0; j <= m; j++) { const [x, y] = bez(g, j / m), q = P[P.length - 1]; if (q) l += Math.hypot(x - q.x, y - q.y) / Math.max(0.12, Math.pow(g.k, 0.7)); P.push({ x, y, l, k: g.k, id: j === m ? g.to.id : null }); } });
      return { P, l };
    });
  }
  function light(dt) {
    if (laid !== wires) survey();
    const run = 118, gap = 300;
    for (const { P, l } of tracks) {
      if (l < 40) continue;
      const count = Math.max(1, Math.round(l / gap)), turn = l + 60;
      for (let n = 0; n < count; n++) {
        const head = mod(clock * run + n * turn / count, turn), was = head - dt * run;
        let i = 1;
        for (let b = 11; b >= 0; b--) {
          const at = head - b * 3.4;
          if (at < 0 || at > l) continue;
          while (i < P.length - 1 && P[i].l < at) i++;
          const p = P[i - 1], q = P[i], z = clamp((at - p.l) / Math.max(1e-6, q.l - p.l), 0, 1), k = clamp(Math.pow(q.k, 0.55), 0.2, 1.2), v = 1 - b / 12;
          disc(fx, lerp(p.x, q.x, z), lerp(p.y, q.y, z), (0.5 + 1.75 * v) * k); fx.fillStyle = css(C.dark ? [0.99, 0, 0.02] : C.paper, 0.15 + 0.85 * v * v); fx.fill();
        }
        for (const p of P) if (p.id && p.l > was && p.l <= head && dt) ping(p.x, p.y, 13 * clamp(Math.pow(p.k, 0.5), 0.35, 1), C.dark ? C.hi : C.ink);
      }
    }
    for (let i = pings.length - 1; i >= 0; i--) {
      const p = pings[i]; p.t += dt / 0.75;
      if (p.t >= 1) { pings.splice(i, 1); continue; }
      disc(fx, p.x, p.y, p.r * (0.4 + 0.9 * (1 - Math.pow(1 - p.t, 3)))); fx.strokeStyle = css(p.colour, 0.6 * (1 - p.t)); fx.lineWidth = 1.4 * (1 - p.t) + 0.3; fx.stroke();
    }
  }

  // ---- matter began as a hot, even plasma, and the mountain is what has settled out of it. Each grain has its place in the mountain,
  // and the time at which the mountain has grown that high; until then it is loose. A knock shakes some loose again.
  const grains = (() => {
    const high = Array.from({ length: 181 }, (_, i) => [i / 20, levelAt(Math.min(4.999, ceiling(i / 20)))]), out = [];
    while (out.length < 420) {
      const u = lerp(-33, 25, chance()), y = chance(), top = matter[clamp(Math.round((u - U0) / DU), 0, M - 1)];
      if (y > top - 0.02) continue;
      const since = (high.find((h) => h[1] >= y * 0.98) || high[180])[0], a = chance() * TAU, r = Math.sqrt(chance()) * 0.9;
      out.push({ u, y, since: Math.max(1.05, since) + chance() * 0.35, x: Math.cos(a) * r, z: Math.sin(a) * r, vx: 0, vz: 0, loose: 0, s: 0.55 + 0.75 * chance() });
    }
    return out;
  })();
  let astir = 0;                      // how long the dust still has to settle
  function dustUp(x, y) {
    const f = F && worldAt(F, base);
    if (!f || view === "laws" || still.matches || Math.abs(S.T - base) > 0.3) return;
    let any = false;
    for (const g of grains) {
      const [px, py] = upon(f, g.u, g.y), d = Math.hypot(px - x, py - y) / f.R;
      if (d > 0.34) continue;
      g.x = (px - f.x) / f.R; g.z = (py - f.y) / f.R;
      const p = 1 - d / 0.34, a = Math.atan2(py - y, px - x) + (chance() - 0.5) * 0.9;
      g.vx = Math.cos(a) * p * (0.4 + chance() * 1.1); g.vz = Math.sin(a) * p * (0.4 + chance()) - p * (0.6 + chance() * 1.3); g.loose = 0.35 + 0.5 * chance(); any = true;
    }
    if (any) astir = 3;
  }
  function dust(F, s, dt) {
    const f = worldAt(F, base), early = s.p < 5.4;
    if (!f || f.R < 1 || (!early && astir <= 0)) return;
    astir = Math.max(0, astir - dt);
    const show = (1 - s.m) * (1 - s.d * 0.7), hot = 1 - smooth((s.p - 0.6) / 2.6), many = L.wide ? grains.length : 280;
    if (show < 0.02 && !astir) return;
    fx.save(); disc(fx, f.x, f.y, f.R); fx.clip();
    fx.fillStyle = css(C.worlds[0].line, 0.72);
    for (let i = 0; i < many; i++) {
      const g = grains[i], free = s.p < g.since;
      let a = 0;
      if (free) {                                                  // loose in the plasma: stirred, and turned back at the rim
        const w = 0.5 + 1.9 * hot, r = Math.hypot(g.x, g.z), t = clock * 0.6;
        g.vx += (Math.sin(g.z * 5 + t + i) * w - g.vx * 1.6) * dt; g.vz += (Math.cos(g.x * 5 - t * 1.2 + i * 1.7) * w - g.vz * 1.6) * dt;
        if (r > 0.9) { g.vx -= g.x / r * 5 * dt; g.vz -= g.z / r * 5 * dt; }
        g.x += g.vx * dt * 0.55; g.z += g.vz * dt * 0.55; g.home = false;
        a = lerp(0.5, 0.95, hot);
      } else if (!g.home || g.loose > 0 || astir > 0) {
        const [px, py] = upon(f, g.u, g.y), hx = (px - f.x) / f.R, hz = (py - f.y) / f.R;
        if (g.loose > 0) { g.loose -= dt; g.vz += 2.1 * dt; g.vx *= 1 - 0.9 * dt; }
        else { g.vx += ((hx - g.x) * 46 - g.vx * 8.5) * dt; g.vz += ((hz - g.z) * 46 - g.vz * 8.5) * dt; }
        g.x += g.vx * dt; g.z += g.vz * dt;
        const d = Math.hypot(hx - g.x, hz - g.z);
        if (d < 0.004 && g.loose <= 0 && Math.hypot(g.vx, g.vz) < 0.03) { g.home = true; g.x = hx; g.z = hz; }
        a = g.home ? 0 : smooth(d / 0.05) * 0.85 + 0.1;
      }
      if (a < 0.03) continue;
      fx.globalAlpha = a * (free ? 1 : Math.max(show, 0.5)); const z = g.s * clamp(L.G / 190, 0.9, 1.7) * Math.min(1, f.k * 3);
      fx.beginPath(); fx.arc(f.x + g.x * f.R, f.y + g.z * f.R, z, 0, TAU); fx.fill();
    }
    fx.restore();
  }

  // ---- the first light: before the physical world there is a point, and then it opens
  let flash = 0;
  function dawnOf(s, dt) {
    const small = 1 - smooth((s.p - 0.02) / 0.5);
    flash = Math.max(0, flash - dt / 0.9);
    if (small > 0.02 && s.m < 0.5) {
      const beatIt = 1 + 0.16 * Math.sin(clock * 9), r = L.G * 0.16 * beatIt * (0.55 + small * 0.45), g = fx.createRadialGradient(L.xc, L.gc, 0, L.xc, L.gc, r), c = C.dark ? [0.98, 0, 0.03] : C.paper;
      g.addColorStop(0, css(c, small)); g.addColorStop(0.12, css(c, 0.95 * small)); g.addColorStop(0.4, css(c, 0.4 * small)); g.addColorStop(1, css(c, 0));
      fx.fillStyle = g; disc(fx, L.xc, L.gc, r); fx.fill();
      fx.strokeStyle = css(C.dark ? c : C.ink, 0.5 * small); fx.lineWidth = 1; fx.beginPath();
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + clock * 0.25, q = r * (0.42 + 0.2 * Math.sin(clock * 5 + i * 2.4)); fx.moveTo(L.xc + Math.cos(a) * r * 0.2, L.gc + Math.sin(a) * r * 0.2); fx.lineTo(L.xc + Math.cos(a) * q, L.gc + Math.sin(a) * q); }
      fx.stroke(); disc(fx, L.xc, L.gc, 2.2); fx.fillStyle = css(C.dark ? c : C.ink, small); fx.fill();
    }
    if (flash > 0.01) {
      const g = fx.createRadialGradient(L.xc, L.gc, 0, L.xc, L.gc, L.G * lerp(2.6, 1.1, flash)), c = C.dark ? [0.96, 0, 0.04] : C.paper;
      g.addColorStop(0, css(c, 0.95 * flash)); g.addColorStop(0.45, css(c, 0.6 * flash)); g.addColorStop(1, css(c, 0));
      fx.fillStyle = g; fx.fillRect(0, 0, W, H);
    }
  }

  // ---- until the reader has gone in once, the world inside shows that it can be
  function beckon(F, s) {
    if (travelled || s.m < 0.9 || Math.abs(s.T - Math.round(s.T)) > 0.05) return;
    const g = F.find((f) => Math.abs(f.r - 1) < 0.1);
    if (!g) return;
    for (const o of [0, 0.5]) { const t = mod(clock / 2.6 + o, 1); disc(fx, g.x, g.y, g.R * (1 + 0.3 * t)); fx.strokeStyle = css(inkOf(g.w), 0.5 * Math.pow(1 - t, 1.6)); fx.lineWidth = 1.5 * (1 - t) + 0.4; fx.stroke(); }
  }

  // ---- on the way from one world into the next everything loose streams past, as fast as the way is made
  let gust = 0, wasT = 0;
  function rush(F, dt) {
    if (dt) { gust += ((S.T - wasT) / dt - gust) * (1 - Math.exp(-dt / 0.07)); wasT = S.T; }
    const fast = smooth((Math.abs(gust) - 0.35) / 1.6) * smooth((S.m - 0.5) / 0.4), g = F.find((f) => f.r > 1e-3);
    if (fast < 0.02 || !g) return;
    const far = Math.hypot(W, H) * 0.56, near = Math.max(12, g.R * 1.03), room = Math.log(far / near), pace = Math.log(1 / L.sig) / Math.log(far / 12);
    if (room < 0.1) return;
    fx.fillStyle = css(C.ink, 0.34 * fast); fx.beginPath();
    for (let i = 0; i < 72; i++) {                                 // each one a sliver, thin where it has come from
      const m = motes[i], a = m.x * TAU, r = near * Math.exp(room * mod(m.y + m.z + S.T * pace * 1.6, 1)), l = r * Math.min(0.55, 0.11 * Math.abs(gust)) * m.s, w = (0.35 + r / far) * m.s, co = Math.cos(a), si = Math.sin(a), q = gust > 0 ? r + l : r, t = gust > 0 ? r : r + l;
      fx.moveTo(L.xc + co * t, L.gc + si * t); fx.lineTo(L.xc + co * q - si * w, L.gc + si * q + co * w); fx.lineTo(L.xc + co * q + si * w, L.gc + si * q - co * w); fx.closePath();
    }
    fx.fill();
  }

  let since = LAST;
  function play(dt) {
    if (!F) return;
    clock += dt; flow = mod(flow + dt * (0.2 + Math.min(2.4, Math.abs(gust) * 0.8)), 1);
    fx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); fx.globalAlpha = 1; fx.clearRect(0, 0, W, H);
    if (since < 0.03 && S.p >= 0.03 && dt) { flash = 1; knock(L.xc, L.gc, 26); }        // the Big Bang
    if (dt && Math.abs(S.p - since) > 1e-4) for (const d of dots) if (d.q && d.a > 0.3 && since < d.p.since && S.p >= d.p.since) ping(d.q.x, d.q.y, 20, inkOf(d.p.w));
    since = S.p;
    for (const q of shapes.values()) if (!q.held) { const k = Math.exp(-dt * 0.75); q.a += q.va * dt; q.b += q.vb * dt; q.va *= k; q.vb *= k; }
    outside(F, S); rush(F, dt); dawnOf(S, dt); water(F, S); adrift(fx, F, S); dust(F, S, dt); beckon(F, S); unsettled(F, S); light(dt);
  }

  // ================================================================ one frame
  function render() {
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.globalAlpha = 1;
    F = worlds(S); written.clear();
    drawWorld(F, 1, S);
    if (still.matches || !shell(F)) surround(ctx, F, S);
    if (still.matches) adrift(ctx, F, S);
    drawPath(F, S);
    if (!L.wide) {                                                 // behind the words at the foot the lines grow faint
      const f = F[1], g = F[2], c = mix(C.worlds[f.w].body, C.worlds[g.w].body, g.around), y = H - L.foot, v = ctx.createLinearGradient(0, y - 26, 0, y + 12);
      v.addColorStop(0, css(c, 0)); v.addColorStop(1, css(c, 0.86));
      ctx.fillStyle = v; ctx.fillRect(0, y - 26, W, H - y + 27);
      if (picked) box.style.setProperty("--deep", css(c));
    }
    overlay(F, S);
  }
  function tick(now) {
    frame = 0;
    if (!alive) return;
    const dt = Math.min(0.05, before ? (now - before) / 1000 : 0.016), stop = Math.round(S.p * 40);
    before = now;
    let moving = step(dt);
    if (swing(dt)) moving = true;
    for (let i = quakes.length - 1; i >= 0; i--) { quakes[i].t += dt; if (quakes[i].t > 1.5) quakes.splice(i, 1); }
    if (quakes.length) moving = true;
    if (lampDue && F && ["c", "h", "G"].every((k) => Math.abs(S[k] - goal[k]) < 0.03)) { lampDue = false; const f = worldAt(F, base), p = lawAt([goal.c, goal.h, goal.G]); if (f && view === "laws") { const q = corner(p, f, S); ping(q.x, q.y, 26, C.dark ? C.hi : C.ink); knock(q.x, q.y, 5); moving = true; } }
    if (moving || fading || stale) {
      resting = !moving; beat = still.matches ? 0 : dt; fading = false; stale = moving;       // one more frame once all is still, to set it square on the pixels
      render();
      beat = 0;
      if (Math.round(S.p * 40) !== stop) { if (!sliding) rule.value = (tween ? S.p : goal.p).toFixed(2); speak(); }
    }
    if (!still.matches) { play(dt); wake(); } else if (moving || fading || stale) wake(); else before = 0;
  }
  let stale = true;
  const wake = () => { if (!frame && alive) frame = requestAnimationFrame(tick); }, redraw = () => { stale = true; wake(); };
  function settle() { tween = null; held = ""; quakes.length = 0; spin.a = spin.b = spin.va = spin.vb = 0; Object.assign(S, goal); Object.assign(aim, goal); for (const k in speed) speed[k] = 0; rule.value = S.p; speak(); }

  // ================================================================ words
  const sup = (n) => (n === 0 ? "1 m" : `10<sup>${n < 0 ? "\u2212" : ""}${Math.abs(n)}</sup> m`);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const W3 = (i, t) => `<span class="w${i}">${t}</span>`;
  function coordinate(p) { return `(${(p.w + p.h).toFixed(2)}, ${p.on != null ? (p.on ? p.on.split(" ").map((c) => `<i>${c}</i>`).join(" ") : "none") : p.size != null ? sup(p.size) : p.x.toFixed(2)})`; }
  function placeOf(p) {
    if (p.on != null) return `in the laws, where ${p.on ? `${list(p.on.split(" ").map((c) => `<i>${c}</i>`))} ${p.on.includes(" ") ? "are" : "is"}` : "nothing is"} switched on`;
    const w = D.worlds[p.w];
    if (p.h >= 0.75) return `in ${w.mesh.name}, the mesh between ${w.the} and ${D.worlds[mod3(p.w + 1)].the}`;
    return `in ${w.the}, at the level of ${w.levels[Math.min(4, Math.floor(p.h / 0.15))].toLowerCase()}`;
  }
  // the rule of time read between its stops: early dates are counted from the Big Bang, late ones back from today
  function when(p) {
    if (p >= LAST - 0.02) return "Today";
    if (p <= 0.02) return "The Big Bang";
    if (p < 0.98) return "The first microsecond";
    const i = Math.min(LAST - 1, Math.floor(p + 0.02)), a = D.stops[i], b = D.stops[i + 1], near = Math.abs(p - Math.round(p)) < 0.03;
    if (near) { const t = D.stops[Math.round(p)]; return t.from === "end" ? t.at : `${t.at} after the Big Bang`; }
    const YEAR = 3.156e7, ago = b.from === "end", from = a.from === "end" ? a.s : 12.8e9, v = ago ? geo(from, b.s, p - i) : geo(a.s, b.s, p - i);
    const two = (n) => { const e = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - (ago || n >= 100 ? 1 : 0))); return Math.round(n / e) * e; };
    const say = (n, unit) => { n = n < 10 && unit !== "years" && n < 9.5 ? Math.max(1, Math.round(n)) : two(n); return `${n.toLocaleString("en-US")} ${n === 1 ? unit.replace(/s$/, "") : unit}`; };
    const years = (y) => (y >= 0.95e9 ? `${(y / 1e9).toFixed(1).replace(/\.0$/, "")} billion years` : y >= 1e6 ? say(y / 1e6, "million years") : say(y, "years"));
    if (ago) return `${years(v)} ago`;
    const t = v < 1e-3 ? say(v * 1e6, "microseconds") : v < 1 ? say(v * 1e3, "milliseconds") : v < 60 ? say(v, "seconds") : v < 3600 ? say(v / 60, "minutes") : v < 86400 ? say(v / 3600, "hours") : v < YEAR ? say(v / 86400, "days") : years(v / YEAR);
    return `${t} after the Big Bang`;
  }
  let said = "", tone = "";
  function speak() {
    let t;
    if (told) {
      const f = shapes.get(told).f, d = f.door;
      t = `<b>${esc(f.name).replace("E8", "E<sub>8</sub>")}.</b> ${esc(f.say)}${d ? `<span class="doors"><a href="#${d.to}"><b>${d.num}</b> ${esc(d.name)}</a></span>` : ""}`;
    } else if (picked) {
      const p = byId.get(picked), way = pathOf(), tied = way && way.links.find((l) => l.b === p.id || (l.a === p.id && !dotOf.get(p.id).on));
      t = `<b>${esc(cap(p.name))}</b>${p.also.length ? `, also ${esc(p.also.join(", "))}` : ""}. ${cap(placeOf(p))}, at <span class="co">${coordinate(p)}</span>.${p.note ? ` ${esc(p.note)}` : ""}${tied ? ` ${esc(tied.say)}` : ""}`;
      if (p.doors.length) t += `<span class="doors">${p.doors.map((d) => `<a href="#plate-${d}"><b>${D.plates[d].num}</b> ${esc(D.plates[d].name)}</a>`).join("")}</span>`;
    } else if (view === "chart" && S.p < LAST - 0.02) {
      const i = clamp(Math.floor(S.p + 0.12), 0, LAST - 1);
      t = `<b>${when(S.p)}.</b> <span>${esc(D.stops[i].say)}</span>`;
    } else if (view === "chart") {
      t = `<span class="more">Size runs across, and complexity climbs. </span>${W3(1, "Mind")} lives in matter, ${W3(2, "mathematics")} lives in ${W3(1, "mind")}, and matter stands on one small part of ${W3(2, "mathematics")}.`;
    } else if (view === "regress") {
      const w = mod3(Math.round(goal.T)), a = mod3(w + 1), b = mod3(w + 2), n = D.worlds;
      t = `<span class="more">Stand on ${W3(w, n[w].short)} and it is </span><mark>${w === 2 ? n[w].ism : n[w].ism.toLowerCase()}</mark>: ${W3(a, n[a].the)} is a small part of ${W3(w, n[w].the)}, and ${W3(b, n[b].the)} a small part of ${W3(a, n[a].the)}.${!travelled ? ` <span class="hint">Pull it open to go in.</span>` : w === 0 && Math.round(goal.T) ? ` <span class="hint">Back where you began.</span>` : ""}`;
    } else {
      const lit = [goal.c, goal.h, goal.G], p = lawAt(lit), which = D.constants.filter((_, i) => lit[i]).map((c) => c.for);
      t = `${which.length ? `For ${which.length === 3 ? "fast, small and heavy" : list(which)} things` : "With nothing switched on"}: <mark>${esc(p.name)}</mark>. ${p.note ? esc(p.note) : "The chart can hold only one edge of this cube, the one along size."}`;
    }
    if (t !== said) {
      // while time runs only the date is rewritten; a new sentence fades in
      const kind = picked || told || (view === "chart" && S.p < LAST - 0.02 ? "t" + clamp(Math.floor(S.p + 0.12), 0, LAST - 1) : view + goal.T + goal.c + goal.h + goal.G), dated = /^t\d$/.test(kind);
      if (dated && kind === tone) say.querySelector("b").textContent = `${when(S.p)}.`;
      else {
        say.innerHTML = `<p>${t}</p>`;
        say.classList.toggle("long", !!picked && say.firstChild.offsetHeight > say.offsetHeight + 4);
        const e = dated && /^t\d$/.test(tone) ? say.querySelector("span") : say.firstChild;
        if (said && e && e.animate && !still.matches) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
      }
      said = t; tone = kind;
    }
    rule.setAttribute("aria-valuetext", when(S.p));
  }
  function lawAt(lit) { const on = D.constants.filter((_, i) => lit[i]).map((c) => c.sym); return D.points.find((p) => p.on != null && (p.on ? p.on.split(" ") : []).sort().join() === on.slice().sort().join()); }
  function pick(id) { picked = id; told = null; speak(); arrange(); redraw(); }
  function tell(id) { const had = picked; picked = null; told = id; speak(); if (had) arrange(); redraw(); }
  const drop = () => { picked = told = null; };

  // ================================================================ the controls
  let sliding = false, lampDue = false;
  function press() {
    $$("button[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
    $$("button[data-path]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.path === path)));
    $$("button[data-ground]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.ground === mod3(Math.round(goal.T)))));
    $$("button[data-on]").forEach((b) => b.setAttribute("aria-pressed", String(!!goal[["c", "h", "G"][+b.dataset.on]])));
    box.dataset.view = view;
  }
  const lawful = () => { const way = pathOf(); return !!way && way.chains.some((c) => c.some((id) => byId.get(id).on != null)); };
  // a path that starts in the laws lifts the water a little in the chart, to give the cube its room
  function room() { goal.d = view === "laws" ? 1 : view === "chart" && lawful() ? (L.wide ? 0.4 : 0.55) : 0; }
  function change(f) { f(); room(); hurry(); press(); speak(); arrange(); if (still.matches) settle(); redraw(); }
  // anything the reader does ends the opening: the picture goes straight to today
  function hurry() { if (tween && tween.opening) { tween = null; goal.p = LAST; goal.q = 1; } spaceSeen = true; }
  function show(v) {
    change(() => {
      base = 3 * Math.round(goal.T / 3);
      if (v !== "regress") goal.T = base;
      view = v; drop(); Object.assign(goal, VIEW[v]);
      if (v !== "chart") { tween = null; goal.p = LAST; }
    });
  }
  function stand(T) { change(() => { if (T !== Math.round(goal.T)) travelled = true; goal.T = T; drop(); }); }
  $$("button[data-view]").forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));
  $$("button[data-path]").forEach((b) => b.addEventListener("click", () => change(() => {
    if (pathOf()) gone = { way: pathOf(), a: 1, q: S.q };
    path = path === b.dataset.path ? null : b.dataset.path; drop();
    if (path) { S.q = aim.q = 0; speed.q = 0; goal.q = 1; }
  })));
  // the way round to a world is the short way, in or out
  $$("button[data-ground]").forEach((b) => b.addEventListener("click", () => { const now = Math.round(goal.T), d = mod3(+b.dataset.ground - now); stand(now + (d === 2 ? -1 : d)); }));
  $$("button[data-on]").forEach((b) => b.addEventListener("click", () => change(() => { const k = ["c", "h", "G"][+b.dataset.on]; goal[k] = goal[k] ? 0 : 1; drop(); lampDue = true; })));
  rule.addEventListener("input", () => { hurry(); sliding = true; tween = null; drop(); let v = +rule.value; if (Math.abs(v - Math.round(v)) < 0.06) v = Math.round(v); goal.p = v; if (still.matches) S.p = aim.p = v; speak(); redraw(); });
  rule.addEventListener("change", () => { sliding = false; });

  // ---- The picture can be taken hold of. In the regress a world is pulled open: what is under the finger stays under it. In the chart
  // a drag across moves time, the moon can be drawn down into the mountain and the water drawn up over the cube; in the laws the water
  // can be let down again and the cube spun.
  const hands = new Map();
  let grip = null;
  const spanOf = () => { const [a, b] = Array.from(hands.values()); return Math.hypot(a.x - b.x, a.y - b.y); };
  const onStage = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  stage.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const opening = !!(tween && tween.opening), [x, y] = onStage(e);
    hurry(); hands.set(e.pointerId, { x, y });
    grip = { x, y, lx: x, ly: y, S: Object.assign({}, S), p: goal.p, a: spin.a, b: spin.b, moved: "", t: performance.now(), v: 0, vx: 0, vy: 0, opening, target: e.composedPath()[0] };
    if (hands.size === 2) grip.span = spanOf();
  });
  stage.addEventListener("pointermove", (e) => {
    if (!hands.has(e.pointerId) || !grip) return;
    const [x, y] = onStage(e), g = grip, dx = x - g.x, dy = y - g.y, now = performance.now(), dt = Math.max(1, now - g.t) / 1000;
    hands.set(e.pointerId, { x, y });
    if (!g.moved && Math.hypot(dx, dy) < 7 && hands.size < 2) return;
    if (!g.moved) {
      // only a drag takes hold of the pointer; a tap is left to the mark it falls on
      const f = worldAt(F, base), wet = f && g.y > f.Y - 14, moon = worldAt(F, base + 1), up = Math.abs(dy) > Math.abs(dx) * 1.1, toy = g.target.closest && g.target.closest(".form");
      g.moved = toy ? "form" : view === "regress" ? "in" : view === "laws" ? (up && dy > 0 && g.y < f.Y + 22 ? "water" : "cube") : up && dy < 0 && wet ? "water" : up && dy > 0 && moon && Math.hypot(g.x - moon.x, g.y - moon.y) < moon.R * 1.05 ? "moon" : "time";
      if (toy) { g.q = shapes.get(toy.dataset.id); g.q.held = true; tell(toy.dataset.id); } else if (picked || told) pick(null);
      if (g.moved === "in") { base = 3 * Math.round(goal.T / 3); }
      if (g.moved === "cube") spin.held = true;
      try { stage.setPointerCapture(e.pointerId); } catch (_) { /* it has gone already */ }
    }
    const track = (k, to) => { held = k; g.v = lerp(g.v, (to - S[k]) / dt, 0.4); S[k] = aim[k] = to; speed[k] = 0; };
    if (g.moved === "in") {
      const far = (px, py) => Math.max(26, Math.hypot(px - L.xc, py - L.gc));
      track("T", g.S.T + (hands.size === 2 && g.span ? Math.log(spanOf() / g.span) : Math.log(far(x, y) / far(g.x, g.y))) / Math.log(1 / L.sig));
    } else if (g.moved === "time") { tween = null; goal.p = clamp(g.p + dx / (W * 0.8) * LAST, 0, LAST); }
    else if (g.moved === "water") track("d", clamp(g.S.d - dy / (L.G * (L.shore[0] - L.shore[1])), 0, 1));
    else if (g.moved === "moon") track("m", clamp(dy / (L.G * 0.62), 0, 1));
    else if (g.moved === "form") {
      const q = g.q, u = (x - g.lx) / q.r, v = (g.ly - y) / q.r;
      q.a += u; q.b += v; g.vx = lerp(g.vx, u / dt, 0.5); g.vy = lerp(g.vy, v / dt, 0.5);
    } else { spin.a = g.a - dx / 90; spin.b = g.b + dy / 90; g.vx = lerp(g.vx, -(x - g.lx) / 90 / dt, 0.5); g.vy = lerp(g.vy, (y - g.ly) / 90 / dt, 0.5); }
    g.lx = x; g.ly = y; g.t = now;
    redraw();
  });
  function release(e) {
    if (!hands.delete(e.pointerId) || !grip) return;
    const g = grip;
    if (hands.size) { const [h] = hands.values(); grip = Object.assign({}, g, { x: h.x, y: h.y, S: Object.assign({}, S), p: goal.p, t: performance.now(), v: 0, span: 0 }); return; }
    grip = null; held = ""; spin.held = false; if (g.q) g.q.held = false; if (g.moved) letGo = performance.now();
    if (!g.moved) { if (!g.opening) tap(e, g.target); return; }          // the touch that ends the opening does nothing else
    if (performance.now() - g.t > 90) g.v = g.vx = g.vy = 0;             // a hand that stops before it lets go leaves no speed behind
    if (g.moved === "in") { speed.T = clamp(g.v, -7, 7); stand(Math.round(clamp(S.T + g.v * 0.24, g.S.T - 2.4, g.S.T + 2.4))); }
    else if (g.moved === "water") { speed.d = clamp(g.v, -5, 5); show(S.d + g.v * 0.16 > 0.5 ? "laws" : "chart"); }
    else if (g.moved === "moon") { speed.m = clamp(g.v, -5, 5); show(S.m + g.v * 0.16 > 0.4 ? "regress" : "chart"); }
    else if (g.moved === "form") { g.q.va = clamp(g.vx, -20, 20); g.q.vb = clamp(g.vy, -20, 20); }
    else if (g.moved === "cube") { spin.va = clamp(g.vx, -22, 22); spin.vb = clamp(g.vy, -22, 22); }
    redraw();
  }
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  function tap(e, target) {
    if (target && target.closest && target.closest(".pt, .form")) return;   // the mark answers for itself
    const [x, y] = onStage(e), G = worlds(goal), inside = (f) => f && Math.hypot(x - f.x, y - f.y) < f.R;
    if (view === "regress") {
      const now = Math.round(goal.T);
      if (inside(worldAt(G, now + 1))) { stand(now + 1); return; }
      if (!inside(worldAt(G, now))) { stand(now - 1); return; }
    } else {
      const f = worldAt(G, base), a = L.cube.small, wet = inside(f) && y > f.Y + 4;
      if (view === "chart" && wet && Math.abs(x - f.X) < a.e && !lawful()) { show("laws"); return; }
      if (view === "laws" && inside(f) && y < f.Y - 6) { show("chart"); return; }
      if (view === "chart" && inside(worldAt(G, base + 1)) && y < f.Y - f.tall * 0.8 && S.p > 8) { show("regress"); return; }
    }
    knock(x, y, 9); dustUp(x, y);
    if (picked || told) pick(null); else redraw();
  }
  // with a mouse, what can be pressed says so
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || grip) return;
    const [x, y] = onStage(e), G = worlds(goal), inside = (f) => f && Math.hypot(x - f.x, y - f.y) < f.R;
    stage.style.cursor = view === "regress" && (inside(worldAt(G, Math.round(goal.T) + 1)) || !inside(worldAt(G, Math.round(goal.T)))) ? "pointer" : "";
  });
  let rest = 0;
  stage.addEventListener("wheel", (e) => {
    if (view !== "regress" || e.ctrlKey && !e.deltaY) return;
    e.preventDefault(); hurry();
    held = "T"; speed.T = 0; S.T += clamp(-e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0016); aim.T = S.T;
    clearTimeout(rest); rest = setTimeout(() => { held = ""; stand(Math.round(S.T)); }, 160);
    redraw();
  }, { passive: false });
  box.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.composedPath()[0] === rule) return;
    if (e.key === "Escape") { if (!about.hidden) { toggleAbout(false, true); e.stopPropagation(); } else if (picked || told) pick(null); return; }
    if (view === "regress" && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); stand(Math.round(goal.T) + (e.key === "ArrowUp" ? 1 : -1)); }
  });
  // the focus moves only for someone at a keyboard, whose click has no count; a touch would leave its ring behind
  function toggleAbout(open, keys) { about.hidden = !open; about.scrollTop = 0; info.setAttribute("aria-expanded", String(open)); if (keys) (open ? about.querySelector("button") : info).focus({ preventScroll: true }); }
  info.addEventListener("click", (e) => toggleAbout(about.hidden, !e.detail));
  $$(".about button").forEach((b) => b.addEventListener("click", (e) => toggleAbout(false, !e.detail)));

  // ================================================================ start
  const refit = new ResizeObserver(() => { if (!alive) return; measure(); arrange(); render(); redraw(); });
  const recolour = () => { if (!alive) return; readColours(); render(); redraw(); };
  const dress = new MutationObserver(recolour), scheme = window.matchMedia("(prefers-color-scheme: dark)");
  dress.observe(document.documentElement, { attributes: true, attributeFilter: ["data-surface", "data-theme", "class", "style"] });
  scheme.addEventListener("change", recolour);
  const host = root.host || box;
  readColours(); press(); measure();
  if (!spaceSeen && !still.matches) {
    // the opening: first there is only mathematics; then the physical world opens in it from a point and grows from the Big Bang to
    // today, mind dawns over it, and the path is drawn
    S.p = goal.p = aim.p = 0; S.q = goal.q = aim.q = 0; rule.value = 0;
    tween = { opening: true, t: -1, len: 7, at: (t) => LAST * lerp(t, smooth(t), 0.5), done: () => { spaceSeen = true; goal.q = 1; speak(); wake(); } };
  }
  speak(); arrange(); render();
  refit.observe(stage); refit.observe(dock);
  // the legends are measured in the faces they are set in, so they wait for them
  const faces = () => { if (alive) { advances.clear(); arrange(); render(); redraw(); } };
  if (document.fonts && document.fonts.load) Promise.all([`400 20px ${C.display}`, `italic 400 20px ${C.ui}`, `400 20px ${C.ui}`].map((f) => document.fonts.load(f, "Mm"))).then(faces, faces);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(faces);
  wake();
  // for the checks: how near the path comes to a corner that is not on it, in pixels
  function clearance() {
    const G = worlds(S), way = pathOf(), others = dots.filter((d) => d.p.on != null && !d.on).map((d) => copy(d.p, G, S)).filter(Boolean);
    let least = Infinity;
    if (way) for (const chain of way.chains) for (const g of spline(course(chain, copyOf(S.T), G, S, veer))) for (let i = 0; i <= 40; i++) { const [x, y] = bez(g, i / 40); for (const q of others) least = Math.min(least, Math.hypot(q.x - x, q.y - y)); }
    return least;
  }
  // and for them to read the state, set it, or bring the picture to rest
  host.space = {
    clearance, play, render,
    S, goal, spin, show, stand, get view() { return view; }, get path() { return path; }, get layout() { return L; },
    set(o) { hurry(); if (o.path !== undefined) path = o.path; if (o.view) show(o.view); Object.assign(goal, o.goal || {}); base = 3 * Math.round(goal.T / 3); if (o.pick !== undefined) picked = o.pick; if (o.tell !== undefined) told = o.tell; settle(); Object.assign(S, o.now || {}); press(); speak(); arrange(); render(); play(0); cancelAnimationFrame(frame); frame = 0; },
    settle() { hurry(); settle(); arrange(); render(); play(0); }, where: (id) => { const q = copy(byId.get(id), worlds(S), S); return q && { x: q.x, y: q.y, k: q.k }; }, labels: () => dots.filter((d) => d.text && d.a > 0.02).map((d) => ({ id: d.p.id, text: d.text, cost: d.cost, mute: d.mute })), globes: () => worlds(S).map((f) => ({ j: f.j, w: f.w, x: f.x, y: f.y, R: f.R, shore: f.Y })), forms: () => Array.from(shapes, ([id, q]) => ({ id, x: q.x, y: q.y, r: q.r, on: q.on, a: q.a, b: q.b })), legends: () => Array.from(written, ([text, q]) => Object.assign({ text }, q)),
  };
  return () => { alive = false; cancelAnimationFrame(frame); clearTimeout(rest); refit.disconnect(); dress.disconnect(); scheme.removeEventListener("change", recolour); delete host.space; };
}
