/* sim: birkhoff.js */
(function(){
/* The Connes–Kreimer picture, computed. Dimensional regularization with z = ε/2 = (4 − d)/2.
   One loop: the s-channel bubble of massless φ⁴ at Euclidean momentum p, times 16π² (couplings stripped):
       f(z) = ∫₀¹dx Γ(z) (x(1−x)p²/4πμ²)^(−z) = Γ(z)Γ(1−z)²/Γ(2−2z) · u^(−z),   u = p²/(4πμ²).
   Two loops, nested: the "eye" graph Γ of the four-point function with one leg at zero momentum; a bubble γ
   sits inside the bubble Γ/γ. With massless G-functions,
       F(z) = Γ(z)Γ(1−z)²/Γ(2−2z) · Γ(2z)Γ(1−2z)Γ(1−z)/(Γ(1+z)Γ(2−3z)) · u^(−2z).
   Coproduct Δ(Γ) = Γ⊗1 + 1⊗Γ + γ⊗(Γ/γ), and Γ/γ is the one-loop bubble at momentum p.
   Birkhoff decomposition with T = pole part in z (minimal subtraction):
       φ₋(γ) = −T f,                 φ₊(γ) = f + φ₋(γ)
       R̄(Γ) = F + φ₋(γ) f,           φ₋(Γ) = −T R̄(Γ),       φ₊(Γ) = R̄(Γ) + φ₋(Γ)
   Laurent coefficients come from the trapezoidal rule on |z| = 0.25 (exponentially accurate).
   Scale: ℓ = ln(p²/μ̄²) with μ̄² = 4π e^(−γ_E) μ² (MS-bar), so ln u = ℓ − γ_E. */
TS.sim("birkhoff", {
  title: "Birkhoff decomposition of a dimensionally regularized loop",
  hint: "drag the radius and the scale; press Shrink",
  mount(root, opts, k) {
    const M = k.math, EG = 0.5772156649015329;
    /* ---------- complex arithmetic and Γ ---------- */
    const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const cexp = (a) => { const e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; };
    const clog = (a) => [Math.log(Math.hypot(a[0], a[1])), Math.atan2(a[1], a[0])];
    const csin = (a) => [Math.sin(a[0]) * Math.cosh(a[1]), Math.cos(a[0]) * Math.sinh(a[1])];
    const sc = (s, a) => [s * a[0], s * a[1]];
    const LG = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    function G(z) {
      if (z[0] < 0.5) return div([Math.PI, 0], mul(csin(sc(Math.PI, z)), G([1 - z[0], -z[1]])));
      const x = [z[0] - 1, z[1]], t = [x[0] + 7.5, x[1]];
      let a = [0.99999999999980993, 0];
      for (let i = 0; i < 8; i++) a = add(a, div([LG[i], 0], [x[0] + i + 1, x[1]]));
      return mul(sc(Math.sqrt(2 * Math.PI), cexp(sub(mul([x[0] + 0.5, x[1]], clog(t)), t))), a);
    }
    const lin = (a, z) => [a[0] + a[1] * z[0], a[1] * z[1]];            // a0 + a1 z  for real a0, a1 (as [a0, a1])
    const G11 = (z) => div(mul(G(z), mul(G(lin([1, -1], z)), G(lin([1, -1], z)))), G(lin([2, -2], z)));
    const G1z1 = (z) => div(mul(mul(G(sc(2, z)), G(lin([1, -2], z))), G(lin([1, -1], z))), mul(G(lin([1, 1], z)), G(lin([2, -3], z))));
    const upow = (lnu, n, z) => cexp(sc(-n * lnu, z));                  // u^(−n z)

    /* ---------- the card ---------- */
    const ui = k.card({ cols: true });
    const cols = [k.h("div"), k.h("div"), k.h("div")];
    ui.stage.append(...cols);
    const H = (w) => M.clamp(Math.round(w * 0.92), 250, 360);
    const cvs = cols.map((d) => k.canvas(d, { height: H }));
    const pad = { l: 40, r: 10, t: 28, b: 34 };
    const Ps = cvs.map((cv) => k.plot(cv, { x: [-1, 1], y: [-1, 1], pad, xlabel: " ", ylabel: "" }));
    const [zP, bP, rP] = Ps;

    const graph = k.select(ui.controls, { label: "graph", id: "graph", value: opts.graph === "nested" ? "nested" : "one", options: [
      { value: "one", label: "one loop: the bubble γ" }, { value: "nested", label: "two loops: a bubble inside a bubble" }] });
    const rad = k.slider(ui.controls, { label: "circle radius $r$", id: "r", min: 0.02, max: 0.45, value: opts.r || (opts.graph === "nested" ? 0.1 : 0.3), log: true, fmt: (v) => v.toFixed(3) });
    const scale = k.slider(ui.controls, { label: "scale $\\bar\\mu/p$", id: "mu", min: 0.1, max: 10, value: opts.mu || 1, log: true, fmt: (v) => v.toFixed(2) });
    const naive = k.check(ui.controls, { label: "compare naive subtraction", id: "naive", value: !!opts.naive });
    let dirn = -1;
    const shrink = k.loop((dt) => {
      const lr = Math.log(rad.value) + dirn * dt * 0.9, lo = Math.log(0.02), hi = Math.log(0.45);
      if (lr <= lo) dirn = 1; if (lr >= hi) dirn = -1;
      rad.set(Math.exp(M.clamp(lr, lo, hi)), true);
      draw();
    }, { autoplay: false });
    k.playButton(ui.controls, shrink, { run: "Shrink", pause: "Pause" });
    const ro = k.readout(ui.readout);

    /* ---------- Laurent coefficients (cached per scale) ---------- */
    let cache = null;
    function coeffs() {
      const ell = -2 * Math.log(scale.value), key = ell.toFixed(10);
      if (cache && cache.key === key) return cache;
      const lnu = ell - EG;
      const f = (z) => mul(G11(z), upow(lnu, 1, z));
      const F = (z) => mul(mul(G11(z), G1z1(z)), upow(lnu, 2, z));
      const Rb = (z) => sub(F(z), div(f(z), z));
      const N = 64, rho = 0.25;
      const lau = (g, n) => { let s = [0, 0]; for (let j = 0; j < N; j++) { const th = (2 * Math.PI * j) / N, z = [rho * Math.cos(th), rho * Math.sin(th)]; s = add(s, mul(g(z), cexp(sc(-n, clog(z))))); } return s[0] / N; };
      cache = { key, ell, lnu, f, F, Rb,
        f1: lau(f, -1), f0: lau(f, 0),
        R2: lau(Rb, -2), R1: lau(Rb, -1), R0: lau(Rb, 0),
        F2: lau(F, -2), F1: lau(F, -1), F0: lau(F, 0) };
      return cache;
    }

    /* ---------- drawing helpers ---------- */
    function square(P, cx, cy, half) {
      P.set({}); const R = P.rect, asp = R.h / R.w;
      let hw = half, hh = half * asp;
      if (hh < half) { hh = half; hw = half / asp; }
      P.set({ x: [cx - hw, cx + hw], y: [cy - hh, cy + hh] });
    }
    function axes(P) { const c = k.colors(); P.hline(0, { color: c.muted, alpha: 0.7 }); P.vline(0, { color: c.muted, alpha: 0.7 }); }
    function title(P, s) { P.text(P.rect.l, 14, s, { px: true, size: 12, color: k.colors().ink, halo: false }); }
    const NS = 360;
    const thetas = Array.from({ length: NS + 1 }, (_, j) => (2 * Math.PI * j) / NS);
    function gradientPath(P, pts, opt = {}) {        // pts[j] at angle θ_j; colour runs along the parameter
      const c = k.colors(), ctx = P === zP ? cvs[0].ctx : P === bP ? cvs[1].ctx : cvs[2].ctx;
      P.clip(() => {
        ctx.lineWidth = opt.width || 2.5; ctx.lineCap = "round"; ctx.setLineDash([]);
        for (let j = 0; j < NS; j++) {
          const a = pts[j], b = pts[j + 1];
          if (!a || !b) continue;
          ctx.strokeStyle = c.seq(0.32 + 0.66 * (j / NS));
          ctx.beginPath(); ctx.moveTo(P.X(a[0]), P.Y(a[1])); ctx.lineTo(P.X(b[0]), P.Y(b[1])); ctx.stroke();
        }
      });
      arrow(P, pts, Math.round(NS * 0.06), c.seq(0.4));
    }
    function solidPath(P, pts, color, dash, width) {
      P.line(pts.map((q) => q[0]), pts.map((q) => q[1]), { color, width: width || 2, dash });
      arrow(P, pts, Math.round(NS * 0.06), color);
    }
    function arrow(P, pts, j, color) {
      const a = pts[j], b = pts[j + 2];
      if (!a || !b) return;
      const ctx = (P === zP ? cvs[0] : P === bP ? cvs[1] : cvs[2]).ctx;
      const x0 = P.X(a[0]), y0 = P.Y(a[1]), x1 = P.X(b[0]), y1 = P.Y(b[1]);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      if (!Number.isFinite(ang) || !P.inside(x1, y1)) return;
      ctx.save(); ctx.fillStyle = color; ctx.beginPath();
      ctx.moveTo(x1 + 7 * Math.cos(ang), y1 + 7 * Math.sin(ang));
      ctx.lineTo(x1 + 6 * Math.cos(ang + 2.5), y1 + 6 * Math.sin(ang + 2.5));
      ctx.lineTo(x1 + 6 * Math.cos(ang - 2.5), y1 + 6 * Math.sin(ang - 2.5));
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    function cross(P, x, y, color, label) {
      const ctx = (P === zP ? cvs[0] : P === bP ? cvs[1] : cvs[2]).ctx, X = P.X(x), Y = P.Y(y);
      if (!P.inside(X, Y)) return;
      ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(X - 5, Y - 5); ctx.lineTo(X + 5, Y + 5); ctx.moveTo(X + 5, Y - 5); ctx.lineTo(X - 5, Y + 5); ctx.stroke(); ctx.restore();
      if (label) P.text(x, y, label, { dy: 14, align: "center", size: 11, color: k.colors().ink2 });
    }
    const fitHalf = (sets, cx, cy) => { let m = 0; for (const s of sets) for (const q of s) if (q) m = Math.max(m, Math.abs(q[0] - cx), Math.abs(q[1] - cy)); return m; };

    let lastG = null;
    function draw() {
      const c = k.colors(), K = coeffs(), r = rad.value, nested = graph.value === "nested", showNaive = nested && naive.value;
      naive.el.style.display = nested ? "" : "none";
      if (lastG !== graph.value) { ro.clear(); lastG = graph.value; }
      const zs = thetas.map((t) => [r * Math.cos(t), r * Math.sin(t)]);

      /* values on the circle */
      let bare, minus, plus, plus0, nMinus = null, nPlus = null, nPlus0 = null;
      if (!nested) {
        bare = zs.map(K.f);
        minus = zs.map((z) => sc(-K.f1, div([1, 0], z)));                  // φ₋ = −(res)/z
        plus = zs.map((z, j) => add(bare[j], minus[j]));
        plus0 = [K.f0, 0];
      } else {
        bare = zs.map(K.F);
        const Rb = zs.map(K.Rb);
        minus = zs.map((z) => { const iz = div([1, 0], z); return sc(-1, add(sc(K.R2, mul(iz, iz)), sc(K.R1, iz))); });
        plus = zs.map((z, j) => add(Rb[j], minus[j]));
        plus0 = [K.R0, 0];
        if (showNaive) {
          nMinus = zs.map((z) => { const iz = div([1, 0], z); return sc(-1, add(sc(K.F2, mul(iz, iz)), sc(K.F1, iz))); });
          nPlus = zs.map((z, j) => add(bare[j], nMinus[j]));
          nPlus0 = [K.F0, 0];
        }
      }

      /* ---- z-plane ---- */
      square(zP, 0, 0, 1.08);
      zP.set({ xlabel: "Re z   (d = 4 − 2z)" }).clear().frame();
      title(zP, "Complex dimension z = ε/2");
      zP.clip((ctx) => {
        ctx.fillStyle = c.alpha(c.series[2], 0.12); ctx.fillRect(zP.rect.l, zP.rect.t, zP.rect.w, zP.rect.h);
        ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(zP.X(0), zP.Y(0), zP.X(r) - zP.X(0), 0, 7); ctx.fill();
        ctx.fillStyle = c.alpha(c.series[0], 0.12); ctx.beginPath(); ctx.arc(zP.X(0), zP.Y(0), zP.X(r) - zP.X(0), 0, 7); ctx.fill();
      });
      axes(zP);
      gradientPath(zP, zs);
      const sing = nested ? [[-0.5, "d = 5"], [0.5, "d = 3"]] : [[-1, "d = 6"], [1, "d = 2"]];
      for (const [x, l] of sing) cross(zP, x, 0, c.muted, l);
      cross(zP, 0, 0, c.mark, "");
      zP.text(0, 0, "d = 4", { dx: 8, dy: -10, size: 11, color: c.mark });
      zP.text(zP.rect.l + 6, zP.rect.b - 26, "disc C₊ ∋ 0: γ₊ holomorphic", { px: true, size: 11, color: c.ink2 });
      zP.text(zP.rect.l + 6, zP.rect.b - 11, "outside C₋ ∋ ∞: γ₋ holomorphic", { px: true, size: 11, color: c.ink2 });

      /* ---- bare loop and counterterm ---- */
      const sets = [bare, minus].concat(nMinus ? [nMinus] : []);
      const half = Math.max(1.5, fitHalf(sets, 0, 0) * 1.08);
      square(bP, 0, 0, half);
      bP.set({ xlabel: "Re" }).clear().frame();
      title(bP, nested ? "Bare φ(Γ) and its counterterm" : "Bare φ(γ) and its counterterm");
      axes(bP);
      if (nMinus) solidPath(bP, nMinus, c.flow, [6, 5], 2);
      solidPath(bP, minus, c.mark, null, 2);
      gradientPath(bP, bare);

      /* ---- renormalised ---- */
      if (!nested) square(rP, 2, 0, 6.2); else square(rP, 9, 0, 11);
      rP.set({ xlabel: "Re" }).clear().frame();
      title(rP, "Renormalized: γ₊ on the circle");
      axes(rP);
      // where γ₊(0) goes as the scale runs (μ̄/p from 0.1 to 10). The finite parts are polynomials in
      // ℓ = ln(p²/μ̄²): 2 − ℓ (one loop), c − 3ℓ + ℓ²/2 (two loops), c' − 5ℓ + ℓ² (naive); constants from K.
      const e0 = K.ell;
      const traj = nested ? ((cR) => (ell) => cR - 3 * ell + 0.5 * ell * ell)(K.R0 + 3 * e0 - 0.5 * e0 * e0) : ((c1) => (ell) => c1 - ell)(K.f0 + e0);
      const ells = M.linspace(-2 * Math.log(10), 2 * Math.log(10), 120);
      rP.line(ells.map(traj), ells.map(() => 0), { color: c.ink2, width: 6, alpha: 0.18 });
      for (const m of [0.1, 1, 10]) { const x = traj(-2 * Math.log(m)); rP.dot(x, 0, { color: c.ink2, r: 2.5, ring: false }); if (m !== 1 && rP.inside(rP.X(x), rP.Y(0))) rP.text(x, 0, `μ̄/p = ${m}`, { dy: 16, align: "center", size: 10, color: c.muted }); }
      if (nPlus) {
        const ntraj = ((cN) => (ell) => cN - 5 * ell + ell * ell)(K.F0 + 5 * e0 - e0 * e0);
        rP.line(ells.map(ntraj), ells.map(() => 0), { color: c.flow, width: 6, alpha: 0.16 });
        solidPath(rP, nPlus, c.flow, [6, 5], 2);
        rP.dot(nPlus0[0], 0, { color: c.flow, r: 5 });
      }
      gradientPath(rP, plus);
      rP.dot(plus0[0], 0, { color: c.ink, r: 5 });
      const pxPerUnit = (rP.X(1) - rP.X(0)), lift = Math.min(rP.rect.h / 2 - 8, fitHalf([plus], plus0[0], 0) * pxPerUnit + 12);
      rP.text(plus0[0], 0, "γ₊(0)", { dy: -Math.max(16, lift), align: "center", size: 11, color: c.ink });

      /* ---- key + numbers ---- */
      const size = fitHalf([plus], plus0[0], 0);
      k.key(ui.key, [
        { label: "the circle |z| = r and its images (colour follows the angle)", color: c.seq(0.7) },
        { label: nested ? "counterterm $\\varphi_-(\\Gamma)=-T\\bar R(\\Gamma)$" : "counterterm $\\varphi_-(\\gamma)=-Tf$", color: c.mark },
        ...(showNaive ? [{ label: "naive: $-T\\varphi(\\Gamma)$ and $\\varphi-T\\varphi$", color: c.flow, dash: true }] : []),
      ]);
      const pm = (x) => (x < 0 ? "− " + Math.abs(x).toFixed(4) : "+ " + x.toFixed(4));
      const sg = (x) => (x < 0 ? "−" + Math.abs(x).toFixed(4) : x.toFixed(4));
      if (!nested) {
        ro.set("res", "residue of $f$ at $z=0$:", K.f1.toFixed(6));
        ro.set("ct", "counterterm $\\varphi_-$:", `${sg(-K.f1)} / z   (the same for every p and μ̄)`);
        ro.set("val", "$\\gamma_+(0)=2-\\ln(p^2/\\bar\\mu^2)$ =", K.f0.toFixed(5));
        ro.set("size", "size of the $\\gamma_+$ loop:", TS.fmt(size, 3));
      } else {
        ro.set("ct", "counterterm $\\varphi_-(\\Gamma)$:", `${sg(-K.R2)} / z² ${pm(-K.R1)} / z   (the same for every p and μ̄)`);
        ro.set("val", "$\\varphi_+(\\Gamma)(0)$ =", K.R0.toFixed(5));
        ro.set("size", "size of the $\\gamma_+$ loop:", TS.fmt(size, 3));
        if (showNaive) {
          ro.set("nct", "naive $-T\\varphi(\\Gamma)$:", `${sg(-K.F2)} / z² ${pm(-K.F1)} / z   (changes with p/μ̄)`);
          ro.set("nval", "naive finite part:", K.F0.toFixed(5));
        } else { ro.set("nct", "naive $-T\\varphi(\\Gamma)$:", "tick the box to compare"); ro.set("nval", "naive finite part:", "—"); }
      }
    }

    graph.on((g) => { rad.set(g === "nested" ? 0.1 : 0.3, true); draw(); });
    rad.on(draw); scale.on(draw); naive.on(draw);
    cvs.forEach((cv) => { cv.onResize = draw; });
    k.onTheme(draw);
    draw();
  },
});

})();
