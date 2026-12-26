/* sim: ising.js */
(function(){
/* The 2D Ising model (J = k_B = 1) on a 243 × 243 periodic lattice, and its block-spin images.
   Updates: Wolff single-cluster moves (bonds between equal spins added with p = 1 − e^{−2/T}) or
   sequential single-spin Metropolis. Blocking: 3 × 3 majority rule, applied 1, 2, 3 times
   (81², 27², 9² block spins); the sum of 9 spins is odd, so the majority is always defined.
   Every level is drawn at the same physical size: you see the same piece of the system with
   less and less resolution. The chart tracks the nearest-neighbour correlation ⟨s_i s_j⟩ at each
   level; level 0 is checked against Onsager's exact energy, and ⟨|m|⟩ against Yang's formula. */
TS.sim("ising", {
  title: "Block spins on the 2D Ising model",
  hint: "move the temperature; compare the four panels",
  mount(root, opts, k) {
    const M = k.math;
    const L = 243, N = L * L, TC = 2 / Math.log(1 + Math.SQRT2);
    const SIZES = [243, 81, 27, 9];
    const lat = SIZES.map((n) => new Int8Array(n * n));
    const s = lat[0];
    const stack = new Int32Array(N);
    // sfc32 (128-bit state). The kit's 32-bit generator biases Wolff at T_c: E/N comes out 4σ too
    // low at L = 243 over 25 000 sweeps, the effect Ferrenberg, Landau and Wong found in 1992.
    const rng = (function (seed) {
      const sm = TS.rng(seed), u32 = () => (sm() * 4294967296) >>> 0;
      let a = u32(), b = u32(), c = u32(), d = 1;
      const f = function () { let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0; return (t >>> 0) / 4294967296; };
      for (let i = 0; i < 15; i++) f();
      return f;
    })(opts.seed || 271828);
    for (let i = 0; i < N; i++) s[i] = rng() < 0.5 ? 1 : -1;

    /* ---------- exact results (infinite lattice) ---------- */
    const ellK = (kk) => { let a = 1, b = Math.sqrt(1 - kk * kk); for (let i = 0; i < 60 && Math.abs(a - b) > 1e-15; i++) { const t = 0.5 * (a + b); b = Math.sqrt(a * b); a = t; } return Math.PI / (2 * a); };
    function onsager(T) {
      const K = 1 / T, s2 = Math.sinh(2 * K), c2 = Math.cosh(2 * K), t2 = Math.tanh(2 * K);
      const m = T < TC - 1e-9 ? Math.pow(1 - Math.pow(s2, -4), 0.125) : 0;
      const kk = (2 * s2) / (c2 * c2);
      const u = kk >= 1 - 1e-13 ? -1 / t2 : -(1 / t2) * (1 + (2 / Math.PI) * (2 * t2 * t2 - 1) * ellK(kk));
      return { m, u };
    }

    // Kaufman (1949): exact ln Z of the n × n periodic lattice, as four products over the
    // eigenvalues cosh γ_l = cosh 2K coth 2K − cos(lπ/n), γ_0 = 2K + ln tanh K. Checked against
    // brute-force enumeration at n = 4. E/N = −∂ ln Z/∂K / n².
    function lnZtorus(K, n) {
      const c0 = Math.cosh(2 * K) / Math.tanh(2 * K);
      const gam = (l) => (l === 0 ? 2 * K + Math.log(Math.tanh(K)) : Math.acosh(c0 - Math.cos((l * Math.PI) / n)));
      const terms = [];
      for (const [par, isCosh] of [[1, true], [1, false], [0, true], [0, false]]) {
        let sg = 1, lg = 0;
        for (let r = 0; r < n; r++) {
          const x = (n * gam(2 * r + par)) / 2, ax = Math.abs(x);
          if (isCosh) lg += ax + Math.log1p(Math.exp(-2 * ax));
          else { if (x === 0) { sg = 0; break; } lg += ax + Math.log1p(-Math.exp(-2 * ax)); if (x < 0) sg = -sg; }
        }
        terms.push([sg, lg]);
      }
      const mx = Math.max(...terms.map((t) => t[1]));
      let sum = 0; for (const [sg, lg] of terms) sum += sg * Math.exp(lg - mx);
      return Math.log(0.5) + ((n * n) / 2) * Math.log(2 * Math.sinh(2 * K)) + mx + Math.log(sum);
    }
    const exactCache = new Map();
    function exactFinite(T) {
      const key = T.toFixed(9);
      if (!exactCache.has(key)) { const K = 1 / T, h = 1e-6; exactCache.set(key, -(lnZtorus(K + h, L) - lnZtorus(K - h, L)) / (2 * h) / N); }
      return exactCache.get(key);
    }

    /* ---------- dynamics ---------- */
    function wolff(p) {
      const i0 = (rng() * N) | 0, sg = s[i0], ns = -sg;
      s[i0] = ns; stack[0] = i0;
      let sp = 1, size = 1;
      while (sp) {
        const i = stack[--sp], x = i % L, row = i - x;
        let j = x === L - 1 ? row : i + 1;
        if (s[j] === sg && rng() < p) { s[j] = ns; stack[sp++] = j; size++; }
        j = x === 0 ? row + L - 1 : i - 1;
        if (s[j] === sg && rng() < p) { s[j] = ns; stack[sp++] = j; size++; }
        j = i >= N - L ? i - N + L : i + L;
        if (s[j] === sg && rng() < p) { s[j] = ns; stack[sp++] = j; size++; }
        j = i < L ? i + N - L : i - L;
        if (s[j] === sg && rng() < p) { s[j] = ns; stack[sp++] = j; size++; }
      }
      return size;
    }
    function metropolisSweep(beta) {
      const w4 = Math.exp(-4 * beta), w8 = Math.exp(-8 * beta);
      for (let y = 0; y < L; y++) {
        const row = y * L, up = y === 0 ? N - L : row - L, dn = y === L - 1 ? 0 : row + L;
        for (let x = 0; x < L; x++) {
          const i = row + x;
          const h = s[x === L - 1 ? row : i + 1] + s[x === 0 ? row + L - 1 : i - 1] + s[up + x] + s[dn + x];
          const de = 2 * s[i] * h;
          if (de <= 0 || rng() < (de === 4 ? w4 : w8)) s[i] = -s[i];
        }
      }
    }
    // One sweep-equivalent between measurements. While equilibrating, flip about N spins and learn
    // the mean cluster size. While measuring, run a FIXED number of clusters: stopping on a flip
    // count would make the measurement times depend on the cluster sizes, which biases the
    // averages near T_c (an inspection paradox; it shifts E/N by 0.03 at L = 16).
    let clusterSum = 0, clusterCount = 0, eqSum = 0, eqCnt = 0, Mcl = 0;
    function sweep() {
      const T = Tsl.value;
      if (algo.value === "metropolis") { metropolisSweep(1 / T); return; }
      const p = 1 - Math.exp(-2 / T);
      if (eqLeft > 0 || !Mcl) {
        let flipped = 0;
        while (flipped < N) { const c = wolff(p); flipped += c; if (eqLeft <= EQ / 2) { eqSum += c; eqCnt++; } }
        if (eqLeft <= 1) Mcl = Math.max(1, Math.round(N / (eqCnt ? eqSum / eqCnt : N)));
        return;
      }
      for (let q = 0; q < Mcl; q++) { const c = wolff(p); clusterSum += c; clusterCount++; }
    }

    /* ---------- blocking and measurement ---------- */
    function block(src, Ls, dst) {
      const Ld = Ls / 3;
      for (let by = 0; by < Ld; by++) for (let bx = 0; bx < Ld; bx++) {
        let sum = 0, base = 3 * by * Ls + 3 * bx;
        for (let dy = 0; dy < 3; dy++, base += Ls) sum += src[base] + src[base + 1] + src[base + 2];
        dst[by * Ld + bx] = sum > 0 ? 1 : -1;
      }
    }
    function nn(a, n) {
      let c = 0;
      for (let y = 0; y < n; y++) {
        const row = y * n, dn = y === n - 1 ? 0 : row + n;
        for (let x = 0; x < n; x++) { const i = row + x; c += a[i] * (a[x === n - 1 ? row : i + 1] + a[dn + x]); }
      }
      return c / (2 * n * n);
    }
    function measure() {
      let m = 0;
      for (let i = 0; i < N; i++) m += s[i];
      for (let l = 1; l < 4; l++) block(lat[l - 1], SIZES[l - 1], lat[l]);
      const cs = [0, 1, 2, 3].map((l) => nn(lat[l], SIZES[l]));
      return { am: Math.abs(m) / N, e: -2 * cs[0], cs };
    }

    /* ---------- statistics: per-sample series, batch-mean errors ---------- */
    const EQ = 30, CAP = 40000;
    let samples, eqLeft;
    const history = [];
    function resetStats(archive) {
      if (archive && samples && samples.n >= 60) {
        const st = stats();
        history.push({ T: samples.T, cs: st.cs.map((x) => x.mean) });
        while (history.length > 4) history.shift();
      }
      samples = { T: Tsl ? Tsl.value : 0, n: 0, am: [], e: [], cs: [[], [], [], []] };
      eqLeft = EQ; eqSum = eqCnt = Mcl = clusterSum = clusterCount = 0;
    }
    function record(r) {
      if (eqLeft > 0) { eqLeft--; return; }
      if (samples.n >= CAP) return;
      samples.n++; samples.am.push(r.am); samples.e.push(r.e);
      for (let l = 0; l < 4; l++) samples.cs[l].push(r.cs[l]);
    }
    function meanErr(a) {
      const n = a.length;
      if (!n) return { mean: NaN, err: NaN };
      let s0 = 0; for (let i = 0; i < n; i++) s0 += a[i];
      const mean = s0 / n;
      const nb = 16;
      if (n < 2 * nb) return { mean, err: NaN };
      const bs = Math.floor(n / nb); let v = 0;
      for (let b = 0; b < nb; b++) { let t = 0; for (let i = b * bs; i < (b + 1) * bs; i++) t += a[i]; t /= bs; v += (t - mean) * (t - mean); }
      return { mean, err: Math.sqrt(v / (nb * (nb - 1))) };
    }
    function stats() { return { am: meanErr(samples.am), e: meanErr(samples.e), cs: samples.cs.map(meanErr) }; }

    /* ---------- card ---------- */
    const ui = k.card({});
    const top = k.h("div"), bottom = k.h("div");
    ui.stage.append(top, bottom);
    const GAP = 12, LAB = 20;
    const layout = (w) => {
      const four = w >= 600, cols = four ? 4 : 2;
      let S = Math.floor((w - (cols - 1) * GAP) / cols);
      // when there is room, snap to a whole number of device pixels per spin
      const dpr = Math.min(2.5, window.devicePixelRatio || 1), m = Math.floor((S * dpr) / L);
      if (m >= 1 && m * L >= 0.86 * S * dpr) S = (m * L) / dpr;
      const rows = four ? 1 : 2;
      return { S, cols, rows, h: Math.ceil(rows * (S + LAB) + (rows - 1) * GAP + 4) };
    };
    const cvA = k.canvas(top, { height: (w) => layout(w).h });
    const cvB = k.canvas(bottom, { height: (w) => M.clamp(Math.round(w * 0.3), 190, 240) });
    const P = k.plot(cvB, { x: [-0.25, 3.6], y: [0, 1], xticks: [0, 1, 2, 3], xfmt: (v) => ["243² spins", "81² blocks", "27² blocks", "9² blocks"][v] || "", ylabel: "⟨s s⟩ neighbours", pad: { r: 70 } });

    const Tsl = k.slider(ui.controls, { label: "temperature $T$", min: 1.2, max: 4.5, step: 0.005, value: opts.T || TC, fmt: (v) => `${v.toFixed(3)}  (T/T_c = ${(v / TC).toFixed(3)})` });
    // tick mark (and snap) at T_c
    const dl = k.h("datalist", { id: `ising-tc-${root.dataset.simIndex || 0}` }, k.h("option", { value: TC.toFixed(4) }));
    Tsl.el.append(dl); Tsl.input.setAttribute("list", dl.id);
    Tsl.input.step = "any"; Tsl.set(opts.T || TC, true);
    k.button(ui.controls, "T = T_c", () => Tsl.set(TC));
    const algo = k.select(ui.controls, { label: "updates", value: opts.algo === "metropolis" ? "metropolis" : "wolff", options: [{ value: "wolff", label: "Wolff clusters" }, { value: "metropolis", label: "Metropolis (single spins)" }] });
    const ro = k.readout(ui.readout);

    // offscreen images, one per level
    const offs = SIZES.map((n) => { const cv = document.createElement("canvas"); cv.width = n; cv.height = n; const g = cv.getContext("2d"); const img = g.createImageData(n, n); return { cv, g, img, px: new Uint32Array(img.data.buffer) }; });
    const pack = (rgb) => ((255 << 24) | (Math.round(rgb[2]) << 16) | (Math.round(rgb[1]) << 8) | Math.round(rgb[0])) >>> 0;

    function drawLattices() {
      const c = k.colors(), g = cvA.ctx, W = cvA.width;
      const up = pack(c.seqRGB(c.dark ? 0.9 : 0.82)), dn = pack(c.seqRGB(c.dark ? 0.1 : 0.06));
      const lay = layout(W);
      g.save();
      g.fillStyle = c.panel; g.fillRect(0, 0, W, cvA.height);
      g.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      g.textBaseline = "alphabetic";
      const names = ["243 × 243 spins", "blocked once: 81²", "twice: 27²", "three times: 9²"];
      const used = lay.cols * lay.S + (lay.cols - 1) * GAP, x0 = Math.max(0, (W - used) / 2);
      for (let l = 0; l < 4; l++) {
        const o = offs[l], a = lat[l], n = SIZES[l];
        for (let i = 0; i < n * n; i++) o.px[i] = a[i] > 0 ? up : dn;
        o.g.putImageData(o.img, 0, 0);
        const col = l % lay.cols, row = Math.floor(l / lay.cols);
        const x = x0 + col * (lay.S + GAP), y = row * (lay.S + LAB + GAP) + LAB;
        g.imageSmoothingEnabled = lay.S * cvA.dpr < n;   // average only when shrinking
        g.drawImage(o.cv, x, y, lay.S, lay.S);
        g.strokeStyle = c.rule; g.lineWidth = 1; g.strokeRect(x - 0.5, y - 0.5, lay.S + 1, lay.S + 1);
        g.fillStyle = c.ink2; g.textAlign = "left";
        g.fillText(names[l], x, y - 6);
        if (l > 0) { g.fillStyle = c.muted; g.textAlign = "right"; g.fillText(`b = ${Math.pow(3, l)}`, x + lay.S, y - 6); }
      }
      g.restore();
    }

    function drawChart() {
      const c = k.colors(), st = stats(), T = Tsl.value;
      const lo = Math.min(0, ...st.cs.map((x) => (Number.isFinite(x.mean) ? x.mean - 0.05 : 0)), ...history.flatMap((h) => h.cs.map((v) => v - 0.05)));
      P.set({ y: [Math.max(-0.3, lo), 1] }).clear().frame();
      const xs = [0, 1, 2, 3], labels = [];
      // earlier temperatures, faint
      history.forEach((h, i) => {
        const col = c.mix(c.series[1 + (i % 4)], c.panel, 0.25);
        P.line(xs, h.cs, { color: col, width: 1.5, alpha: 0.85 });
        for (let l = 0; l < 4; l++) P.dot(l, h.cs[l], { color: col, r: 3 });
        labels.push({ y: P.Y(h.cs[3]), text: `T = ${h.T.toFixed(2)}`, bold: false });
      });
      // exact level-0 value for this T (infinite lattice)
      const ex = onsager(T);
      const ex0 = -exactFinite(T) / 2;
      P.line([-0.2, 0.2], [ex0, ex0], { color: c.ink, width: 2, dash: [4, 3] });
      // this run
      const ys = st.cs.map((x) => x.mean);
      if (ys.every(Number.isFinite)) {
        P.clip((g) => {
          g.strokeStyle = c.series[0]; g.lineWidth = 1.5;
          for (let l = 0; l < 4; l++) {
            const e = st.cs[l].err; if (!Number.isFinite(e)) continue;
            const X = P.X(l); g.beginPath(); g.moveTo(X, P.Y(ys[l] - e)); g.lineTo(X, P.Y(ys[l] + e)); g.moveTo(X - 4, P.Y(ys[l] - e)); g.lineTo(X + 4, P.Y(ys[l] - e)); g.moveTo(X - 4, P.Y(ys[l] + e)); g.lineTo(X + 4, P.Y(ys[l] + e)); g.stroke();
          }
        });
        P.line(xs, ys, { color: c.series[0], width: 2 });
        for (let l = 0; l < 4; l++) P.dot(l, ys[l], { color: c.series[0], r: 4 });
        labels.push({ y: P.Y(ys[3]), text: `T = ${T.toFixed(2)}`, bold: true });
      } else {
        P.text(1.5, 0.5, eqLeft > 0 ? "equilibrating…" : "collecting samples…", { align: "center", color: c.muted });
      }
      // end labels, nudged apart so they never overlap
      labels.sort((u, v) => u.y - v.y);
      for (let i = 1; i < labels.length; i++) labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 13);
      const over = labels.length ? labels[labels.length - 1].y - (P.rect.b - 4) : 0;
      if (over > 0) labels.forEach((l) => (l.y -= over));
      const ff = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      for (const l of labels) P.text(P.X(3) + 10, l.y, l.text, { px: true, size: 11, color: l.bold ? c.ink : c.ink2, font: `${l.bold ? 600 : 400} 12px ${ff}` });
      k.key(ui.key, [
        { label: "spin up", color: c.seq(c.dark ? 0.9 : 0.82), swatch: true },
        { label: "spin down", color: c.seq(c.dark ? 0.1 : 0.06), swatch: true },
        { label: "$\\langle s_is_j\\rangle$ at each blocking level, this $T$ (±1σ)", color: c.series[0] },
        ...(history.length ? [{ label: "earlier temperatures", color: c.mix(c.series[1], c.panel, 0.25) }] : []),
        { label: "exact, level 0 (Kaufman, L = 243)", color: c.ink, dash: true },
      ]);
      const f = (x, d) => (Number.isFinite(x.mean) ? x.mean.toFixed(d) + (Number.isFinite(x.err) ? ` ± ${x.err.toFixed(d)}` : "") : "—");
      ro.set("am", "$\\langle|m|\\rangle$ =", `${f(st.am, 4)}   (L = ∞: ${ex.m.toFixed(4)})`);
      ro.set("e", "$E/N$ =", `${f(st.e, 4)}   (exact: ${exactFinite(T).toFixed(4)} for L = 243, ${ex.u.toFixed(4)} for L = ∞)`);
      ro.set("n", "samples:", samples.n ? `${samples.n} sweeps` : eqLeft > 0 ? `equilibrating (${eqLeft})` : "0");
      if (algo.value === "wolff" && clusterCount) ro.set("cl", "mean cluster:", `${Math.round(clusterSum / clusterCount)} spins`);
      else ro.set("cl", "mean cluster:", "—");
    }
    function draw() { drawLattices(); drawChart(); }

    const loop = k.loop(() => {
      for (let r = 0; r < 2; r++) { sweep(); record(measure()); }
      draw();
    }, { autoplay: true });
    k.playButton(ui.controls, loop, { run: "Run", pause: "Pause" });

    // With the loop paused, still show what a new temperature looks like.
    function burst(nEq, nMeas) {
      for (let i = 0; i < nEq + nMeas; i++) { sweep(); record(measure()); }
    }
    // While paused, equilibrate in one burst once the slider settles (a burst costs ~0.1 s).
    let pending = 0;
    k.defer(() => clearTimeout(pending));
    const settle = (nMeas) => { clearTimeout(pending); pending = setTimeout(() => { if (!loop.running) { burst(EQ, nMeas); draw(); } }, 150); };
    Tsl.on(() => { resetStats(true); if (!loop.running) settle(40); draw(); });
    algo.on(() => { resetStats(false); if (!loop.running) settle(20); draw(); });

    resetStats(false);
    burst(EQ, 40);     // a meaningful first frame, even without animation
    cvA.onResize = draw; cvB.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
