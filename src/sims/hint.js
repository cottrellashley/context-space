/* sim: hint.js */
(function(){
/* A hint of renormalization: the φ⁴ four-point amplitude with a momentum cutoff Λ.
   One loop, symmetric point s = t = u = p² (Euclidean), p ≪ Λ:
       A(p) = λ0 − b λ0² ln(Λ²/p²),   b = 3/(32π²)   (three bubbles, each (1/16π²) ln(Λ²/p²), times λ0²/2)
   Measured coupling: λR ≡ A(μ). Holding λR fixed fixes the bare coupling,
       one loop:        λ0(Λ) = λR + b λR² ln(Λ²/μ²)
       leading logs:    λ0(Λ) = λR / (1 − b λR ln(Λ²/μ²))     (diverges at the Landau pole)
   and the prediction no longer knows about Λ:
       one loop:        A(p) = λR + b λR² ln(p²/μ²)
       leading logs:    1/A(p) = 1/λ0 + b ln(Λ²/p²) = 1/λR − b ln(p²/μ²).
   Left: λ0 against the cutoff. Right: A(p) computed through the bare route for four cutoffs at once. */
TS.sim("hint", {
  title: "A hint of renormalization",
  hint: "drag the sliders; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const b = 3 / (32 * Math.PI * Math.PI);
    const XMIN = 1e-4, XMAX = 1e24;
    const WID = [2, 4.5, 7, 10];          // by cutoff index: the largest cutoff is drawn widest, underneath the others
    const L2 = (a, c) => 2 * Math.log(a / c); // ln(a²/c²)

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.74), 250, 380);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [XMIN, XMAX], xlog: true, xlabel: "cutoff Λ (log scale, any fixed unit)", ylabel: "bare coupling λ₀", pad: { t: 44 } });
    const pR = k.plot(cvR, { x: [XMIN, XMAX], xlog: true, xlabel: "momentum p (log scale, same unit)", ylabel: "prediction A(p)", pad: { t: 44 } });

    const lamR = k.slider(ui.controls, { label: "measured $\\lambda_R$", min: 0.1, max: 10, value: opts.lambda || 1, log: true, fmt: (v) => v.toFixed(2), id: "lamr" });
    const mu = k.slider(ui.controls, { label: "scale $\\mu$", min: 0.01, max: 100, value: opts.mu || 1, log: true, fmt: (v) => TS.fmt(v, 2), id: "mu" });
    const Lam = k.slider(ui.controls, { label: "cutoff $\\Lambda$", min: 100, max: 1e20, value: opts.cutoff || 1e12, log: true, fmt: (v) => TS.fmt(v, 2), id: "cut" });
    const mode = k.select(ui.controls, { label: "terms kept", options: [{ value: "one", label: "strict one loop" }, { value: "ll", label: "leading logs resummed" }], value: opts.resum ? "ll" : "one", id: "mode" });
    const naive = k.check(ui.controls, { label: "hold the bare λ₀ fixed instead", value: !!opts.naive, id: "naive" });
    const keep = k.check(ui.controls, { label: "moving μ keeps the same theory", value: !!opts.keep, id: "keep" });
    const ro = k.readout(ui.readout);
    let LR = opts.lambda || 1;          // exact λR (the slider itself is quantized to 1000 steps)

    /* ---------- physics ---------- */
    const ll = () => mode.value === "ll";
    const pole = (lr, m) => m * Math.exp(1 / (2 * b * lr));            // Λ_L = μ e^{16π²/(3λR)}
    function lam0Of(Lc, lr, m, resum) {                                  // bare coupling that gives A(μ) = λR
      const L = L2(Lc, m);
      if (!resum) return lr + b * lr * lr * L;
      const den = 1 - b * lr * L;
      return den > 0 ? lr / den : Infinity;
    }
    function ampTuned(p, Lc, lr, m, resum) {                             // A(p) through the bare route, λ0 tuned
      if (!resum) return lr + b * lr * lr * L2(Lc, m) - b * lr * lr * L2(Lc, p); // consistent to O(λR²)
      const l0 = lam0Of(Lc, lr, m, true);
      if (!Number.isFinite(l0)) return NaN;
      return 1 / (1 / l0 + b * L2(Lc, p));
    }
    function ampBare(p, Lc, l0, resum) {                                 // A(p) at fixed bare λ0
      if (!resum) return l0 - b * l0 * l0 * L2(Lc, p);
      return 1 / (1 / l0 + b * L2(Lc, p));
    }
    const cutoffs = () => {                                              // four cutoffs spread evenly (in log) between μ and Λ
      const m = mu.value, Lc = Math.max(Lam.value, 10 * m);
      return [1, 2, 3, 4].map((j) => m * Math.pow(Lc / m, j / 4));
    };

    /* blend between "tuned" (0) and "bare fixed" (1), animated */
    let blend = naive.value ? 1 : 0;
    const anim = k.loop((dt) => {
      const target = naive.value ? 1 : 0;
      const step = dt / 0.7;
      blend = target > blend ? Math.min(target, blend + step) : Math.max(target, blend - step);
      draw();
      if (blend === target) anim.stop();
    }, { autoplay: false });
    naive.on(() => { if (k.reducedMotion) { blend = naive.value ? 1 : 0; draw(); } else anim.start(); });

    function curveFns() {
      const lr = LR, m = mu.value, resum = ll(), cs = cutoffs();
      const l0s = cs.map((c) => lam0Of(c, lr, m, resum));
      let ref = -1;                                                       // the fixed bare coupling: tuned for the largest valid cutoff
      for (let j = 3; j >= 0; j--) if (Number.isFinite(l0s[j])) { ref = j; break; }
      const l0fix = ref >= 0 ? l0s[ref] : NaN;
      return cs.map((c, j) => {
        const ok = Number.isFinite(l0s[j]);
        const f = (p) => {
          if (!ok || p > c * 1.0000001) return NaN;
          const a = ampTuned(p, c, lr, m, resum);
          if (blend <= 0) return a;
          const bb = ampBare(p, c, l0fix, resum);
          return (1 - blend) * a + blend * bb;
        };
        return { c, l0: l0s[j], ok, f, l0fix };
      });
    }

    function spread(fs) {                                                 // largest disagreement between the predictions
      const valid = fs.filter((q) => q.ok);
      if (valid.length < 2) return NaN;
      const top = Math.min(...valid.map((q) => q.c));
      let worst = 0;
      for (const p of M.logspace(XMIN, top, 40)) {
        const vs = valid.map((q) => q.f(p)).filter(Number.isFinite);
        if (vs.length > 1) worst = Math.max(worst, Math.max(...vs) - Math.min(...vs));
      }
      return worst;
    }

    function panelTitle(P, s, sub) {
      P.text(P.rect.l + 2, 13, s, { px: true, size: 12, color: k.colors().ink, halo: false });
      if (sub) P.text(P.rect.l + 2, 29, sub, { px: true, size: 11, color: k.colors().ink2, halo: false });
    }

    let lastMode = null;
    function draw() {
      const c = k.colors(), lr = LR, m = mu.value, resum = ll();
      if (lastMode !== resum) { ro.clear(); lastMode = resum; }
      const cs = cutoffs(), fs = curveFns(), pl = pole(lr, m);
      const ymax = 3 * lr;
      const col = (j) => c.series[j];

      /* ---- left: the bare coupling ---- */
      pL.set({ y: [0, ymax] }).clear().frame();
      panelTitle(pL, "What the bare coupling must be", blend > 0.5 ? "held at one value for all four cutoffs" : "it runs off as the cutoff grows");
      if (pl < XMAX) {
        pL.band(pl, XMAX, { color: c.mark, alpha: 0.07 });
        pL.vline(pl, { color: c.mark, dash: [5, 4], width: 1.5 });
        const onLeft = pL.X(pl) > pL.rect.r - 112, al = onLeft ? "right" : "left", dx = onLeft ? -6 : 6;
        pL.text(pl, ymax * 0.94, resum ? "Landau pole" : "loop = tree here", { dx, align: al, size: 11, color: c.mark });
        if (resum) pL.text(pl, ymax * 0.94, "no bare λ₀ beyond", { dx, dy: 15, align: al, size: 11, color: c.mark });
      }
      pL.hline(lr, { color: c.ink2, dash: [2, 4], width: 1.2 });
      pL.text(XMIN, lr, `measured λR = ${lr.toFixed(2)}`, { dx: 6, dy: 11, size: 11, color: c.ink2 });
      pL.vline(m, { color: c.muted, dash: [2, 3] });
      pL.fn((x) => lam0Of(x, lr, m, resum), { color: c.ink, width: 2.5, x0: m, x1: Math.min(XMAX, resum ? pl * 0.999999 : XMAX) });
      if (blend > 0 && Number.isFinite(fs[0].l0fix)) pL.hline(fs[0].l0fix, { color: c.flow, width: 2, dash: [6, 4], alpha: blend });
      fs.forEach((q, j) => {
        if (q.ok) {
          const y = (1 - blend) * q.l0 + blend * q.l0fix;
          pL.dot(q.c, Math.min(y, ymax * 0.985), { color: col(j), r: 5 });
        } else pL.dot(q.c, ymax * 0.985, { color: col(j), r: 4.5, hollow: true });
      });
      pL.text(m, 0, "μ", { dy: -10, align: "center", size: 11, color: c.muted });

      /* ---- right: the predictions ---- */
      pR.set({ y: [0, ymax] }).clear().frame();
      panelTitle(pR, blend > 0.5 ? "Predictions with the same bare λ₀" : "Predictions from four different cutoffs", blend > 0.5 ? "they disagree: the cutoff leaks into the physics" : "they coincide: the cutoff has dropped out");
      for (let j = 3; j >= 0; j--) {
        const q = fs[j];
        if (!q.ok) continue;
        const w = blend > 0 ? M.lerp(WID[j], 2.25, blend) : WID[j];
        pR.fn(q.f, { color: col(j), width: w, x1: q.c, n: 420 });
      }
      for (let j = 3; j >= 0; j--) {
        const q = fs[j];
        if (!q.ok) continue;
        const y = q.f(q.c);
        if (Number.isFinite(y) && y < ymax) pR.dot(q.c, y, { color: col(j), r: 4.5 });
      }
      if (blend < 1) {
        pR.dot(m, lr, { color: c.ink, r: 4.5 });
        pR.text(m, lr, "A(μ) = λR", { dx: 10, dy: 16, size: 11, color: c.ink });
      }

      /* ---- key and numbers ---- */
      k.key(ui.key, [
        ...fs.map((q, j) => ({ label: `Λ${"₁₂₃₄"[j]} = ${TS.fmt(q.c, 2)}${q.ok ? "" : " (no bare λ₀ exists)"}`, color: col(j) })),
        { label: resum ? "bare $\\lambda_0(\\Lambda)$ for fixed $\\lambda_R$ (leading logs)" : "bare $\\lambda_0(\\Lambda)$ for fixed $\\lambda_R$ (one loop)", color: c.ink },
      ]);
      const top = fs[3];
      ro.set("l0", `bare coupling at $\\Lambda_4$:`, top.ok ? TS.fmt(top.l0, 4) : "none: past the Landau pole");
      ro.set("pole", resum ? "Landau pole $\\mu\\,e^{16\\pi^2/3\\lambda_R}$ =" : "loop term equals tree term at $\\Lambda$ =", TS.fmt(pl, 3));
      const sp = spread(fs);
      ro.set("spread", "largest gap between the four predictions:", !Number.isFinite(sp) ? "—" : sp < 1e-9 ? `${TS.fmt(sp, 1)} (rounding)` : TS.fmt(sp, 3));
      if (resum) {
        const Lc = Math.max(Lam.value, 10 * m);
        ro.set("triv", "largest $\\lambda_R$ any $\\lambda_0$ gives at $\\Lambda_4$:", TS.fmt(1 / (b * L2(Lc, m)), 3));
      }
    }

    /* moving μ with "keep the theory": λR follows the running coupling */
    let muPrev = mu.value;
    mu.on((mNew) => {
      if (keep.value) {
        const lrOld = LR, resum = ll();
        let lrNew = resum ? 1 / (1 / lrOld - b * L2(mNew, muPrev)) : lrOld + b * lrOld * lrOld * L2(mNew, muPrev);
        if (!(lrNew > 0) || !Number.isFinite(lrNew)) lrNew = 10;
        LR = M.clamp(lrNew, 0.1, 10);
        lamR.set(LR, true);
      }
      muPrev = mNew;
      draw();
    });
    lamR.on((v) => { LR = v; draw(); }); Lam.on(draw); mode.on(draw); keep.on(draw);

    k.hover(cvR, pR, (x) => {
      const c = k.colors(), fs = curveFns();
      return fs.map((q, j) => {
        const v = q.f(x);
        return { label: `Λ${"₁₂₃₄"[j]} = ${TS.fmt(q.c, 2)}`, value: q.ok ? (Number.isFinite(v) ? v.toFixed(5) : "p > Λ") : "no λ₀", color: c.series[j] };
      }).concat([{ label: `at p = ${TS.fmt(x, 3)}`, value: "", color: null }]);
    });
    k.hover(cvL, pL, (x) => {
      const c = k.colors(), lr = LR, m = mu.value;
      if (x < m) return [{ label: "a cutoff must lie above μ", value: "", color: null }];
      const v = lam0Of(x, lr, m, ll());
      return [{ label: `λ₀ at Λ = ${TS.fmt(x, 3)}`, value: Number.isFinite(v) ? v.toFixed(5) : "none (past the pole)", color: c.ink },
        { label: "λ₀ − λR, eaten by the loop", value: Number.isFinite(v) ? (v - lr).toFixed(5) : "—", color: null }];
    });

    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
