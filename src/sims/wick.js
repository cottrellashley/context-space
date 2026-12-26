/* sim: wick.js */
(function(){
/* The Wick contraction machine for φ⁴ theory.
   n four-legged vertices and E labelled external points give 4n+E legs. A perfect matching of the
   legs is one Wick contraction, and it draws a multigraph. All (4n+E−1)!! matchings are enumerated
   once per (n, E) and grouped twice: into labelled multigraphs (which vertex joins which), then into
   isomorphism classes (externals fixed, the n internal vertices permuted in all n! ways). A class
   reached by `count` matchings has weight count/((4!)^n n!) = 1/S, where S = |Aut| is its
   symmetry factor (orbit–stabiliser for the group of leg and vertex relabellings).
   Options: {"vertices":0-3, "external":0|2|4|6|8, "lock":["vertices","external"]}. */

const MAX_LEGS = 14;            // 13!! = 135135 matchings at most
const LIST_MAX = 120;           // above this many labelled classes, only shapes are listed
const CACHE = new Map();        // "n,E" -> analysis, shared by every wick figure on the site
const SUBS = "₀₁₂₃₄₅₆₇₈₉";
const sub = (k) => String(k).split("").map((d) => SUBS[+d]).join("");
const fact = (m) => { let r = 1; for (let q = 2; q <= m; q++) r *= q; return r; };
const dfact = (m) => { let r = 1; for (let q = m; q > 1; q -= 2) r *= q; return r; };
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
function frac(p, q) { if (p === 0) return "0"; const g = gcd(p, q); p /= g; q /= g; return q === 1 ? String(p) : `${p}/${q}`; }
function perms(n) {
  const out = [], a = [...Array(n).keys()];
  const go = (i) => { if (i === n) { out.push(a.slice()); return; } for (let j = i; j < n; j++) { [a[i], a[j]] = [a[j], a[i]]; go(i + 1); [a[i], a[j]] = [a[j], a[i]]; } };
  go(0);
  return out;
}

/* ---------------- enumeration and classification ---------------- */
function analyse(n, E) {
  const id = n + "," + E;
  if (CACHE.has(id)) return CACHE.get(id);
  const N = 4 * n + E, V = E + n, P = N >> 1;
  // leg h belongs to node owner[h]: externals 0..E−1, then vertex v owns legs E+4v … E+4v+3
  const owner = new Int32Array(N);
  for (let h = 0; h < N; h++) owner[h] = h < E ? h : E + ((h - E) >> 2);
  const used = new Uint8Array(N), codes = new Int32Array(P), tmp = new Array(P);
  const lab = new Map();
  let depth = 0;
  // a labelled multigraph is the sorted list of its edge codes a·V+b (a ≤ b)
  const keyOf = (src) => {
    for (let i = 0; i < P; i++) { const v = src[i]; let j = i - 1; while (j >= 0 && tmp[j] > v) { tmp[j + 1] = tmp[j]; j--; } tmp[j + 1] = v; }
    return String.fromCharCode.apply(null, tmp);
  };
  (function rec() {
    let i = 0;
    while (i < N && used[i]) i++;
    if (i === N) { const s = keyOf(codes); lab.set(s, (lab.get(s) || 0) + 1); return; }
    used[i] = 1;
    const a = owner[i] * V;               // owner is non-decreasing, so owner[i] ≤ owner[j] for j > i
    for (let j = i + 1; j < N; j++) {
      if (used[j]) continue;
      used[j] = 1; codes[depth++] = a + owner[j];
      rec();
      depth--; used[j] = 0;
    }
    used[i] = 0;
  })();

  const PS = perms(n);
  const decode = (s) => { const e = []; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); e.push([Math.floor(c / V), c % V]); } return e; };
  const relabel = (u, p) => (u < E ? u : E + p[u - E]);
  const canon = (edges) => {
    let best = null;
    for (const p of PS) {
      const cs = edges.map(([a, b]) => { const A = relabel(a, p), B = relabel(b, p); return A <= B ? A * V + B : B * V + A; }).sort((x, y) => x - y);
      const s = String.fromCharCode.apply(null, cs);
      if (best === null || s < best) best = s;
    }
    return best;
  };
  // shape: the class up to relabelling the externals too (externals are leaves, so only
  // "how many externals sit on each vertex" and "how many free lines" survive)
  const shapeKey = (edges) => {
    let best = null;
    for (const p of PS) {
      const ext = new Array(n).fill(0), loop = new Array(n).fill(0), mult = new Array(n * n).fill(0);
      let free = 0;
      for (const [a, b] of edges) {
        if (b < E) free++;
        else if (a < E) ext[p[b - E]]++;
        else if (a === b) loop[p[a - E]]++;
        else { const u = p[a - E], v = p[b - E]; mult[Math.min(u, v) * n + Math.max(u, v)]++; }
      }
      const s = [free, ...ext, ...loop, ...mult].join(",");
      if (best === null || s < best) best = s;
    }
    return best;
  };

  const byCanon = new Map(), raw = [], labCanon = new Map();
  for (const [s, count] of lab) {
    const c = canon(decode(s));
    labCanon.set(s, c);
    let cl = byCanon.get(c);
    if (!cl) { cl = { key: c, edges: decode(c), count: 0 }; byCanon.set(c, cl); raw.push(cl); }
    cl.count += count;
  }
  const denom = Math.pow(24, n) * fact(n);
  for (const cl of raw) {
    cl.S = Math.round(denom / cl.count);
    const par = [...Array(V).keys()];
    const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (const [a, b] of cl.edges) par[find(a)] = find(b);
    const roots = new Set(); for (let x = 0; x < V; x++) roots.add(find(x));
    cl.components = roots.size;
    cl.connected = roots.size === 1;
    cl.loops = cl.edges.length - V + roots.size;                   // first Betti number b₁
    cl.vacuum = [...roots].filter((r) => { for (let x = 0; x < E; x++) if (find(x) === r) return false; return true; }).length;
    cl.onePI = cl.connected && n >= 1 && bridgeless(cl.edges.filter(([a, b]) => a >= E && b >= E).map(([a, b]) => [a - E, b - E]), n);
    cl.shape = shapeKey(cl.edges);
  }
  const order = (a, b) => (b.connected - a.connected) || (b.onePI - a.onePI) || (a.loops - b.loops) || (a.S - b.S) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  raw.sort(order);
  raw.forEach((cl, i) => (cl.index = i));
  const labToClass = new Map();
  for (const [s, c] of labCanon) labToClass.set(s, byCanon.get(c).index);

  // shapes, each represented by its tidiest labelling
  const shapeMap = new Map(), shapes = [];
  for (const cl of raw) {
    let sh = shapeMap.get(cl.shape);
    if (!sh) { sh = { key: cl.shape, classes: [], count: 0 }; shapeMap.set(cl.shape, sh); shapes.push(sh); }
    sh.classes.push(cl.index); sh.count += cl.count;
  }
  for (const sh of shapes) {
    let best = null, bs = Infinity;
    for (const ci of sh.classes) { const s = tidiness(raw[ci].edges, E); if (s < bs - 1e-9) { bs = s; best = ci; } }
    const r = raw[best];
    Object.assign(sh, { rep: best, edges: r.edges, S: r.S, per: r.count, connected: r.connected, onePI: r.onePI, loops: r.loops, vacuum: r.vacuum, labellings: sh.classes.length });
  }
  shapes.sort(order);
  shapes.forEach((sh, i) => { sh.index = i; for (const ci of sh.classes) raw[ci].shapeIndex = i; });

  const out = { n, E, N, V, owner, total: dfact(N - 1), denom, classes: raw, shapes, labToClass };
  CACHE.set(id, out);
  return out;
}

