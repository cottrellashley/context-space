/* The front page: everything there is to study, on a chart with three axes. Across is scale, up is complexity, and time runs back into
   the page as a stack of sheets, each of them the whole chart as it was in an earlier age. Touching a thing goes in to its field: the
   sheet fills with the figures of that field and the plates under each.

   The drawings are in things.js and everything the chart says is in model.py. Two functions are used by the site:
     miniature(D, here, o)    the chart in miniature with one point marked, for "you are here"
     initStudies(root, o)     the front page itself */

/* The chart in miniature. `D` is the page's data and `here` a point of it, or nothing. `o.px` sets the size of the marks in pixels.
   Returns { el, fit, spot, destroy }: `spot` is where the mark is in the picture, as two fractions. */
function miniature(D, here, o = {}) {
  const NS = "http://www.w3.org/2000/svg", B = D.tall, N = D.sheets.length - 1, n = (v) => v.toFixed(2);
  const VW = 120, VH = 132, x0 = 8, y0 = 33, w = 106, h = 92, step = 3, lean = 0.031, vx = x0 + w * 0.97, vy = y0 - step / lean;
  const X = (x) => x0 + x / B.w * w, Y = (y) => y0 + y / B.h * h, back = (d) => { const s = 1 - lean * d; return [vx + (x0 - vx) * s, vy + (y0 - vy) * s, w * s, h * s]; };
  const svg = document.createElementNS(NS, "svg"), put = (tag, cls, attrs) => { const e = document.createElementNS(NS, tag); e.setAttribute("class", cls); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); return e; };
  svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false"); svg.setAttribute("class", "mg");
  for (let q = N; q > 0; q--) { const r = back(q); put("rect", "mg-sheet" + (q % 3 ? " fine" : ""), { x: n(r[0]), y: n(r[1]), width: n(r[2]), height: n(r[3]) }); }
  put("rect", "mg-page", { x: x0, y: y0, width: w, height: h });
  const m = B.mind, left = X(m[0]), right = X(m[0] + m[2]), foot = Y(m[1] + m[3]);
  put("path", "mg-mind", { d: `M${n(left)} ${n(Y(m[1]))}H${n(right)}V${n(foot)}L${n(X(B.from[0]))} ${n(Y(B.from[1]))}L${n(left)} ${n(foot)}Z` });
  const kind = { life: "life", mathematics: "maths", logic: "maths", physics: "matter", chemistry: "matter", earth: "matter" }, PX = Object.assign({ speck: 1.7, here: 2.6, halo: 6.6 }, o.px);
  const dots = Object.values(D.things).filter((t) => t.on[1] === 0).map((t) => put("circle", "mg-speck " + (kind[t.field] || "mind"), { cx: n(X(t.tall[0])), cy: n(Y(t.tall[1])) }));
  const far = back(N);
  put("path", "mg-axis", { d: `M${n(far[0])} ${n(far[1])}L${x0} ${y0}V${y0 + h}H${x0 + w}` });
  const p = here && D.points[here], at = p && [X(p.at[0]), Y(p.at[1])], halo = at && put("circle", "lc-halo", { cx: n(at[0]), cy: n(at[1]) }), dot = at && put("circle", "lc-n here", { cx: n(at[0]), cy: n(at[1]) });
  function fit() {
    const wide = svg.getBoundingClientRect().width;
    if (!wide) return;
    const u = VW / wide, k = Math.min(1.5, Math.max(1, wide / 130));
    for (const c of dots) c.setAttribute("r", n(PX.speck * k * u));
    if (dot) { dot.setAttribute("r", n(PX.here * k * u)); halo.setAttribute("r", n(PX.halo * k * u)); }
  }
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
  if (ro) ro.observe(svg);
  return { el: svg, fit, spot: at ? [at[0] / VW, at[1] / VH] : null, destroy: () => ro && ro.disconnect() };
}

let chartSeen = false;      // time runs from the Big Bang to today the first time the chart is opened, and not again

/* `root` is the shadow root the page is set in. The site gives in `o`:
     at       a field to open on (or one of the points that were addresses before, which open the field they belong to)
     brief    for a reader who has seen the opening: a second of it is enough
     landing  plates are on their way here from their list: no opening, so that they land on what is there today
     go(id)   opens a field, or the whole chart for null, by its address, so that the browser's own way back works
   Returns a function that stops everything it started. */
