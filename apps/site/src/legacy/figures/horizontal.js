/* sim: horizontal.js */
(function(){
/* A U(1) bundle over a circle, cut open into a square: base coordinate x across, fibre angle φ up, both periodic.
   A connection is the field of horizontal directions dφ = −a(x) dx. Its integral curves are the horizontal lifts
   of the base circle. A gauge transformation φ → φ + λ(x) reshapes the field, a → a + dλ/dx, and leaves the
   displacement after one circuit, the holonomy, as it was. */
TS.sim("horizontal", {
  title: "A connection as a field of horizontal directions",
  hint: "drag the dot up and down the fibre",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * PI;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.56), 280, 430), drag: true });
    const piTicks = [0, PI / 2, PI, (3 * PI) / 2, TAU], piFmt = (v) => ["0", "\u03c0/2", "\u03c0", "3\u03c0/2", "2\u03c0"][Math.round(v / (PI / 2))];
    const P = k.plot(cv, { x: [0, TAU], y: [0, TAU], xlabel: "x, once round the base circle", ylabel: "\u03c6, round the fibre", grid: false, xticks: piTicks, yticks: piTicks, xfmt: piFmt, yfmt: piFmt });
    const flux = k.slider(ui.controls, { label: "$\\oint a\\,\\dd x$, as a fraction of $2\\pi$", min: 0, max: 1, step: 0.01, value: opts.flux == null ? 0.3 : opts.flux, fmt: (v) => v.toFixed(2) });
    const eps = k.slider(ui.controls, { label: "size of the gauge function $\\lambda$", min: 0, max: 1.4, step: 0.02, value: opts.gauge == null ? 0 : opts.gauge, fmt: (v) => v.toFixed(2) });
    const SEC = opts.mode === "section";
    const wind = SEC ? k.slider(ui.controls, { label: "winding of the section", min: -1, max: 2, step: 1, value: opts.winding == null ? 0 : opts.winding, fmt: (v) => String(Math.round(v)).replace("-", "\u2212") }) : null;
    const ro = k.readout(ui.readout);
    const st = { phi0: opts.phi0 == null ? 4.2 : opts.phi0, x0: opts.x0 == null ? 5.2 : opts.x0 };
    // a section of the bundle, as the phase of a matter field: φ = s(x), closing up after 2π·(winding)
    const sec = (x) => 1.9 + (wind ? Math.round(wind.value) : 0) * x + 0.75 * Math.sin(x + 0.6);
    const dsec = (x) => (wind ? Math.round(wind.value) : 0) + 0.75 * Math.cos(x + 0.6);
    const wrap = (v) => ((v % TAU) + TAU) % TAU;

    function draw() {
      const c = k.colors(), F = flux.value * TAU, e = eps.value;
      const a = (x) => F / TAU + e * Math.cos(x);                 // the gauge potential a(x) = Φ/2π + λ'(x), λ = ε sin x
      const lift = (x, p0) => p0 - (F * x) / TAU - e * Math.sin(x); // φ(x) with dφ/dx = −a
      P.clear();
      const sx = P.X(1) - P.X(0), sy = P.Y(0) - P.Y(1);
      P.clip((ctx) => {
        ctx.lineCap = "round"; ctx.setLineDash([]);
        // the horizontal directions: the same at every height in a fibre, which is equivariance
        ctx.strokeStyle = c.alpha(c.ink2, 0.55); ctx.lineWidth = 1.1;
        const nx = Math.max(10, Math.round(P.rect.w / 46)), ny = Math.max(7, Math.round(P.rect.h / 40));
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const x = ((i + 0.5) / nx) * TAU, y = ((j + 0.5) / ny) * TAU, s = -a(x);
          const dx = sx, dy = -s * sy, L = Math.hypot(dx, dy), h = 9;
          ctx.beginPath(); ctx.moveTo(P.X(x) - (dx / L) * h, P.Y(y) - (dy / L) * h); ctx.lineTo(P.X(x) + (dx / L) * h, P.Y(y) + (dy / L) * h); ctx.stroke();
        }
        // horizontal lifts through other points of the same fibre: the right action carries lifts to lifts
        const curve = (p0, col, wd) => {
          ctx.strokeStyle = col; ctx.lineWidth = wd;
          for (let kk = -3; kk <= 3; kk++) {
            ctx.beginPath();
            for (let i = 0; i <= 160; i++) { const x = (i / 160) * TAU, X = P.X(x), Y = P.Y(lift(x, p0) + kk * TAU); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
            ctx.stroke();
          }
        };
        if (!SEC) {
          for (let m = 1; m < 4; m++) curve(st.phi0 + (m * TAU) / 4, c.alpha(c.series[0], 0.28), 1.3);
          curve(st.phi0, c.series[0], 2.6);
        } else {
          const x0 = st.x0, y0 = sec(x0);
          // the horizontal lift that passes through the section at x0, and the section itself
          curve(y0 + (F * x0) / TAU + e * Math.sin(x0), c.alpha(c.series[0], 0.75), 1.6);
          ctx.strokeStyle = c.series[2]; ctx.lineWidth = 2.6;
          for (let kk = -4; kk <= 4; kk++) { ctx.beginPath(); for (let i = 0; i <= 160; i++) { const x = (i / 160) * TAU, X = P.X(x), Y = P.Y(sec(x) + kk * TAU); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke(); }
          // the two directions compared at x0
          const yy = wrap(y0), X0 = P.X(x0), Y0 = P.Y(yy), h = 46;
          const dir = (slope) => { const dx = sx, dy = -slope * sy, L = Math.hypot(dx, dy); return [dx / L, dy / L]; };
          const uh = dir(-a(x0)), us = dir(dsec(x0));
          // the wedge between the two directions is the covariant derivative
          ctx.fillStyle = c.alpha(c.hi, c.dark ? 0.4 : 0.85);
          ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X0 + uh[0] * h, Y0 + uh[1] * h); ctx.lineTo(X0 + us[0] * h, Y0 + us[1] * h); ctx.closePath(); ctx.fill();
          const stroke = (u, col) => { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0 - u[0] * h, Y0 - u[1] * h); ctx.lineTo(X0 + u[0] * h, Y0 + u[1] * h); ctx.stroke(); };
          stroke(uh, c.series[0]); stroke(us, c.series[2]);
        }
      });
      P.frame();
      if (SEC) {
        const x0 = st.x0, f = (v) => v.toFixed(3).replace("-", "\u2212");
        P.dot(x0, wrap(sec(x0)), { color: c.ink, r: 5.5 });
        ro.set("s", "slope of the section, $s'(x_0)$ =", f(dsec(x0)));
        ro.set("a", "slope of the horizontal direction, $-a(x_0)$ =", f(-a(x0)));
        ro.set("d", "covariant derivative, $s' + a$ =", f(dsec(x0) + a(x0)));
        ro.set("t", "$\\oint (s' + a)\\,\\dd x$ =", f(TAU * Math.round(wind.value) + F));
        return;
      }
      // start and end of the lift, and the displacement between them
      const end = wrap(st.phi0 - F), p0 = wrap(st.phi0);
      const ctx = cv.ctx;
      ctx.save();
      const xr = P.rect.r, y0 = P.Y(p0), y1 = P.Y(end);
      if (Math.abs(F) > 1e-6 && Math.abs(F - TAU) > 1e-6) {
        ctx.strokeStyle = c.series[1]; ctx.lineWidth = 2; ctx.setLineDash([]);
        ctx.beginPath();
        if (end < p0) { ctx.moveTo(xr + 7, y0); ctx.lineTo(xr + 7, y1); }
        else { ctx.moveTo(xr + 7, y0); ctx.lineTo(xr + 7, P.rect.b); ctx.moveTo(xr + 7, P.rect.t); ctx.lineTo(xr + 7, y1); }
        ctx.stroke();
      }
      ctx.restore();
      P.dot(0, p0, { color: c.series[0], r: 6, clip: false });
      P.dot(TAU, p0, { color: c.series[0], r: 5, hollow: true, clip: false });
      P.dot(TAU, end, { color: c.series[0], r: 6, clip: false });

      const f = (v) => v.toFixed(3).replace("-", "\u2212");
      ro.set("f", "$\\oint a\\,\\dd x$ =", f(F));
      ro.set("h", "after one circuit the lift is displaced by", f(-F) + " (mod 2\u03c0)");
      ro.set("g", "holonomy $\\ee^{-\\ii\\oint a}$ =", `${f(Math.cos(F))} ${Math.sin(F) > 0 ? "\u2212" : "+"} ${Math.abs(Math.sin(F)).toFixed(3)} i`);
    }
    const move = (p) => { if (SEC) st.x0 = M.clamp(P.ix(p.x), 0.05, TAU - 0.05); else st.phi0 = wrap(M.clamp(P.iy(p.y), 0.02, TAU - 0.02)); draw(); };
    k.pointer(cv, { down: move, move });
    k.key(ui.key, SEC ? [
      { label: "horizontal directions, $\\dd\\varphi = -a(x)\\,\\dd x$", color: k.colors().ink2 },
      { label: "a section $\\varphi = s(x)$, the phase of a matter field", color: k.colors().series[2] },
      { label: "the horizontal lift through the same point", color: k.colors().series[0] },
    ] : [
      { label: "horizontal directions, $\\dd\\varphi = -a(x)\\,\\dd x$", color: k.colors().ink2 },
      { label: "the horizontal lift of the base circle through the dot", color: k.colors().series[0] },
      { label: "its displacement along the fibre", color: k.colors().series[1] },
    ]);
    flux.on(draw); eps.on(draw); if (wind) wind.on(draw);
    if (SEC) { ui.setTitle && ui.setTitle("A section against the horizontal directions"); ui.setHint && ui.setHint("drag the dot along the section"); }
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
