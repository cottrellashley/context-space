/* sim: osc-fan.js */
(function(){
/* The oscillator's fluctuation factor, computed twice.
   Left: classical paths leaving x_a with a spread of velocities, drawn up to the time T. Two neighbours are
   f(t) = sin(ωt)/ω apart per unit difference in velocity; f returns to zero at every half period (a focal time).
   Right: the factors 1 − (ωT/nπ)² of Euler's product and their running product, which tends to sin(ωT)/(ωT) = f(T)/T.
   A factor is negative exactly when its focal time has passed. */
TS.sim("osc-fan", {
  title: "One number, two computations",
  hint: "drag ωT through π, 2π and 3π",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.74), 230, 360);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const WMAX = 3.5 * PI, NMAX = 40, YMAX = 2.6;
    const piFmt = (v) => { const q = Math.round(v / PI); return q === 0 ? "0" : q === 1 ? "\u03c0" : `${q}\u03c0`; };
    const pL = k.plot(cvL, { x: [0, WMAX], y: [-2.3, 2.3], xlabel: "time, as \u03c9t", ylabel: "position x", grid: false, xticks: [0, PI, 2 * PI, 3 * PI], xfmt: piFmt, yticks: [-2, -1, 0, 1, 2] });
    const pR = k.plot(cvR, { x: [0, NMAX + 1], y: [-YMAX, YMAX], xlabel: "mode n", ylabel: "factor, and product so far", xticks: [1, 10, 20, 30, 40] });
    const wT = k.slider(ui.controls, { label: "$\\omega T$", min: 0.05, max: WMAX, step: 0.01, value: opts.wT || 2.2, fmt: (v) => `${(v / PI).toFixed(2)}\u03c0` });
    const modes = k.slider(ui.controls, { label: "modes kept, N", min: 1, max: NMAX, step: 1, value: opts.modes || 24, fmt: (v) => String(Math.round(v)) });
    const ro = k.readout(ui.readout);
    const xa = 1;
    const VS = [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6];   // initial velocities, in units of ω x_a
    const num = (v, d = 4) => (Math.abs(v) >= 1000 ? v.toExponential(2) : v.toFixed(d)).replace("-", "\u2212");

    function draw() {
      const c = k.colors(), W = wT.value, N = Math.round(modes.value);
      const path = (v) => (t) => xa * Math.cos(t) + v * Math.sin(t);

      // left: the fan of classical paths
      pL.clear().frame();
      const ts = M.linspace(0, W, 240), all = M.linspace(0, WMAX, 320);
      for (const v of VS) {
        pL.line(all, all.map(path(v)), { color: c.ink2, width: 1, alpha: 0.2 });
        pL.line(ts, ts.map(path(v)), { color: c.series[0], width: v === 0 ? 2.2 : 1.3, alpha: v === 0 ? 1 : 0.8 });
      }
      pL.line(all, all.map((t) => Math.sin(t)), { color: c.series[1], width: 2, dash: [6, 5] });
      pL.hline(0, { color: c.rule2 });
      pL.vline(W, { color: c.flow, width: 1.5 });
      for (let n = 1; n * PI <= WMAX; n++) pL.dot(n * PI, n % 2 ? -xa : xa, { color: c.ink, r: 4, hollow: n * PI > W });
      pL.dot(0, xa, { color: c.ink, r: 4.5 });
      pL.dot(W, Math.sin(W), { color: c.series[1], r: 4 });
      pL.text(0, xa, "x_a", { italic: true, dx: 9, dy: -13, color: c.ink });
      pL.text(W, 2.3, "T", { italic: true, dx: W > WMAX - 0.6 ? -12 : 7, dy: 12, color: c.ink });

      // right: Euler's product, factor by factor
      const q = [], prod = [];
      let p = 1, neg = 0;
      for (let n = 1; n <= NMAX; n++) { const f = 1 - (W / (n * PI)) ** 2; q.push(f); p *= f; prod.push(p); if (f < 0) neg++; }
      const lim = Math.sin(W) / W;
      pR.clear().frame();
      pR.band(N + 0.5, NMAX + 1, { color: c.rule, alpha: 0.45 });
      pR.hline(0, { color: c.rule2 });
      pR.hline(lim, { color: c.series[1], width: 2, dash: [6, 5] });
      const cap = (v) => M.clamp(v, -YMAX, YMAX);
      pR.clip((ctx) => {
        for (let n = 1; n <= NMAX; n++) {
          const f = q[n - 1], X = pR.X(n);
          ctx.strokeStyle = f < 0 ? c.bad : c.ink2; ctx.lineWidth = f < 0 ? 2.4 : 1.4; ctx.globalAlpha = n <= N ? 1 : 0.35; ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(X, pR.Y(0)); ctx.lineTo(X, pR.Y(cap(f))); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });
      const ns = M.linspace(1, N, N);
      pR.line(ns, prod.slice(0, N).map(cap), { color: c.series[2], width: 1.6 });
      for (let n = 1; n <= N; n++) {
        const v = prod[n - 1], off = Math.abs(v) > YMAX;
        pR.dot(n, cap(v) * (off ? 0.985 : 1), { color: c.series[2], r: off ? 2.4 : 3, hollow: off, ring: false });
      }
      pR.dot(N, cap(prod[N - 1]), { color: c.series[2], r: 4.5 });

      k.key(ui.key, [
        { label: "classical paths from $x_a$, up to $T$", color: c.series[0] },
        { label: "$f(t)=\\sin\\omega t/\\omega$, in units of $1/\\omega$", color: c.series[1], dash: true },
        { label: "factor $1-\\omega^2T^2/n^2\\pi^2$; negative ones heavy", color: c.ink2 },
        { label: "product of the first $n$ factors", color: c.series[2] },
        { label: "its limit, $\\sin\\omega T/\\omega T$", color: c.series[1], dash: true },
      ]);
      ro.set("f", "$\\omega f(T)=\\sin\\omega T$ =", num(Math.sin(W)));
      ro.set("p", `product of ${N} factors =`, num(prod[N - 1]));
      ro.set("l", "limit $\\sin\\omega T/\\omega T$ =", num(lim));
      ro.set("n", "negative factors (focal times passed) =", String(neg));
      ro.set("ph", "phase of the prefactor =", `\u2212${45 + 90 * neg}\u00b0`);
    }
    k.hover(cvR, pR, (x) => {
      const n = Math.round(x); if (n < 1 || n > NMAX) return [];
      const c = k.colors(), W = wT.value;
      let p = 1; for (let j = 1; j <= n; j++) p *= 1 - (W / (j * PI)) ** 2;
      return [{ label: `factor n=${n}`, value: num(1 - (W / (n * PI)) ** 2), color: c.ink2 }, { label: `product to n=${n}`, value: num(p), color: c.series[2] }];
    });
    wT.on(draw); modes.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
