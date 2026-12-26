/* sim: hairy.js */
(function(){
/* Tangent vector fields on the sphere. Each has zeros, and the indices of the zeros add up to 2,
   the Euler characteristic: there is no nowhere-vanishing field, so the tangent bundle of S² is not trivial. */
TS.sim("hairy", {
  title: "Combing the sphere",
  hint: "drag the sphere to turn it",
  mount(root, opts, k) {
    const M = k.math, v3 = TS.v3, PI = Math.PI;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.6), 280, 420), drag: true });
    const view = TS.view3({ yaw: 0.6, pitch: 0.85 });
    const A = [0, 0, 1];
    const FIELDS = {
      spin: { label: "rotation about an axis", f: (n) => v3.cross(A, n), zeros: [{ at: [0, 0, 1], i: 1 }, { at: [0, 0, -1], i: 1 }], note: "two zeros of index +1, at the poles of the axis" },
      flow: { label: "flow from pole to pole", f: (n) => v3.sub(A, v3.mul(n, n[2])), zeros: [{ at: [0, 0, 1], i: 1 }, { at: [0, 0, -1], i: 1 }], note: "a source and a sink, each of index +1" },
      dipole: { label: "a single zero", f: (n) => [(1 - n[2]) - n[0] * n[0], -n[0] * n[1], n[0] * (1 - n[2])], zeros: [{ at: [0, 0, 1], i: 2 }], note: "one zero of index +2: the field turns twice round it" },
    };
    const sel = k.select(ui.controls, { label: "vector field", options: Object.keys(FIELDS).map((v) => ({ value: v, label: FIELDS[v].label })), value: opts.field || "spin" });
    const ro = k.readout(ui.readout);
    // an even spread of sample points
    const PTS = []; const NP = 420, GA = PI * (3 - Math.sqrt(5));
    for (let i = 0; i < NP; i++) { const z = 1 - (2 * (i + 0.5)) / NP, r = Math.sqrt(1 - z * z); PTS.push([r * Math.cos(i * GA), r * Math.sin(i * GA), z]); }

    function draw() {
      const c = k.colors(), ctx = cv.ctx, W = cv.width, H = cv.height, F = FIELDS[sel.value];
      const R = Math.min(W, H) * 0.4, cx = W / 2, cy = H / 2;
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      ctx.setLineDash([]); ctx.lineCap = "round";
      ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * PI); ctx.stroke();
      // the axis through the poles, for orientation
      ctx.strokeStyle = c.muted; ctx.lineWidth = 1;
      for (const sg of [1, -1]) {
        const a0 = view.to([0, 0, sg]), a1 = view.to([0, 0, sg * 1.2]);
        if (a0[2] < 0 && Math.hypot(a1[0], a1[1]) < 1) continue;   // the far end is behind the sphere
        ctx.beginPath(); ctx.moveTo(cx + a0[0] * R, cy - a0[1] * R); ctx.lineTo(cx + a1[0] * R, cy - a1[1] * R); ctx.stroke();
      }
      const L = 0.085;
      for (const n of PTS) {
        const p = view.to(n);
        if (p[2] < 0.02) continue;
        const f = F.f(n), m = v3.len(f);
        if (m < 0.03) continue;
        const s = L * Math.min(1, m / 0.75) + 0.012, u = v3.mul(f, 1 / m);
        const a = view.to(v3.sub(n, v3.mul(u, s))), b = view.to(v3.add(n, v3.mul(u, s)));
        const x0 = cx + a[0] * R, y0 = cy - a[1] * R, x1 = cx + b[0] * R, y1 = cy - b[1] * R;
        const ang = Math.atan2(y1 - y0, x1 - x0), hd = Math.min(5, Math.hypot(x1 - x0, y1 - y0) * 0.5);
        ctx.strokeStyle = c.alpha(c.ink, 0.35 + 0.65 * p[2]); ctx.lineWidth = 1.15;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.moveTo(x1 - hd * Math.cos(ang - 0.5), y1 - hd * Math.sin(ang - 0.5)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - hd * Math.cos(ang + 0.5), y1 - hd * Math.sin(ang + 0.5));
        ctx.stroke();
      }
      let total = 0;
      for (const z of F.zeros) {
        total += z.i;
        const p = view.to(z.at), X = cx + p[0] * R, Y = cy - p[1] * R;
        if (p[2] < 0) { ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(X, Y, 5, 0, 2 * PI); ctx.stroke(); ctx.setLineDash([]); continue; }
        ctx.fillStyle = c.series[1]; ctx.beginPath(); ctx.arc(X, Y, 5.5, 0, 2 * PI); ctx.fill();
        ctx.font = TS.font(13); ctx.textAlign = "left"; ctx.textBaseline = "middle";
        ctx.lineWidth = 4; ctx.strokeStyle = c.panel; ctx.strokeText("+" + z.i, X + 9, Y - 9); ctx.fillText("+" + z.i, X + 9, Y - 9);
      }
      ro.set("z", "zeros:", F.note);
      ro.set("t", "sum of the indices =", String(total));
    }
    view.attach(k, cv, draw);
    k.key(ui.key, [{ label: "a zero of the field, with its index", color: k.colors().series[1] }]);
    sel.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
