/* sim: zerod.js */
(function(){
/* Zero-dimensional φ⁴ theory: Z(λ) = ∫ dφ/√(2π) exp(−φ²/2 − λφ⁴/4!).
   Left: the size of the n-th term of the perturbation series and the error after summing to order N (log scale).
   Right: Z as a function of λ — exact, truncated at order N, and Borel–Padé resummed. */
TS.sim("zerod", {
  title: "Zero-dimensional φ⁴",
  hint: "drag the sliders; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const NMAX = 40;

    // log|a_n| with a_n = (−1)^n (4n−1)!! / (4!^n n!)   [(4n−1)!! = (4n)! / (2^{2n} (2n)!)]
    const logA = [];
    for (let n = 0; n <= NMAX; n++) logA.push(M.lgamma(4 * n + 1) - 2 * n * Math.LN2 - M.lgamma(2 * n + 1) - n * Math.log(24) - M.lgamma(n + 1));
    const term = (n, lam) => (n % 2 ? -1 : 1) * Math.exp(logA[n] + n * Math.log(lam));
    const partial = (N, lam) => { let s = 0; for (let n = 0; n <= N; n++) s += term(n, lam); return s; };
    const exact = (lam) => M.simpson((p) => Math.exp(-0.5 * p * p - (lam * p * p * p * p) / 24), -12, 12, 2400) / Math.sqrt(2 * Math.PI);

    // Borel–Padé: B(t) = Σ a_n t^n / n!  ->  [m/m] Padé  ->  Z = ∫_0^∞ e^{-t} B(λ t) dt
    function pade(c, m) {
      // denominator q (q0 = 1) from Σ_{j=0}^{m} q_j c_{m+i-j} = 0, i = 1..m
      const A = [], b = [];
      for (let i = 1; i <= m; i++) { const row = []; for (let j = 1; j <= m; j++) row.push(c[m + i - j]); A.push(row); b.push(-c[m + i]); }
      const q = solve(A, b);
      if (!q) return null;
      q.unshift(1);
      const p = [];
      for (let i = 0; i <= m; i++) { let s = 0; for (let j = 0; j <= i; j++) s += q[j] * c[i - j]; p.push(s); }
      return { p, q };
    }
    function solve(A, b) {
      const n = b.length, a = A.map((r, i) => r.concat([b[i]]));
      for (let c = 0; c < n; c++) {
        let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[piv][c])) piv = r;
        if (Math.abs(a[piv][c]) < 1e-300) return null;
        [a[c], a[piv]] = [a[piv], a[c]];
        for (let r = c + 1; r < n; r++) { const f = a[r][c] / a[c][c]; for (let j = c; j <= n; j++) a[r][j] -= f * a[c][j]; }
      }
      const x = new Array(n).fill(0);
      for (let r = n - 1; r >= 0; r--) { let s = a[r][n]; for (let j = r + 1; j < n; j++) s -= a[r][j] * x[j]; x[r] = s / a[r][r]; }
      return x;
    }
    const borelCoef = logA.map((la, n) => (n % 2 ? -1 : 1) * Math.exp(la - M.lgamma(n + 1)));
    function borelPade(lam, N) {
      const m = Math.max(1, Math.floor(N / 2));
      const P = pade(borelCoef, Math.min(m, 12));
      if (!P) return NaN;
      const B = (t) => { let num = 0, den = 0, x = 1; for (let i = 0; i < P.p.length; i++) { num += P.p[i] * x; den += P.q[i] * x; x *= t; } return num / den; };
      // ∫_0^∞ e^{-t} B(λt) dt with t = u/(1-u)
      return M.simpson((u) => { if (u >= 1) return 0; const t = u / (1 - u); return Math.exp(-t) * B(lam * t) / ((1 - u) * (1 - u)); }, 0, 0.999, 1600);
    }

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.72), 230, 360);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [0, NMAX], xlabel: "order n", ylabel: "size (log scale)", ylog: true, y: [1e-16, 1e4] });
    const pR = k.plot(cvR, { x: [0, 1.5], y: [0.86, 1.02], xlabel: "coupling λ", ylabel: "Z(λ)" });

    const lam = k.slider(ui.controls, { label: "coupling λ", min: 0.02, max: 1.5, value: opts.lambda || 0.2, log: true, fmt: (v) => v.toFixed(3) });
    const order = k.slider(ui.controls, { label: "sum up to order N", min: 0, max: NMAX, step: 1, value: opts.order || 6, fmt: (v) => String(Math.round(v)) });
    const borel = k.check(ui.controls, { label: "Borel–Padé resummation", value: !!opts.borel });
    const ro = k.readout(ui.readout);

    const zCache = new Map();
    const Z = (l) => { const key = l.toFixed(5); if (!zCache.has(key)) zCache.set(key, exact(l)); return zCache.get(key); };

    function draw() {
      const c = k.colors(), l = lam.value, N = Math.round(order.value), z = Z(l);
      const terms = [], errs = [], ns = [];
      let s = 0, best = { n: 0, e: Infinity };
      for (let n = 0; n <= NMAX; n++) {
        const t = term(n, l); s += t;
        ns.push(n); terms.push(Math.abs(t)); const e = Math.abs(s - z); errs.push(Math.max(e, 1e-17));
        if (e < best.e) best = { n, e };
      }
      const lo = Math.max(1e-17, Math.min(...errs, ...terms) / 3), hi = Math.min(1e8, Math.max(10, Math.max(...terms.slice(0, 30)) * 3));
      pL.set({ y: [lo, hi] }).clear().frame();
      pL.band(best.n - 0.5, best.n + 0.5, { color: c.flow, alpha: 0.12 });
      pL.line(ns, terms, { color: c.series[0], width: 2 });
      for (let n = 0; n <= NMAX; n++) pL.dot(n, terms[n], { color: c.series[0], r: 2.5, ring: false });
      pL.line(ns, errs, { color: c.series[1], width: 2 });
      pL.vline(N, { color: c.ink2, dash: [4, 4] });
      pL.dot(N, errs[N], { color: c.series[1], r: 4.5 });
      pL.text(best.n, lo, `best N ≈ ${best.n}`, { dy: -10, align: "center", color: c.flow, size: 11 });

      pR.clear().frame();
      pR.fn(Z, { color: c.ink, width: 2.5, n: 160 });
      pR.fn((x) => partial(N, x), { color: c.series[0], width: 2 });
      if (borel.value) pR.fn((x) => borelPade(x, Math.max(N, 4)), { color: c.series[2], width: 2, dash: [6, 5], n: 90 });
      pR.vline(l, { color: c.flow, width: 1.5 });
      pR.dot(l, z, { color: c.ink, r: 4 });

      k.key(ui.key, [
        { label: "size of the n-th term $|a_n\\lambda^n|$", color: c.series[0] },
        { label: "error after summing to order N, $|S_N-Z|$", color: c.series[1] },
        { label: "exact $Z(\\lambda)$", color: c.ink },
        { label: "series summed to order N", color: c.series[0] },
        ...(borel.value ? [{ label: "Borel–Padé", color: c.series[2], dash: true }] : []),
      ]);
      ro.set("z", "exact Z =", z.toPrecision(8));
      ro.set("s", `series to order ${N} =`, partial(N, l).toPrecision(8));
      ro.set("e", "error =", TS.fmt(Math.abs(partial(N, l) - z), 2));
      ro.set("b", "smallest error at order N =", `${best.n}  (≈ 3/(2λ) = ${(1.5 / l).toFixed(1)})`);
      if (borel.value) ro.set("bp", "Borel–Padé =", borelPade(l, Math.max(N, 4)).toPrecision(8));
    }
    k.hover(cvL, pL, (x) => {
      const n = Math.round(x); if (n < 0 || n > NMAX) return [];
      const l = lam.value, z = Z(l), c = k.colors();
      return [{ label: `term n=${n}`, value: TS.fmt(Math.abs(term(n, l)), 3), color: c.series[0] }, { label: `error, N=${n}`, value: TS.fmt(Math.abs(partial(n, l) - z), 3), color: c.series[1] }];
    });
    k.hover(cvR, pR, (x) => {
      if (x < 0) return [];
      const c = k.colors(), N = Math.round(order.value);
      const rows = [{ label: `exact, λ=${x.toFixed(3)}`, value: Z(x).toFixed(6), color: c.ink }, { label: `order ${N}`, value: TS.fmt(partial(N, x), 6), color: c.series[0] }];
      if (borel.value) rows.push({ label: "Borel–Padé", value: borelPade(x, Math.max(N, 4)).toFixed(6), color: c.series[2] });
      return rows;
    });
    lam.on(draw); order.on(draw); borel.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
