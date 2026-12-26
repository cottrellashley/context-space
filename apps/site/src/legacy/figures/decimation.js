/* sim: decimation.js */
(function(){
/* Real-space renormalization on a single coupling K = J/k_BT, drawn as a cobweb plot.
   1D Ising, decimating every other spin (exact):     K' = ½ ln cosh 2K      (tanh K' = tanh² K)
   Migdal–Kadanoff, b = 2, d dimensions (approximate): move bonds K -> 2^{d-1} K, then decimate:
                                                       K' = ½ ln cosh(2^d K)
   Left: the map, the diagonal and the orbit K0, K1, ...; under it, the flow on the K axis.
   Right: the correlation length ξ(K) (log scale); every step lands exactly a factor 2 lower.
   ξ is defined from the flow itself, which makes the factor 2 exact:
     K < K*:  ⟨s0 s_r⟩ = tanh K_n at r = 2^n on the hierarchical lattice for which the map is exact,
              ξ = lim 2^n / (−ln tanh K_n)
     K > K*:  K_n grows like the area of an interface, K_n ≈ (2^n/ξ)^{d−1},  ξ = lim 2^n / K_n^{1/(d−1)}
   (1D: ξ = −1/ln tanh K exactly.) */
TS.sim("decimation", {
  title: "Decimation: the RG as a map on couplings",
  hint: "click or drag on the left plot to choose K₀",
  mount(root, opts, k) {
    const M = k.math, LN2 = Math.LN2;
    const lncosh = (x) => { x = Math.abs(x); return x + Math.log1p(Math.exp(-2 * x)) - LN2; };
    const MODELS = {
      "1d": { d: 1, label: "1D Ising (exact)", kmax: 2.4, K0: 1.6, ylo: 0.2, yhi: 400 },
      "mk2": { d: 2, label: "Migdal–Kadanoff, d = 2", kmax: 0.72, K0: 0.318, exactKc: 0.4406868, exactNu: "1", ylo: 0.2, yhi: 3e4 },
      "mk3": { d: 3, label: "Migdal–Kadanoff, d = 3", kmax: 0.26, K0: 0.0675, exactKc: 0.2216544, exactNu: "0.630", ylo: 0.2, yhi: 3e4 },
    };
    const R = (K, d) => 0.5 * lncosh(Math.pow(2, d) * K);
    const dR = (K, d) => 0.5 * Math.pow(2, d) * Math.tanh(Math.pow(2, d) * K);

    function fixedPoint(d) {
      if (d === 1) return null;
      // f(K) = R(K) − K is negative just above 0 and positive at large K: bisect.
      let a = 1e-4, b = 5;
      for (let i = 0; i < 200; i++) { const m = 0.5 * (a + b); if (R(m, d) - m < 0) a = m; else b = m; }
      return 0.5 * (a + b);
    }
    // Correlation length from the flow (see header). Returns NaN at the fixed point.
    function xi(K, d, Ks) {
      if (d === 1) return -1 / Math.log(Math.tanh(K));
      if (Math.abs(K - Ks) < 1e-13) return Infinity;
      let n = 0, Kn = K;
      if (K < Ks) {
        while (Kn > 1e-6 && n < 400) { Kn = R(Kn, d); n++; }
        // past here K' = 2^{2d−2} K² to 1e-11 relative: v = ln K + (2d−2) ln 2 doubles each step
        const v = Math.log(Kn) + (2 * d - 2) * LN2;
        return Math.pow(2, n) / -v;
      }
      while (Kn < 40 && n < 400) { Kn = R(Kn, d); n++; }
      // past here K' = 2^{d−1} K − ½ ln 2 exactly in floating point: w = K − c/(a−1) grows by 2^{d−1}
      const a = Math.pow(2, d - 1), w = Kn - 0.5 * LN2 / (a - 1);
      return Math.pow(2, n) / Math.pow(w, 1 / (d - 1));
    }

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const STRIP = 64;
    const H = (w) => M.clamp(Math.round(w * 0.78), 270, 390);
    const cvL = k.canvas(left, { height: (w) => H(w) + STRIP });
    const cvR = k.canvas(right, { height: (w) => H(w) + STRIP });
    const pL = k.plot(cvL, { x: [0, 1], y: [0, 1], ylabel: "K′ = R(K)", pad: { b: 28 + 22 + STRIP } });
    const pR = k.plot(cvR, { x: [0, 1], y: [0.1, 1e3], ylog: true, ylabel: "correlation length ξ (lattice spacings)", pad: { b: 28 + 22 + STRIP } });

    const modelSel = k.select(ui.controls, {
      label: "map", value: MODELS[opts.model] ? opts.model : "mk2",
      options: Object.entries(MODELS).map(([v, m]) => ({ value: v, label: m.label })),
    });
    let mdl = MODELS[modelSel.value];
    const k0 = k.slider(ui.controls, { label: "start $K_0$", min: 0.005, max: mdl.kmax, step: 0.0005, value: opts.K0 || mdl.K0, fmt: (v) => v.toFixed(4) });
    const stepBtn = k.button(ui.controls, "Step", () => {
      loop.stop();
      progress = progress >= orbit.length - 1 - 1e-9 ? 0 : Math.min(orbit.length - 1, Math.floor(progress + 1e-9) + 1);
      draw();
    });
    const nearBtn = k.button(ui.controls, "Start just above K*", () => {
      const s = fixedPoint(mdl.d); if (s == null) return;
      k0.set(+(s + (mdl.d === 2 ? 0.0015 : 0.0004)).toFixed(4));
    });
    const ro = k.readout(ui.readout);

    let Ks = null, orbit = [], progress = 0;
    const SECS_PER_STEP = 0.75;

    function buildOrbit() {
      const d = mdl.d, K0 = k0.value;
      orbit = [K0];
      let Kn = K0;
      for (let n = 0; n < 24; n++) {
        Kn = R(Kn, d);
        orbit.push(Kn);
        if (Kn < 2e-4 * mdl.kmax || Kn > 3 * mdl.kmax) break;
      }
    }
    function setModel() {
      mdl = MODELS[modelSel.value];
      Ks = fixedPoint(mdl.d);
      k0.input.max = String(mdl.kmax);
      k0.set(Math.min(k0.value, mdl.kmax), true);
      nearBtn.style.display = mdl.d === 1 ? "none" : "";
      pL.set({ x: [0, mdl.kmax], y: [0, mdl.kmax] });
      pR.set({ x: [0, mdl.kmax], y: [mdl.ylo, mdl.yhi] });
    }

    function wrap(g, text, x, y, maxW, lh) {
      let line = "", yy = y;
      for (const w of text.split(" ")) {
        const t = line ? line + " " + w : w;
        if (g.measureText(t).width > maxW && line) { g.fillText(line, x, yy); yy += lh; line = w; } else line = t;
      }
      if (line) g.fillText(line, x, yy);
    }
    // Chevrons along the K axis pointing the way the flow goes.
    function strip(P, cv, c, yS, upto) {
      const ctx = cv.ctx, R0 = P.rect, d = mdl.d;
      ctx.save();
      ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(R0.l, yS); ctx.lineTo(R0.r, yS); ctx.stroke();
      const dir = (K) => (d === 1 || K < Ks ? -1 : 1);
      const xs = Ks == null ? [] : [P.X(Ks)];
      const nCh = Math.max(6, Math.round(R0.w / 46));
      ctx.strokeStyle = c.flow; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
      for (let i = 0; i < nCh; i++) {
        const X = R0.l + ((i + 0.5) / nCh) * R0.w;
        if (xs.some((x0) => Math.abs(X - x0) < 14)) continue;
        const s = dir(P.ix(X));
        ctx.beginPath(); ctx.moveTo(X - 4 * s, yS - 5); ctx.lineTo(X + 3 * s, yS); ctx.lineTo(X - 4 * s, yS + 5); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx.textBaseline = "top";
      // the T = 0 end
      ctx.fillStyle = c.muted; ctx.textAlign = "right";
      ctx.fillText(d === 1 ? "K → ∞ (T = 0): unstable" : "→ K = ∞ (ordered)", R0.r, yS + 12);
      ctx.textAlign = "left";
      ctx.fillText(d === 1 ? "K = 0: stable" : "K = 0 (disordered)", R0.l, yS + 12);
      // exact critical coupling for comparison
      if (mdl.exactKc && mdl.exactKc < mdl.kmax) {
        const X = P.X(mdl.exactKc);
        ctx.strokeStyle = c.ink2; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(X, yS - 9); ctx.lineTo(X, yS + 9); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = c.ink2; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText(TS.subs("exact K_c"), X, yS - 10);
      }
      // fixed points
      const fp = (X, hollow) => {
        ctx.beginPath(); ctx.arc(X, yS, 7, 0, 7); ctx.fillStyle = c.panel; ctx.fill();
        ctx.beginPath(); ctx.arc(X, yS, 5, 0, 7);
        if (hollow) { ctx.lineWidth = 2; ctx.strokeStyle = c.mark; ctx.stroke(); } else { ctx.fillStyle = c.mark; ctx.fill(); }
      };
      fp(R0.l, false);
      if (Ks != null) {
        fp(P.X(Ks), true);
        ctx.fillStyle = c.mark; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText("K*", P.X(Ks), yS - 10);
      }
      // the orbit so far
      for (let n = 0; n <= upto && n < orbit.length; n++) {
        const K = orbit[n];
        if (K > mdl.kmax * 1.0001) continue;
        const X = P.X(K);
        ctx.beginPath(); ctx.arc(X, yS, n === 0 ? 4.5 : 3.5, 0, 7);
        ctx.fillStyle = n === 0 ? c.ink : c.flow; ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      const c = k.colors(), d = mdl.d, kmax = mdl.kmax;
      const full = Math.floor(progress + 1e-9), frac = progress - full;
      // ---------- left: cobweb ----------
      pL.clear().frame();
      const RL = pL.rect;
      const ctx = cvL.ctx;
      ctx.save();
      ctx.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx.fillStyle = c.ink2; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText("coupling K = J/kT", RL.l + RL.w / 2, RL.b + 24);
      ctx.restore();
      pL.line([0, kmax], [0, kmax], { color: c.muted, width: 1.5, dash: [5, 4] });
      pL.fn((K) => R(K, d), { color: c.series[0], width: 2.5 });
      pL.text(kmax * 0.9, kmax * 0.9, "K′ = K", { align: "left", dx: 8, dy: 6, color: c.muted, size: 11 });
      // cobweb
      pL.clip((g) => {
        g.strokeStyle = c.flow; g.lineWidth = 2; g.lineJoin = "round"; g.setLineDash([]);
        g.beginPath();
        g.moveTo(pL.X(orbit[0]), pL.Y(orbit[0]));
        const seg = (n, f) => {
          const a = orbit[n], b = orbit[n + 1];
          if (f <= 0.5) { const t = f / 0.5; g.lineTo(pL.X(a), pL.Y(a + (b - a) * t)); }
          else { g.lineTo(pL.X(a), pL.Y(b)); const t = (f - 0.5) / 0.5; g.lineTo(pL.X(a + (b - a) * t), pL.Y(b)); }
        };
        for (let n = 0; n < full && n + 1 < orbit.length; n++) seg(n, 1);
        if (full + 1 < orbit.length && frac > 0) seg(full, frac);
        g.stroke();
      });
      if (Ks != null) {
        pL.dot(Ks, Ks, { color: c.mark, r: 5, hollow: true });
        pL.text(Ks, Ks, `K* = ${Ks.toFixed(4)}`, { dx: 10, dy: 12, color: c.mark, size: 11 });
      }
      pL.dot(0, 0, { color: c.mark, r: 5 });
      const cur = Math.min(full, orbit.length - 1);
      const Kc = orbit[cur];
      if (Kc <= kmax) pL.dot(Kc, Kc, { color: c.flow, r: 5 });
      pL.dot(orbit[0], orbit[0], { color: c.ink, r: 4 });
      strip(pL, cvL, c, RL.b + 22 + 24 + 22, full);

      // ---------- right: correlation length ----------
      pR.clear().frame();
      const fx = (K) => xi(K, d, Ks);
      if (Ks == null) pR.fn(fx, { color: c.ink, width: 2 });
      else {
        // sample densely near K* so the divergence reaches the top of the plot
        const side = (sgn) => {
          const xs = [];
          for (let i = 0; i <= 240; i++) { const K = (sgn < 0 ? 0.002 * kmax + (Ks - 0.002 * kmax) * i / 240 : Ks + (kmax - Ks) * i / 240); xs.push(K); }
          for (let e = -7; e <= -1; e += 0.05) xs.push(Ks + sgn * Math.pow(10, e));
          const ok = xs.filter((K) => K > 0 && K <= kmax && sgn * (K - Ks) > 1e-12).sort((a, b) => a - b);
          return [ok, ok.map(fx)];
        };
        const [xa, ya] = side(-1), [xb, yb] = side(1);
        pR.line(xa, ya, { color: c.ink, width: 2 });
        pR.line(xb, yb, { color: c.ink, width: 2 });
        pR.vline(Ks, { color: c.mark, dash: [4, 4] });
        pR.text(Ks, mdl.yhi, "K*", { dx: 6, dy: 10, color: c.mark, size: 11 });
      }
      const RR = pR.rect;
      const pts = [];
      for (let n = 0; n <= cur; n++) {
        const K = orbit[n]; if (!(K > 0) || K > kmax) continue;
        const v = fx(K); if (!(v >= mdl.ylo) || !(v <= mdl.yhi)) continue;
        pts.push([K, v, n]);
      }
      // the halvings: a short arrow from each point to the next
      pR.clip((g) => {
        g.strokeStyle = c.flow; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.globalAlpha = 0.9;
        g.beginPath();
        for (let i = 0; i + 1 < pts.length; i++) { g.moveTo(pR.X(pts[i][0]), pR.Y(pts[i][1])); g.lineTo(pR.X(pts[i + 1][0]), pR.Y(pts[i + 1][1])); }
        g.stroke(); g.setLineDash([]);
      });
      for (const [K, v, n] of pts) {
        pR.dot(K, v, { color: n === 0 ? c.ink : c.flow, r: n === 0 ? 4.5 : 4 });
        if (n < 7 && v > mdl.ylo * 1.5) pR.text(K, v, n === 0 ? "ξ₀" : `ξ₀/${Math.pow(2, n)}`, { dx: 8, dy: -9, size: 10, color: c.ink2 });
      }
      // label strip under the right plot
      const ctx2 = cvR.ctx; ctx2.save();
      ctx2.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx2.fillStyle = c.muted; ctx2.textAlign = "left"; ctx2.textBaseline = "top";
      ctx2.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx2.fillStyle = c.ink2; ctx2.textAlign = "center";
      ctx2.fillText("coupling K = J/kT", RR.l + RR.w / 2, RR.b + 24);
      ctx2.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx2.fillStyle = c.muted; ctx2.textAlign = "left";
      const note = (d === 1 ? "Exact: ξ = −1/ln tanh K. " : "ξ on the hierarchical lattice where this map is exact. ")
        + "Each step doubles the lattice spacing, so ξ in lattice units halves.";
      wrap(ctx2, note, RR.l, RR.b + 48, RR.w, 15);
      ctx2.restore();

      // ---------- key and readouts ----------
      k.key(ui.key, [
        { label: d === 1 ? "$K'=\\tfrac12\\ln\\cosh 2K$" : `$K'=\\tfrac12\\ln\\cosh(${Math.pow(2, d)}K)$`, color: c.series[0] },
        { label: "diagonal $K'=K$", color: c.muted, dash: true },
        { label: "orbit $K_0\\to K_1\\to\\cdots$", color: c.flow },
        { label: "fixed points", color: c.mark, swatch: true },
        { label: "$\\xi(K)$", color: c.ink },
      ]);
      const xi0 = fx(orbit[0]);
      if (d === 1) {
        ro.set("fp1", "fixed points:", "K = 0 (stable) and K = ∞ (unstable), none in between");
        ro.set("inf1", "near $K=\\infty$: $t=e^{-2K}\\to 2t$, so $y_t=1$ and $\\xi\\approx\\tfrac12 e^{2K}$", "");
      } else {
        const lam = dR(Ks, d), yt = Math.log(lam) / LN2;
        ro.set("fp", "$K^*$ =", `${Ks.toFixed(5)}  (exact ${mdl.exactKc.toFixed(4)})`);
        ro.set("lam", "$\\lambda=R'(K^*)$ =", lam.toFixed(4));
        ro.set("yt", "$y_t=\\log_2\\lambda$ =", yt.toFixed(4));
        ro.set("nu", "$\\nu=1/y_t$ =", `${(1 / yt).toFixed(3)}  (exact ${mdl.exactNu})`);
      }
      const n = cur, Kn = orbit[n];
      ro.set("step", "step", `n = ${n}:  K_${n} = ${Kn > 1e3 ? TS.fmt(Kn, 3) : Kn.toPrecision(4)}`);
      ro.set("xi", "ξ =", Number.isFinite(xi0) ? `${TS.fmt(xi0, 4)} → ${TS.fmt(xi0 / Math.pow(2, n), 4)} = ξ₀/2${TS.sup(n)}` : "∞ (at the fixed point)");
    }

    const loop = k.loop((dt) => {
      progress += dt / SECS_PER_STEP;
      if (progress >= orbit.length - 1) { progress = orbit.length - 1; loop.stop(); }
      draw();
    }, { autoplay: true });
    const playBtn = k.playButton(ui.controls, loop, { run: "Run", pause: "Pause" });
    // Run replays the orbit from the start once it has finished.
    k.on(playBtn, "click", () => { if (!loop.running && progress >= orbit.length - 1 - 1e-9) progress = 0; }, { capture: true });
    ui.controls.insertBefore(playBtn, stepBtn);

    function restart(animate) {
      buildOrbit();
      if (animate && loop.running) progress = 0;
      else progress = orbit.length - 1;
      draw();
    }
    modelSel.on(() => { setModel(); ro.clear(); k0.set(mdl.K0, true); loop.stop(); restart(false); });
    k0.on(() => { loop.stop(); restart(false); });

    // click / drag on the cobweb (or its flow line) to choose K0
    const setFromX = (p) => {
      const R0 = pL.rect;
      if (p.x < R0.l - 6 || p.x > R0.r + 6) return;
      const K = M.clamp(pL.ix(p.x), 0.005, mdl.kmax);
      k0.set(+K.toFixed(4));
    };
    k.pointer(cvL, { down: setFromX, move: setFromX });

    setModel();
    buildOrbit();
    progress = loop.running ? 0 : orbit.length - 1;
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
