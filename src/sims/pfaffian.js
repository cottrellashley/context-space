/* sim: pfaffian.js */
(function(){
/* Wick's theorem for bosons and for fermions, side by side.
   2n points sit on a line; every perfect matching of them is one Wick pairing, drawn as arcs.
   Bosonic moments add the products of propagators over all pairings:  ⟨x₁⋯x₂ₙ⟩ = Σ Π G_ij  (a hafnian).
   Fermionic moments weight each pairing by (−1)^(crossings), the sign of the permutation that brings
   partners together:  ⟨θ₁⋯θ₂ₙ⟩ = Σ (−1)^c Π G_ij = Pf(G), with G extended antisymmetrically.
   The weights are G_ij = e^{−|i−j|/ℓ}; Pf(G)² is checked against det G computed by elimination. */
TS.sim("pfaffian", {
  title: "Pairings with and without signs",
  hint: "hover a card; slide ℓ to ∞",
  mount(root, opts, k) {
    const M = k.math;
    let n2 = [4, 6, 8].includes(+opts.points) ? +opts.points : 6;
    let hover = -1;

    function enumerate(m) {
      const out = [];
      const go = (rest, acc) => {
        if (!rest.length) { out.push(acc); return; }
        const a = rest[0];
        for (let i = 1; i < rest.length; i++) go(rest.filter((_, j) => j !== 0 && j !== i), [...acc, [a, rest[i]]]);
      };
      go([...Array(m).keys()], []);
      return out.map((P) => {
        let c = 0;
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
          const [a, b] = P[i], [p, q] = P[j];
          if ((a < p && p < b && b < q) || (p < a && a < q && q < b)) c++;
        }
        return { P, c };
      }).sort((x, y) => x.c - y.c);
    }
    let list = enumerate(n2);

    const geom = (W) => {
      const small = n2 === 8;
      const cw = small ? (W < 520 ? 70 : 84) : W < 520 ? 84 : 112, ch = small ? 50 : 64;
      const cols = Math.max(1, Math.floor((W - 4) / cw));
      return { cw, ch, cols, rows: Math.ceil(list.length / cols), x0: Math.max(2, Math.floor((W - cols * cw) / 2)) };
    };
    const ui = k.card({});
    const cv = k.canvas(ui.stage, { height: (w) => geom(w).rows * geom(w).ch + 6 });
    const pts = k.select(ui.controls, { label: "points", value: String(n2), options: [4, 6, 8].map((v) => ({ value: String(v), label: `${v} points` })) });
    const ell = k.slider(ui.controls, { label: "propagator range $\\ell$", min: 0.2, max: 1000, log: true, value: opts.ell || 1.5, fmt: (v) => (v >= 999 ? "∞" : TS.fmt(v, 2)) });
    const ro = k.readout(ui.readout);

    const G = (i, j) => (ell.value >= 999 ? 1 : Math.exp(-Math.abs(i - j) / ell.value));
    const weight = (P) => P.reduce((w, [a, b]) => w * G(a, b), 1);
    function det(A, m) {
      const a = A.map((r) => r.slice()); let d = 1;
      for (let c = 0; c < m; c++) {
        let p = c; for (let r = c + 1; r < m; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
        if (Math.abs(a[p][c]) < 1e-300) return 0;
        if (p !== c) { [a[p], a[c]] = [a[c], a[p]]; d = -d; }
        d *= a[c][c];
        for (let r = c + 1; r < m; r++) { const f = a[r][c] / a[c][c]; for (let j = c; j < m; j++) a[r][j] -= f * a[c][j]; }
      }
      return d;
    }

    function draw() {
      const c = k.colors(), ctx = cv.ctx, W = cv.width, g = geom(W);
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, cv.height);
      const font = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      list.forEach((item, idx) => {
        const col = idx % g.cols, row = Math.floor(idx / g.cols);
        const x = g.x0 + col * g.cw + 3, y = row * g.ch + 3, w = g.cw - 6, h = g.ch - 6;
        const odd = item.c % 2 === 1, sc = odd ? c.series[1] : c.series[0];
        ctx.fillStyle = c.alpha(sc, idx === hover ? 0.24 : 0.09);
        ctx.strokeStyle = c.alpha(sc, idx === hover ? 1 : 0.55); ctx.lineWidth = idx === hover ? 2 : 1;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 2) : ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
        const base = y + h - 9, pad = 8, dx = (w - 2 * pad) / (n2 - 1), maxR = h - 24;
        ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.5;
        for (const [a, b] of item.P) {
          const xa = x + pad + a * dx, xb = x + pad + b * dx, rx = (xb - xa) / 2;
          ctx.beginPath(); ctx.ellipse((xa + xb) / 2, base, rx, Math.min(rx, maxR), 0, Math.PI, 2 * Math.PI); ctx.stroke();
        }
        ctx.fillStyle = c.ink;
        for (let i = 0; i < n2; i++) { ctx.beginPath(); ctx.arc(x + pad + i * dx, base, 2.4, 0, 7); ctx.fill(); }
        ctx.font = `600 13px ${font}`; ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.fillStyle = sc;
        ctx.fillText(odd ? "−" : "+", x + 5, y + 3);
        if (item.c) { ctx.font = `11px ${font}`; ctx.fillStyle = c.muted; ctx.textAlign = "right"; ctx.fillText(`${item.c}×`, x + w - 4, y + 4); }
      });
      // sums
      let bos = 0, fer = 0, even = 0;
      for (const it of list) { const wt = weight(it.P); bos += wt; fer += (it.c % 2 ? -1 : 1) * wt; if (it.c % 2 === 0) even++; }
      const A = []; for (let i = 0; i < n2; i++) { A.push([]); for (let j = 0; j < n2; j++) A[i].push(i < j ? G(i, j) : i > j ? -G(j, i) : 0); }
      const dt = det(A, n2);
      const df = (m) => { let r = 1; for (let q = m; q > 1; q -= 2) r *= q; return r; };
      k.key(ui.key, [{ label: "even number of crossings: sign +1", color: c.alpha(c.series[0], 0.5), swatch: true }, { label: "odd number: sign −1 (corner: crossings)", color: c.alpha(c.series[1], 0.5), swatch: true }]);
      ro.set("n", "pairings $(2n-1)!!$:", `${df(n2 - 1)}  (${even} with +, ${list.length - even} with −)`);
      ro.set("b", "bosons $\\langle x_1\\cdots x_{2n}\\rangle=\\sum\\prod G_{ij}$:", TS.fmt(bos, 5));
      ro.set("f", "fermions $\\langle\\theta_1\\cdots\\theta_{2n}\\rangle=\\sum(-1)^c\\prod G_{ij}$:", TS.fmt(fer, 5));
      ro.set("p", "check $\\operatorname{Pf}(G)^2=\\det G$:", `${TS.fmt(fer * fer, 6)} = ${TS.fmt(dt, 6)}`);
      showHover();
    }
    function showHover() {
      if (hover < 0 || hover >= list.length) { ro.set("h", "hovered pairing:", "—"); return; }
      const it = list[hover];
      ro.set("h", "hovered pairing:", `${it.P.map(([a, b]) => `(${a + 1} ${b + 1})`).join("")}, ${it.c} crossing${it.c === 1 ? "" : "s"}, sign ${it.c % 2 ? "−" : "+"}, weight ${TS.fmt(weight(it.P), 4)}`);
    }
    k.pointer(cv, {
      hover(p) {
        const g = geom(cv.width), col = Math.floor((p.x - g.x0) / g.cw), row = Math.floor(p.y / g.ch);
        const idx = col >= 0 && col < g.cols ? row * g.cols + col : -1;
        const nh = idx >= 0 && idx < list.length ? idx : -1;
        if (nh !== hover) { hover = nh; draw(); }
      },
      leave() { if (hover !== -1) { hover = -1; draw(); } },
    });
    pts.on((v) => { n2 = +v; list = enumerate(n2); hover = -1; if (!cv.resize()) draw(); });
    ell.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