function initStudies(root, o) {
  "use strict";
  o = o || {};
  const $ = (q) => root.querySelector(q), box = $(".space"), store = $("#s-data");
  if (!box || !store) return () => {};
  const D = JSON.parse(store.textContent); D.fields.laws = Object.assign({ figures: [] }, D.fields[D.laws.in], D.laws, { figures: [], door: null });     // the laws are a page inside the page of physics
  const stage = $(".stage"), backC = $("canvas.back"), foreC = $("canvas.fore"), back = backC.getContext("2d"), fore = foreC.getContext("2d");
  const when = $(".when"), names = $(".names"), page = $(".field"), say = $(".say"), play = $(".play"), info = $(".info"), about = $(".about");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)"), LAST = D.sheets.length - 1, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const swift = (t) => 1 - Math.pow(1 - t, 3) * (1 + 3 * t), glide = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), settle = (t) => 1 - Math.pow(1 - t, 3);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), cap = (s) => s[0].toUpperCase() + s.slice(1);

  // ================================================================ the state, and how it moves
  // t: which sheet lies on top (0 today, LAST the Big Bang). Between two of them the older one is on its way to the top, and what changes
  // changes where it stands. z: how far in to a field. axes: how much of the three axes is drawn.
  const S = { t: 0, z: 0, axes: 1 }, runs = {}, bumps = new Map(), lifts = new Map();
  let at = null, out = false, reel = null, spring = null, roller = null, clock = 0, alive = true, frame = 0, before = 0, stale = true, hover = null, over = null, grip = null, resting = false, pinned = false;
  const age = () => clamp(Math.round(S.t), 0, LAST) || 0;       // the sheet that is on top, or nearest to it
  function run(k, to, ms, ease, then) {
    if (k === "t") spring = null;
    if (still.matches || !(ms > 0)) { delete runs[k]; S[k] = to; if (then) then(); } else runs[k] = { from: S[k], to, t: 0, ms, ease: ease || glide, then };
    wake();
  }
  const lifting = () => { for (const [id, v] of lifts) if (v !== (id === hover ? 1 : 0)) return true; return false; };
  const busy = () => { for (const k in runs) return true; return !!grip && grip.moved || !!reel || !!spring || !!roller || bumps.size > 0 || lifting(); };
  function advance(dt) {
    for (const k in runs) { const r = runs[k]; r.t += dt * 1000; if (r.t >= r.ms) { delete runs[k]; S[k] = r.to; if (r.then) r.then(); } else S[k] = lerp(r.from, r.to, r.ease(r.t / r.ms)); }
    // let go by a finger, the sheets settle as if they were on a spring. On the way out past the first or the last it is much stiffer
    if (spring) { const n = Math.ceil(dt * 240), h = dt / n; for (let i = 0; i < n; i++) { spring.v += (-150 * (S.t - spring.to) - (S.t < 0 && spring.v < 0 || S.t > LAST && spring.v > 0 ? 80 : 23) * spring.v) * h; S.t = clamp(S.t + spring.v * h, -0.4, LAST + 0.4); } if (Math.abs(S.t - spring.to) < 0.002 && Math.abs(spring.v) < 0.03) { S.t = spring.to; spring = null; } }
    // what is under a finger comes up a little to meet it
    for (const [id, v] of lifts) { const to = id === hover ? 1 : 0, u = v + (to - v) * (1 - Math.exp(-dt * 17)); if (Math.abs(to - u) > 0.012) lifts.set(id, u); else if (to) lifts.set(id, 1); else lifts.delete(id); }
    for (const [k, b] of bumps) { b.t += dt; if (b.t > 0.5) bumps.delete(k); }
    // time running forward by itself, a sheet at a time
    if (reel && !runs.t) {
      reel.rest -= dt;
      if (reel.rest <= 0) {
        const q = age();
        if (q === 0) { reel = null; speak(); } else { reel.rest = reel.hold; run("t", q - 1, reel.move, smooth); }
      }
    }
  }
  function point(id) { if (id === hover) return; hover = id; if (still.matches) lifts.clear(); if (id) lifts.set(id, still.matches ? 1 : lifts.get(id) || 0); redraw(); }
  const lift = (id) => lifts.get(id) || 0;
  const swell = (k) => { const b = bumps.get(k); return b && b.t > 0 ? 1 + 0.2 * Math.sin(Math.min(1, b.t / 0.42) * Math.PI) * (1 - b.t / 0.9) : 1; };

  // ================================================================ the leaf beside the chart
  // What it speaks of: a plate that was chosen, the field the reader is in, the field under the pointer, an age, or where to begin
  let seen = null, chosen = null, came = null, dwell = 0, passing = 0;
  const homes = new Map(Object.entries(D.fields).flatMap(([k, F]) => F.figures.flatMap((f) => f.plates.map((p) => [p.id, { id: p.id, field: k, name: p.name, have: p.have, thing: f.draw[0] }]))));
  // the age the sheets are on their way to, or the one on top. On a long way there the leaf turns once, at the start, and not at every sheet
  const bound = () => (reel || grip ? age() : runs.t ? clamp(Math.round(runs.t.to), 0, LAST) : spring ? spring.to : age());
  const subject = () => (at && !out ? (chosen ? { kind: "plate", id: chosen, thing: homes.get(chosen).thing, field: at } : at === "laws" ? { kind: "laws" } : { kind: "inside", id: at, thing: came }) : seen && !reel ? { kind: "field", id: seen.field, thing: seen.thing } : bound() || reel ? { kind: "age", id: bound() } : { kind: "begin" });
  const aside = leafOf(box, D, o, {
    esc, cap, clamp, washed: (g) => washed(g), still: () => still.matches, wake: () => redraw(), about: (id) => homes.get(id),
    // the fields there were by an age, and which of them are new in it
    studied: (q) => [...(q <= LAST ? [{ id: "physics", fresh: q === LAST }] : []), ...Object.keys(D.fields).filter((k) => k !== "laws" && k !== "physics").map((k) => [k, D.names.filter((n) => n.field === k)]).filter(([, l]) => l.some((n) => on(n, q))).map(([k, l]) => ({ id: k, fresh: Math.max(...l.map((n) => n.on[0])) === q }))],
    today: () => travel(0), plate: (id) => choose(id), rate: (name) => LIVES[name] || 1, show: (w) => light(w),
  });
  // On the page of a field, the plates that the one on the leaf stands on and those that stand on it keep their ink, and the rest step back
  const related = (id) => { const p = o.plate && o.plate(id); return new Set(p ? [id, ...Object.keys(p.needs), ...p.opens] : homes.keys()); };
  // what is pointed at on the leaf, on the chart: a plate by the line under its name, a field by its drawings
  function light(w) { for (const a of page.querySelectorAll("a")) a.classList.toggle("near", !!w && !!w.plate && a.getAttribute("href") === "#plates--" + w.plate); if (!at && !grip) point(w && w.field ? w.field : seen ? seen.field : null); }
  // a plate is chosen on the page of its field, and on the leaf a plate of another field may be: then the chart goes there
  function choose(id) {
    if (id && !homes.has(id)) return;
    if (id && at !== homes.get(id).field && !(at === "laws" && D.laws.corners.some((a) => a.plate === id))) { const f = homes.get(id).field; enter(f); }
    chosen = id; const kin = id && related(id);
    for (const a of page.querySelectorAll("a")) { const p = a.getAttribute("href").slice(9); a.classList.toggle("now", p === id); a.classList.toggle("off", !!id && !kin.has(p)); }
    attend();
  }
  const attend = () => { clearTimeout(passing); if (L && L.leaf && !(reel && reel.opening)) aside.tell(subject()); };
  // The pointer has come to rest on something, or has left it. The leaf waits a moment before it turns to that, and longer before it
  // turns away, so that a hand can cross the chart to the leaf without losing what is on it
  function regard(next, wait) { clearTimeout(dwell); if (!L || !L.leaf) return; dwell = setTimeout(() => { if (!alive) return; seen = next; if (!next && !grip) point(null); attend(); }, wait); }

  // ================================================================ colour
  let I = null, washes = [];
  const rgb = (h) => { h = h.trim().replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&"); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const mix = (p, q, u) => { const a = rgb(p), b = rgb(q); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * clamp(u, 0, 1))).join(",")})`; };
  const faint = (p, a) => `rgba(${rgb(p).join(",")},${a})`;
  function readInks() {
    const cs = getComputedStyle(box), v = (n) => cs.getPropertyValue("--" + n).trim();
    I = { paper: v("paper"), ink: v("ink"), ink2: v("ink-2"), muted: v("muted"), rule: v("rule"), rule2: v("rule-2"), hi: v("hi"), mind: v("sx-mind-line"), maths: v("sx-math-line"), ochre: v("th-ochre-line"),
      tone: { matter: v("th-matter"), sea: v("th-sea"), warm: v("th-warm"), life: v("th-life"), mind: v("th-mind"), maths: v("th-maths"), mathsFlat: v("th-maths-flat"), ochre: v("th-ochre") },
      display: v("f-display"), ui: v("f-ui"), caps: v("f-caps") };
    const p = rgb(I.paper); I.dark = p[0] + p[1] + p[2] < 380; I.person = I.ink; I.geo = D.geo; I.screen = screen;
    box.classList.toggle("board", I.dark);
    plates.clear(); washes = []; box.style.setProperty("--edge", mix(I.ink, I.rule2, 0.42)); aside.redraw();
  }
  // a thing is drawn in ink first and coloured afterwards, as a plate was. These are the inks for one with its colour only part of the way on
  function washed(g) {
    const i = Math.round(smooth((g - 0.5) / 0.5) * 12);
    if (i > 11) return I;
    return washes[i] || (washes[i] = Object.assign({}, I, { tone: Object.fromEntries(Object.entries(I.tone).map(([k, v]) => [k, mix(I.paper, v, i / 12)])) }));
  }
  // what the phone shows is this page, running through time
  function screen(c, x, y, w, h, t) {
    const u = w / 100, b = y + h - 22 * u, wash = [["matter", 26, 12], ["matter", 46, 12], ["matter", 78, 12], ["life", 40, 34], ["life", 58, 34], ["sea", 78, 36], ["mind", 60, 57], ["mind", 78, 57], ["mind", 60, 78], ["mind", 78, 76]], n = (t % 8.5) * 2.6 - 0.8;
    c.fillStyle = I.paper; c.fillRect(x, y, w, h); c.strokeStyle = I.mind;
    c.lineWidth = Math.max(0.35, 1.6 * u); c.beginPath(); for (let q = 1; q < 8; q++) { c.moveTo(x + (14 + q * 4) * u, b - (100 + q * 5) * u); c.lineTo(x + 88 * u, b - (100 + q * 5) * u); } c.stroke();
    c.lineWidth = Math.max(0.5, 2.6 * u); c.strokeRect(x + 14 * u, b - 100 * u, 74 * u, 100 * u);
    if (n > 8) { c.fillStyle = I.tone.mind; c.fillRect(x + 19 * u, b - 95 * u, 28 * u, 30 * u); }
    wash.forEach(([t, px, py], i) => { const r = 5.4 * u * clamp(n - i, 0, 1); if (r <= 0) return; c.fillStyle = t === "matter" ? I.ink : t === "mind" ? I.mind : I.tone[t]; c.beginPath(); c.arc(x + px * u, b - py * u, r, 0, TAU); c.fill(); });
  }

  // ================================================================ the drawings: inked once, and printed many times
  // Most of them live, and are inked again so many times a second: what walks more often than what only sways. A stone does not, nor a temple.
  const LIVES = { pendulum: 30, cube: 30, particle: 30, chamber: 30, histories: 24, person: 24, crowd: 24, ant: 24, jellyfish: 24, dinosaur: 24, attractor: 24, eye: 24, book: 24, dna: 20, icosahedron: 20, trefoil: 20, molecule: 16, brain: 16, ship: 16, boat: 16, phone: 14, atom: 13, cell: 13, snowflake: 13, sun: 13, galaxy: 13, violin: 13, leaf: 13, earth: 11, earlierEarth: 11, oceanEarth: 11, youngEarth: 11, tree: 9, searchTree: 2 };
  // and two of them have something to do only now and then
  const RESTS = { particle: (t) => t % 6.2 > 1.4, book: (t) => t % 7.5 > 1.5 };
  const plates = new Map();
  function plateOf(name, s) {
    s = Math.max(4, Math.round(s * 4) / 4);
    const key = name + " " + s;
    let e = plates.get(key);
    if (!e) {
      const x = D.extents[name] || [-0.7, 0.7, -0.7, 0.7], pad = 2.5, l = Math.ceil(-x[0] * s + pad), r = Math.ceil(x[1] * s + pad), u = Math.ceil(-x[2] * s + pad), d = Math.ceil(x[3] * s + pad), cv = document.createElement("canvas");
      cv.width = Math.ceil((l + r) * L.dpr); cv.height = Math.ceil((u + d) * L.dpr);
      e = { name, s, l, u, w: cv.width / L.dpr, h: cv.height / L.dpr, cv, c: cv.getContext("2d"), t: -1 };
      plates.set(key, e);
      ink(e, clock);
    }
    return e;
  }
  function ink(e, t) {
    const c = e.c;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.cv.width, e.cv.height); c.setTransform(L.dpr, 0, 0, L.dpr, e.l * L.dpr, e.u * L.dpr);
    c.save(); things[e.name](c, e.s, 1.2 + t, I); c.restore(); e.t = t;
  }
  // a thing that is whole is printed, and one that is still coming is drawn on the page, stroke by stroke
  function put(c, p) {
    if (p.a <= 0.004 || p.g <= 0) return;
    c.save(); c.globalAlpha *= p.a;
    if (p.g >= 1) { const e = plateOf(p.name, p.base), k = p.s / e.s; c.drawImage(e.cv, p.x - e.l * k, p.y - e.u * k, e.w * k, e.h * k); }
    else { c.translate(p.x, p.y); things[p.name](c, p.s, 1.2 + clock, washed(p.g), p.g); }
    c.restore();
  }

  // ================================================================ where everything goes
  let L = null;
  function measure() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return false;
    // a tablet held upright has the chart of a wide page at its head and the leaf at its foot; on a desk the leaf lies beside the chart
    const stand = W >= 700 && H >= 860 && W <= H * 1.1, wide = stand || W >= 900 && W > H * 1.1, B = wide ? D.wide : D.tall, key = wide ? "wide" : "tall", u = stand ? clamp(W / 900, 0.8, 1.5) : wide ? clamp(Math.min(W / 1360, H / 768), 0.66, 1.75) : clamp(Math.min(W / 393, H / 687), 0.8, 2.1), px = (v, least = 0) => Math.max(least, v * u);
    const dpr = Math.min(3, window.devicePixelRatio || 1), strip = px(wide ? 13 : 12, 11), over = stand ? px(190) : wide ? px(260) : 0, x = px(stand ? 84 : wide ? 96 : 58, 50), top = px(wide ? 26 : 22), step = px(wide ? 15.5 : 14, 12.5), foot = px(wide ? 96 : 104, wide ? 76 : 92);
    const side = wide && !stand ? clamp(W * 0.215, 226, 420) : 0, w = stand ? W - x - LAST * 0.034 * over - px(26) : wide ? W - x - LAST * 0.034 * over - px(38) - side - px(30) : W - x - px(12);
    // the pile leans, and no further than leaves room on the edge of every sheet for what is written there
    const lean = D.sheets.reduce((m, h, q) => (q ? Math.min(m, (1 - (textWidth(h.what, font(strip, "italic")) + textWidth(h.when, font(strip)) + strip * 2.1) / w) / q) : m), wide ? 0.034 : 0.036);
    const lay = (step, lean, head) => { const y = top + step * LAST; return { x, y, w, h: stand ? px(34, 24) + w / D.wide.w * D.wide.h * 1.03 : H - foot - y, step, lean, head, vx: wide ? x + w + over : x + w * 0.94, vy: y - step / lean }; };
    const low = px(6, 5), chart = lay(step, lean, px(wide ? 34 : 26, 24)), field = wide ? lay(step, lean, px(46, 38)) : lay(low, lean * low / step, px(38, 34));
    const kx = chart.w / B.w, ky = (chart.h - chart.head) / B.h, k = Math.min(kx, ky);
    // how far up the chart anything had got to in each age
    const reach = D.sheets.map((_, q) => (q <= OPENS ? 0 : Math.max(0, Math.min(...Object.entries(D.things).filter(([, t]) => on(t, q)).map(([n, t]) => t[key][1] + (D.extents[n] || [0, 0, -0.5])[2] * t[key][2] * k / ky)) - 9)));
    if (!L || L.dpr !== dpr) plates.clear();
    const y1 = chart.y + chart.h, edge = px(26, 18), type = clamp((stand ? 15.2 : 16.2) * u, 14.5, stand ? 17 : 19), leaf = !wide ? null : stand ? { x: edge, y: y1 + px(84, 72), w: W - 2 * edge, h: H - y1 - px(84, 72) - edge * 0.85, type, across: true } : { x: x + w + px(13, 11), y: chart.y + px(12, 10), w: W - x - w - px(13, 11) - edge, h: H - chart.y - px(12, 10) - px(20, 16), type };
    L = { W, H, wide, stand, key, B, u, dpr, x, w, foot, side, chart, field, kx, ky, k, px, reach, leaf,
      name: clamp(B.type * k, wide ? 13 : 12, 27), small: clamp((wide ? 16 : 13) * Math.max(k, u * 0.94), 11.5, 24), title: px(wide ? 32 : 24, 21), gloss: px(wide ? 17 : 14, 12.5), date: px(wide ? 27 : 21, 15), strip };
    for (const c of [backC, foreC]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    box.classList.toggle("wide", wide); box.classList.toggle("stand", stand); aside.lay(leaf, dpr);
    box.style.setProperty("--x", x + "px"); box.style.setProperty("--foot", foot + "px"); box.style.setProperty("--u", u.toFixed(4)); box.style.setProperty("--w", w + "px"); box.style.setProperty("--side", side + "px"); box.style.setProperty("--top", chart.y + "px"); box.style.setProperty("--end", chart.x + w + (wide ? LAST * lean * over : 0) + "px"); box.style.setProperty("--base", y1 + "px");
    return true;
  }
  // the frame of the sheet on top, anywhere between the chart and the page of a field
  function ground() {
    const a = L.chart, b = L.field, z = S.z;
    if (z === 0) return a;
    const g = {}; for (const k in a) g[k] = lerp(a[k], b[k], z);
    g.vy = g.y - g.step / g.lean;
    return g;
  }
  // a sheet `d` sheets behind the one on top
  function sheetAt(d, g) { const s = 1 - g.lean * d; return { x: g.vx + (g.x - g.vx) * s, y: g.vy + (g.y - g.vy) * s, w: g.w * s, h: g.h * s, s }; }
  const X = (v) => L.x + v * L.kx, Y = (v, g) => g.y + g.head + v * ((g.h - g.head) / L.B.h);
  const on = (t, q) => q <= t.on[0] && q >= t.on[1];
  const font = (px, kind) => (kind === "caps" ? `400 ${px}px ${I.caps}` : kind === "display" ? `400 ${px}px ${I.display}` : kind === "italic" ? `italic 400 ${px}px ${I.ui}` : `400 ${px}px ${I.ui}`);
  const widths = new Map();
  function textWidth(s, f) { const k = f + s; if (!widths.has(k)) { if (widths.size > 4000) widths.clear(); back.font = f; widths.set(k, back.measureText(s).width); } return widths.get(k); }

  // ================================================================ what there is at a moment
  // A thing begins in the step that brings its first sheet to the top. What begins in the same step comes one after another, from the
  // simplest to the most organised, and what ends makes room before that. All of it follows from the moment alone, so a step can be taken
  // forward or back, or held half way by a finger, and nothing jumps.
  const IDEAS = new Set(["mathematics", "logic", "philosophy"]), OPENS = D.things.eye.on[0], part = (u, a, b) => clamp((u - a) / (b - a), 0, 1), share = 0.42;
  const turning = new Set(Object.keys(D.things).filter((k) => { const T = D.things[k]; return T.on[1] > 0 && Object.values(D.things).some((o) => o.on[0] === T.on[1] - 1 && String(o.tall) === String(T.tall)); }));      // the Earth, which stays where it is and shows another face
  const starts = new Map();
  for (let q = 0; q < LAST; q++) {
    const come = Object.keys(D.things).filter((k) => D.things[k].on[0] === q).sort((a, b) => D.things[b].tall[1] - D.things[a].tall[1]), go = Object.keys(D.things).some((k) => D.things[k].on[1] === q + 1 && !turning.has(k)), a = q === OPENS ? 0.22 : go ? 0.27 : 0.06;
    come.forEach((k, i) => starts.set(k, q === OPENS && IDEAS.has(D.things[k].field) ? 1 - share : a + (1 - share - a) * (come.length > 1 ? i / (come.length - 1) : 0.4)));
  }
  function there(name, t) {
    const T = D.things[name], b = T.on[0] >= LAST ? (S.axes < 1 ? part(S.axes, 0.45, 1) : 1) : T.on[0] + 1 - t, e = T.on[1] - t;
    if (b <= 0 || e >= 1) return 0;
    const a = starts.get(name) || 0;
    return Math.min(b >= 1 ? 1 : T.on[0] >= LAST ? b : part(b, a, a + share), e <= 0 ? 1 : 1 - part(e, turning.has(name) ? 0.96 : 0, turning.has(name) ? 1 : 0.36));
  }
  const opened = (t) => smooth(part(OPENS + 1 - t, 0.42, 0.86));       // the frame of ideas, out of the first brain that could hold one
  // every drawing at a moment: its place, its height, how much of it there is (g) and how strongly it is printed (a)
  let figures = [];           // on the page of a field: where each figure stands
  function prints(t, g) {
    const out = [], z = S.z, inside = z > 0 && at, stand = new Map(inside ? figures.map((f) => [f.name, f]) : []), heart = inside && heartOf(at), m = opened(t);
    for (const name in D.things) {
      const T = D.things[name], h = there(name, t);
      if (h <= 0) continue;
      const p = T[L.key], base = p[2] * L.k; let x = X(p[0]), y = Y(p[1], g), s = base * (bumps.size ? swell(name) : 1) * (1 + 0.075 * lift(T.field));
      if (m < 1 && IDEAS.has(T.field)) { x = lerp(X(L.B.from[0]), x, m); y = lerp(Y(L.B.from[1], g), y, m); s *= m; }      // an idea comes with the frame it stands in
      if (!inside) { const p = { name, x, y, s, base, a: 1, g: h, field: T.field }; if (turning.has(name)) out.unshift(p); else out.push(p); continue; }      // the older face of the Earth lies under the newer
      const f = stand.get(name);
      if (f) { stand.delete(name); out.push({ name, x: lerp(x, f.x, z), y: lerp(y, f.y, z), s: lerp(s, f.s, z), base: z < 0.5 ? base : f.s, a: 1, g: h, field: at }); }
      else { const k = closer(z), a = 1 - smooth(z * 1.9); if (a > 0) out.push({ name, x: heart.x + (x - heart.x) * k, y: heart.y + (y - heart.y) * k, s: s * k, base, a, g: h, field: T.field, past: true }); }
    }
    let i = 0; for (const f of stand.values()) { const h = part(z, 0.3 + 0.05 * i, 0.92 + 0.02 * Math.min(4, i)); i++; if (h > 0) out.push({ name: f.name, x: f.x, y: f.y, s: f.s, base: f.s, a: 1, g: h, field: at }); }
    return out;
  }
  const closer = (z) => 1 + 0.9 * z;
  // the same going closer, for what is not a drawing. Whatever has gone past the edge of the page is not seen
  function zoomed(c, g) {
    if (!(S.z > 0) || !at) return;
    const h = heartOf(at), k = closer(S.z); within(c, g); c.translate(h.x, h.y); c.scale(k, k); c.translate(-h.x, -h.y);
  }
  const within = (c, g) => { c.beginPath(); c.rect(g.x, g.y + g.head, g.w, g.h - g.head); c.clip(); };
  const heartOf = (id) => { const T = Object.values(D.things).filter((t) => t.field === (D.fields[id].in || id) && t.on[1] === 0).map((t) => t[L.key]), n = T.length || 1; return { x: X(T.reduce((s, p) => s + p[0], 0) / n), y: Y(T.reduce((s, p) => s + p[1], 0) / n, L.chart) }; };
  function namesOn(t, g) {
    const o = [], m = opened(t), carry = (v, from, id) => (m < 1 && IDEAS.has(id) ? lerp(from, v, m) : v);
    for (const n of D.names) { const b = n.on[0] + 1 - t, e = n.on[1] - t, a = Math.min(b >= 1 ? 1 : part(b, n.on[0] === OPENS && IDEAS.has(n.field) ? 0.84 : 0.6, 1), e <= 0 ? 1 : 1 - part(e, 0, 0.3)); if (a > 0) o.push({ field: n.field, text: D.fields[n.field].name, x: carry(X(n[L.key][0]), X(L.B.from[0]), n.field), y: carry(Y(n[L.key][1], g), Y(L.B.from[1], g), n.field) + (1 - a) * 5, a, align: n[L.key][2] || "center" }); }
    return o;
  }

  // ================================================================ drawing
  let log = null;             // while the checks are reading the page: where every word was set
  function text(c, s, x, y, f, colour, align, halo) {
    if (c.globalAlpha <= 0.004) return;
    c.font = f; c.textAlign = align || "left"; c.textBaseline = "alphabetic";
    if (log) { const w = c.measureText(s).width, l = align === "right" ? x - w : align === "center" ? x - w / 2 : x, z = parseFloat(f.match(/([\d.]+)px/)[1]), m = c.getTransform(), at = (px, py) => [(m.a * px + m.c * py + m.e) / L.dpr, (m.b * px + m.d * py + m.f) / L.dpr]; log.push({ s, size: z * Math.hypot(m.a, m.b) / L.dpr, a: c.globalAlpha, box: [at(l, y - z * 0.7), at(l + w, y - z * 0.7), at(l + w, y + z * 0.18), at(l, y + z * 0.18)] }); }
    if (halo) { c.lineWidth = halo; c.strokeStyle = I.paper; c.lineJoin = "round"; c.strokeText(s, x, y); }
    c.fillStyle = colour; c.fillText(s, x, y);
  }
  // the reader's mark: a pass of highlighter on paper, a line of yellow chalk on the board. `k` is how far along the hand has got
  function mark(c, s, x, y, f, size, align, k = 1, halo) {
    const w = textWidth(s, f), l = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
    if (halo) { c.font = f; c.textAlign = align || "left"; c.lineWidth = halo; c.strokeStyle = I.paper; c.lineJoin = "round"; c.strokeText(s, x, y); }
    if (k > 0) { c.fillStyle = I.hi; if (I.dark) c.fillRect(l, y + size * 0.2, w * k, Math.max(1.5, size * 0.08)); else c.fillRect(l - size * 0.16, y - size * 0.33, (w + size * 0.32) * k, size * 0.43); }
    return I.dark && k > 0.5 ? I.hi : I.ink;
  }
  function arrow(c, x, y, a, r) { c.beginPath(); c.moveTo(x + Math.cos(a + 2.7) * r, y + Math.sin(a + 2.7) * r); c.lineTo(x, y); c.lineTo(x + Math.cos(a - 2.7) * r, y + Math.sin(a - 2.7) * r); c.stroke(); }
  const rule = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };

  function render() {
    if (!L) return;
    const c = back, g = ground(), t = clamp(S.t, 0, LAST), a = Math.floor(t), f = t - a;
    resting = !busy();
    c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); c.clearRect(0, 0, L.W, L.H);
    for (let q = LAST; q > (f > 0 ? a + 1 : a); q--) sheet(c, q, q - S.t, g);
    top(c, g, a, f);
    chart(c, g, t);
    axes(c, g, t);
    if (!resting) figure(c, g, t);
    printAll();
  }
  // at rest the drawings are on a canvas of their own, so that they can live without the page being drawn again
  function printAll() {
    const c = fore;
    c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); c.clearRect(0, 0, L.W, L.H);
    if (!resting) return;
    figure(c, ground(), clamp(S.t, 0, LAST));
  }
  function figure(c, g, t) {
    const P = prints(t, g), gone = P.filter((p) => p.past);
    if (gone.length) { c.save(); within(c, g); for (const p of gone) put(c, p); c.restore(); }
    for (const p of P) if (!p.past) put(c, p);
    thoughts(c, g, t);
  }

  const paperAt = (far) => mix(I.paper, I.rule, far * (I.dark ? 0.5 : 0.42)), edgeAt = (far) => mix(I.ink, I.rule2, 0.42 + far * 0.5);
  // a sheet that lies behind: its paper, the shadow of the sheet in front of it, and what is written along its edge
  function sheet(c, q, d, g) {
    const r = sheetAt(d, g), n = sheetAt(Math.max(0, d - 1), g), far = clamp(d / LAST, 0, 1), z = S.z;
    c.fillStyle = over === q ? I.paper : paperAt(far); c.fillRect(r.x, r.y, r.w, r.h);
    range(c, q, r, r.h);
    if (over !== q) shade(c, r, n);
    c.strokeStyle = edgeAt(far); c.lineWidth = 0.8; c.strokeRect(r.x, r.y, r.w, r.h);
    label(c, q, r, r.y + g.step / 2, 0, g, L.wide ? 1 : clamp(1 - z * 1.7, 0, 1));
  }
  function shade(c, r, n) {
    const h = n.y - r.y, w = r.x + r.w - n.x - n.w, a = I.dark ? 0.42 : 0.12, tone = (x0, y0, x1, y1) => { const s = c.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, `rgba(12,12,18,${a})`); s.addColorStop(0.35, `rgba(12,12,18,${a * 0.4})`); s.addColorStop(1, "rgba(12,12,18,0)"); return s; };
    if (h > 2.5) { c.fillStyle = tone(0, n.y, 0, n.y - Math.min(h, 13)); c.fillRect(r.x, r.y, r.w, h); }
    if (w > 2.5) { c.fillStyle = tone(n.x + n.w, 0, n.x + n.w + Math.min(w, 13), 0); c.fillRect(n.x + n.w, n.y, w, r.y + r.h - n.y); }
  }
  // how far back a field goes: the reader's mark on the sheets of its time
  function range(c, q, r, h, a = 1) {
    if (!(S.z > 0) || !at || q <= 0 || a <= 0) return;
    const reach = D.fields[at].since - (q - 1), k = clamp(reach, 0, 1) * smooth(S.z * 1.9 - 0.08 * q);
    if (k > 0) { c.globalAlpha = a * (I.dark ? 0.5 : 1); c.fillStyle = I.hi; c.fillRect(r.x, r.y, r.w * k, h); c.globalAlpha = 1; }
  }
  // what a sheet is and its date. On its edge while it lies behind (rise 0), and as it comes to the top they grow into its heading (1)
  function label(c, q, r, mid, rise, g, a, swept = 1) {
    if (a <= 0.01) return;
    const M = D.sheets[q], v = (p, q) => lerp(p, q, rise), big = dateSize(M, g), pad = v(L.strip * 0.62, L.gloss * 0.72), lit = over === q && rise < 0.5;
    const size = v(L.strip, L.gloss), f = font(size, "italic"), right = r.x + r.w - pad, sz = v(L.strip, big), y = mid + sz * 0.32;
    c.save(); c.globalAlpha *= a; const plain = c.globalAlpha;
    if (lit) mark(c, M.what, r.x + pad, mid + size * 0.32, f, size);
    text(c, M.what, r.x + pad, mid + size * 0.32, f, lit && I.dark ? I.hi : lit ? I.ink : I.ink2);
    // the edge has the face for small sizes and the heading the one for large. While one turns into the other both are as wide as each other
    const turn = smooth(rise * 2.5), fd = font(sz, "display"), ft = turn > 0 ? font(sz * textWidth(M.when, fd) / textWidth(M.when, font(sz))) : font(sz);
    if (turn < 1) { c.globalAlpha = plain * (1 - turn); text(c, M.when, right, y, ft, lit || S.z > 0.5 ? I.ink2 : I.muted, "right"); }
    if (turn > 0) { c.globalAlpha = plain * turn; const col = mark(c, M.when, right, y, fd, sz, "right", smooth(rise * 1.6 - 0.6) * swept); text(c, M.when, right, y, fd, col, "right"); }
    c.restore();
  }
  // on the narrowest page a long date is set a little smaller, so that it clears the words beside it
  function dateSize(M, g) { let z = L.date; while (z > 12 && textWidth(M.when, font(z, "display")) + textWidth(M.what, font(L.gloss, "italic")) + L.gloss * 2.44 > g.w) z -= 0.5; return z; }

  // The sheet on top. While an older one is on its way to take its place (`f` of the way), nothing slides over the page: the edge of the
  // older sheet comes forward and opens into the heading, and the words that were there make room for it
  function top(c, g, a, f) {
    const z = S.z, plain = 1 - smooth(z * 1.8), inner = smooth((z - 0.45) / 0.55), y0 = g.y + g.head, right = g.x + g.w, F = at && D.fields[at], pad = L.gloss * 0.72, hair = mix(I.ink, I.rule2, 0.45);
    c.fillStyle = I.paper; c.fillRect(g.x, g.y, g.w, g.h);
    const born = smooth((S.axes - 0.42) / 0.33), read = smooth((S.axes - 0.55) / 0.45);
    if (born <= 0) return;
    if (f > 0) {
      const d = a + 1 - S.t, r = sheetAt(d, g), yb = g.y + g.head * (1 - d), far = d / LAST, e = r.x + r.w, beside = e > right + 0.5;
      if (beside) { c.fillStyle = paperAt(far); c.fillRect(right, r.y, e - right, r.h); shade(c, r, { x: g.x, y: g.y, w: g.w, h: g.h }); }
      c.fillStyle = paperAt(far); c.fillRect(r.x, r.y, r.w, yb - r.y); range(c, a + 1, r, yb - r.y, d * 2 - 1);
      // the heading that is leaving
      const gone = plain * (1 - smooth(f / 0.38));
      if (gone > 0) { c.save(); c.beginPath(); c.rect(g.x, yb, g.w, g.h); c.clip(); label(c, a, { x: g.x, w: g.w }, g.y + g.head * 0.5 + f * g.head * 0.7, 1, g, gone); c.globalAlpha = gone; c.strokeStyle = hair; c.lineWidth = 0.7; rule(c, g.x, y0, right, y0); c.restore(); }
      c.strokeStyle = edgeAt(far); c.lineWidth = 0.8; c.beginPath(); c.moveTo(r.x, yb); c.lineTo(r.x, r.y); c.lineTo(e, r.y); if (beside) { c.lineTo(e, r.y + r.h); c.lineTo(right, r.y + r.h); } else c.lineTo(e, yb); c.stroke();
      c.strokeStyle = hair; c.lineWidth = 0.7; rule(c, r.x, yb, e, yb);
      label(c, a + 1, r, (r.y + yb) / 2, smooth(1 - d), g, L.wide ? lerp(1, plain, 1 - d) : lerp(clamp(1 - z * 1.7, 0, 1), plain, 1 - d));
    } else {
      label(c, a, { x: g.x, w: g.w }, g.y + g.head * 0.5, 1, g, plain * read, read);
      c.strokeStyle = edgeAt(0); c.lineWidth = 0.8; rule(c, g.x, g.y, g.x + g.w * born, g.y);
      c.strokeStyle = hair; c.lineWidth = 0.7; rule(c, g.x, y0, g.x + g.w * born, y0);
    }
    c.strokeStyle = edgeAt(0); c.lineWidth = 0.8; { const y = f > 0 ? g.y + g.head * f : g.y; rule(c, right, g.y + g.h, right, g.y + g.h - (g.y + g.h - y) * born); }
    if (inner > 0 && F) {
      c.save(); c.globalAlpha = inner; const f = font(L.title, "display"), t = font(L.gloss, "italic"), y = g.y + g.head * 0.5 + L.title * 0.31, ty = g.y + g.head * 0.5 + L.gloss * 0.34;
      text(c, F.name, g.x + pad, y, f, I.ink); const col = mark(c, F.time, g.x + g.w - pad, ty, t, L.gloss, "right", inner); text(c, F.time, g.x + g.w - pad, ty, t, col, "right"); c.restore();
    }
  }

  // what is on the page itself: the lines up from the ruler, the frame of ideas, and the names
  function chart(c, g, t) {
    const z = S.z, plain = 1 - smooth(z * 1.8), y0 = g.y + g.head, drawn = smooth((S.axes - 0.3) / 0.7);
    if (plain > 0) { c.save(); zoomed(c, g); c.globalAlpha = plain * drawn; c.strokeStyle = I.rule2; c.lineWidth = 0.7; c.setLineDash([0.7, 4]); c.beginPath(); for (const [x] of D.scale[L.key]) { c.moveTo(X(x), g.y + g.h); c.lineTo(X(x), y0 + 2); } c.stroke(); c.restore(); }
    mind(c, g, opened(t));
    if (plain <= 0) return;
    c.save(); zoomed(c, g);
    // physics covers every size there is, so its name is set in a line from one end of the ruler to the other
    const f = font(L.name, "caps");
    { const y = Y(L.B.line, g), a = X(8 * L.B.w / 323), b = X(L.B.w - 8 * L.B.w / 323), m = (a + b) / 2, w = textWidth("Physics", f), e = L.name * 0.28, far = (b - a) / 2 * drawn, up = lift("physics");
      c.globalAlpha = plain * drawn; c.strokeStyle = I.ink; c.lineWidth = 0.8; c.beginPath(); c.moveTo(m - far, y - e); c.lineTo(m - far, y + e); c.moveTo(m + far, y - e); c.lineTo(m + far, y + e); if (far > w / 2 + e * 2) { c.moveTo(m - far, y); c.lineTo(m - w / 2 - e * 2, y); c.moveTo(m + w / 2 + e * 2, y); c.lineTo(m + far, y); } c.stroke();
      const col = mark(c, "Physics", m, y + L.name * 0.32, f, L.name, "center", up); text(c, "Physics", m, y + L.name * 0.32, f, col, "center"); }
    for (const n of namesOn(t, g)) {
      const idea = IDEAS.has(n.field), up = lift(n.field), own = n.field === "philosophy" ? I.mind : idea ? I.maths : I.ink; c.globalAlpha = plain * n.a;
      const halo = idea ? 0 : L.name * 0.26, col = up > 0 ? mark(c, n.text, n.x, n.y, f, L.name, n.align, up, halo) : own; text(c, n.text, n.x, n.y, f, up > 0.5 ? col : own, n.align, up > 0 ? 0 : halo);
    }
    { const p = D.things.person[L.key], a = 1 - part(t, 0, 0.3); if (a > 0) { c.globalAlpha = plain * a; text(c, "you", X(p[0]), Y(p[1], g) + D.extents.person[2] * p[2] * L.k * (1 + 0.075 * lift("psychology")) - L.small * 0.42, font(L.small, "italic"), I.ink2, "center", 3); } }
    c.restore();
  }

  // The frame of ideas opens out of the brain, on a beam. In a field of ideas it is the whole sheet
  function frameOf(g, m) {
    const [mx, my, mw, mh] = L.B.mind, [bx, by] = L.B.from, z = S.z, into = at && IDEAS.has(at), B = [X(bx), Y(by, g)];
    let r = [lerp(B[0], X(mx), m), lerp(B[1], Y(my, g), m), mw * L.kx * m, (Y(my + mh, g) - Y(my, g)) * m];
    if (into) r = [lerp(r[0], g.x, z), lerp(r[1], g.y + g.head, z), lerp(r[2], g.w, z), lerp(r[3], g.h - g.head, z)];
    return { x: r[0], y: r[1], w: r[2], h: r[3], B, into, a: into ? 1 : 1 - smooth(z * 1.9) };
  }
  function mind(c, g, m) {
    if (m <= 0) return;
    const { x, y, w, h, B, into, a } = frameOf(g, m), z = S.z, beam = a * (1 - smooth(z * 2.2)), wash = I.dark ? 0.62 : 0.46;
    if (a <= 0) return;
    c.save(); if (!into) zoomed(c, g); c.lineJoin = "round"; c.lineWidth = 0.8;
    if (beam > 0) {
      const cx = x + w * 0.6, cy = y + h, fill = c.createLinearGradient(B[0], B[1], cx, cy), edge = c.createLinearGradient(B[0], B[1], cx, cy);
      fill.addColorStop(0, faint(I.tone.mind, 1)); fill.addColorStop(1, faint(I.tone.mind, wash * 0.75)); edge.addColorStop(0, faint(I.mind, 0.95)); edge.addColorStop(1, faint(I.mind, 0.35));
      c.globalAlpha = beam; c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + h); c.lineTo(B[0], B[1]); c.lineTo(x + w, y + h); c.closePath(); c.fill(); c.strokeStyle = edge; c.beginPath(); c.moveTo(x, y + h); c.lineTo(B[0], B[1]); c.lineTo(x + w, y + h); c.stroke();
    }
    c.globalAlpha = a; c.fillStyle = I.paper; c.fillRect(x, y, w, h); c.globalAlpha = a * wash * lerp(1, 0.6, into ? z : 0); c.fillStyle = I.tone.mind; c.fillRect(x, y, w, h);
    // squared paper, with no numbers along it. On the page of a field of ideas there is more of the same
    const lines = a * (into ? 1 - 0.35 * z : 1) * smooth(m * 2 - 0.6);
    if (lines > 0) {
      const [, , W, H] = L.B.mind, n = Math.round(W / 11.2), d = W * L.kx * m / n, e = H * L.ky * m / Math.round(n * H * L.ky / (W * L.kx));
      c.globalAlpha = lines; c.strokeStyle = faint(I.tone.mind, 0.85); c.lineWidth = 0.6; c.beginPath(); for (let u = x + d; u < x + w - 1; u += d) { c.moveTo(u, y); c.lineTo(u, y + h); } for (let v = y + e; v < y + h - 1; v += e) { c.moveTo(x, v); c.lineTo(x + w, v); } c.stroke(); c.lineWidth = 0.8;
    }
    c.globalAlpha = a * (into ? 1 - z : 1); c.strokeStyle = I.mind; c.strokeRect(x, y, w, h);
    const t = a * (1 - smooth(z * 2.4)) * smooth((m - 0.7) / 0.3);
    if (t > 0) { c.globalAlpha = t; text(c, "ideas have no size", x + w / 2, y + L.small * 1.12, font(L.small, "italic"), I.mind, "center"); }
    c.restore();
  }
  // something is always on its way from the brain to the frame
  function thoughts(c, g, t) {
    const m = opened(t), k = (1 - smooth(S.z * 3)) * smooth(m * 2 - 1), N = 7;
    if (k <= 0) return;
    const { x, y, w, h, B, into } = frameOf(g, m), ray = (i, a, b) => { const e = x + w * (0.05 + 0.9 * i / (N - 1)); c.beginPath(); c.moveTo(lerp(B[0], e, a), lerp(B[1], y + h, a)); c.lineTo(lerp(B[0], e, b), lerp(B[1], y + h, b)); c.stroke(); return Math.hypot(e - B[0], y + h - B[1]); };
    c.save(); if (!into) zoomed(c, g); c.globalAlpha = k; c.lineCap = "round";
    for (let i = 0; i < N; i++) {
      c.strokeStyle = faint(I.mind, 0.2); c.lineWidth = 0.6; const len = ray(i, 0.06, 1);
      if (still.matches) continue;
      const u = L.k, run = len + 40 * u, p = (clock * 34 * u + (i * 0.618 % 1) * run) % run, a = clamp((p - 12 * u) / len, 0.06, 1), b = clamp(p / len, 0.06, 1);
      if (b > a) { c.strokeStyle = faint(I.mind, 0.9); c.lineWidth = Math.max(0.9, 1.05 * u); ray(i, a, b); }
    }
    c.restore();
  }

  // The three axes and their names. They belong to the page and not to a sheet, so they stay as they are while the ages go by. Only
  // complexity is drawn no further up than anything had got to by then
  function axes(c, g, t) {
    const z = S.z, F = at && D.fields[at], ideas = at && IDEAS.has(at), n = S.axes, r = L.px(8, 7), chart = clamp(1 - z * 2, 0, 1), inner = clamp(z * 2 - 1, 0, 1), far = sheetAt(LAST - S.t, g), A = Math.atan2(-g.step, g.lean * (g.vx - g.x)), sizeless = ideas ? 1 - z : 1;
    const across = smooth(n / 0.45), up = smooth((n - 0.25) / 0.45), away = smooth((n - 0.5) / 0.5), x1 = g.x + g.w * across, y0 = g.y + g.h, a = Math.floor(t), to = lerp(L.reach[a], L.reach[Math.min(LAST, a + 1)], smooth(t - a)), tip = g.y + g.head * 0.42, high = lerp(lerp(tip, Y(to, g), clamp(to / 30, 0, 1)), tip, z), y1 = y0 - (y0 - high) * up;
    c.save(); c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = edgeAt(0); c.lineWidth = 0.8; if (up > 0) rule(c, g.x, y1, g.x, y0 - g.h * up);
    c.strokeStyle = I.ink; c.lineWidth = Math.max(1.8, 2 * Math.min(1.5, L.u));
    if (up > 0) { rule(c, g.x, y0, g.x, y1); if (n >= 1 || up > 0.98) arrow(c, g.x, y1, -Math.PI / 2, r); }
    c.save(); c.globalAlpha = 0.25 + 0.75 * sizeless; rule(c, g.x, y0, x1, y0); c.globalAlpha = sizeless; if (across > 0.98) arrow(c, x1 + 1, y0, 0, r); c.restore();
    const reach = Math.hypot(far.x - g.x, far.y - g.y);
    if (reach > r) { rule(c, g.x, g.y, far.x, far.y); if (chart > 0) { c.globalAlpha = chart; arrow(c, far.x, far.y, A, r); c.globalAlpha = 1; } }
    c.restore();
    const f = font(L.title, "display"), i = font(L.gloss, "italic"), gap = L.gloss * 0.7, say = (w, one, two) => { if (chart > 0) { c.globalAlpha = w * chart; text(c, one, 0, 0, i, I.muted); } if (inner > 0 && two) { c.globalAlpha = w * smooth(inner * 2); const col = mark(c, two, 0, 0, i, L.gloss, "left", smooth(inner)); text(c, two, 0, 0, i, col); } c.globalAlpha = 1; };
    // scale, along the foot
    // (in a field there are no marks on the ruler, so on a narrow page the name moves up into their place)
    c.save(); c.translate(g.x, y0 + (L.wide ? L.px(58, 46) : lerp(L.px(43, 38), L.px(29, 25), z))); c.globalAlpha = across * (0.3 + 0.7 * sizeless); text(c, "Scale", 0, 0, f, I.ink); c.translate(textWidth("Scale", f) + gap, 0); say(across, "how large a thing is", F && F.scale); c.restore();
    // complexity, up the side
    c.save(); c.translate(g.x - L.px(L.wide ? 42 : 30, L.wide ? 32 : 26), y0); c.rotate(-Math.PI / 2); c.globalAlpha = up; text(c, "Complexity", 0, 0, f, I.ink); c.translate(textWidth("Complexity", f) + gap, 0); say(up, "how organised a thing is", F && F.complexity); c.restore();
    // time, back into the page. It is named for as long as one sheet lies behind
    const tw = textWidth("Time", f), gl = textWidth("how long ago", i), named = smooth(reach / (Math.hypot(g.step, g.lean * (g.vx - g.x)) * 0.9));
    if (named > 0) { c.save(); c.translate(g.x, g.y); c.rotate(A); c.translate(L.px(6), -L.px(9, 7)); c.globalAlpha = away * named; text(c, "Time", 0, 0, f, I.ink); c.globalAlpha = away * chart * smooth((reach - tw - gap - gl * 0.86) / (gl * 0.2)); text(c, "how long ago", tw + gap * 0.9, 0, i, I.muted); c.restore(); }
    // the marks along the two rulers. In a field on a wide page every figure has its own
    const m = font(L.small, "italic"), e = L.px(5, 4); c.strokeStyle = I.ink; c.lineWidth = 1;
    if (inner > 0 && L.wide && !ideas) for (const f of figures) { if (!f.mark) continue; c.globalAlpha = inner; const x = f.box[0] + f.box[2] / 2; rule(c, x, y0, x, y0 + e); text(c, f.mark, x, y0 + e + L.small * 1.02, m, I.ink2, "center"); }
    c.globalAlpha = 1;
    if (chart <= 0) return;
    for (const [x, s] of D.scale[L.key]) { const k = chart * smooth((n - x / L.B.w * 0.4 - 0.1) / 0.15); if (k <= 0) continue; c.globalAlpha = k; rule(c, X(x), y0, X(x), y0 + e); text(c, s, X(x), y0 + e + L.small * 1.02, m, I.ink2, "center"); }
    for (const [v, s] of D.levels[L.key]) { const k = chart * smooth((n - (1 - v / L.B.h) * 0.4 - 0.35) / 0.15) * (0.32 + 0.68 * smooth((v + 34 - to) / 44)); if (k <= 0) continue; c.globalAlpha = k; c.save(); c.translate(g.x - L.small * 0.62, Y(v, g)); c.rotate(-Math.PI / 2); text(c, s, 0, 0, m, I.ink2, "center"); c.restore(); }
    c.globalAlpha = 1;
  }

  // ================================================================ the loop
  let nap = 0, used = performance.now();       // at rest the page looks up thirty times a second, and less often once it has been left alone for a while
  const wake = () => { if (nap) { clearTimeout(nap); nap = 0; } if (!frame && alive) frame = requestAnimationFrame(tick); }, redraw = () => { stale = true; wake(); };
  let queue = [], was = false;
  function tick(now) {
    frame = 0;
    if (!alive || !L) return;
    const dt = Math.min(0.05, before ? (now - before) / 1000 : 0.016), moving = busy();
    before = now;
    if (!still.matches) clock += dt;
    if (moving) { used = now; advance(dt); }
    // nothing leaves the sheets between two ages but a finger, or a check that has asked for it
    if (!busy() && !grip && !pinned && S.t % 1 !== 0) letGo(S.t, 0);
    if (moving && !still.matches) live(2.5);
    const turning = L.leaf && aside.tick(dt, clock);
    if (moving || was || stale) { stale = false; was = busy(); render(); if (!was) rest(); else if (age() !== told) speak(); }
    // the drawings that will be needed next are inked ahead of time, one to a frame
    if (queue.length) { const [name, s] = queue.pop(); plateOf(name, s); }
    if (still.matches) { if (busy() || stale || queue.length || turning) wake(); else before = 0; return; }
    if (!resting || stale || queue.length || turning) { if (!moving && !was) printAll(); wake(); return; }
    live(6); printAll();
    nap = setTimeout(() => { nap = 0; wake(); }, now - used > 60000 ? 90 : 28);
  }
  // the living ones are inked again, those that have waited longest first, for as long as there is time
  function live(ms) {
    const from = performance.now(), due = [];
    for (const p of prints(clamp(S.t, 0, LAST), ground())) { const rate = LIVES[p.name], rests = RESTS[p.name]; if (!rate || p.g < 1) continue; const e = plateOf(p.name, p.base); if (rests && rests(clock + 1.2) && rests(e.t + 1.2)) continue; const late = clock - e.t - 1 / rate + 0.004; if (late >= 0) due.push([late * rate, e]); }
    due.sort((a, b) => b[0] - a[0]);
    for (const [, e] of due) { ink(e, clock); if (performance.now() - from > ms) break; }
  }
  const rest = () => { place(); speak(); };

  // ================================================================ words, and what the keyboard takes hold of
  const link = (href, text, cls) => `<a href="${href}"${cls ? ` class="${cls}"` : ""}>${text}</a>`;
  let said = "", told = 0;
  function speak() {
    const q = told = age(), F = at && !out && D.fields[at], M = D.sheets[q];
    // under a hand the sheets can go by faster than anybody reads, and then the leaf waits for one that stays
    if (grip && grip.moved || roller) { clearTimeout(passing); passing = setTimeout(() => { if (alive) attend(); }, 110); } else attend();
    // where there is a leaf it has the words, and this is what is read out to somebody who cannot see it
    const html = L && L.leaf ? esc(reel && reel.opening ? "" : F ? F.say : q ? `${cap(M.what)}, ${M.when}. ${M.say}` : "") : reel ? (reel.opening || !q ? "" : `<span>${esc(M.say)}</span>`) : F ? `<span>${F.door ? esc(F.say).replace(F.door[0], link("#map--" + F.door[1], F.door[0], "door")) : esc(F.say)}</span> ${F.in ? link("#map--" + F.in, "Back to " + F.in, "door") : link("#map", "Back to everything", "home")}`
      : q ? `<span>${esc(M.say)}</span> <button type="button" class="today">Back to today</button>`
        : "<span>Touch anything to study it.</span>";
    if (html !== said) { said = html; say.innerHTML = html; }
    box.classList.toggle("in", !!F); box.classList.toggle("past", !F && q > 0); box.classList.toggle("playing", !!reel); box.classList.toggle("down", !(reel && reel.opening));
    when.setAttribute("aria-valuenow", String(LAST - q)); when.setAttribute("aria-valuetext", q ? `${M.when}, ${M.what}` : "Today");
    play.lastElementChild.textContent = reel ? (reel.opening ? "Skip" : "Stop") : L && L.wide ? "Play from the Big Bang" : "Play"; play.setAttribute("aria-label", reel ? (reel.opening ? "Skip to today" : "Stop") : "Play from the Big Bang to today");
    names.inert = !!F; when.inert = !!F;
  }
  // the names are drawn, so a button without a face stands over each for the keyboard and for a screen reader
  const buttons = new Map(Object.entries(D.fields).filter(([id]) => id !== "laws").map(([id, f]) => { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.textContent = f.name; b.addEventListener("click", () => enter(id)); b.addEventListener("focus", () => { if (!grip && b.matches(":focus-visible")) point(id); }); b.addEventListener("blur", () => point(null)); li.append(b); names.append(li); return [id, b]; }));
  function place() {
    if (!L) return;
    const q = age(), g = L.chart, f = font(L.name, "caps"), w = (s) => textWidth(s, f), seen = new Set(), set = (id, x, y, wd) => { const b = buttons.get(id); seen.add(id); Object.assign(b.style, { left: x - 5 + "px", top: y - L.name - 3 + "px", width: wd + 10 + "px", height: L.name * 1.35 + 8 + "px" }); b.hidden = false; };
    for (const n of namesOn(q, g)) { const wd = w(n.text); set(n.field, n.align === "left" ? n.x : n.x - wd / 2, n.y, wd); }
    { const wd = w("Physics"); set("physics", X(L.B.w / 2) - wd / 2, Y(L.B.line, g) + L.name * 0.32, wd); }
    for (const [id, b] of buttons) if (!seen.has(id)) b.hidden = true;
    const far = sheetAt(LAST, g); Object.assign(when.style, { left: g.x + "px", top: far.y + "px", width: g.w + "px", height: g.y - far.y + "px" });
  }

  // ================================================================ going in to a field, and out again
  // the cube of the laws. Its three directions are drawn as the chart's are: across, up, and back into the page
  function cube(g, H) {
    const w = g.w, tall = !L.wide, at3 = tall ? { o: [0.165, 0.865], c: 0.44, h: 0.44, g: [0.26, 0.205] } : { o: [0.27, 0.86], c: 0.34, h: 0.47, g: [0.145, 0.235] }, P = ([c, h, G]) => [(at3.o[0] + c * at3.c + G * at3.g[0]) * w, (at3.o[1] - h * at3.h - G * at3.g[1]) * H], n = (v) => v.toFixed(1), C = D.laws.corners, r = 5.5 * Math.max(1, L.u * 0.95);
    let lines = "";
    for (const a of C) for (const [i, on3] of a.on.entries()) if (!on3) { const b = a.on.slice(); b[i] = 1; const p = P(a.on), q = P(b), first = !a.on.some(Boolean), hidden = !first && (a.on[2] ? !a.on[0] && !a.on[1] : false); lines += `<path pathLength="1" class="k${i}${first ? " axis" : ""}${hidden ? " far" : ""}" d="M${p.map(n).join(" ")}L${q.map(n).join(" ")}"/>`; }
    const corner = (a) => { const [x, y] = P(a.on), have = D.fields.physics.figures.some((f) => f.plates.some((p) => p.id === a.plate && p.have)); return `<a class="corner ${(L.wide && a.wide) || a.side}${a.open ? " open" : ""}" href="#plates--${a.plate}" style="left:${n(x)}px;top:${n(y)}px"><i>${a.open ? "?" : ""}</i><span><em${have ? ' class="have"' : ""}>${(H < 400 && a.short || a.name).map(esc).join("<br>")}</em></span></a>`; };
    const mid = [[tall ? 0.8 : 0.66, 0, 0], [0, 0.5, 0], [0, 0, 0.5]].map(P), names3 = D.laws.axes.map(([k, v], i) => `<span class="way way${i}" style="left:${n(mid[i][0])}px;top:${n(mid[i][1])}px"><b>${esc(k)}</b> ${esc(v)}</span>`).join("");
    page.innerHTML = `<h2 class="sr">The laws of physics</h2><svg viewBox="0 0 ${n(w)} ${n(H)}" aria-hidden="true">${lines}</svg>${names3}${C.map(corner).join("")}`;
    page.className = "field cube"; page.style.setProperty("--r", r + "px"); page.style.setProperty("--type", clamp((tall ? 15.5 : 17.5) * Math.max(L.u, 0.8), 13, 25) + "px");
    Object.assign(page.style, { left: g.x + "px", top: g.y + g.head + "px", width: w + "px", height: H + "px" });
    page.hidden = false; figures = [];
  }
  function furnish(id) {
    if (id === "laws") { cube(L.field, L.field.h - L.field.head); return; }
    const F = D.fields[id], g = L.field, H = g.h - g.head, tall = !L.wide, li = (p) => `<li><a href="#plates--${p.id}"${p.have ? ' class="have"' : ""}>${esc(p.name)}</a>${p.of ? `<small>${esc(p.of)}</small>` : ""}</li>`;
    const fig = (f, i) => `<div class="fig" data-i="${i}" style="--i:${i}">${f.draw.map((d) => `<i class="em" data-d="${d}"></i>`).join("")}<ul>${f.plates.map(li).join("")}</ul></div>`;
    const cols = tall ? [0, 1].map((k) => F.figures.map((f, i) => [f, i]).filter(([f]) => f.col === k).sort((a, b) => a[0].order - b[0].order)).filter((c) => c.length) : F.figures.map((f, i) => [[f, i]]).sort((a, b) => a[0][0].x - b[0][0].x);
    page.innerHTML = `<h2 class="sr">${esc(F.name)}, ${esc(F.time)}. ${IDEAS.has(id) ? "" : cap(esc(F.scale)) + "."}</h2>${cols.map((c) => `<div class="col">${c.map(([f, i]) => fig(f, i)).join("")}</div>`).join("")}`;
    page.className = "field" + (cols.length === 1 ? " one" : "");
    Object.assign(page.style, { left: g.x + "px", top: g.y + g.head + "px", width: g.w + "px", height: H + "px" });
    page.hidden = false;
    // the drawings give way first where there is little room, and then the type
    const ems = Array.from(page.querySelectorAll(".em")), colEls = Array.from(page.querySelectorAll(".col")), pad = L.px(14, 10);
    let size = 1, type = clamp((tall ? 16 : 17.5) * (tall ? L.u : Math.max(L.u, 0.8)), 14.5, 25);
    const dress = () => {
      page.style.setProperty("--type", type + "px");
      for (const e of ems) { const f = F.figures[+e.parentNode.dataset.i], x = D.extents[e.dataset.d], s = (tall ? f.h[0] * Math.min(1.7, Math.max(L.u, 0.86)) : f.h[1] * Math.max(L.u, 0.7)) * size; e.style.width = (x[1] - x[0]) * s + "px"; e.style.height = (x[3] - x[2]) * s + "px"; e.dataset.s = s; }
      return Math.max(...colEls.map((c) => Array.from(c.children).reduce((h, f) => h + f.offsetHeight, 0) + (c.children.length + 1) * pad * 0.7));
    };
    // no word is broken for want of width: the columns move closer together first, and then the type gives way
    const wideAs = () => page.scrollWidth > page.clientWidth + 1; dress(); if (!tall && wideAs()) page.classList.add("tight"); while (!tall && wideAs() && type > 12.5) { type -= 0.5; dress(); }
    while (dress() > H && size > 0.7) size -= 0.07;
    if (dress() > H) { page.classList.add("plain"); size = 1; }       // no room for what is in each plate, only for its name
    while (dress() > H && size > 0.45) size -= 0.07;
    while (dress() > H && type > 13) type -= 0.5;
    // and where there is plenty of room the drawings take some of it
    const most = Math.min(...colEls.map((c) => c.clientWidth));
    while (size >= 1 && size < 1.5) { size += 0.08; if (dress() > H * 0.7 || ems.some((e) => parseFloat(e.style.width) > most)) { size -= 0.08; dress(); break; } }
    // a figure with a column to itself hangs as high in it as it stands on the axis
    for (const c of colEls) if (c.children.length === 1) { const f = c.firstElementChild, free = H - pad * 2 - f.offsetHeight; f.style.marginTop = pad + (1 - F.figures[+f.dataset.i].up) * Math.max(0, free) + "px"; c.style.justifyContent = "flex-start"; }
    const o0 = stage.getBoundingClientRect();
    figures = ems.map((e) => { const r = e.getBoundingClientRect(), x = D.extents[e.dataset.d], s = +e.dataset.s; return { name: e.dataset.d, mark: F.figures[+e.parentNode.dataset.i].mark, x: r.left - o0.left - x[0] * s, y: r.top - o0.top - x[2] * s, s, box: [r.left - o0.left, r.top - o0.top, r.width, r.height] }; });
  }
  // someone at a keyboard is taken along: in to the first plate, and out to the name they came by
  let led = false, mouse = [], parked = null;       // where the mouse is, or nothing before it has moved, and where it stood when a field was opened
  const keyed = () => { const e = root.activeElement; return !!e && e.matches(":focus-visible"); };
  function enter(id, quick) {
    if (!D.fields[id] || !L) return;
    const keys = !quick && keyed();
    halt();
    const same = at === id && !out && S.z > 0;
    if (id !== at) chosen = null;
    parked = mouse;
    came = seen && seen.field === id ? seen.thing : came && D.things[came].field === id ? came : null; seen = null; clearTimeout(dwell);
    at = id; out = false; grip = null; box.classList.remove("held"); point(null); over = null; furnish(id);
    const ms = quick ? 0 : same ? 1 : Math.max(180, 900 * (1 - S.z));
    if (S.t !== 0) run("t", 0, quick ? 0 : 460 + 70 * S.t, glide);
    run("z", 1, ms, swift, () => { page.classList.add("on"); });
    if (ms) setTimeout(() => { if (alive && at === id && runs.z) page.classList.add("on"); }, ms * 0.64);
    speak(); redraw();
    if (keys) { led = true; page.querySelector("a").focus({ preventScroll: true }); led = false; }
    if (o.go && !quick) o.go(id);
  }
  function leave(quick) {
    if (!at || (out && !quick)) return;
    page.classList.remove("on");
    const id = at, keys = !quick && keyed(); out = true; chosen = came = null;
    run("z", 0, quick ? 0 : 700, swift, () => { if (at === id && S.z === 0) { at = null; figures = []; page.hidden = true; speak(); redraw(); } });
    if (quick) { at = null; page.hidden = true; }
    say.innerHTML = said = ""; speak(); redraw();
    if (keys) buttons.get(D.fields[id].in || id).focus({ preventScroll: true });
  }
  // a step back, from the laws to physics and from a field to the whole chart
  function up() { if (chosen && L.leaf) { choose(null); return; } const to = D.fields[at].in; if (to) enter(to); else { leave(); if (o.go) o.go(null); } }
  const fieldOf = (id) => (D.fields[id] ? id : D.points[id] ? D.points[id].field : null);

  // ================================================================ time
  function halt() { if (reel) { reel = null; delete runs.t; } spring = roller = null; if (S.axes < 1) { delete runs.axes; S.axes = 1; } }
  function travel(q, ms) {
    halt(); q = clamp(Math.round(q), 0, LAST) || 0; const n = Math.abs(q - S.t);
    if (n < 0.001) { S.t = q; speak(); return; }
    run("t", q, ms || Math.min(1900, 640 + 190 * Math.max(0, n - 1)), n > 1.5 ? glide : smooth); attend();
  }
  const skip = () => { const far = S.t; halt(); run("t", 0, 380 + 50 * far, settle); speak(); };
  function roll(from, hold, move) { delete runs.t; spring = null; S.t = from; reel = { hold, move, rest: hold }; speak(); wake(); }
  play.addEventListener("click", () => {
    if (reel) { if (reel.opening) skip(); else { const q = age(); halt(); run("t", q, 380, settle); speak(); } return; }
    if (at) { if (o.go) o.go(null); leave(); }
    if (still.matches) { travel(S.t > 0 ? S.t - 1 : LAST); return; }
    const go = () => roll(LAST, 1.05, 1000);
    if (S.t > LAST - 0.5) go(); else run("t", LAST, 500 + 100 * (LAST - S.t), glide, go);
  });
  say.addEventListener("click", (e) => { const b = e.target.closest(".today, .home"); if (!b) return; if (b.classList.contains("today")) travel(0); else { leave(); } });

  // ---- a finger on the chart: a drag is time, a touch goes in
  const place1 = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // a finger moves evenly and the sheets do not: each holds a little as it comes to the top, and there is give at the two ends
  const HOLD = 0.6, bent = (v) => v - HOLD * Math.sin(TAU * v) / TAU, give = (v) => 0.42 * (1 - 1 / (1 + v * 1.1)), follow = (v) => (v < 0 ? -give(-v) : v > LAST ? LAST + give(v - LAST) : bent(v));
  function grasp(t) { if (t <= 0 || t >= LAST) return clamp(t, 0, LAST); let a = Math.floor(t), b = a + 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (bent(m) < t) a = m; else b = m; } return (a + b) / 2; }
  function letGo(q, v) { spring = { to: clamp(Math.round(q), 0, LAST) || 0, v: clamp(v, -16, 16) }; if (still.matches) { S.t = spring.to; spring = null; } attend(); wake(); }
  // the sheet that is seen at a place above or beside the one on top
  function sheetUnder(x, y, slop) {
    const g = ground(), now = age();
    if (x >= g.x && x <= g.x + g.w && y >= g.y) return null;
    for (let q = now + 1; q <= LAST; q++) { const r = sheetAt(q - S.t, g); if (x >= r.x - slop && x <= r.x + r.w + slop && y >= r.y - (q === LAST ? slop : 0) && y <= r.y + r.h) return q; }
    return null;
  }
  let thing = null;           // the drawing that was under the finger when it was last asked, if it was on a drawing
  function fieldUnder(x, y, slop) {
    const q = age(), g = L.chart; let best = null, least = slop; thing = null;
    const near = (l, t, r, b, id, name) => { const d = Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b)); if (d < least) { least = d; best = id; thing = name || null; } };
    for (const p of prints(q, g)) { const e = D.extents[p.name]; near(p.x + e[0] * p.base, p.y + e[2] * p.base, p.x + e[1] * p.base, p.y + e[3] * p.base, p.field, p.name); }
    const f = font(L.name, "caps"); for (const n of namesOn(q, g)) { const w = textWidth(n.text, f), l = n.align === "left" ? n.x : n.x - w / 2; near(l, n.y - L.name * 0.75, l + w, n.y + L.name * 0.25, n.field); }
    const yl = Y(L.B.line, g); near(X(8), yl - 5, X(L.B.w - 8), yl + 5, "physics");
    return best;
  }
  const none = () => { point(null); if (seen) regard(null, 900); else clearTimeout(dwell); if (over != null) { over = null; redraw(); } };
  stage.addEventListener("pointerdown", (e) => {
    if (e.button || !L || grip || e.target.closest("a, button")) return;
    const [x, y] = place1(e), caught = !reel && !at && !!(spring || roller || runs.t);
    // sheets that are on their way stop under the finger
    if (caught) { spring = roller = null; delete runs.t; }
    const strip = S.z === 0 && !at && !caught ? sheetUnder(x, y, 14) : null, f = at || reel || caught || strip != null ? null : fieldUnder(x, y, e.pointerType === "mouse" ? 10 : 24);
    grip = { id: e.pointerId, x, y, t: S.t, moved: false, caught, strip, field: f, thing, v: 0, last: [performance.now(), S.t] };
    point(f); if (f) regard({ field: f, thing }, e.pointerType === "mouse" ? 0 : 280); if (over !== strip) { over = strip; redraw(); }
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a made-up pointer cannot be captured */ }
  });
  let asked = null;           // what the leaf has been asked to turn to
  const hovers = (e) => e.pointerType === "mouse" || e.pointerType === "pen";      // a pen is seen above the glass before it touches it
  stage.addEventListener("pointermove", (e) => {
    const [x, y] = place1(e);
    if (!grip) { if (hovers(e) && L && !at && !reel) { const f = fieldUnder(x, y, 7), q = f ? null : sheetUnder(x, y, 0); if (f !== hover || q !== over) { over = q; stage.style.cursor = f || q != null ? "pointer" : ""; point(f); redraw(); } if (f ? !seen || seen.field !== f || seen.thing !== thing : seen) { const k = f && f + thing; if (k !== asked) { asked = k; regard(f ? { field: f, thing } : null, f ? (seen ? 90 : 60) : 900); } } else { asked = f && f + thing; clearTimeout(dwell); } } return; }
    if (e.pointerId !== grip.id) return;
    const dx = x - grip.x, dy = y - grip.y;
    if (!grip.moved) { if (Math.hypot(dx, dy) < 8 || at) return; grip.moved = true; halt(); delete runs.t; seen = null; none(); grip.t = S.t; grip.at = grasp(S.t); grip.x = x; grip.y = y; grip.last = [performance.now(), S.t]; box.classList.add("held"); wake(); return; }
    // down and to the left is towards the reader, and brings an older sheet to the top
    const g = L.chart, A = Math.atan2(g.step, g.lean * (g.vx - g.x)), pull = -dx * Math.cos(A) + dy * Math.sin(A);
    S.t = follow(grip.at + pull / (grip.strip != null ? g.step / Math.sin(A) * 1.6 : L.px(L.wide ? 64 : 80, 58)));
    const now = performance.now(), gone = now - grip.last[0]; if (gone > 24) { grip.v = lerp(grip.v, (S.t - grip.last[1]) / gone * 1000, gone > 90 ? 1 : 0.6); grip.last = [now, S.t]; }
    wake();
  });
  function release(e) {
    if (!grip || e.pointerId !== grip.id) return;
    const G = grip; grip = null; box.classList.remove("held");
    if (G.moved) {
      // a throw carries on for a little, and even a short one turns a sheet
      const v = performance.now() - G.last[0] < 90 ? G.v : 0; let q = Math.round(S.t + v * 0.17);
      if (q === Math.round(G.t) && Math.abs(v) > 1.6 && Math.abs(S.t - G.t) > 0.06) q += Math.sign(v);
      letGo(q, v); return;
    }
    if (e.type === "pointercancel") { none(); if (G.caught) letGo(S.t, 0); return; }
    if (reel) { skip(); return; }
    if (at) { const g = ground(); if (G.x < g.x || G.x > g.x + g.w || G.y < g.y || G.y > g.y + g.h) up(); return; }
    if (G.caught) { letGo(S.t, 0); return; }
    if (e.pointerType !== "mouse") none();
    if (G.strip != null) { travel(G.strip); return; }
    if (G.field) { seen = { field: G.field, thing: G.thing }; enter(G.field); }
  }
  stage.addEventListener("pointerup", release); stage.addEventListener("pointercancel", release);
  stage.addEventListener("pointerleave", () => { if (!grip) { asked = null; none(); } });
  // on the leaf a hand keeps what is there
  aside.el.addEventListener("pointerenter", () => clearTimeout(dwell)); aside.el.addEventListener("pointerleave", () => { if (seen) regard(null, 900); });
  // Beside a leaf a plate can be looked at before it is opened: with a mouse by going over its name, with a finger by touching it once, and
  // from the keyboard by reaching it
  const plateOn = (e) => { const a = e.target.closest && e.target.closest("a[href^='#plates--']"); return a && L && L.leaf && at && !out ? a.getAttribute("href").slice(9) : null; };
  let hand = "mouse", asking = null;
  root.addEventListener("pointerdown", (e) => { hand = e.pointerType; }, true);
  root.addEventListener("pointermove", (e) => { mouse = [e.clientX, e.clientY]; }, true);
  // the page of a field opens under a mouse that is standing still, and what happens to be under it then has not been pointed at
  const overPlate = (e) => {
    if (!hovers(e)) return;
    if (parked) { if (!parked.length) parked = [e.clientX, e.clientY]; if (Math.hypot(e.clientX - parked[0], e.clientY - parked[1]) < 4) return; parked = null; }
    const id = plateOn(e);
    if (id !== asking) { asking = id; clearTimeout(dwell); if (id && id !== chosen) dwell = setTimeout(() => choose(id), 110); }
  };
  page.addEventListener("pointerover", overPlate); page.addEventListener("pointermove", overPlate);
  page.addEventListener("pointerleave", () => { if (asking) clearTimeout(dwell); asking = null; });
  page.addEventListener("focusin", (e) => { const id = plateOn(e); if (id && !led && e.target.matches(":focus-visible")) choose(id); });
  page.addEventListener("click", (e) => { const id = plateOn(e); if (id && hand !== "mouse" && e.detail && id !== chosen && !e.metaKey && !e.ctrlKey) { e.preventDefault(); choose(id); } });
  // a wheel turns the sheets one to a click. Two fingers on a pad move them as a finger on the glass does
  let rolled = 0;
  box.addEventListener("wheel", (e) => {
    if (at || !L || e.ctrlKey || !about.hidden || document.documentElement.scrollHeight > window.innerHeight + 4) return;
    e.preventDefault();
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : -e.deltaX;
    if (!roller && (e.deltaMode === 1 || Math.abs(d) >= 90) || still.matches) { if (d) travel((runs.t && !reel ? runs.t.to : age()) + Math.sign(d), 460); return; }
    if (!roller) { halt(); delete runs.t; roller = { from: age(), v: grasp(S.t) }; none(); }
    roller.v = clamp(roller.v + d / 120, -0.5, LAST + 0.5); S.t = follow(roller.v); wake();
    clearTimeout(rolled); rolled = setTimeout(() => { if (!roller) return; const { from } = roller; let q = age(); if (q === from && Math.abs(S.t - from) > 0.08) q += Math.sign(S.t - from); roller = null; letGo(q, 0); }, 110);
  }, { passive: false });
  when.addEventListener("keydown", (e) => { const q = runs.t ? runs.t.to : age(), to = { ArrowUp: q - 1, ArrowRight: q - 1, ArrowDown: q + 1, ArrowLeft: q + 1, PageUp: q - 3, PageDown: q + 3, Home: LAST, End: 0 }[e.key]; if (to == null) return; e.preventDefault(); travel(to); });
  // Escape goes back a step from wherever the focus is, unless something over the page has already answered it
  const escape = (e) => { if (e.key !== "Escape" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open], .find:not([hidden])")) return; if (!about.hidden) toggle(false, true); else if (at) up(); else if (reel || S.t > 0) travel(0); };
  document.addEventListener("keydown", escape);

  // the focus moves only for someone at a keyboard, whose click has no count; a touch would leave its ring behind
  function toggle(open, keys) { about.hidden = !open; about.scrollTop = 0; info.setAttribute("aria-expanded", String(open)); if (keys) (open ? about.querySelector("button") : info).focus({ preventScroll: true }); }
  info.addEventListener("click", (e) => toggle(about.hidden, !e.detail));
  about.querySelectorAll("button").forEach((b) => b.addEventListener("click", (e) => toggle(false, !e.detail)));

  // ================================================================ start
  function fresh() {
    if (!alive || !measure()) return;
    widths.clear();
    if (at) { furnish(at); if (S.z === 1) page.classList.add("on"); }
    // what will be wanted soonest is inked last into the queue, which is taken from its end
    queue = []; for (let q = 0; q <= LAST; q++) for (const k in D.things) if (on(D.things[k], q)) queue.push([k, D.things[k][L.key][2] * L.k]);
    said = ""; place(); speak(); render(); redraw();
  }
  const refit = new ResizeObserver(fresh), recolour = () => { if (!alive) return; readInks(); if (L) { render(); redraw(); } };
  const dressed = new MutationObserver(recolour), scheme = window.matchMedia("(prefers-color-scheme: dark)");
  dressed.observe(document.documentElement, { attributes: true, attributeFilter: ["data-surface", "data-theme", "class", "style"] });
  scheme.addEventListener("change", recolour);
  readInks(); measure();
  const first = o.at && fieldOf(o.at);
  if (first && L) { if (o.brief) chartSeen = true; enter(first, true); page.classList.add("on"); }
  else if (!chartSeen && !still.matches && L && !o.landing) {
    // the opening: the axes are drawn, and then time runs from the Big Bang to today
    const long = !o.brief; S.t = long ? LAST : 2; S.axes = long ? 0 : 1;
    if (long) run("axes", 1, 1250, (t) => t);
    reel = { opening: true, hold: long ? 0.06 : 0.02, move: long ? 540 : 520, rest: long ? 1.45 : 0.2 };
  }
  chartSeen = chartSeen || !!reel;
  if (L) fresh();
  refit.observe(stage);
  // names are measured in the faces they are set in, so they wait for them
  const faces = () => { if (alive) { plates.clear(); fresh(); } };
  if (document.fonts && document.fonts.load) Promise.all([font(20, "display"), font(20, "italic"), font(20), font(20, "caps"), "400 20px KaTeX_Main"].map((f) => document.fonts.load(f, "Mm∀∃{∅}"))).then(faces, faces);
  wake();
  const host = root.host || box;
  // For the site and for the checks: to open a field or the chart, to read where things are, and to bring the picture to rest.
  host.space = {
    S, D, get layout() { return L; }, get field() { return S.z > 0 || at ? at : null; }, get playing() { return !!reel; }, get busy() { return busy(); }, get figures() { return figures; },
    seek(id) { const f = fieldOf(id); if (f && (f !== at || out)) { const g = o.go; o.go = null; enter(f); o.go = g; } return f; },
    pick(id) { if (id) this.seek(id); else if (at) leave(); },
    choose, get leaf() { return L && L.leaf ? aside : null; }, again() { aside.again(); },
    written() { log = []; render(); const out = log; log = null; return out; }, opened: (q) => opened(q == null ? S.t : q),
    travel, enter, leave, render, sheetUnder, fieldUnder, sheetAt: (q) => sheetAt(Math.max(0, q - S.t), ground()), prints: (q) => prints(q == null ? clamp(S.t, 0, LAST) : q, ground()), names: (q) => namesOn(q == null ? clamp(S.t, 0, LAST) : q, L.chart).map((n) => Object.assign(n, { w: textWidth(n.text, font(L.name, "caps")), h: L.name })),
    // straight to a state, with nothing left to move
    set(s) { halt(); for (const k in runs) delete runs[k]; bumps.clear(); lifts.clear(); hover = over = null; clearTimeout(dwell); seen = chosen = null; S.axes = 1; if (s.field !== undefined) { if (s.field) enter(s.field, true); else if (at) leave(true); S.z = s.field ? 1 : 0; page.classList.toggle("on", !!s.field); } if (s.t !== undefined) S.t = s.t; pinned = S.t % 1 !== 0; if (s.z !== undefined) S.z = s.z; if (s.axes !== undefined) S.axes = s.axes; for (const k in runs) delete runs[k]; place(); speak(); render(); stale = false; },
    // where every point is on the screen, for the plates that fly from here to their list and back
