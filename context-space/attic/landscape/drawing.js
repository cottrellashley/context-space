// Context Space. One picture, drawn from one set of points.
//
// Matter is a mountain, mind is its sky, mathematics is the sun in that sky, and the laws are the sea it stands in.
// That is the chart. In the regress the sky closes into a disc over the summit with the next world inside it, and so on
// without end: every world is an island in the sea of the world before it, under the disc of the world after it. In the
// laws the picture goes under the water, where the one edge the chart can hold opens into a cube.
//
// `root` is the shadow root the page is set in. Returns a function that stops everything it started.
let spaceSeen = false;      // the picture grows from the Big Bang the first time it is opened, and not again
let travelled = false;      // the way to go in is explained until it has been used
function initStudies(root) {
  "use strict";
  const $ = (q) => root.querySelector(q), $$ = (q) => Array.from(root.querySelectorAll(q));
  const box = $(".space"), store = $("#s-data");
  if (!box || !store) return () => {};
  const D = JSON.parse(store.textContent), stage = $(".stage"), canvas = $("canvas"), ctx = canvas.getContext("2d"), marks = $(".marks");
  const dock = $(".dock"), say = $(".say"), rule = $("#s-time"), about = $(".about"), info = $(".info");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ================================================================ small mathematics
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const geo = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));      // even steps of zoom, not of size
  const mod3 = (n) => ((n % 3) + 3) % 3;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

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
  const swell = (u, wd, ph) => Math.exp(-Math.pow(Math.abs(u) / (u < 0 ? wd * 0.74 : wd * 1.12), 2.3)) * (0.62 + 0.38 * Math.cos(TAU * u / 15.5 + ph));
  const bell = (u, sg) => Math.exp(-u * u / (2 * sg * sg));
  const SKY = [matter, grid((u) => swell(u, 17.5, 0)), grid((u) => bell(u, 7.2))];
  // the lines a mountain is drawn with: its skyline as it might have stood when it was lower
  const N = 24, STRATA = SKY.map((P, w) => Array.from({ length: N + 1 }, (_, i) => {
    const g = i / N;
    if (w === 2) return grid((u) => g * bell(u, 7.2 * (1 + 0.55 * (1 - g))));
    if (w === 1) return grid((u) => g * swell(u, 17.5 * (1 + 0.35 * (1 - g)), (1 - g) * 2.6));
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

  // ================================================================ the state, and how it moves
  // T: where in the loop you stand (0 matter, 1 mind, 2 mathematics, 3 matter again, and on). m: 0 the chart, 1 the regress.
  // d: 0 at the surface, 1 under the water. p: the rule of time, in stops. q: how much of the path is drawn. sway: the cube, pushed.
  // on: which constants are switched on. Everything drawn is a function of these.
  const LAST = D.stops.length - 1;
  const S = { T: 0, m: 0, d: 0, p: LAST, q: 1, sway: 0, c: 0, h: 0, G: 0 };
  const goal = Object.assign({}, S), aim = Object.assign({}, S), speed = {}, RATE = { T: 6.4, m: 6.6, d: 6.6, p: 11, q: 3.6, sway: 8, c: 11, h: 11, G: 11 };
  for (const k in S) speed[k] = 0;
  let view = "chart", base = 0, path = D.start, picked = null, held = false, tween = null, alive = true, frame = 0, before = 0;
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
      if (k === "T" && held) { moving = true; continue; }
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

  // ================================================================ the composition, for the size of the page
  let W = 0, H = 0, L = null;
  function measure() {
    const r = stage.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    W = Math.max(280, r.width); H = Math.max(320, r.height);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const wide = (W >= 860 && W > H * 1.12) || (W >= 640 && H < 480), short = wide && H < 560;
    box.classList.toggle("wide", wide); box.classList.toggle("short", short);
    const top = wide ? 18 : 48, foot = wide ? 0 : dock.offsetHeight, A = H - top - foot;
    const sea = wide ? clamp(A * 0.27, 84, 210) : clamp(A * 0.215, 70, 124), up = 0.55, sig = 0.36;
    const over = A - sea - 6, R = Math.min(over * 0.25, W * 0.262), neck = R * 0.33, Hm = over - R * (1 + up) - neck;
    const xc = wide ? W / 2 : W / 2 - Math.min(10, W * 0.026), kx = Math.min(W / 2 / 35.4, Hm / (wide ? 21.5 : 16)), yg = top + 6 + over;
    // under water the ground line rises and the land is drawn lower, to give the cube its room
    const ygL = top + (wide ? A * 0.36 : A * 0.40), vL = (ygL - top - 6) / over;
    L = { wide, top, foot, A, sea, up, sig, R, neck, Hm, xc, kx, yg, ygL, vL, dpr,
      sun: wide ? { x: xc - Math.max(R * 2.5, Hm * 1.25), y: top + 46 + R * 0.74, r: R * 0.74 } : { x: 20 + R * 0.58, y: top + R * 0.58 + 4, r: R * 0.58 } };
    // how far the disc has to open to take in the whole page
    const cy = yg - up * R / sig;
    L.open = Math.hypot(Math.max(xc, W - xc) + 4, Math.max(cy, H - cy) + 4) / (R / sig) * 1.02;
    // the cube: one edge lies on the line of sizes, from small things to large ones; the other two go down and toward you
    const full = 22.8 * kx, mid = short ? -44 : 0.6 * kx, big = Math.min(wide ? 230 : clamp(W * 0.36, 130, 270), (H - foot - ygL) * 0.6), e0 = Math.min(full, sea * 0.66), e1 = Math.min(full * 1.15, big);
    L.cube = { mid, small: { e: e0, G: sea * 0.56, c: [-e0 * 0.36, sea * 0.22] }, large: { e: e1, G: wide ? big : big * 0.95, c: [-e1 * 0.40, big * (wide ? 0.30 : 0.38)] } };
    L.under = wide ? (window.innerWidth >= 1600 && window.innerHeight >= 900 ? 32 : 22) : 21;   // how far under the shore the water is named
  }

  // Where every world stands, for a state. A world is an origin (its ground line, under its summit), a scale and a disc.
  function worlds(s) {
    const V = lerp(1, L.vL, s.d), yg = lerp(L.yg, L.ygL, s.d), Hm = L.Hm * V, neck = L.neck * V, R = L.R * V, sig = L.sig;
    const lim = (yg - Hm - neck - sig * yg) / (1 - sig), j0 = Math.floor(s.T + 1e-6), F = [];
    const dawn = smooth((s.p - 6) / 1.3), noon = smooth((s.p - 7.7) / 1);
    for (let j = j0; j < j0 + 6; j++) {
      const r = j - s.T, k = Math.pow(sig, r), f = { j, r, w: mod3(j), k, X: L.xc, Y: lim + (yg - lim) * k, Hm, neck, rise: 1, sea: 1 };
      f.rad = R / sig * k;
      if (j === base + 2 && s.m < 1) {                             // in the chart mathematics is the sun, off to one side
        const x = L.sun.x, y = lerp(L.sun.y, L.top + L.sun.r * 0.72 + (L.wide ? 46 : 4), s.d), q = L.sun.r * lerp(1, 0.72, s.d) * noon + 0.01;
        const rad = geo(q, f.rad, s.m), cy = lerp(y, f.Y - L.up * f.rad, s.m);
        f.X = lerp(x, f.X, s.m); f.rad = rad; f.k = rad / (R / sig); f.Y = cy + L.up * rad;
      } else if (j > base + 2 && s.m < 1) {
        const up = F[F.length - 1];
        f.k = up.k * sig; f.X = up.X; f.Y = up.Y - (Hm + neck) * up.k; f.rad = R / sig * f.k * s.m + 0.01;
      }
      f.cx = f.X; f.cy = f.Y - L.up * f.rad;
      if (j === base + 1) {
        f.rise = s.m; f.sea = s.m;
        const own = f.rad * (r < 1 ? lerp(1, L.open, smooth(1 - r)) : 1), all = Math.hypot(W, H) * 1.6;
        f.rad = geo(all, own, s.m);
        if (dawn < 1) { f.rad = geo(1.5, f.rad, dawn); f.cy = lerp(yg - Hm, f.cy, dawn); if (dawn <= 0) f.rad = 0; }
      } else if (r < 1) f.rad *= lerp(1, L.open, smooth(1 - r));
      f.gone = r < 0 ? smooth(-r / 0.75) : 0;
      F.push(f);
    }
    F.V = V; F.yg = yg;
    return F;
  }
  const worldAt = (F, j) => F.find((f) => f.j === j) || null;

  // Where a point falls. `n` says which copy of it: the loop comes round every three worlds.
  function place(p, n, F, s) {
    if (p.on != null) {                                            // the laws hang from the ground of a physical world
      const f = worldAt(F, 3 * n);
      return f && Object.assign(corner(p, f, s), { at: 3 * n });
    }
    const j = p.w + 3 * n, f = worldAt(F, j), y = p.h < 0.75 ? levelAt(p.h / 0.15) : 1, chart = j - p.w === base ? 1 - s.m : 0;
    let q = null;
    if (p.h < 0.75) {
      if (!f) return null;
      let u = p.size != null ? p.size - SIZE0 : (p.x - 0.568) * 61.6;
      const pad = 5 / Math.max(1, L.kx);
      u = clamp(u, flank(p.w, y, -1) + pad, flank(p.w, y, 1) - pad);
      q = { x: f.X + u * L.kx * f.k, y: f.Y - y * f.Hm * f.k * (p.w === 1 ? f.rise : 1), k: f.k, r: f.r, up: y, at: j };
      if (chart > 0 && p.w === 1) {                               // in the chart the things of mind stand in the open sky
        const g = worldAt(F, j - 1), foot = g.Y - g.Hm - L.neck * F.V * 1.15, room = foot - L.top - 8, t = p.h / 0.75;
        const x = L.xc + (p.x - 0.13) * W * 0.6 + Math.pow(t, 1.4) * L.R * 0.34, yy = foot - Math.pow(t, 1.1) * room * 0.94;
        q.x = lerp(q.x, x, chart); q.y = lerp(q.y, yy, chart); q.k = lerp(q.k, 1, chart);
      }
      if (chart > 0 && p.w === 2) { q.x = lerp(q.x, f.X, chart); q.y = lerp(q.y, f.Y - f.Hm * f.k * 0.42, chart); q.k = lerp(q.k, 0.62, chart); }
      return q;
    }
    // a mesh: between the summit of one world and the ground of the next
    const g = worldAt(F, j + 1), v = (p.h - 0.75) / 0.25;
    if (!g) return null;
    const lo = f ? { x: f.X, y: f.Y - f.Hm * f.k } : { x: g.X, y: g.Y + g.neck * g.k / L.sig };
    const spread = lerp(L.R * 0.2, L.R * 1.25, v) * g.k / L.sig;
    q = { x: lo.x + (p.x - 0.5) * spread, y: lerp(lo.y, g.Y, v), k: g.k, r: g.r, up: 1, mesh: true, at: j };
    if (chart > 0) {
      if (p.w === 0) { q.x = lerp(q.x, lo.x + 13 + (p.x - 0.53) * lerp(L.R * 0.4, L.R * 2.1, v), chart); q.y = lerp(q.y, lo.y - 3 - v * L.neck * F.V * 1.1, chart); q.k = lerp(q.k, 1, chart); }
      if (p.w === 1) { const a = 0.9; q.x = lerp(q.x, g.X + g.rad * 1.0 * Math.cos(a), chart); q.y = lerp(q.y, g.cy + g.rad * Math.sin(a), chart); q.k = lerp(q.k, 1, chart); }
    }
    return q;
  }
  function corner(p, f, s) {
    const on = p.on.split(" "), a = L.cube, c = on.includes("c") ? 1 : 0, h = on.includes(D.constants[1].sym) ? 1 : 0, g = on.includes("G") ? 1 : 0;
    const deep = f.r < 0.5 ? s.d : 0, z = (k) => lerp(a.small[k], a.large[k], deep), e = z("e");
    const cx = lerp(a.small.c[0], a.large.c[0], deep) + s.sway * 26, cy = lerp(a.small.c[1], a.large.c[1], deep), left = a.mid - lerp(a.small.c[0], a.large.c[0], deep) * lerp(0.3, L.wide ? 0.62 : 0.5, deep);
    return { x: f.X + f.k * (left + (h ? -0.5 : 0.5) * e + c * cx + g * s.sway * 10), y: f.Y + f.k * (c * cy + g * z("G")), k: f.k, r: f.r, up: 0, cube: true };
  }

  // ================================================================ drawing
  function trace(line, f) {
    const st = f.k < 0.16 ? 4 : f.k < 0.45 ? 2 : 1, kx = L.kx * f.k, hs = f.Hm * f.k * f.rise;
    let px = f.X + kx * U0, py = f.Y - line[0] * hs;
    ctx.moveTo(px, py);
    for (let i = st; i < M; i += st) {
      const x = f.X + kx * uAt(i), y = f.Y - line[i] * hs;
      ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x; py = y;
    }
    ctx.lineTo(px, py);
  }
  // the mountain of matter as far as it has grown: the skyline of today under a ceiling that rises with time
  function grown(p) {
    const i = clamp(Math.floor(p), 0, LAST - 1), top = lerp(D.stops[i].top, D.stops[i + 1].top, smooth(p - i));
    if (top >= 5) return null;
    const cap = levelAt(top), k = 0.02 + 0.035 * Math.min(1, cap * 2);
    return { cap, full: smooth((top - 4.1) / 0.9), line: matter.map((v, n) => { const u = uAt(n), c = cap * (1.09 - 0.42 * Math.min(1, cap * 2.4) * Math.pow(u / 17, 2)), a = Math.exp(-v / k), b = Math.exp(-c / k); return Math.max(0, Math.min(v, -k * Math.log(a + b))); }) };
  }
  const SEA = Array.from({ length: 46 }, (_, i) => { const a = Math.sin(i * 127.1) * 43758.5453, b = Math.sin(i * 311.7) * 24634.6345; return [a - Math.floor(a), b - Math.floor(b)]; });

  let quiet = [];                   // where names stand in the water, found when the names are placed
  function drawWorld(F, i, s) {
    const f = F[i], next = F[i + 1], c = C.worlds[f.w], prev = C.worlds[mod3(f.w + 2)], stay = 1 - f.gone;
    // its sky
    if (f.j === base + 1 && s.m < 1) {                             // as the sky of the chart, mind thins to nothing toward the ground
      const g = ctx.createLinearGradient(0, L.top - 40, 0, F.yg);
      g.addColorStop(0, css(c.sky, 1)); g.addColorStop(0.5, css(c.sky, lerp(0.78, 1, s.m))); g.addColorStop(1, css(c.sky, s.m));
      ctx.fillStyle = g;
    } else ctx.fillStyle = css(c.sky);
    ctx.fillRect(0, 0, W, H);
    // the world after it, in its disc
    if (next && next.rad > 0.9) {
      ctx.save();
      ctx.beginPath(); ctx.arc(next.cx, next.cy, next.rad, 0, TAU); ctx.clip();
      drawWorld(F, i + 1, s);
      ctx.restore();
      const rim = next.j === base + 1 ? s.m : 1;
      if (rim > 0.02 && next.rad < Math.hypot(W, H)) {
        ctx.beginPath(); ctx.arc(next.cx, next.cy, next.rad, 0, TAU);
        ctx.strokeStyle = css(C.worlds[next.w].line, 0.6 * rim * (next.r < 0.35 && next.r > -1 ? smooth(next.r / 0.35) : 1));
        ctx.lineWidth = clamp(1.15 * Math.pow(next.k / L.sig, 0.4), 0.4, 1.15); ctx.stroke();
      }
    }
    // the sea it stands in, which is the world before it
    const deep = (H - F.yg) * f.k, under = f.sea * stay, water = lerp(1, 1.5, s.d);
    if (under > 0.01) {
      const g = ctx.createLinearGradient(0, f.Y, 0, f.Y + Math.max(30 * f.k, deep * 0.62));
      g.addColorStop(0, css(prev.sky, 0)); g.addColorStop(0.5, css(prev.sky, 0.8 * under)); g.addColorStop(1, css(prev.sky, under));
      ctx.fillStyle = g; ctx.fillRect(0, f.Y, W, H - f.Y + 1);
      const rows = 9, reach = Math.max(L.sea * 1.05, 40) * f.k * lerp(1, 0.6, s.d);
      for (let n = 0; n < rows; n++) {
        const t = Math.pow((n + 0.35) / rows, 1.6), y = f.Y + reach * t * water;
        if (y > H) break;
        const [a] = SEA[(n * 5 + f.w * 7) % 46], amp = (0.25 + 1.5 * t) * Math.min(1, f.k);
        const x0 = f.X - L.kx * 40 * f.k, x1 = f.X + L.kx * 40 * f.k;
        ctx.beginPath();
        if (n === 0) { ctx.moveTo(Math.max(-4, x0), f.Y); ctx.lineTo(Math.min(W + 4, x1), f.Y); }
        else {
          // each row is a run of long, uneven strokes; the farther down, the shorter they are and the more water between them
          const u = 60 * f.k, len = lerp(5.2, 1.5, t), gap = lerp(0.5, 3.4, t);
          let v = x0 + (a - 1) * u * 4, q = n * 7 + f.w * 3;
          while (v < x1) {
            const [c1, c2] = SEA[q++ % 46], l = u * len * (0.45 + c1), g1 = u * gap * (0.35 + 1.3 * c2);
            if (v + l > -4 && v < W + 4) {
              let a0 = v, b0 = v + l;
              if (f.r > -0.5 && f.r < 0.5) for (const o of quiet) if (y > o[1] - 3 && y < o[3] + 3 && b0 > o[0] - 8 && a0 < o[2] + 8) { if (o[0] - 8 - a0 > b0 - o[2] - 8) b0 = o[0] - 8; else a0 = o[2] + 8; }
              if (b0 - a0 > 6) { const d = b0 - a0; ctx.moveTo(a0, y); ctx.bezierCurveTo(a0 + d * 0.3, y - amp * (0.6 + c2), a0 + d * 0.7, y + amp * (0.6 + c1), b0, y); }
            }
            v += l + g1;
          }
        }
        ctx.strokeStyle = css(prev.line, (n === 0 ? 0.42 : 0.40 * Math.pow(1 - t, 1.1)) * under * (f.k < 0.2 ? f.k / 0.2 : 1) * (1 - 0.6 * s.d * (n ? 1 : 0)));
        ctx.lineWidth = clamp(0.85 * Math.pow(f.k, 0.4), 0.35, 0.95); ctx.stroke();
      }
    }
    // the mountain
    if (stay > 0.01 && f.rise > 0.01) {
      const g0 = f.j === base ? grown(s.p) : null, sky = g0 ? g0.line : SKY[f.w], hs = f.Hm * f.k * f.rise, peak = g0 ? g0.cap : 1;
      ctx.save(); ctx.globalAlpha = stay;
      ctx.beginPath(); trace(sky, f); ctx.lineTo(f.X + L.kx * f.k * U1, f.Y + 0.5); ctx.lineTo(f.X + L.kx * f.k * U0, f.Y + 0.5); ctx.closePath();
      const g = ctx.createLinearGradient(0, f.Y, 0, f.Y - hs);
      for (let n = 0; n <= 8; n++) { const t = n / 8; g.addColorStop(t, css(mix(c.sky, c.high, Math.pow(t, 1.35)), Math.min(1, 0.25 + t * 3))); }
      ctx.fillStyle = g; ctx.fill();
      const gap = hs * peak / N, lw = clamp(0.95 * Math.pow(f.k, 0.35), 0.3, 1.05), x0 = f.X - 35.3 * L.kx * f.k, x1 = f.X + (f.w === 0 ? 27 : 35.3) * L.kx * f.k;
      for (let n = 1; n <= N; n++) {
        const t = n / N, by = n % 8 === 0 ? 8 : n % 4 === 0 ? 4 : n % 2 === 0 ? 2 : 1;
        const show = n === N ? 1 : smooth((gap * by - 1.6) / 1.8);
        if (show < 0.03) continue;
        ctx.beginPath(); trace(n === N ? sky : g0 ? sky.map((v, i) => v * lerp(1 / (1 + (v / peak) * (1 / t - 1)), SHARE[n][i], g0.full)) : STRATA[f.w][n], f);
        const a = (n === N ? 0.92 : 0.10 + 0.42 * Math.pow(t * (g0 ? 0.35 + 0.65 * peak : 1), 1.2)) * show;
        // the shoreline thins out at the two ends of the island
        const e = ctx.createLinearGradient(x0, 0, x1, 0);
        e.addColorStop(0, css(c.line, 0)); e.addColorStop(0.06, css(c.line, a)); e.addColorStop(0.93, css(c.line, a)); e.addColorStop(1, css(c.line, 0));
        ctx.strokeStyle = e; ctx.lineWidth = n === N ? lw * 1.2 : lw; ctx.stroke();
      }
      ctx.restore();
    }
    if (f.w === 0) drawCube(f, s, stay * (f.k < 0.12 ? 0 : 1));
    if (f.j === base && s.m < 0.98 && stay > 0.9) {
      ctx.beginPath();
      for (let e = -30; e <= 20; e += 10) { const x = f.X + (e - SIZE0) * L.kx; ctx.moveTo(x, f.Y); ctx.lineTo(x, f.Y + (e === 0 ? 7 : 4.5)); }
      ctx.strokeStyle = css(C.worlds[2].line, 0.75 * (1 - s.m)); ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // seen from above, through the water: the corner farthest from the eye is the only one hidden
  const EDGES = [["cm", "qm", 0], ["cm", "sr", 0], ["qm", "fieldtheory", 0], ["sr", "fieldtheory", 0], ["cm", "ng", 0], ["sr", "gr", 0], ["fieldtheory", "qg", 0], ["ng", "gr", 0], ["qg", "gr", 0], ["qm", "qmg", 1], ["qmg", "ng", 1], ["qmg", "qg", 1]];
  function drawCube(f, s, a) {
    if (a < 0.02) return;
    const line = C.worlds[2].line, at = {}, deep = f.r < 0.5 ? s.d : 0, lw = clamp(1.25 * Math.pow(f.k, 0.4), 0.4, 1.4);
    for (const p of D.points) if (p.on != null) at[p.id] = corner(p, f, s);
    ctx.lineCap = "round"; ctx.lineWidth = lw;
    for (const [i, j, back] of EDGES) {
      ctx.beginPath(); ctx.moveTo(at[i].x, at[i].y); ctx.lineTo(at[j].x, at[j].y);
      ctx.strokeStyle = css(line, a * (back ? lerp(0.22, 0.4, deep) : lerp(0.55, 0.95, deep)));
      ctx.setLineDash(back ? [2.2 * lw, 3.2 * lw] : []); ctx.stroke();
    }
    ctx.setLineDash([]);
    const lamp = f.r < 0.5 ? smooth((s.d - 0.6) / 0.35) : 0;
    if (lamp > 0.02) {
      const p = lawAt([s.c > 0.5, s.h > 0.5, s.G > 0.5]), mixAt = (k) => { let v = 0; for (const q of D.points) if (q.on != null) { const on = q.on.split(" "); v += at[q.id][k] * (on.includes("c") ? s.c : 1 - s.c) * (on.includes(D.constants[1].sym) ? s.h : 1 - s.h) * (on.includes("G") ? s.G : 1 - s.G); } return v; };
      const x = mixAt("x"), y = mixAt("y"), r = p.doors.length ? 15 : p.id === "qg" ? 13 : 8.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = css(C.hi, lamp); ctx.fill();
      ctx.strokeStyle = css(C.ink, lamp); ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  // a smooth line through points: a centripetal Catmull-Rom spline, which never loops back on itself. Between two corners of the
  // cube it runs straight, because there it is a line of the cube's own.
  function spline(P) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const b = P[i], c = P[i + 1], flat = b.cube && c.cube;
      if (flat) { out.push([b.x, b.y, lerp(b.x, c.x, 1 / 3), lerp(b.y, c.y, 1 / 3), lerp(b.x, c.x, 2 / 3), lerp(b.y, c.y, 2 / 3), c.x, c.y]); out[out.length - 1].to = c; continue; }
      const a = P[i - 1] && !(P[i - 1].cube && b.cube) ? P[i - 1] : { x: 2 * b.x - c.x, y: 2 * b.y - c.y }, d = P[i + 2] || { x: 2 * c.x - b.x, y: 2 * c.y - b.y };
      const t = (p, q) => Math.max(1e-3, Math.pow(Math.hypot(q.x - p.x, q.y - p.y), 0.5)), t1 = t(a, b), t2 = t(b, c), t3 = t(c, d);
      const m1 = (k) => t2 * ((b[k] - a[k]) / t1 - (c[k] - a[k]) / (t1 + t2) + (c[k] - b[k]) / t2), m2 = (k) => t2 * ((c[k] - b[k]) / t2 - (d[k] - b[k]) / (t2 + t3) + (d[k] - c[k]) / t3);
      out.push([b.x, b.y, b.x + m1("x") / 3, b.y + m1("y") / 3, c.x - m2("x") / 3, c.y - m2("y") / 3, c.x, c.y]);
      out[out.length - 1].to = c;
    }
    return out;
  }
  // the first part of a curve
  function cut(g, t) {
    const l = (a, b) => a + (b - a) * t, q = [];
    for (const o of [0, 1]) { const a = l(g[o], g[o + 2]), b = l(g[o + 2], g[o + 4]), c = l(g[o + 4], g[o + 6]), d = l(a, b), e = l(b, c); q[o] = g[o]; q[o + 2] = a; q[o + 4] = d; q[o + 6] = l(d, e); }
    return q;
  }
  // the points a path runs through, with the turns it takes on the way: to the summit it keeps to the side of the mountain
  // On its way up from the cube a path keeps clear of the corner it does not pass through. `astray` is how far inside that corner
  // the flank stands, `veering` the side the path is to pass on (1 inside, -1 outside) and `veer` how far it has moved there.
  let veer = 1, veering = 1;
  const astray = (f, s) => corner(byId.get("cm"), f, s).x - f.X - (flank(0, 0.5, 1) + 0.5) * L.kx * f.k;
  function course(chain, n, F, s, lean) {
    const out = [];
    chain.forEach((id, i) => {
      const p = byId.get(id), q = place(p, n, F, s) || lost(p, n, F, s), from = i ? byId.get(chain[i - 1]) : null, f = worldAt(F, 3 * n);
      if (from && f && p.w === 0 && p.h > 0.6 && (from.on != null || from.h < 0.3) && !(from.on == null && p.h < 0.75)) {
        const side = from.on != null ? 1 : -1;
        const room = lerp(10, 21, smooth((s.d - 0.5) / 0.4)) * Math.min(1, f.k);
        for (const y of side > 0 ? [0.5, 0.78] : [0.55, 0.8]) {
          let x = f.X + (flank(0, y, side) + side * 0.5) * L.kx * f.k;
          if (side > 0 && y < 0.6) x -= room * lean * Math.exp(-Math.pow(astray(f, s) / room, 2));
          out.push({ x, y: f.Y - y * f.Hm * f.k, k: f.k, r: f.r, turn: true });
        }
      }
      if (q) out.push(Object.assign({}, q, { id }));
    });
    return out;
  }
  // how far along a path the things exist yet, as a number of its stretches
  function reach(segs, s) {
    let n = 0;
    for (const g of segs) { const id = g.to.id || (segs.slice(segs.indexOf(g)).find((h) => h.to.id) || g).to.id, t = s.p >= LAST ? 1 : clamp((s.p - byId.get(id).since) / 0.35 + 0.6, 0, 1); n += t; if (t < 1) break; }
    return n;
  }
  function drawPath(F, s) {
    veer = ease(veer, veering);
    if (gone) { gone.a = ease(gone.a, 0); if (gone.a < 0.02) gone = null; else drawWay(gone.way, gone.a, F, Object.assign({}, s, { q: gone.q })); }
    if (pathOf()) drawWay(pathOf(), 1, F, s);
  }
  function drawWay(way, shown, F, s) {
    const lawful = way.chains.some((c) => c.some((id) => byId.get(id).on != null)), lit = shown * (lawful ? 1 : 1 - smooth(s.d * 1.6));
    if (lit < 0.01) return;
    for (let n = Math.floor((s.T - 1) / 3); n <= Math.floor(s.T / 3) + 1; n++) {
      const near = n === copyOf(s.T), deeper = n > Math.round(base / 3) ? s.m : 1;
      if (deeper < 0.03) continue;
      for (const chain of way.chains) {
        const pts = course(chain, n, F, s, veer), k = Math.min(1, Math.max(0, ...pts.filter((q) => q.r > -0.5).map((q) => q.k)));
        if (pts.length < 2 || k < 0.03 || byId.get(chain[0]).since > s.p + 0.2) continue;
        const segs = spline(pts), upto = Math.min(reach(segs, s), near ? s.q * segs.length : segs.length), w = clamp(Math.pow(k, 0.55), 0.12, 1), a = deeper * lit, sink = pts.some((q) => q.r < -0.05);
        if (upto <= 0.001) continue;
        const ink = (c, o) => { if (!sink) return css(c, o); const g = ctx.createLinearGradient(0, F.yg + L.sea * 0.35, 0, H - L.foot - 4); g.addColorStop(0, css(c, o)); g.addColorStop(1, css(c, 0)); return g; };
        const run = () => {
          ctx.beginPath(); ctx.moveTo(segs[0][0], segs[0][1]);
          for (let i = 0; i < upto; i++) { const g = upto - i < 1 ? cut(segs[i], upto - i) : segs[i]; ctx.bezierCurveTo(g[2], g[3], g[4], g[5], g[6], g[7]); }
        };
        ctx.save(); ctx.lineCap = ctx.lineJoin = "round";
        if (C.dark) { run(); ctx.strokeStyle = ink(C.hi, 0.95 * a); ctx.lineWidth = 2.6 * w; ctx.stroke(); }
        else { run(); ctx.strokeStyle = ink(C.hi, a); ctx.lineWidth = 8 * w; ctx.stroke(); run(); ctx.strokeStyle = ink(C.ink, 0.92 * a); ctx.lineWidth = 1.5 * w; ctx.stroke(); }
        ctx.restore();
      }
      const tied = near ? lit * smooth((s.q - 0.9) / 0.1) : 0;
      if (tied < 0.02) continue;
      ctx.save(); ctx.lineCap = "round"; ctx.setLineDash([0.1, 5]); ctx.lineWidth = 1.7;
      for (const l of way.links) {
        const p1 = byId.get(l.a), p2 = byId.get(l.b), a = place(p1, n, F, s), b = place(p2, n, F, s), born = smooth((s.p - Math.max(p1.since, p2.since)) / 0.3 + 0.5);
        if (!a || !b || a.r < -0.4 || born < 0.02) continue;
        // the tie that closes the loop, from the laws up to mathematics, comes to the edge of the sun
        const sun = p2.w === 2 && worldAt(F, base + 2);
        if (sun && s.m < 1) { b.x = lerp(sun.cx + sun.rad * 0.97, b.x, s.m); b.y = lerp(sun.cy + sun.rad * 0.24, b.y, s.m); }
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, far = p2.w === 2, side = far || dx < 0 ? 1 : -1, bend = Math.min(far ? 110 : 40, len * (far ? 0.26 : 0.16)) * side;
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
  // a point of a world already left behind still holds its end of the line, below the page
  function lost(p, n, F, s) {
    const j = p.on != null ? 3 * n : p.w + 3 * n;
    if (j >= F[0].j) return null;
    const G = worlds(Object.assign({}, s, { T: j })), q = place(p, n, G, Object.assign({}, s, { T: j }));
    if (!q) return null;
    const k = Math.pow(L.sig, j - s.T), lim = (F.yg - F[0].Hm - F[0].neck - L.sig * F.yg) / (1 - L.sig);
    return { x: L.xc + (q.x - L.xc) * k, y: lim + (q.y - lim) * k, k, r: j - s.T };
  }

  // ================================================================ names and marks, set in type over the picture
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const names = D.worlds.map((w, i) => { const e = el("div", `wname w${i}`, `<span><b>${esc(w.name).replace(" ", " <br>")}</b><i>${esc(w.gloss)}</i></span>`); marks.append(e); return e; });
  const seas = D.worlds.map((w, i) => { const e = el("div", `wname sea w${i}`, `<span><b>${esc(w.mesh.name)}</b><i>${w.mesh.gloss.map(esc).join(" <br>")}</i></span>`); marks.append(e); return e; });
  // the two ends of the measure of size
  const ends = [[-35, "10<sup>\u221235</sup> m"], [26.6, "10<sup>26</sup> m"]].map(([e, t], i) => { const b = el("div", `end e${i}`, `<span>${t}</span>`); marks.append(b); return { b, e, i }; });
  const endSpot = (o, F) => ({ x: o.i ? Math.min(W - 8, L.xc + (o.e - SIZE0) * L.kx + 6) : Math.max(8, L.xc + (o.e - SIZE0) * L.kx - 4), y: F.yg + 7 });
  const dots = D.points.map((p) => {
    const b = el("button", "pt"), lab = el("span", "lab");
    b.type = "button"; b.dataset.id = p.id;
    b.append(el("i", "dot", p.num ? esc(p.num) : p.id === "qg" ? "?" : ""), lab);
    marks.append(b);
    b.addEventListener("click", (e) => { e.stopPropagation(); pick(picked === p.id ? null : p.id); });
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
    if (on && !(view === "laws" && p.on == null && !lawful)) text = (!L.wide && way.short && way.short[p.id]) || way.as[p.id];
    else if (p.on != null) text = view === "laws" ? p.name : "";
    else if (view === "laws") text = picked === p.id ? p.name : "";
    else if (near || picked === p.id || !way) text = way ? p.name : p.label;
    const from = text !== d.text ? leave(d) : 0;
    d.b.className = "pt" + (on ? " on" : "") + (d.near ? " near" : "") + (d.goal ? " goal" : "") + (picked === p.id ? " sel" : "") + (p.doors.length ? " door" : "") + (p.on != null ? " law" : "") + (p.id === "qg" ? " unknown" : "") + (text ? " named" : "");
    if (text !== d.text) { d.text = text; d.fresh = true; d.la = from; d.lab.innerHTML = p.lines && text === p.name && (!L.wide || p.on == null || /in$/.test(CORNER[p.id])) ? p.lines.map(esc).join("<br>") : esc(text).replace(", then ", ",<br>then ").replace(/^(quantum|classical) electro/, L.wide ? (p.id === "sr" ? "$1<br>electro" : "$1 electro") : "$1<br>electro-<br>"); }
    d.b.setAttribute("aria-label", [p.name].concat(p.also).join(", ") + (p.doors.length ? ", opens a plate" : ""));
    d.b.setAttribute("aria-pressed", String(picked === p.id));
  }

  let resting = true;
  const snap = (v) => (resting ? Math.round(v * L.dpr) / L.dpr : v.toFixed(2));
  const vary = (d, name, v) => { if (d[name] !== v) { d[name] = v; d.b.style.setProperty(name, v); } };     // a name is painted again only when it has to be
  function overlay(F, s) {
    const way = pathOf(), lawful = !!way && way.chains.some((c) => c.some((id) => byId.get(id).on != null));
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
        const born = smooth((s.p - d.p.since) / 0.25 + 0.5), size = q.k, big = smooth((size - (d.p.doors.length || q.cube ? 0.2 : 0.1)) / 0.12);
        a = big * (q.r < 0 ? 1 - smooth(-q.r / 0.55) : 1) * born;
        a *= d.fit;
        if (q.y > H + 20 || q.y < -20) a = 0;
      }
      d.q = q; d.a = a;
      d.b.style.visibility = a < 0.02 ? "hidden" : "visible";
      if (a < 0.02) { d.la = 0; continue; }
      d.b.style.transform = `translate(${snap(q.x)}px,${snap(q.y)}px)`;
      d.b.style.opacity = a.toFixed(3);
      vary(d, "--k", clamp(Math.pow(q.k, 0.3), 0.62, 1).toFixed(2));
      const own = C.worlds[q.cube ? 0 : d.p.w].sky, y = clamp((F.yg - q.y) / Math.max(1, F.yg - L.top), 0, 1);
      vary(d, "--halo", css(d.p.w === 0 && !q.cube && q.r < 0.5 && base === 3 * Math.floor(q.at / 3) ? mix(own, C.worlds[1].sky, y * (1 - s.m)) : own));
      const la = d.text && !d.mute ? (q.cube ? (d.on ? 1 : smooth((s.d - 0.6) / 0.35)) * smooth((q.k - 0.5) / 0.3) : 1) * smooth((q.k - 0.2) / 0.1) * (q.r < 0 ? 1 - smooth(-q.r / 0.3) : 1) * (d.on && s.q < 1 ? smooth((s.q - 0.75) / 0.25) : 1) : 0;
      d.la = ease(d.la, la);
      d.lab.style.opacity = Math.max(0, d.la).toFixed(3);
    }
    names.forEach((e, w) => {
      const f = F.find((g) => g.w === w && g.r > -0.6 && g.r <= 2.05), t = f && nameSpot(f, F, s);
      e.style.visibility = !t || t.a < 0.02 ? "hidden" : "visible";
      if (!t || t.a < 0.02) return;
      e.classList.toggle("sun", t.sun); e.style.opacity = t.a.toFixed(3);
      e.style.transform = `translate(${snap(t.x)}px,${snap(t.y)}px)`;
    });
    for (const o of ends) { const a = (1 - smooth(s.m * 2)) * (1 - smooth((s.d - 0.55) / 0.3)) * (1 - smooth(Math.abs(s.T - base) * 3)), q = endSpot(o, F); o.b.style.visibility = a < 0.02 ? "hidden" : "visible"; o.b.style.opacity = a.toFixed(3); o.b.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; }
    // the water is named for the mesh it is
    seas.forEach((e, w) => {
      const f = F.find((g) => mod3(g.w + 2) === w && Math.abs(g.r) < 0.5), a = f ? (1 - smooth(Math.abs(f.r) / 0.4)) * (1 - smooth((s.d - 0.55) / 0.35)) : 0;
      e.style.visibility = a < 0.02 ? "hidden" : "visible";
      if (a < 0.02) return;
      e.style.opacity = a.toFixed(3);
      e.style.transform = `translate(${(L.wide ? L.xc + L.R * 1.42 : W - 20).toFixed(2)}px,${(F.yg + L.under).toFixed(2)}px)`;
    });
  }
  // where a world's name is set: a column down the side of the picture. The world after this one is named at the top, this one beside
  // its summit, and the mesh it stands in beside the water; going in, they move down it like floors. In the chart the sun keeps its own.
  function nameSpot(f, F, s) {
    const x = L.wide ? L.xc + L.R * 1.42 : W - 20, top = L.top + (L.wide ? L.R * 0.42 : 4), mid = F.yg - L.Hm * F.V * (L.wide ? 0.80 : 0.90);
    let y = f.r >= 0 ? lerp(mid, top, Math.min(1, f.r)) : lerp(mid, F.yg, -f.r / 0.6), a = (f.r < 0 ? 1 - smooth(-f.r / 0.45) : 1 - smooth((f.r - 1.15) / 0.5)) * (1 - smooth((s.d - 0.55) / 0.35));
    if (f.j === base + 2 && s.m < 1) { y = lerp(top, f.cy + f.rad + 10, smooth(1.6 - s.m * 1.6)); a = Math.max(a, 0) * s.m + (1 - smooth(s.m * 2.2)) * smooth((s.p - 8.3) / 0.6) * (1 - smooth((s.d - 0.55) / 0.35)); return { x: s.m < 0.5 ? f.cx : x, y, a, sun: s.m < 0.5 }; }
    if (f.j === base + 1) a *= smooth((s.p - 6.6) / 0.8);
    if (f.j === base) a *= smooth((s.p - 1.5) / 1);
    return { x, y, a, sun: false };
  }

  // ---- finding room for the names: each is tried on every side of its mark, where the picture will come to rest ----
  const CORNER = { cm: "e", qm: "w", sr: "nw-in", fieldtheory: "w", ng: "e", qmg: "ne-in", gr: "s", qg: "s" };
  function arrange() {
    dots.forEach(label);
    const s = Object.assign({}, goal, { q: 1, sway: 0, p: LAST }), F = worlds(s), nPath = copyOf(s.T), taken = [], line = [], all = [], land = worldAt(F, 3 * nPath);
    if (land) veering = astray(land, s) >= (view === "laws" ? 0 : 4) ? 1 : -1;
    const hit = (a, b, pad) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + pad) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + pad);
    // the names of the worlds and the marks themselves are there already
    const fill = (e, x, y, sun) => { const w = e.firstChild.offsetWidth, h = e.firstChild.offsetHeight, x0 = sun ? x - w / 2 : L.wide ? x : x - w; taken.push([x0 - 4, y - 2, x0 + w + 4, y + h + 2, 3]); };
    names.forEach((e, w) => { const f = F.find((g) => g.w === w && g.r > -0.6 && g.r <= 2.05), t = f && nameSpot(f, F, s); if (t && t.a > 0.1) fill(e, t.x, t.y, t.sun); });
    seas.forEach((e, w) => { const f = F.find((g) => mod3(g.w + 2) === w && Math.abs(g.r) < 0.5); if (f && s.d < 0.6) fill(e, L.wide ? L.xc + L.R * 1.42 : W - 20, F.yg + L.under, false); });
    if (s.m < 0.5 && s.d < 0.6) for (const o of ends) { const q = endSpot(o, F), w = o.b.firstChild.offsetWidth, h = o.b.firstChild.offsetHeight; taken.push([(o.i ? q.x - w : q.x) - 12, q.y, (o.i ? q.x : q.x + w) + 12, q.y + h, 3]); }
    for (const d of dots) {
      const q = d.end = copy(d.p, F, s);
      if (!q || q.k < 0.12 || q.y > H) continue;
      const r = d.p.doors.length ? 12 : 4;
      if (d.on || d.near || d.p.doors.length || (d.p.on == null ? !path : view === "laws")) taken.push([q.x - r, q.y - r, q.x + r, q.y + r, 3, d]);   // a name must not cover another mark
      if (d.text && q.k > 0.2 && q.r > -0.3 && !(q.cube && q.k < 0.6)) all.push(d);   // a cube seen small keeps its path and leaves out its names
    }
    const way = pathOf(), sample = (g) => { const m = clamp(Math.ceil(Math.hypot(g[6] - g[0], g[7] - g[1]) / 5), 3, 60); for (let i = 0; i <= m; i++) { const t = i / m, u = 1 - t; line.push([u * u * u * g[0] + 3 * u * u * t * g[2] + 3 * u * t * t * g[4] + t * t * t * g[6], u * u * u * g[1] + 3 * u * u * t * g[3] + 3 * u * t * t * g[5] + t * t * t * g[7], 10]); } };
    if (way) for (const chain of way.chains) spline(course(chain, nPath, F, s, veering)).forEach(sample);
    const f0 = F.find((f) => f.r > -0.5), cube = F.find((f) => f.w === 0 && f.r > -0.5 && f.r < 1.5);
    if (cube) for (const [i, j] of EDGES) { const a = corner(byId.get(i), cube, s), b = corner(byId.get(j), cube, s); for (let n = 0; n <= 8; n++) line.push([lerp(a.x, b.x, n / 8), lerp(a.y, b.y, n / 8), 3]); }
    const low = L.wide ? H - 16 : H - L.foot - 2;
    const cost = (b, d, bias) => {
      const my = (b[1] + b[3]) / 2;
      let c = bias + 60 * (Math.max(0, 4 - b[0]) + Math.max(0, b[2] - (W - 8)) + Math.max(0, L.top - 2 - b[1]) + Math.max(0, b[3] - low));
      for (const t of taken) if (t[5] !== d) c += hit(b, t, 2) * 0.25 * t[4];
      for (const o of all) if (o !== d && o.rect) c += hit(b, o.rect, 2) * 1.2;
      for (const o of all) if (o !== d && o.on && Math.abs(o.end.y - my) + 1 < Math.abs(d.end.y - my) && Math.abs(o.end.x - d.end.x) < 60) c += 14;
      for (const p of line) if (p[0] > b[0] - 3 && p[0] < b[2] + 3 && p[1] > b[1] + 1 && p[1] < b[3] - 1) c += p[2];
      // over the land the ink thickens with height, so a name is better in the open; crossing the line of the ground is worst
      for (const f of F) if (f.r > -0.5 && f.r < 1.5 && f.rise > 0.5) for (let i = 0; i < 6; i++) {
        const x = lerp(b[0], b[2], i / 5), y = (b[1] + b[3]) / 2, n = Math.round(((x - f.X) / (L.kx * f.k) - U0) / DU), t = (f.Y - y) / (f.Hm * f.k * f.rise);
        if (n > 0 && n < M && t > 0 && t < SKY[f.w][n] + 0.012) c += 4 + 22 * t;
        if (f === f0 && Math.abs(y - f.Y) < 6) c += 3;
        if (n > 0 && n < M && SKY[f.w][n] > 0.02) { const at = f.Y - SKY[f.w][n] * f.Hm * f.k * f.rise; if (at > b[1] + 1.5 && at < b[3] - 1.5) c += 5; }
      }
      return c;
    };
    for (const d of all) { d.lab.classList.toggle("small", !d.end.cube && (d.end.k < 0.6 || (!L.wide && !!d.p.num && s.m < 0.5))); d.lab.style.textAlign = "left"; d.w = d.lab.offsetWidth; d.h = d.lab.offsetHeight; d.rect = null; }
    const tries = (d) => {
      const g = d.p.doors.length ? 16 : d.goal ? 12 : 9, w = d.w, h = d.h, q = d.end;
      if (d.p.num && s.m < 0.5) {                                 // in the sun, over the bell
        const f = worldAt(F, base + 2);
        return [[-w / 2, f.cy - f.rad * 0.56 - h / 2 - q.y, 0]];
      }
      if (d.p.on != null && s.d > 0.3) {
        const in1 = 8, o = { e: [g + 4, -4], w: d.p.id === "qm" ? [-w - Math.min(38, L.cube.large.e * 0.27), -3] : [-g - w, -8], s: [-w / 2, 10], "nw-in": [-g - w, in1], "ne-in": [g, -h - in1 + 2] }[CORNER[d.p.id]];
        const own = d.p.id === "qm" && d.on ? [[5, -h - 5, 0], [g, 7, 3], [o[0], o[1], 10]] : [[o[0], o[1], 0]];
        return [...own, [-w - g, -h / 2, 6], [g, -h / 2, 6], [-w / 2, g + 2, 6], [-w / 2, -g - h, 6], [2, -g - h, 6], [-w - 2, -g - h, 6], [g, g - 4, 6], [-w - g, g - 4, 6]];
      }
      const left = d.p.w === 1 && q.r > 0.5 && s.m < 0.5 ? false : q.x < (f0 ? f0.X : L.xc) + 4, out = [];
      for (const dy of [0, -3, 3, -5, 5, -8, 8, -12, 12, -16, 16]) { out.push([g, -h / 2 + dy, (left ? 9 : 0) + Math.abs(dy) * 0.6], [-g - w, -h / 2 + dy, (left ? 0 : 9) + Math.abs(dy) * 0.6]); }
      for (const k of [0, 0.2, 0.4, 0.6, 0.8]) { out.push([-w * (1 - k) + g - 4, -h - 8, 7 + k * (left ? 6 : -3)], [-w * (1 - k) + g - 4, 8, 8 + k * (left ? 6 : -3)]); }
      // a point low on the land may be named under the shore
      if (f0 && f0.Y - q.y > 4 && f0.Y - q.y < 46) for (const k of [0, 0.25, 0.5]) out.push([-w * (1 - k) + 6, f0.Y - q.y + 5, 9 + k * 4]);
      return out;
    };
    const at = (d, t) => [d.end.x + t[0], d.end.y + t[1], d.end.x + t[0] + d.w, d.end.y + t[1] + d.h];
    const put = (d, t, c) => { d.ox = t[0]; d.oy = t[1]; d.rect = at(d, t); d.cost = c; };
    for (const d of all) d.tries = tries(d);
    for (let round = 0; round < 5; round++) for (const d of all) {
      let best = null, least = Infinity;
      for (const t of d.tries) { const c = cost(at(d, t), d, t[2]); if (c < least) { least = c; best = t; } }
      put(d, best, least);
    }
    // two names that stand in each other's way are moved together
    for (let round = 0; round < 3; round++) for (const d of all) if (d.cost > 8) for (const o of all) {
      if (o === d || Math.abs(o.end.x - d.end.x) > 110 || Math.abs(o.end.y - d.end.y) > 60) continue;
      d.rect = o.rect = null;
      const da = d.tries.map((t) => cost(at(d, t), d, t[2])), oa = o.tries.map((t) => cost(at(o, t), o, t[2]));
      let least = Infinity, i = 0, j = 0, over = 0;
      d.tries.forEach((t, m) => { const r = at(d, t); o.tries.forEach((u, n) => { const h = hit(r, at(o, u), 2) * 1.2, c = da[m] + oa[n] + 2 * h; if (c < least) { least = c; i = m; j = n; over = h; } }); });
      put(d, d.tries[i], da[i] + over); put(o, o.tries[j], oa[j] + over);
    }
    for (const d of dots) d.mute = false;
    if (s.m < 0.5) for (const d of all) if (d.p.num && d.w > worldAt(F, base + 2).rad * 1.75) { d.mute = true; d.rect = null; }     // a name the sun cannot hold
    for (const d of all) if (!d.on && !d.near && picked !== d.p.id && d.p.on == null && d.cost > (d.end.k < 0.6 ? 26 : 130)) { d.mute = true; d.rect = null; }
    quiet = seas.map((e, w) => { const f = F.find((g) => mod3(g.w + 2) === w && Math.abs(g.r) < 0.5); if (!f || s.d > 0.6) return null; const r = e.firstChild, x = L.wide ? L.xc + L.R * 1.42 : W - 20 - r.offsetWidth, y = F.yg + L.under; return [x, y, x + r.offsetWidth, y + r.offsetHeight]; })
      .concat(all.filter((d) => d.rect && d.rect[3] > F.yg).map((d) => d.rect), s.m < 0.5 && s.d < 0.6 ? ends.map((o) => { const q = endSpot(o, F), w = o.b.firstChild.offsetWidth; return [o.i ? q.x - w : q.x, q.y, o.i ? q.x : q.x + w, q.y + 14]; }) : []).filter(Boolean);
    for (const d of all) if (d.fresh) d.lab.style.transition = "none";                       // a new name appears in its place, one that stays moves to it
    for (const d of all) {
      d.lab.style.transform = `translate(${Math.round(d.ox)}px,${Math.round(d.oy)}px)`;
      d.lab.style.textAlign = d.ox + d.w < 2 ? "right" : d.ox < 0 && d.ox + d.w > 4 ? "center" : "left";
    }
    void stage.offsetWidth;
    for (const d of all) if (d.fresh) { d.lab.style.transition = ""; d.fresh = false; }
  }

  // ================================================================ one frame
  function render() {
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.globalAlpha = 1;
    const F = worlds(S);
    drawWorld(F, 0, S);
    drawPath(F, S);
    if (!L.wide) {
      const j = Math.floor(S.T + 1e-6), z = smooth((S.T - j - 0.1) / 0.75), deep = mix(C.worlds[mod3(j + 2)].sky, C.worlds[mod3(j)].sky, z), y = H - L.foot;
      const g = ctx.createLinearGradient(0, y - 30, 0, y + 6);
      g.addColorStop(0, css(deep, 0)); g.addColorStop(1, css(deep, 1));
      ctx.fillStyle = g; ctx.fillRect(0, y - 30, W, H - y + 31);
      if (picked) box.style.setProperty("--deep", css(deep));
    }
    overlay(F, S);
  }
  function tick(now) {
    frame = 0;
    if (!alive) return;
    const dt = Math.min(0.05, before ? (now - before) / 1000 : 0.016), stop = Math.round(S.p * 40);
    before = now;
    const moving = step(dt);
    resting = !moving; beat = still.matches ? 0 : dt; fading = false;
    render();
    beat = 0;
    if (Math.round(S.p * 40) !== stop) { if (!sliding) rule.value = (tween ? S.p : goal.p).toFixed(2); speak(); }
    if (moving || fading) wake(); else before = 0;
  }
  const wake = () => { if (!frame && alive) frame = requestAnimationFrame(tick); };
  function settle() { tween = null; held = false; Object.assign(S, goal); Object.assign(aim, goal); for (const k in speed) speed[k] = 0; rule.value = S.p; speak(); }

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
    if (picked) {
      const p = byId.get(picked), way = pathOf(), tied = way && way.links.find((l) => l.b === p.id || (l.a === p.id && !dotOf.get(p.id).on));
      t = `<b>${esc(cap(p.name))}</b>${p.also.length ? `, also ${esc(p.also.join(", "))}` : ""}. ${cap(placeOf(p))}, at <span class="co">${coordinate(p)}</span>.${p.note ? ` ${esc(p.note)}` : ""}${tied ? ` ${esc(tied.say)}` : ""}`;
      if (p.doors.length) t += `<span class="doors">${p.doors.map((d) => `<a href="#plate-${d}"><b>${D.plates[d].num}</b> ${esc(D.plates[d].name)}</a>`).join("")}</span>`;
    } else if (view === "chart" && S.p < LAST - 0.02) {
      const i = clamp(Math.floor(S.p + 0.12), 0, LAST - 1);
      t = `<b>${when(S.p)}.</b> <span>${esc(D.stops[i].say)}</span>`;
    } else if (view === "chart") {
      t = `Size runs across, and complexity climbs. ${W3(1, "Mind")} is the sky, ${W3(2, "mathematics")} the sun in it, and ${W3(2, "the laws")} the sea below.`;
    } else if (view === "regress") {
      const w = mod3(Math.round(goal.T)), a = mod3(w + 1), b = mod3(w + 2), n = D.worlds;
      t = `Stand on ${W3(w, n[w].short)} and it is <mark>${w === 2 ? n[w].ism : n[w].ism.toLowerCase()}</mark>: ${W3(a, n[a].the)} is a small part of ${W3(w, n[w].the)}, and ${W3(b, n[b].the)} a small part of ${W3(a, n[a].the)}.${travelled ? "" : ` <span class="hint">Pull the sky down to go in.</span>`}`;
    } else {
      const lit = [goal.c, goal.h, goal.G], p = lawAt(lit), which = D.constants.filter((_, i) => lit[i]).map((c) => c.for);
      t = `${which.length ? `For ${which.length === 3 ? "fast, small and heavy" : list(which)} things` : "With nothing switched on"}: <mark>${esc(p.name)}</mark>. ${p.note ? esc(p.note) : "The chart can hold only one edge of this cube, the one along size."}`;
    }
    if (t !== said) {
      // while time runs only the date is rewritten; a new sentence fades in
      const kind = picked || (view === "chart" && S.p < LAST - 0.02 ? "t" + clamp(Math.floor(S.p + 0.12), 0, LAST - 1) : view + goal.T + goal.c + goal.h + goal.G), dated = kind[0] === "t" && /^t\d$/.test(kind);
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
  function pick(id) { picked = id; speak(); arrange(); wake(); }

  // ================================================================ the controls
  let sliding = false;
  function press() {
    $$("button[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
    $$("button[data-path]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.path === path)));
    $$("button[data-ground]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.ground === mod3(Math.round(goal.T)))));
    $$("button[data-on]").forEach((b) => b.setAttribute("aria-pressed", String(!!goal[["c", "h", "G"][+b.dataset.on]])));
    box.dataset.view = view;
  }
  const lawful = () => { const way = pathOf(); return !!way && way.chains.some((c) => c.some((id) => byId.get(id).on != null)); };
  function room() { goal.d = view === "laws" ? 1 : lawful() && mod3(Math.round(goal.T)) === 0 ? (L.wide ? 0.4 : 0.52) : 0; }
  function change(f) { f(); room(); hurry(); press(); speak(); arrange(); if (still.matches) settle(); wake(); }
  // anything the reader does ends the opening: the picture goes straight to today
  function hurry() { if (tween && tween.opening) { tween = null; goal.p = LAST; goal.q = 1; } spaceSeen = true; }
  function show(v) {
    change(() => {
      base = 3 * Math.round(goal.T / 3);
      if (v !== "regress") goal.T = base;
      view = v; picked = null; Object.assign(goal, VIEW[v]);
      if (v !== "chart") { tween = null; goal.p = LAST; }
    });
  }
  function stand(T) { change(() => { if (T !== Math.round(goal.T)) travelled = true; goal.T = T; picked = null; }); }
  $$("button[data-view]").forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));
  $$("button[data-path]").forEach((b) => b.addEventListener("click", () => change(() => {
    if (pathOf()) gone = { way: pathOf(), a: 1, q: S.q };
    path = path === b.dataset.path ? null : b.dataset.path; picked = null;
    if (path) { S.q = aim.q = 0; speed.q = 0; goal.q = 1; }
  })));
  // the way round to a world is the short way, up or down
  $$("button[data-ground]").forEach((b) => b.addEventListener("click", () => { const now = Math.round(goal.T), d = mod3(+b.dataset.ground - now); stand(now + (d === 2 ? -1 : d)); }));
  $$("button[data-on]").forEach((b) => b.addEventListener("click", () => change(() => { const k = ["c", "h", "G"][+b.dataset.on]; goal[k] = goal[k] ? 0 : 1; picked = null; })));
  rule.addEventListener("input", () => { hurry(); sliding = true; tween = null; picked = null; let v = +rule.value; if (Math.abs(v - Math.round(v)) < 0.06) v = Math.round(v); goal.p = v; if (still.matches) S.p = aim.p = v; speak(); wake(); });
  rule.addEventListener("change", () => { sliding = false; });

  // ---- the picture itself can be taken hold of: in the chart it moves time, in the regress it takes you in, under the water it sways the cube
  const hands = new Map();
  let grip = null;
  const spanOf = () => { const [a, b] = Array.from(hands.values()); return Math.hypot(a.x - b.x, a.y - b.y); };
  stage.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const opening = !!(tween && tween.opening);
    hurry(); hands.set(e.pointerId, { x: e.clientX, y: e.clientY });
    grip = { x: e.clientX, y: e.clientY, T: S.T, p: goal.p, moved: false, t: performance.now(), v: 0, opening, target: e.composedPath()[0] };
    if (hands.size === 2) grip.span = spanOf();
  });
  stage.addEventListener("pointermove", (e) => {
    if (!hands.has(e.pointerId) || !grip) return;
    hands.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y, now = performance.now();
    if (!grip.moved && Math.hypot(dx, dy) < 7 && hands.size < 2) return;
    if (!grip.moved) {
      // only a drag takes hold of the pointer; a tap is left to the mark it falls on
      grip.moved = true; picked = null;
      try { stage.setPointerCapture(e.pointerId); } catch (_) { /* it has gone already */ }
    }
    if (view === "regress") {
      const to = hands.size === 2 && grip.span ? grip.T + Math.log(spanOf() / grip.span) / Math.log(1 / L.sig) : grip.T + dy / (L.A * 0.62);
      held = true;
      const dt = Math.max(1, now - grip.t); grip.v = lerp(grip.v, (to - S.T) / dt * 1000, 0.4); grip.t = now;
      S.T = aim.T = to; speed.T = 0;
    } else if (view === "chart") { if (Math.abs(dx) > 4) { tween = null; goal.p = clamp(grip.p + dx / (W * 0.8) * LAST, 0, LAST); } }
    else { goal.sway = clamp(dx / 90, -1, 1); }
    wake();
  });
  function release(e) {
    if (!hands.delete(e.pointerId) || !grip) return;
    const g = grip;
    if (hands.size) { const [h] = hands.values(); grip = { x: h.x, y: h.y, T: S.T, p: goal.p, moved: true, t: performance.now(), v: 0, target: g.target }; return; }
    grip = null; goal.sway = 0;
    if (g.moved) {
      if (view === "regress") { held = false; speed.T = clamp(g.v, -5, 5); stand(Math.round(clamp(S.T + g.v * 0.22, g.T - 1.4, g.T + 1.4))); }
      wake(); return;
    }
    if (!g.opening) tap(e, g.target);        // the touch that ends the opening does nothing else
  }
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  function tap(e, target) {
    if (target && target.closest && target.closest(".pt")) return;        // the mark answers for itself
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, F = worlds(goal);
    if (view === "regress") {
      const now = Math.round(goal.T), d = worldAt(F, now + 1);
      if (d && Math.hypot(x - d.cx, y - d.cy) < d.rad) { stand(now + 1); return; }
      if (y > F.yg + 8) { stand(now - 1); return; }
    } else if (view === "chart" && y > F.yg + 4 && Math.abs(x - L.xc) < L.sea * 1.2) { show("laws"); return; }
    if (picked) pick(null);
  }
  // with a mouse, the disc and the water say that they can be pressed
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || grip) return;
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, F = worlds(goal), d = worldAt(F, Math.round(goal.T) + 1);
    stage.style.cursor = view === "regress" && ((d && Math.hypot(x - d.cx, y - d.cy) < d.rad) || y > F.yg + 8) ? "pointer" : "";
  });
  let rest = 0;
  stage.addEventListener("wheel", (e) => {
    if (view !== "regress" || e.ctrlKey && !e.deltaY) return;
    e.preventDefault(); hurry();
    held = true; speed.T = 0; S.T += clamp(-e.deltaY, -120, 120) * (e.ctrlKey ? 0.012 : 0.0016); aim.T = S.T;
    clearTimeout(rest); rest = setTimeout(() => { held = false; stand(Math.round(S.T)); }, 160);
    wake();
  }, { passive: false });
  box.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.composedPath()[0] === rule) return;
    if (e.key === "Escape") { if (!about.hidden) { toggleAbout(false, true); e.stopPropagation(); } else if (picked) pick(null); return; }
    if (view === "regress" && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); stand(Math.round(goal.T) + (e.key === "ArrowUp" ? 1 : -1)); }
  });
  // the focus moves only for someone at a keyboard, whose click has no count; a touch would leave its ring behind
  function toggleAbout(open, keys) { about.hidden = !open; about.scrollTop = 0; info.setAttribute("aria-expanded", String(open)); if (keys) (open ? about.querySelector("button") : info).focus({ preventScroll: true }); }
  info.addEventListener("click", (e) => toggleAbout(about.hidden, !e.detail));
  $$(".about button").forEach((b) => b.addEventListener("click", (e) => toggleAbout(false, !e.detail)));

  // ================================================================ start
  const refit = new ResizeObserver(() => { if (!alive) return; measure(); arrange(); render(); });
  const recolour = () => { if (!alive) return; readColours(); render(); };
  const dress = new MutationObserver(recolour), scheme = window.matchMedia("(prefers-color-scheme: dark)");
  dress.observe(document.documentElement, { attributes: true, attributeFilter: ["data-surface", "data-theme", "class", "style"] });
  scheme.addEventListener("change", recolour);
  const host = root.host || box;
  readColours(); press(); measure();
  if (!spaceSeen && !still.matches) {
    // the opening: the mountain grows from the Big Bang to today, the sky dawns over it, and the path is drawn
    S.p = goal.p = aim.p = 0; S.q = goal.q = aim.q = 0; rule.value = 0;
    tween = { opening: true, t: -0.3, len: 7, at: (t) => LAST * lerp(t, smooth(t), 0.5), done: () => { spaceSeen = true; goal.q = 1; speak(); wake(); } };
  }
  speak(); arrange(); render();
  refit.observe(stage); refit.observe(dock);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (alive) { arrange(); wake(); } });
  wake();
  // for the checks: how near the path comes to a corner that is not on it, in pixels
  function clearance() {
    const F = worlds(S), way = pathOf(), others = dots.filter((d) => d.p.on != null && !d.on).map((d) => copy(d.p, F, S)).filter(Boolean);
    let least = Infinity;
    if (way) for (const chain of way.chains) for (const g of spline(course(chain, copyOf(S.T), F, S, veer))) for (let i = 0; i <= 40; i++) {
      const t = i / 40, u = 1 - t, x = u * u * u * g[0] + 3 * u * u * t * g[2] + 3 * u * t * t * g[4] + t * t * t * g[6], y = u * u * u * g[1] + 3 * u * u * t * g[3] + 3 * u * t * t * g[5] + t * t * t * g[7];
      for (const q of others) least = Math.min(least, Math.hypot(q.x - x, q.y - y));
    }
    return least;
  }
  // and for them to read the state, set it, or bring the picture to rest
  host.space = {
    clearance,
    S, goal, show, stand, get view() { return view; }, get path() { return path; },
    set(o) { hurry(); if (o.path !== undefined) path = o.path; if (o.view) show(o.view); Object.assign(goal, o.goal || {}); base = 3 * Math.round(goal.T / 3); if (o.pick !== undefined) picked = o.pick; settle(); Object.assign(S, o.now || {}); press(); speak(); arrange(); render(); cancelAnimationFrame(frame); frame = 0; },
    settle() { hurry(); settle(); arrange(); render(); }, where: (id) => { const q = copy(byId.get(id), worlds(S), S); return q && { x: q.x, y: q.y, k: q.k }; }, labels: () => dots.filter((d) => d.text && d.a > 0.02).map((d) => ({ id: d.p.id, text: d.text, cost: d.cost })),
  };
  return () => { alive = false; cancelAnimationFrame(frame); clearTimeout(rest); refit.disconnect(); dress.disconnect(); scheme.removeEventListener("change", recolour); delete host.space; };
}
