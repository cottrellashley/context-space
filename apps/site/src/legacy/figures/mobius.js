/* sim: mobius.js */
(function(){
/* A line bundle over the circle, drawn as a band with k half-twists. The fibre over each point of the
   circle is a segment; carrying a frame once round brings it back multiplied by (−1)^k, the transition
   function across the seam. For odd k every continuous section has a zero. */
TS.sim("mobius", {
  title: "A band over the circle, and a section of it",
  hint: "drag the band to turn it",
  mount(root, opts, k) {
    const M = k.math, v3 = TS.v3, PI = Math.PI;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.56), 270, 410), drag: true });
    const view = TS.view3({ yaw: 0.5, pitch: 0.62 });
    const tw = k.slider(ui.controls, { label: "half-twists", min: 0, max: 3, step: 1, value: opts.twists == null ? 1 : opts.twists, fmt: (v) => String(Math.round(v)) });
    const sel = k.select(ui.controls, { label: "section", options: [{ value: "side", label: "keep to one side of the zero section" }, { value: "cross", label: "let it cross the zero section" }], value: opts.section || "side" });
    const ro = k.readout(ui.readout);
    const Hh = 0.42, S0 = 0.27, N = 120;
    const centre = (t) => [Math.cos(t), Math.sin(t), 0];
    const fibre = (t, kk) => { const a = (kk * t) / 2; return [Math.sin(a) * Math.cos(t), Math.sin(a) * Math.sin(t), Math.cos(a)]; };
    const at = (t, s, kk) => v3.add(centre(t), v3.mul(fibre(t, kk), s));

    function draw() {
      const c = k.colors(), ctx = cv.ctx, W = cv.width, H = cv.height, kk = Math.round(tw.value);
      const R = Math.min(W * 0.3, H * 0.36), cx = W / 2, cy = H / 2;
      const S = (w) => { const p = view.to(w); return [cx + p[0] * R, cy - p[1] * R, p[2]]; };
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
      const prims = [];
      const line = (a, b, col, wd, bias) => prims.push({ z: (a[2] + b[2]) / 2 + (bias || 0.02), f: () => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } });
      const sec = sel.value === "cross" ? (t) => S0 * Math.cos((kk * t) / 2) : () => S0;
      const NJ = 6, edge = (j) => -Hh + (2 * Hh * j) / NJ;
      const seg = (u, v, col, wd) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); ctx.stroke(); };
      for (let i = 0; i < N; i++) {
        const t0 = (2 * PI * i) / N, t1 = (2 * PI * (i + 1)) / N, tm = (t0 + t1) / 2;
        // shade by how squarely the patch faces the reader
        const n = view.to(v3.unit(v3.cross(v3.sub(at(t1, 0, kk), at(t0, 0, kk)), fibre(tm, kk))));
        const shade = c.mix(c.panel, c.ink, 0.05 + 0.13 * (1 - Math.abs(n[2])));
        const sm = sec(tm);
        for (let j = 0; j < NJ; j++) {
          const lo = edge(j), hi = edge(j + 1);
          const a = S(at(t0, lo, kk)), b = S(at(t0, hi, kk)), d = S(at(t1, lo, kk)), e = S(at(t1, hi, kk));
          // each strip of the band carries the lines that are drawn on it, so that they are hidden with it
          const hasZero = j === NJ / 2 - 1 || j === NJ / 2;
          const hasSec = sm >= lo - 0.03 && sm < hi + 0.03;
          prims.push({ z: (a[2] + b[2] + d[2] + e[2]) / 4, f: () => {
            ctx.fillStyle = shade; ctx.strokeStyle = shade; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(e[0], e[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
            if (i % 5 === 0) seg(a, b, c.rule2, 1);
            if (j === 0) seg(a, d, c.ink, 1.3);
            if (j === NJ - 1) seg(b, e, c.ink, 1.3);
            if (hasZero) seg(S(at(t0, 0, kk)), S(at(t1, 0, kk)), c.muted, 1.1);
            if (hasSec) seg(S(at(t0, sec(t0), kk)), S(at(t1, sec(t1), kk)), c.series[0], 2.6);
          } });
        }
      }
      // the seam at θ = 0: where the section sets out, and where it comes back
      const start = at(0, sec(0), kk), end = v3.add(centre(0), v3.mul(fibre(2 * PI, kk), sec(2 * PI)));
      const gap = v3.len(v3.sub(start, end)) > 1e-6;
      if (gap) line(S(start), S(end), c.bad, 2.2, 0.12);
      prims.push({ z: S(start)[2] + 0.14, f: () => { const p = S(start); ctx.fillStyle = c.series[0]; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 2 * PI); ctx.fill(); } });
      if (gap) prims.push({ z: S(end)[2] + 0.14, f: () => { const p = S(end); ctx.fillStyle = c.panel; ctx.strokeStyle = c.series[0]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 2 * PI); ctx.fill(); ctx.stroke(); } });
      // zeros of the section
      let zeros = 0;
      if (sel.value === "cross") for (let j = 0; j < kk; j++) {
        const tz = ((2 * j + 1) * PI) / kk; zeros++;
        prims.push({ z: S(at(tz, 0, kk))[2] + 0.14, f: () => { const p = S(at(tz, 0, kk)); ctx.fillStyle = c.series[1]; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 2 * PI); ctx.fill(); } });
      }
      prims.sort((p, q) => p.z - q.z).forEach((p) => p.f());

      const odd = kk % 2 === 1;
      ro.set("g", "the frame comes back multiplied by", odd ? "\u22121" : "+1");
      ro.set("s", "this section", gap ? "does not close up: it returns on the other side" : zeros ? `closes up, with ${zeros} zero${zeros > 1 ? "s" : ""}` : "closes up and is nowhere zero");
      ro.set("b", "the bundle is", odd ? "the M\u00f6bius band, not a product" : "a product, circle \u00d7 line");
    }
    view.attach(k, cv, draw);
    k.key(ui.key, [
      { label: "the zero section", color: k.colors().muted },
      { label: "a section, followed once round from the dot", color: k.colors().series[0] },
      { label: "a zero of the section", color: k.colors().series[1] },
      { label: "the mismatch at the seam", color: k.colors().bad },
    ]);
    tw.on(draw); sel.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
