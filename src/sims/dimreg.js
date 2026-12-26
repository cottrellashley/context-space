/* sim: dimreg.js */
(function(){
/* Dimensional regularization.
   (a) Ω(d) = 2π^(d/2)/Γ(d/2), the area of the unit sphere S^(d−1), and the unit-ball volume π^(d/2)/Γ(d/2+1) = Ω(d)/d,
       as smooth functions of real d (maxima near d ≈ 7.257 and 5.257).
   (b) The bubble I(d) = ∫ d^dk/(2π)^d (k²+Δ)^(−2) = Γ(2−d/2)/(4π)^(d/2) Δ^(d/2−2), poles at d = 4, 6, 8, …
   (c) Near d = 4 − ε, with x = ε/2 and c = ln(4π/Δ) − γ_E:
       16π² I = Γ(1+x)/x · e^{x ln(4π/Δ)} = 2/ε + c + (c² + ζ₂) ε/4 + (c³/6 + cζ₂/2 − ζ₃/3) ε²/4 + O(ε³).
   Δ is measured in units of μ² (μ = 1), so the readouts are μ^ε I. */
TS.sim("dimreg", {
  title: "Dimensional regularization",
  hint: "drag d through 4; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const GE = 0.5772156649015329, Z2 = (Math.PI * Math.PI) / 6, Z3 = 1.2020569031595943;
    const K = 16 * Math.PI * Math.PI;
    const Om = (d) => (2 * Math.pow(Math.PI, d / 2)) / M.gamma(d / 2);
    const Vb = (d) => Math.pow(Math.PI, d / 2) / M.gamma(d / 2 + 1);
    const bubble = (d, D) => (M.gamma(2 - d / 2) / Math.pow(4 * Math.PI, d / 2)) * Math.pow(D, d / 2 - 2);
    const atPole = (d) => d > 4 - 1e-7 && Math.abs((d - 4) / 2 - Math.round((d - 4) / 2)) < 5e-8; // d = 4, 6, 8, …
    const cfin = (D) => Math.log((4 * Math.PI) / D) - GE;               // 16π² × finite part
    const c1 = (D) => { const c = cfin(D); return (c * c + Z2) / 4; };  // 16π² × coefficient of ε
    function rem(eps, D) {                                               // 16π² I − 2/ε, smooth through ε = 0
      const c = cfin(D);
      if (Math.abs(eps) < 0.01) return c + ((c * c + Z2) * eps) / 4 + ((c * c * c) / 6 + (c * Z2) / 2 - Z3 / 3) * (eps * eps) / 4;
      return K * bubble(4 - eps, D) - 2 / eps;
    }

    const ui = k.card({ cols: true });
    const cols = [k.h("div"), k.h("div"), k.h("div")];
    ui.stage.append(...cols);
    const H = (w) => M.clamp(Math.round(w * 0.86), 250, 320);
    const cvA = k.canvas(cols[0], { height: H }), cvB = k.canvas(cols[1], { height: H }), cvC = k.canvas(cols[2], { height: H });
    const top = { t: 30 };
    const pA = k.plot(cvA, { x: [0, 16], y: [0, 36], xlabel: "dimension d", ylabel: "area or volume", pad: top, xticks: [0, 2, 4, 6, 8, 10, 12, 14, 16] });
    const pB = k.plot(cvB, { x: [1, 9], y: [-25, 25], xlabel: "dimension d", ylabel: "16π² · I(d)", pad: top, xticks: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
    const pC = k.plot(cvC, { x: [3.4, 4.6], y: [0, 4], xlabel: "dimension d", ylabel: "16π² · I − 2/ε", pad: top });

    const dS = k.slider(ui.controls, { label: "dimension $d$", min: 1, max: 9, step: 0.01, value: opts.d != null ? opts.d : 3.8, fmt: (v) => v.toFixed(2) });
    const DS = k.slider(ui.controls, { label: "$\\Delta/\\mu^2$", min: 0.01, max: 100, log: true, value: opts.Delta || 1, fmt: (v) => TS.fmt(v, 3), id: "delta" });
    const ro = k.readout(ui.readout);

    const Dval = () => { const v = DS.value; return Math.abs(Math.log(v)) < 1e-9 ? 1 : v; }; // the log slider lands on 1 ± 1e-16
    function title(P, cv, str) { P.text(P.rect.l, 14, str, { px: true, color: k.colors().ink2, size: 12, halo: false }); }

    function draw() {
      const c = k.colors(), d = dS.value, D = Dval(), eps = 4 - d;
      const sA = c.series[0], sB = c.series[1], sX = c.series[2], sL = c.series[3], sE = c.series[4], sMS = c.series[6];

      /* (a) sphere area and ball volume */
      pA.clear().frame();
      title(pA, cvA, "unit sphere area and unit ball volume");
      pA.fn(Om, { color: sA, width: 2 });
      pA.fn(Vb, { color: sB, width: 2 });
      for (let n = 1; n <= 16; n++) { pA.dot(n, Om(n), { color: sA, r: 2.2, ring: false }); pA.dot(n, Vb(n), { color: sB, r: 2.2, ring: false }); }
      pA.dot(7.25695, 33.16119, { color: sA, r: 4, hollow: true });
      pA.text(7.25695, 33.16119, "max at d ≈ 7.26", { dx: 8, dy: -2, size: 11, color: c.ink2 });
      pA.dot(5.25695, 5.27777, { color: sB, r: 4, hollow: true });
      pA.text(5.25695, 5.27777, "max at d ≈ 5.26", { dx: 8, dy: -10, size: 11, color: c.ink2 });
      pA.vline(d, { color: c.accent, width: 1.5 });
      pA.dot(d, Om(d), { color: sA, r: 4.5 });
      pA.dot(d, Vb(d), { color: sB, r: 4.5 });

      /* (b) the bubble against d */
      pB.clear().frame();
      title(pB, cvB, "the bubble, continued in d");
      pB.hline(0, { color: c.muted });
      for (const p of [4, 6, 8]) { pB.vline(p, { color: c.muted, dash: [3, 4] }); pB.text(p, 25, "pole", { dx: 4, dy: 10, size: 10, color: c.muted }); }
      // draw each branch between poles separately, so the curve never jumps across a pole
      for (const [a, b] of [[1, 4], [4, 6], [6, 8], [8, 9]]) pB.fn((x) => K * bubble(x, D), { color: sX, width: 2, x0: a + 1e-7, x1: b - 1e-7, n: 320 });
      pB.fn((x) => 2 / (4 - x) + cfin(D), { color: sL, width: 2, dash: [6, 5], x0: 3, x1: 5, n: 300 });
      pB.vline(d, { color: c.accent, width: 1.5 });
      if (!atPole(d)) { const v = K * bubble(d, D); if (Math.abs(v) < 25) pB.dot(d, v, { color: sX, r: 4.5 }); }

      /* (c) near d = 4, pole removed */
      const xs = M.linspace(3.4, 4.6, 241), rs = xs.map((x) => rem(4 - x, D));
      const cst = cfin(D), msb = -Math.log(D);
      let lo = Math.min(...rs, msb, cst), hi = Math.max(...rs, msb, cst);
      const padY = 0.12 * (hi - lo) + 0.2;
      pC.set({ y: [lo - padY, hi + padY] }).clear().frame();
      title(pC, cvC, "near d = 4, after removing 2/ε");
      pC.vline(4, { color: c.muted, dash: [3, 4] });
      // labels sit on the left, in the band between the two lines: for d < 4 the curve stays above the MS line
      pC.hline(msb, { color: sMS, width: 1.5 });
      pC.text(3.42, msb, "MS-bar finite part", { dy: -11, size: 11, color: c.ink2 });
      pC.hline(cst, { color: sL, width: 2, dash: [6, 5] });
      pC.text(3.42, cst, "MS finite part", { dy: 11, size: 11, color: c.ink2 });
      pC.fn((x) => cst + c1(D) * (4 - x), { color: sE, width: 1.5, dash: [2, 3] });
      pC.line(xs, rs, { color: sX, width: 2 });
      pC.dot(4, cst, { color: sL, r: 4, hollow: true });
      if (d >= 3.4 && d <= 4.6) { pC.vline(d, { color: c.accent, width: 1.5 }); pC.dot(d, rem(eps, D), { color: sX, r: 4.5 }); }

      k.key(ui.key, [
        { label: "$\\Omega(d)=2\\pi^{d/2}/\\Gamma(d/2)$", color: sA },
        { label: "ball volume $\\Omega(d)/d$", color: sB },
        { label: "exact $16\\pi^2 I(d)$", color: sX },
        { label: "Laurent: $\\frac{2}{\\epsilon}-\\gamma_E+\\ln4\\pi-\\ln\\Delta$", color: sL, dash: true },
        { label: "with the $O(\\epsilon)$ term", color: sE, dash: true },
        { label: "$\\overline{\\rm MS}$ remainder", color: sMS },
      ]);

      ro.set("om", "$\\Omega(d)$ =", TS.fmt(Om(d), 5));
      ro.set("vb", "ball $V(d)$ =", TS.fmt(Vb(d), 5));
      ro.set("eps", "$\\epsilon=4-d$ =", TS.fmt(eps, 3));
      if (atPole(d)) ro.set("I", "$\\mu^{\\epsilon}I(d)$ =", "pole (Γ has no value here)");
      else ro.set("I", "$\\mu^{\\epsilon}I(d)$ =", TS.fmt(bubble(d, D), 5));
      const pole = Math.abs(eps) < 1e-9 ? Infinity : 1 / (8 * Math.PI * Math.PI * eps);
      ro.set("p", "pole $\\frac{1}{8\\pi^2\\epsilon}$ =", Number.isFinite(pole) ? TS.fmt(pole, 5) : "∞");
      ro.set("f", "finite $\\frac{-\\gamma_E+\\ln 4\\pi-\\ln\\Delta}{16\\pi^2}$ =", TS.fmt(cst / K, 5));
      ro.set("ms", "$\\overline{\\rm MS}$ remainder $-\\frac{\\ln(\\Delta/\\mu^2)}{16\\pi^2}$ =", TS.fmt(msb / K, 4));
      if (atPole(d) && Math.abs(eps) > 1e-6) ro.set("r", "rest, exact − pole − finite =", "—");
      else ro.set("r", "rest, exact − pole − finite =", Math.abs(eps) < 1e-9 ? "0" : `${TS.fmt((rem(eps, D) - cst) / K, 3)}  (O(ε): ${TS.fmt((c1(D) * eps) / K, 3)})`);
    }

    k.hover(cvA, pA, (x) => {
      if (x < 0) return [];
      const c = k.colors();
      return [{ label: `Ω at d = ${x.toFixed(2)}`, value: TS.fmt(Om(x), 4), color: c.series[0] }, { label: "ball volume", value: TS.fmt(Vb(x), 4), color: c.series[1] }];
    });
    k.hover(cvB, pB, (x) => {
      const c = k.colors(), D = Dval();
      if (atPole(x)) return [{ label: `d = ${x.toFixed(2)}`, value: "pole" }];
      const rows = [{ label: `16π²·I at d = ${x.toFixed(2)}`, value: TS.fmt(K * bubble(x, D), 4), color: c.series[2] }];
      if (x > 3 && x < 5 && Math.abs(4 - x) > 1e-9) rows.push({ label: "Laurent, two terms", value: TS.fmt(2 / (4 - x) + cfin(D), 4), color: c.series[3] });
      return rows;
    });
    k.hover(cvC, pC, (x) => {
      const c = k.colors(), D = Dval();
      return [
        { label: `exact − 2/ε at d = ${x.toFixed(3)}`, value: TS.fmt(rem(4 - x, D), 4), color: c.series[2] },
        { label: "constant term", value: TS.fmt(cfin(D), 4), color: c.series[3] },
        { label: "MS-bar remainder", value: TS.fmt(-Math.log(D), 4), color: c.series[6] },
      ];
    });
    dS.on(draw); DS.on(draw);
    cvA.onResize = draw; cvB.onResize = draw; cvC.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