// Is the graph on n vertices (self-loops allowed) connected with no bridge?
function bridgeless(edges, n) {
  const conn = (es) => {
    const par = [...Array(n).keys()];
    const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (const [a, b] of es) par[find(a)] = find(b);
    const r = find(0); for (let x = 1; x < n; x++) if (find(x) !== r) return false;
    return true;
  };
  if (!conn(edges)) return false;
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    if (a === b) continue;
    if (!conn(edges.filter((_, j) => j !== i))) return false;
  }
  return true;
}

/* Where the external points sit: x₁…x_{E/2} down the left side, the rest down the right. */
function extSlot(i, E) { const L = E >> 1; return i < L ? { side: 0, k: i, of: L } : { side: 1, k: i - L, of: E - L }; }

// A cheap score for how tidy a labelling looks (used to pick a shape's representative).
function tidiness(edges, E) {
  if (!E) return 0;
  const pos = (i) => { const s = extSlot(i, E); return [s.side * 1.6, s.of === 1 ? 0.5 : s.k / (s.of - 1)]; };
  const att = new Map(), segs = [];
  let score = 0;
  for (const [a, b] of edges) {
    if (b < E) { const p = pos(a), q = pos(b); score += (p[1] - q[1]) ** 2 + (p[0] === q[0] ? 1.2 : 0); segs.push([p, q]); }
    else if (a < E) { if (!att.has(b)) att.set(b, []); att.get(b).push(pos(a)); }
  }
  const cen = new Map();
  for (const [v, ps] of att) {
    const c = [ps.reduce((s, p) => s + p[0], 0) / ps.length * 0.6 + 0.32, ps.reduce((s, p) => s + p[1], 0) / ps.length];
    cen.set(v, c);
    const right = ps.filter((p) => p[0] > 0).length;
    score += 0.6 * Math.min(right, ps.length - right);   // a vertex's externals prefer one side
    for (const p of ps) { score += 0.5 * ((p[1] - c[1]) ** 2); segs.push([p, c]); }
  }
  for (const [a, b] of edges) if (a >= E && b >= E && a !== b && cen.has(a) && cen.has(b)) segs.push([cen.get(a), cen.get(b)]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (crosses(segs[i][0], segs[i][1], segs[j][0], segs[j][1])) score += 1;
  return score;
}
function crosses(p, q, r, s) {
  const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const near = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
  if (near(p, r) || near(p, s) || near(q, r) || near(q, s)) return false;
  const d1 = d(p, q, r), d2 = d(p, q, s), d3 = d(r, s, p), d4 = d(r, s, q);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/* ---------------- drawing a diagram ----------------
   Components without external points (vacuum bubbles) get a fixed template: one vertex, a path,
   or a triangle, set in a row. Components with external points get a small force layout in which
   the external points may slide up and down their own side. Self-loops point into free space. */
const LOOP_R = 8.5;
function graphInfo(edges, n, E) {
  const V = E + n, R = LOOP_R;
  const loopsAt = new Array(V).fill(0), adj = new Map();
  for (const [a, b] of edges) { if (a === b) loopsAt[a]++; else { const key = a * 64 + b; adj.set(key, (adj.get(key) || 0) + 1); } }
  const pairs = [...adj].map(([key, m]) => [Math.floor(key / 64), key % 64, m]);
  const nbrs = [...Array(V)].map(() => []);
  for (const [a, b, m] of pairs) { nbrs[a].push([b, m]); nbrs[b].push([a, m]); }
  const par = [...Array(V).keys()];
  const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (const [a, b] of edges) par[find(a)] = find(b);
  const extRoots = new Set(); for (let i = 0; i < E; i++) extRoots.add(find(i));
  const vac = [];
  for (let v = E; v < V; v++) { const r = find(v); if (extRoots.has(r)) continue; let c = vac.find((g) => g.r === r); if (!c) vac.push((c = { r, vs: [] })); c.vs.push(v); }
  const extInternal = []; for (let v = E; v < V; v++) if (extRoots.has(find(v))) extInternal.push(v);
  // vacuum bubbles get templates: one vertex, a pair, a path of three, or a triangle
  const boxes = vac.map((g) => {
    const vs = g.vs, k = vs.length;
    const P = [];
    if (k === 1) P.push([0, 0]);
    else if (k === 2) { const m = (nbrs[vs[0]].find(([u]) => u === vs[1]) || [0, 1])[1]; const d = m >= 3 ? 34 : 26; P.push([-d / 2, 0], [d / 2, 0]); }
    else {
      const adjv = (a, b) => nbrs[a].some(([u]) => u === b);
      if (adjv(vs[0], vs[1]) && adjv(vs[1], vs[2]) && adjv(vs[0], vs[2])) {
        const lp = vs.find((v) => loopsAt[v]);
        if (lp != null) { vs.splice(0, 3, lp, ...vs.filter((v) => v !== lp)); }
        const s = vs.some((v) => loopsAt[v]) ? 30 : 38;
        P.push([0, -s * 0.5], [-s * 0.55, s * 0.42], [s * 0.55, s * 0.42]);
      } else {                         // a path: the vertex adjacent to both others goes in the middle
        const mid = vs.find((v) => vs.every((u) => u === v || adjv(u, v)));
        const ends = vs.filter((v) => v !== mid);
        vs.splice(0, 3, ends[0], mid, ends[1]);
        P.push([-28, 0], [0, 0], [28, 0]);
      }
    }
    // loops point away from the vertex's neighbours (a lone figure-eight opens left and right)
    const ang = new Map();
    vs.forEach((v, i) => {
      if (!loopsAt[v]) return;
      if (loopsAt[v] === 2) { ang.set(v, [Math.PI, 0]); return; }
      let sx = 0, sy = 0;
      for (const [u, m] of nbrs[v]) { const j = vs.indexOf(u), dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], d = Math.hypot(dx, dy) || 1; sx += (m * dx) / d; sy += (m * dy) / d; }
      ang.set(v, [Math.hypot(sx, sy) < 0.3 ? -Math.PI / 2 : Math.atan2(-sy, -sx)]);
    });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    vs.forEach((v, i) => {
      const [x, y] = P[i];
      x0 = Math.min(x0, x - 4); x1 = Math.max(x1, x + 4); y0 = Math.min(y0, y - 4); y1 = Math.max(y1, y + 4);
      for (const a of ang.get(v) || []) { const cx = x + R * Math.cos(a), cy = y + R * Math.sin(a); x0 = Math.min(x0, cx - R - 1); x1 = Math.max(x1, cx + R + 1); y0 = Math.min(y0, cy - R - 1); y1 = Math.max(y1, cy + R + 1); }
    });
    return { vs, P, ang, w: x1 - x0, h: y1 - y0, x0, y0, y1 };
  });
  return { V, R, loopsAt, pairs, nbrs, find, extRoots, extInternal, boxes };
}
// height a diagram needs: room for the external points and what hangs off them, plus a strip of bubbles
function diagramHeight(edges, n, E) {
  const G = graphInfo(edges, n, E);
  const vacH = G.boxes.length ? Math.max(...G.boxes.map((b) => b.h)) + 8 : 0;
  if (!E) return Math.max(62, vacH + 22);
  const ni = G.extInternal.length;
  const content = E === 2 ? [0, 40, 52, 64][ni] : 18 * ((E >> 1) - 1) + [0, 22, 36, 46][ni];
  return 26 + content + vacH;
}
function layoutDiagram(edges, n, E, W, H) {
  const mx = 18, cx = W / 2;
  const { V, R, loopsAt, pairs, nbrs, find, extRoots, extInternal, boxes } = graphInfo(edges, n, E);
  const X = new Float64Array(V), Y = new Float64Array(V);
  const vacH = E && boxes.length ? Math.max(...boxes.map((b) => b.h)) + 8 : 0;   // a strip along the bottom
  const top = 13, bot = H - 13 - vacH;
  if (boxes.length) {
    const gap = 14, total = boxes.reduce((s, b) => s + b.w, 0) + gap * (boxes.length - 1);
    let x = cx - total / 2;
    const yc = E ? H - vacH / 2 - 5 : H / 2;
    for (const b of boxes) { b.vs.forEach((v, i) => { X[v] = x - b.x0 + b.P[i][0]; Y[v] = yc - (b.y0 + b.y1) / 2 + b.P[i][1]; }); x += b.w + gap; }
  }

  // ---- components with external points: force layout ----
  const slotY = (i) => { const s = extSlot(i, E); return s.of === 1 ? (top + bot) / 2 : top + ((bot - top) * s.k) / (s.of - 1); };
  for (let i = 0; i < E; i++) { X[i] = extSlot(i, E).side ? W - mx : mx; Y[i] = slotY(i); }
  if (extInternal.length) {
    const ph = []; for (const v of extInternal) for (let j = 0; j < loopsAt[v]; j++) ph.push(v);
    const M = V + ph.length, cy = (top + bot) / 2;
    const extOf = (v) => nbrs[v].filter(([u]) => u < E).map(([u]) => u);
    const run = (variant) => {
      const x = new Float64Array(M), y = new Float64Array(M);
      for (let i = 0; i < E; i++) { x[i] = X[i]; y[i] = Y[i]; }
      const flip = variant & 1 ? 1 : -1, jig = TS.rng(97 + variant * 31);
      const jit = () => (variant >= 4 ? (jig() - 0.5) * 30 : 0);
      extInternal.forEach((v, idx) => {
        const es = extOf(v);
        if (es.length) {
          const mxx = es.reduce((s, i) => s + x[i], 0) / es.length, myy = es.reduce((s, i) => s + y[i], 0) / es.length;
          x[v] = cx + (mxx - cx) * 0.45 + (idx - (extInternal.length - 1) / 2) * 4 + jit(); y[v] = myy + jit() * 0.5;
        } else { x[v] = cx + (idx - (extInternal.length - 1) / 2) * 18 * (variant & 2 ? -1 : 1) + jit(); y[v] = cy + flip * 22 + jit() * 0.5; }
      });
      ph.forEach((v, k) => { const a = variant >= 4 ? jig() * 2 * Math.PI : flip * (variant & 2 ? -1 : 1) * Math.PI / 2; x[V + k] = x[v] + R * Math.cos(a); y[V + k] = y[v] + R * Math.sin(a); });
      const fx = new Float64Array(M), fy = new Float64Array(M);
      const iters = 360;
      for (let it = 0; it < iters; it++) {
        const temp = 3.5 * (1 - it / iters) + 0.15;
        fx.fill(0); fy.fill(0);
        for (const [a, b, m] of pairs) {
          if (b < E || (a >= E && !extRoots.has(find(a)))) continue;  // free lines and bubbles do not move
          const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.max(0.5, Math.hypot(dx, dy));
          const L = a < E ? 28 : 22 + 8 * m, f = 0.09 * (d - L);
          fx[a] += (dx / d) * f; fy[a] += (dy / d) * f; fx[b] -= (dx / d) * f; fy[b] -= (dy / d) * f;
        }
        ph.forEach((v, k) => {
          const p = V + k, dx = x[p] - x[v], dy = y[p] - y[v], d = Math.max(0.5, Math.hypot(dx, dy)), f = 0.35 * (d - R - 1);
          fx[p] -= (dx / d) * f; fy[p] -= (dy / d) * f; fx[v] += (dx / d) * f * 0.3; fy[v] += (dy / d) * f * 0.3;
        });
        const nodes = [...extInternal, ...ph.map((_, k) => V + k)];
        const all = [...Array(E).keys(), ...nodes, ...boxes.flatMap((b) => b.vs)];
        for (const i of nodes) for (const j of all) {
          if (j === i || (nodes.includes(j) && j < i)) continue;
          if ((i >= V && ph[i - V] === j) || (j >= V && ph[j - V] === i)) continue;   // a loop and its own vertex
          let dx = x[i] - (j < V ? (j < E || extRoots.has(find(j)) ? x[j] : X[j]) : x[j]), dy = y[i] - (j < V ? (j < E || extRoots.has(find(j)) ? y[j] : Y[j]) : y[j]);
          let d2 = dx * dx + dy * dy;
          if (d2 < 0.25) { dx = 0.3 * (i - j || 1); dy = 0.4; d2 = dx * dx + dy * dy; }
          const d = Math.sqrt(d2), isPh = i >= V || j >= V, kr = (j < E ? 250 : isPh ? 420 : 650) * (i >= V && j >= V ? 1.2 : 1);
          if (d > 70) continue;
          const f = Math.min(6, kr / d2);
          fx[i] += (dx / d) * f; fy[i] += (dy / d) * f;
          if (nodes.includes(j)) { fx[j] -= (dx / d) * f; fy[j] -= (dy / d) * f; }
          else if (j < E) fy[j] -= (dy / d) * f * 0.5;
        }
        // keep vertices and loops off lines they do not touch
        for (const i of nodes) {
          const owner = i >= V ? ph[i - V] : i;
          for (const [a, b] of pairs) {
            if (a === owner || b === owner || (a >= E && !extRoots.has(find(a)))) continue;
            const ax = x[a], ay = y[a], ex = x[b] - ax, ey = y[b] - ay, L2 = ex * ex + ey * ey || 1;
            const t = Math.max(0, Math.min(1, ((x[i] - ax) * ex + (y[i] - ay) * ey) / L2));
            let dx = x[i] - (ax + t * ex), dy = y[i] - (ay + t * ey), d = Math.hypot(dx, dy);
            const want = i >= V ? R + 3 : 9;
            if (d < want) { if (d < 0.01) { dx = -ey; dy = ex; d = Math.hypot(dx, dy) || 1; } const f = Math.min(4, 0.5 * (want - d)); fx[i] += (dx / d) * f; fy[i] += (dy / d) * f; }
          }
        }
        for (const v of extInternal) { fx[v] += (cx - x[v]) * 0.008; fy[v] += (cy - y[v]) * 0.01; }
        for (let i = 0; i < M; i++) {
          if (i < E) {                                       // external points slide along their side
            fy[i] += (Y[i] - y[i]) * 0.03;
            y[i] += Math.max(-temp, Math.min(temp, fy[i]));
            continue;
          }
          if (i < V && !extRoots.has(find(i))) continue;
          const d = Math.hypot(fx[i], fy[i]);
          if (d > 0) { const s = Math.min(d, temp) / d; x[i] += fx[i] * s; y[i] += fy[i] * s; }
          const pad = i >= V ? R + 2 : 6;
          x[i] = Math.min(W - mx - 10, Math.max(mx + 10, x[i]));
          y[i] = Math.min(bot + 6 - pad, Math.max(top - 6 + pad, y[i]));
        }
        for (const side of [0, 1]) {                          // keep each column in order, evenly clear
          const col = [...Array(E).keys()].filter((i) => extSlot(i, E).side === side);
          const gap = Math.min(18, (bot - top) / Math.max(1, col.length - 1));
          for (let q = 0; q < col.length; q++) { const i = col[q]; y[i] = Math.max(top, Math.min(bot, y[i])); if (q) y[i] = Math.max(y[i], y[col[q - 1]] + gap); }
          for (let q = col.length - 1; q >= 0; q--) { const i = col[q]; if (y[i] > bot) y[i] = bot; if (q < col.length - 1) y[i] = Math.min(y[i], y[col[q + 1]] - gap); }
        }
      }
      // score: crossings, crowding, loops over lines
      let bad = 0;
      const P = (i) => (i < V && i >= E && !extRoots.has(find(i)) ? [X[i], Y[i]] : [x[i], y[i]]);
      const segs = pairs.map(([a, b]) => [P(a), P(b), a, b]);
      for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (crosses(segs[i][0], segs[i][1], segs[j][0], segs[j][1])) bad += 8;
      const nodes = [...extInternal, ...ph.map((_, k) => V + k)];
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j], d = Math.hypot(x[a] - x[b], y[a] - y[b]); const want = a >= V && b >= V ? 2 * R + 3 : a >= V || b >= V ? R + 5 : 20; if (d < want) bad += want - d; }
      ph.forEach((v, k) => { for (const [[ax, ay], [bx, by], a, b] of segs) { if (a === v || b === v) continue; const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x[V + k] - ax) * ex + (y[V + k] - ay) * ey) / L2)), d = Math.hypot(ax + t * ex - x[V + k], ay + t * ey - y[V + k]); if (d < R + 2) bad += (R + 2 - d) * 1.5; } });
      for (let i = 0; i < E; i++) bad += Math.abs(y[i] - Y[i]) * 0.02;
      return { x, y, bad };
    };
    let best = null;
    for (let variant = 0; variant < 8; variant++) { const r = run(variant); if (!best || r.bad < best.bad - 1e-6) best = r; if (best.bad < 0.5) break; }
    for (let i = 0; i < E; i++) Y[i] = best.y[i];
    for (const v of extInternal) { X[v] = best.x[v]; Y[v] = best.y[v]; }
    var phPos = ph.map((v, k) => [v, best.x[V + k], best.y[V + k]]);
  }
  // ---- loop directions ----
  const loops = [];
  for (const b of boxes) for (const [v, as] of b.ang) for (const a of as) loops.push([v, a]);
  if (typeof phPos !== "undefined") for (const [v, px, py] of phPos) loops.push([v, Math.atan2(py - Y[v], px - X[v])]);
  return { X, Y, R, pairs, loops, V };
}

