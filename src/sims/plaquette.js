/* sim: plaquette.js */
(function(){
/* Holonomy round a shrinking square. The gauge field is constant and non-Abelian, A = s T₁ dx + s T₂ dy in
   so(3), so dA = 0 and all of the curvature comes from the commutator: F = [A_x, A_y] dx∧dy = s² T₃ dx∧dy.
   An internal vector is carried round a square of side L by solving v' = −A(γ')v leg by leg. It comes back
   rotated, and the angle divided by the area tends to |F| = s² as the square shrinks. */
TS.sim("plaquette", {
  title: "Holonomy round a shrinking loop",
  hint: "drag the sphere to turn it",
  mount(root, opts, k) {
    const M = k.math, v3 = TS.v3, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.78), 250, 380);
    const cvS = k.canvas(left, { height: H, drag: true }), cvP = k.canvas(right, { height: H });
    const view = TS.view3({ yaw: 0.9, pitch: 0.5 });
    const P = k.plot(cvP, { x: [0, 2.3], y: [0, 3.2], xlabel: "area of the loop, L\u00b2", ylabel: "holonomy angle, radians" });
    const sL = k.slider(ui.controls, { label: "side L of the square", min: 0.05, max: 1.5, step: 0.01, value: opts.L || 0.9, fmt: (v) => v.toFixed(2) });
    const sS = k.slider(ui.controls, { label: "strength s of the potential", min: 0.4, max: 1.6, step: 0.02, value: opts.s || 1, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);
    const EX = [1, 0, 0], EY = [0, 1, 0];
    const V0 = v3.unit([0.55, 0.45, 0.7]);
    // transport along a leg: moving by +L in x multiplies by exp(−sL T₁), a rotation about x by −sL, and so on
    const legs = (s, L) => [[EX, -s * L], [EY, -s * L], [EX, s * L], [EY, s * L]];
    const holonomy = (s, L) => {
      const f = (w) => legs(s, L).reduce((u, [ax, an]) => v3.rot(u, ax, an), w);
      const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(f);
      const tr = cols[0][0] + cols[1][1] + cols[2][2];
      return { angle: Math.acos(M.clamp((tr - 1) / 2, -1, 1)), f };
    };

    function draw() {
      const c = k.colors(), L = sL.value, s = sS.value, hol = holonomy(s, L);
      // the internal vector on its sphere
      {
        const ctx = cvS.ctx, W = cvS.width, Hh = cvS.height, R = Math.min(W, Hh) * 0.36, cx = W / 2, cy = Hh / 2 + 4;
        const S = (w) => { const p = view.to(w); return [cx + p[0] * R, cy - p[1] * R, p[2]]; };
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, Hh); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
        const path = (f, n, col, wd, dash) => {
          let prev = S(f(0));
          for (let i = 1; i <= n; i++) {
            const q = S(f(i / n)), front = prev[2] + q[2] > 0;
            ctx.strokeStyle = front ? col : c.alpha(col, 0.28); ctx.lineWidth = wd; ctx.setLineDash(dash || []);
            ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); prev = q;
          }
          ctx.setLineDash([]);
        };
        for (const z of [-0.6, 0, 0.6]) path((t) => { const r = Math.sqrt(1 - z * z); return [r * Math.cos(2 * PI * t), r * Math.sin(2 * PI * t), z]; }, 72, c.rule2, 1);
        for (let j = 0; j < 4; j++) path((t) => { const th = 2 * PI * t, ph = (j * PI) / 4; return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }, 72, c.rule2, 1);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * PI); ctx.stroke();
        let v = V0;
        legs(s, L).forEach(([ax, an], i) => { const from = v; path((t) => v3.rot(from, ax, an * t), 30, c.series[i % 2], 2.4); v = v3.rot(from, ax, an); });
        const gapAxis = v3.cross(v, V0), gl = v3.len(gapAxis);
        if (gl > 1e-9) { const ang = Math.atan2(gl, v3.dot(v, V0)), ax = v3.mul(gapAxis, 1 / gl), from = v; path((t) => v3.rot(from, ax, ang * t), 20, c.series[2], 2, [4, 4]); }
        const dot = (w, fill, r) => { const p = S(w); ctx.fillStyle = p[2] > 0 ? fill : c.alpha(fill, 0.35); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * PI); ctx.fill(); };
        dot(v, c.series[2], 5); dot(V0, c.ink, 5.5);
        // the loop in the base, as an inset
        const q = Math.min(54, W * 0.16), ox = 12, oy = 12, a = M.clamp(L / 1.5, 0.12, 1) * q;
        ctx.strokeStyle = c.rule2; ctx.lineWidth = 1; ctx.strokeRect(ox + 0.5, oy + 0.5, q, q);
        const x0 = ox + 6, y0 = oy + q - 6;
        const side = Math.max(6, a - 8);
        const cor = [[x0, y0], [x0 + side, y0], [x0 + side, y0 - side], [x0, y0 - side], [x0, y0]];
        for (let i = 0; i < 4; i++) { ctx.strokeStyle = c.series[i % 2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cor[i][0], cor[i][1]); ctx.lineTo(cor[i + 1][0], cor[i + 1][1]); ctx.stroke(); }
        ctx.font = TS.font(11.5); ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("the loop in the base", ox + q + 8, oy + 2);
        ctx.fillText("the internal vector, below", ox + q + 8, oy + 18);
      }
      // holonomy angle against area
      {
        const F = s * s;
        P.clear().frame();
        const as = M.linspace(0.0004, 2.3, 140);
        P.line(as, as.map((a) => F * a), { color: c.series[0], width: 1.6, dash: [5, 4] });
        P.line(as, as.map((a) => holonomy(s, Math.sqrt(a)).angle), { color: c.ink, width: 2.2 });
        P.vline(L * L, { color: c.muted, dash: [3, 3] });
        P.dot(L * L, hol.angle, { color: c.series[2], r: 5 });
        const f = (v, d) => v.toFixed(d).replace("-", "\u2212");
        ro.set("h", "holonomy angle =", f(hol.angle, 4));
        ro.set("fa", "$|F|\\times$ area $= s^2L^2$ =", f(F * L * L, 4));
        ro.set("r", "angle / area =", f(hol.angle / (L * L), 4));
        ro.set("F", "$|F| = s^2$ =", f(F, 4));
      }
    }
    view.attach(k, cvS, draw);
    k.key(ui.key, [
      { label: "legs along $x$", color: k.colors().series[0] },
      { label: "legs along $y$", color: k.colors().series[1] },
      { label: "what the round trip did", color: k.colors().series[2], dash: [4, 4] },
      { label: "exact holonomy angle", color: k.colors().ink },
      { label: "$|F|\\times$ area", color: k.colors().series[0], dash: [5, 4] },
    ]);
    sL.on(draw); sS.on(draw);
    cvS.onResize = draw; cvP.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
