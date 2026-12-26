// Everything that is drawn by hand, over the field: the chart, its things, their names, and what they open into.
import { things as ART } from "./things.js";
import { clamp, mix, step, ease } from "./camera.js";
import { LAST } from "./clock.js";

const TAU = Math.PI * 2, LIVES = { person: 24, crowd: 24, ant: 24, jellyfish: 24, dinosaur: 24, attractor: 20, eye: 24, book: 24, particle: 30, icosahedron: 20, pendulum: 30, dna: 20, molecule: 16, brain: 16, ship: 16, boat: 16, phone: 14, tree: 9, stone: 0, handAxe: 0, handprint: 0, tablet: 0, temple: 0, dolmen: 0, town: 0, quantifiers: 0, braces: 0, primes: 0, painting: 0, dice: 0, chip: 0, coins: 0 };

export function makeInk(canvas, D) {
  const c = canvas.getContext("2d"), css = getComputedStyle(document.documentElement); let K, dpr = 1, W = 1, H = 1;
  const v = (n) => css.getPropertyValue("--" + n).trim();
  const inks = () => { K = { paper: v("paper"), ink: v("ink"), ink2: v("ink-2"), muted: v("muted"), rule: v("rule"), rule2: v("rule-2"), hi: v("hi"), mind: v("mind"), maths: v("maths"), ochre: v("ochre"), geo: { brain: D.brain }, ui: v("f-ui"), caps: v("f-caps"), display: v("f-display"),
    tone: { matter: v("t-matter"), sea: v("t-sea"), warm: v("t-warm"), life: v("t-life"), mind: v("t-mind"), maths: v("t-maths"), mathsFlat: v("t-flat"), ochre: v("t-ochre") } }; K.person = K.ink; const n = parseInt(K.paper.slice(1), 16); K.dark = (n >> 16) + (n >> 8 & 255) + (n & 255) < 380; prints.clear(); return K; };

  // a drawing is inked once and printed many times. While it is growing or shrinking the last print is stretched a little
  const prints = new Map(), keep = new WeakMap(); let next = 0;
  function print(th, x, y, s, g, sec, still) {
    const e = D.extents[th.name] || [-0.75, 0.75, -0.75, 0.75], big = s * Math.max(e[1] - e[0], e[3] - e[2]); if (g <= 0 || s < 2 || x + e[1] * s < -9 || x + e[0] * s > W + 9 || y + e[3] * s < -9 || y + e[2] * s > H + 9) return;
    if (big > 520 || g < 1) { c.save(); c.translate(x, y); ART[th.name](c, s, still ? 3 : sec, K, g); c.restore(); return; }
    let p = keep.get(th); const fps = LIVES[th.name] ?? 13;
    if (!p) keep.set(th, p = { cv: document.createElement("canvas"), s: 0, t: -9, K: null });
    if (p.K !== K || Math.abs(s / p.s - 1) > (still === 2 ? 0.25 : 0.004) || (fps && !still && sec - p.t > 1 / fps)) {
      const pad = s * 0.12 + 3; p.l = -e[0] * s + pad; p.u = -e[2] * s + pad; p.w = p.l + e[1] * s + pad; p.h = p.u + e[3] * s + pad; const pw = Math.ceil(p.w * dpr), ph = Math.ceil(p.h * dpr), q = p.cv.getContext("2d");
      if (p.cv.width !== pw || p.cv.height !== ph) { p.cv.width = pw; p.cv.height = ph; } else { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, pw, ph); }
      q.setTransform(dpr, 0, 0, dpr, p.l * dpr, p.u * dpr); ART[th.name](q, s, still === 1 ? 3 : sec, K, 1); p.s = s; p.t = sec; p.K = K;
    }
    const k = s / p.s; c.drawImage(p.cv, x - p.l * k, y - p.u * k, p.cv.width / dpr * k, p.cv.height / dpr * k);
  }
  // words, with the paper round them so that no line runs through a letter
  const widths = new Map(), wide = (t, f) => { const k = f + t; if (!widths.has(k)) { c.font = f; widths.set(k, c.measureText(t).width); } return widths.get(k); };
  function word(t, x, y, f, col, o = {}) {
    if (o.a != null && o.a <= 0.01) return; c.save(); c.globalAlpha = o.a ?? 1; c.font = f; c.textAlign = o.align || "center"; c.textBaseline = "alphabetic"; if (o.turn) { c.translate(x, y); c.rotate(o.turn); x = y = 0; }
    if (o.hi) { const w = wide(t, f), h = o.size || 13, l = o.align === "left" ? x : o.align === "right" ? x - w : x - w / 2; c.fillStyle = K.hi; if (K.dark) c.fillRect(l, y + 3, w, 1.6); else c.fillRect(l - 1, y - h * 0.26, w + 2, h * 0.46); }
    if (o.halo !== 0) { c.lineJoin = "round"; c.lineWidth = o.halo || 4; c.strokeStyle = o.under || K.paper; if (!(o.hi && !K.dark)) c.strokeText(t, x, y); } c.fillStyle = col; c.fillText(t, x, y); c.restore();
  }
  const line = (w, col, f, a = 1) => { c.beginPath(); f(); c.lineWidth = w; c.strokeStyle = col; c.globalAlpha = a; c.stroke(); c.globalAlpha = 1; };
  const snap = (x) => Math.round(x * dpr) / dpr;

  function draw(S) {                       // S: the page as it is now. Gives back what can be touched and what the field must go round
    const { world: w, cam, clock, sec, still } = S, X = cam.X, Y = cam.Y, k = cam.k, s0 = cam.s, t = clock.t, hits = [], room = [], u = S.u;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.lineCap = "butt";
    const caps = `400 ${u.caps}px ${K.caps}`, it = `italic 400 ${u.small}px ${K.ui}`, ui = `400 ${u.text}px ${K.ui}`;
    const clear = (x, y, rx, ry) => { if (x > -rx * 3 && x < W + rx * 3 && y > -ry * 3 && y < H + ry * 3) room.push([x, y, rx, ry]); };
    const near = step(1.5, 2.4, k), busy = u.wide || !S.pick, roomy = step(0.5, 0.62, s0), l = X(0), r = X(w.W), top = Y(0), foot = Y(w.H), inMaths = S.inMaths;

    // ---- the pile of ages. A sheet is as wide as the universe was, and they lie back to the right, so that the one edge is the curve of its growth
    const rows = S.rows, pile = 1 - step(2.2, 3.4, k); w.touch = [];
    if (pile > 0 && top > -300) {
      const head = u.head * k, y0 = top - head, slotY = (q) => y0 - q * rows * k, right = (q) => r + u.lean * k * q, left = (q) => right(q) - w.breadth(t, q) * s0, end = LAST - t;
      // the paper of the pile, with its one edge the curve
      const edge = []; for (let i = 0, n = 72; i <= n && end > 0; i++) { const q = end * i / n; edge.push([left(q), slotY(q)]); }
      if (end > 0.02) {
        c.beginPath(); edge.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.lineTo(right(end), slotY(end)); c.lineTo(r, y0); c.closePath(); c.fillStyle = K.paper; c.globalAlpha = pile * 0.62; c.fill(); c.globalAlpha = 1;
        const lay = (i, a) => { const q = i - t, x = left(q), y = snap(slotY(q)); line(0.8, K.ink, () => { c.moveTo(x, y); c.lineTo(right(q), y); }, a); };
        for (let i = Math.floor(t) + 1; i <= LAST; i++) {
          const q = i - t, y = slotY(q), h = rows * k, sh = D.sheets[i], a = pile * step(0.55, 1, q) * step(0.75, 0.9, k) * roomy, fits = wide(sh.what, it) + wide(sh.when, `400 ${u.small - 0.5}px ${K.ui}`) + 26 < right(q) - left(q), x = left(q - 0.5), over = S.over === i, small = right(q) - x < (r - l) * 0.42, ty = y + h * 0.77, f2 = `400 ${u.small - 0.5}px ${K.ui}`;
          if (over) { c.beginPath(); for (let j = 0; j <= 8; j++) { const z = q - j / 8; if (z >= 0) c.lineTo(left(z), slotY(z)); } c.lineTo(right(Math.max(0, q - 1)), slotY(Math.max(0, q - 1))); c.lineTo(right(q), y); c.closePath(); c.fillStyle = K.hi; c.globalAlpha = pile * 0.8; c.fill(); c.globalAlpha = 1; }
          lay(i, pile * 0.75);
          // a sheet too small to be written on has its words beside it, and a fine line to it
          const wh = wide(sh.what, it), wn = wide(sh.when, f2);
          if (!small && left(q) + 14 + wh < right(q)) { word(sh.what, left(q) + 7, ty, it, K.ink2, { align: "left", a, halo: 3 }); if (fits) word(sh.when, right(q - 0.5) - 6, ty, f2, K.ink2, { align: "right", a, halo: 3 }); }
          else if (right(q - 1) - left(q - 1) > (r - l) * 0.42) { const out = left(q - 1) - 9 - wh > 6; word(sh.what, out ? left(q - 1) - 9 : right(q - 0.5) - wn - 16, out ? ty : y + h * 0.93, it, K.ink2, { align: "right", a, halo: 2 }); if (h > 14.5) word(sh.when, right(q - 0.5) - 6, y + h * 0.93, f2, K.ink2, { align: "right", a, halo: 2 }); }
          else { const ex = x - 14, nw = wide(sh.when, f2); line(0.7, K.muted, () => { c.moveTo(ex + 2, y + h * 0.52); c.lineTo(x - 3, y + h * 0.52); }, a); word(sh.when, ex - 2, ty, f2, K.ink2, { align: "right", a, halo: 3, hi: over, size: u.small }); word(sh.what, ex - nw - 12, ty, it, K.ink2, { align: "right", a, halo: 3, hi: over, size: u.small }); }
          w.touch.push({ i, y, h });
        }
        line(0.8, K.ink, () => { c.moveTo(r, y0); c.lineTo(right(end), slotY(end)); }, pile * 0.75); c.lineJoin = "round";
        line(1.9, K.ink, () => edge.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))), pile);
        const tip = edge[edge.length - 1]; c.globalAlpha = pile; c.fillStyle = K.ink; c.beginPath(); c.arc(tip[0], tip[1], 2.6, 0, TAU); c.fill(); c.globalAlpha = 1;
        { const q = clamp(5.4 - t, 0, end); word("Time", left(q) - 12, slotY(q - 0.7), `400 ${u.big}px ${K.display}`, K.ink, { a: pile * step(0.7, 0.9, k) * (1 - step(2.2, 3.4, t)), align: "right", halo: 5 }); }
      }
      // the sheet on top says what age it is
      const a = pile * step(0.7, 0.9, k), i = Math.round(t), sh = D.sheets[i], hy = y0 + head * 0.70, on = Math.abs(t - i) < 0.12;
      line(0.9, K.ink, () => { c.moveTo(l, snap(y0)); c.lineTo(r, snap(y0)); }, pile); word(sh.what, l + 8, hy, it, K.ink2, { align: "left", a: a * (1 - step(0.2, 0.5, Math.abs(t - i))), halo: 3 });
      word(on ? (i ? sh.when : "Today") : clock.when(), r - 7, hy, `400 ${u.text + 2}px ${K.ui}`, K.ink, { align: "right", hi: true, size: u.text + 2, a, halo: 3 });
      w.touch.push({ i, y: y0, h: head });
    }

    // ---- the chart
    line(1.6, K.ink, () => { c.moveTo(snap(l), top - u.head * k); c.lineTo(snap(l), snap(foot)); c.lineTo(r, snap(foot)); }); line(0.9, K.ink, () => { c.moveTo(snap(r), top - u.head * k); c.lineTo(snap(r), foot); });
    const name = step(0.72, 0.9, k) * roomy;
    if (name > 0 && k < 6) {
      const a = name * (1 - step(2.6, 4, k)), ax = clamp(l, 40, W);
      for (const [x, n] of D.scale[w.key]) { line(0.9, K.ink, () => { c.moveTo(X(x), foot); c.lineTo(X(x), foot + 5); }, a); word(n, X(x), foot + 6 + u.small, it, K.ink2, { a, under: K.tone.mathsFlat }); }
      if (busy) word("Scale", l, foot + 12 + u.small + u.big, `400 ${u.big}px ${K.display}`, K.ink, { align: "left", a, under: K.tone.mathsFlat }); if (busy && r - l > 300) word("how large a thing is", l + u.big * 2.35, foot + 12 + u.small + u.big, it, K.ink2, { align: "left", a, under: K.tone.mathsFlat });
      for (const [y, n] of D.levels[w.key]) if (Y(y) > 60) word(n, l - 7, Y(y), it, K.muted, { turn: -Math.PI / 2, a });
      const cy = Y(w.line) - 8; word("Complexity", l - u.small - 11, cy, `400 ${u.big}px ${K.display}`, K.ink, { turn: -Math.PI / 2, align: "left", a }); word("how organised a thing is", l - u.small - 11, cy - u.big * 4.75, it, K.ink2, { turn: -Math.PI / 2, align: "left", a });
      if (W > 700) clear(l - u.small - 14, cy - 90, 16, 110);
    }
    // physics runs the whole way across, and what it shares with mathematics is its own floor
    { const y = Y(w.H - (w.wide ? 15 : 11)), a = name * (1 - step(3, 5, k)), n = "Physics", pw = wide(n, caps) / 2 + 9, m = (l + r) / 2; line(1, K.ink, () => { c.moveTo(l + 8, y); c.lineTo(m - pw, y); c.moveTo(m + pw, y); c.lineTo(r - 8, y); c.moveTo(l + 8, y - 4); c.lineTo(l + 8, y + 4); c.moveTo(r - 8, y - 4); c.lineTo(r - 8, y + 4); }, a); word(n, m, y + u.caps * 0.32, caps, K.ink, { a, hi: S.lit.has("physics"), size: u.caps, under: K.tone.mathsFlat }); if (a > 0.5) hits.push({ x: m - pw, y: y - 16, w: pw * 2, h: 32, field: "physics", th: w.find("atom") });
      const ma = roomy * step(0.5, 0.75, k) * (1 - step(7, 10, k)), mx = X(w.wide ? 24 : 12), my = Y(w.string.y) + 4; word("Mathematical physics", mx, my, `400 ${u.caps + 1}px ${K.caps}`, K.maths, { align: "left", a: ma, under: K.tone.mathsFlat, hi: S.lit.has("lap"), size: u.caps + 1 }); const mw = wide("Mathematical physics", `400 ${u.caps + 1}px ${K.caps}`); clear(mx + mw / 2, my - 5, mw / 2 + 8, 10); if (ma > 0.5) hits.push({ x: mx - 6, y: my - 24, w: mw + 12, h: 40, lap: true });
      if (w.wide && k > 1.05) word("the part of mathematics that physics is written in", mx, my + u.small + 6, it, K.ink2, { align: "left", a: step(1.06, 1.16, k) * ma, under: K.tone.mathsFlat }); }

    // ---- mathematics, going on far past the chart
    { const a = name * (1 - near), big = Math.round(u.big * 1.18), y = foot + 14 + u.small + u.big; if (a > 0 && busy) { word("Mathematics", r, y, `400 ${big}px ${K.display}`, K.maths, { align: "right", a, under: K.tone.mathsFlat }); if (cam.h - y > 20) hits.push({ x: r - big * 5, y: y - big, w: big * 5, h: big + 14, ground: true }); }
    }
    const gs = step(w.wide ? 0.30 : 0.42, w.wide ? 0.42 : 0.62, k), m0 = w.maths;
    if (Y(m0.b) > 0 && Y(m0.t) < H && (inMaths || k < 0.95)) {
      line(0.8, K.maths, () => { for (const [a, b] of w.lines) { const ax = X(a.x), ay = Y(a.y), bx = X(b.x), by = Y(b.y), my = (ay + by) / 2; c.moveTo(ax, ay); c.bezierCurveTo(ax, my, bx, my, bx, by); } }, 0.75 * step(0.2, 0.32, k));
      for (const p of w.ground) { const x = X(p.x), y = Y(p.y); if (x < -90 || x > W + 90 || y < -20 || y > H + 20) continue; c.fillStyle = K.maths; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill(); clear(x, y + 12, 36, 12);
        const lines = gs > 0 ? split(p.name, k > 1.4 ? 99 : 13) : []; lines.forEach((n, i) => word(n, x, y + u.text + 3 + i * (u.text + 2), ui, K.ink, { a: gs, under: K.tone.mathsFlat, hi: p.have, size: u.text })); if (gs > 0.5) hits.push({ x: x - 46, y: y - 14, w: 92, h: 44, plate: p.id }); }
    }

    // ---- ideas have no size: they are in the mind
    { const [mx, my, mw, mh] = w.L.mind, f = w.L.from, x = X(mx), y = Y(my), g = 1 - step(1.55, 2.0, t); if (g > 0 && k < 12) { const ww = mw * s0, hh = mh * s0; c.globalAlpha = g; c.fillStyle = K.tone.mind; c.globalAlpha = 0.5 * g; c.beginPath(); c.rect(x, y, ww, hh); c.fill(); c.beginPath(); c.moveTo(x + ww * 0.30, y + hh); c.lineTo(X(f[0]), Y(f[1])); c.lineTo(x + ww, y + hh); c.closePath(); c.fill(); line(0.9, K.mind, () => { c.rect(x, y, ww, hh); c.moveTo(x + ww * 0.30, y + hh); c.lineTo(X(f[0]), Y(f[1])); c.lineTo(x + ww, y + hh); }, g); word("ideas have no size", x + ww / 2, y + u.small + 5, it, K.mind, { a: g * name * (1 - near), halo: 0 }); } }

    // ---- the things
    let earth = null; const mode = still ? 1 : cam.flight || S.pinching ? 2 : 0;
    for (const th of w.things) {
      let g = w.here(t, th); if (th.inner) g *= step(1.9, 2.6, k); if (th.ground) g *= step(0.24, 0.34, k) * Math.max(1 - step(0.62, 0.82, k), step(1.3, 1.9, k)); if (g <= 0) continue; const x = X(th.x), y = Y(th.y), s = th.s * s0, e = D.extents[th.name] || [-0.7, 0.7, -0.6, 0.6];
      if (th.globe) { if (x > -s && x < W + s && y > -s && y < H + s) earth = { x, y, r: s / 2, g }; }
      else { print(th, x, y, s, g, sec, mode); if (s < Math.min(W, H) * 1.4) clear(x + (e[0] + e[1]) / 2 * s, y + (e[2] + e[3]) / 2 * s, Math.max(6, (e[1] - e[0]) * s * 0.56) * g + 0.01, Math.max(6, (e[3] - e[2]) * s * 0.56) * g + 0.01); }
      if (g > 0.5) { const p = Math.max(8, 20 - s * 0.2); hits.push({ x: x + e[0] * s - p, y: y + e[2] * s - p, w: (e[1] - e[0]) * s + 2 * p, h: (e[3] - e[2]) * s + 2 * p, field: th.field, th, on: th.ground ? "ground" : "" }); }
    }
    // ---- their fields
    const i = Math.round(t), na = name * (1 - step(1.9, 2.5, k)); if (na > 0) for (const n of w.names) { const a = na * Math.min(n.on[0] >= 9 ? 1 : 1 - step(n.on[0] + 0.2, n.on[0] + 0.6, t), n.on[1] ? step(n.on[1] - 0.6, n.on[1] - 0.2, t) : 1); if (a <= 0) continue; const f = D.fields[n.field], x = X(n.x), y = Y(n.y) - (w.wide ? 5 : 2), tw = wide(f.name, caps), hue = ["mathematics", "logic"].includes(n.field) ? K.maths : ["arts", "language", "economics", "society", "history", "computing", "psychology", "philosophy"].includes(n.field) ? K.mind : K.ink; word(f.name, x, y, caps, hue, { align: n.left ? "left" : "center", a, hi: S.lit.has(n.field), size: u.caps, halo: 3.5 }); const cx = n.left ? x + tw / 2 : x; clear(cx, y - 4, (tw / 2 + 7) * a, 9 * a + 0.01); if (a > 0.5) hits.push({ x: cx - tw / 2 - 6, y: y - 18, w: tw + 12, h: 30, field: n.field, th: w.find(w.main[n.field]) || w.find(n.field === "mathematics" ? "icosahedron" : "eye") }); }
    // ---- what a thing opens into
    if (k > 1.6) for (const q of w.stands) { const s = q.t.s * s0, a = Math.min(w.here(t, q.t), step(q.t.inner ? 48 : 92, q.t.inner ? 74 : 130, s)) * (1 - step(u.wide ? 900 : 620, u.wide ? 1500 : 1100, s)); if (a <= 0) continue; const x = X(q.t.x), e = D.extents[q.t.name] || [0, 0, 0, 0.55]; let y = Y(q.t.y) + (q.t.globe ? 0.55 : e[3]) * s + 8 + u.text; if (x < -90 || x > W + 90 || y > H + 90) continue;
      if (!q.t.inner) { word(D.fields[q.field].name, x, y + 2, `400 ${u.caps + 2}px ${K.caps}`, K.ink, { a }); y += u.text + 9; }
      for (const id of q.plates) for (const [n, part] of split(D.plates[id].name, 19).map((v, i) => [v, i])) { const tw = wide(n, ui), have = D.plates[id].have; word(n, x, y, ui, K.ink, { a, hi: have, size: u.text }); if (!have) line(0.7, K.rule2, () => { c.moveTo(x - tw / 2, y + 3.5); c.lineTo(x + tw / 2, y + 3.5); }, a); clear(x, y - 4, (tw / 2 + 8) * a, 9 * a + 0.01); if (a > 0.6) hits.push({ x: x - tw / 2 - 8, y: y - u.text - 4, w: tw + 16, h: u.text + 11, plate: id }); y += part || split(D.plates[id].name, 19).length === 1 ? u.text + 8 : u.text + 2; } }

    // ---- maps of ideas
    for (const m of w.maps) maps(m, S, u, hits, clear);

    // ---- the string
    strings(S, u, hits);
    // nothing is drawn where the page speaks: the name at the top, the words in the corner, the mini-map
    if (k > 1.05 || S.inMaths) { c.save(); c.globalCompositeOperation = "destination-out"; const g = c.createLinearGradient(0, u.bar * 0.72, 0, u.bar * 1.25); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, W, u.bar * 1.25); for (const b of S.quiet) { c.filter = "none"; for (let i = 0; i < 5; i++) { const q = 22 - i * 5; c.globalAlpha = 0.36; c.beginPath(); c.roundRect(b.x - q, b.y - q, b.w + 2 * q, b.h + 2 * q, 14); c.fillStyle = "#000"; c.fill(); } } c.restore(); }
    return { hits, room, earth };
  }

  function split(n, max) { if (n.length <= max) return [n]; const ws = n.split(" "), o = [""]; for (const q of ws) { if ((o[o.length - 1] + " " + q).trim().length > max && o[o.length - 1]) o.push(q); else o[o.length - 1] = (o[o.length - 1] + " " + q).trim(); } return o; }

  function maps(m, S, u, hits, clear) {
    const { cam, world: w } = S, z = m.s * cam.s, a = step(0.16, 0.34, z), X = cam.X, Y = cam.Y; if (a <= 0 || X(m.x + m.w / 2) < -60 || X(m.x - m.w / 2) > W + 60 || Y(m.y + m.h / 2) < -60 || Y(m.y - m.h / 2) > H + 60) return;
    const R = clamp(z * 11, 2.2, 11), lit = S.path && S.path.map === m.id ? S.path.ids : null, ground = m.id === "geometry" ? K.tone.mathsFlat : K.paper, names = step(0.55, 0.8, z), nodes = Object.values(m.nodes);
    const link = (A, B) => { const ax = X(A.x), ay = Y(A.y), bx = X(B.x), by = Y(B.y), h = (bx - ax) * 0.5; c.moveTo(ax, ay); c.bezierCurveTo(ax + h, ay, bx - h, by, bx, by); };
    if (lit) line(7, K.hi, () => { for (const n of nodes) for (const q of n.needs) if (m.nodes[q] && lit.has(n.id) && lit.has(q)) link(m.nodes[q], n); }, a * (K.dark ? 0.45 : 1));
    line(clamp(z * 1.3, 0.6, 1.15), K.ink, () => { for (const n of nodes) for (const q of n.needs) if (m.nodes[q]) link(m.nodes[q], n); }, a * 0.85);
    for (const n of nodes) { const x = X(n.x), y = Y(n.y); if (x < -90 || x > W + 90 || y < -40 || y > H + 40) continue; clear(x, y + (names > 0.5 ? 10 : 0), names > 0.5 ? 40 : R * 1.7, names > 0.5 ? 26 : R * 1.7);
      c.globalAlpha = a; c.fillStyle = lit && lit.has(n.id) ? K.hi : K.paper; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.setLineDash(n.written ? [] : [2, 2.4]); line(1.1, K.ink, () => c.arc(x, y, R, 0, TAU), a); c.setLineDash([]); if (S.idea === n.id) line(2, K.ink, () => c.arc(x, y, R + 4, 0, TAU), a); if (R > 6) { c.fillStyle = K.ink; c.globalAlpha = a; c.beginPath(); c.arc(x, y, R * 0.22, 0, TAU); c.fill(); } c.globalAlpha = 1;
      if (names > 0) split(n.title, 15).forEach((q, i) => word(q, x, y + R + u.text + i * (u.text + 1), `400 ${u.text - 0.5}px ${K.ui}`, n.written ? K.ink : K.muted, { a: names, under: ground }));
      if (a > 0.6 && z > 0.3) { const q = Math.max(22, R + 6); hits.push({ x: x - q, y: y - q, w: q * 2, h: q * 2 + (names > 0.5 ? 14 : 0), idea: n, map: m, first: true }); } }
  }

  // where the string of the violin runs, on the drawing of the violin as it hangs just now
  function onViolin(S) { const th = S.world.violin, s = th.s * S.cam.s, k = s * 1.16, a = 0.52 + 0.022 * Math.sin((S.still ? 3 : S.sec) * 1.1), p = (x, y) => [S.cam.X(th.x) + (x * Math.cos(a) - y * Math.sin(a)) * k, S.cam.Y(th.y) + (x * Math.sin(a) + y * Math.cos(a)) * k]; return { a: p(0.006, -0.37), b: p(0.009, 0.232), k }; }
  function strings(S, u, hits) {
    const { cam, world: w, string: q, sec } = S, z = w.string, A = [cam.X(z.ax), cam.Y(z.y)], B = [cam.X(z.bx), cam.Y(z.y)], long = B[0] - A[0], V = onViolin(S), va = step(120, 260, V.k) * w.here(S.clock.t, w.violin);
    const run = (a, b, weight, big, col) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); line(weight, col, () => { for (let i = 0; i <= 90; i++) { const v = i / 90, d = q.at(v) * big; c.lineTo(a[0] + dx * v - dy * d, a[1] + dy * v + dx * d); } }); return l; };
    // the same line, on its way from one to the other
    if (S.journey > 0) { const e = [V.a[0], V.a[1]], g = S.journey, path = () => { const n = 80; for (let i = 0; i <= n * g; i++) { const v = i / n, x = mix(z.bx, w.violin.x, v) + (w.wide ? 60 : 34) * Math.sin(v * Math.PI) , y = mix(z.y, w.violin.y, ease(v)); c.lineTo(cam.X(x) + (V.b[0] - cam.X(w.violin.x)) * v, cam.Y(y) + (V.b[1] - cam.Y(w.violin.y)) * v); } }; c.lineJoin = "round"; line(5, K.hi, path, K.dark ? 0.6 : 1); line(1.3, K.ink, path); }
    if (B[0] > -40 && A[0] < W + 40 && A[1] > -40 && A[1] < H + 40) {
      if (S.journey > 0 || (q.live && long > 150)) run(A, B, Math.min(6, long / 60 + 3), 1, K.hi); c.lineCap = "round"; run(A, B, clamp(long / 260, 1.2, 2.6), 1, K.ink); c.lineCap = "butt";
      const r = clamp(long / 130, 2, 5); for (const p of [A, B]) { c.fillStyle = K.ink; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill(); }
      const a = step(150, 260, long); if (a > 0) { word("Waves", (A[0] + B[0]) / 2, A[1] - clamp(long * 0.05, 14, 30), `400 ${u.caps + 1}px ${K.caps}`, K.maths, { a: a * (q.live ? 0 : 1), under: K.tone.mathsFlat }); hits.push({ x: A[0], y: A[1] - long * 0.13 - 12, w: long, h: long * 0.26 + 24, string: [A, B], first: true }); } else if (cam.k > 0.75) hits.push({ x: A[0] - 6, y: A[1] - 22, w: long + 12, h: 40, waves: true });
    }
    if (va > 0) { if (q.live) run(V.a, V.b, 4, 0.8, K.hi); run(V.a, V.b, 1.5, 0.8, K.mind); hits.push({ x: Math.min(V.a[0], V.b[0]) - 46, y: Math.min(V.a[1], V.b[1]), w: Math.abs(V.a[0] - V.b[0]) + 92, h: Math.abs(V.a[1] - V.b[1]), string: [V.a, V.b], first: true }); }
  }

  // the whole of it, at the size of a stamp, with the place marked
  function mini(cv, S) {
    const w = S.world, q = cv.getContext("2d"), bw = cv.clientWidth, bh = cv.clientHeight; if (!bw) return; if (cv.width !== Math.round(bw * dpr)) { cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); } q.setTransform(dpr, 0, 0, dpr, 0, 0); q.clearRect(0, 0, bw, bh);
    const top = -40 * (w.wide ? 1.4 : 1), k = Math.min((bw - 2) / (w.maths.r - w.maths.l), (bh - 2) / (w.maths.b - top)), X = (x) => bw - 1 + (x - w.maths.r) * k, Y = (y) => 1 + (y - top) * k;
    q.fillStyle = K.tone.mathsFlat; q.fillRect(X(w.maths.l), Y(w.maths.t), (w.maths.r - w.maths.l) * k, (w.maths.b - w.maths.t) * k); q.lineWidth = 0.9; q.strokeStyle = K.maths; q.strokeRect(X(w.maths.l), Y(w.maths.t), (w.maths.r - w.maths.l) * k, (w.maths.b - w.maths.t) * k); q.strokeStyle = K.ink; q.globalAlpha = 0.9; q.fillStyle = K.paper; q.fillRect(X(0), Y(top), w.W * k, (w.maths.t - top) * k); q.strokeRect(X(0), Y(top), w.W * k, (w.H - top) * k); q.globalAlpha = 1;
    q.fillStyle = K.maths; for (const p of w.ground) q.fillRect(X(p.x) - 0.8, Y(p.y) - 0.8, 1.6, 1.6); q.fillStyle = K.ink; for (const t of w.things) if (!t.ground && !t.inner && t.to === 0) q.fillRect(X(t.x) - 0.7, Y(t.y) - 0.7, 1.4, 1.4);
    const x = clamp(X(S.cam.x), 3, bw - 3), y = clamp(Y(S.cam.y), 3, bh - 3); q.fillStyle = K.hi; q.beginPath(); q.arc(x, y, 5, 0, TAU); q.fill(); q.lineWidth = 1.2; q.strokeStyle = K.ink; q.stroke(); q.fillStyle = K.ink; q.beginPath(); q.arc(x, y, 1.5, 0, TAU); q.fill();
  }
  return { draw, mini, inks, size(w, h, d) { W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); widths.clear(); }, forget: () => widths.clear() };
}
