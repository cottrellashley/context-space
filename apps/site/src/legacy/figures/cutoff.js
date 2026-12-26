/* sim: cutoff.js */
(function(){
/* Cutting off a one-loop integral.
     I_a(d) = ∫ d^dk/(2π)^d (k²+m²)^(−a) = Ω_d/(2π)^d ∫_0^∞ dk k^(d−1)/(k²+m²)^a,   Ω_d = 2π^(d/2)/Γ(d/2).
   Left: the radial integrand with the area up to the cutoff Λ shaded. On the log-k axis we plot k·f(k),
   so the shaded area is still the integral (dk = k d ln k) and each e-fold of k is weighed fairly.
   Right: I_a(Λ) against Λ on log–log axes, approaching Γ(a−d/2)/((4π)^(d/2)Γ(a)) m^(d−2a) when d < 2a. */
TS.sim("cutoff", {
  title: "Cutting off a loop integral",
  hint: "drag the sliders; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const LMIN = 0.1, LMAX = 1e4;           // cutoff slider range = right-hand axis range
    const near = (x, y) => Math.abs(x - y) < 1e-9;

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.7), 230, 340);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [0.01, 100], y: [0, 1], xlog: true, xlabel: "loop momentum k", ylabel: "k · f(k)" });
    const pR = k.plot(cvR, { x: [LMIN, LMAX], y: [1e-8, 1], xlog: true, ylog: true, xlabel: "cutoff Λ", ylabel: "I(Λ)" });

    const dS = k.slider(ui.controls, { label: "dimension $d$", min: 1, max: 6, step: 0.05, value: opts.d != null ? opts.d : 4, fmt: (v) => v.toFixed(2) });
    const aS = k.select(ui.controls, {
      label: "propagators a",
      options: [{ value: "1", label: "1 (tadpole)" }, { value: "2", label: "2 (bubble)" }, { value: "3", label: "3 (triangle)" }],
      value: String(opts.a || 1),
    });
    const mS = k.slider(ui.controls, { label: "mass $m$", min: 0.1, max: 10, log: true, value: opts.m || 1, fmt: (v) => v.toPrecision(2) });
    const LS = k.slider(ui.controls, { label: "cutoff $\\Lambda$", min: LMIN, max: LMAX, log: true, value: opts.L || 30, fmt: (v) => TS.fmt(v, 3) });
    const view = k.select(ui.controls, {
      label: "k axis",
      options: [{ value: "log", label: "log k (area-true)" }, { value: "lin", label: "linear k" }],
      value: opts.view === "lin" ? "lin" : "log",
    });
    const ro = k.readout(ui.readout);

    /* ---------- the mathematics ---------- */
    const C = (d) => (2 * Math.pow(Math.PI, d / 2)) / M.gamma(d / 2) / Math.pow(2 * Math.PI, d); // Ω_d/(2π)^d
    // Exact value for d < 2a (master formula); +∞ otherwise.
    const exact = (d, a, m) => (d < 2 * a - 1e-12 ? (M.gamma(a - d / 2) / (Math.pow(4 * Math.PI, d / 2) * M.gamma(a))) * Math.pow(m, d - 2 * a) : Infinity);

    // Cumulative integral F(k) = ∫_0^k f on a grid in u = ln k, Simpson on every cell (midpoints included).
    let T = null, tKey = "";
    function table(d, a, m) {
      const key = d.toFixed(4) + "|" + a + "|" + m.toPrecision(8);
      if (key === tKey) return T;
      const c = C(d), m2 = m * m;
      const g = (u) => { const kk = Math.exp(u); return (c * Math.pow(kk, d)) / Math.pow(kk * kk + m2, a); }; // f(k)·k
      const k0 = 1e-4 * Math.min(m, LMIN), u0 = Math.log(k0), u1 = Math.log(LMAX * 40);
      const N = 2600, h = (u1 - u0) / N;
      const F = new Float64Array(N + 1), G = new Float64Array(N + 1);
      // ∫_0^{k0} f dk with f ≈ c k^{d−1} m^{−2a}(1 − a k²/m²) for k ≪ m
      F[0] = (c * Math.pow(k0, d) / Math.pow(m2, a)) * (1 / d - (a * k0 * k0) / ((d + 2) * m2));
      G[0] = g(u0);
      for (let i = 1; i <= N; i++) {
        const u = u0 + i * h;
        G[i] = g(u);
        F[i] = F[i - 1] + (h / 6) * (G[i - 1] + 4 * g(u - h / 2) + G[i]);
      }
      T = { F, G, g, h, u0, N, c, d, a, m };
      tKey = key;
      return T;
    }
    function Icut(L, t) { // ∫_0^L f dk
      const u = Math.log(L);
      const i = M.clamp(Math.floor((u - t.u0) / t.h), 0, t.N - 1);
      const ui0 = t.u0 + i * t.h, du = u - ui0;
      return t.F[i] + (du / 6) * (t.G[i] + 4 * t.g(ui0 + du / 2) + t.g(u));
    }
    const fk = (kk, t) => (t.c * Math.pow(kk, t.d - 1)) / Math.pow(kk * kk + t.m * t.m, t.a);

    // "Λ²" for integer powers, "Λ^1.95" otherwise
    const pow = (w) => (near(w, Math.round(w)) ? "Λ" + TS.sup(Math.round(w)) : "Λ^" + String(+w.toFixed(2)).replace("-", "−"));
    function degreeWord(w) {
      if (w < -1e-9) return "convergent";
      if (near(w, 0)) return "logarithmic";
      if (near(w, 1)) return "linear";
      if (near(w, 2)) return "quadratic";
      if (near(w, 3)) return "cubic";
      if (near(w, 4)) return "quartic";
      return "power-law";
    }

    /* ---------- drawing ---------- */
    function draw() {
      const c = k.colors();
      const d = dS.value, a = +aS.value, m = mS.value, L = LS.value, w = d - 2 * a;
      const t = table(d, a, m);
      const IL = Icut(L, t), Iinf = exact(d, a, m), finite = Number.isFinite(Iinf);
      const logv = view.value === "log";

      // ---- left: the integrand ----
      let xs = [], ys = [], kLo, kHi;
      if (logv) {
        kLo = Math.min(m, L) / 100; kHi = Math.max(L, m) * 8;
        const n = 360;
        for (let i = 0; i <= n; i++) { const kk = kLo * Math.pow(kHi / kLo, i / n); xs.push(kk); ys.push(kk * fk(kk, t)); }
      } else {
        kLo = 0; kHi = Math.max(1.3 * L, 3 * m);
        const n = 360;
        for (let i = 0; i <= n; i++) { const kk = (kHi * i) / n; xs.push(kk); ys.push(kk === 0 ? (d === 1 ? t.c / Math.pow(m * m, a) : 0) : fk(kk, t)); }
      }
      let ymax = 0;
      for (let i = 0; i < xs.length; i++) if (xs[i] <= L * 1.0000001 && Number.isFinite(ys[i])) ymax = Math.max(ymax, ys[i]);
      if (!(ymax > 0)) ymax = Math.max(...ys.filter(Number.isFinite));
      pL.set({ x: logv ? [kLo, kHi] : [0, kHi], xlog: logv, y: [0, ymax * 1.15], ylabel: logv ? "k · f(k)" : "f(k)" }).clear().frame();
      const sx = [], sy = [];
      for (let i = 0; i < xs.length; i++) { if (xs[i] > L) break; sx.push(xs[i]); sy.push(ys[i]); }
      sx.push(L); sy.push(logv ? L * fk(L, t) : fk(L, t));
      pL.area(sx, sy, { color: c.series[0], alpha: 0.2 });
      pL.vline(m, { color: c.muted, dash: [3, 4] });
      pL.line(xs, ys, { color: c.series[0], width: 2 });
      pL.vline(L, { color: c.ink, width: 1.5 });
      const labLeft = w > 1e-9 || (!logv && w > -1e-9);
      pL.text(L, ymax * 1.15, "Λ", { dx: labLeft ? -6 : 6, dy: 12, align: labLeft ? "right" : "left", color: c.ink, size: 12 });
      pL.text(m, ymax * 1.15, "k = m", { dx: m < L ? -6 : 6, dy: 12, align: m < L ? "right" : "left", color: c.muted, size: 11 });

      // ---- right: I(Λ) on log–log axes ----
      const Ls = M.logspace(LMIN, LMAX, 260), Is = Ls.map((x) => Icut(x, t));
      let lo = Math.min(...Is), hi = Math.max(Is[Is.length - 1], finite ? Iinf : 0);
      let e0 = Math.floor(Math.log10(lo)), e1 = Math.ceil(Math.log10(hi * 2));
      if (e1 - e0 < 3) e0 = e1 - 3;
      if (e1 - e0 > 18) e0 = e1 - 18;
      pR.set({ y: [Math.pow(10, e0), Math.pow(10, e1)] }).clear().frame();
      pR.vline(m, { color: c.muted, dash: [3, 4] });
      pR.text(m, Math.pow(10, e1), "Λ = m", { dx: 6, dy: 12, color: c.muted, size: 11 });
      if (finite) {
        pR.hline(Iinf, { color: c.series[1], width: 2, dash: [6, 5] });
        pR.text(LMAX, Iinf, "exact, Λ → ∞", { align: "right", dx: -6, dy: -12, color: c.ink2, size: 11 });
      } else {
        // a guide with the asymptotic slope, pinned to the curve at the right edge
        const Iend = Is[Is.length - 1];
        const guide = near(w, 0) ? (x) => Iend + t.c * Math.log(x / LMAX) : (x) => Iend * Math.pow(x / LMAX, w);
        pR.line(Ls, Is, { color: c.series[0], width: 2 });
        pR.fn(guide, { color: c.ink2, width: 1.5, dash: [5, 5], x0: Math.max(LMIN, m), x1: LMAX });
        const lab = near(w, 0) ? "∝ ln Λ" : `slope ω = ${+w.toFixed(2)}`;
        const xm = Math.sqrt(Math.max(LMIN, m) * LMAX);
        pR.text(xm, guide(xm), lab, { align: "right", dx: -6, dy: -14, color: c.ink2, size: 11 });
      }
      if (finite) pR.line(Ls, Is, { color: c.series[0], width: 2 });
      pR.vline(L, { color: c.ink, width: 1, alpha: 0.5 });
      pR.dot(L, IL, { color: c.series[0], r: 4.5 });

      k.key(ui.key, [
        { label: logv ? "$k\\,f(k)$ against $\\ln k$" : "radial integrand $f(k)=\\frac{\\Omega_d}{(2\\pi)^d}\\frac{k^{d-1}}{(k^2+m^2)^a}$", color: c.series[0] },
        { label: "shaded area $=I(\\Lambda)$", color: c.alpha(c.series[0], 0.35), swatch: true },
        { label: "$I(\\Lambda)$ against $\\Lambda$", color: c.series[0] },
        finite ? { label: "exact $\\frac{\\Gamma(a-d/2)}{(4\\pi)^{d/2}\\Gamma(a)}m^{d-2a}$", color: c.series[1], dash: true } : { label: "pure power $\\Lambda^{\\omega}$ (or $\\ln\\Lambda$)", color: c.ink2, dash: true },
      ]);

      ro.set("w", "superficial degree $\\omega=d-2a$ =", `${TS.fmt(w, 3)}  (${degreeWord(w)})`);
      ro.set("I", "$I(\\Lambda)$ =", TS.fmt(IL, 4));
      if (finite) {
        ro.set("x", "exact $I(\\infty)$ =", TS.fmt(Iinf, 4));
        ro.set("f", "reached so far", `${(100 * IL / Iinf).toFixed(IL / Iinf > 0.999 ? 2 : 1)} %`);
      } else {
        ro.set("x", "exact $I(\\infty)$ =", near(w, 0) ? "∞ (grows like ln Λ)" : `∞ (grows like ${pow(w)})`);
        ro.set("f", "reached so far", "—");
      }
      const frac = finite ? IL / Iinf : 0;
      ro.set("src", "the area comes from", L < m ? "just below Λ, because Λ < m" : w > 1e-9 ? "the top e-folds below Λ"
        : near(w, 0) ? "every e-fold between m and Λ equally" : frac > 0.99 ? "k ≈ m; the tail is negligible" : `k ≈ m, but the tail shrinks only like ${pow(w)}`);
    }

    k.hover(cvL, pL, (x) => {
      const t = table(dS.value, +aS.value, mS.value), c = k.colors();
      if (!(x > 0)) return [];
      const logv = view.value === "log";
      return [
        { label: `k = ${TS.fmt(x, 3)}`, value: TS.fmt(logv ? x * fk(x, t) : fk(x, t), 3), color: c.series[0] },
        { label: "∫ from 0 to k", value: TS.fmt(Icut(x, t), 4) },
      ];
    });
    k.hover(cvR, pR, (x) => {
      const d = dS.value, a = +aS.value, m = mS.value, t = table(d, a, m), c = k.colors();
      const rows = [{ label: `I(Λ), Λ = ${TS.fmt(x, 3)}`, value: TS.fmt(Icut(x, t), 4), color: c.series[0] }];
      const ex = exact(d, a, m);
      if (Number.isFinite(ex)) rows.push({ label: "exact, Λ → ∞", value: TS.fmt(ex, 4), color: c.series[1] });
      return rows;
    });

    dS.on(draw); aS.on(draw); mS.on(draw); LS.on(draw); view.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