const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
function drawDiagram(edges, n, E, label, H) {
  const W = 150;
  H = H || diagramHeight(edges, n, E);
  const { X, Y, R, pairs, loops, V } = layoutDiagram(edges, n, E, W, H);
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label, width: "100%" });
  svg.style.display = "block";
  const g = svgEl("g", { fill: "none", "stroke-width": "1.6", "stroke-linecap": "round", style: "stroke: var(--ink)" });
  svg.append(g);
  for (const [a, b, m] of pairs) {
    const dx = X[b] - X[a], dy = Y[b] - Y[a], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    if (a < E && b < E && extSlot(a, E).side === extSlot(b, E).side) {
      // a free line between two points on one side bulges into the page
      const s = extSlot(a, E).side ? -1 : 1, bul = Math.min(22, 0.3 * d + 7);
      g.append(svgEl("path", { d: `M${X[a]},${Y[a]} Q${(X[a] + X[b]) / 2 + s * bul * 2},${(Y[a] + Y[b]) / 2} ${X[b]},${Y[b]}` }));
      continue;
    }
    const spread = Math.min(15, (m === 2 ? 0.21 : 0.3) * d);   // largest bulge of a multiple line
    for (let i = 0; i < m; i++) {
      const o = m === 1 ? 0 : ((2 * i - (m - 1)) / (m - 1)) * spread * 2;   // control offset = 2 × bulge
      if (Math.abs(o) < 1e-6) g.append(svgEl("path", { d: `M${X[a]},${Y[a]} L${X[b]},${Y[b]}` }));
      else g.append(svgEl("path", { d: `M${X[a]},${Y[a]} Q${(X[a] + X[b]) / 2 + nx * o},${(Y[a] + Y[b]) / 2 + ny * o} ${X[b]},${Y[b]}` }));
    }
  }
  for (const [v, ang] of loops) g.append(svgEl("circle", { cx: X[v] + R * Math.cos(ang), cy: Y[v] + R * Math.sin(ang), r: R }));
  const dots = svgEl("g", {});
  svg.append(dots);
  for (let v = E; v < V; v++) dots.append(svgEl("circle", { cx: X[v], cy: Y[v], r: 3.3, style: "fill: var(--ink)" }));
  const t = svgEl("g", { "font-size": "10.5", style: "font-family: var(--f-ui); fill: var(--ink-2)" });
  svg.append(t);
  for (let i = 0; i < E; i++) {
    dots.append(svgEl("circle", { cx: X[i], cy: Y[i], r: 2.7, "stroke-width": "1.4", style: "fill: var(--panel); stroke: var(--ink)" }));
    const s = extSlot(i, E);
    const tx = svgEl("text", { x: s.side ? X[i] + 5 : X[i] - 5, y: Y[i] + 3.6, "text-anchor": s.side ? "start" : "end" });
    tx.textContent = "x" + sub(i + 1);
    t.append(tx);
  }
  return svg;
}

