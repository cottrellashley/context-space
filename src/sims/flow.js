/* sim: flow.js */
(function(){
/* The flow of a linear vector field X = A·x on the plane, φ_t = exp(tA). A square patch of points is carried
   along for time t. Its area changes by exp(t·tr A): the divergence of X is the rate at which the flow
   expands area, which is the Lie derivative of the area form. */
TS.sim("flow", {
  title: "A vector field and its flow",
  hint: "drag the patch; slide the time",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.6), 290, 440), drag: true });
    const P = k.plot(cv, { x: [-4, 4], y: [-3, 3], grid: false, pad: { l: 34, r: 12, t: 10, b: 26 } });
    const FIELDS = {
      rot: { label: "rotation:  X = \u2212y \u2202x + x \u2202y", A: [0, -1, 1, 0] },
      saddle: { label: "saddle:  X = x \u2202x \u2212 y \u2202y", A: [1, 0, 0, -1] },
      shear: { label: "shear:  X = y \u2202x", A: [0, 1, 0, 0] },
      source: { label: "source:  X = \u00bd(x \u2202x + y \u2202y)", A: [0.5, 0, 0, 0.5] },
      spiral: { label: "spiral sink:  X = (\u2212\u00bcx \u2212 y) \u2202x + (x \u2212 \u00bcy) \u2202y", A: [-0.25, -1, 1, -0.25] },
    };
    const sel = k.select(ui.controls, { label: "vector field", options: Object.keys(FIELDS).map((v) => ({ value: v, label: FIELDS[v].label })), value: FIELDS[opts.field] ? opts.field : "saddle" });
    const time = k.slider(ui.controls, { label: "time t", min: 0, max: 2, step: 0.01, value: opts.t == null ? 0.8 : opts.t, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);
    const st = { c: opts.centre || [1.3, 1.1] };
    // exp(tA) for a 2×2 matrix, by scaling and squaring of a Taylor series
    const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
    const expm = (A, t) => {
      const B = A.map((v) => (v * t) / 64); let E = [1, 0, 0, 1], T = [1, 0, 0, 1];
      for (let n = 1; n < 10; n++) { T = mul(T, B).map((v) => v / n); E = E.map((v, i) => v + T[i]); }
      for (let i = 0; i < 6; i++) E = mul(E, E);
      return E;
    };
    const app = (E, p) => [E[0] * p[0] + E[1] * p[1], E[2] * p[0] + E[3] * p[1]];

    function draw() {
      const c = k.colors(), A = FIELDS[sel.value].A, t = time.value;
      let ratio = 1;
      P.set({ x: [-4, 4], y: [-3, 3], pad: { l: 34, r: 12, t: 10, b: 26 } }); P.clear();
      let half = (3 * P.rect.w) / P.rect.h;
      if (half > 4.6) { const extra = (P.rect.w - (4.6 / 3) * P.rect.h) / 2; half = 4.6; P.set({ pad: { l: 34 + extra, r: 12 + extra, t: 10, b: 26 } }); }
      P.set({ x: [-half, half] }); P.clear();
      P.clip((ctx) => {
        ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
        // integral curves through a grid of starting points, with an arrowhead at the start
        ctx.strokeStyle = c.alpha(c.ink2, 0.5); ctx.lineWidth = 1;
        for (let x = -4.5; x <= 4.5; x += 0.9) for (let y = -2.7; y <= 2.71; y += 0.9) {
          ctx.beginPath();
          for (let i = 0; i <= 14; i++) { const q = app(expm(A, (i / 14) * 0.7 - 0.35), [x, y]); if (i) ctx.lineTo(P.X(q[0]), P.Y(q[1])); else ctx.moveTo(P.X(q[0]), P.Y(q[1])); }
          ctx.stroke();
          const e = app(expm(A, 0.35), [x, y]), d = app(A, e), m = Math.hypot(d[0], d[1]);
          if (m > 1e-6) { const a = Math.atan2(-d[1], d[0]), X = P.X(e[0]), Y = P.Y(e[1]); ctx.beginPath(); ctx.moveTo(X - 5 * Math.cos(a - 0.5), Y - 5 * Math.sin(a - 0.5)); ctx.lineTo(X, Y); ctx.lineTo(X - 5 * Math.cos(a + 0.5), Y - 5 * Math.sin(a + 0.5)); ctx.stroke(); }
        }
        // the patch at time 0, the paths of its corners, and the patch at time t
        const h = 0.45, [cx, cy] = st.c, sq = [[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h]];
        const poly = (pts) => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(P.X(q[0]), P.Y(q[1])) : ctx.moveTo(P.X(q[0]), P.Y(q[1])))); ctx.closePath(); };
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]); poly(sq); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = c.alpha(c.series[0], 0.6); ctx.lineWidth = 1.3;
        for (const q0 of sq) { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const q = app(expm(A, (t * i) / 40), q0); if (i) ctx.lineTo(P.X(q[0]), P.Y(q[1])); else ctx.moveTo(P.X(q[0]), P.Y(q[1])); } ctx.stroke(); }
        const E = expm(A, t), img = [];
        for (let s = 0; s < 4; s++) for (let i = 0; i < 10; i++) { const a = sq[s], b = sq[(s + 1) % 4], u = i / 10; img.push(app(E, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u])); }
        ctx.fillStyle = c.alpha(c.series[0], 0.18); poly(img); ctx.fill();
        ctx.strokeStyle = c.series[0]; ctx.lineWidth = 2.2; poly(img); ctx.stroke();
        // the area of the carried patch, measured from its outline
        let ar = 0; for (let i = 0; i < img.length; i++) { const u = img[i], v = img[(i + 1) % img.length]; ar += u[0] * v[1] - v[0] * u[1]; }
        ratio = Math.abs(ar) / 2 / (4 * h * h);
      });
      P.frame();
      const tr = A[0] + A[3], f = (v) => v.toFixed(3).replace("-", "\u2212");
      ro.set("d", "divergence of $X$ =", f(tr));
      ro.set("a", "area of the patch at time $t$ / area at time 0, measured =", f(ratio));
      ro.set("e", "$\\ee^{t\\,\\mathrm{div}X}$ =", f(Math.exp(tr * t)));
    }
    const move = (p) => { st.c = [M.clamp(P.ix(p.x), P.opt.x[0] + 0.5, P.opt.x[1] - 0.5), M.clamp(P.iy(p.y), -2.5, 2.5)]; draw(); };
    k.pointer(cv, { down: move, move });
    k.key(ui.key, [
      { label: "integral curves of $X$", color: k.colors().ink2 },
      { label: "a patch of points at time 0", color: k.colors().ink, dash: [4, 4] },
      { label: "the same points at time $t$", color: k.colors().series[0] },
    ]);
    sel.on(draw); time.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
