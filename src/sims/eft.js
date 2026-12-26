/* sim: eft.js */
(function(){
/* Integrating out a heavy particle (Euclidean momentum q, mass M):
     full propagator   D(q) = 1/(q² + M²)
     EFT to order k    D_k(q) = (1/M²) Σ_{j=0}^{k} (−q²/M²)^j
   Summing the geometric series gives D_k − D = −(−q²/M²)^{k+1} D, so the relative error is exactly
   (q/M)^{2(k+1)}: a straight line of slope 2(k+1) on log axes, and no truncation helps for q > M.
   Fermi theory (Minkowski, mostly minus; massless leptons; tree level): ν_μ e⁻ → μ⁻ ν_e. The W is
   exchanged in the t channel, t = −s(1 − cos θ)/2, and matching at q² ≪ M_W² gives
   G_F/√2 = g²/(8 M_W²). For left-handed electrons only the J = 0 partial wave contributes,
     a₀ = (1/32π) ∫ d(cos θ) M(θ),   M_Fermi = 4√2 G_F s,   M_W = M_Fermi · M_W²/(M_W² − t),
   so a₀(Fermi) = G_F s/(2√2 π) and a₀(W) = (g²/16π) ln(1 + s/M_W²). An inelastic channel must
   obey |a₀| ≤ ½. */
TS.sim("eft", {
  title: "Integrating out a heavy particle",
  hint: "drag the sliders; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const g = 0.652, MW = 80.4, GF = 1.1664e-5;            // GeV units
    const GFmatch = (Math.SQRT2 * g * g) / (8 * MW * MW);
    const a0F = (s) => (GF * s) / (2 * Math.SQRT2 * Math.PI);
    const a0W = (s) => ((g * g) / (16 * Math.PI)) * Math.log1p(s / (MW * MW));
    const sStar = Math.sqrt((Math.SQRT2 * Math.PI) / GF);    // a0F = 1/2
    const full = (x) => 1 / (1 + x * x);
    const eftK = (x, kk) => { let s = 0, t = 1; for (let j = 0; j <= kk; j++) { s += t; t *= -x * x; } return s; };
    const KMAX = 8;

    const ui = k.card({ cols: true });
    const cols = [k.h("div"), k.h("div"), k.h("div")];
    ui.stage.append(...cols);
    const H = (w) => M.clamp(Math.round(w * 0.82), 240, 330);
    const cv = cols.map((c) => k.canvas(c, { height: H }));
    const pA = k.plot(cv[0], { x: [0, 2], y: [-0.6, 1.5], xlabel: "q / M", ylabel: "M² × propagator" });
    const pB = k.plot(cv[1], { x: [0.01, 3], y: [1e-16, 1e3], xlog: true, ylog: true, xlabel: "q / M", ylabel: "relative error" });
    const pC = k.plot(cv[2], { x: [1, 3000], y: [1e-7, 10], xlog: true, ylog: true, xlabel: "√s  (GeV)", ylabel: "|a₀|  (s-wave amplitude)" });

    const kS = k.slider(ui.controls, { label: "EFT order $k$", min: 0, max: KMAX, step: 1, value: opts.k != null ? opts.k : 2, fmt: (v) => String(Math.round(v)) });
    const qS = k.slider(ui.controls, { label: "$q/M$", min: 0.02, max: 2.5, log: true, value: opts.q || 0.3, fmt: (v) => v.toFixed(3) });
    const sS = k.slider(ui.controls, { label: "$\\sqrt s$ (GeV)", min: 1, max: 3000, log: true, value: opts.rs || 300, fmt: (v) => TS.fmt(v, 2) });
    const ro = k.readout(ui.readout);

    function draw() {
      const c = k.colors(), kk = Math.round(kS.value), x = qS.value, rs = sS.value, s = rs * rs;
      const faint = (j) => c.mix(c.series[0], c.panel, 0.65);
      // ---- A: the propagator and its truncations
      pA.clear().frame();
      pA.band(1, 2, { color: c.bad, alpha: 0.06 });
      pA.text(1.97, -0.45, "q > M: the series diverges", { align: "right", size: 11, color: c.ink2 });
      pA.hline(0, { color: c.muted });
      for (let j = 0; j < kk; j++) pA.fn((t) => eftK(t, j), { color: faint(j), width: 1.5 });
      pA.fn(full, { color: c.ink, width: 2.5 });
      pA.fn((t) => eftK(t, kk), { color: c.series[0], width: 2 });
      pA.vline(x, { color: c.flow, width: 1.5 });
      if (x <= 2) { pA.dot(x, full(x), { color: c.ink, r: 4 }); const e = eftK(x, kk); if (e > -0.6 && e < 1.5) pA.dot(x, e, { color: c.series[0], r: 4 }); }
      // ---- B: relative error, exactly (q/M)^{2(k+1)}
      pB.clear().frame();
      pB.band(1, 3, { color: c.bad, alpha: 0.06 });
      pB.hline(1, { color: c.muted, dash: [3, 3] });
      for (let j = 0; j <= KMAX; j++) if (j !== kk) pB.fn((t) => Math.pow(t, 2 * (j + 1)), { color: faint(j), width: 1.2 });
      pB.fn((t) => Math.pow(t, 2 * (kk + 1)), { color: c.series[0], width: 2.5 });
      pB.vline(x, { color: c.flow, width: 1.5 });
      const err = Math.pow(x, 2 * (kk + 1));
      if (err >= 1e-16) pB.dot(x, err, { color: c.series[0], r: 4.5 });
      const lx = 0.03, ly = Math.pow(lx, 2 * (kk + 1));
      if (ly > 1e-15) pB.text(lx, ly, `slope ${2 * (kk + 1)}`, { dx: 6, dy: -10, size: 11, color: c.ink2 });
      else pB.text(0.12, Math.pow(0.12, 2 * (kk + 1)), `slope ${2 * (kk + 1)}`, { dx: 6, dy: -10, size: 11, color: c.ink2 });
      // ---- C: Fermi theory against W exchange
      pC.clear().frame();
      pC.band(sStar, 3000, { color: c.bad, alpha: 0.07 });
      pC.hline(0.5, { color: c.bad, width: 1.5, dash: [6, 4] });
      pC.text(1.3, 0.5, "unitarity: |a₀| ≤ ½", { dy: -10, size: 11, color: c.ink2 });
      pC.vline(MW, { color: c.muted, dash: [3, 3] });
      pC.text(MW, 1e-7, "M_W", { dx: 5, dy: -10, size: 11, color: c.ink2 });
      pC.fn((r) => a0W(r * r), { color: c.ink, width: 2.5 });
      pC.fn((r) => a0F(r * r), { color: c.series[0], width: 2 });
      pC.dot(sStar, 0.5, { color: c.bad, r: 4.5 });
      pC.text(sStar, 0.5, `${sStar.toFixed(0)} GeV`, { align: "left", dx: 8, dy: 13, size: 11, color: c.ink2 });
      pC.vline(rs, { color: c.flow, width: 1.5 });
      pC.dot(rs, a0F(s), { color: c.series[0], r: 4 });
      pC.dot(rs, a0W(s), { color: c.ink, r: 4 });

      k.key(ui.key, [
        { label: "full theory: $1/(q^2+M^2)$, or $W$ exchange", color: c.ink },
        { label: "EFT at order $k$ (right: Fermi, $k=0$)", color: c.series[0] },
        { label: "lower and higher orders", color: faint(0) },
        { label: "unitarity bound", color: c.bad, dash: true },
      ]);
      const D = full(x), Dk = eftK(x, kk);
      ro.set("p", "propagator:", `at q/M = ${x.toFixed(3)}, M²D = ${D.toPrecision(6)}; order ${kk} gives ${Math.abs(Dk) < 1e5 ? Dk.toPrecision(6) : TS.fmt(Dk, 3)}`);
      ro.set("e", "relative error $(q/M)^{2(k+1)}$ =", TS.fmt(err, 3));
      ro.set("gf", "matching $\\sqrt2\\,g^2/8M_W^2$ =", `${(GFmatch * 1e5).toFixed(4)}×10⁻⁵ GeV⁻²  (measured G_F = 1.1664×10⁻⁵)`);
      ro.set("a", "s-wave amplitude:", `at √s ≈ ${TS.fmt(rs, 2)} GeV, a₀(Fermi) = ${TS.fmt(a0F(s), 3)}, a₀(W) = ${TS.fmt(a0W(s), 3)}`);
      ro.set("u", "Fermi theory hits |a₀| = ½ at", `√s = ${sStar.toFixed(0)} GeV (cm momentum ${(sStar / 2).toFixed(0)} GeV)`);
    }
    k.hover(cv[0], pA, (t) => { if (t < 0) return []; const c = k.colors(), kk = Math.round(kS.value); return [{ label: `full, q/M=${t.toFixed(2)}`, value: full(t).toFixed(5), color: c.ink }, { label: `order ${kk}`, value: TS.fmt(eftK(t, kk), 5), color: c.series[0] }]; });
    k.hover(cv[1], pB, (t) => { const c = k.colors(), kk = Math.round(kS.value); return [{ label: `order ${kk}, q/M=${t.toPrecision(2)}`, value: TS.fmt(Math.pow(t, 2 * (kk + 1)), 3), color: c.series[0] }]; });
    k.hover(cv[2], pC, (r) => { const c = k.colors(); return [{ label: `W exchange, √s=${r.toPrecision(3)} GeV`, value: TS.fmt(a0W(r * r), 3), color: c.ink }, { label: "Fermi", value: TS.fmt(a0F(r * r), 3), color: c.series[0] }]; });
    kS.on(draw); qS.on(draw); sS.on(draw);
    cv.forEach((cc) => (cc.onResize = draw));
    k.onTheme(draw);
    draw();
  },
});

})();