/* ---------------- random contractions ---------------- */
function randomMatching(N, rnd) {
  const free = [...Array(N).keys()], pairs = [];
  while (free.length) {
    const a = free.shift();                              // lowest unpaired leg …
    const b = free.splice(Math.floor(rnd() * free.length), 1)[0];  // … with a uniformly random partner
    pairs.push([a, b]);
  }
  return pairs;  // every perfect matching has probability 1/(N−1)!!
}
function classOfMatching(A, pairs) {
  const cs = pairs.map(([a, b]) => { const u = A.owner[a], v = A.owner[b]; return u <= v ? u * A.V + v : v * A.V + u; }).sort((x, y) => x - y);
  return A.labToClass.get(String.fromCharCode.apply(null, cs));
}

/* Leg geometry for the contraction picture. */
function legGeometry(n, E, w, h) {
  const legs = [], nodes = [];
  const mx = 34, top = h * 0.14, bot = h * 0.86;
  for (let i = 0; i < E; i++) {
    const s = extSlot(i, E);
    const x = s.side ? w - mx : mx, y = s.of === 1 ? h / 2 : top + ((bot - top) * s.k) / (s.of - 1);
    const dx = s.side ? -1 : 1;
    nodes.push({ x, y, ext: true, label: "x" + sub(i + 1), side: s.side });
    legs.push({ node: i, x, y, dx, dy: 0, tx: x + dx * 13, ty: y });
  }
  const span = Math.min(w * 0.18, h * 0.45);
  const centres = n === 1 ? [[0.5, 0.5]] : n === 2 ? [[0.5 - span / w, 0.5], [0.5 + span / w, 0.5]] : n === 3 ? [[0.5, 0.26], [0.5 - (span * 0.95) / w, 0.74], [0.5 + (span * 0.95) / w, 0.74]] : [];
  const st = Math.max(12, Math.min(22, h * 0.075));
  centres.forEach(([fx, fy], v) => {
    const x = fx * w, y = fy * h;
    nodes.push({ x, y, ext: false, label: "y" + sub(v + 1) });
    for (let q = 0; q < 4; q++) {
      const ang = -Math.PI * 3 / 4 + (q * Math.PI) / 2;   // the four legs of the vertex, an X
      const dx = Math.cos(ang), dy = Math.sin(ang);
      legs.push({ node: E + v, x, y, dx, dy, tx: x + dx * st, ty: y + dy * st });
    }
  });
  return { legs, nodes };
}
function curveFor(G, a, b) {
  const A = G.legs[a], B = G.legs[b];
  const d = Math.hypot(B.tx - A.tx, B.ty - A.ty);
  if (A.node === B.node) {
    // two legs of one vertex close into a loop that swings out between them
    let bx = A.dx + B.dx, by = A.dy + B.dy, bl = Math.hypot(bx, by);
    if (bl < 1e-6) { bx = -A.dy; by = A.dx; bl = 1; }
    bx /= bl; by /= bl;
    const L = 24;
    const ux = A.dx + bx, uy = A.dy + by, ul = Math.hypot(ux, uy), vx = B.dx + bx, vy = B.dy + by, vl = Math.hypot(vx, vy);
    return [A.tx, A.ty, A.tx + (ux / ul) * L, A.ty + (uy / ul) * L, B.tx + (vx / vl) * L, B.ty + (vy / vl) * L, B.tx, B.ty];
  }
  const c = Math.min(0.28 * d + 8, 44);
  return [A.tx, A.ty, A.tx + A.dx * c, A.ty + A.dy * c, B.tx + B.dx * c, B.ty + B.dy * c, B.tx, B.ty];
}
// the part of a cubic Bézier between parameters t0 and t1 (de Casteljau)
function cubicPart(c, t0, t1) {
  const split = (p, t) => {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = p;
    const ax = x0 + (x1 - x0) * t, ay = y0 + (y1 - y0) * t, bx = x1 + (x2 - x1) * t, by = y1 + (y2 - y1) * t, cx = x2 + (x3 - x2) * t, cy = y2 + (y3 - y2) * t;
    const dx = ax + (bx - ax) * t, dy = ay + (by - ay) * t, ex = bx + (cx - bx) * t, ey = by + (cy - by) * t;
    const fx = dx + (ex - dx) * t, fy = dy + (ey - dy) * t;
    return [[x0, y0, ax, ay, dx, dy, fx, fy], [fx, fy, ex, ey, cx, cy, x3, y3]];
  };
  const right = split(c, t0)[1];
  return split(right, t0 >= 1 ? 1 : (t1 - t0) / (1 - t0))[0];
}

