/* sim: winding.js */
(function(){
/* Winding. Mode "field": a complex field ψ on a circle (a periodic Catmull–Rom spline through 8 draggable values).
   Its winding number w = (1/2π)∮ d arg ψ is an integer, unchanged by any deformation that keeps ψ ≠ 0.
   Mode "ring": a particle on a ring with a θ-term, H = (p − θ/2π)²/2I + V0(1 − cos φ), ħ = I = 1.
   For V0 = 0 the levels are E_n(θ) = (n − θ/2π)²/2; for V0 > 0 the bands come from diagonalising H in the
   basis e^{inφ} (tridiagonal, n = −14…14). The Euclidean partition function decomposes into winding sectors,
   Z(θ) = Σ_W e^{iθW} Z_W, and Z_W is recovered from the bands by a Fourier transform in θ. */
TS.sim("winding", {
  title: "Winding numbers and the θ-vacuum",
  hint: "drag the handles",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * PI;
    let mode = opts.mode === "ring" ? "ring" : "field";
    const fs = (v, d) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; };
    const font = (px, w = 400) => `${w} ${px}px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;

    const ui = k.card({ cols: true });
    const hintEl = ui.head.querySelector(".sim-hint");
    const colA = k.h("div"), colB = k.h("div"), colC = k.h("div"), colD = k.h("div");
    ui.stage.append(colA, colB, colC, colD);
    const HT = (w) => M.clamp(Math.round(w * 0.82), 260, 420);
    const cvA = k.canvas(colA, { height: HT, drag: true }), cvB = k.canvas(colB, { height: HT, drag: true });
    const cvC = k.canvas(colC, { height: HT }), cvD = k.canvas(colD, { height: HT });

    const modeSel = k.select(ui.controls, { label: "picture", value: mode, options: [{ value: "field", label: "maps S¹ → S¹" }, { value: "ring", label: "θ-vacuum: particle on a ring" }] });
    const presetBox = k.h("div", { class: "ctl" });
    ui.controls.appendChild(presetBox);
    presetBox.append(k.h("label", { text: "start from w =" }));
    const ro = k.readout(ui.readout);

    /* =================== mode 1: a field on a circle =================== */
    const NC = 8, XK = Array.from({ length: NC }, (_, i) => (TAU * i) / NC);
    let Z = [];
    function preset(w) {
      Z = XK.map((x) => {
        const r = 1 + 0.22 * Math.cos(2 * x + 0.6), a = w * x + 0.35 * Math.sin(3 * x + 0.4) + (w === 0 ? 0.9 : 0.2);
        return [r * Math.cos(a), r * Math.sin(a)];
      });
    }
    preset(opts.w != null ? +opts.w : 1);
    for (const w of [-1, 0, 1, 2]) k.button(presetBox, w < 0 ? "−" + -w : String(w), () => { preset(w); drawField(); }, { id: `w${w}` });

    function psi(x) { // periodic Catmull–Rom through Z at XK
      const u = (((x / TAU) % 1) + 1) % 1 * NC, i = Math.floor(u), t = u - i;
      const P0 = Z[(i - 1 + NC) % NC], P1 = Z[i % NC], P2 = Z[(i + 1) % NC], P3 = Z[(i + 2) % NC];
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
      return [f(P0[0], P1[0], P2[0], P3[0]), f(P0[1], P1[1], P2[1], P3[1])];
    }
    const NS = 960;
    function analyseField() {
      let tot = 0, minAbs = Infinity, xMin = 0, prev = psi(0);
      for (let i = 1; i <= NS; i++) {
        const x = (TAU * i) / NS, q = psi(x);
        let d = Math.atan2(q[1], q[0]) - Math.atan2(prev[1], prev[0]);
        if (d > PI) d -= TAU; if (d < -PI) d += TAU;
        tot += d; prev = q;
        const m = Math.hypot(q[0], q[1]); if (m < minAbs) { minAbs = m; xMin = x; }
      }
      return { w: tot / TAU, minAbs, xMin };
    }
    let hoverX = null, dragI = -1;
    const GA = { cx: 0, cy: 0, R: 1, s: 1 }, GB = { cx: 0, cy: 0, s: 1 };
    const BOXB = 2.0;
    function drawField() {
      if (mode !== "field") return;
      const c = k.colors(), an = analyseField();
      // left: the field on the base circle
      {
        const ctx = cvA.ctx, W = cvA.width, H = cvA.height, m = Math.min(W, H);
        GA.cx = W / 2; GA.cy = H / 2; GA.R = 0.29 * m; GA.s = 0.12 * m;
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = c.ink2; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(GA.cx, GA.cy, GA.R, 0, TAU); ctx.stroke();
        const arrow = (bx, by, vx, vy, col, wid, head) => {
          const L = Math.hypot(vx, vy), cap = 0.2 * m, sc = L > cap ? cap / L : 1, ex = bx + vx * sc, ey = by + vy * sc, l = L * sc;
          ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = wid; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
          if (l > 5) { const ux = (ex - bx) / l, uy = (ey - by) / l, h = Math.min(head, l * 0.5); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - ux * h - uy * h * 0.5, ey - uy * h + ux * h * 0.5); ctx.lineTo(ex - ux * h + uy * h * 0.5, ey - uy * h - ux * h * 0.5); ctx.closePath(); ctx.fill(); }
        };
        for (let j = 0; j < 48; j++) {
          const x = (TAU * j) / 48, q = psi(x), bx = GA.cx + GA.R * Math.cos(x), by = GA.cy - GA.R * Math.sin(x);
          arrow(bx, by, q[0] * GA.s, -q[1] * GA.s, c.alpha(c.series[0], 0.75), 1.6, 7);
        }
        Z.forEach((z, i) => {
          const x = XK[i], bx = GA.cx + GA.R * Math.cos(x), by = GA.cy - GA.R * Math.sin(x);
          arrow(bx, by, z[0] * GA.s, -z[1] * GA.s, c.accent, 2.6, 10);
          const L = Math.hypot(z[0], z[1]) * GA.s, cap = 0.2 * m, sc = L > cap ? cap / L : 1;
          const tx = bx + z[0] * GA.s * sc, ty = by - z[1] * GA.s * sc;
          ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(tx, ty, 6, 0, TAU); ctx.fill();
          ctx.strokeStyle = c.accent; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, TAU); ctx.stroke();
        });
        if (an.minAbs < 0.12) { // where the field (nearly) vanishes
          const bx = GA.cx + GA.R * Math.cos(an.xMin), by = GA.cy - GA.R * Math.sin(an.xMin);
          ctx.strokeStyle = c.mark; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by, 10, 0, TAU); ctx.stroke();
        }
        if (hoverX != null) {
          const bx = GA.cx + GA.R * Math.cos(hoverX), by = GA.cy - GA.R * Math.sin(hoverX), q = psi(hoverX);
          arrow(bx, by, q[0] * GA.s, -q[1] * GA.s, c.flow, 3, 11);
          ctx.fillStyle = c.flow; ctx.beginPath(); ctx.arc(bx, by, 4, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = c.ink2; ctx.font = font(12); ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("base circle", GA.cx, GA.cy - 8); ctx.fillText("x ↦ ψ(x)", GA.cx, GA.cy + 10);
      }
      // right: the image curve in the plane
      {
        const ctx = cvB.ctx, W = cvB.width, H = cvB.height;
        GB.cx = W / 2; GB.cy = H / 2; GB.s = (Math.min(W, H) - 20) / (2 * BOXB);
        const X = (u) => GB.cx + GB.s * u, Y = (v) => GB.cy - GB.s * v;
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = c.rule; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(X(-BOXB), Y(0)); ctx.lineTo(X(BOXB), Y(0)); ctx.moveTo(X(0), Y(-BOXB)); ctx.lineTo(X(0), Y(BOXB)); ctx.stroke();
        ctx.beginPath(); ctx.arc(GB.cx, GB.cy, GB.s, 0, TAU); ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = c.accent; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.beginPath();
        for (let i = 0; i <= NS; i += 2) { const q = psi((TAU * i) / NS); if (i === 0) ctx.moveTo(X(q[0]), Y(q[1])); else ctx.lineTo(X(q[0]), Y(q[1])); }
        ctx.closePath(); ctx.stroke();
        for (let j = 0; j < 4; j++) { // orientation arrows along the curve
          const x = (TAU * (j + 0.5)) / 4, a = psi(x), b = psi(x + 0.02);
          let dx = X(b[0]) - X(a[0]), dy = Y(b[1]) - Y(a[1]); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
          const px = X(a[0]), py = Y(a[1]);
          ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(px + dx * 8, py + dy * 8); ctx.lineTo(px - dx * 4 - dy * 5, py - dy * 4 + dx * 5); ctx.lineTo(px - dx * 4 + dy * 5, py - dy * 4 - dx * 5); ctx.closePath(); ctx.fill();
        }
        Z.forEach((z, i) => {
          ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(X(z[0]), Y(z[1]), 7.5, 0, TAU); ctx.fill();
          ctx.strokeStyle = c.accent; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(X(z[0]), Y(z[1]), 5.5, 0, TAU); ctx.stroke();
          if (i === dragI) { ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(X(z[0]), Y(z[1]), 3, 0, TAU); ctx.fill(); }
        });
        if (hoverX != null) { const q = psi(hoverX); ctx.fillStyle = c.flow; ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), 5, 0, TAU); ctx.fill(); }
        // the forbidden point
        ctx.strokeStyle = c.mark; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(X(0) - 6, Y(0) - 6); ctx.lineTo(X(0) + 6, Y(0) + 6); ctx.moveTo(X(0) - 6, Y(0) + 6); ctx.lineTo(X(0) + 6, Y(0) - 6); ctx.stroke();
        ctx.font = font(11); ctx.fillStyle = c.mark; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText("ψ = 0", X(0) + 8, Y(0) + 6);
        const w = Math.round(an.w);
        ctx.font = font(15, 600); ctx.fillStyle = c.ink; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText(`w = ${w > 0 ? "+" : w < 0 ? "−" : ""}${Math.abs(w)}`, 10, 10);
        ctx.font = font(11); ctx.fillStyle = c.ink2; ctx.fillText("image of the circle in ℂ", 10, 30);
      }
      ro.set("w", "winding number $w=\\frac{1}{2\\pi}\\oint \\dd\\arg\\psi$ =", fs(an.w, 4));
      ro.set("m", "smallest $|\\psi|$ on the circle =", an.minAbs.toFixed(3));
    }
    const nearHandleB = (p) => { let best = -1, bd = 16; Z.forEach((z, i) => { const d = Math.hypot(GB.cx + GB.s * z[0] - p.x, GB.cy - GB.s * z[1] - p.y); if (d < bd) { bd = d; best = i; } }); return best; };
    const tipA = (i) => { const z = Z[i], m = Math.min(cvA.width, cvA.height), L = Math.hypot(z[0], z[1]) * GA.s, cap = 0.2 * m, sc = L > cap ? cap / L : 1, x = XK[i]; return [GA.cx + GA.R * Math.cos(x) + z[0] * GA.s * sc, GA.cy - GA.R * Math.sin(x) - z[1] * GA.s * sc]; };
    const nearHandleA = (p) => { let best = -1, bd = 16; Z.forEach((_, i) => { const t = tipA(i), d = Math.hypot(t[0] - p.x, t[1] - p.y); if (d < bd) { bd = d; best = i; } }); return best; };
    let dragFrom = null;
    k.pointer(cvB, {
      down(p) { dragI = nearHandleB(p); dragFrom = "B"; drawField(); },
      move(p) { if (dragI < 0) return; Z[dragI] = [M.clamp((p.x - GB.cx) / GB.s, -BOXB, BOXB), M.clamp((GB.cy - p.y) / GB.s, -BOXB, BOXB)]; drawField(); },
      up() { dragI = -1; drawField(); },
      hover(p) { cvB.canvas.style.cursor = nearHandleB(p) >= 0 ? "grab" : ""; },
    });
    k.pointer(cvA, {
      down(p) { dragI = nearHandleA(p); dragFrom = "A"; drawField(); },
      move(p) {
        if (dragI < 0) return;
        const x = XK[dragI], bx = GA.cx + GA.R * Math.cos(x), by = GA.cy - GA.R * Math.sin(x);
        Z[dragI] = [M.clamp((p.x - bx) / GA.s, -BOXB, BOXB), M.clamp((by - p.y) / GA.s, -BOXB, BOXB)]; drawField();
      },
      up() { dragI = -1; drawField(); },
      hover(p) {
        cvA.canvas.style.cursor = nearHandleA(p) >= 0 ? "grab" : "";
        const dx = p.x - GA.cx, dy = GA.cy - p.y, r = Math.hypot(dx, dy);
        hoverX = Math.abs(r - GA.R) < 0.35 * GA.R ? ((Math.atan2(dy, dx) % TAU) + TAU) % TAU : null; drawField();
      },
      leave() { hoverX = null; drawField(); },
    });

    /* =================== mode 2: particle on a ring =================== */
    const KMAX = 14, BETA = 30, NT = 128, NB = 6;
    const V0s = k.slider(ui.controls, { label: "potential $V_0$", min: 0, max: 2, step: 0.01, value: opts.V0 != null ? +opts.V0 : 0, fmt: (v) => v.toFixed(2) });
    const thS = k.slider(ui.controls, { label: "$\\theta/\\pi$", min: -2, max: 2, step: 0.01, value: opts.theta != null ? +opts.theta : 0.6, fmt: (v) => fs(v, 2) });
    function bandsAt(theta, V0) {
      const d = [], e = [];
      for (let n = -KMAX; n <= KMAX; n++) { d.push(0.5 * (n - theta / TAU) ** 2 + V0); if (n < KMAX) e.push(-V0 / 2); }
      if (V0 === 0) return d.slice().sort((a, b) => a - b).slice(0, NB);
      return M.tridiagEigen(d, e, NB).values;
    }
    let BT = null; // bands on θ ∈ [0, 2π), NT points
    function analyseRing() {
      const V0 = V0s.value, E = [];
      for (let j = 0; j < NT; j++) E.push(bandsAt((TAU * j) / NT, V0));
      const e0 = E[0][0], Zt = E.map((row) => row.reduce((s, x) => s + Math.exp(-BETA * (x - e0)), 0));
      const sectors = [];
      for (let W = 0; W <= 4; W++) { let s = 0; for (let j = 0; j < NT; j++) s += Zt[j] * Math.cos((TAU * j * W) / NT); sectors.push(s / NT); }
      const z0 = sectors[0];
      BT = { V0, E, sect: sectors.map((s) => s / z0) };
    }
    const bandAt = (theta, b) => { // periodic interpolation of band b
      const u = ((((theta / TAU) % 1) + 1) % 1) * NT, i = Math.floor(u), t = u - i;
      return BT.E[i % NT][b] * (1 - t) + BT.E[(i + 1) % NT][b] * t;
    };
    const PC = k.plot(cvC, { x: [-1.25, 1.25], y: [0, 2.6], xlabel: "θ/2π", ylabel: "energy  E·I/ħ²" });
    const PD = k.plot(cvD, { x: [-4.6, 4.6], y: [-0.45, 1.08], xlabel: "winding sector W", ylabel: "weight of sector W  (relative to W = 0)", xticks: [-4, -3, -2, -1, 0, 1, 2, 3, 4] });
    function drawRing() {
      if (mode !== "ring") return;
      const c = k.colors(), V0 = V0s.value, th = thS.value * PI, tx = th / TAU;
      if (!BT || BT.V0 !== V0) analyseRing();
      PC.clear().frame();
      const par = (n) => (x) => 0.5 * (n - x) ** 2;
      for (let n = -2; n <= 2; n++) PC.fn(par(n), { color: c.series[(n + 4) % 8], width: V0 > 0 ? 1.2 : 2, dash: V0 > 0 ? [4, 4] : [], alpha: V0 > 0 ? 0.55 : 0.9 });
      if (V0 > 0) for (let b = 1; b < 4; b++) PC.fn((x) => bandAt(x * TAU, b), { color: c.ink2, width: 1.6, alpha: 0.8 });
      PC.fn((x) => bandAt(x * TAU, 0), { color: c.ink, width: 3.2 });
      if (V0 === 0) for (let n = -1; n <= 1; n++) PC.text(n, 0, `n = ${n < 0 ? "−" + -n : n}`, { color: c.ink2, size: 11, align: "center", dy: -12 });
      PC.vline(tx, { color: c.flow, width: 1.5, dash: [5, 4] });
      PC.dot(tx, bandAt(th, 0), { color: c.ink, r: 5 });
      // right: winding sectors of the Euclidean path integral
      PD.clear().frame();
      PD.hline(0, { color: c.muted });
      const ctx = cvD.ctx;
      for (let W = -4; W <= 4; W++) {
        const zw = BT.sect[Math.abs(W)], ph = Math.cos(th * W) * zw, x0 = PD.X(W - 0.32), x1 = PD.X(W + 0.32);
        ctx.save();
        ctx.fillStyle = c.alpha(c.series[0], 0.18); ctx.fillRect(x0, PD.Y(zw), x1 - x0, PD.Y(0) - PD.Y(zw));
        ctx.strokeStyle = c.alpha(c.series[0], 0.7); ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, PD.Y(zw) + 0.5, x1 - x0 - 1, PD.Y(0) - PD.Y(zw));
        const y0 = PD.Y(0), y1 = PD.Y(ph), xa = PD.X(W - 0.16), xb = PD.X(W + 0.16);
        ctx.fillStyle = ph >= 0 ? c.series[0] : c.series[1]; ctx.fillRect(xa, Math.min(y0, y1), xb - xa, Math.abs(y1 - y0));
        ctx.restore();
      }
      const sumZ = BT.sect.reduce((s, z, W) => s + (W === 0 ? z : 2 * z * Math.cos(th * W)), 0) / BT.sect.reduce((s, z, W) => s + (W === 0 ? z : 2 * z), 0);
      // readouts
      const e0 = bandAt(th, 0), w = bandAt(PI, 0) - bandAt(0, 0);
      ro.set("e0", "ground state $E_0(\\theta)$ =", e0.toFixed(4));
      ro.set("bw", "$E_0(\\pi)-E_0(0)$ =", TS.fmt(w, 4));
      if (V0 > 0) {
        const q = 4 * V0, inst = 4 * Math.sqrt(2 / PI) * Math.pow(q, 0.75) * Math.exp(-4 * Math.sqrt(q));
        ro.set("in", "dilute instanton gas, $\\frac{4}{I}\\sqrt{2/\\pi}\\,q^{3/4}e^{-S_0}$ =", `${TS.fmt(inst, 4)}  (S₀ = ${(8 * Math.sqrt(V0)).toFixed(2)})`);
        ro.set("gp", "gap at $\\theta=\\pi$ =", bandAt(PI, 1) - bandAt(PI, 0) > 1e-9 ? (bandAt(PI, 1) - bandAt(PI, 0)).toFixed(4) : "0");
      } else {
        ro.set("in", "at $V_0=0$: $\\tfrac12(\\tfrac12)^2$ =", "0.1250  (exact)");
        ro.set("gp", "gap at $\\theta=\\pi$ =", "0  (level crossing)");
      }
      ro.set("z1", "tunnelling sector $Z_1/Z_0$ =", TS.fmt(BT.sect[1], 3));
      ro.set("zt", "$Z(\\theta)/Z(0)=\\sum_W\\cos(\\theta W)Z_W/\\sum_W Z_W$ =", sumZ.toFixed(4));
    }

    function keysFor() {
      const c = k.colors();
      if (mode === "field") k.key(ui.key, [
        { label: "field $\\psi(x)$ on the circle", color: c.series[0] },
        { label: "control values (drag them)", color: c.accent },
        { label: "point under the cursor", color: c.flow },
        { label: "$\\psi=0$, where winding can change", color: c.mark },
      ]);
      else k.key(ui.key, [
        { label: "levels $E_n(\\theta)=\\tfrac12(n-\\theta/2\\pi)^2$, one colour per $n$", color: c.series[4] },
        { label: "ground state $E_0(\\theta)$", color: c.ink },
        ...(V0s.value > 0 ? [{ label: "higher bands", color: c.ink2 }] : []),
        { label: "sector weight $Z_W/Z_0$ ($\\beta=30$)", color: c.alpha(c.series[0], 0.35), swatch: true },
        { label: "weight × $\\cos\\theta W\\gt 0$", color: c.series[0], swatch: true },
        { label: "weight × $\\cos\\theta W\\lt 0$", color: c.series[1], swatch: true },
      ]);
    }
    function sync() {
      const f = mode === "field";
      colA.style.display = colB.style.display = f ? "" : "none";
      colC.style.display = colD.style.display = f ? "none" : "";
      presetBox.style.display = f ? "" : "none";
      V0s.el.style.display = thS.el.style.display = f ? "none" : "";
      hintEl.textContent = f ? "drag the blue handles in either picture" : "move θ; switch on the periodic potential";
      ro.clear(); keysFor();
      if (f) drawField(); else drawRing();
    }
    modeSel.on((v) => { mode = v; sync(); });
    V0s.on(() => { keysFor(); drawRing(); }); thS.on(drawRing);
    cvA.onResize = drawField; cvB.onResize = drawField; cvC.onResize = drawRing; cvD.onResize = drawRing;
    k.onTheme(() => { keysFor(); if (mode === "field") drawField(); else drawRing(); });
    sync();
  },
});

})();
