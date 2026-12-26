/* sim: laplace.js */
(function(){
/* Laplace's method on three integrals, I(ħ) = ∫ exp(−f(x)/ħ) dx, each with its minimum at c, f(c) = 0 after a shift, f''(c) = 1.
   Left: the integrand against the Gaussian exp(−(x−c)²/2ħ) that replaces it.
   Right: the exact integral divided by the leading term √(2πħ), as a function of ħ, with the straight line 1 + a₁ħ. */
TS.sim("laplace", {
  title: "Laplace's method",
  hint: "lower ħ; change the integral",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const EX = {
      stirling: { label: "f = x \u2212 ln x   (Stirling)", f: (x) => x - Math.log(x) - 1, c: 1, lo: 1e-9, hi: Infinity, view: [0, 4.2], a1: 1 / 12, a1s: "1/12",
        exact: (h) => { const s = 1 / h; return Math.exp(M.lgamma(s + 1) + s - s * Math.log(s) - 0.5 * Math.log(2 * PI * s)); } },
      quartic: { label: "f = (x\u00b2 + x\u2074)/2", f: (x) => (x * x + x * x * x * x) / 2, c: 0, lo: -Infinity, hi: Infinity, view: [-2.4, 2.4], a1: -1.5, a1s: "\u22123/2" },
      bessel: { label: "f = 1 \u2212 cos x on (\u2212\u03c0, \u03c0)   (Bessel)", f: (x) => 1 - Math.cos(x), c: 0, lo: -PI, hi: PI, view: [-PI, PI], a1: 1 / 8, a1s: "1/8" },
    };
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.72), 230, 350);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [0, 4.2], y: [0, 1.08], xlabel: "x", ylabel: "weight of x", grid: false });
    const pR = k.plot(cvR, { x: [0, 1], y: [0.5, 1.2], xlabel: "\u0127", ylabel: "exact \u00f7 leading term" });
    const sel = k.select(ui.controls, { label: "integral", options: Object.keys(EX).map((v) => ({ value: v, label: EX[v].label })), value: opts.f || "stirling" });
    const hb = k.slider(ui.controls, { label: "\u0127", min: 0.01, max: 1, value: opts.hbar || 0.25, log: true, fmt: (v) => v.toFixed(3) });
    const ro = k.readout(ui.readout);

    // exact integral over the domain divided by sqrt(2πħ); the integrand is negligible beyond a few widths
    const cache = new Map();
    function ratio(key, h) {
      const E = EX[key];
      if (E.exact) return E.exact(h);
      const id = key + h.toFixed(5);
      if (cache.has(id)) return cache.get(id);
      const L = 9 * Math.sqrt(h) + 2 * h, a = Math.max(E.lo, E.c - L), b = Math.min(E.hi, E.c + L);
      const v = M.simpson((x) => Math.exp(-E.f(x) / h), a, b, 1200) / Math.sqrt(2 * PI * h);
      cache.set(id, v);
      return v;
    }
    const num = (v, d = 4) => v.toFixed(d).replace("-", "\u2212");

    function draw() {
      const c = k.colors(), key = sel.value, E = EX[key], h = hb.value;
      // left: the integrand and its Gaussian
      pL.set({ x: E.view }).clear().frame();
      const xs = M.linspace(E.view[0], E.view[1], 420).filter((x) => x > E.lo && x < E.hi);
      const w = xs.map((x) => Math.exp(-E.f(x) / h)), g = xs.map((x) => Math.exp(-(x - E.c) * (x - E.c) / (2 * h)));
      pL.area(xs, w, { color: c.series[0], alpha: 0.13 });
      pL.line(xs, g, { color: c.ink2, width: 1.6, dash: [5, 4] });
      pL.line(xs, w, { color: c.series[0], width: 2.2 });
      pL.vline(E.c, { color: c.rule2 });
      pL.text(E.c, 1.08, "c", { italic: true, dx: 6, dy: 11, color: c.ink });
      // the width of the Gaussian, √ħ on either side of c
      pL.clip((ctx) => { const y = pL.Y(Math.exp(-0.5)); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.2; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(pL.X(E.c - Math.sqrt(h)), y); ctx.lineTo(pL.X(E.c + Math.sqrt(h)), y); ctx.stroke(); });
      pL.text(E.c + Math.sqrt(h), Math.exp(-0.5), "2\u221a\u0127", { dx: 7, color: c.ink, size: 12 });

      // right: how good the leading term is, for every ħ
      const hs = M.linspace(0.006, 1, 90), rs = hs.map((x) => ratio(key, x));
      const lo = Math.min(1, ...rs, 1 + E.a1), hi = Math.max(1, ...rs, 1 + E.a1), pad = (hi - lo) * 0.12 + 0.01;
      pR.set({ y: [lo - pad, hi + pad] }).clear().frame();
      pR.hline(1, { color: c.ink2, width: 1.2 });
      pR.line([0, 1], [1, 1 + E.a1], { color: c.series[1], width: 2, dash: [6, 5] });
      pR.line([0].concat(hs), [1].concat(rs), { color: c.ink, width: 2.4 });
      pR.vline(h, { color: c.flow, width: 1.5 });
      const r = ratio(key, h);
      pR.dot(h, r, { color: c.ink, r: 4.5 });

      k.key(ui.key, [
        { label: "$\\ee^{-(f(x)-f(c))/\\hbar}$", color: c.series[0] },
        { label: "the Gaussian $\\ee^{-(x-c)^2/2\\hbar}$", color: c.ink2, dash: true },
        { label: "exact integral over $\\sqrt{2\\pi\\hbar}\\,\\ee^{-f(c)/\\hbar}$", color: c.ink },
        { label: "$1+a_1\\hbar$", color: c.series[1], dash: true },
      ]);
      ro.set("r", "exact \u00f7 leading term =", num(r, 5));
      ro.set("a1", "first correction a_1 =", E.a1s);
      ro.set("a", "1 + a_1\u0127 =", num(1 + E.a1 * h, 5));
      ro.set("d", "what the two terms still miss =", num(r - 1 - E.a1 * h, 5));
    }
    k.hover(cvR, pR, (x) => {
      if (x <= 0.004 || x > 1) return [];
      const c = k.colors(), E = EX[sel.value];
      return [{ label: `exact \u00f7 leading, \u0127=${x.toFixed(3)}`, value: num(ratio(sel.value, x), 5), color: c.ink }, { label: "1 + a_1\u0127", value: num(1 + E.a1 * x, 5), color: c.series[1] }];
    });
    sel.on(draw); hb.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
