/* sim: chern.js */
(function(){
/* The first Chern number of a U(1) bundle over the sphere. In the northern gauge A_N = −i a(θ) dφ with
   a(θ) = (n/2)(1 − cos θ) + ε sin²θ + δ sin²θ cos θ. The last two terms are a globally defined one-form: adding
   them changes the connection and its curvature but not the bundle, whose transition function e^{inφ} is fixed
   by a(π) − a(0) = n. The flux density (i/2π)F, integrated over φ, is a′(θ) dθ, and it always sums to n. */
TS.sim("chern", {
  title: "Moving curvature about without changing the total",
  hint: "change the connection, then the bundle",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.72), 240, 340);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const ticks = [0, PI / 4, PI / 2, (3 * PI) / 4, PI], tf = (v) => ["0", "\u03c0/4", "\u03c0/2", "3\u03c0/4", "\u03c0"][Math.round(v / (PI / 4))];
    const PL = k.plot(cvL, { x: [0, PI], y: [-2.6, 3.4], xlabel: "colatitude \u03b8, from the north pole", ylabel: "flux per unit \u03b8", xticks: ticks, xfmt: tf });
    const PR = k.plot(cvR, { x: [0, PI], y: [-2.6, 3.4], xlabel: "colatitude \u03b8", ylabel: "flux through the cap above \u03b8", xticks: ticks, xfmt: tf });
    const sn = k.slider(ui.controls, { label: "winding n of the transition function", min: -2, max: 3, step: 1, value: opts.n == null ? 1 : opts.n, fmt: (v) => String(Math.round(v)).replace("-", "\u2212") });
    const se = k.slider(ui.controls, { label: "deformation \u03b5 of the connection", min: -1.2, max: 1.2, step: 0.02, value: opts.eps || 0, fmt: (v) => v.toFixed(2).replace("-", "\u2212") });
    const sd = k.slider(ui.controls, { label: "a second deformation, \u03b4", min: -1.2, max: 1.2, step: 0.02, value: opts.delta || 0, fmt: (v) => v.toFixed(2).replace("-", "\u2212") });
    const ro = k.readout(ui.readout);

    function draw() {
      const c = k.colors(), n = Math.round(sn.value), e = se.value, d = sd.value;
      const a = (t) => (n / 2) * (1 - Math.cos(t)) + e * Math.sin(t) ** 2 + d * Math.sin(t) ** 2 * Math.cos(t);
      const da = (t) => (n / 2) * Math.sin(t) + e * Math.sin(2 * t) + d * (2 * Math.sin(t) * Math.cos(t) ** 2 - Math.sin(t) ** 3);
      const ts = M.linspace(0, PI, 200);
      PL.clear().frame();
      PL.hline(0, { color: c.muted });
      PL.area(ts, ts.map(da), { color: c.series[0], alpha: 0.16 });
      PL.line(ts, ts.map((t) => (n / 2) * Math.sin(t)), { color: c.muted, width: 1.4, dash: [4, 4] });
      PL.line(ts, ts.map(da), { color: c.series[0], width: 2.2 });
      PR.clear().frame();
      PR.hline(0, { color: c.muted });
      PR.hline(n, { color: c.series[1], dash: [5, 4], width: 1.4 });
      PR.line(ts, ts.map(a), { color: c.ink, width: 2.2 });
      PR.dot(PI, a(PI), { color: c.series[1], r: 5, clip: false });
      // the total, by quadrature, to show it is not put in by hand
      const total = M.simpson ? M.simpson(da, 0, PI, 400) : ts.reduce((s, t, i) => s + (i ? ((da(t) + da(ts[i - 1])) / 2) * (t - ts[i - 1]) : 0), 0);
      const f = (v) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(4).replace("-", "\u2212");
      ro.set("c", "$c_1 = \\tfrac{\\ii}{2\\pi}\\int_{S^2} F$ =", f(total));
      ro.set("n", "winding of $\\ee^{\\ii n\\varphi}$ on the equator =", String(n).replace("-", "\u2212"));
      ro.set("m", "largest flux density =", f(Math.max(...ts.map((t) => Math.abs(da(t))))));
    }
    k.key(ui.key, [
      { label: "flux density of this connection", color: k.colors().series[0] },
      { label: "the round connection, $\\tfrac n2\\sin\\theta$", color: k.colors().muted, dash: [4, 4] },
      { label: "flux accumulated from the north pole", color: k.colors().ink },
      { label: "the total, an integer", color: k.colors().series[1], dash: [5, 4] },
    ]);
    sn.on(draw); se.on(draw); sd.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
