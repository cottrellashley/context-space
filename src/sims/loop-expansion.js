/* sim: loop-expansion.js */
(function(){
/* The loop expansion is an expansion in ħ.
   Zero-dimensional φ⁴ with m² > 0, Z(J) = ∫ dφ/√(2πħ) exp(−(S − Jφ)/ħ), W = ħ log Z, Γ = Jφ − W.
   Γ is computed exactly (numerical integration; Newton's method finds the J with ⟨φ⟩_J = φ₀) and
   compared with its loop expansion
       tree      Γ₀ = S
       one loop  + (ħ/2) log S″                                  (the Gaussian determinant)
       two loops + ħ² [ S⁗/(8 S″²) − S‴²/(12 S″³) ]            (figure-eight and theta graphs)
   Right panel: |Γ − truncation| at φ₀ against ħ on log–log axes; the slopes are 1, 2, 3. */
TS.sim("loop-expansion", {
  title: "Each loop costs one power of ħ",
  hint: "move ħ and φ₀; read the slopes on the right",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.74), 240, 360);
    const cvL = k.canvas(left, { height: HT }), cvR = k.canvas(right, { height: HT });
    const PL = k.plot(cvL, { x: [-2.5, 2.5], y: [-0.1, 0.5], xlabel: "field φ", ylabel: "quantum part Γ(φ) − S(φ)" });
    const PR = k.plot(cvR, { x: [0.01, 1], y: [1e-10, 1], xlog: true, ylog: true, xlabel: "ħ", ylabel: "error at φ₀ (log scale)" });

    const sH = k.slider(ui.controls, { label: "$\\hbar$", min: 0.01, max: 1, log: true, value: opts.hbar || 0.3, fmt: (v) => v.toPrecision(3), id: "hbar" });
    const sP = k.slider(ui.controls, { label: "$\\varphi_0$", min: 0, max: 2.5, step: 0.01, value: opts.phi0 == null ? 1 : opts.phi0, fmt: (v) => v.toFixed(2), id: "phi0" });
    const sL = k.slider(ui.controls, { label: "$\\lambda$", min: 0.2, max: 3, step: 0.05, value: opts.lambda || 1, fmt: (v) => v.toFixed(2), id: "lambda" });
    const sM = k.slider(ui.controls, { label: "$m^2$", min: 0.25, max: 2, step: 0.05, value: opts.m2 || 1, fmt: (v) => v.toFixed(2), id: "m2" });
    const ro = k.readout(ui.readout);
    const PHIW = 2.5;

    function theory(m2, lam) {
      const S = (p) => 0.5 * m2 * p * p + (lam * p * p * p * p) / 24;
      const S1 = (p) => m2 * p + (lam * p * p * p) / 6;
      const S2 = (p) => m2 + (lam * p * p) / 2;
      const one = (p, hb) => 0.5 * hb * Math.log(S2(p));
      const two = (p, hb) => { const g = 1 / S2(p), s3 = lam * p; return hb * hb * ((lam * g * g) / 8 - (s3 * s3 * g * g * g) / 12); };
      // exact moments of exp((Jφ − S)/ħ)/√(2πħ) on a grid that resolves the peak and reaches e^-40 in the tails
      const Jtop = S1(PHIW * 1.15);
      const grids = new Map();
      function grid(hb) {
        if (grids.has(hb)) return grids.get(hb);
        // start beyond the furthest peak (the minimiser of S − Jφ at the largest J), then go out until e^-40
        let fmin = Infinity, pstar = 0; for (let i = 0; i <= 400; i++) { const p = (i / 400) * PHIW * 1.6, f = S(p) - Jtop * p; if (f < fmin) { fmin = f; pstar = p; } }
        let R = Math.max(PHIW, pstar); while (S(R) - Jtop * R < fmin + 40 * hb && R < 60) R += 0.05;
        const h0 = Math.min(Math.sqrt(hb / S2(PHIW * 1.2)) / 3, R / 300);
        const N = Math.min(12000, Math.max(600, Math.ceil((2 * R) / h0)));
        const h = (2 * R) / N, xs = new Float64Array(N + 1), Sg = new Float64Array(N + 1);
        for (let i = 0; i <= N; i++) { xs[i] = -R + i * h; Sg[i] = S(xs[i]); }
        const g = { xs, Sg, N, norm: Math.log(h / Math.sqrt(2 * Math.PI * hb)), ex: new Float64Array(N + 1) };
        grids.set(hb, g);
        return g;
      }
      function stats(j, hb) {
        const { xs, Sg, N, norm, ex } = grid(hb);
        let emax = -Infinity, imax = 0;
        for (let i = 0; i <= N; i++) { const e = (j * xs[i] - Sg[i]) / hb; ex[i] = e; if (e > emax) { emax = e; imax = i; } }
        const ref = xs[imax];
        let z = 0, s1 = 0, s2 = 0;
        for (let i = 0; i <= N; i++) { const d = ex[i] - emax; if (d < -700) continue; const w = Math.exp(d), u = xs[i] - ref; z += w; s1 += w * u; s2 += w * u * u; }
        const m1 = s1 / z;
        return { W: hb * (emax + Math.log(z) + norm), phi: ref + m1, W2: (s2 / z - m1 * m1) / hb };
      }
      // Γ(φ₀) exactly: Newton's method on ⟨φ⟩_J = φ₀ (dφ/dJ = W″ > 0)
      function gammaAt(p0, hb) {
        let J = S1(p0), q = null;
        for (let it = 0; it < 40; it++) {
          q = stats(J, hb);
          const dJ = (p0 - q.phi) / q.W2;
          J += dJ;
          if (Math.abs(p0 - q.phi) < 1e-14 * Math.max(1, Math.abs(p0))) break;
        }
        q = stats(J, hb);
        return J * p0 - q.W;          // Γ(φ₀) = Jφ₀ − W(J); any residual in ⟨φ⟩ enters only at second order
      }
      return { S, S1, S2, one, two, stats, gammaAt };
    }

    let T = null, curve = null, errs = null;
    const HS = []; for (let i = 0; i <= 30; i++) HS.push(Math.pow(10, -2 + (2 * i) / 30));
    function computeTheory() { T = theory(sM.value, sL.value); computeErrors(); computeCurve(); }
    function computeErrors() {
      const p0 = sP.value;
      errs = HS.map((hb) => {
        const g = T.gammaAt(p0, hb), s = T.S(p0), o = T.one(p0, hb), t = T.two(p0, hb);
        return [hb, Math.abs(g - s), Math.abs(g - s - o), Math.abs(g - s - o - t), g];
      });
    }
    function computeCurve() {
      const hb = sH.value, Jtop = T.S1(PHIW * 1.03), pts = [];
      for (let i = 0; i <= 140; i++) { const j = Jtop * Math.pow(i / 140, 1.3), q = T.stats(j, hb); pts.push([q.phi, j * q.phi - q.W - T.S(q.phi)]); }
      curve = [...pts.slice(1).reverse().map(([p, g]) => [-p, g]), ...pts];
    }
    const slope = (col) => { const a = errs[0], b = errs[3]; return Math.log(b[col] / a[col]) / Math.log(b[0] / a[0]); };

    function draw() {
      if (!T) return;
      const c = k.colors(), hb = sH.value, p0 = sP.value;
      // ---- left: Γ − S and its loop expansion ----
      let lo = 0, hi = 0;
      for (const [p, g] of curve) if (Math.abs(p) <= PHIW) { lo = Math.min(lo, g); hi = Math.max(hi, g); }
      for (let i = 0; i <= 100; i++) { const p = -PHIW + (2 * PHIW * i) / 100, a = T.one(p, hb), b = a + T.two(p, hb); lo = Math.min(lo, a, b); hi = Math.max(hi, a, b); }
      const pad = 0.12 * (hi - lo || 1);
      PL.set({ y: [lo - pad, hi + pad] }).clear().frame();
      PL.hline(0, { color: c.ink2, width: 1.6, dash: [5, 4] });
      PL.vline(p0, { color: c.flow, width: 1.5 });
      PL.fn((p) => T.one(p, hb), { color: c.series[1], width: 2 });
      PL.fn((p) => T.one(p, hb) + T.two(p, hb), { color: c.series[2], width: 2, dash: [7, 4] });
      PL.line(curve.map((q) => q[0]), curve.map((q) => q[1]), { color: c.series[0], width: 2.5 });
      const gHere = T.gammaAt(p0, hb);
      PL.dot(p0, gHere - T.S(p0), { color: c.series[0], r: 4.5 });
      // ---- right: errors against ħ ----
      let emin = Infinity, emax = 0;
      for (const e of errs) for (let j = 1; j <= 3; j++) if (e[j] > 0) { emin = Math.min(emin, e[j]); emax = Math.max(emax, e[j]); }
      const yl = Math.pow(10, Math.floor(Math.log10(Math.max(emin, 1e-15))) - 0.3), yh = Math.pow(10, Math.ceil(Math.log10(emax)) + 0.2);
      PR.set({ y: [yl, yh] }).clear().frame();
      PR.vline(hb, { color: c.flow, width: 1.5 });
      const cols = [c.ink2, c.series[1], c.series[2]];
      for (let j = 1; j <= 3; j++) {
        PR.line(errs.map((e) => e[0]), errs.map((e) => Math.max(e[j], 1e-300)), { color: cols[j - 1], width: 2, dash: j === 1 ? [5, 4] : null });
        const s = slope(j);
        PR.text(errs[0][0], errs[0][j], `slope ${s.toFixed(2)}`, { dx: 6, dy: j === 1 ? -11 : 11, color: c.ink2, size: 11 });
      }
      const g = gHere, s0 = T.S(p0), o = T.one(p0, hb), t = T.two(p0, hb);
      const eNow = [Math.abs(g - s0), Math.abs(g - s0 - o), Math.abs(g - s0 - o - t)];
      eNow.forEach((e, j) => PR.dot(hb, Math.max(e, 1e-300), { color: cols[j], r: 4 }));
      k.key(ui.key, [
        { label: "exact", color: c.series[0] },
        { label: "tree: $\\Gamma\\approx S$", color: c.ink2, dash: true },
        { label: "one loop: $+\\tfrac{\\hbar}{2}\\log S''$", color: c.series[1] },
        { label: "two loops: $+\\hbar^2\\big[\\tfrac{S''''}{8S''^2}-\\tfrac{S'''^2}{12S''^3}\\big]$", color: c.series[2], dash: true },
      ]);
      ro.set("g", "$\\Gamma(\\varphi_0)-S(\\varphi_0)$ exact =", TS.fmt(g - s0, 6));
      ro.set("o", "one loop =", TS.fmt(o, 6));
      ro.set("t", "two loops =", TS.fmt(o + t, 6));
      ro.set("e", "errors: tree, one, two loops =", eNow.map((e) => TS.fmt(e, 2)).join(",  "));
      ro.set("s", "slopes at small ħ =", [1, 2, 3].map((j) => slope(j).toFixed(2)).join(",  "));
    }
    let pending = 0;
    const later = (fn) => { if (pending) cancelAnimationFrame(pending); pending = requestAnimationFrame(() => { pending = 0; fn(); draw(); }); };
    k.defer(() => pending && cancelAnimationFrame(pending));
    sH.on(() => later(computeCurve));
    sP.on(() => later(computeErrors));
    sL.on(() => later(computeTheory));
    sM.on(() => later(computeTheory));
    k.hover(cvL, PL, (x) => {
      const c = k.colors(), hb = sH.value;
      let best = curve[0]; for (const q of curve) if (Math.abs(q[0] - x) < Math.abs(best[0] - x)) best = q;
      return [{ label: `exact at φ = ${x.toFixed(2)}`, value: TS.fmt(best[1], 4), color: c.series[0] }, { label: "one loop", value: TS.fmt(T.one(x, hb), 4), color: c.series[1] }, { label: "two loops", value: TS.fmt(T.one(x, hb) + T.two(x, hb), 4), color: c.series[2] }];
    });
    k.hover(cvR, PR, (x) => {
      const c = k.colors();
      let best = errs[0]; for (const e of errs) if (Math.abs(Math.log(e[0] / x)) < Math.abs(Math.log(best[0] / x))) best = e;
      return [{ label: `tree error, ħ = ${best[0].toPrecision(2)}`, value: TS.fmt(best[1], 3), color: c.ink2 }, { label: "one-loop error", value: TS.fmt(best[2], 3), color: c.series[1] }, { label: "two-loop error", value: TS.fmt(best[3], 3), color: c.series[2] }];
    });
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    computeTheory();
    draw();
  },
});

})();
