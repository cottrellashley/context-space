/* sim: hopf.js */
(function(){
/* The Hopf bundle S³ → S². Left: the base sphere with a ring of points. Right: the fibres over those
   points, circles in S³, shown in R³ by stereographic projection. The fibres over a circle of latitude
   sweep out a torus, and any two fibres are linked once. */
TS.sim("hopf", {
  title: "The fibres of the Hopf bundle",
  hint: "drag the right-hand picture to turn it",
  mount(root, opts, k) {
    const M = k.math, v3 = TS.v3, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    left.style.alignSelf = "center";
    const cvB = k.canvas(left, { height: (w) => M.clamp(Math.round(w * 0.62), 200, 300), drag: true });
    const cvF = k.canvas(right, { height: (w) => M.clamp(Math.round(w * 0.8), 270, 400), drag: true });
    const viewB = TS.view3({ yaw: 0.5, pitch: 0.42 }), viewF = TS.view3({ yaw: 0.5, pitch: 0.42 });
    const lat = k.slider(ui.controls, { label: "colatitude of the ring", min: 12, max: 168, step: 1, value: opts.colat || 70, fmt: (v) => v.toFixed(0) + "°" });
    const num = k.slider(ui.controls, { label: "points on the ring", min: 2, max: 24, step: 1, value: opts.n || 10, fmt: (v) => String(Math.round(v)) });
    const poles = k.check(ui.controls, { label: "show the fibres over the two poles", value: opts.poles !== false });
    const ro = k.readout(ui.readout);
    const NS = 96;
    // the fibre over the point (θ, φ) of the base, as a closed curve in R³
    const fibre = (th, ph) => {
      const pts = [];
      for (let i = 0; i <= NS; i++) {
        const ch = (2 * PI * i) / NS, c2 = Math.cos(th / 2), s2 = Math.sin(th / 2);
        const x1 = c2 * Math.cos(ph + ch), x2 = c2 * Math.sin(ph + ch), x3 = s2 * Math.cos(ch), x4 = s2 * Math.sin(ch);
        const d = 1 - x4;
        pts.push(d < 1e-4 ? null : [x1 / d, x2 / d, x3 / d]);
      }
      return pts;
    };
    const hue = (c, t) => { const s = [c.series[0], c.series[2], c.series[1]], u = (((t % 1) + 1) % 1) * 3, i = Math.floor(u) % 3; return c.mix(s[i], s[(i + 1) % 3], u - Math.floor(u)); };

    function draw() {
      const c = k.colors(), th = (lat.value * PI) / 180, n = Math.round(num.value);
      const pts = []; for (let j = 0; j < n; j++) pts.push({ th, ph: (2 * PI * j) / n, col: hue(c, j / n) });
      if (poles.value) { pts.push({ th: 0, ph: 0, col: c.ink, pole: "N" }); pts.push({ th: PI, ph: 0, col: c.muted, pole: "S" }); }

      // the base sphere
      {
        const ctx = cvB.ctx, W = cvB.width, H = cvB.height, R = Math.min(W, H) * 0.36, cx = W / 2, cy = H / 2;
        const S = (w) => { const p = viewB.to(w); return [cx + p[0] * R, cy - p[1] * R, p[2]]; };
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H); ctx.setLineDash([]); ctx.lineCap = "round";
        const ring = (z, col, wd) => { const r = Math.sqrt(1 - z * z); let prev = S([r, 0, z]); for (let i = 1; i <= 72; i++) { const a = (2 * PI * i) / 72, q = S([r * Math.cos(a), r * Math.sin(a), z]); const front = prev[2] + q[2] > 0; ctx.strokeStyle = front ? col : c.alpha(col, 0.3); ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); prev = q; } };
        ring(0, c.rule2, 1);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * PI); ctx.stroke();
        ring(Math.cos(th), c.ink2, 1.2);
        for (const p of pts.slice().sort((a, b) => S(sph(a))[2] - S(sph(b))[2])) {
          const q = S(sph(p));
          ctx.fillStyle = q[2] > 0 ? p.col : c.alpha(p.col, 0.35); ctx.beginPath(); ctx.arc(q[0], q[1], p.pole ? 4.5 : 4, 0, 2 * PI); ctx.fill();
          if (p.pole) { ctx.font = TS.font(12, { italic: true }); ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = c.ink2; ctx.fillText(p.pole, q[0] + 8, q[1] - 6); }
        }
        ctx.font = TS.font(12); ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("the base, S\u00b2", 6, 4);
      }
      // the fibres
      {
        const ctx = cvF.ctx, W = cvF.width, H = cvF.height, R = Math.min(W, H) * 0.23, cx = W / 2, cy = H / 2 + 6;
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H); ctx.setLineDash([]); ctx.lineCap = "round";
        const prims = [];
        for (const p of pts) {
          const f = fibre(p.th, p.ph).map((w) => (w ? viewF.to(w) : null));
          for (let i = 0; i < NS; i++) {
            const a = f[i], b = f[i + 1];
            if (!a || !b) continue;
            const far = Math.max(Math.hypot(a[0], a[1], a[2]), Math.hypot(b[0], b[1], b[2]));
            if (far > 6) continue;
            prims.push({ z: (a[2] + b[2]) / 2, a, b, col: p.col, al: M.clamp(1.9 - far / 2.2, 0, 1), wd: p.pole ? 2 : 2.4 });
          }
        }
        prims.sort((p, q) => p.z - q.z);
        for (const s of prims) {
          const dim = M.clamp(0.55 + 0.45 * (s.z / 2 + 0.5), 0.3, 1);
          // a thin gap in the curve behind makes the crossings readable
          ctx.lineCap = "butt"; ctx.strokeStyle = c.panel; ctx.lineWidth = s.wd + 3.5; ctx.globalAlpha = s.al;
          ctx.beginPath(); ctx.moveTo(cx + s.a[0] * R, cy - s.a[1] * R); ctx.lineTo(cx + s.b[0] * R, cy - s.b[1] * R); ctx.stroke();
          ctx.lineCap = "round"; ctx.strokeStyle = s.col; ctx.lineWidth = s.wd; ctx.globalAlpha = s.al * dim;
          ctx.beginPath(); ctx.moveTo(cx + s.a[0] * R, cy - s.a[1] * R); ctx.lineTo(cx + s.b[0] * R, cy - s.b[1] * R); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.font = TS.font(12); ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("their fibres in S\u00b3, flattened into space", 6, 4);
      }
      ro.set("f", "fibres drawn:", String(pts.length));
      ro.set("t", "the fibres over the ring lie on", "a torus");
      ro.set("l", "linking number of any two fibres =", "1");
    }
    function sph(p) { return [Math.sin(p.th) * Math.cos(p.ph), Math.sin(p.th) * Math.sin(p.ph), Math.cos(p.th)]; }
    viewF.attach(k, cvF, draw);
    // dragging up and down on the base moves the ring
    k.pointer(cvB, { down: setLat, move: setLat });
    function setLat(p) { const H = cvB.height, R = Math.min(cvB.width, H) * 0.36; const y = M.clamp((H / 2 - p.y) / (R * Math.cos(viewB.pitch)), -0.98, 0.98); lat.set(Math.round(M.clamp((Math.acos(y) * 180) / PI, 12, 168))); }
    lat.on(draw); num.on(draw); poles.on(draw);
    cvB.onResize = draw; cvF.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
