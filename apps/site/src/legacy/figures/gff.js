/* sim: gff.js */
(function(){
/* A Gaussian free field on an N×N periodic lattice (spacing 1), S = ½ Σ_x [ Σ_μ (φ_{x+μ} − φ_x)² + m² φ_x² ].
   In Fourier space the modes are independent: ⟨|φ̃_k|²⟩ = N²/ω_k with ω_k = k̂² + m², k̂² = 4 sin²(k₁/2) + 4 sin²(k₂/2).
   Sampling: φ̃_k = N ω_k^{−1/2} ξ_k with Hermitian complex Gaussian ξ, then an inverse FFT.
   Dynamics (stochastic quantization): each mode is an Ornstein–Uhlenbeck process, dφ_k/dt = −ω_k φ_k + √2 η_k,
   integrated exactly over each step, so its stationary law is exactly the free field.
   The k = 0 mode (the spatial average) is removed: on a periodic box its variance 1/(N²m²) blows up as m → 0. */
TS.sim("gff", {
  title: "A free field, sampled and set in motion",
  hint: "slide the mass down and watch the blobs grow",
  mount(root, opts, k) {
    const M = k.math, N = 128, N2 = N * N, LOG = 7;

    /* ---------- radix-2 FFT ---------- */
    const rev = new Uint16Array(N);
    for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < LOG; b++) r |= ((i >> b) & 1) << (LOG - 1 - b); rev[i] = r; }
    const cosT = new Float64Array(N / 2), sinT = new Float64Array(N / 2);
    for (let i = 0; i < N / 2; i++) { cosT[i] = Math.cos((2 * Math.PI * i) / N); sinT[i] = Math.sin((2 * Math.PI * i) / N); }
    const tr = new Float64Array(N), ti = new Float64Array(N);
    function fft1(re, im, off, stride, sign) {
      for (let i = 0; i < N; i++) { const s = off + i * stride; tr[rev[i]] = re[s]; ti[rev[i]] = im[s]; }
      for (let size = 2; size <= N; size <<= 1) {
        const half = size >> 1, step = N / size;
        for (let st = 0; st < N; st += size) {
          for (let j = 0; j < half; j++) {
            const wr = cosT[j * step], wi = sign * sinT[j * step], a = st + j, b = a + half;
            const xr = tr[b] * wr - ti[b] * wi, xi = tr[b] * wi + ti[b] * wr;
            tr[b] = tr[a] - xr; ti[b] = ti[a] - xi; tr[a] += xr; ti[a] += xi;
          }
        }
      }
      for (let i = 0; i < N; i++) { const s = off + i * stride; re[s] = tr[i]; im[s] = ti[i]; }
    }
    // sign = +1: Σ_k e^{+ik·x} (unnormalised inverse transform)
    function fft2(re, im, sign) { for (let r = 0; r < N; r++) fft1(re, im, r * N, 1, sign); for (let c = 0; c < N; c++) fft1(re, im, c, N, sign); }

    /* ---------- lattice momenta, the partner of each mode under k → −k ---------- */
    const K2 = new Float64Array(N2), partner = new Int32Array(N2);
    const s2 = new Float64Array(N); for (let i = 0; i < N; i++) s2[i] = 4 * Math.sin((Math.PI * i) / N) ** 2;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { K2[i * N + j] = s2[i] + s2[j]; partner[i * N + j] = ((N - i) % N) * N + ((N - j) % N); }
    const k2min = s2[1];

    /* ---------- state ---------- */
    const fr = new Float64Array(N2), fi = new Float64Array(N2);      // φ̃_k
    const wr = new Float64Array(N2), wi = new Float64Array(N2);      // work arrays for the transform
    const phi = new Float64Array(N2);
    const dec = new Float64Array(N2), amp = new Float64Array(N2);
    const rng = TS.rng(1123);
    let m, m2, tL = 0, G0 = null, sigma = 1, nAvg = 0;
    const Cacc = new Float64Array(N / 2 + 1), Cnow = new Float64Array(N / 2 + 1);
    const P1 = new Float64Array(N);

    // add Hermitian complex Gaussian noise ξ_k (⟨|ξ_k|²⟩ = 1, ξ_{−k} = ξ_k*) times a per-mode amplitude
    function addNoise(scale) {
      for (let id = 1; id < N2; id++) {
        const pid = partner[id];
        if (pid < id) continue;
        if (pid === id) { fr[id] += scale[id] * rng.normal(); continue; }
        const g1 = rng.normal() * Math.SQRT1_2, g2 = rng.normal() * Math.SQRT1_2;
        fr[id] += scale[id] * g1; fi[id] += scale[id] * g2; fr[pid] += scale[id] * g1; fi[pid] -= scale[id] * g2;
      }
      fr[0] = 0; fi[0] = 0;
    }
    function resample() {
      fr.fill(0); fi.fill(0);
      for (let id = 1; id < N2; id++) amp[id] = N / Math.sqrt(K2[id] + m2);
      addNoise(amp);
      setRates();
      resetStats(); synth(); draw();
    }
    function setRates() {
      const dt = speed.value;
      for (let id = 1; id < N2; id++) { const w = K2[id] + m2, e = Math.exp(-w * dt); dec[id] = e; amp[id] = N * Math.sqrt((1 - e * e) / w); }
    }
    // a step of exact Ornstein–Uhlenbeck evolution for every mode
    function evolve() {
      for (let id = 1; id < N2; id++) { fr[id] *= dec[id]; fi[id] *= dec[id]; }
      addNoise(amp);
      tL += speed.value;
    }
    function synth() {
      wr.set(fr); wi.set(fi);
      fft2(wr, wi, 1);
      const inv = 1 / N2;
      for (let id = 0; id < N2; id++) phi[id] = wr[id] * inv;
    }
    // C(r) along both lattice axes from the power spectrum: C(r) = N⁻⁴ Σ_k |φ̃_k|² cos(k·r)
    function measure() {
      P1.fill(0);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const id = i * N + j, p = fr[id] * fr[id] + fi[id] * fi[id]; P1[i] += 0.5 * p; P1[j] += 0.5 * p; }
      for (let r = 0; r <= N / 2; r++) { let s = 0; for (let i = 0; i < N; i++) s += P1[i] * cosT2(i * r); Cnow[r] = s / (N2 * N2); }
      for (let r = 0; r <= N / 2; r++) Cacc[r] += Cnow[r];
      nAvg++;
    }
    const cosFull = new Float64Array(N); for (let i = 0; i < N; i++) cosFull[i] = Math.cos((2 * Math.PI * i) / N);
    const cosT2 = (n) => cosFull[n % N];
    function resetStats() { Cacc.fill(0); nAvg = 0; }

    // exact lattice propagator without the zero mode, along an axis
    function exactG() {
      const Q = new Float64Array(N);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (!i && !j) continue; Q[i] += 1 / (K2[i * N + j] + m2); }
      const g = new Float64Array(N / 2 + 1);
      for (let r = 0; r <= N / 2; r++) { let s = 0; for (let i = 0; i < N; i++) s += Q[i] * cosT2(i * r); g[r] = s / N2; }
      return g;
    }
    // K₀ (Abramowitz & Stegun 9.8.5–9.8.6)
    function K0(x) {
      if (x <= 2) {
        const t = x / 3.75, t2 = t * t, y = (x * x) / 4;
        const I0 = 1 + t2 * (3.5156229 + t2 * (3.0899424 + t2 * (1.2067492 + t2 * (0.2659732 + t2 * (0.0360768 + t2 * 0.0045813)))));
        return -Math.log(x / 2) * I0 + (-0.57721566 + y * (0.4227842 + y * (0.23069756 + y * (0.0348859 + y * (0.00262698 + y * (0.0001075 + y * 0.0000074))))));
      }
      const y = 2 / x;
      return (Math.exp(-x) / Math.sqrt(x)) * (1.25331414 + y * (-0.07832358 + y * (0.02189568 + y * (-0.01062446 + y * (0.00587872 + y * (-0.0025154 + y * 0.00053208))))));
    }

    /* ---------- card ---------- */
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.8), 270, 400);
    const cvF = k.canvas(left, { height: (w) => M.clamp(Math.round(w < 520 ? w + 50 : w * 0.8), 270, 420) }), cvC = k.canvas(right, { height: H });
    const P = k.plot(cvC, { x: [0, N / 2], y: [0, 1], xlabel: "distance r (lattice spacings)", ylabel: "C(r) = ⟨φ(0) φ(r)⟩" });
    const mS = k.slider(ui.controls, { label: "mass $m$", min: 0.005, max: 2, log: true, value: opts.m || 0.1, fmt: (v) => TS.fmt(v, 2) });
    const speed = k.slider(ui.controls, { label: "Langevin time per frame", min: 0.02, max: 5, log: true, value: opts.dt || 0.5, fmt: (v) => TS.fmt(v, 2) });
    const loop = k.loop(() => { evolve(); synth(); measure(); draw(); });
    k.playButton(ui.controls, loop);
    k.button(ui.controls, "Resample", () => resample());
    const logC = k.check(ui.controls, { label: "log scale", value: false });
    const ro = k.readout(ui.readout);
    const off = k.h("canvas", { width: N, height: N });
    const octx = off.getContext("2d"), img = octx.createImageData(N, N), pix = new Uint32Array(img.data.buffer);
    let lut = null;
    function makeLut(c) {
      lut = new Uint32Array(257);
      for (let i = 0; i <= 256; i++) { const [r, g, b] = c.divRGB(i / 128 - 1); lut[i] = (255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r); }
    }

    function setMass(v) {
      const old2 = m2;
      m = v; m2 = v * v;
      if (old2 != null) {
        // rescale every mode so the current sample becomes an exact sample of the new law (each mode is Gaussian)
        for (let id = 1; id < N2; id++) { const s = Math.sqrt((K2[id] + old2) / (K2[id] + m2)); fr[id] *= s; fi[id] *= s; }
      }
      G0 = exactG(); sigma = Math.sqrt(G0[0]);
      setRates(); resetStats(); synth(); measure();
    }

    function drawField(c) {
      const ctx = cvF.ctx, W = cvF.width, Hh = cvF.height;
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, Hh);
      if (!lut) makeLut(c);
      const sc = 128 / (2.5 * sigma);
      for (let id = 0; id < N2; id++) { let q = Math.round(phi[id] * sc + 128); q = q < 0 ? 0 : q > 256 ? 256 : q; pix[id] = lut[q]; }
      octx.putImageData(img, 0, 0);
      const side = Math.min(W - 16, Hh - 50), x0 = Math.round((W - side) / 2), y0 = 8;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, x0, y0, side, side);
      ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.strokeRect(x0 - 0.5, y0 - 0.5, side + 1, side + 1);
      // correlation length bar
      const xi = 1 / m, px = (side / N) * xi, font = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      ctx.font = `13px ${font}`; ctx.textBaseline = "middle";
      const yb = y0 + side + 16;
      if (xi <= N) {
        ctx.fillStyle = c.ink; ctx.fillRect(x0, yb - 2, Math.max(2, px), 4);
        ctx.fillStyle = c.ink2; ctx.textAlign = "left";
        ctx.fillText(`ξ = 1/m = ${TS.fmt(xi, 3)} sites`, x0 + Math.max(2, px) + 8, yb);
      } else {
        ctx.fillStyle = c.ink2; ctx.textAlign = "left";
        ctx.fillText(`ξ = 1/m = ${TS.fmt(xi, 3)} sites, larger than the box`, x0, yb);
      }
      ctx.textAlign = "left"; ctx.fillStyle = c.muted;
      ctx.fillText(`${N} × ${N} periodic lattice`, x0, yb + 19);
    }

    function drawC(c) {
      const g = G0, R = N / 2, lg = logC.value;
      const mean = new Float64Array(R + 1); for (let r = 0; r <= R; r++) mean[r] = nAvg ? Cacc[r] / nAvg : Cnow[r];
      let lo = Math.min(0, ...g), hi = g[0];
      for (let r = 0; r <= R; r++) { lo = Math.min(lo, mean[r]); hi = Math.max(hi, mean[r]); }
      if (lg) P.set({ ylog: true, y: [Math.max(g[0] * 1e-4, Math.min(...Array.from(g).filter((v) => v > 0)) * 0.5), g[0] * 1.6] });
      else P.set({ ylog: false, y: [lo - 0.05 * (hi - lo), hi + 0.08 * (hi - lo)] });
      P.clear().frame();
      if (!lg) P.hline(0, { color: c.muted });
      const xi = 1 / m;
      if (xi < R) P.vline(xi, { color: c.flow, width: 1.5, dash: [5, 4] });
      const showK0 = xi <= N / 8;
      const z = 1 / (N2 * m2);
      if (showK0) P.fn((r) => (r > 0.3 ? K0(m * r) / (2 * Math.PI) - z : NaN), { color: c.muted, width: 2, dash: [6, 5] });
      const rs = [], gs = []; for (let r = 0; r <= R; r++) { rs.push(r); gs.push(g[r]); }
      P.line(rs, gs, { color: c.ink, width: 2 });
      for (let r = 0; r <= R; r += r < 16 ? 1 : 2) if (!lg || mean[r] > 0) P.dot(r, mean[r], { color: c.series[1], r: 3 });
      if (xi < R) { const yv = lg ? P.opt.y[1] / 1.2 : P.opt.y[1] - 0.06 * (P.opt.y[1] - P.opt.y[0]); P.text(xi, yv, " ξ = 1/m", { color: c.flow, size: 11, align: "left", dx: 4 }); }
      k.key(ui.key, [
        { label: "field $\\varphi$, in units of its standard deviation (diverging scale)", color: c.div(-0.8), swatch: true },
        { label: "measured $C(r)$, averaged since the last change", color: c.series[1] },
        { label: "exact lattice propagator", color: c.ink },
        ...(showK0 ? [{ label: "continuum $K_0(mr)/2\\pi-1/(N^2m^2)$", color: c.muted, dash: true }] : []),
      ]);
    }

    function draw() {
      const c = k.colors();
      drawField(c); drawC(c);
      const meas = nAvg ? Cacc[0] / nAvg : Cnow[0];
      ro.set("xi", "correlation length $\\xi=1/m$:", `${TS.fmt(1 / m, 3)} lattice spacings`);
      ro.set("p2", "$\\langle\\varphi^2\\rangle$:", `${meas.toFixed(4)}  (exact ${G0[0].toFixed(4)})`);
      ro.set("t", "Langevin time:", TS.fmt(tL, 3));
      ro.set("tau", "slowest mode relaxes in $1/(\\hat k^2_{\\min}+m^2)$:", TS.fmt(1 / (k2min + m2), 3));
    }

    mS.on((v) => { setMass(v); draw(); });
    speed.on(() => setRates());
    logC.on(draw);
    cvF.onResize = draw; cvC.onResize = draw;
    k.onTheme((c) => { lut = null; draw(); });
    m2 = null;
    m = mS.value; m2 = m * m; G0 = exactG(); sigma = Math.sqrt(G0[0]);
    resample();
  },
});

})();
