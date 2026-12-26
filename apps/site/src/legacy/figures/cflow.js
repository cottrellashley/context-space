/* sim: cflow.js */
(function(){
/* A toy theory space with a c-function. Couplings g = (g1, g2); the RG is a gradient flow,
     β^i = μ dg^i/dμ = G^{ij} ∂_j c,     so towards the infrared (t = ln μ0/μ)  dg/dt = −G^{-1}∇c  and  dc/dt = −β·G·β ≤ 0.
   c(g) = 1 − ε1 g1²/2 − ε2 g2²/2 + (g1³ + g2³)/3 + κ g1² g2²  with ε1 = 1, ε2 = 0.8, κ = 0.15:
   a UV maximum at 0, saddles A = (1, 0) and B = (0, 0.8), an IR minimum.
   A "scheme change" is the diffeomorphism g' = φ(g): u = g1 + a g2², v = g2 + b u² (explicit inverse). Fixed points
   move, flows bend, but the eigenvalues of ∂β at fixed points and the values of c there do not change. */
TS.sim("cflow", {
  title: "RG flow as a gradient flow on theory space",
  hint: "click the plane to start a flow",
  mount(root, opts, k) {
    const M = k.math, E1 = 1, E2 = 0.8, KA = 0.15, SA = 0.5, SB = -0.45;
    const cfun = (x, y) => 1 - (E1 * x * x) / 2 - (E2 * y * y) / 2 + (x ** 3 + y ** 3) / 3 + KA * x * x * y * y;
    const grad = (x, y) => [-E1 * x + x * x + 2 * KA * x * y * y, -E2 * y + y * y + 2 * KA * x * x * y];
    let curved = opts.metric !== "flat", scheme = opts.scheme === "B" ? "B" : "A";
    // Zamolodchikov-like metric: δ_ij at the UV fixed point; its off-diagonal part vanishes on the axes, so the axes stay invariant
    function Ginv(x, y) {
      if (!curved) return [[1, 0], [0, 1]];
      const a = 1 + 1.5 * y * y, b = 0.9 * x * y, d = 1 + 1.5 * x * x, det = a * d - b * b;
      return [[d / det, -b / det], [-b / det, a / det]];
    }
    const beta = (x, y) => { const g = grad(x, y), Gi = Ginv(x, y); return [Gi[0][0] * g[0] + Gi[0][1] * g[1], Gi[1][0] * g[0] + Gi[1][1] * g[1]]; };
    // scheme change and its inverse
    const phi = (x, y) => { const u = x + SA * y * y; return [u, y + SB * u * u]; };
    const phiInv = (u, v) => { const y = v - SB * u * u; return [u - SA * y * y, y]; };
    const toView = (p) => (scheme === "A" ? p : phi(p[0], p[1]));
    const fromView = (p) => (scheme === "A" ? p : phiInv(p[0], p[1]));
    function betaView(u, v) { // β in the displayed coordinates: β' = J β
      if (scheme === "A") return beta(u, v);
      const [x, y] = phiInv(u, v), b = beta(x, y), uu = x + SA * y * y;
      const J = [[1, 2 * SA * y], [2 * SB * uu, 1 + 2 * SB * uu * 2 * SA * y]];
      return [J[0][0] * b[0] + J[0][1] * b[1], J[1][0] * b[0] + J[1][1] * b[1]];
    }

    // fixed points (in scheme-A coordinates)
    function newtonIR() {
      let x = 0.9, y = 0.55;
      for (let i = 0; i < 60; i++) {
        const f1 = -E1 + x + 2 * KA * y * y, f2 = -E2 + y + 2 * KA * x * x, a = 1, b = 4 * KA * y, cc = 4 * KA * x, d = 1, det = a * d - b * cc;
        x -= (d * f1 - b * f2) / det; y -= (-cc * f1 + a * f2) / det;
      }
      return [x, y];
    }
    const FP = [{ name: "UV", p: [0, 0] }, { name: "A", p: [E1, 0] }, { name: "B", p: [0, E2] }, { name: "IR", p: newtonIR() }];
    function exponents(pv) { // eigenvalues of ∂β'/∂g' at a fixed point, by central differences in the displayed coordinates
      const h = 1e-5, a = betaView(pv[0] + h, pv[1]), b = betaView(pv[0] - h, pv[1]), cc = betaView(pv[0], pv[1] + h), d = betaView(pv[0], pv[1] - h);
      const m = [[(a[0] - b[0]) / (2 * h), (cc[0] - d[0]) / (2 * h)], [(a[1] - b[1]) / (2 * h), (cc[1] - d[1]) / (2 * h)]];
      const tr = m[0][0] + m[1][1], det = m[0][0] * m[1][1] - m[0][1] * m[1][0], disc = tr * tr / 4 - det;
      if (disc < 0) return null; // would mean complex exponents: impossible for a gradient flow
      const s = Math.sqrt(disc);
      return [-(tr / 2 - s), -(tr / 2 + s)].sort((p, q) => q - p); // RG eigenvalues y = −λ, y > 0 relevant
    }

    /* ---------- trajectories (integrated in scheme A) ---------- */
    function flowFrom(p0, tMax = 60) {
      const pts = [p0.slice()], ts = [0], cs = [cfun(p0[0], p0[1])];
      let p = p0.slice(), t = 0;
      const f = (q) => { const b = beta(q[0], q[1]); return [-b[0], -b[1]]; };
      const dt = 0.02;
      while (t < tMax) {
        const k1 = f(p), k2 = f([p[0] + (dt / 2) * k1[0], p[1] + (dt / 2) * k1[1]]), k3 = f([p[0] + (dt / 2) * k2[0], p[1] + (dt / 2) * k2[1]]), k4 = f([p[0] + dt * k3[0], p[1] + dt * k3[1]]);
        p = [p[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), p[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
        t += dt;
        pts.push(p); ts.push(t); cs.push(cfun(p[0], p[1]));
        if (p[0] < -0.6 || p[0] > 1.7 || p[1] < -0.6 || p[1] > 1.5) { pts.out = true; break; }
        if (Math.hypot(k1[0], k1[1]) < 1e-6) break;
      }
      return { pts, ts, cs, out: !!pts.out };
    }
    function separatrices() { // unstable manifolds: UV → A, UV → B, A → IR, B → IR (and out of the frame)
      const out = [];
      const eps = 1e-3;
      out.push(flowFrom([eps, 0]), flowFrom([0, eps]), flowFrom([E1, eps]), flowFrom([E1, -eps]), flowFrom([eps, E2]), flowFrom([-eps, E2]), flowFrom([-eps, 0]), flowFrom([0, -eps]));
      for (const f of out) { const n = f.pts.length; f.pts = f.pts.filter((_, i) => i % 4 === 0 || i === n - 1); } // thin for drawing
      return out;
    }

    /* ---------- card ---------- */
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.82), 270, 430);
    const cvL = k.canvas(left, { height: HT, drag: true }), cvR = k.canvas(right, { height: HT });
    const RANGE = { A: { x: [-0.3, 1.3], y: [-0.3, 1.12] }, B: { x: [-0.3, 1.3], y: [-0.75, 1.0] } };
    const PL = k.plot(cvL, { x: RANGE[scheme].x, y: RANGE[scheme].y, xlabel: "coupling g₁", ylabel: "coupling g₂", grid: false });
    const PR = k.plot(cvR, { x: [0, 20], y: [0.78, 1.02], xlabel: "RG time  t = ln(μ₀/μ)", ylabel: "c along the flow" });
    const schemeSel = k.select(ui.controls, { label: "coordinates", value: scheme, options: [{ value: "A", label: "scheme A: g" }, { value: "B", label: "scheme B: g′ = φ(g)" }] });
    const metricChk = k.check(ui.controls, { label: "curved Zamolodchikov metric", value: curved });
    const anim = k.loop(step);
    k.playButton(ui.controls, anim);
    const ro = k.readout(ui.readout);

    let traj = flowFrom(opts.start || [0.06, 0.025]), seps = separatrices(), sAnim = 0;
    const off = document.createElement("canvas"), offCtx = off.getContext("2d");
    let heatKey = "";
    function renderHeat(c) {
      const R = PL.rect, n = 150, key = `${scheme}|${c.dark}|${Math.round(R.w)}|${Math.round(R.h)}`;
      if (key === heatKey) return;
      off.width = n; off.height = n;
      const img = offCtx.createImageData(n, n), d = img.data, pan = c.rgb(c.panel);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const u = PL.ix(R.l + ((i + 0.5) / n) * R.w), v = PL.iy(R.t + ((j + 0.5) / n) * R.h), g = fromView([u, v]);
        const t = M.clamp((cfun(g[0], g[1]) - 0.78) / (1.0 - 0.78), 0, 1), col = c.seqRGB(0.06 + 0.42 * t), a = 0.65, o = 4 * (j * n + i);
        d[o] = pan[0] + (col[0] - pan[0]) * a; d[o + 1] = pan[1] + (col[1] - pan[1]) * a; d[o + 2] = pan[2] + (col[2] - pan[2]) * a; d[o + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      heatKey = key;
    }
    function contourSegs(levels) { // marching squares on c in displayed coordinates
      const nx = 70, ny = 70, X = PL.opt.x, Y = PL.opt.y, V = [];
      for (let j = 0; j <= ny; j++) { const row = []; for (let i = 0; i <= nx; i++) { const u = X[0] + ((X[1] - X[0]) * i) / nx, v = Y[0] + ((Y[1] - Y[0]) * j) / ny, g = fromView([u, v]); row.push(cfun(g[0], g[1])); } V.push(row); }
      const segs = [];
      const P = (i, j) => [X[0] + ((X[1] - X[0]) * i) / nx, Y[0] + ((Y[1] - Y[0]) * j) / ny];
      for (const L of levels) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = V[j][i] - L, b = V[j][i + 1] - L, cc = V[j + 1][i + 1] - L, d = V[j + 1][i] - L, pts = [];
        const edge = (va, vb, pa, pb) => { if ((va > 0) !== (vb > 0)) { const t = va / (va - vb); pts.push([pa[0] + t * (pb[0] - pa[0]), pa[1] + t * (pb[1] - pa[1])]); } };
        edge(a, b, P(i, j), P(i + 1, j)); edge(b, cc, P(i + 1, j), P(i + 1, j + 1)); edge(cc, d, P(i + 1, j + 1), P(i, j + 1)); edge(d, a, P(i, j + 1), P(i, j));
        if (pts.length >= 2) segs.push([pts[0], pts[1]]); if (pts.length === 4) segs.push([pts[2], pts[3]]);
      }
      return segs;
    }
    let cont = null, contKey = "";
    function drawLeft() {
      const c = k.colors(), ctx = cvL.ctx;
      PL.set({ x: RANGE[scheme].x, y: RANGE[scheme].y, xlabel: scheme === "A" ? "coupling g₁" : "coupling g′₁", ylabel: scheme === "A" ? "coupling g₂" : "coupling g′₂" }).clear();
      renderHeat(c);
      const R = PL.rect;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(off, R.l, R.t, R.w, R.h); ctx.restore();
      PL.frame();
      const ck = `${scheme}|${R.w}|${R.h}`;
      if (ck !== contKey) { cont = contourSegs([0.8, 0.82, 0.84, 0.86, 0.88, 0.9, 0.92, 0.94, 0.96, 0.98]); contKey = ck; }
      PL.clip(() => {
        ctx.strokeStyle = c.muted; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.beginPath();
        for (const s of cont) { ctx.moveTo(PL.X(s[0][0]), PL.Y(s[0][1])); ctx.lineTo(PL.X(s[1][0]), PL.Y(s[1][1])); }
        ctx.stroke(); ctx.globalAlpha = 1;
        // the direction field (towards the infrared), as short arrows
        ctx.strokeStyle = c.ink2; ctx.fillStyle = c.ink2; ctx.globalAlpha = 0.42; ctx.lineWidth = 1.2;
        const nA = 11;
        for (let j = 0; j <= nA; j++) for (let i = 0; i <= nA; i++) {
          const u = PL.opt.x[0] + ((PL.opt.x[1] - PL.opt.x[0]) * (i + 0.5)) / (nA + 1), v = PL.opt.y[0] + ((PL.opt.y[1] - PL.opt.y[0]) * (j + 0.5)) / (nA + 1);
          const b = betaView(u, v); let dx = -b[0] * (PL.X(1) - PL.X(0)), dy = -b[1] * (PL.Y(1) - PL.Y(0)); const l = Math.hypot(dx, dy);
          if (l < 1e-9) continue;
          dx /= l; dy /= l; const L = 9, x0 = PL.X(u) - (dx * L) / 2, y0 = PL.Y(v) - (dy * L) / 2, x1 = x0 + dx * L, y1 = y0 + dy * L;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - dx * 4 - dy * 2.5, y1 - dy * 4 + dx * 2.5); ctx.lineTo(x1 - dx * 4 + dy * 2.5, y1 - dy * 4 - dx * 2.5); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;
      });
      for (const s of seps) { const v = s.pts.map(toView); PL.line(v.map((q) => q[0]), v.map((q) => q[1]), { color: c.ink, width: 1.4, alpha: 0.7 }); }
      const tv = traj.pts.map(toView);
      PL.line(tv.map((q) => q[0]), tv.map((q) => q[1]), { color: c.flow, width: 2.8 });
      PL.dot(tv[0][0], tv[0][1], { color: c.flow, r: 4, hollow: true });
      if (anim.running) { const i = Math.min(tv.length - 1, Math.floor(sAnim * (tv.length - 1))); PL.dot(tv[i][0], tv[i][1], { color: c.flow, r: 5.5 }); }
      for (const f of FP) {
        const v = toView(f.p);
        PL.dot(v[0], v[1], { color: c.mark, r: 5.5 });
        PL.text(v[0], v[1], f.name, { color: c.ink, size: 12, dx: 9, dy: -9, font: `600 12px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}` });
      }
    }
    function drawRight() {
      const c = k.colors();
      PR.clear().frame();
      for (const f of FP) { const cv = cfun(f.p[0], f.p[1]); PR.hline(cv, { color: c.mark, dash: [4, 4], alpha: 0.8 }); PR.text(20, cv, `c(${f.name})`, { color: c.ink2, size: 11, align: "right", dx: -4, dy: -9 }); }
      PR.line(traj.ts, traj.cs, { color: c.flow, width: 2.6 });
      if (anim.running) { const i = Math.min(traj.ts.length - 1, Math.floor(sAnim * (traj.ts.length - 1))); PR.dot(traj.ts[i], traj.cs[i], { color: c.flow, r: 5 }); }
    }
    function readouts() {
      ro.clear();
      for (const f of FP) {
        const v = toView(f.p), ex = exponents(v);
        const fx = (z) => (z < 0 && Math.abs(z) >= 5e-4 ? "−" : "") + Math.abs(z).toFixed(3);
        ro.set(f.name, `${f.name}: g* = (${fx(v[0])}, ${fx(v[1])}), c = ${cfun(f.p[0], f.p[1]).toFixed(4)}, RG eigenvalues y =`, ex ? ex.map(fx).join(", ") : "complex");
      }
      const last = traj.cs.length - 1;
      ro.set("dc", "this flow: c from", `${traj.cs[0].toFixed(4)} to ${traj.cs[last].toFixed(4)}${traj.out ? " where it leaves the frame" : ""}, never increasing`);
    }
    function keys() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "c (stronger tint = larger)", color: c.seq(0.45), swatch: true },
        { label: "contours of c", color: c.muted },
        { label: "flows between fixed points", color: c.ink },
        { label: "your flow", color: c.flow },
        { label: "fixed points", color: c.mark, swatch: true },
      ]);
    }
    function drawAll() { drawLeft(); drawRight(); readouts(); }
    function step(dt) { sAnim += dt / 5; if (sAnim > 1.2) sAnim = 0; drawLeft(); drawRight(); }

    k.pointer(cvL, {
      down(p) {
        if (!PL.inside(p.x, p.y)) return;
        const g = fromView([PL.ix(p.x), PL.iy(p.y)]);
        traj = flowFrom(g); sAnim = 0; drawAll();
      },
    });
    k.hover(cvR, PR, (t) => {
      if (t < 0) return [];
      let i = 0; while (i < traj.ts.length - 1 && traj.ts[i] < t) i++;
      return [{ label: `c at t = ${t.toFixed(1)}`, value: traj.cs[i].toFixed(4), color: k.colors().flow }];
    });
    schemeSel.on((v) => { scheme = v; heatKey = ""; contKey = ""; drawAll(); });
    metricChk.on((v) => { curved = v; seps = separatrices(); traj = flowFrom(traj.pts[0]); drawAll(); });
    anim.onChange(() => drawAll());
    cvL.onResize = () => { heatKey = ""; contKey = ""; drawLeft(); }; cvR.onResize = drawRight;
    k.onTheme(() => { heatKey = ""; keys(); drawAll(); });
    keys(); drawAll();
  },
});

})();
