/* sim: orbits.js */
(function(){
/* Faddeev–Popov in two dimensions.
   Field space R², gauge group SO(2) acting by rotation, so the orbits are circles. The weight e^{−S(r)} is
   gauge invariant. A gauge slice is a curve G(x) = 0, oriented outwards with G > 0 on its left. Then
     Z = ∫ d²x e^{−S} = 2π ∫ d²x δ(G) |∂G/∂θ| e^{−S} = 2π ∫_slice |dr| r e^{−S}
   when the slice meets every orbit once. Where it meets an orbit several times (Gribov copies) |det| overcounts;
   the signed determinant ∂G/∂θ has the sign of dr along the slice, and the signed count is the intersection
   number of slice and orbit, so 2π ∫_slice dr r e^{−S} = 2π [W(r_end) − W(r_start)], W(r) = ∫_0^r ρ e^{−S(ρ)} dρ. */
TS.sim("orbits", {
  title: "Integrating over gauge orbits in two dimensions",
  hint: "hover to pick an orbit; drag the plane to rotate the slice",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * PI;
    const L = 3.3, RMAX = 6.5;
    const fx = (v, d) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; };

    /* ---------- the weight and its cumulative integral W(r) ---------- */
    const WEIGHTS = {
      ring: { S: (r) => (r - 2) * (r - 2) / (2 * 0.32 * 0.32), label: "ring" },
      gauss: { S: (r) => 0.5 * r * r, label: "Gaussian" },
    };
    let weight = WEIGHTS[opts.weight] ? opts.weight : "ring";
    const NW = 13000, DR = RMAX / NW;
    let Wtab = new Float64Array(NW + 1), Zexact = 0;
    function tabulate() {
      const S = WEIGHTS[weight].S, f = (r) => r * Math.exp(-S(r));
      Wtab[0] = 0;
      for (let i = 0; i < NW; i++) { const a = i * DR, b = a + DR; Wtab[i + 1] = Wtab[i] + (DR / 6) * (f(a) + 4 * f(a + DR / 2) + f(b)); }
      Zexact = TAU * Wtab[NW];
    }
    const Wf = (r) => { if (r <= 0) return 0; if (r >= RMAX) return Wtab[NW]; const x = r / DR, i = Math.floor(x), t = x - i; return Wtab[i] + (Wtab[i + 1] - Wtab[i]) * t; };
    const orbitWeight = (r) => TAU * r * Math.exp(-WEIGHTS[weight].S(r)); // 2πr e^{−S}: the weight of the whole orbit at radius r

    /* ---------- slices: polylines from the start outwards ---------- */
    let mode = ["ray", "spiral", "wiggly", "line", "draw"].includes(opts.slice) ? opts.slice : "wiggly";
    let theta0 = (opts.theta != null ? +opts.theta : 30) * PI / 180;
    let drawn = null;
    function polyOf(rOf, thOf, tMax, n) { const pts = []; for (let i = 0; i <= n; i++) { const t = (tMax * i) / n, r = rOf(t), th = thOf(t); pts.push([r * Math.cos(th), r * Math.sin(th)]); } return pts; }
    function slicePoints() {
      if (mode === "ray") return polyOf((t) => t, () => theta0, RMAX, 1300);
      if (mode === "line") { // the zero set of the smooth real function G = −x sin θ₀ + y cos θ₀: a whole line through the origin
        const pts = [], n = 2600;
        for (let i = 0; i <= n; i++) { const u = -RMAX + (2 * RMAX * i) / n; pts.push([u * Math.cos(theta0), u * Math.sin(theta0)]); }
        return pts;
      }
      if (mode === "spiral") {
        const a = twist.value, pts = [];
        let r = 0;
        while (r < RMAX && pts.length < 40000) { const th = theta0 + a * r; pts.push([r * Math.cos(th), r * Math.sin(th)]); r += 0.006 / Math.sqrt(1 + a * a * r * r); }
        pts.push([RMAX * Math.cos(theta0 + a * RMAX), RMAX * Math.sin(theta0 + a * RMAX)]);
        return pts;
      }
      if (mode === "wiggly") {
        const A = fold.value, c = 2, s = 0.45;
        return polyOf((t) => t - A * (t - c) * Math.exp(-((t - c) ** 2) / (2 * s * s)), (t) => theta0 + 0.5 * Math.sin(1.6 * t) + 0.12 * t, RMAX, 4000);
      }
      return drawn || [];
    }

    let slice = null;
    const NG = 1300, DG = RMAX / NG;
    const Ncount = new Int32Array(NG + 1), Icount = new Int32Array(NG + 1);
    function analyse() {
      const pts = slicePoints(), rr = pts.map((p) => Math.hypot(p[0], p[1]));
      let zAbs = 0, zSgn = 0, zNaive = 0;
      Ncount.fill(0); Icount.fill(0);
      const dN = new Int32Array(NG + 2), dI = new Int32Array(NG + 2);
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = rr[i], b = rr[i + 1], dW = Wf(b) - Wf(a);
        zAbs += Math.abs(dW); zSgn += dW;
        const ds = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), rm = 0.5 * (a + b);
        zNaive += ds * orbitWeight(rm);
        if (a === b) continue;
        const lo = Math.min(a, b), hi = Math.max(a, b), j0 = Math.floor(lo / DG) + 1, j1 = Math.min(NG, Math.floor(hi / DG));
        if (j1 >= j0) { const sg = b > a ? 1 : -1; dN[j0] += 1; dN[j1 + 1] -= 1; dI[j0] += sg; dI[j1 + 1] -= sg; }
      }
      let n = 0, m = 0;
      for (let j = 0; j <= NG; j++) { n += dN[j]; m += dI[j]; Ncount[j] = n; Icount[j] = m; }
      slice = { pts, rr, zAbs: TAU * zAbs, zSgn: TAU * zSgn, zNaive };
    }
    const countsAt = (r) => { const j = M.clamp(Math.round(r / DG), 0, NG); return { N: Ncount[j], I: Icount[j] }; };

    /* ---------- card ---------- */
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.86), 270, 440);
    const cvL = k.canvas(left, { height: HT, drag: true });
    const cvR = k.canvas(right, { height: HT });
    const plot = k.plot(cvR, { x: [0, 3.6], y: [0, 1], xlabel: "orbit radius r", ylabel: "weight of the orbit × multiplicity" });

    const sel = k.select(ui.controls, { label: "slice", value: mode, options: [
      { value: "ray", label: "ray" }, { value: "spiral", label: "spiral θ = θ₀ + a r" },
      { value: "wiggly", label: "folded curve" }, { value: "line", label: "whole line (G real)" }, { value: "draw", label: "draw your own" }] });
    const twist = k.slider(ui.controls, { label: "twist $a$", min: -4, max: 4, step: 0.05, value: opts.a != null ? +opts.a : 1.5, fmt: (v) => fx(v, 2) });
    const fold = k.slider(ui.controls, { label: "fold", min: 0, max: 3, step: 0.05, value: opts.fold != null ? +opts.fold : 2.5, fmt: (v) => v.toFixed(2) });
    const wsel = k.select(ui.controls, { label: "weight", value: weight, options: [{ value: "ring", label: "ring" }, { value: "gauss", label: "Gaussian" }] });
    const ro = k.readout(ui.readout);
    const hintEl = ui.head.querySelector(".sim-hint");
    let rStar = 2.0;

    function syncControls() {
      twist.el.style.display = mode === "spiral" ? "" : "none";
      fold.el.style.display = mode === "wiggly" ? "" : "none";
      hintEl.textContent = mode === "draw" ? "drag in the plane to draw a slice, starting where you like" : "hover to pick an orbit; drag the plane to rotate the slice";
    }

    /* ---------- left: the plane ---------- */
    const off = document.createElement("canvas"), offCtx = off.getContext("2d");
    const NH = 200;
    off.width = NH; off.height = NH;
    let heatDirty = true;
    function renderHeat() {
      const c = k.colors(), img = offCtx.createImageData(NH, NH), d = img.data, S = WEIGHTS[weight].S;
      const pan = c.rgb(c.panel);
      for (let j = 0; j < NH; j++) for (let i = 0; i < NH; i++) {
        const x = -L + (2 * L * (i + 0.5)) / NH, y = L - (2 * L * (j + 0.5)) / NH, w = Math.exp(-S(Math.hypot(x, y)));
        const col = c.seqRGB(0.12 + 0.55 * w), a = 0.85 * w, o = 4 * (j * NH + i);
        d[o] = pan[0] + (col[0] - pan[0]) * a; d[o + 1] = pan[1] + (col[1] - pan[1]) * a; d[o + 2] = pan[2] + (col[2] - pan[2]) * a; d[o + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      heatDirty = false;
    }
    const G = { cx: 0, cy: 0, s: 1 };
    const X = (x) => G.cx + G.s * x, Y = (y) => G.cy - G.s * y;
    function drawPlane() {
      const ctx = cvL.ctx, c = k.colors(), W = cvL.width, H = cvL.height;
      G.cx = W / 2; G.cy = H / 2; G.s = (Math.min(W, H) - 16) / (2 * L);
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      if (heatDirty) renderHeat();
      ctx.save(); ctx.beginPath(); ctx.rect(X(-L), Y(L), 2 * L * G.s, 2 * L * G.s); ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, X(-L), Y(L), 2 * L * G.s, 2 * L * G.s);
      // orbits
      ctx.strokeStyle = c.muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.35;
      for (let r = 0.5; r < 4.7; r += 0.5) { ctx.beginPath(); ctx.arc(G.cx, G.cy, r * G.s, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
      // Gribov band: orbits met more than once
      ctx.fillStyle = c.alpha(c.bad, c.dark ? 0.18 : 0.12);
      ctx.strokeStyle = c.bad; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
      let j = 1;
      while (j <= NG) {
        if (Ncount[j] > 1) {
          const j0 = j; while (j <= NG && Ncount[j] > 1) j++;
          const r0 = j0 * DG, r1 = (j - 1) * DG;
          ctx.beginPath(); ctx.arc(G.cx, G.cy, r1 * G.s, 0, TAU); ctx.arc(G.cx, G.cy, r0 * G.s, 0, TAU, true); ctx.fill();
          ctx.beginPath(); ctx.arc(G.cx, G.cy, r1 * G.s, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.arc(G.cx, G.cy, r0 * G.s, 0, TAU); ctx.stroke();
        }
        j++;
      }
      ctx.setLineDash([]);
      // the highlighted orbit, with its direction of rotation
      ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(G.cx, G.cy, rStar * G.s, 0, TAU); ctx.stroke();
      const ah = -PI * 0.75, ax = X(rStar * Math.cos(ah)), ay = Y(rStar * Math.sin(ah)), tx = -Math.sin(ah), ty = -Math.cos(ah);
      ctx.fillStyle = c.ink2; ctx.beginPath(); ctx.moveTo(ax + tx * 7, ay + ty * 7); ctx.lineTo(ax - tx * 3 - ty * 5, ay - ty * 3 + tx * 5); ctx.lineTo(ax - tx * 3 + ty * 5, ay - ty * 3 - tx * 5); ctx.closePath(); ctx.fill();
      // the slice
      const P = slice.pts;
      if (P.length > 1) {
        ctx.strokeStyle = c.accent; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(X(P[0][0]), Y(P[0][1]));
        for (let i = 1; i < P.length; i++) ctx.lineTo(X(P[i][0]), Y(P[i][1]));
        ctx.stroke();
        // orientation arrow at the first point where the slice leaves r ≈ 2.9 (inside the view)
        let ia = P.length - 2, passed = slice.rr[0] < 2.95;
        for (let i = 1; i < P.length - 1; i++) { if (slice.rr[i] < 2.95) passed = true; else if (passed && slice.rr[i] > 2.95) { ia = i; break; } }
        const bx = X(P[ia][0]), by = Y(P[ia][1]); let dx = X(P[ia + 1][0]) - X(P[ia - 1 >= 0 ? ia - 1 : 0][0]), dy = Y(P[ia + 1][1]) - Y(P[ia - 1 >= 0 ? ia - 1 : 0][1]);
        const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(bx + dx * 9, by + dy * 9); ctx.lineTo(bx - dx * 4 - dy * 6, by - dy * 4 + dx * 6); ctx.lineTo(bx - dx * 4 + dy * 6, by - dy * 4 - dx * 6); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(X(P[0][0]), Y(P[0][1]), 3.5, 0, TAU); ctx.fill();
      }
      // intersections of the highlighted orbit with the slice, coloured by the sign of ∂G/∂θ
      const hits = [];
      for (let i = 0; i + 1 < P.length; i++) {
        const a = slice.rr[i], b = slice.rr[i + 1];
        if ((a < rStar) !== (b < rStar)) { const t = (rStar - a) / (b - a); hits.push({ x: P[i][0] + t * (P[i + 1][0] - P[i][0]), y: P[i][1] + t * (P[i + 1][1] - P[i][1]), s: b > a ? 1 : -1 }); }
      }
      ctx.font = `600 11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      for (const h of hits) {
        const hx = X(h.x), hy = Y(h.y), col = h.s > 0 ? c.good : c.bad;
        ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(hx, hy, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, hy, 5, 0, TAU); ctx.fill();
        const ox = h.x / Math.hypot(h.x, h.y) || 1, oy = h.y / Math.hypot(h.x, h.y) || 0;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = 3; ctx.strokeStyle = c.panel; ctx.strokeText(h.s > 0 ? "+1" : "−1", hx + ox * 16, hy - oy * 16);
        ctx.fillStyle = col; ctx.fillText(h.s > 0 ? "+1" : "−1", hx + ox * 16, hy - oy * 16);
      }
      // origin: the one point every rotation fixes
      ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(G.cx, G.cy, 2.5, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.strokeRect(X(-L) + 0.5, Y(L) + 0.5, 2 * L * G.s - 1, 2 * L * G.s - 1);
      return hits;
    }

    /* ---------- right: weight per orbit times multiplicity ---------- */
    function drawPlot() {
      const c = k.colors(), xs = [], ex = [], ab = [], sg = [];
      let ymax = 0;
      for (let j = 0; j <= NG; j++) {
        const r = j * DG; if (r > 3.6) break;
        const w = orbitWeight(r);
        xs.push(r); ex.push(w); ab.push(w * Ncount[j]); sg.push(w * Icount[j]);
        ymax = Math.max(ymax, w, w * Ncount[j], Math.abs(w * Icount[j]));
      }
      const ymin = Math.min(0, ...sg);
      plot.set({ y: [ymin < 0 ? ymin * 1.15 : 0, ymax * 1.12 || 1] }).clear().frame();
      // Gribov band
      let j = 1;
      while (j < xs.length) { if (Ncount[j] > 1) { const j0 = j; while (j < xs.length && Ncount[j] > 1) j++; plot.band(xs[j0], xs[j - 1], { color: c.bad, alpha: c.dark ? 0.16 : 0.1 }); } j++; }
      plot.area(xs, ex, { color: c.ink, alpha: c.dark ? 0.14 : 0.08 });
      plot.line(xs, ex, { color: c.ink, width: 2 });
      plot.line(xs, ab, { color: c.series[1], width: 2 });
      plot.line(xs, sg, { color: c.series[0], width: 2.5, dash: [6, 6] });
      if (ymin < 0) plot.hline(0, { color: c.muted });
      plot.vline(rStar, { color: c.ink2, dash: [4, 4] });
    }

    function readouts(hits) {
      const rel = (z) => (Zexact > 0 ? `  (×${(z / Zexact).toFixed(3)})` : "");
      ro.set("ex", "exact $2\\pi\\!\\int r\\,\\dd r\\,e^{-S}$ =", Zexact.toFixed(4));
      ro.set("ab", "slice with FP $|\\det|$ =", slice.zAbs.toFixed(4) + rel(slice.zAbs));
      ro.set("sg", "slice with signed $\\det$ =", fx(slice.zSgn, 4) + rel(slice.zSgn));
      ro.set("nv", "slice, no FP factor (arc length) =", slice.zNaive.toFixed(4) + rel(slice.zNaive));
      const n = countsAt(rStar);
      ro.set("or", `orbit r = ${rStar.toFixed(2)}:`, `met ${n.N}×, intersection number ${n.I > 0 ? "+" : n.I < 0 ? "−" : ""}${Math.abs(n.I)}`);
    }
    function keys() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "weight $e^{-S}$", color: c.seq(0.5), swatch: true },
        { label: "slice $G=0$", color: c.accent },
        { label: "crossing with $\\partial G/\\partial\\theta\\gt 0$", color: c.good, swatch: true },
        { label: "with $\\partial G/\\partial\\theta\\lt 0$", color: c.bad, swatch: true },
        { label: "orbits met more than once", color: c.alpha(c.bad, 0.3), swatch: true },
        { label: "each orbit once: $2\\pi r e^{-S}$", color: c.ink },
        { label: "× crossings ($|\\det|$)", color: c.series[1] },
        { label: "× intersection number (signed)", color: c.series[0], dash: true },
      ]);
    }
    function drawAll() { const hits = drawPlane(); drawPlot(); readouts(hits); }
    function recompute() { analyse(); drawAll(); }

    /* ---------- interaction ---------- */
    const toData = (p) => [(p.x - G.cx) / G.s, (G.cy - p.y) / G.s];
    let drag = null;
    k.pointer(cvL, {
      down(p) {
        const q = toData(p);
        if (mode === "draw") { drag = { kind: "draw", pts: [q], last: p }; drawn = [q]; recompute(); return; }
        drag = { kind: "turn", ang: Math.atan2(q[1], q[0]) };
      },
      move(p) {
        const q = toData(p);
        if (!drag) return;
        if (drag.kind === "draw") {
          if (Math.hypot(p.x - drag.last.x, p.y - drag.last.y) < 2) return;
          const a = drag.pts[drag.pts.length - 1], n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 0.01));
          for (let i = 1; i <= n; i++) drag.pts.push([a[0] + ((q[0] - a[0]) * i) / n, a[1] + ((q[1] - a[1]) * i) / n]);
          drag.last = p; drawn = drag.pts; rStar = Math.hypot(q[0], q[1]); recompute();
        } else {
          const ang = Math.atan2(q[1], q[0]); let d = ang - drag.ang;
          if (d > PI) d -= TAU; if (d < -PI) d += TAU;
          theta0 += d; drag.ang = ang; recompute();
        }
      },
      up() { drag = null; },
      hover(p) { const q = toData(p); rStar = M.clamp(Math.hypot(q[0], q[1]), 0.02, 3.55); drawAll(); },
    });
    k.pointer(cvR, { hover(p) { if (plot.inside(p.x, p.y)) { rStar = M.clamp(plot.ix(p.x), 0.02, 3.55); drawAll(); } } });
    k.hover(cvR, plot, (r) => {
      if (r < 0) return [];
      const c = k.colors(), n = countsAt(r), w = orbitWeight(r);
      return [
        { label: `orbit weight at r = ${r.toFixed(2)}`, value: w.toFixed(3), color: c.ink },
        { label: "crossings", value: String(n.N), color: c.series[1] },
        { label: "intersection number", value: (n.I > 0 ? "+" : n.I < 0 ? "−" : "") + Math.abs(n.I), color: c.series[0] },
      ];
    });

    sel.on((v) => {
      mode = v;
      if (mode === "draw" && !drawn) drawn = (() => { // a default hand-drawn slice: starts at the centre, wanders out
        const pts = [];
        for (let i = 0; i <= 900; i++) { const t = (3.4 * i) / 900, r = t + 0.75 * Math.sin(2.4 * t) * Math.exp(-((t - 2) ** 2) / 0.9), th = 2.2 + 0.9 * Math.sin(1.3 * t); pts.push([r * Math.cos(th), r * Math.sin(th)]); }
        return pts;
      })();
      syncControls(); recompute();
    });
    twist.on(recompute); fold.on(recompute);
    wsel.on((v) => { weight = v; tabulate(); heatDirty = true; recompute(); });
    cvL.onResize = drawAll; cvR.onResize = drawAll;
    k.onTheme(() => { heatDirty = true; keys(); drawAll(); });
    tabulate(); syncControls(); keys(); recompute();
  },
});

})();
