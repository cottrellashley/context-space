/* sim: phasor.js */
(function(){
/* Feynman's sum over paths, one mode at a time.
   Paths from (0, −X) to (T, +X) of the form x(t) = x_cl(t) + a sin(πt/T). The action is exactly
   quadratic in a, with no linear term because x_cl is stationary:
     free particle:        S(a) = S_cl + α a²,  α = mπ²/(4T)
     harmonic oscillator:  S(a) = S_cl + α a²,  α = (mT/4)(π²/T² − ω²)
   Left: the fan of paths, each coloured by its phase (S − S_cl)/ħ on a cyclic scale.
   Right: the arrows Δa·e^{i(S−S_cl)/ħ} added head to tail. The chain traces a Cornu spiral; its
   resultant is compared with the Fresnel integral ∫da e^{iαa²/ħ} = √(πħ/|α|) e^{±iπ/4}.
   Phases are measured from the classical path's phase S_cl/ħ, which rotates every arrow equally. */
TS.sim("phasor", {
  title: "Adding up the paths",
  hint: "hover a path or an arrow; slide ħ down",
  mount(root, opts, k) {
    const M = k.math;
    // Fresnel integrals C(x) = ∫₀ˣ cos(πt²/2) dt, S(x) = ∫₀ˣ sin(πt²/2) dt: series below 1.5, continued fraction above
    function fresnel(x) {
      const EPS = 1e-15, ax = Math.abs(x);
      let c, s;
      if (ax < 1e-150) { c = ax; s = 0; }
      else if (ax <= 1.5) {
        let sum = 0, sums = 0, sumc = ax, sign = 1, odd = true, term = ax, n = 3;
        const fact = (Math.PI / 2) * ax * ax;
        for (let j = 1; j < 200; j++) {
          term *= fact / j; sum += (sign * term) / n;
          const test = Math.abs(sum) * EPS;
          if (odd) { sign = -sign; sums = sum; sum = sumc; } else { sumc = sum; sum = sums; }
          if (term < test) break;
          odd = !odd; n += 2;
        }
        c = sumc; s = sums;
      } else {
        const pix2 = Math.PI * ax * ax;
        let br = 1, bi = -pix2, ccr = 1e300, cci = 0, den = br * br + bi * bi, dr = br / den, di = -bi / den, hr = dr, hi = di, n = -1;
        for (let j = 2; j < 400; j++) {
          n += 2; const a = -n * (n + 1); br += 4;
          const tr = a * dr + br, ti = a * di + bi; den = tr * tr + ti * ti; dr = tr / den; di = -ti / den;
          den = ccr * ccr + cci * cci; ccr = br + (a * ccr) / den; cci = bi - (a * cci) / den;
          const delr = ccr * dr - cci * di, deli = ccr * di + cci * dr, nhr = hr * delr - hi * deli; hi = hr * deli + hi * delr; hr = nhr;
          if (Math.abs(delr - 1) + Math.abs(deli) < EPS) break;
        }
        const h2r = ax * (hr + hi), h2i = ax * (hi - hr), co = Math.cos(0.5 * pix2), si = Math.sin(0.5 * pix2);
        const pr = 1 - (co * h2r - si * h2i), pi = -(co * h2i + si * h2r);
        c = 0.5 * (pr - pi); s = 0.5 * (pi + pr);
      }
      return x < 0 ? [-c, -s] : [c, s];
    }
    const m = 1, T = 1, X = 0.5;            // units: m = T = 1, endpoints x_a = −X, x_b = +X
    const NT = 56;                          // time samples per drawn path
    const ts = M.linspace(0, T, NT + 1);
    const sn = ts.map((t) => Math.sin((Math.PI * t) / T));

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.78), 250, 380);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [0, T], y: [-1, 1], xlabel: "time t", ylabel: "position x" });
    const pR = k.plot(cvR, { x: [-1, 1], y: [-1, 1], xlabel: "Re", ylabel: "Im", pad: { r: 18 } });

    const mode = k.select(ui.controls, { label: "system", value: opts.mode === "oscillator" ? "osc" : "free",
      options: [{ value: "free", label: "free particle" }, { value: "osc", label: "harmonic oscillator" }] });
    const hb = k.slider(ui.controls, { label: "$\\hbar$", min: 0.002, max: 2, log: true, value: opts.hbar || 0.02, fmt: (v) => TS.fmt(v, 2) });
    const spread = k.slider(ui.controls, { label: "spread $A$", min: 0.05, max: 1.5, step: 0.01, value: opts.spread || 0.6, fmt: (v) => v.toFixed(2) });
    const npaths = k.slider(ui.controls, { label: "paths", min: 20, max: 1000, step: 1, log: true, value: opts.n || 301, fmt: (v) => String(Math.round(v)) });
    const wT = k.slider(ui.controls, { label: "$\\omega T/\\pi$", min: 0, max: 1.6, step: 0.01, value: opts.wT != null ? opts.wT : 0.6, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);

    let hoverJ = -1;
    const S = {};                            // current state, filled by compute()

    function compute() {
      const osc = mode.value === "osc", w = osc ? (wT.value * Math.PI) / T : 0;
      const hbar = hb.value, A = spread.value, N = Math.round(npaths.value);
      const alpha = ((m * T) / 4) * ((Math.PI * Math.PI) / (T * T) - w * w);
      // classical path, regular through ωT = π:  x_cl = X sin(ω(t − T/2)) / sin(ωT/2)
      const xcl = ts.map((t) => (w > 1e-6 ? (X * Math.sin(w * (t - T / 2))) / Math.sin((w * T) / 2) : -X + (2 * X * t) / T));
      const Scl = w > 1e-6 ? m * w * X * X / Math.tan((w * T) / 2) : (2 * m * X * X) / T;
      const da = (2 * A) / N;
      const as = new Float64Array(N), ph = new Float64Array(N), zx = new Float64Array(N + 1), zy = new Float64Array(N + 1);
      let inside = 0;
      for (let j = 0; j < N; j++) {
        const a = -A + (j + 0.5) * da;
        as[j] = a; ph[j] = (alpha * a * a) / hbar;
        zx[j + 1] = zx[j] + da * Math.cos(ph[j]); zy[j + 1] = zy[j] + da * Math.sin(ph[j]);
        if (Math.abs(ph[j]) <= 1) inside++;
      }
      const caustic = Math.abs(alpha) < 1e-9;
      const ac = caustic ? Infinity : Math.sqrt(hbar / Math.abs(alpha));          // |ΔS| = ħ at a = a_c
      const exMod = caustic ? Infinity : Math.sqrt((Math.PI * hbar) / Math.abs(alpha));
      const exArg = alpha > 0 ? Math.PI / 4 : -Math.PI / 4;
      // exact integral over the window [−A, A] and over each tail [A, ∞), from the Fresnel functions
      let wx = 2 * A, wy = 0, tx = 0, ty = 0;
      if (!caustic) {
        const sg = alpha > 0 ? 1 : -1, sc0 = Math.sqrt(hbar / Math.abs(alpha)) * Math.sqrt(Math.PI / 2);
        const [C, Sf] = fresnel(A * Math.sqrt((2 * Math.abs(alpha)) / (Math.PI * hbar)));
        wx = 2 * sc0 * C; wy = 2 * sg * sc0 * Sf; tx = sc0 * (0.5 - C); ty = sg * sc0 * (0.5 - Sf);
      }
      const edgeStep = (2 * Math.abs(alpha) * A * da) / hbar;                      // phase jump between neighbours at the edge
      Object.assign(S, { osc, w, hbar, A, N, alpha, xcl, Scl, da, as, ph, zx, zy, inside, caustic, ac, exMod, exArg, edgeStep, wx, wy, tx, ty });
    }

    // cyclic colour scale built from the theme's categorical colours, in hue order
    function cyclic(c) {
      const stops = [0, 6, 4, 1, 3, 2].map((i) => c.rgb(c.series[i]));   // blue, purple, pink, orange, amber, green
      const n = stops.length;
      return (phi) => {
        let t = (phi / (2 * Math.PI)) % 1; if (t < 0) t += 1;
        const u = t * n, i = Math.floor(u) % n, f = u - Math.floor(u), p = stops[i], q = stops[(i + 1) % n];
        return `rgb(${Math.round(p[0] + (q[0] - p[0]) * f)},${Math.round(p[1] + (q[1] - p[1]) * f)},${Math.round(p[2] + (q[2] - p[2]) * f)})`;
      };
    }

    function arrow(ctx, x0, y0, x1, y1, col, width, head) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (L < 2) return;
      const ux = dx / L, uy = dy / L, hs = Math.min(head, L * 0.5);
      ctx.beginPath(); ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - hs * ux + hs * 0.45 * uy, y1 - hs * uy - hs * 0.45 * ux);
      ctx.lineTo(x1 - hs * ux - hs * 0.45 * uy, y1 - hs * uy + hs * 0.45 * ux);
      ctx.closePath(); ctx.fill();
    }

    function drawLeft(c, col) {
      const { xcl, as, ph, N, A, ac } = S;
      let lo = Infinity, hi = -Infinity;
      for (let s = 0; s <= NT; s++) { lo = Math.min(lo, xcl[s] - A * sn[s]); hi = Math.max(hi, xcl[s] + A * sn[s]); }
      const padY = 0.08 * (hi - lo);
      pL.set({ y: [lo - padY, hi + padY] }).clear().frame();
      const ctx = cvL.ctx;
      pL.clip(() => {
        // the fan, drawn from the outside in so the near-classical paths sit on top
        const stride = Math.max(1, Math.ceil(N / 400));
        const order = [];
        for (let j = 0; j < N; j += stride) order.push(j);
        order.sort((p, q) => Math.abs(as[q]) - Math.abs(as[p]));
        ctx.lineWidth = N > 200 ? 1.1 : 1.5; ctx.lineJoin = "round"; ctx.setLineDash([]);
        for (const j of order) {
          ctx.strokeStyle = col(ph[j]); ctx.globalAlpha = 0.9;
          ctx.beginPath();
          for (let s = 0; s <= NT; s++) { const X1 = pL.X(ts[s]), Y1 = pL.Y(xcl[s] + as[j] * sn[s]); if (s) ctx.lineTo(X1, Y1); else ctx.moveTo(X1, Y1); }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // the coherent tube: paths whose action is within ħ of the classical action
        const tube = Math.min(ac, A);
        ctx.beginPath();
        for (let s = 0; s <= NT; s++) ctx.lineTo(pL.X(ts[s]), pL.Y(xcl[s] + tube * sn[s]));
        for (let s = NT; s >= 0; s--) ctx.lineTo(pL.X(ts[s]), pL.Y(xcl[s] - tube * sn[s]));
        ctx.closePath(); ctx.fillStyle = c.alpha(c.flow, 0.22); ctx.fill();
        ctx.strokeStyle = c.flow; ctx.lineWidth = 1.5; ctx.stroke();
        if (hoverJ >= 0 && hoverJ < N) {
          ctx.beginPath();
          for (let s = 0; s <= NT; s++) ctx.lineTo(pL.X(ts[s]), pL.Y(xcl[s] + as[hoverJ] * sn[s]));
          ctx.strokeStyle = c.panel; ctx.lineWidth = 5; ctx.stroke();
          ctx.strokeStyle = col(ph[hoverJ]); ctx.lineWidth = 2.5; ctx.stroke();
        }
      });
      pL.line(ts, xcl, { color: c.ink, width: 2.5 });
      pL.dot(0, -X, { color: c.ink, r: 4.5, clip: false }); pL.dot(T, X, { color: c.ink, r: 4.5, clip: false });
      // phase wheel: colour = direction of the arrow in the right panel
      const R = pL.rect, cx = R.l + 28, cy = R.t + 26, rr = 15;
      for (let i = 0; i < 48; i++) {
        const a0 = (i / 48) * 2 * Math.PI, a1 = ((i + 1.15) / 48) * 2 * Math.PI;
        ctx.beginPath(); ctx.arc(cx, cy, rr, -a1, -a0); ctx.strokeStyle = col(a0 + Math.PI / 48); ctx.lineWidth = 6; ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + rr + 3, cy); ctx.strokeStyle = c.ink2; ctx.lineWidth = 1; ctx.stroke();
      pL.text(cx, cy + rr + 12, "phase", { px: true, align: "center", size: 10, color: c.muted });
    }

    function drawRight(c, col) {
      const { zx, zy, N, ph, caustic, da, wx, wy, tx, ty } = S;
      // equal-aspect window around the chain and the exact resultant
      let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
      for (let j = 0; j <= N; j++) { x0 = Math.min(x0, zx[j]); x1 = Math.max(x1, zx[j]); y0 = Math.min(y0, zy[j]); y1 = Math.max(y1, zy[j]); }
      if (!caustic) for (const [ex, ey] of [[-tx, -ty], [wx + tx, wy + ty]]) { x0 = Math.min(x0, ex); x1 = Math.max(x1, ex); y0 = Math.min(y0, ey); y1 = Math.max(y1, ey); }
      let dx = Math.max(x1 - x0, 1e-9), dy = Math.max(y1 - y0, 1e-9);
      const span = Math.max(dx, dy) * 0.1;
      x0 -= span; x1 += span; y0 -= span; y1 += span; dx = x1 - x0; dy = y1 - y0;
      pR.set({ x: [x0, x1], y: [y0, y1] });
      const R = pR.rect, sc = Math.min(R.w / dx, R.h / dy), cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2;
      pR.set({ x: [cxm - R.w / sc / 2, cxm + R.w / sc / 2], y: [cym - R.h / sc / 2, cym + R.h / sc / 2] }).clear().frame();
      const ctx = cvR.ctx;
      pR.clip(() => {
        // axes through the origin
        ctx.strokeStyle = c.muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.5; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(R.l, pR.Y(0)); ctx.lineTo(R.r, pR.Y(0)); ctx.moveTo(pR.X(0), R.t); ctx.lineTo(pR.X(0), R.b); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        // highlight under the arrows of paths within ħ of the classical action
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); let pen = false;
        for (let j = 0; j < N; j++) {
          if (Math.abs(ph[j]) <= 1) { if (!pen) { ctx.moveTo(pR.X(zx[j]), pR.Y(zy[j])); pen = true; } ctx.lineTo(pR.X(zx[j + 1]), pR.Y(zy[j + 1])); }
        }
        ctx.strokeStyle = c.alpha(c.flow, 0.28); ctx.lineWidth = 12; ctx.stroke();
        // the chain itself
        const headPx = da * sc > 7 ? Math.min(7, da * sc * 0.4) : 0;
        for (let j = 0; j < N; j++) {
          const X0 = pR.X(zx[j]), Y0 = pR.Y(zy[j]), X1 = pR.X(zx[j + 1]), Y1 = pR.Y(zy[j + 1]);
          if (headPx) arrow(ctx, X0, Y0, X1, Y1, col(ph[j]), 1.8, headPx);
          else { ctx.strokeStyle = col(ph[j]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X1, Y1); ctx.stroke(); }
        }
        // all paths (A → ∞): the chain would wind on into the two eyes, so the exact resultant runs eye to eye
        if (!caustic) {
          const ex0 = pR.X(-tx), ey0 = pR.Y(-ty), ex1 = pR.X(wx + tx), ey1 = pR.Y(wy + ty);
          ctx.setLineDash([6, 5]); arrow(ctx, ex0, ey0, ex1, ey1, c.muted, 2, 0); ctx.setLineDash([]);
          arrow(ctx, ex1 - 0.001 * (ex1 - ex0), ey1 - 0.001 * (ey1 - ey0), ex1, ey1, c.muted, 2, 9);
          for (const [qx, qy] of [[ex0, ey0], [ex1, ey1]]) { ctx.beginPath(); ctx.arc(qx, qy, 3, 0, 7); ctx.fillStyle = c.muted; ctx.fill(); }
        }
        ctx.strokeStyle = c.panel; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(pR.X(0), pR.Y(0)); ctx.lineTo(pR.X(zx[N]), pR.Y(zy[N])); ctx.stroke();
        arrow(ctx, pR.X(0), pR.Y(0), pR.X(zx[N]), pR.Y(zy[N]), c.ink, 2.5, 11);
        if (hoverJ >= 0 && hoverJ < N) {
          const X0 = pR.X(zx[hoverJ]), Y0 = pR.Y(zy[hoverJ]), X1 = pR.X(zx[hoverJ + 1]), Y1 = pR.Y(zy[hoverJ + 1]);
          ctx.beginPath(); ctx.arc((X0 + X1) / 2, (Y0 + Y1) / 2, 8, 0, 7); ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.stroke();
        }
      });
      pR.dot(0, 0, { color: c.ink, r: 3.5 });
    }

    function draw() {
      const c = k.colors(), col = cyclic(c);
      drawLeft(c, col); drawRight(c, col);
      const { N, zx, zy, exMod, exArg, caustic, ac, inside, edgeStep, osc, alpha, Scl, hbar, wx, wy } = S;
      k.key(ui.key, [
        { label: "classical path", color: c.ink },
        { label: "paths with $|S-S_{cl}|\\lt\\hbar$", color: c.alpha(c.flow, 0.45), swatch: true },
        { label: "sum over the paths shown", color: c.ink },
        ...(caustic ? [] : [{ label: "sum over all $a$ (Fresnel), eye to eye", color: c.muted, dash: true }]),
      ]);
      const mod = Math.hypot(zx[N], zy[N]), arg = (Math.atan2(zy[N], zx[N]) * 180) / Math.PI;
      ro.set("ac", "coherence width $a_c=\\sqrt{\\hbar/|\\alpha|}$:", caustic ? "∞ (caustic)" : TS.fmt(ac, 3));
      const wmod = Math.hypot(wx, wy), warg = (Math.atan2(wy, wx) * 180) / Math.PI;
      const deg = (v) => (Math.abs(v) < 0.05 ? "0.0" : (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1)) + "°";
      ro.set("mod", "$|\\Sigma|$:", `${TS.fmt(mod, 4)}; exact for this window ${TS.fmt(wmod, 4)}; all paths ${caustic ? "∞" : TS.fmt(exMod, 4)}`);
      ro.set("arg", "phase of $\\Sigma$:", `${deg(arg)}; exact for this window ${deg(warg)}; all paths ${caustic ? "undefined" : (exArg > 0 ? "+45°" : "−45°")}`);
      ro.set("in", "paths within $\\hbar$ of $S_{cl}$:", `${inside} of ${N}`);
      ro.set("scl", "$S_{cl}/\\hbar$:", (Math.abs(Scl / hbar) < 1e-9 ? "0" : TS.fmt(Scl / hbar, 4)) + " rad (removed from every arrow)");
      if (osc) ro.set("mi", "negative modes (Morse index):", alpha < -1e-9 ? "1: phase drops by 90°" : alpha > 1e-9 ? "0" : "zero mode");
      else ro.set("mi", "negative modes (Morse index):", "0");
      ro.set("warn", edgeStep > Math.PI ? "too few paths:" : "phase step at the edge:", edgeStep > Math.PI ? `neighbours differ by ${edgeStep.toFixed(1)} rad > π, the sum is aliased` : `${edgeStep.toFixed(2)} rad`);
    }

    function update() { wT.el.style.display = mode.value === "osc" ? "" : "none"; compute(); draw(); }

    // hover: left panel picks the path through the pointer, right panel picks the nearest arrow
    k.pointer(cvL, {
      hover(p) {
        const t = pL.ix(p.x), x = pL.iy(p.y);
        if (!pL.inside(p.x, p.y) || t <= 0.04 || t >= T - 0.04) { if (hoverJ !== -1) { hoverJ = -1; draw(); } return; }
        const s = Math.sin((Math.PI * t) / T);
        const w = S.w, xc = w > 1e-6 ? (X * Math.sin(w * (t - T / 2))) / Math.sin((w * T) / 2) : -X + (2 * X * t) / T;
        const a = (x - xc) / s;
        const j = Math.abs(a) > S.A + S.da ? -1 : M.clamp(Math.round((a + S.A) / S.da - 0.5), 0, S.N - 1);
        if (j !== hoverJ) { hoverJ = j; draw(); }
        showHover();
      },
      leave() { hoverJ = -1; draw(); ro.set("hov", "hovered path:", "—"); },
    });
    k.pointer(cvR, {
      hover(p) {
        if (!pR.inside(p.x, p.y)) return;
        let best = -1, bd = 400;
        for (let j = 0; j < S.N; j++) {
          const d = (pR.X((S.zx[j] + S.zx[j + 1]) / 2) - p.x) ** 2 + (pR.Y((S.zy[j] + S.zy[j + 1]) / 2) - p.y) ** 2;
          if (d < bd) { bd = d; best = j; }
        }
        if (best !== hoverJ) { hoverJ = best; draw(); }
        showHover();
      },
      leave() { hoverJ = -1; draw(); ro.set("hov", "hovered path:", "—"); },
    });
    function showHover() {
      if (hoverJ < 0) { ro.set("hov", "hovered path:", "—"); return; }
      const a = S.as[hoverJ], phi = S.ph[hoverJ];
      ro.set("hov", "hovered path:", `a = ${TS.fmt(a, 3)},  (S − S_cl)/ħ = ${TS.fmt(phi, 3)} rad`);
    }

    [mode, hb, spread, npaths, wT].forEach((ctl) => ctl.on(() => { hoverJ = -1; update(); }));
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    ro.set("hov", "hovered path:", "—");
    update();
  },
});

})();
