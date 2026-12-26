/* sim: wf-flow.js */
(function(){
/* One-loop Wilson RG for the O(n) model in d = 4 − ε, in the plane of (r, u).
   Normalisation (momentum shell, cutoff Λ = 1, b = e^l):
     βH = ∫ d^dx [ ½(∇φ)² + ½ r₀ φ² + g (φ·φ)² ],   r = r₀/Λ²,   u = K_d Λ^{−ε} g,   K_d = S_{d−1}/(2π)^d
     dr/dl = 2r + 4(n+2) u/(1+r)
     du/dl = ε u − 4(n+8) u²/(1+r)²
   (Kardar, Statistical Physics of Fields, ch. 5; Tong, Statistical Field Theory §4.2 with u = g̃/8π².)
   With "expand" the denominators are expanded to the order the one-loop calculation controls:
     dr/dl = 2r + 4(n+2) u (1 − r),   du/dl = ε u − 4(n+8) u²,
   whose eigenvalues are exactly y_t = 2 − (n+2)ε/(n+8) and −ε.
   The Jacobian at the fixed point is taken by central differences of the vector field. */
TS.sim("wf-flow", {
  title: "The Wilson–Fisher fixed point",
  hint: "click or tap the flow to launch a trajectory",
  mount(root, opts, k) {
    const M = k.math;
    const NU3D = { 0: 0.5876, 1: 0.6300, 2: 0.6717, 3: 0.7116 };
    const NAMES = { 0: "polymers", 1: "Ising", 2: "XY", 3: "Heisenberg" };

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.86), 280, 430);
    const cvF = k.canvas(left, { height: H });
    const cvN = k.canvas(right, { height: H });
    const pF = k.plot(cvF, { x: [-0.7, 0.5], y: [-0.02, 0.04], xlabel: "r  (mass², units of Λ²)", ylabel: "u  (quartic coupling)" });
    const pN = k.plot(cvN, { x: [-0.5, 2], y: [0.45, 1.05], xlabel: "ε = 4 − d", pad: { l: 50 } });

    const epsS = k.slider(ui.controls, { label: "$\\epsilon=4-d$", min: -0.5, max: 2, step: 0.05, value: opts.eps != null ? opts.eps : 1, fmt: (v) => `${v.toFixed(2)}  (d = ${(4 - v).toFixed(2)})` });
    const nS = k.slider(ui.controls, { label: "$n$", min: 0, max: 10, step: 1, value: opts.n != null ? opts.n : 1, fmt: (v) => `${Math.round(v)}${NAMES[Math.round(v)] ? " (" + NAMES[Math.round(v)] + ")" : ""}` });
    const expand = k.check(ui.controls, { label: "expand 1/(1+r) (strict one loop)", value: !!opts.expand });
    k.button(ui.controls, "Clear trajectories", () => { trajs = []; draw(); });
    const ro = k.readout(ui.readout);

    /* ---------- the flow ---------- */
    const par = () => ({ n: Math.round(nS.value), eps: epsS.value, ex: expand.value });
    function field(p) {
      const a = 4 * (p.n + 2), b = 4 * (p.n + 8), e = p.eps;
      if (p.ex) return (r, u) => [2 * r + a * u * (1 - r), e * u - b * u * u];
      return (r, u) => { const q = 1 + r; return [2 * r + (a * u) / q, e * u - (b * u * u) / (q * q)]; };
    }
    function wfPoint(p) {
      const n = p.n, e = p.eps;
      if (p.ex) { const u = e / (4 * (n + 8)); return [(-4 * (n + 2) * u) / (2 - 4 * (n + 2) * u), u]; }
      const r = (-(n + 2) * e) / (2 * (n + 8) + (n + 2) * e);
      return [r, (e * (1 + r) * (1 + r)) / (4 * (n + 8))];
    }
    // numerical linearisation: central differences, then the eigen-decomposition of a 2×2 matrix
    function linearise(F, r, u) {
      const h = 1e-6, fr1 = F(r + h, u), fr0 = F(r - h, u), fu1 = F(r, u + h), fu0 = F(r, u - h);
      const A = [[(fr1[0] - fr0[0]) / (2 * h), (fu1[0] - fu0[0]) / (2 * h)], [(fr1[1] - fr0[1]) / (2 * h), (fu1[1] - fu0[1]) / (2 * h)]];
      const tr = A[0][0] + A[1][1], det = A[0][0] * A[1][1] - A[0][1] * A[1][0], disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
      const l1 = tr / 2 + disc, l2 = tr / 2 - disc;
      const vec = (lam) => { let v = Math.abs(A[0][1]) > 1e-14 ? [A[0][1], lam - A[0][0]] : Math.abs(A[1][0]) > 1e-14 ? [lam - A[1][1], A[1][0]] : lam === A[0][0] ? [1, 0] : [0, 1]; const m = Math.hypot(v[0], v[1]); return [v[0] / m, v[1] / m]; };
      return { A, l1, l2, v1: vec(l1), v2: vec(l2) };
    }
    const nuFlow = (p) => {
      if (p.eps <= 1e-9) return 0.5;
      const F = field(p), [r, u] = wfPoint(p);
      return 1 / linearise(F, r, u).l1;
    };
    const nu1 = (n, e) => 0.5 + ((n + 2) * e) / (4 * (n + 8));
    const nu2 = (n, e) => nu1(n, e) + ((n + 2) * (n * n + 23 * n + 60) * e * e) / (8 * Math.pow(n + 8, 3));

    // RK4 with a step fixed in data units (u measured in units of 1/(4(n+8))), so that every path,
    // and the bisection that locates the critical surface, uses identical arithmetic.
    function integrate(F, us, r, u, sign, maxL, stop) {
      const pts = [[r, u, 0]]; let l = 0, end = 0;
      const G = (rr, uu) => { const f = F(rr, uu); return [sign * f[0], sign * f[1]]; };
      for (let i = 0; i < 12000 && l < maxL; i++) {
        const f = G(r, u), dl = Math.min(0.03, 0.005 / Math.max(1e-12, Math.hypot(f[0], f[1] / us)));
        const k1 = f, k2 = G(r + 0.5 * dl * k1[0], u + 0.5 * dl * k1[1]), k3 = G(r + 0.5 * dl * k2[0], u + 0.5 * dl * k2[1]), k4 = G(r + dl * k3[0], u + dl * k3[1]);
        r += (dl / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
        u += (dl / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
        l += dl;
        if (!Number.isFinite(r) || !Number.isFinite(u)) break;
        pts.push([r, u, l]);
        if ((end = stop(r, u))) break;
      }
      return { pts, end };
    }
    // stop when the path leaves the window (with a margin) or reaches the 1 + r = 0 singularity
    const outside = (ex) => (r, u) => {
      const [x0, x1] = pF.opt.x, [y0, y1] = pF.opt.y, mx = 0.15 * (x1 - x0), my = 0.15 * (y1 - y0);
      return r < x0 - mx || r > x1 + mx || u < y0 - my || u > y1 + my || (!ex && 1 + r < 0.03) ? 1 : 0;
    };

    /* ---------- cached geometry for the current parameters ---------- */
    let geo = null, trajs = [];
    function build() {
      const p = par(), F = field(p), us = 1 / (4 * (p.n + 8));
      const wf = wfPoint(p), G = [0, 0];
      // keep both fixed points comfortably inside the window
      pF.set({ x: [Math.max(-2.6, Math.min(-0.7, wf[0] - 0.3)), 0.5], y: [-0.8 * us, Math.max(1.5 * us, wf[1] + 0.5 * us)] });
      const linG = linearise(F, 0, 0), linW = linearise(F, wf[0], wf[1]);
      const saddle = p.eps > 1e-9 ? wf : G, lin = p.eps > 1e-9 ? linW : linG;
      const out = outside(p.ex);
      const near = (pt, px) => (r, u) => out(r, u) || Math.hypot(pF.X(r) - pF.X(pt[0]), pF.Y(u) - pF.Y(pt[1])) < px;
      // the critical surface: the stable manifold of the saddle, by backward integration
      const vs = lin.v2, crit = [];
      for (const sgn of [1, -1]) {
        if (p.eps <= 1e-9 && sgn * vs[1] < 0) continue;            // at the Gaussian point keep only u > 0
        const path = integrate(F, us, saddle[0] + sgn * 1e-5 * vs[0], saddle[1] + sgn * 1e-5 * vs[1], -1, 60, saddle === wf ? near(G, 3) : out).pts;
        crit.push(path.map((q) => [q[0], q[1]]));
      }
      // the unstable manifold of the saddle (the renormalized trajectory)
      const vu = lin.v1, unst = [];
      for (const sgn of [1, -1]) {
        const path = integrate(F, us, saddle[0] + sgn * 1e-5 * vu[0], saddle[1] + sgn * 1e-5 * vu[1], 1, 60, out).pts;
        unst.push(path.map((q) => [q[0], q[1]]));
      }
      geo = { p, F, us, wf, G, linG, linW, saddle, lin, crit, unst, lines: streamlines(F, [G, wf]) };
    }

    // Fixed labels on the flow panel. Streamlines stop at their boxes, so no line or arrowhead runs through the text.
    const LAB_DIS = "→ disordered (high T)", LAB_ORD = "ordered (low T) ←", LAB_NEG = "u < 0: potential unbounded below";
    function labelBoxes() {
      const R = pF.rect, g = cvF.ctx, font = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      g.save();
      g.font = `12px ${font}`; const wD = g.measureText(LAB_DIS).width, wO = g.measureText(LAB_ORD).width;
      g.font = `11px ${font}`; const wN = g.measureText(LAB_NEG).width;
      g.restore();
      const px = 5, py = 9;
      return [
        [R.r - 6 - wD - px, R.t + 12 - py, R.r, R.t + 12 + py],
        [R.l, R.t + 12 - py, R.l + 6 + wO + px, R.t + 12 + py],
        [R.r - 6 - wN - px, R.b - 9 - py, R.r, R.b],
      ];
    }

    // Evenly spaced streamlines in screen space (after Jobard and Lefer, 1997).
    function streamlines(F, fps) {
      const R = pF.rect, dsep = R.w < 380 ? 16 : 19, dtest = 0.55 * dsep;
      const boxes = labelBoxes(), inBox = (X, Y) => boxes.some((b) => X > b[0] && X < b[2] && Y > b[1] && Y < b[3]);
      const sx = R.w / (pF.opt.x[1] - pF.opt.x[0]), sy = R.h / (pF.opt.y[1] - pF.opt.y[0]);
      const vel = (X, Y) => { const f = F(pF.ix(X), pF.iy(Y)); const vx = f[0] * sx, vy = -f[1] * sy, m = Math.hypot(vx, vy); return m > 0 && Number.isFinite(m) ? [vx / m, vy / m] : null; };
      const gw = Math.ceil(R.w / dsep) + 1, gh = Math.ceil(R.h / dsep) + 1;
      const grid = Array.from({ length: gw * gh }, () => []);
      const cell = (X, Y) => { const i = Math.floor((X - R.l) / dsep), j = Math.floor((Y - R.t) / dsep); return i < 0 || j < 0 || i >= gw || j >= gh ? -1 : j * gw + i; };
      const clear = (X, Y, d) => {
        const i = Math.floor((X - R.l) / dsep), j = Math.floor((Y - R.t) / dsep);
        for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
          if (a < 0 || b < 0 || a >= gw || b >= gh) continue;
          for (const q of grid[b * gw + a]) if ((q[0] - X) ** 2 + (q[1] - Y) ** 2 < d * d) return false;
        }
        return true;
      };
      const fpx = fps.map((f) => [pF.X(f[0]), pF.Y(f[1])]);
      const nearFP = (X, Y) => fpx.some((f) => Math.hypot(X - f[0], Y - f[1]) < 8);
      const seeds = [];
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) seeds.push([R.l + (i + 0.5) * dsep, R.t + (j + 0.5) * dsep]);
      const rnd = TS.rng(7);
      for (let i = seeds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
      const lines = [];
      for (const [X0, Y0] of seeds) {
        if (!clear(X0, Y0, dsep) || nearFP(X0, Y0) || inBox(X0, Y0)) continue;
        const trace = (dir) => {
          const pts = []; let X = X0, Y = Y0; const h = 1.6 * dir;
          for (let s = 0; s < 900; s++) {
            const a = vel(X, Y); if (!a) break;
            const b = vel(X + 0.5 * h * a[0], Y + 0.5 * h * a[1]); if (!b) break;
            X += h * b[0]; Y += h * b[1];
            if (X < R.l || X > R.r || Y < R.t || Y > R.b || nearFP(X, Y) || inBox(X, Y) || !clear(X, Y, dtest)) break;
            if (pts.length > 4) { const q = pts[pts.length - 4]; if (Math.hypot(q[0] - X, q[1] - Y) < 1) break; }
            pts.push([X, Y]);
          }
          return pts;
        };
        const fw = trace(1), bw = trace(-1).reverse();
        const pts = bw.concat([[X0, Y0]], fw);
        if (pts.length < 14) continue;
        for (const q of pts) { const c = cell(q[0], q[1]); if (c >= 0) grid[c].push(q); }
        lines.push(pts);
      }
      return lines;
    }

    /* ---------- drawing ---------- */
    function arrowHead(g, x0, y0, x1, y1, size) {
      const a = Math.atan2(y1 - y0, x1 - x0);
      g.beginPath();
      g.moveTo(x1 - size * Math.cos(a - 0.45), y1 - size * Math.sin(a - 0.45));
      g.lineTo(x1, y1);
      g.lineTo(x1 - size * Math.cos(a + 0.45), y1 - size * Math.sin(a + 0.45));
      g.stroke();
    }
    function polyline(g, pts, toPx) {
      g.beginPath(); let pen = false;
      for (const q of pts) { const [X, Y] = toPx(q); if (!Number.isFinite(X) || !Number.isFinite(Y)) { pen = false; continue; } if (pen) g.lineTo(X, Y); else { g.moveTo(X, Y); pen = true; } }
      g.stroke();
    }
    const dataPx = (q) => [pF.X(q[0]), pF.Y(q[1])];
    const TRAJ_COLORS = [0, 2, 3, 4, 6, 5];
    const SPEED = 2.2; // RG time l per second

    function drawFlow(now) {
      const c = k.colors(), g = cvF.ctx, p = geo.p;
      pF.clear();
      const R = pF.rect;
      // u < 0: the potential is unbounded below
      g.save(); g.fillStyle = c.alpha(c.muted, c.dark ? 0.1 : 0.07); g.fillRect(R.l, pF.Y(0), R.w, R.b - pF.Y(0)); g.restore();
      pF.frame();
      pF.hline(0, { color: c.muted, width: 1 }); pF.vline(0, { color: c.muted, width: 1, alpha: 0.5 });
      pF.text(pF.opt.x[1], pF.opt.y[0], LAB_NEG, { align: "right", dx: -6, dy: -9, size: 10, color: c.muted });
      // streamlines
      pF.clip(() => {
        g.lineWidth = 1.1; g.strokeStyle = c.alpha(c.muted, c.dark ? 0.6 : 0.55); g.lineJoin = "round"; g.lineCap = "round";
        for (const pts of geo.lines) {
          g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
          const m = Math.floor(pts.length / 2);
          if (pts.length > 24) arrowHead(g, pts[m - 2][0], pts[m - 2][1], pts[m + 1][0], pts[m + 1][1], 5);
        }
        // renormalized trajectory (unstable manifold of the saddle)
        g.strokeStyle = c.ink2; g.lineWidth = 1.6; g.setLineDash([5, 4]);
        for (const pts of geo.unst) polyline(g, pts, dataPx);
        g.setLineDash([]);
        // critical surface (stable manifold)
        g.strokeStyle = c.flow; g.lineWidth = 3;
        for (const pts of geo.crit) polyline(g, pts, dataPx);
        // arrowheads: along the critical surface towards the saddle, along the renormalized trajectory away from it
        // place by on-screen arc length (points crowd near a fixed point where the flow is slow)
        const arrowAt = (pts, frac, towardStart, size) => {
          const v = pts.map(dataPx).filter((q) => pF.inside(q[0], q[1]));
          if (v.length < 8) return;
          const cum = [0]; for (let i = 1; i < v.length; i++) cum.push(cum[i - 1] + Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]));
          const tot = cum[cum.length - 1]; if (tot < 60) return;
          let i = cum.findIndex((x) => x >= frac * tot); i = M.clamp(i, 1, v.length - 2);
          let j = i; while (j < v.length - 1 && cum[j] - cum[i] < 6) j++;
          if (towardStart) arrowHead(g, v[j][0], v[j][1], v[i][0], v[i][1], size); else arrowHead(g, v[i][0], v[i][1], v[j][0], v[j][1], size);
        };
        g.lineWidth = 2.5; g.strokeStyle = c.flow;
        for (const pts of geo.crit) arrowAt(pts, 0.4, true, 8);
        g.lineWidth = 1.6; g.strokeStyle = c.ink2;
        for (const pts of geo.unst) arrowAt(pts, 0.5, false, 7);
        // user trajectories, revealed in RG time
        trajs.forEach((t, i) => {
          const col = c.series[TRAJ_COLORS[i % TRAJ_COLORS.length]];
          const lmax = now == null ? Infinity : (now - t.born) * SPEED;
          const shown = t.pts.filter((q) => q[2] <= lmax);
          g.strokeStyle = col; g.lineWidth = 2; polyline(g, shown, dataPx);
          const head = shown[shown.length - 1];
          if (head && shown.length > 3) { const a = shown[Math.max(0, shown.length - 4)]; g.lineWidth = 2; arrowHead(g, pF.X(a[0]), pF.Y(a[1]), pF.X(head[0]), pF.Y(head[1]), 7); }
          const s0 = t.pts[0];
          g.beginPath(); g.arc(pF.X(s0[0]), pF.Y(s0[1]), 3.5, 0, 7); g.fillStyle = c.panel; g.fill(); g.lineWidth = 2; g.stroke();
        });
      });
      // labels for the curves
      const lab = (pts, frac, text, color, dy) => {
        const q = pts[Math.min(pts.length - 1, Math.floor(pts.length * frac))]; if (!q) return;
        const X = pF.X(q[0]), Y = pF.Y(q[1]);
        if (X < R.l + 20 || X > R.r - 20 || Y < R.t + 8 || Y > R.b - 8) return;
        pF.text(X, Y, text, { px: true, dx: 8, dy, size: 11, color });
      };
      const upper = geo.crit.reduce((a, b) => (b.length && b[b.length - 1][1] > (a[a.length - 1] || [0, -1])[1] ? b : a), []);
      if (upper.length) lab(upper.filter((q) => pF.Y(q[1]) > R.t + 14), 0.88, "critical surface", c.flow, 0);
      // fixed points
      const wf = geo.wf;
      pF.dot(0, 0, { color: c.mark, r: 5.5, hollow: p.eps > 1e-9 });
      pF.text(0, 0, "G", { dx: 9, dy: p.eps > 0 ? 12 : -12, size: 12, color: c.mark });
      if (Math.abs(p.eps) > 1e-9) {
        pF.dot(wf[0], wf[1], { color: c.mark, r: 5.5, hollow: p.eps < 0 });
        pF.text(wf[0], wf[1], "WF", { dx: 9, dy: p.eps > 0 ? -11 : 12, size: 12, color: c.mark });
      }
      // phases
      pF.text(R.r - 6, R.t + 12, LAB_DIS, { px: true, align: "right", size: 11, color: c.ink2 });
      pF.text(R.l + 6, R.t + 12, LAB_ORD, { px: true, align: "left", size: 11, color: c.ink2 });
    }

    function drawNu() {
      const c = k.colors(), p = geo.p, n = p.n;
      pN.clear().frame();
      { const g = cvN.ctx, R = pN.rect; g.save(); g.fillStyle = c.ink2; g.font = `italic 17px ${getComputedStyle(document.documentElement).getPropertyValue("--f-body")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ν", 13, R.t + R.h / 2); g.restore(); }
      pN.hline(0.5, { color: c.muted, dash: [2, 3] });
      pN.text(-0.45, 0.5, "mean field ½", { dy: -9, size: 10, color: c.muted });
      pN.vline(0, { color: c.muted, width: 1 });
      pN.text(0, 1.05, "d = 4", { dx: 5, dy: 10, size: 10, color: c.muted });
      // ε-expansion
      pN.fn((e) => (e <= 0 ? 0.5 : nu1(n, e)), { color: c.series[1], width: 2, dash: [7, 5] });
      pN.fn((e) => (e <= 0 ? 0.5 : nu2(n, e)), { color: c.series[2], width: 2, dash: [2, 3] });
      // this flow, linearised numerically
      const xs = M.linspace(-0.5, 2, 126), ys = xs.map((e) => nuFlow({ n, eps: e, ex: p.ex }));
      pN.line(xs, ys, { color: c.series[0], width: 2.5 });
      // known values
      if (NU3D[n] != null) { pN.dot(1, NU3D[n], { color: c.ink, r: 4.5 }); pN.text(1, NU3D[n], `3D ${NAMES[n]}: ${NU3D[n].toFixed(4)}`, { dx: -9, dy: -10, align: "right", size: 11, color: c.ink }); }
      if (n === 1) { pN.dot(2, 1, { color: c.ink, r: 4.5 }); pN.text(2, 1, "2D Ising: 1", { align: "right", dx: -9, dy: 0, size: 11, color: c.ink }); }
      if (n === 0) { pN.dot(2, 0.75, { color: c.ink, r: 4.5 }); pN.text(2, 0.75, "2D: ¾", { align: "right", dx: -9, size: 11, color: c.ink }); }
      const e = p.eps, nuNow = nuFlow(p);
      pN.vline(e, { color: c.flow, width: 1.5 });
      pN.dot(e, nuNow, { color: c.series[0], r: 5 });
    }

    function readouts() {
      const p = geo.p, n = p.n, e = p.eps;
      const lw = geo.linW, lg = geo.linG;
      ro.set("g", "Gaussian point: eigenvalues", `${lg.l1.toFixed(3)}, ${lg.l2.toFixed(3)}  (2 and ε: ${e > 1e-9 ? "u relevant, flows away" : e < -1e-9 ? "u irrelevant, G is critical" : "u marginal"})`);
      if (Math.abs(e) < 1e-9) { ro.set("wf", "Wilson–Fisher point:", "merges with G at d = 4"); ro.set("y", "eigenvalues:", "—"); ro.set("nu", "$\\nu$ (this flow):", "0.5"); }
      else {
        ro.set("wf", "Wilson–Fisher point:", `r* = ${geo.wf[0].toFixed(4)}, u* = ${geo.wf[1].toFixed(5)}${e < 0 ? "  (u* < 0: unphysical)" : ""}`);
        ro.set("y", "its eigenvalues:", `y_t = ${lw.l1.toFixed(4)},  y₂ = −ω = ${lw.l2.toFixed(4)}`);
        ro.set("nu", "$\\nu=1/y_t$ (this flow):", e > 0 ? (1 / lw.l1).toFixed(4) : "0.5 (Gaussian point is the critical one)");
      }
      ro.set("eps", "ε-expansion of $\\nu$:", e > 0 ? `${nu1(n, e).toFixed(4)} at O(ε),  ${nu2(n, e).toFixed(4)} at O(ε²)` : "½ for d ≥ 4");
      ro.set("d3", "3D value of $\\nu$:", NU3D[n] != null ? `${NU3D[n].toFixed(4)} (${NAMES[n]}, ε = 1)` : "—");
    }

    function draw() {
      const now = performance.now() / 1000;
      drawFlow(trajs.length ? now : null);
      drawNu();
      readouts();
      const c = k.colors();
      k.key(ui.key, [
        { label: "critical surface (stable manifold)", color: c.flow },
        { label: "renormalized trajectory", color: c.ink2, dash: true },
        { label: "fixed points", color: c.mark, swatch: true },
        { label: "$\\nu$ from this flow", color: c.series[0] },
        { label: "$O(\\epsilon)$", color: c.series[1], dash: true },
        { label: "$O(\\epsilon^2)$", color: c.series[2], dash: true },
      ]);
    }
    const anim = k.loop(() => {
      const now = performance.now() / 1000;
      drawFlow(now);
      if (trajs.every((t) => (now - t.born) * SPEED > t.lmax)) anim.stop();
    }, { autoplay: false });

    function launch(r, u, born, preset) {
      const pts = integrate(geo.F, geo.us, r, u, 1, 40, outside(geo.p.ex)).pts;
      trajs.push({ pts, born, lmax: pts[pts.length - 1][2], preset: !!preset });
      while (trajs.length > 6) { const i = trajs.findIndex((t) => t.preset); trajs.splice(i >= 0 ? i : 0, 1); }
    }
    // Which phase does the flow from (r, u) end in? +1 disordered, −1 ordered.
    function fate(r, u) {
      const rw = geo.wf[0], ex = geo.p.ex;
      const res = integrate(geo.F, geo.us, r, u, 1, 80, (rr) => (rr - rw > 1.5 ? 1 : rr - rw < -1 || (!ex && 1 + rr < 0.05) ? -1 : 0));
      return res.end || (res.pts[res.pts.length - 1][0] > rw ? 1 : -1);
    }
    // r on the critical surface at height u, by bisection on the fate
    function criticalR(u) {
      let a = pF.opt.x[0] - 0.3, b = pF.opt.x[1] + 0.5;
      if (fate(a, u) !== -1 || fate(b, u) !== 1) return null;
      for (let i = 0; i < 40; i++) { const m = 0.5 * (a + b); if (fate(m, u) > 0) b = m; else a = m; }
      return 0.5 * (a + b);
    }
    function presets() {
      trajs = trajs.filter((t) => !t.preset);
      if (geo.p.eps <= 1e-9) return;
      // Start near the Gaussian point on either side of the critical surface, offset so that the
      // paths arrive within a few pixels of WF (the offset grows like e^{y_t l} on the way), and
      // once from strong coupling.
      const t0 = k.reducedMotion ? -1e3 : performance.now() / 1000 + 0.3;
      const uLo = 0.12 * geo.us * Math.min(1, geo.p.eps), uHi = pF.opt.y[1] * 0.9;
      const la = Math.log(Math.max(1.5, geo.wf[1] / uLo)) / geo.p.eps;
      const del = Math.max(3e-9, 5e-4 * Math.exp(-1.3 * geo.linW.l1 * la));
      const r1 = criticalR(uLo), r2 = criticalR(uHi);
      if (r1 != null) { launch(r1 + del, uLo, t0, true); launch(r1 - del, uLo, t0, true); }
      if (r2 != null && r2 + 0.01 > pF.opt.x[0]) launch(r2 + 0.01, uHi, t0, true);
    }
    function rebuild(resetPresets) {
      build();
      trajs = trajs.filter((t) => !(resetPresets && t.preset)).map((t) => { const pts = integrate(geo.F, geo.us, t.pts[0][0], t.pts[0][1], 1, 40, outside(geo.p.ex)).pts; return { pts, born: t.born, lmax: pts[pts.length - 1][2], preset: t.preset }; });
      if (resetPresets) presets();
      draw();
      if (trajs.length && !k.reducedMotion) anim.start();
    }
    k.pointer(cvF, {
      down: (pt) => {
        if (!pF.inside(pt.x, pt.y)) return;
        launch(pF.ix(pt.x), pF.iy(pt.y), performance.now() / 1000, false);
        if (k.reducedMotion) trajs[trajs.length - 1].born = -1e3;
        draw(); anim.start();
      },
    });
    epsS.on(() => rebuild(true));
    nS.on(() => rebuild(true));
    expand.on(() => rebuild(true));
    cvF.onResize = () => { if (geo) rebuild(false); };
    cvN.onResize = () => { if (geo) drawNu(); };
    k.onTheme(draw);
    build();
    presets();
    draw();
    if (trajs.length && !k.reducedMotion) anim.start();
  },
});

})();
