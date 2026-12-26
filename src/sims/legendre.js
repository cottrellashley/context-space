/* sim: legendre.js */
(function(){
/* The Legendre transform in zero dimensions.
   Z(J) = ∫ dφ/√(2πħ) exp(−(S(φ) − Jφ)/ħ),  S(φ) = ½m²φ² + λφ⁴/4!.
   W(J) = ħ log Z(J),  φ_cl = W′(J) = ⟨φ⟩_J,  Γ(φ_cl) = Jφ_cl − W(J).
   The measure dφ/√(2πħ) is chosen so that a Gaussian S gives Γ = S + (ħ/2) log S″ exactly, with no
   additive constant. Every J gives one exact point (φ_cl, Γ) by numerical integration (the
   trapezoid rule, which converges geometrically for these smooth, fast-decaying integrands), so Γ
   is drawn parametrically and never by inverting anything approximately. */
TS.sim("legendre", {
  title: "From W(J) to Γ(φ) by a Legendre transform",
  hint: "move J or drag a plot; lower ħ; make m² negative",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.78), 240, 380);
    const cvW = k.canvas(left, { height: HT, drag: true }), cvG = k.canvas(right, { height: HT, drag: true });
    const PW = k.plot(cvW, { x: [-1, 1], y: [0, 1], xlabel: "source J", ylabel: "W(J) = ħ log Z(J)" });
    const PG = k.plot(cvG, { x: [-1, 1], y: [0, 1], xlabel: "field φ", ylabel: "Γ(φ) and S(φ)" });

    const A = 5;                                   // J = Jmax·sinh(A s)/sinh(A): fine steps near J = 0
    let st = null, J = 0;
    const sJ = k.slider(ui.controls, { label: "source $J$", min: -1, max: 1, step: 0.001, value: 0.3, fmt: (s) => TS.fmt(Jof(s), 3), id: "J" });
    const sH = k.slider(ui.controls, { label: "$\\hbar$", min: 0.02, max: 2, log: true, value: opts.hbar || 0.5, fmt: (v) => v.toPrecision(3), id: "hbar" });
    const sL = k.slider(ui.controls, { label: "$\\lambda$", min: 0.2, max: 4, step: 0.05, value: opts.lambda || 1, fmt: (v) => v.toFixed(2), id: "lambda" });
    const sM = k.slider(ui.controls, { label: "$m^2$", min: -1.5, max: 1.5, step: 0.05, value: opts.m2 == null ? 1 : opts.m2, fmt: (v) => v.toFixed(2), id: "m2" });
    const ro = k.readout(ui.readout);

    function Jof(s) { return st ? (st.Jmax * Math.sinh(A * s)) / Math.sinh(A) : 0; }
    function sOf(j) { return st ? M.clamp(Math.asinh((j * Math.sinh(A)) / st.Jmax) / A, -1, 1) : 0; }

    function compute() {
      const hb = sH.value, lam = sL.value, m2 = sM.value;
      const S = (p) => 0.5 * m2 * p * p + (lam * p * p * p * p) / 24;
      const S1 = (p) => m2 * p + (lam * p * p * p) / 6;
      const S2 = (p) => m2 + (lam * p * p) / 2;
      const v = m2 < 0 ? Math.sqrt((-6 * m2) / lam) : 0;          // classical minima ±v
      const phiW = m2 < 0 ? Math.max(1.55 * v, 2.2) : 2.6;
      const Jmax = S1(phiW);
      // integration grid: wide enough that the integrand is below e^-40 of its peak at the edges,
      // fine enough to resolve the narrowest peak (width √(ħ/S″)) with several points
      let fmin = Infinity, pstar = 0; for (let i = 0; i <= 400; i++) { const p = (i / 400) * phiW * 1.4, f = S(p) - Jmax * p; if (f < fmin) { fmin = f; pstar = p; } }
      let R = Math.max(phiW, pstar); while (S(R) - Jmax * R < fmin + 40 * hb && R < 60) R += 0.02 * phiW;
      const curv = Math.max(S2(phiW * 1.1), Math.abs(m2), 0.05);
      const h0 = Math.min(Math.sqrt(hb / curv) / 3, R / 400);
      const N = Math.min(12000, Math.max(800, Math.ceil((2 * R) / h0)));
      const h = (2 * R) / N;
      const xs = new Float64Array(N + 1), Sg = new Float64Array(N + 1), ex = new Float64Array(N + 1);
      for (let i = 0; i <= N; i++) { xs[i] = -R + i * h; Sg[i] = S(xs[i]); }
      const norm = Math.log(h / Math.sqrt(2 * Math.PI * hb));
      function stats(j) {
        let emax = -Infinity, imax = 0;
        for (let i = 0; i <= N; i++) { const e = (j * xs[i] - Sg[i]) / hb; ex[i] = e; if (e > emax) { emax = e; imax = i; } }
        const ref = xs[imax];
        let z = 0, s1 = 0, s2 = 0;
        for (let i = 0; i <= N; i++) { const d = ex[i] - emax; if (d < -700) continue; const w = Math.exp(d), u = xs[i] - ref; z += w; s1 += w * u; s2 += w * u * u; }
        const m1 = s1 / z;
        return { J: j, W: hb * (emax + Math.log(z) + norm), phi: ref + m1, W2: (s2 / z - m1 * m1) / hb };
      }
      // J ≥ 0, refined wherever φ_cl moves fast (the jump across the flat region when m² < 0)
      let pts = []; const K0 = 96;
      for (let i = 0; i <= K0; i++) pts.push(stats((Jmax * i) / K0));
      const dphi = phiW / 170;
      for (let pass = 0; pass < 14 && pts.length < 1600; pass++) {
        const out = [pts[0]]; let added = 0;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          if (Math.abs(b.phi - a.phi) > dphi && b.J - a.J > 1e-9) { out.push(stats((a.J + b.J) / 2)); added++; }
          out.push(b);
        }
        pts = out;
        if (!added) break;
      }
      const all = [];
      for (let i = pts.length - 1; i >= 1; i--) all.push({ J: -pts[i].J, W: pts[i].W, phi: -pts[i].phi, W2: pts[i].W2 });
      for (const p of pts) all.push(p);
      for (const p of all) p.G = p.J * p.phi - p.W;
      // classical W₀(J) = max_φ (Jφ − S): parametrised by φ ≥ v, where S is convex
      const cl = [];
      for (let i = 0; i <= 240; i++) { const p = v + ((phiW * 1.08 - v) * i) / 240, j = S1(p); if (j > Jmax * 1.02) break; cl.push([j, j * p - S(p)]); }
      const W0 = [...cl.slice(1).reverse().map(([j, w]) => [-j, w]), ...cl];
      st = { hb, lam, m2, S, S1, S2, v, phiW, Jmax, all, W0, stats };
      J = M.clamp(J, -Jmax, Jmax);
      sJ.set(sOf(J), true);
    }

    // exact Γ at φ by interpolation in the dense parametric samples (for hover and dragging)
    function atPhi(p) {
      const a = st.all;
      let lo = 0, hi = a.length - 1;
      if (p <= a[0].phi) return a[0]; if (p >= a[hi].phi) return a[hi];
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid].phi < p) lo = mid; else hi = mid; }
      const t = (p - a[lo].phi) / (a[hi].phi - a[lo].phi || 1);
      return { J: a[lo].J + t * (a[hi].J - a[lo].J), G: a[lo].G + t * (a[hi].G - a[lo].G), phi: p };
    }
    function atJ(j) {
      const a = st.all;
      let lo = 0, hi = a.length - 1;
      if (j <= a[0].J) return a[0]; if (j >= a[hi].J) return a[hi];
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid].J < j) lo = mid; else hi = mid; }
      const t = (j - a[lo].J) / (a[hi].J - a[lo].J || 1);
      return { W: a[lo].W + t * (a[hi].W - a[lo].W), phi: a[lo].phi + t * (a[hi].phi - a[lo].phi) };
    }
    const oneLoop = (p) => { const s2 = st.S2(p); return s2 > 0 ? st.S(p) + 0.5 * st.hb * Math.log(s2) : NaN; };
    const hull = (p) => (Math.abs(p) < st.v ? st.S(st.v) : st.S(p));

    function draw() {
      if (!st) return;
      const c = k.colors(), { all, W0, phiW, Jmax, S, hb, m2, v } = st;
      const here = st.stats(J), phi = here.phi, G = J * phi - here.W;
      // ---- left: W(J) ----
      let wlo = Infinity, whi = -Infinity;
      for (const p of all) { wlo = Math.min(wlo, p.W); whi = Math.max(whi, p.W); }
      for (const [, w] of W0) { wlo = Math.min(wlo, w); whi = Math.max(whi, w); }
      // show the tangent's intercept −Γ when that costs at most half the plot again
      const showG = -G >= wlo - 0.5 * (whi - wlo) && -G <= whi + 0.5 * (whi - wlo);
      if (showG) { wlo = Math.min(wlo, -G); whi = Math.max(whi, -G); }
      const wpad = 0.08 * (whi - wlo || 1);
      PW.set({ x: [-Jmax, Jmax], y: [wlo - wpad, whi + wpad] }).clear().frame();
      PW.hline(0, { color: c.rule }); PW.vline(0, { color: c.rule });
      PW.line(W0.map((q) => q[0]), W0.map((q) => q[1]), { color: c.ink2, width: 1.6, dash: [5, 4] });
      PW.line(all.map((p) => p.J), all.map((p) => p.W), { color: c.series[0], width: 2.5 });
      PW.fn((x) => here.W + phi * (x - J), { color: c.flow, width: 1.6 });
      if (showG) { PW.dot(0, -G, { color: c.flow, r: 3.5, hollow: true }); PW.text(0, -G, "−Γ(φ)", { dx: 8, dy: 10, color: c.flow, size: 11 }); }
      PW.dot(J, here.W, { color: c.flow, r: 4.5 });
      PW.text(J, here.W, `slope φ = ${phi.toFixed(3)}`, { dx: J > 0 ? -10 : 10, dy: -16, align: J > 0 ? "right" : "left", color: c.ink2, size: 11 });
      // ---- right: Γ(φ) against S and the one-loop formula ----
      let glo = Infinity, ghi = -Infinity;
      for (const p of all) if (Math.abs(p.phi) <= phiW) { glo = Math.min(glo, p.G); ghi = Math.max(ghi, p.G); }
      for (let i = 0; i <= 120; i++) { const p = -phiW + (2 * phiW * i) / 120; glo = Math.min(glo, S(p)); ghi = Math.max(ghi, S(p)); const o = oneLoop(p); if (Number.isFinite(o)) glo = Math.min(glo, o); }
      const showW = -here.W >= glo - 0.5 * (ghi - glo) && -here.W <= ghi + 0.5 * (ghi - glo);
      if (showW) { glo = Math.min(glo, -here.W); ghi = Math.max(ghi, -here.W); }
      const gpad = 0.08 * (ghi - glo || 1);
      PG.set({ x: [-phiW, phiW], y: [glo - gpad, ghi + gpad * 0.6] }).clear().frame();
      PG.vline(0, { color: c.rule });
      if (m2 < 0) { PG.band(-v, v, { color: c.flow, alpha: 0.06 }); PG.fn(hull, { color: c.muted, width: 1.6, dash: [2, 4] }); }
      PG.fn(S, { color: c.ink2, width: 1.6, dash: [5, 4] });
      PG.fn(oneLoop, { color: c.series[1], width: 2 });
      PG.line(all.map((p) => p.phi), all.map((p) => p.G), { color: c.series[0], width: 2.5 });
      PG.fn((x) => G + J * (x - phi), { color: c.flow, width: 1.6 });
      if (showW) { PG.dot(0, -here.W, { color: c.flow, r: 3.5, hollow: true }); PG.text(0, -here.W, "−W(J)", { dx: 8, dy: 11, color: c.flow, size: 11 }); }
      PG.dot(phi, G, { color: c.flow, r: 4.5 });
      k.key(ui.key, [
        { label: "exact $W(J)$ and $\\Gamma(\\varphi)$", color: c.series[0] },
        { label: "classical: $\\max_\\varphi(J\\varphi-S)$ and $S(\\varphi)$", color: c.ink2, dash: true },
        { label: "one loop $S+\\tfrac{\\hbar}{2}\\log S''$", color: c.series[1] },
        ...(m2 < 0 ? [{ label: "convex hull of $S$", color: c.muted, dash: true }] : []),
        { label: "tangent at the chosen $J$", color: c.flow },
      ]);
      ro.set("J", "$J$ =", TS.fmt(J, 4));
      ro.set("phi", "$\\varphi_{cl}=W'(J)$ =", phi.toFixed(4));
      ro.set("W", "$W(J)$ =", here.W.toFixed(4));
      ro.set("G", "$\\Gamma(\\varphi_{cl})=J\\varphi_{cl}-W$ =", G.toFixed(4));
      ro.set("S", "$S(\\varphi_{cl})$ =", S(phi).toFixed(4));
      const o = oneLoop(phi);
      ro.set("one", "one loop =", Number.isFinite(o) ? o.toFixed(4) : "undefined (S″ < 0)");
      ro.set("curv", "$\\Gamma''=1/W''$ =", TS.fmt(1 / here.W2, 3));
    }

    let pending = 0;
    const recompute = () => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; compute(); draw(); }); };
    k.defer(() => pending && cancelAnimationFrame(pending));
    sJ.on((s) => { J = Jof(s); draw(); });
    sH.on(recompute); sL.on(recompute); sM.on(recompute);
    const setJ = (j) => { J = M.clamp(j, -st.Jmax, st.Jmax); sJ.set(sOf(J), true); draw(); };
    k.pointer(cvW, { down: (p) => setJ(PW.ix(p.x)), move: (p) => setJ(PW.ix(p.x)) });
    k.pointer(cvG, { down: (p) => setJ(atPhi(PG.ix(p.x)).J), move: (p) => setJ(atPhi(PG.ix(p.x)).J) });
    k.hover(cvW, PW, (x) => { if (!st) return []; const c = k.colors(), q = atJ(x); return [{ label: `W at J = ${x.toFixed(3)}`, value: q.W.toFixed(4), color: c.series[0] }, { label: "slope φ_cl", value: q.phi.toFixed(4), color: c.ink2 }]; });
    k.hover(cvG, PG, (x) => {
      if (!st) return [];
      const c = k.colors(), q = atPhi(x), o = oneLoop(x);
      const rows = [{ label: `Γ at φ = ${x.toFixed(3)}`, value: q.G.toFixed(4), color: c.series[0] }, { label: "S", value: st.S(x).toFixed(4), color: c.ink2 }];
      if (Number.isFinite(o)) rows.push({ label: "one loop", value: o.toFixed(4), color: c.series[1] });
      rows.push({ label: "J = Γ′(φ)", value: TS.fmt(q.J, 3), color: c.flow });
      return rows;
    });
    cvW.onResize = draw; cvG.onResize = draw;
    k.onTheme(draw);
    compute();
    J = opts.J != null ? M.clamp(+opts.J, -st.Jmax, st.Jmax) : 0.25 * st.Jmax;
    sJ.set(sOf(J), true);
    draw();
  },
});

})();
