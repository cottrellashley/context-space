/* sim: forms.js */
(function(){
/* A one-form in the plane, a loop, and Stokes' theorem: the integral of ω round the loop against the
   integral of dω over the disc it bounds. The angle form is closed but not exact, and the loop finds out. */
TS.sim("forms", {
  title: "A one-form, a loop, and what the loop encloses",
  hint: "drag the loop",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.62), 290, 460), drag: true });
    const P = k.plot(cv, { x: [-4, 4], y: [-3, 3], grid: false, pad: { l: 34, r: 12, t: 10, b: 26 } });
    const FORMS = {
      xdy: { label: "\u03c9 = x dy", d: "d\u03c9 = dx\u2227dy", P: () => 0, Q: (x) => x, c: () => 1 },
      rot: { label: "\u03c9 = \u2212y dx + x dy", d: "d\u03c9 = 2 dx\u2227dy", P: (x, y) => -y, Q: (x) => x, c: () => 2 },
      shear: { label: "\u03c9 = y\u00b2 dx", d: "d\u03c9 = \u22122y dx\u2227dy", P: (x, y) => y * y, Q: () => 0, c: (x, y) => -2 * y },
      exact: { label: "\u03c9 = d(xy) = y dx + x dy", d: "d\u03c9 = 0, and \u03c9 is exact", P: (x, y) => y, Q: (x) => x, c: () => 0 },
      angle: { label: "\u03c9 = d\u03b8 = (\u2212y dx + x dy) / r\u00b2", d: "d\u03c9 = 0 away from the origin", P: (x, y) => -y / (x * x + y * y), Q: (x, y) => x / (x * x + y * y), c: () => 0, hole: true },
    };
    const sel = k.select(ui.controls, { label: "one-form", options: Object.keys(FORMS).map((v) => ({ value: v, label: FORMS[v].label })), value: opts.form || "xdy" });
    const rad = k.slider(ui.controls, { label: "radius of the loop", min: 0.3, max: 2.4, step: 0.05, value: opts.radius || 1, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);
    const st = { c: opts.centre || [1.2, 0.4] };

    const arrow = (ctx, x0, y0, x1, y1) => {
      const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), hd = Math.min(5.5, L * 0.5);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.moveTo(x1 - hd * Math.cos(a - 0.5), y1 - hd * Math.sin(a - 0.5)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - hd * Math.cos(a + 0.5), y1 - hd * Math.sin(a + 0.5));
      ctx.stroke();
    };

    function draw() {
      const c = k.colors(), F = FORMS[sel.value], R = rad.value, [cx, cy] = st.c;
      // keep the two axes at the same scale
      P.set({ x: [-4, 4], y: [-3, 3], pad: { l: 34, r: 12, t: 10, b: 26 } }); P.clear();
      let half = (3 * P.rect.w) / P.rect.h;
      if (half > 4.6) { const extra = (P.rect.w - (4.6 / 3) * P.rect.h) / 2; half = 4.6; P.set({ pad: { l: 34 + extra, r: 12 + extra, t: 10, b: 26 } }); }
      P.set({ x: [-half, half] }); P.clear();
      const sc = P.X(1) - P.X(0);
      P.clip((ctx) => {
        // wash: the density of dω, the coefficient of dx∧dy
        const n = 26, dx = (2 * half) / n, m = Math.round(6 / dx), dy = 6 / m;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const x = -half + (i + 0.5) * dx, y = -3 + (j + 0.5) * dy, v = F.c(x, y);
          if (!v) continue;
          ctx.globalAlpha = 0.34; ctx.fillStyle = c.div(M.clamp(v / 4, -1, 1));
          const X0 = Math.round(P.X(x - dx / 2)), X1 = Math.round(P.X(x + dx / 2)), Y0 = Math.round(P.Y(y + dy / 2)), Y1 = Math.round(P.Y(y - dy / 2));
          ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
        }
        ctx.globalAlpha = 1;
        // the one-form drawn as the arrows (P, Q)
        ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.1; ctx.lineCap = "round"; ctx.lineJoin = "round";
        const step = sc < 46 ? 0.75 : 0.6;
        for (let x = -Math.floor(half / step) * step; x <= half; x += step) for (let y = -3 + step / 2; y < 3; y += step) {
          if (F.hole && Math.hypot(x, y) < 0.25) continue;
          const a = F.P(x, y), b = F.Q(x, y), mag = Math.hypot(a, b);
          if (mag < 1e-9) continue;
          const L = (step * 0.42 * Math.min(1, mag / 1.6) + step * 0.12) * sc;
          const ux = a / mag, uy = b / mag, X0 = P.X(x), Y0 = P.Y(y);
          arrow(ctx, X0 - (ux * L) / 2, Y0 + (uy * L) / 2, X0 + (ux * L) / 2, Y0 - (uy * L) / 2);
        }
        if (F.hole) { ctx.fillStyle = c.panel; ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(P.X(0), P.Y(0), 5, 0, 2 * PI); ctx.fill(); ctx.stroke(); }
        // the loop, counter-clockwise
        ctx.fillStyle = c.alpha(c.ink, 0.1); ctx.beginPath(); ctx.arc(P.X(cx), P.Y(cy), R * sc, 0, 2 * PI); ctx.fill();
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(P.X(cx), P.Y(cy), R * sc, 0, 2 * PI); ctx.stroke();
        const ax = P.X(cx + R), ay = P.Y(cy);
        ctx.fillStyle = c.ink; ctx.beginPath(); ctx.moveTo(ax, ay - 8); ctx.lineTo(ax - 6, ay + 4); ctx.lineTo(ax + 6, ay + 4); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(P.X(cx), P.Y(cy), 3.5, 0, 2 * PI); ctx.fill();
      });
      P.frame();

      // the two sides of Stokes' theorem
      let line = 0; const N = 720;
      for (let i = 0; i < N; i++) {
        const t = ((i + 0.5) / N) * 2 * PI, x = cx + R * Math.cos(t), y = cy + R * Math.sin(t);
        line += (F.P(x, y) * -R * Math.sin(t) + F.Q(x, y) * R * Math.cos(t)) * ((2 * PI) / N);
      }
      let surf = 0; const nr = 48, nt = 96;
      for (let i = 0; i < nr; i++) for (let j = 0; j < nt; j++) {
        const r = ((i + 0.5) / nr) * R, t = ((j + 0.5) / nt) * 2 * PI;
        surf += F.c(cx + r * Math.cos(t), cy + r * Math.sin(t)) * r * (R / nr) * ((2 * PI) / nt);
      }
      const inside = Math.hypot(cx, cy) < R;
      const f = (v) => (Math.abs(v) < 5e-4 ? "0.000" : v.toFixed(3).replace("-", "\u2212"));
      ro.set("d", "", F.d);
      ro.set("l", "$\\oint\\omega$ round the loop =", f(line));
      ro.set("s", "$\\int\\dd\\omega$ over the disc =", F.hole && inside ? "not defined: the origin is inside" : f(surf));
      ro.set("a", "area of the disc =", f(PI * R * R));
    }
    const move = (p) => {
      const x = M.clamp(P.ix(p.x), P.opt.x[0] + 0.2, P.opt.x[1] - 0.2), y = M.clamp(P.iy(p.y), -2.8, 2.8);
      st.c = [x, y]; draw();
    };
    k.pointer(cv, { down: move, move });
    k.key(ui.key, [
      { label: "arrows: the components $(P, Q)$ of $\\omega = P\\,\\dd x + Q\\,\\dd y$", color: k.colors().ink2 },
      { label: "wash: the coefficient of $\\dd x\\wedge\\dd y$ in $\\dd\\omega$", color: k.colors().div(0.7) },
    ]);
    sel.on(draw); rad.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
