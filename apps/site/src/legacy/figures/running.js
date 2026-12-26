/* sim: running.js */
(function(){
/* Running couplings at one loop. Everything here is "1/coupling is piecewise linear in ln μ":
     φ⁴:   μ dλ/dμ = 3λ²/16π²                 →  1/λ(μ) = 1/λ(μ0) − (3/16π²) ln(μ/μ0)
     QED:  μ dα/dμ = (2α²/3π) Σ N_c Q_f²       →  1/α(μ) = 1/α(μ0) − (2/3π) Σ N_c Q_f² ln(μ/μ0)
     QCD:  μ dα_s/dμ = −β0 α_s²/2π, β0 = 11 − 2n_f/3  →  1/α_s(μ) = 1/α_s(μ0) + (β0/2π) ln(μ/μ0)
     SM:   1/α_i(μ) = 1/α_i(M_Z) − (b_i/2π) ln(μ/M_Z),  b = (41/10, −19/6, −7), α_1 = (5/3) α_Y.
   Thresholds: a fermion of mass m is switched on at μ = m (one-loop matching, continuous coupling). */
TS.sim("running", {
  title: "Running couplings at one loop",
  hint: "pick a theory; hover the plot for values",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const MZ = 91.1876, ME = 0.000510999, MMU = 0.1056584, MTAU = 1.77686, MC = 1.27, MB = 4.18, MT = 172.7, MLIGHT = 0.3;
    const A_QED = 137.036, AS_MZ = 0.1180;
    const SM_INV = [59.02, 29.59, 8.475], SM_B = [41 / 10, -19 / 6, -7];
    const b0 = (n) => 11 - (2 * n) / 3;

    /* Integrate d(1/α)/d ln μ = slope(μ) from (ref, refInv) to x; slope is piecewise constant with breaks. */
    function runner(ref, refInv, breaks, slopeAt) {
      const cuts = breaks.map(Math.log);
      return (x) => {
        const a = Math.log(ref), b = Math.log(x), lo = Math.min(a, b), hi = Math.max(a, b);
        let cur = lo, acc = 0;
        for (const c of cuts.filter((t) => t > lo && t < hi).concat([hi])) { acc += slopeAt(Math.exp(0.5 * (cur + c))) * (c - cur); cur = c; }
        return refInv + (b >= a ? acc : -acc);
      };
    }
    function zeroOf(inv, lo, hi) {           // bisection in ln μ for 1/α = 0 (assumes a sign change)
      let a = Math.log(lo), b = Math.log(hi), fa = inv(lo);
      if (fa * inv(hi) > 0) return NaN;
      for (let i = 0; i < 200; i++) { const m = 0.5 * (a + b), fm = inv(Math.exp(m)); if (fm * fa > 0) { a = m; fa = fm; } else b = m; }
      return Math.exp(0.5 * (a + b));
    }

    /* ---- the theories ---- */
    const QED_F = [[ME, 1, "e"], [MMU, 1, "μ"], [MTAU, 1, "τ"], [MLIGHT, 4 / 3, ""], [MLIGHT, 1 / 3, ""], [MLIGHT, 1 / 3, "u d s"], [MC, 4 / 3, "c"], [MB, 1 / 3, "b"], [MT, 4 / 3, "t"]];
    const qedAll = runner(ME, A_QED, [...new Set(QED_F.map((f) => f[0]))].sort((x, y) => x - y),
      (mu) => -(2 / (3 * PI)) * QED_F.reduce((s, f) => s + (mu > f[0] ? f[1] : 0), 0));
    const qedE = (mu) => (mu > ME ? A_QED - (2 / (3 * PI)) * Math.log(mu / ME) : A_QED);
    const nfAt = (mu) => 3 + (mu > MC) + (mu > MB) + (mu > MT);
    const qcd = runner(MZ, 1 / AS_MZ, [MC, MB, MT], (mu) => b0(nfAt(mu)) / (2 * PI));
    const qcdFixed = (n) => (mu) => 1 / AS_MZ + (b0(n) / (2 * PI)) * Math.log(mu / MZ);
    const phi = (l0) => (mu) => 1 / l0 - (3 / (16 * PI * PI)) * Math.log(mu);
    const sm = (i) => (mu) => SM_INV[i] - (SM_B[i] / (2 * PI)) * Math.log(mu / MZ);

    /* ---- card ---- */
    const ui = k.card({});
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.5), 280, 440) });
    const P = k.plot(cv, { xlog: true, x: [1, 10], y: [0, 1], pad: { t: 26, r: 18, l: 68 } });
    const preset0 = ["phi4", "qed", "qcd", "sm"].includes(opts.preset) ? opts.preset : "qcd";
    const theory = k.select(ui.controls, { label: "theory", id: "theory", value: preset0, options: [
      { value: "phi4", label: "φ⁴ scalar" }, { value: "qed", label: "QED" }, { value: "qcd", label: "QCD" }, { value: "sm", label: "Standard Model gauge couplings" }] });
    const view = k.select(ui.controls, { label: "plot", id: "view", value: preset0 === "sm" ? "inv" : "a", options: [
      { value: "a", label: "the coupling" }, { value: "inv", label: "1 / coupling (straight lines)" }] });
    const lam = k.slider(ui.controls, { label: "$\\lambda$ at $\\mu_0=1$", id: "lam", min: 0.1, max: 10, value: opts.lambda || 1, log: true, fmt: (v) => v.toFixed(2) });
    const far = k.check(ui.controls, { label: "zoom out to the Landau poles", id: "far", value: !!opts.far });
    const nf = k.slider(ui.controls, { label: "what if $n_f$ were", id: "nf", min: 0, max: 20, step: 1, value: opts.nf != null ? opts.nf : 5, fmt: (v) => String(Math.round(v)) });
    const ro = k.readout(ui.readout);

    function sync() {
      const t = theory.value;
      lam.el.style.display = t === "phi4" ? "" : "none";
      far.el.style.display = t === "qed" ? "" : "none";
      nf.el.style.display = t === "qcd" ? "" : "none";
    }

    /* Build the current scene: curves (as 1/coupling), ranges, markers, readouts. */
    function scene() {
      const c = k.colors(), t = theory.value, inv = view.value === "inv";
      const S = { curves: [], marks: [], dots: [], poles: [], notes: [], ro: [] };
      if (t === "phi4") {
        const l0 = lam.value, f = phi(l0), pole = Math.exp(16 * PI * PI / (3 * l0));
        S.x = [1e-6, 1e30]; S.xlabel = "energy scale μ (log scale, units of μ₀)"; S.sym = "λ";
        S.curves.push({ f, label: "$\\lambda(\\mu)$, $\\beta=3\\lambda^2/16\\pi^2$", plain: "λ", color: c.series[0] });
        S.y = inv ? [0, f(1e-6) * 1.08] : [0, 3 * l0];
        if (pole < S.x[1]) S.poles.push({ x: pole, label: "Landau pole" });
        S.dots.push({ x: 1, f, color: c.series[0] });
        S.ro.push(["Landau pole $\\mu_0\\,e^{16\\pi^2/3\\lambda}$ =", TS.fmt(pole, 3) + " μ₀"]);
        S.ro.push(["$\\beta(\\lambda)$ at $\\mu_0$ =", TS.fmt(3 * l0 * l0 / (16 * PI * PI), 3)]);
      } else if (t === "qed") {
        const zoom = far.value;
        S.x = zoom ? [1e-4, 1e300] : [1e-4, 1e3]; S.xlabel = "energy scale μ (GeV, log scale)"; S.sym = "α";
        if (zoom) S.xticks = [1, 1e50, 1e100, 1e150, 1e200, 1e250, 1e300];
        S.curves.push({ f: qedE, label: "electron loops only", plain: "electron only", color: c.series[0] });
        S.curves.push({ f: qedAll, label: "all charged leptons and quarks (thresholds approximate)", plain: "all charged fermions", color: c.series[1] });
        S.y = zoom ? (inv ? [0, 142] : [0, 0.03]) : (inv ? [125.5, 138] : [1 / 138, 1 / 125.5]);
        const pE = ME * Math.exp(A_QED * 3 * PI / 2), pAll = zeroOf(qedAll, MT, 1e200);
        if (pE < S.x[1]) S.poles.push({ x: pE, label: "pole (e only)" });
        if (pAll < S.x[1]) S.poles.push({ x: pAll, label: "pole (all)" });
        if (!zoom) QED_F.forEach((f) => { if (f[2]) S.marks.push({ x: f[0], label: f[2] }); });
        S.dots.push({ x: MZ, f: qedAll, color: c.series[1] });
        S.ro.push(["$1/\\alpha(M_Z)$, all fermions =", qedAll(MZ).toFixed(2) + "  (measured ≈ 128 to 129)"]);
        S.ro.push(["$1/\\alpha(M_Z)$, electron only =", qedE(MZ).toFixed(2)]);
        S.ro.push(["Landau pole, electron only =", TS.fmt(pE, 2) + " GeV"]);
        S.ro.push(["Landau pole, all fermions ≈", TS.fmt(pAll, 2) + " GeV"]);
      } else if (t === "qcd") {
        const n = Math.round(nf.value), fx = qcdFixed(n), B = b0(n);
        S.x = [0.1, 1e19]; S.xlabel = "energy scale μ (GeV, log scale)"; S.sym = "αₛ";
        S.curves.push({ f: qcd, label: "QCD with quark thresholds at $m_c, m_b, m_t$", plain: "QCD (thresholds)", color: c.series[0] });
        S.curves.push({ f: fx, label: `what if $n_f=${n}$ at all scales`, plain: `${n} flavours, fixed`, color: c.series[1], dash: [6, 5] });
        S.y = inv ? [0, 56] : [0, 0.7];
        [[MC, "c"], [MB, "b"], [MT, "t"]].forEach(([x, l]) => S.marks.push({ x, label: l, bottom: true }));
        const L3 = zeroOf(qcd, 0.01, MC);
        S.poles.push({ x: L3, label: "Λ(QCD)" });
        const pf = zeroOf(fx, 1e-30, 1e200);
        if (Number.isFinite(pf) && pf > S.x[0] && pf < S.x[1] && Math.abs(pf - L3) / L3 > 0.02) S.poles.push({ x: pf, label: B > 0 ? `Λ (${n} flavours)` : `Landau pole (${n} flavours)`, color: c.series[1] });
        S.dots.push({ x: MZ, f: qcd, color: c.series[0] });
        S.ro.push(["$\\alpha_s(m_\\tau)$ =", (1 / qcd(MTAU)).toFixed(3)]);
        S.ro.push(["$\\alpha_s(m_b)$ =", (1 / qcd(MB)).toFixed(3)]);
        S.ro.push(["$\\alpha_s(m_t)$ =", (1 / qcd(MT)).toFixed(4)]);
        S.ro.push(["one-loop $\\Lambda^{(5)}$ =", (1000 * MZ * Math.exp(-2 * PI / (b0(5) * AS_MZ))).toFixed(0) + " MeV"]);
        S.ro.push(["$\\alpha_s$ blows up at $\\Lambda^{(3)}$ =", (1000 * L3).toFixed(0) + " MeV"]);
        S.ro.push([`what if: $\\beta_0=11-\\tfrac23 n_f$ =`, `${B.toFixed(2)}  (${B > 0 ? "asymptotically free" : B < 0 ? "not free: grows at high energy" : "no running"}; zero at 16.5 flavours)`]);
      } else {
        S.x = [10, 1e19]; S.xlabel = "energy scale μ (GeV, log scale)"; S.sym = "α";
        const names = ["$\\alpha_1=\\tfrac53\\alpha_Y$  (b = 41/10)", "$\\alpha_2$, SU(2)  (b = −19/6)", "$\\alpha_3=\\alpha_s$, SU(3)  (b = −7)"];
        for (let i = 0; i < 3; i++) S.curves.push({ f: sm(i), label: names[i], plain: ["α₁", "α₂", "α₃"][i], color: c.series[i], x0: MZ });
        S.y = inv ? [0, 64] : [0, 0.125];
        const pairs = [[0, 1, "α₁ = α₂"], [1, 2, "α₂ = α₃"], [0, 2, "α₁ = α₃"]];
        for (const [i, j, lab] of pairs) {
          const tt = (SM_INV[i] - SM_INV[j]) / ((SM_B[i] - SM_B[j]) / (2 * PI)), x = MZ * Math.exp(tt);
          S.dots.push({ x, f: sm(i), color: c.ink, hollow: true });
          S.ro.push([`${lab} at`, `${TS.fmt(x, 2)} GeV  (1/α = ${sm(i)(x).toFixed(1)})`]);
        }
        S.notes.push("one loop, all SM particles active from M(Z) up");
      }
      return S;
    }

    let lastKey = "";
    function draw() {
      const c = k.colors(), inv = view.value === "inv", S = scene();
      const val = (f) => (x) => { const v = f(x); return inv ? v : v > 0 ? 1 / v : NaN; };
      const ylab = inv ? `1 / ${S.sym}` : S.sym;
      P.set({ x: S.x, y: S.y, xlabel: S.xlabel, ylabel: ylab, xticks: S.xticks || null }).clear().frame();
      const R = P.rect;
      cv.ctx.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      let lastRight = -Infinity, row = 0;
      for (const m of [...S.marks].sort((u, v) => u.x - v.x)) {   // stagger labels that would collide
        P.vline(m.x, { color: c.muted, dash: [2, 4] });
        const w = cv.ctx.measureText(m.label).width, X = P.X(m.x);
        row = X - w / 2 < lastRight + 3 ? 1 - row : 0;
        if (row === 0 || X - w / 2 >= lastRight + 3) lastRight = X + w / 2; else lastRight = Math.max(lastRight, X + w / 2);
        const off = 9 + 13 * row;
        if (m.bottom) P.text(m.x, S.y[0], m.label, { dy: -off, align: "center", size: 11, color: c.muted });
        else P.text(m.x, S.y[1], m.label, { dy: off, align: "center", size: 11, color: c.muted });
      }
      for (const p of S.poles) {
        P.vline(p.x, { color: p.color || c.mark, dash: [5, 4], width: 1.5 });
        const right = P.X(p.x) > R.r - 120;
        P.text(p.x, S.y[0] + 0.07 * (S.y[1] - S.y[0]), p.label, { dx: right ? -6 : 6, align: right ? "right" : "left", size: 11, color: p.color ? c.ink2 : c.mark });
      }
      if (theory.value === "qcd") {                                // n_f labels between thresholds
        const segs = [[S.x[0], MC, "3"], [MC, MB, "4"], [MB, MT, "5"], [MT, S.x[1], "6"]];
        P.text(R.l, R.t - 13, "flavours", { px: true, align: "right", dx: -6, size: 11, color: c.ink2 });
        for (const [a, b, n] of segs) P.text(Math.sqrt(a * b), S.y[1], n, { dy: -13, align: "center", size: 11, color: c.ink2 });
      }
      for (const cu of S.curves) P.fn(val(cu.f), { color: cu.color, width: 2.25, dash: cu.dash, x0: cu.x0, n: 900 });
      for (const d of S.dots) { const y = val(d.f)(d.x); if (Number.isFinite(y)) P.dot(d.x, y, { color: d.color, r: 4.5, hollow: d.hollow }); }
      if (theory.value === "qcd") P.text(MZ, val(qcd)(MZ), "αₛ = 0.1180 at M(Z)", { dx: 8, dy: inv ? 12 : -12, size: 11, color: c.ink });
      if (theory.value === "qed") P.text(MZ, val(qedAll)(MZ), "M(Z)", { dx: 0, dy: inv ? 14 : -14, align: "center", size: 11, color: c.ink });
      if (theory.value === "sm") P.text(MZ, S.y[1], "M(Z)", { dy: 9, align: "center", size: 11, color: c.muted });
      for (const n of S.notes) P.text(R.r - 4, R.t + 12, n, { px: true, align: "right", size: 11, color: c.muted });

      k.key(ui.key, S.curves.map((cu) => ({ label: cu.label, color: cu.color, dash: !!cu.dash })));
      const key = theory.value + view.value;
      if (key !== lastKey) { ro.clear(); lastKey = key; }
      S.ro.forEach(([l, v], i) => ro.set("r" + i + theory.value, l, v));
    }

    k.hover(cv, P, (x) => {
      const S = scene(), inv = view.value === "inv";
      const rows = S.curves.map((cu) => {
        if (cu.x0 && x < cu.x0) return null;
        const v = cu.f(x);
        const shown = inv ? v.toFixed(3) : v > 0 ? TS.fmt(1 / v, 4) : "∞ (past the pole)";
        return { label: cu.plain, value: shown, color: cu.color };
      }).filter(Boolean);
      const extra = theory.value === "qcd" ? `, ${nfAt(x)} active flavours` : "";
      rows.push({ label: `μ = ${TS.fmt(x, 3)}${theory.value === "phi4" ? " μ₀" : " GeV"}${extra}`, value: "", color: null });
      return rows;
    });

    theory.on(() => { view.set(theory.value === "sm" ? "inv" : "a", true); sync(); draw(); });
    view.on(draw); lam.on(draw); far.on(draw); nf.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    sync();
    draw();
  },
});

})();
