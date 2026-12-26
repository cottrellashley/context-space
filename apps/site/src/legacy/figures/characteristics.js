/* sim: characteristics.js */
(function(){
/* Characteristics of the Callan–Symanzik equation for φ⁴ in d = 4 − ε, with g = λ/16π²:
       β(g) = μ dg/dμ = −ε g + 3 g²   (one loop),      γ(g) = g²/12   (two loops),
   fixed point g* = ε/3, η = 2γ(g*) = ε²/54.
   The flow is solvable: u = 1/g obeys du/dt = ε u − 3, so u(t) = 3/ε + (u0 − 3/ε) e^{εt}  (u0 − 3t at ε = 0).
   Left: the plane (t = ln μ/μ0, g). Its colour is the coupling an experiment at the fixed probe scale μ0 would
   measure, i.e. the flow of (t, g) back to t = 0; it is constant along every characteristic, the integral curves of
   ∂_t + β(g)∂_g. Right: along the chosen characteristic, the local exponent of the propagator, G(p) ∝ p^(−2+η_eff)
   with η_eff = 2γ(ḡ) (up to O(g³) terms that vanish at the fixed point). */
TS.sim("characteristics", {
  title: "Characteristics of the Callan–Symanzik equation",
  hint: "drag the point; change the dimension",
  mount(root, opts, k) {
    const M = k.math;
    const T0 = -8, T1 = 8, GMAX = 0.8;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.74), 250, 380);
    const cvL = k.canvas(left, { height: H, drag: true }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [T0, T1], y: [0, GMAX], xlabel: "ln(μ/μ₀): the scale where the coupling is quoted", ylabel: "coupling g = λ/16π²", pad: { t: 30 } });
    const pR = k.plot(cvR, { x: [T0, T1], y: [0, 0.05], xlabel: "ln(p/μ₀)", ylabel: "local anomalous exponent", pad: { t: 30, l: 60 } });

    const eps = k.slider(ui.controls, { label: "$\\epsilon$ in $d=4-\\epsilon$", id: "eps", min: 0, max: 1, step: 0.01, value: opts.eps != null ? opts.eps : 1, fmt: (v) => v.toFixed(2) });
    const lines = k.check(ui.controls, { label: "show the vector field", id: "vf", value: true });
    const ro = k.readout(ui.readout);
    const P = { t: opts.t != null ? opts.t : 0, g: opts.g != null ? opts.g : 0.12 };

    /* ---------- the flow ---------- */
    const beta = (g, e) => -e * g + 3 * g * g;
    const gamma = (g) => (g * g) / 12;
    function flow(g0, dt, e) {                       // coupling after running by dt from g0; NaN past a Landau pole
      if (!(g0 > 0)) return 0;
      const u0 = 1 / g0;
      const u = e < 1e-5 ? u0 - 3 * dt : 3 / e + (u0 - 3 / e) * Math.exp(e * dt);
      return u > 0 ? 1 / u : NaN;
    }

    /* ---------- background: the coupling at the probe scale, cached as an offscreen image ---------- */
    let bg = null, bgKey = "";
    function background() {
      const c = k.colors(), e = eps.value, R = pL.rect, w = Math.max(1, Math.round(R.w / 2)), h = Math.max(1, Math.round(R.h / 2));   // half resolution, smoothed when drawn
      const key = [e, w, h, c.dark].join();
      if (bg && bgKey === key) return bg;
      const off = document.createElement("canvas"); off.width = w; off.height = h;
      const ctx = off.getContext("2d"), img = ctx.createImageData(w, h), d = img.data;
      const undef = c.rgb(c.rule);
      for (let j = 0; j < h; j++) {
        const g = GMAX * (1 - (j + 0.5) / h);
        for (let i = 0; i < w; i++) {
          const t = T0 + ((i + 0.5) / w) * (T1 - T0);
          const gp = flow(g, -t, e), o = 4 * (j * w + i);
          if (Number.isFinite(gp)) { const col = c.seqRGB(0.08 + 0.52 * Math.min(1, gp / GMAX)); d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
          else { d[o] = undef[0]; d[o + 1] = undef[1]; d[o + 2] = undef[2]; d[o + 3] = 255; }
        }
      }
      ctx.putImageData(img, 0, 0);
      bg = off; bgKey = key;
      return bg;
    }

    function curve(t0, g0, e, n = 400) {
      const ts = M.linspace(T0, T1, n), gs = ts.map((t) => flow(g0, t - t0, e));
      return { ts, gs };
    }
    function title(Pl, s) { Pl.text(Pl.rect.l, 15, s, { px: true, size: 12, color: k.colors().ink, halo: false }); }

    function draw() {
      const c = k.colors(), e = eps.value, gs = e / 3, eta = (e * e) / 54;
      /* ---- left ---- */
      pL.clear();
      const R = pL.rect;
      cvL.ctx.save(); cvL.ctx.imageSmoothingEnabled = true; cvL.ctx.drawImage(background(), R.l, R.t, R.w, R.h); cvL.ctx.restore();
      pL.frame();
      title(pL, "Characteristics: integral curves of ∂/∂t + β(g) ∂/∂g");
      if (lines.value) {                              // the vector field (1, β), drawn in screen space
        const ctx = cvL.ctx;
        pL.clip(() => {
          ctx.strokeStyle = c.alpha(c.ink, 0.45); ctx.fillStyle = c.alpha(c.ink, 0.45); ctx.lineWidth = 1.2; ctx.setLineDash([]);
          for (let t = T0 + 1; t < T1; t += 2) for (let g = 0.05; g < GMAX; g += 0.1) {
            const x = pL.X(t), y = pL.Y(g), dx = pL.X(t + 1) - x, dy = pL.Y(g + beta(g, e)) - y, L = Math.hypot(dx, dy) || 1;
            const ux = dx / L, uy = dy / L, s = 9;
            ctx.beginPath(); ctx.moveTo(x - ux * s, y - uy * s); ctx.lineTo(x + ux * s, y + uy * s); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + ux * (s + 3), y + uy * (s + 3)); ctx.lineTo(x + ux * s - uy * 3, y + uy * s + ux * 3); ctx.lineTo(x + ux * s + uy * 3, y + uy * s - ux * 3); ctx.fill();
          }
        });
      }
      for (const gp of [0.03, 0.06, 0.1, 0.15, 0.22, 0.3, 0.42, 0.58]) {   // a family of characteristics, labelled by their probe value
        const cu = curve(0, gp, e);
        pL.line(cu.ts, cu.gs, { color: c.alpha(c.ink, 0.5), width: 1.1 });
      }
      if (e > 0) { pL.hline(gs, { color: c.mark, width: 1.8, dash: [6, 4] }); pL.text(T1, gs, "fixed point g*", { dx: -6, dy: -10, align: "right", size: 11, color: c.mark }); }
      pL.vline(0, { color: c.ink2, dash: [2, 3] });
      if (!Number.isFinite(flow(GMAX * 0.9, -T0, e))) pL.text(pL.rect.l + 6, pL.rect.t + 14, "a Landau pole lies", { px: true, size: 11, color: c.ink2 }).text(pL.rect.l + 6, pL.rect.t + 29, "between here and μ₀", { px: true, size: 11, color: c.ink2 });
      pL.text(0, GMAX, "probe scale μ₀", { dx: 5, dy: 10, size: 11, color: c.ink2 });
      const cu = curve(P.t, P.g, e);
      pL.line(cu.ts, cu.gs, { color: c.panel, width: 6 });
      pL.line(cu.ts, cu.gs, { color: c.accent, width: 2.5 });
      pL.dot(P.t, P.g, { color: c.accent, r: 6 });
      const gProbe = flow(P.g, -P.t, e);
      if (Number.isFinite(gProbe) && gProbe < GMAX) pL.dot(0, gProbe, { color: c.ink, r: 4, hollow: true });

      /* ---- right ---- */
      const etas = cu.gs.map((g) => (Number.isFinite(g) ? 2 * gamma(g) : NaN));
      let top = Math.max(1.6 * eta, 0.004);
      for (const v of etas) if (Number.isFinite(v) && v < 0.12) top = Math.max(top, v * 1.12);
      pR.set({ y: [0, Math.min(top, 0.12)] }).clear().frame();
      title(pR, "Anomalous scaling along this curve");
      if (e > 0) { pR.hline(eta, { color: c.mark, width: 1.8, dash: [6, 4] }); pR.text(T0, eta, `η = ε²/54 = ${eta.toFixed(4)}`, { dx: 6, dy: -10, size: 11, color: c.mark }); }
      pR.line(cu.ts, etas, { color: c.accent, width: 2.5 });
      pR.vline(P.t, { color: c.ink2, dash: [2, 3] });

      /* ---- numbers ---- */
      ro.set("gs", "fixed point $g^*=\\epsilon/3$:", e > 0 ? `${gs.toFixed(4)}  (λ* = ${(16 * Math.PI * Math.PI * gs).toFixed(2)})` : "none: only g = 0 in d = 4");
      ro.set("eta", "$\\eta=2\\gamma(g^*)=\\epsilon^2/54$:", e > 0 ? eta.toFixed(4) + (Math.abs(e - 1) < 1e-9 ? "  (3D Ising, exact: 0.0363)" : "") : "0");
      ro.set("pt", "the point:", `ln(μ/μ₀) = ${P.t.toFixed(2)}, g = ${P.g.toFixed(4)}`);
      ro.set("probe", "coupling seen at the probe scale, constant along the curve:", Number.isFinite(gProbe) ? gProbe.toFixed(4) : "none (a Landau pole lies in between)");
    }

    /* ---------- dragging the point ---------- */
    const setFrom = (q) => {
      if (!pL.inside(q.x, q.y)) return;
      P.t = M.clamp(pL.ix(q.x), T0, T1); P.g = M.clamp(pL.iy(q.y), 0.002, GMAX * 0.995);
      draw();
    };
    k.pointer(cvL, { down: setFrom, move: setFrom });

    k.hover(cvR, pR, (x) => {
      const c = k.colors(), g = flow(P.g, x - P.t, eps.value);
      if (!Number.isFinite(g)) return [{ label: `ln(p/μ₀) = ${x.toFixed(2)}: past the Landau pole`, value: "", color: null }];
      return [{ label: "local exponent 2γ(ḡ)", value: (2 * gamma(g)).toFixed(5), color: c.accent }, { label: "running coupling ḡ", value: g.toFixed(4), color: null }, { label: `at ln(p/μ₀) = ${x.toFixed(2)}`, value: "", color: null }];
    });
    eps.on(draw); lines.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(() => { bg = null; draw(); });
    draw();
  },
});

})();