TS.sim("wick", {
  title: "Wick contractions become Feynman diagrams",
  hint: "Run pairs legs at random; the gallery sorts all pairings",
  mount(root, opts, k) {
    const lock = new Set(opts.lock || []);
    const allowed = (n, E) => 4 * n + E <= MAX_LEGS && 4 * n + E > 0;
    let n = Math.max(0, Math.min(3, Math.round(opts.vertices == null ? 2 : +opts.vertices || 0)));
    let E = [0, 2, 4, 6, 8].includes(+opts.external) ? +opts.external : 2;
    while (!allowed(n, E)) E = 4 * n + E <= 0 ? 2 : E - 2;

    const ui = k.card();
    const top = k.h("div", { style: { display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 290px), 1fr))" } });
    const leftCol = k.h("div"), rightCol = k.h("div");
    top.append(leftCol, rightCol);
    const galleryHead = k.h("div", { class: "wick-note" });
    const gallery = k.h("div", { class: "wick-gallery" });
    ui.stage.append(top, galleryHead, gallery);
    const HT = (w) => Math.max(210, Math.min(290, Math.round(w * 0.58)));
    const cvC = k.canvas(leftCol, { height: HT });
    const cvT = k.canvas(rightCol, { height: HT });
    const PT = k.plot(cvT, { x: [0.5, 3.5], y: [0, 1], xlabel: "diagram", ylabel: "fraction of contractions", pad: { r: 12 } });

    const ctlN = lock.has("vertices") ? null : k.select(ui.controls, { label: "vertices n", options: [0, 1, 2, 3].map((v) => ({ value: String(v), label: String(v) })), value: String(n) });
    const ctlE = lock.has("external") ? null : k.select(ui.controls, { label: "external points E", options: [0, 2, 4, 6, 8].map((v) => ({ value: String(v), label: String(v) })), value: String(E) });
    const ctlF = k.select(ui.controls, { label: "show", options: [{ value: "all", label: "all diagrams" }, { value: "conn", label: "connected" }, { value: "1pi", label: "1PI" }], value: ["all", "conn", "1pi"].includes(opts.filter) ? opts.filter : "all" });
    const ctlG = k.select(ui.controls, { label: "list", options: [{ value: "each", label: "every labelling" }, { value: "shape", label: "shapes" }], value: "each" });
    const rnd = TS.rng(20261205);
    let A = null, tally = null, sampled = 0, cur = null, last = -1, single = false, pref = null;   // pref: the reader's own choice of listing
    const ro = k.readout(ui.readout);

    const grouped = () => ctlG.value === "shape";
    const items = () => (grouped() ? A.shapes : A.classes);
    const shown = (it) => ctlF.value === "all" || (ctlF.value === "conn" ? it.connected : it.onePI);
    const itemOf = (ci) => (grouped() ? A.classes[ci].shapeIndex : ci);
    const syncOptions = () => { if (ctlE) for (const o of ctlE.input.options) o.disabled = !allowed(n, +o.value); };

    function rebuild() {
      A = analyse(n, E);
      const many = A.classes.length > LIST_MAX;
      ctlG.input.options[0].disabled = many;
      // with no vertices every pairing is its own diagram, and seeing them all is the point
      ctlG.set(many ? "shape" : pref || (n > 0 && A.classes.length > 16 ? "shape" : "each"), true);
      ui.head.querySelector(".sim-title").textContent = n ? "Wick contractions become Feynman diagrams" : "Wick's theorem: every pairing of the points";
      ui.head.querySelector(".sim-hint").textContent = n ? "Run pairs legs at random; the gallery sorts all pairings" : "Run pairs the points at random";
      tally = new Float64Array(A.classes.length);
      sampled = 0;
      preview();
      buildGallery();
      drawAll();
    }

    let cards = [];
    function buildGallery() {
      gallery.textContent = "";
      cards = [];
      const list = items(), f = ctlF.value, vis = list.filter(shown);
      const nConn = list.filter((x) => x.connected).length, n1 = list.filter((x) => x.onePI).length;
      const what = grouped() ? `${list.length} shape${list.length === 1 ? "" : "s"} (${A.classes.length} labelled classes)` : `${list.length} ${n ? "class" + (list.length === 1 ? "" : "es") : "pairing" + (list.length === 1 ? "" : "s")}`;
      galleryHead.textContent = n
        ? `${what}, ${nConn} connected, ${n1} 1PI. Under each diagram: its symmetry factor S and how many of the ${A.total.toLocaleString("en")} contractions draw it.` + (f === "1pi" ? " 1PI means the diagram, external legs cut off, stays connected when any one internal line is cut." : "")
        : `${what}: with no vertices, Wick's theorem pairs the ${E} points in every possible way, each pairing once.`;
      if (!vis.length) {
        gallery.append(k.h("div", { class: "wick-none" },
          f === "1pi" && n === 0 ? "No 1PI diagrams without vertices: cut the legs off a bare line and nothing is left." : f === "1pi" ? "None of these diagrams is 1PI." : "No connected diagrams here: these points can only be joined in separate pieces."));
        return;
      }
      const H = Math.max(...vis.map((it) => diagramHeight(it.edges, n, E)));
      for (const it of vis) {
        const card = k.h("div", { class: "wick-item" });
        card.append(k.h("div", { class: "wick-top" }, k.h("span", { class: "wick-n", text: String(it.index + 1) }), n ? k.h("span", { text: `${it.loops} loop${it.loops === 1 ? "" : "s"}` }) : null));
        card.append(drawDiagram(it.edges, n, E, n ? `diagram ${it.index + 1}, symmetry factor ${it.S}` : `pairing ${it.index + 1}`, H));
        const count = grouped() ? it.per : it.count;
        if (n) card.append(k.h("div", { class: "wick-s" }, k.h("i", { text: "S" }), ` = ${it.S}`));
        card.append(k.h("div", { style: { fontVariantNumeric: "tabular-nums" }, text: grouped() && it.labellings > 1 ? `${count.toLocaleString("en")} contractions each, ×${it.labellings} labellings` : `${count.toLocaleString("en")} of ${A.total.toLocaleString("en")} contractions` }));
        if (n) {
          const tags = [it.connected ? "connected" : "disconnected"];
          if (it.onePI) tags.push("1PI");
          if (it.vacuum && E) tags.push(it.vacuum === 1 ? "bubble" : `${it.vacuum} bubbles`);
          card.append(k.h("div", { class: "wick-tags", text: tags.join(", ") }));
        }
        cards[it.index] = card;
        gallery.append(card);
      }
      highlight();
    }
    function highlight() {
      cards.forEach((c, i) => { if (c) c.classList.toggle("on", i === last); });
    }

    // ---- one contraction at a time: each pair snaps shut in turn ----
    const PAIR_T = 0.17, HOLD = 0.9;
    const duration = () => cur.pairs.length * PAIR_T;
    function preview() {                       // a finished contraction to look at; not counted
      const pairs = randomMatching(A.N, rnd);
      cur = { pairs, ci: classOfMatching(A, pairs), t: 0, counted: true };
      cur.t = duration();
      last = itemOf(cur.ci);
    }
    function newContraction() {
      const pairs = randomMatching(A.N, rnd);
      cur = { pairs, ci: classOfMatching(A, pairs), t: 0, counted: false };
    }
    function record() {
      cur.counted = true;
      tally[cur.ci]++; sampled++;
      last = itemOf(cur.ci);
      highlight();
    }
    const loop = k.loop((dt) => {
      if (fast.value && !single) {
        for (let r = 0; r < 25; r++) { const pairs = randomMatching(A.N, rnd), ci = classOfMatching(A, pairs); tally[ci]++; sampled++; cur = { pairs, ci, t: 0, counted: true }; cur.t = duration(); }
        if (last !== -1) { last = -1; highlight(); }
        drawAll();
        return;
      }
      cur.t += dt;
      if (cur.t >= duration() && !cur.counted) { record(); drawTally(); readouts(); }
      if (cur.t >= duration() + HOLD) { if (single) { single = false; loop.stop(); } else newContraction(); }
      drawContraction();
    }, { autoplay: true });
    k.playButton(ui.controls, loop);
    k.button(ui.controls, "Contract once", () => { single = true; newContraction(); if (!loop.running) loop.start(); });
    const fast = k.check(ui.controls, { label: "fast", value: false });
    k.button(ui.controls, "Reset tally", () => { tally.fill(0); sampled = 0; drawTally(); readouts(); });

    function drawContraction() {
      const c = k.colors(), ctx = cvC.ctx, w = cvC.width, h = cvC.height;
      ctx.save();
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, w, h);
      const G = legGeometry(n, E, w, h - 30);
      const font = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      const paired = new Uint8Array(A.N);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      cur.pairs.forEach(([a, b], i) => {
        const s = Math.max(0, Math.min(1, (cur.t - i * PAIR_T) / PAIR_T));
        if (s <= 0) return;
        const e = 1 - (1 - s) * (1 - s), cv = curveFor(G, a, b), active = s < 1;
        if (!active) paired[a] = paired[b] = 1;
        ctx.strokeStyle = active ? c.accent : c.ink; ctx.lineWidth = active ? 2.4 : 1.8;
        const p1 = cubicPart(cv, 0, e / 2), p2 = cubicPart(cv, 1 - e / 2, 1);
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]); ctx.bezierCurveTo(p1[2], p1[3], p1[4], p1[5], p1[6], p1[7]);
        ctx.moveTo(p2[0], p2[1]); ctx.bezierCurveTo(p2[2], p2[3], p2[4], p2[5], p2[6], p2[7]);
        ctx.stroke();
      });
      G.legs.forEach((L, i) => {
        ctx.strokeStyle = paired[i] ? c.ink : c.muted; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.tx, L.ty); ctx.stroke();
        if (!paired[i]) { ctx.fillStyle = c.muted; ctx.beginPath(); ctx.arc(L.tx, L.ty, 2.2, 0, 7); ctx.fill(); }
      });
      ctx.textBaseline = "middle";
      G.nodes.forEach((N) => {
        if (N.ext) {
          ctx.beginPath(); ctx.arc(N.x, N.y, 3.6, 0, 7); ctx.fillStyle = c.panel; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = c.ink; ctx.stroke();
          ctx.font = `13px ${font}`; ctx.fillStyle = c.ink2; ctx.textAlign = N.side ? "left" : "right"; ctx.fillText(N.label, N.x + (N.side ? 8 : -8), N.y);
        } else {
          ctx.beginPath(); ctx.arc(N.x, N.y, 4, 0, 7); ctx.fillStyle = c.ink; ctx.fill();
          ctx.font = `12px ${font}`; ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.fillText(N.label, N.x + 9, N.y + 1);
        }
      });
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      if (cur.t >= duration()) {
        const cl = A.classes[cur.ci], it = items()[itemOf(cur.ci)];
        const bits = [n ? `diagram ${it.index + 1}` : `pairing ${it.index + 1}`];
        if (n) { bits.push(`S = ${cl.S}`); bits.push(cl.connected ? "connected" : "disconnected"); if (cl.onePI) bits.push("1PI"); }
        if (!shown(it)) bits.push("(filtered out)");
        ctx.fillStyle = c.ink; ctx.font = `13.5px ${font}`;
        ctx.fillText(bits.join(", "), w / 2, h - 10);
      } else {
        ctx.fillStyle = c.muted; ctx.font = `13px ${font}`;
        ctx.fillText(`pair ${Math.min(cur.pairs.length, Math.floor(cur.t / PAIR_T) + 1)} of ${cur.pairs.length}: lowest free leg, random partner`, w / 2, h - 10);
      }
      ctx.restore();
    }
    function drawTally() {
      const c = k.colors(), list = items(), K = list.length, ctx = cvT.ctx;
      const obs = new Float64Array(K), exp = new Float64Array(K);
      for (let ci = 0; ci < A.classes.length; ci++) { const j = itemOf(ci); obs[j] += tally[ci]; exp[j] += A.classes[ci].count / A.total; }
      if (sampled) for (let j = 0; j < K; j++) obs[j] /= sampled;
      let ym = 0.05; for (let j = 0; j < K; j++) ym = Math.max(ym, exp[j], obs[j]);
      const step = K <= 16 ? 1 : K <= 40 ? 5 : 10;
      const xt = []; for (let j = 1; j <= K; j++) if (j === 1 || j % step === 0) xt.push(j);
      PT.set({ x: [0.4, K + 0.6], y: [0, ym * 1.15], xticks: xt, xfmt: (v) => String(v) }).clear().frame();
      const R = PT.rect, bw = Math.max(1.5, Math.min(26, (R.w / (K + 0.2)) * 0.62));
      PT.clip(() => {
        for (let j = 0; j < K; j++) {
          const x = PT.X(j + 1), y0 = PT.Y(0), y1 = PT.Y(obs[j]);
          ctx.globalAlpha = shown(list[j]) ? 0.85 : 0.3;
          ctx.fillStyle = j === last && !fast.value ? c.accent : c.series[0];
          if (sampled) ctx.fillRect(x - bw / 2, y1, bw, y0 - y1);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = c.ink; ctx.lineWidth = 2;
          const ye = Math.round(PT.Y(exp[j])) + 0.5;
          ctx.beginPath(); ctx.moveTo(x - bw / 2 - 2, ye); ctx.lineTo(x + bw / 2 + 2, ye); ctx.stroke();
        }
      });
      PT.text(R.r - 4, R.t + 10, sampled ? `${sampled.toLocaleString("en")} contraction${sampled === 1 ? "" : "s"}` : loop.running ? "sampling…" : "press Run to sample", { px: true, align: "right", color: c.ink2, size: 11 });
      k.key(ui.key, [
        { label: "observed fraction of random contractions", color: c.series[0], swatch: true },
        { label: "expected: count / (4n+E−1)!!", color: c.ink },
      ]);
    }
    function readouts() {
      const list = items();
      let num = 0;
      for (const cl of A.classes) if (shown(list[itemOf(cl.index)])) num += cl.count;
      ro.set("p", "Wick pairings $(4n+E-1)!!$ =", A.total.toLocaleString("en"));
      if (n) ro.set("w", "$\\sum 1/S$ over the diagrams shown =", `${frac(num, A.denom)} = ${(num / A.denom).toPrecision(4)}`);
      else ro.set("w", "pairings shown =", String(num));
      let tv = 0;
      if (sampled) {
        const obs = new Float64Array(list.length), exp = new Float64Array(list.length);
        for (const cl of A.classes) { const j = itemOf(cl.index); obs[j] += tally[cl.index] / sampled; exp[j] += cl.count / A.total; }
        for (let j = 0; j < list.length; j++) tv += Math.abs(obs[j] - exp[j]);
        tv /= 2;
      }
      ro.set("tv", "distance from expected $\\tfrac12\\sum|f-p|$ =", sampled ? tv.toFixed(3) : "—");
    }
    function drawAll() { drawContraction(); drawTally(); readouts(); }

    if (ctlN) ctlN.on((v) => { n = +v; if (!allowed(n, E)) { E = Math.max(0, Math.min(E, MAX_LEGS - 4 * n)); if (!allowed(n, E)) E = 2; if (ctlE) ctlE.set(String(E), true); } syncOptions(); rebuild(); });
    if (ctlE) ctlE.on((v) => { E = +v; syncOptions(); rebuild(); });
    ctlF.on(() => { buildGallery(); drawAll(); });
    ctlG.on((v) => { pref = v; last = cur ? itemOf(cur.ci) : -1; buildGallery(); drawAll(); });
    fast.on(() => { if (!fast.value && cur) { last = itemOf(cur.ci); highlight(); } drawAll(); });
    cvC.onResize = () => A && drawContraction();
    cvT.onResize = () => A && drawTally();
    k.onTheme(() => A && drawAll());
    syncOptions();
    rebuild();
  },
});

})();
