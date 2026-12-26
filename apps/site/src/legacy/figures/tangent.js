/* sim: tangent.js */
(function(){
/* One tangent vector seen in two charts of the punctured plane: Cartesian (x, y) and polar (r, θ).
   The curve and its velocity are the same object; the pair of components is not. */
TS.sim("tangent", {
  title: "One tangent vector, two charts",
  hint: "drag the point, or the tip of the arrow",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.86), 250, 400);
    const cvL = k.canvas(left, { height: H, drag: true }), cvR = k.canvas(right, { height: H });
    const PI = Math.PI;
    const pL = k.plot(cvL, { x: [-3, 3], y: [-3, 3], xlabel: "x", ylabel: "y", grid: false });
    const pR = k.plot(cvR, { x: [0, 4.3], y: [-PI, PI], xlabel: "r", ylabel: "\u03b8", grid: false,
      yticks: [-PI, -PI / 2, 0, PI / 2, PI], yfmt: (v) => ["\u2212\u03c0", "\u2212\u03c0/2", "0", "\u03c0/2", "\u03c0"][Math.round(v / (PI / 2)) + 2] });
    const FN = {
      r2: { label: "f = x\u00b2 + y\u00b2", f: (x, y) => x * x + y * y, g: (x, y) => [2 * x, 2 * y] },
      x: { label: "f = x", f: (x) => x, g: () => [1, 0] },
      xy: { label: "f = x y", f: (x, y) => x * y, g: (x, y) => [y, x] },
      th: { label: "f = \u03b8, the polar angle", f: (x, y) => Math.atan2(y, x), g: (x, y) => [-y / (x * x + y * y), x / (x * x + y * y)] },
    };
    const sel = k.select(ui.controls, { label: "test function", options: Object.keys(FN).map((v) => ({ value: v, label: FN[v].label })), value: opts.f || "r2" });
    const bend = k.slider(ui.controls, { label: "bend of the curve", min: -1.5, max: 1.5, step: 0.05, value: opts.bend == null ? 0.6 : opts.bend, fmt: (v) => v.toFixed(2).replace("-", "\u2212") });
    const ro = k.readout(ui.readout);
    const st = { p: opts.p || [1.4, 0.9], v: opts.v || [-0.6, 1.1] };
    let grab = null;

    const arrow = (ctx, x0, y0, x1, y1, col, w) => {
      const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), hd = Math.min(10, L * 0.45);
      ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w || 2.2; ctx.lineCap = "round"; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * hd * 0.7, y1 - Math.sin(a) * hd * 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - hd * Math.cos(a - 0.42), y1 - hd * Math.sin(a - 0.42)); ctx.lineTo(x1 - hd * Math.cos(a + 0.42), y1 - hd * Math.sin(a + 0.42)); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    // the curve through p with velocity v at t = 0; the bend changes the curve but not its velocity there
    const curve = (t) => {
      const [px, py] = st.p, [vx, vy] = st.v, b = bend.value;
      return [px + t * vx - 0.5 * b * t * t * vy, py + t * vy + 0.5 * b * t * t * vx];
    };

    function draw() {
      const c = k.colors(), [px, py] = st.p, [vx, vy] = st.v;
      const r = Math.hypot(px, py), th = Math.atan2(py, px);
      const vr = (px * vx + py * vy) / r, vth = (px * vy - py * vx) / (r * r);
      const colV = c.series[0], colC = c.ink;

      // left: the plane with both coordinate grids
      pL.clear();
      pL.clip((ctx) => {
        ctx.lineWidth = 1; ctx.setLineDash([]);
        ctx.strokeStyle = c.rule;
        for (let g = -3; g <= 3; g++) { ctx.beginPath(); ctx.moveTo(pL.X(g), pL.Y(-3)); ctx.lineTo(pL.X(g), pL.Y(3)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(pL.X(-3), pL.Y(g)); ctx.lineTo(pL.X(3), pL.Y(g)); ctx.stroke(); }
        ctx.strokeStyle = c.alpha(c.series[1], 0.5);
        const sc = pL.X(1) - pL.X(0);
        for (let rr = 1; rr <= 4; rr++) { ctx.beginPath(); ctx.arc(pL.X(0), pL.Y(0), rr * sc, 0, 2 * PI); ctx.stroke(); }
        for (let a = 0; a < 12; a++) { const t = (a * PI) / 6; ctx.beginPath(); ctx.moveTo(pL.X(0), pL.Y(0)); ctx.lineTo(pL.X(5 * Math.cos(t)), pL.Y(5 * Math.sin(t))); ctx.stroke(); }
      });
      pL.frame();
      const ts = M.linspace(-2.2, 2.2, 160), cs = ts.map(curve);
      pL.line(cs.map((q) => q[0]), cs.map((q) => q[1]), { color: colC, width: 1.6 });
      pL.clip((ctx) => arrow(ctx, pL.X(px), pL.Y(py), pL.X(px + vx), pL.Y(py + vy), colV));
      pL.dot(px, py, { color: c.ink, r: 5 });
      pL.dot(px + vx, py + vy, { color: colV, r: 4, hollow: true });
      pL.text(px, py, "p", { italic: true, dx: -12, dy: 12, color: c.ink });

      // right: the same picture read off in the polar chart
      pR.clear();
      pR.clip((ctx) => {
        ctx.lineWidth = 1; ctx.strokeStyle = c.alpha(c.series[1], 0.5);
        for (let rr = 1; rr <= 4; rr++) { ctx.beginPath(); ctx.moveTo(pR.X(rr), pR.Y(-PI)); ctx.lineTo(pR.X(rr), pR.Y(PI)); ctx.stroke(); }
        for (let a = -5; a <= 5; a++) { ctx.beginPath(); ctx.moveTo(pR.X(0), pR.Y((a * PI) / 6)); ctx.lineTo(pR.X(4.3), pR.Y((a * PI) / 6)); ctx.stroke(); }
      });
      pR.frame();
      // image of the curve, broken where the angle jumps across the cut
      let xs = [], ys = [], last = null;
      for (const q of cs) {
        const rr = Math.hypot(q[0], q[1]), tt = Math.atan2(q[1], q[0]);
        if (last != null && Math.abs(tt - last) > PI) { pR.line(xs, ys, { color: colC, width: 1.6 }); xs = []; ys = []; }
        xs.push(rr); ys.push(tt); last = tt;
      }
      pR.line(xs, ys, { color: colC, width: 1.6 });
      pR.clip((ctx) => arrow(ctx, pR.X(r), pR.Y(th), pR.X(r + vr), pR.Y(th + vth), colV));
      pR.dot(r, th, { color: c.ink, r: 5 });
      pR.text(r, th, "p", { italic: true, dx: -12, dy: 12, color: c.ink });

      const F = FN[sel.value], g = F.g(px, py);
      const vf = vx * g[0] + vy * g[1];
      // the same derivative from the polar components, using the chain rule in the polar chart
      const fr = g[0] * Math.cos(th) + g[1] * Math.sin(th), fth = -g[0] * py + g[1] * px;
      const n = (v) => v.toFixed(3).replace("-", "\u2212");
      ro.set("c", "Cartesian components $(v^x, v^y)$ =", `(${n(vx)}, ${n(vy)})`);
      ro.set("p", "polar components $(v^r, v^\\theta)$ =", `(${n(vr)}, ${n(vth)})`);
      ro.set("f1", "$v(f)$ from the Cartesian chart =", n(vf));
      ro.set("f2", "from the polar chart =", n(vr * fr + vth * fth));
    }
    const hit = (p) => {
      const tip = [pL.X(st.p[0] + st.v[0]), pL.Y(st.p[1] + st.v[1])], base = [pL.X(st.p[0]), pL.Y(st.p[1])];
      const dT = Math.hypot(p.x - tip[0], p.y - tip[1]), dB = Math.hypot(p.x - base[0], p.y - base[1]);
      return dT < 22 && dT <= dB ? "v" : "p";
    };
    const move = (p) => {
      const x = M.clamp(pL.ix(p.x), -2.9, 2.9), y = M.clamp(pL.iy(p.y), -2.9, 2.9);
      if (grab === "v") { st.v = [x - st.p[0], y - st.p[1]]; if (Math.hypot(st.v[0], st.v[1]) < 0.05) st.v = [0.05, 0]; }
      else { if (Math.hypot(x, y) < 0.3) return; st.p = [x, y]; }
      draw();
    };
    k.pointer(cvL, { down: (p) => { grab = hit(p); move(p); }, move, up: () => { grab = null; } });
    k.key(ui.key, [
      { label: "a curve through $p$", color: k.colors().ink },
      { label: "its velocity, the tangent vector $v$", color: k.colors().series[0] },
      { label: "lines of constant $r$ and $\\theta$", color: k.colors().series[1] },
    ]);
    sel.on(draw); bend.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
