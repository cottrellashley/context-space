/* sim: lattice-mc.js */
(function(){
/* The Euclidean path integral of a particle (m = ħ = 1) on a periodic time lattice, sampled by Metropolis.
     S_E = Σ_i [ (x_{i+1} − x_i)²/(2a) + a V(x_i) ],   N sites, spacing a, β = N a.
   Every number the Monte Carlo produces is compared with two exact answers:
     · "exact, a → 0": H = −½∂² + V diagonalised on a fine grid (k.math.tridiagEigen, Richardson-extrapolated),
       with thermal sums over the lowest states at this β;
     · "exact, this a": the lattice transfer matrix T(x,x') = (2πa)^{−1/2} e^{−(x−x')²/2a − a[V(x)+V(x')]/2},
       diagonalised on a grid (parity-split, Jacobi). This is what the Monte Carlo must converge to; it differs
       from the continuum by O(a²). */
TS.sim("lattice-mc", {
  title: "Imaginary-time paths by Monte Carlo",
  hint: "the path is live; the histogram fills in",
  mount(root, opts, k) {
    const M = k.math;
    const KINDS = {
      harmonic: { label: "harmonic  x²/2", a: 0.2, beta: 40 },
      anharmonic: { label: "anharmonic  x²/2 + λx⁴", a: 0.1, beta: 20 },
      double: { label: "double well  (x² − f²)²", a: 0.1, beta: 40 },
    };
    const kind0 = KINDS[opts.potential] ? opts.potential : "harmonic";

    /* ---------- controls ---------- */
    const ui = k.card({});
    const top = k.h("div"), bottom = k.h("div");
    ui.stage.append(top, bottom);
    const cv = k.canvas(top, { height: (w) => M.clamp(Math.round(w * 0.4), 250, 340) });
    const cvC = k.canvas(bottom, { height: (w) => M.clamp(Math.round(w * 0.3), 200, 260) });
    const pP = k.plot(cv, { x: [0, 1], y: [-1, 1], xlabel: "imaginary time τ", ylabel: "position x" });
    const pH = k.plot(cv, { x: [0, 1], y: [-1, 1], xlabel: "density", yfmt: () => "", grid: true });
    const pC = k.plot(cvC, { x: [0, 1], y: [1e-3, 1], ylog: true, xlabel: "separation in imaginary time τ", ylabel: "⟨x(0) x(τ)⟩" });

    const pot = k.select(ui.controls, { label: "potential", value: kind0, options: Object.entries(KINDS).map(([v, d]) => ({ value: v, label: d.label })) });
    const lamS = k.slider(ui.controls, { label: "coupling $\\lambda$", min: 0, max: 2, step: 0.01, value: opts.potential === "anharmonic" && opts.lambda != null ? opts.lambda : 1, fmt: (v) => v.toFixed(2) });
    const fS = k.slider(ui.controls, { label: "well position $f$", min: 1, max: 1.8, step: 0.01, value: opts.f || 1.3, fmt: (v) => v.toFixed(2) });
    const aS = k.slider(ui.controls, { label: "spacing $a$", min: 0.05, max: 1, step: 0.01, value: opts.a || KINDS[kind0].a, fmt: (v) => v.toFixed(2) });
    const bS = k.slider(ui.controls, { label: "$\\beta=Na$", min: 1, max: 80, step: 1, value: opts.beta || KINDS[kind0].beta, fmt: (v) => String(Math.round(v)) });
    const spf = k.slider(ui.controls, { label: "sweeps per frame", min: 1, max: 200, step: 1, log: true, value: opts.sweeps || (kind0 === "double" ? 100 : 50), fmt: (v) => String(Math.round(v)) });
    const corrC = k.check(ui.controls, { label: "show the correlator", value: !!opts.correlator });
    const loop = k.loop((dt) => frame(dt));
    k.playButton(ui.controls, loop);
    k.button(ui.controls, "Hot start", () => restart("hot", false));
    k.button(ui.controls, "Cold start", () => restart("cold", false));

    /* ---------- readout table ---------- */
    const tabWrap = k.h("div", { style: { width: "100%", overflowX: "auto" } });
    const status = k.h("div", { style: { width: "100%" } });
    ui.readout.append(status, tabWrap);
    let cells = {}, mcHead = null;
    function buildTable() {
      const rows = [
        ["x2", "$\\langle x^2\\rangle$"],
        ["vir", "$E_0$ from $\\langle V+\\tfrac12 xV'\\rangle$"],
        ["gap", "$E_1-E_0$ from the correlator"],
        ["spec", "$E_0,\\ E_1$ (spectrum)"],
      ];
      if (kind === "double") rows.push(["kink", "kinks per path"]);
      const t = k.h("table", { class: "sim-table" });
      mcHead = k.h("th", { text: "Monte Carlo" });
      const head = k.h("tr", null, k.h("th", { text: "" }), mcHead, k.h("th", { text: "exact at this a" }), k.h("th", { text: "exact, a → 0" }));
      t.append(head);
      cells = {};
      for (const [key, lab] of rows) {
        const l = k.h("td"); l.innerHTML = TS.texLabel(lab);
        const tds = [k.h("td"), k.h("td"), k.h("td")];
        t.append(k.h("tr", null, l, ...tds));
        cells[key] = tds;
      }
      tabWrap.textContent = ""; tabWrap.append(t);
    }

    /* ---------- the model ---------- */
    let kind, g, a, beta, N, V, dV, x, delta, ntherm, sweeps, accM, triesM, corrEvery, Nt;
    const rand = TS.rng(20261205);
    function makeV() {
      if (kind === "harmonic") { V = (u) => 0.5 * u * u; dV = (u) => u; g = 0; }
      else if (kind === "anharmonic") { g = lamS.value; const G = g; V = (u) => 0.5 * u * u + G * u * u * u * u; dV = (u) => u + 4 * G * u * u * u; }
      else { g = fS.value; const f2 = g * g; V = (u) => { const w = u * u - f2; return w * w; }; dV = (u) => 4 * u * (u * u - f2); }
    }
    const wellX = () => (kind === "double" ? g : 0);

    function sweep() {
      const ia = 1 / (2 * a);
      let acc = 0;
      for (let i = 0; i < N; i++) {
        const xl = x[i === 0 ? N - 1 : i - 1], xr = x[i === N - 1 ? 0 : i + 1], xo = x[i];
        const xn = xo + delta * (2 * rand() - 1);
        const dS = ((xn - xl) * (xn - xl) + (xr - xn) * (xr - xn) - (xo - xl) * (xo - xl) - (xr - xo) * (xr - xo)) * ia + a * (V(xn) - V(xo));
        if (dS <= 0 || rand() < Math.exp(-dS)) { x[i] = xn; acc++; }
      }
      // every potential here is even, so the reflection x → −x leaves S_E unchanged and is always accepted;
      // proposing it with probability ½ balances the two wells without touching the local dynamics
      if (rand() < 0.5) for (let i = 0; i < N; i++) x[i] = -x[i];
      return acc;
    }

    // kinks: crossings from x > f/2 to x < −f/2 or back (hysteresis), counted round the periodic path
    function kinks(want) {
      const th = 0.5 * g; let start = -1;
      for (let i = 0; i < N; i++) if (Math.abs(x[i]) > th) { start = i; break; }
      if (start < 0) return want ? [] : 0;
      let side = Math.sign(x[start]), n = 0; const pos = [];
      for (let j = 1; j <= N; j++) {
        const i = (start + j) % N, v = x[i];
        if ((side > 0 && v < -th) || (side < 0 && v > th)) { side = -side; n++; if (want) pos.push(i); }
      }
      return want ? pos : n;
    }

    /* blocking accumulators: block means, doubling the block size whenever 64 blocks exist. Errors use the
       blocks merged into 16 groups, so each group is long compared with the autocorrelation time. */
    const G = 16, MIN_MEAS = 1000;   // MIN_MEAS: measured sweeps before the Monte Carlo column counts as a result
    function groups(blocks, ng = G) {
      const m = blocks.length; if (m < ng) return null;
      const sz = Math.floor(m / ng), out = [];
      for (let gi = 0; gi < ng; gi++) {
        if (typeof blocks[0] === "number") { let s = 0; for (let j = 0; j < sz; j++) s += blocks[gi * sz + j]; out.push(s / sz); }
        else { const v = new Float64Array(blocks[0].length); for (let j = 0; j < sz; j++) { const b = blocks[gi * sz + j]; for (let i = 0; i < v.length; i++) v[i] += b[i] / sz; } out.push(v); }
      }
      return out;
    }
    const sdev = (xs) => { const n = xs.length; let s = 0, s2 = 0; for (const v of xs) { s += v; s2 += v * v; } s /= n; return Math.sqrt(Math.max(0, s2 / n - s * s) / (n - 1)); };
    function blocker() {
      let B = 1, cur = 0, cnt = 0, blocks = [], sum = 0, n = 0, settled = false;
      return {
        add(v) { sum += v; n++; cur += v; cnt++; if (cnt === B) { blocks.push(cur / B); cur = 0; cnt = 0; if (blocks.length >= 64) { const nb = []; for (let i = 0; i < 64; i += 2) nb.push((blocks[i] + blocks[i + 1]) / 2); blocks = nb; B *= 2; } } },
        get n() { return n; }, get mean() { return sum / n; },
        // the error is shown once blocking has plateaued: 16 long groups and 32 shorter ones must agree
        get err() {
          const g16 = groups(blocks, 16), g32 = groups(blocks, 32);
          if (!g16 || !g32 || n < 400) return NaN;
          const e16 = sdev(g16), e32 = sdev(g32);
          if (!settled && e16 <= 1.3 * e32) settled = true;
          return settled ? e16 : NaN;
        },
      };
    }
    function vblocker(len) {
      let B = 1, cnt = 0, cur = new Float64Array(len), blocks = [];
      const sum = new Float64Array(len); let n = 0;
      return {
        len, get n() { return n; }, sum, get blocks() { return blocks; },
        add(v) {
          for (let i = 0; i < len; i++) { sum[i] += v[i]; cur[i] += v[i]; }
          n++; cnt++;
          if (cnt === B) {
            const b = new Float64Array(len); for (let i = 0; i < len; i++) b[i] = cur[i] / B;
            blocks.push(b); cur = new Float64Array(len); cnt = 0;
            if (blocks.length >= 64) { const nb = []; for (let j = 0; j < 64; j += 2) { const m = new Float64Array(len); for (let i = 0; i < len; i++) m[i] = 0.5 * (blocks[j][i] + blocks[j + 1][i]); nb.push(m); } blocks = nb; B *= 2; }
          }
        },
      };
    }

    let bX2, bVir, bKink, corrB, hist, histN, NB = 72, hlo = -3, hw = 6 / 72, corrTmp;
    function resetStats() {
      bX2 = blocker(); bVir = blocker(); bKink = blocker();
      Nt = Math.floor(N / 2); corrB = vblocker(Nt + 1); corrTmp = new Float64Array(Nt + 1);
      corrEvery = Math.max(1, Math.ceil((N * (Nt + 1)) / 60000));
      hist = new Float64Array(NB); histN = 0; accM = 0; triesM = 0;
    }
    function measure() {
      let s2 = 0, sv = 0;
      for (let i = 0; i < N; i++) {
        const v = x[i]; s2 += v * v; sv += V(v) + 0.5 * v * dV(v);
        const b = Math.floor((v - hlo) / hw); if (b >= 0 && b < NB) hist[b]++;
      }
      histN += N;
      bX2.add(s2 / N); bVir.add(sv / N);
      if (kind === "double") bKink.add(kinks(false));
      if ((sweeps - ntherm) % corrEvery === 0) {
        for (let t = 0; t <= Nt; t++) { let s = 0; for (let i = 0, j = t; i < N; i++, j++) { if (j === N) j = 0; s += x[i] * x[j]; } corrTmp[t] = s / N; }
        corrB.add(corrTmp);
      }
    }
    function run(n) {
      for (let s = 0; s < n; s++) {
        const acc = sweep(); sweeps++;
        if (sweeps <= ntherm) {
          accM += acc; triesM += N;
          if (sweeps % 25 === 0) { const r = accM / triesM; delta *= r > 0.5 ? 1.08 : 0.92; accM = 0; triesM = 0; }   // tune only while thermalising
          if (sweeps === ntherm) { accM = 0; triesM = 0; }
          continue;
        }
        accM += acc; triesM += N;
        measure();
      }
    }

    // warm = run the thermalisation sweeps now, so the first frame already shows an equilibrium path
    function restart(how, warm) {
      makeV();
      x = new Float64Array(N);
      const R = kind === "double" ? 2 * g : 2;
      if (how === "hot") for (let i = 0; i < N; i++) x[i] = R * (2 * rand() - 1);
      else x.fill(wellX());
      delta = 1.5 * Math.sqrt(a);
      sweeps = 0; ntherm = kind === "double" ? 3000 : 600;
      resetStats();
      if (warm) run(ntherm + 200);
      draw(); updateReadout();
    }

    /* ---------- exact answers ---------- */
    const contCache = new Map();
    function continuumStates() {
      const key = kind + ":" + g.toFixed(4);
      if (contCache.has(key)) return contCache.get(key);
      const L = kind === "double" ? g + 5.5 : 8, K = 24;   // 24 states: thermal sums converge for β ≥ 1
      const solve = (h) => {
        const n = Math.round((2 * L) / h) - 1, d = new Float64Array(n), e = new Float64Array(n - 1), xs = new Float64Array(n);
        for (let i = 0; i < n; i++) { const u = -L + (i + 1) * h; xs[i] = u; d[i] = 1 / (h * h) + V(u); if (i < n - 1) e[i] = -0.5 / (h * h); }
        return Object.assign(M.tridiagEigen(d, e, K), { xs, h });
      };
      const c1 = solve(0.02), c2 = solve(0.01);
      // matrix elements on each grid; Richardson-extrapolate them (squares of X, so eigenvector signs drop out)
      const elems = (cc) => {
        const xs = cc.xs, vecs = cc.vectors, n = xs.length, X2 = [], VIR = [], XX = [];
        for (let p = 0; p < K; p++) {
          let s2 = 0, sv = 0;
          for (let i = 0; i < n; i++) { const w = vecs[p][i] * vecs[p][i], u = xs[i]; s2 += w * u * u; sv += w * (V(u) + 0.5 * u * dV(u)); }
          X2.push(s2); VIR.push(sv); XX.push(new Float64Array(K));
        }
        for (let p = 0; p < K; p++) for (let q = p; q < K; q++) { let s = 0; for (let i = 0; i < n; i++) s += vecs[p][i] * xs[i] * vecs[q][i]; XX[p][q] = XX[q][p] = s * s; }
        return { X2, VIR, XX };
      };
      const e1 = elems(c1), e2 = elems(c2), rich = (a, b) => (4 * b - a) / 3;
      const E = c2.values.map((v, i) => rich(c1.values[i], v));      // Richardson: O(h⁴)
      const X2 = e2.X2.map((v, i) => rich(e1.X2[i], v)), VIR = e2.VIR.map((v, i) => rich(e1.VIR[i], v));
      const X = e2.XX.map((row, p) => row.map((v, q) => Math.sqrt(Math.max(0, rich(e1.XX[p][q], v)))));
      const xs = c2.xs, vecs = c2.vectors;
      const res = { E, vecs, xs, h: c2.h, X, X2, VIR, K };
      contCache.set(key, res);
      return res;
    }
    // symmetric Jacobi eigen-decomposition (n×n, row-major); returns eigenvalues and eigenvectors as columns
    function jacobi(A, n) {
      const Vm = new Float64Array(n * n);
      for (let i = 0; i < n; i++) Vm[i * n + i] = 1;
      for (let sw = 0; sw < 50; sw++) {
        let off = 0, dia = 0;
        for (let p = 0; p < n; p++) { dia += A[p * n + p] ** 2; for (let q = p + 1; q < n; q++) off += A[p * n + q] ** 2; }
        if (off <= 1e-30 * dia) break;
        for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
          const apq = A[p * n + q];
          if (Math.abs(apq) < 1e-300) continue;
          const th = (A[q * n + q] - A[p * n + p]) / (2 * apq);
          const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
          for (let r = 0; r < n; r++) { const ap = A[r * n + p], aq = A[r * n + q]; A[r * n + p] = c * ap - s * aq; A[r * n + q] = s * ap + c * aq; }
          for (let r = 0; r < n; r++) { const ap = A[p * n + r], aq = A[q * n + r]; A[p * n + r] = c * ap - s * aq; A[q * n + r] = s * ap + c * aq; }
          for (let r = 0; r < n; r++) { const vp = Vm[r * n + p], vq = Vm[r * n + q]; Vm[r * n + p] = c * vp - s * vq; Vm[r * n + q] = s * vp + c * vq; }
        }
      }
      const vals = new Float64Array(n); for (let i = 0; i < n; i++) vals[i] = A[i * n + i];
      return { vals, Vm };
    }
    function latticeStates() {
      const L = kind === "double" ? g + 4 : 6, h = Math.min(0.1, Math.sqrt(a) / 2.5);
      const Mg = 2 * Math.round(L / h), half = Mg / 2, y = new Float64Array(Mg);
      for (let j = 0; j < Mg; j++) y[j] = (j - (Mg - 1) / 2) * h;
      const nrm = h / Math.sqrt(2 * Math.PI * a), Vy = y.map(V);
      const T = (i, j) => nrm * Math.exp(-((y[i] - y[j]) ** 2) / (2 * a) - (a * (Vy[i] + Vy[j])) / 2);
      const st = [];
      for (const par of [1, -1]) {
        const n = half, B = new Float64Array(n * n);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) B[i * n + j] = T(half + i, half + j) + par * T(half + i, Mg - 1 - (half + j));
        const { vals, Vm } = jacobi(B, n);
        for (let q = 0; q < n; q++) {
          if (!(vals[q] > 0)) continue;
          const v = new Float64Array(Mg);
          for (let i = 0; i < n; i++) { v[half + i] = Vm[i * n + q] / Math.SQRT2; v[half - 1 - i] = (par * Vm[i * n + q]) / Math.SQRT2; }
          st.push({ lam: vals[q], v });
        }
      }
      st.sort((p, q) => q.lam - p.lam);
      const K = Math.min(40, st.length), top = st.slice(0, K), l0 = top[0].lam;
      const lr = top.map((s) => Math.log(s.lam / l0));                   // log of λ_k/λ_0 ≤ 0
      const E = top.map((s) => -Math.log(s.lam) / a);
      const X = [], X2 = [], VIR = [];
      for (let p = 0; p < K; p++) {
        X.push(new Float64Array(K));
        let s2 = 0, sv = 0;
        for (let i = 0; i < Mg; i++) { const w = top[p].v[i] ** 2; s2 += w * y[i] * y[i]; sv += w * (Vy[i] + 0.5 * y[i] * dV(y[i])); }
        X2.push(s2); VIR.push(sv);
      }
      for (let p = 0; p < K; p++) for (let q = p; q < K; q++) { let s = 0; for (let i = 0; i < Mg; i++) s += top[p].v[i] * y[i] * top[q].v[i]; X[p][q] = X[q][p] = s; }
      return { K, lr, E, X, X2, VIR };
    }

    let EX = null, exactTimer = 0;
    function computeExact() {
      const cs = continuumStates(), ls = latticeStates();
      const K = cs.K, E = cs.E;
      // continuum at this β
      const w = E.map((e) => Math.exp(-beta * (e - E[0]))), Z = w.reduce((p, q) => p + q, 0);
      let x2c = 0, virc = 0; for (let p = 0; p < K; p++) { x2c += (w[p] * cs.X2[p]) / Z; virc += (w[p] * cs.VIR[p]) / Z; }
      // lattice at this β = N a
      const wl = ls.lr.map((r) => Math.exp(N * r)), Zl = wl.reduce((p, q) => p + q, 0);
      let x2l = 0, virl = 0; for (let p = 0; p < ls.K; p++) { x2l += (wl[p] * ls.X2[p]) / Zl; virl += (wl[p] * ls.VIR[p]) / Zl; }
      const corrLat = (t) => { let s = 0; for (let p = 0; p < ls.K; p++) for (let q = 0; q < ls.K; q++) { const xx = ls.X[p][q]; if (xx * xx < 1e-24) continue; s += xx * xx * Math.exp((N - t) * ls.lr[p] + t * ls.lr[q]); } return s / Zl; };
      const corrL = new Float64Array(Math.floor(N / 2) + 1); for (let t = 0; t < corrL.length; t++) corrL[t] = corrLat(t);
      // density for the histogram (continuum, this β) and the plot window
      const n = cs.xs.length, rho = new Float64Array(n);
      for (let p = 0; p < K; p++) { if (w[p] / Z < 1e-12) continue; for (let i = 0; i < n; i++) rho[i] += (w[p] * cs.vecs[p][i] ** 2) / (Z * cs.h); }
      let rmax = 0, ext = 1; for (let i = 0; i < n; i++) rmax = Math.max(rmax, rho[i]);
      for (let i = 0; i < n; i++) if (rho[i] > 2e-3 * rmax) ext = Math.max(ext, Math.abs(cs.xs[i]));
      const gapL = ls.E[1] - ls.E[0], gapC = E[1] - E[0];
      const ext2 = Math.max(1.4, ext * 1.22);
      EX = { E, El: ls.E, x2c, virc, x2l, virl, corrL, rho, xs: cs.xs, rmax, ext: ext2, gapL, gapC, x01: cs.X[0][1] };
      if (kind === "double") {
        const w0 = Math.sqrt(8) * g, S0 = ((4 / 3) * Math.SQRT2 * g * g * g);
        EX.S0 = S0; EX.omega = w0; EX.dEinst = 2 * w0 * Math.sqrt((6 * S0) / Math.PI) * Math.exp(-S0);
        const yl = (beta * gapL) / 2, yc = (beta * gapC) / 2;
        EX.kinkL = yl * Math.tanh(yl); EX.kinkC = yc * Math.tanh(yc);
      }
      // histogram window follows the exact density
      hlo = -EX.ext; hw = (2 * EX.ext) / NB;
    }

    /* ---------- parameter changes ---------- */
    function setup(resetDefaults) {
      kind = pot.value;
      if (resetDefaults) { aS.set(KINDS[kind].a, true); bS.set(KINDS[kind].beta, true); }
      lamS.el.style.display = kind === "anharmonic" ? "" : "none";
      fS.el.style.display = kind === "double" ? "" : "none";
      a = aS.value; beta = bS.value;
      N = Math.max(4, Math.min(1600, Math.round(beta / a)));
      beta = N * a;
      makeV();
      computeExact();
      buildTable();
      restart("cold", true);
    }
    function setupSoon() {
      // the MC restarts at once; the exact answers follow when the slider rests
      clearTimeout(exactTimer);
      exactTimer = setTimeout(() => setup(false), 140);
    }
    k.defer(() => clearTimeout(exactTimer));
    pot.on(() => setup(true));
    [lamS, fS, aS, bS].forEach((s) => s.on(setupSoon));
    corrC.on(() => { bottom.style.display = corrC.value ? "" : "none"; cvC.resize(); draw(); });

    /* ---------- drawing ---------- */
    function draw() {
      if (!EX || !x) return;
      const c = k.colors(), ctx = cv.ctx, W = cv.width;
      const wH = M.clamp(Math.round(W * 0.26), 90, 230);
      const Y = EX.ext;
      pP.set({ x: [0, beta], y: [-Y, Y], pad: { l: 50, r: wH + 20 } });
      // histogram density
      const dens = new Float64Array(NB); let dmax = EX.rmax;
      if (histN > 0) for (let b = 0; b < NB; b++) { dens[b] = hist[b] / (histN * hw); dmax = Math.max(dmax, dens[b]); }
      pH.set({ x: [0, dmax * 1.08], y: [-Y, Y], pad: { l: W - wH - 8, r: 12 }, xticks: [+(dmax * 0.5).toPrecision(1)] });
      pP.clear().frame(); pH.frame();
      const wells = kind === "double" ? [g, -g] : [];
      for (const yv of wells) { pP.hline(yv, { color: c.muted, dash: [4, 4] }); pH.hline(yv, { color: c.muted, dash: [4, 4] }); }
      // the path, closed round the periodic direction
      pP.clip(() => {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) { const X1 = pP.X(i * a), Y1 = pP.Y(x[i % N]); if (i) ctx.lineTo(X1, Y1); else ctx.moveTo(X1, Y1); }
        ctx.strokeStyle = c.series[0]; ctx.lineWidth = N > 500 ? 1.2 : 1.6; ctx.lineJoin = "round"; ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.stroke();
      });
      if (kind === "double") {
        const pos = kinks(true);
        for (const i of pos) {
          const X1 = pP.X(i * a), Y0 = pP.rect.t;
          ctx.beginPath(); ctx.moveTo(X1, Y0); ctx.lineTo(X1 - 5, Y0 + 8); ctx.lineTo(X1 + 5, Y0 + 8); ctx.closePath(); ctx.fillStyle = c.mark; ctx.fill();
        }
      }
      // histogram bars and the exact density
      if (histN > 0) pH.clip(() => {
        ctx.beginPath(); ctx.moveTo(pH.X(0), pH.Y(hlo));
        for (let b = 0; b < NB; b++) { const X1 = pH.X(dens[b]); ctx.lineTo(X1, pH.Y(hlo + b * hw)); ctx.lineTo(X1, pH.Y(hlo + (b + 1) * hw)); }
        ctx.lineTo(pH.X(0), pH.Y(hlo + NB * hw)); ctx.closePath();
        ctx.fillStyle = c.alpha(c.series[0], 0.3); ctx.fill();
        ctx.strokeStyle = c.alpha(c.series[0], 0.8); ctx.lineWidth = 1; ctx.setLineDash([]); ctx.stroke();
      });
      const xs = EX.xs, stride = 4, px = [], py = [];
      for (let i = 0; i < xs.length; i += stride) { if (Math.abs(xs[i]) > Y) continue; px.push(EX.rho[i]); py.push(xs[i]); }
      pH.line(px, py, { color: c.ink, width: 2 });
      const gs = EX.gapC * beta > 7;
      k.key(ui.key, [
        { label: "current path $x(\\tau)$", color: c.series[0] },
        { label: "histogram of $x$ over all sites and sweeps", color: c.alpha(c.series[0], 0.45), swatch: true },
        { label: gs ? "exact $|\\psi_0(x)|^2$" : "exact thermal density at this $\\beta$", color: c.ink },
        ...(kind === "double" ? [{ label: "kink (crossing from $\\pm f/2$ to $\\mp f/2$)", color: c.mark, swatch: true }] : []),
        ...(corrC.value ? [{ label: "measured $\\langle x(0)x(\\tau)\\rangle$", color: c.series[1] }, { label: "exact correlator at this $a$", color: c.ink }, { label: "$|\\langle 0|x|1\\rangle|^2 e^{-(E_1-E_0)\\tau}$", color: c.muted, dash: true }] : []),
      ]);
      if (corrC.value) drawCorr(c);
    }

    function drawCorr(c) {
      const gap = EX.gapC, tmax = Math.min(beta / 2, Math.max(2, 4 / gap)), tn = Math.min(Nt, Math.floor(tmax / a + 1e-9));
      const cl = EX.corrL;
      let ymax = cl[0] * 1.6, ymin = Math.max(cl[0] * 1e-4, Math.min(cl[tn], EX.x01 ** 2 * Math.exp(-gap * tmax)) * 0.35);
      pC.set({ x: [0, tn * a], y: [ymin, ymax] }).clear().frame();
      const ts = [], ys = [];
      for (let t = 0; t <= tn; t++) { ts.push(t * a); ys.push(cl[t]); }
      pC.fn((tau) => EX.x01 * EX.x01 * Math.exp(-gap * tau), { color: c.muted, width: 2, dash: [6, 5] });
      pC.line(ts, ys, { color: c.ink, width: 2 });
      if (corrB.n > 0) {
        const gr = groups(corrB.blocks), ctx = cvC.ctx, step = Math.max(1, Math.round(tn / 40));
        for (let t = 0; t <= tn; t += step) {
          const m = corrB.sum[t] / corrB.n;
          let e = NaN;
          if (gr) { let s = 0, s2 = 0; for (const b of gr) { s += b[t]; s2 += b[t] * b[t]; } s /= G; e = Math.sqrt(Math.max(0, s2 / G - s * s) / (G - 1)); }
          if (Number.isFinite(e) && m + e > 0) pC.clip(() => { ctx.strokeStyle = c.series[1]; ctx.lineWidth = 1.5; ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(pC.X(t * a), pC.Y(m + e)); ctx.lineTo(pC.X(t * a), m - e > 0 ? pC.Y(m - e) : pC.rect.b); ctx.stroke(); });
          if (m > 0) pC.dot(t * a, m, { color: c.series[1], r: 3 });
        }
      }
    }

    /* effective gap from the measured correlator, assuming the two-state cosh form, with a jackknife error */
    function gapFrom(Cget, t1, t2) {
      const c1 = Cget(t1), c2 = Cget(t2);
      if (!(c1 > 0 && c2 > 0) || c1 <= c2) return NaN;
      const h1 = beta / 2 - t1 * a, h2 = beta / 2 - t2 * a, R = c1 / c2;
      let lo = 0, hi = 30;
      for (let it = 0; it < 80; it++) { const m = (lo + hi) / 2; if (Math.cosh(m * h1) / Math.cosh(m * h2) < R) lo = m; else hi = m; }
      return (lo + hi) / 2;
    }
    function gapMC() {
      if (corrB.n < 50) return [NaN, NaN];
      const t1 = Math.max(1, Math.round(1 / a)), t2 = Math.min(Nt, t1 + Math.max(1, Math.round(Math.min(beta / 2 - t1 * a, 1 / EX.gapC) / a)));
      if (t2 <= t1) return [NaN, NaN];
      const m = gapFrom((t) => corrB.sum[t] / corrB.n, t1, t2);
      const bl = groups(corrB.blocks);
      if (!bl || !Number.isFinite(bX2.err)) return [m, NaN];
      const nb = bl.length;
      const tot1 = bl.reduce((s, b) => s + b[t1], 0), tot2 = bl.reduce((s, b) => s + b[t2], 0);
      let s = 0, s2 = 0, cnt = 0;
      for (const b of bl) { const v = gapFrom((t) => (t === t1 ? (tot1 - b[t1]) : (tot2 - b[t2])) / (nb - 1), t1, t2); if (Number.isFinite(v)) { s += v; s2 += v * v; cnt++; } }
      if (cnt < nb - 1) return [m, NaN];
      s /= cnt; const err = Math.sqrt(Math.max(0, ((cnt - 1) / cnt) * (s2 - cnt * s * s)));
      return [m, err];
    }

    const f4 = (v) => (Number.isFinite(v) ? v.toFixed(4) : "…");
    const pm = (m, e) => (Number.isFinite(m) ? (Number.isFinite(e) ? `${m.toFixed(4)} ± ${e < 0.0001 ? e.toPrecision(1) : e.toFixed(4)}` : `${m.toFixed(4)} ± …`) : "…");
    // "value ± error", allowed to wrap only before the ±
    function setPM(td, str) {
      const i = str.indexOf(" ± ");
      td.textContent = "";
      if (i < 0) { td.textContent = str; return; }
      td.append(str.slice(0, i), " ", k.h("span", { style: { whiteSpace: "nowrap" }, text: str.slice(i + 1) }));
    }
    function updateReadout() {
      if (!EX || !cells.x2) return;
      const therm = sweeps <= ntherm;
      const meas = Math.max(0, sweeps - ntherm);
      // Until enough sweeps are measured for the blocking errors to settle, the Monte Carlo column is provisional:
      // a few hundred correlated sweeps can sit several error bars from the answer.
      const prelim = therm || meas < MIN_MEAS || !Number.isFinite(bX2.err) || !Number.isFinite(bVir.err) || (kind === "double" && !Number.isFinite(bKink.err));
      const tail = `; N = ${N} sites, β = Na = ${+beta.toFixed(2)}`;
      status.textContent = therm
        ? `thermalising: sweep ${sweeps} of ${ntherm} (these are discarded)${tail}`
        : prelim
          ? `warming up: ${meas.toLocaleString("en")} sweeps measured (first ${ntherm} discarded), too few for reliable error bars, so the Monte Carlo column is provisional${loop.running ? "" : "; press Run to keep sampling"}${tail}`
          : `${meas.toLocaleString("en")} sweeps measured (first ${ntherm} discarded), acceptance ${(100 * accM / Math.max(1, triesM)).toFixed(0)}%${tail}`;
      if (mcHead) mcHead.textContent = prelim ? "Monte Carlo (warming up…)" : "Monte Carlo";
      for (const key in cells) cells[key][0].style.color = prelim ? "var(--muted)" : "var(--ink)";
      if (kind === "double") status.textContent += `; kinks in this path: ${kinks(false)}; S₀ = ${EX.S0.toFixed(3)}; ΔE exact ${TS.fmt(EX.gapC, 3)}, one-instanton formula 2ω√(6S₀/π)·exp(−S₀) = ${TS.fmt(EX.dEinst, 3)}`;
      const nb = bX2.n > 0;
      setPM(cells.x2[0], nb ? pm(bX2.mean, bX2.err) : "…"); cells.x2[1].textContent = f4(EX.x2l); cells.x2[2].textContent = f4(EX.x2c);
      setPM(cells.vir[0], nb ? pm(bVir.mean, bVir.err) : "…"); cells.vir[1].textContent = f4(EX.virl); cells.vir[2].textContent = f4(EX.virc);
      const [gm, ge] = gapMC();
      setPM(cells.gap[0], pm(gm, ge)); cells.gap[1].textContent = f4(EX.gapL); cells.gap[2].textContent = f4(EX.gapC);
      cells.spec[0].textContent = "—"; cells.spec[1].textContent = `${f4(EX.El[0])}, ${f4(EX.El[1])}`; cells.spec[2].textContent = `${f4(EX.E[0])}, ${f4(EX.E[1])}`;
      if (cells.kink) { setPM(cells.kink[0], bKink.n ? (Number.isFinite(bKink.err) ? `${bKink.mean.toFixed(2)} ± ${bKink.err.toFixed(2)}` : `${bKink.mean.toFixed(2)} ± …`) : "…"); cells.kink[1].textContent = `≈ ${EX.kinkL.toFixed(2)} (dilute gas)`; cells.kink[2].textContent = `≈ ${EX.kinkC.toFixed(2)} (dilute gas)`; }
    }

    loop.onChange(() => updateReadout());
    let fcount = 0;
    function frame() {
      run(Math.round(spf.value));
      draw();
      if (++fcount % 6 === 0) updateReadout();
    }

    cv.onResize = draw; cvC.onResize = draw;
    k.onTheme(draw);
    bottom.style.display = corrC.value ? "" : "none";
    setup(false);
  },
});

})();
