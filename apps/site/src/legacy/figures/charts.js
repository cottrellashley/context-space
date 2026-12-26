/* sim: charts.js */
(function(){
/* The circle and its two stereographic charts. Each chart sends a point of the circle to a number on the
   horizontal line; on the overlap the two numbers are reciprocal, which is the transition function. */
TS.sim("charts", {
  title: "Two charts on a circle",
  hint: "drag the point round the circle",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    left.style.alignSelf = "center";
    const cvL = k.canvas(left, { height: (w) => Math.round(M.clamp(w / 6.6, 44, 80) * 2 + 92), drag: true });
    const cvR = k.canvas(right, { height: (w) => M.clamp(Math.round(w * 0.66), 230, 320) });
    const pR = k.plot(cvR, { x: [-4, 4], y: [-4, 4], xlabel: TS.subs("x_N, the coordinate in the north chart"), ylabel: TS.subs("x_S, in the south chart") });
    const ang = k.slider(ui.controls, { label: "position on the circle", min: -179, max: 180, step: 1, value: opts.angle == null ? 35 : opts.angle, fmt: (v) => v.toFixed(0) + "°" });
    const ro = k.readout(ui.readout);
    let geom = { r: 60, cx: 100, cy: 100 };

    function draw() {
      const c = k.colors(), ctx = cvL.ctx, W = cvL.width, Hh = cvL.height;
      const th = (ang.value * Math.PI) / 180, X = Math.cos(th), Y = Math.sin(th);
      const xN = X / (1 - Y), xS = X / (1 + Y);
      const r = M.clamp(W / 6.6, 44, 80), cx = W / 2, cy = Hh / 2;
      geom = { r, cx, cy };
      const px = (x, y) => [cx + x * r, cy - y * r];
      const colN = c.series[0], colS = c.series[1];
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, Hh);
      ctx.setLineDash([]);
      // the line that both charts map onto
      ctx.strokeStyle = c.rule2; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();
      ctx.fillStyle = c.muted; ctx.font = TS.font(11); ctx.textAlign = "center"; ctx.textBaseline = "top";
      for (let t = -6; t <= 6; t++) { const [tx] = px(t, 0); if (tx < 6 || tx > W - 6) continue; ctx.beginPath(); ctx.moveTo(tx, cy - 3); ctx.lineTo(tx, cy + 3); ctx.stroke(); if (t && Math.abs(t) !== 1) ctx.fillText(String(t).replace("-", "\u2212"), tx, cy + 6); }
      // the circle
      ctx.strokeStyle = c.ink; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.stroke();
      // a chart: the straight line from a pole through the point, down to the horizontal line
      const project = (pole, x, col, name) => {
        const [ax, ay] = px(0, pole), [bx, by] = px(X, Y);
        const far = Math.abs(x) > 60 || !isFinite(x);
        let ex, ey;
        if (far) { const L = Math.hypot(bx - ax, by - ay) || 1; ex = ax + ((bx - ax) / L) * (W + Hh); ey = ay + ((by - ay) / L) * (W + Hh); }
        else { [ex, ey] = px(x, 0); }
        ctx.strokeStyle = col; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
        if (!far) {
          const inside = ex > 8 && ex < W - 8;
          ctx.fillStyle = col;
          if (inside) { ctx.beginPath(); ctx.arc(ex, ey, 4.5, 0, 2 * Math.PI); ctx.fill(); }
          ctx.font = TS.font(12, { italic: true }); ctx.textAlign = "center"; ctx.textBaseline = pole > 0 ? "top" : "bottom";
          const lx = M.clamp(ex, 16, W - 16);
          ctx.fillText(TS.subs(name) + (inside ? "" : x > 0 ? " \u2192" : " \u2190"), lx, pole > 0 ? cy + 20 : cy - 20);
        }
      };
      if (Math.abs(1 - Y) > 1e-9) project(1, xN, colN, "x_N");
      if (Math.abs(1 + Y) > 1e-9) project(-1, xS, colS, "x_S");
      // poles and the point
      const dot = (x, y, col, rr) => { const [qx, qy] = px(x, y); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(qx, qy, rr, 0, 2 * Math.PI); ctx.fill(); };
      dot(0, 1, colN, 4); dot(0, -1, colS, 4);
      ctx.font = TS.font(12, { italic: true }); ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillStyle = colN; ctx.fillText("N", px(0, 1)[0] + 8, px(0, 1)[1] - 9);
      ctx.fillStyle = colS; ctx.fillText("S", px(0, -1)[0] + 8, px(0, -1)[1] + 10);
      dot(X, Y, c.ink, 6);
      ctx.fillStyle = c.ink; ctx.textAlign = X >= 0 ? "left" : "right";
      ctx.fillText("p", px(X, Y)[0] + (X >= 0 ? 10 : -10), px(X, Y)[1] - (Y >= 0 ? 10 : -10));

      // the transition function between the two charts
      pR.clear().frame();
      const xs1 = M.linspace(-4, -0.25, 80), xs2 = M.linspace(0.25, 4, 80);
      pR.line(xs1, xs1.map((x) => 1 / x), { color: c.ink, width: 2 });
      pR.line(xs2, xs2.map((x) => 1 / x), { color: c.ink, width: 2 });
      if (isFinite(xN) && isFinite(xS) && Math.abs(xN) <= 4 && Math.abs(xS) <= 4) {
        pR.vline(xN, { color: colN, dash: [3, 3] }); pR.hline(xS, { color: colS, dash: [3, 3] });
        pR.dot(xN, xS, { color: c.ink, r: 5 });
      }
      pR.text(2.2, 2.6, TS.subs("x_S = 1 / x_N"), { color: c.ink, size: 12, align: "center" });

      const f = (v) => (isFinite(v) && Math.abs(v) < 1e4 ? v.toFixed(3).replace("-", "\u2212") : "not defined");
      ro.set("n", "north chart: $x_N$ =", Math.abs(1 - Y) < 1e-9 ? "not defined at N" : f(xN));
      ro.set("s", "south chart: $x_S$ =", Math.abs(1 + Y) < 1e-9 ? "not defined at S" : f(xS));
      ro.set("p", "$x_N\\,x_S$ =", Math.abs(1 - Y) < 1e-9 || Math.abs(1 + Y) < 1e-9 ? "outside the overlap" : (xN * xS).toFixed(3));
    }
    const grab = (p) => { const a = (Math.atan2(geom.cy - p.y, p.x - geom.cx) * 180) / Math.PI; ang.set(Math.round(a) === -180 ? 180 : Math.round(a)); };
    k.pointer(cvL, { down: grab, move: grab });
    k.key(ui.key, [
      { label: "chart from the north pole, defined on the circle minus N", color: k.colors().series[0] },
      { label: "chart from the south pole, defined on the circle minus S", color: k.colors().series[1] },
    ]);
    ang.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
