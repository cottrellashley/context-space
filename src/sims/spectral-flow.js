/* sim: spectral-flow.js */
(function(){
/* Spectral flow: a massless Dirac fermion on a circle of length L threaded by flux Φ (charge 1, ħ = 1).
   A is the vector potential along the circle, Φ = ∮A dx, and the covariant derivative is ∂_x − iA, so E = −Φ̇/L.
   Antiperiodic boundary conditions give momenta k_n = (2π/L)(n + ½), and the one-particle energies are
     right-movers  E_R(n) = (2π/L)(n + ½) − Φ/L,      left-movers  E_L(n) = −(2π/L)(n + ½) + Φ/L.
   Occupations are fixed when the sea is filled (adiabatic), and charges are counted relative to the instantaneous
   vacuum: particles above zero minus holes below zero. One flux quantum moves one level of each ladder across zero,
   ΔQ_R = −1, ΔQ_L = +1: Q is conserved and Q_5 = Q_R − Q_L changes by −2. Units: E·L/2π and Φ/2π. */
TS.sim("spectral-flow", {
  title: "Spectral flow on a circle threaded by flux",
  hint: "drag across the left plot to change the flux",
  mount(root, opts, k) {
    const M = k.math;
    const XMIN = -1.5, XMAX = 2.5, EMAX = 3.2, NMAX = 12;
    let phi = M.clamp(opts.flux != null ? +opts.flux : 1.3, XMIN, XMAX);
    let phiRef = 0; // flux at which the Dirac sea was filled
    const ER = (n, f) => n + 0.5 - f, EL = (n, f) => -(n + 0.5) + f;
    const occR = (n) => n + 0.5 - phiRef < 0, occL = (n) => -(n + 0.5) + phiRef < 0;
    const fmtS = (q) => (q > 0 ? "+" : q < 0 ? "−" : "") + Math.abs(q);
    function charges(f) {
      let qR = 0, qL = 0;
      for (let n = -60; n <= 60; n++) {
        const er = ER(n, f), el = EL(n, f);
        if (occR(n) && er > 0) qR++; if (!occR(n) && er < 0) qR--;
        if (occL(n) && el > 0) qL++; if (!occL(n) && el < 0) qL--;
      }
      return { qR, qL };
    }

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.8), 260, 420);
    const cvL = k.canvas(left, { height: HT, drag: true }), cvR = k.canvas(right, { height: HT });
    const PL = k.plot(cvL, { x: [XMIN, XMAX], y: [-EMAX, EMAX], xlabel: "flux Φ/2π", ylabel: "energy  E·L/2π" });
    const PR = k.plot(cvR, { x: [-3.6, 3.6], y: [-EMAX, EMAX], xlabel: "momentum  k·L/2π", ylabel: "energy  E·L/2π" });

    const sl = k.slider(ui.controls, { label: "flux $\\Phi/2\\pi$", min: XMIN, max: XMAX, step: 0.001, value: phi, fmt: (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(3) });
    const anim = k.loop((dt) => {
      phi = Math.min(XMAX, phi + 0.22 * dt);
      sl.set(phi, true);
      drawAll();
      if (phi >= XMAX) anim.stop();
    }, { autoplay: false });
    k.playButton(ui.controls, anim, { run: "Thread flux", pause: "Pause" });
    k.button(ui.controls, "Refill the sea here", () => { const x = phi - 0.5; phiRef = Math.abs(x - Math.round(x)) < 1e-6 ? phi + 1e-4 : phi; drawAll(); });
    k.button(ui.controls, "Reset", () => { anim.stop(); phi = 0; phiRef = 0; sl.set(0, true); drawAll(); });
    const ro = k.readout(ui.readout);

    function levelLines(P, c) {
      for (let n = -NMAX; n <= NMAX; n++) {
        const r = occR(n), l = occL(n);
        P.line([XMIN, XMAX], [ER(n, XMIN), ER(n, XMAX)], { color: c.series[0], width: r ? 2 : 1.2, alpha: r ? 0.9 : 0.45, dash: r ? [] : [4, 4] });
        P.line([XMIN, XMAX], [EL(n, XMIN), EL(n, XMAX)], { color: c.series[1], width: l ? 2 : 1.2, alpha: l ? 0.9 : 0.45, dash: l ? [] : [4, 4] });
      }
    }
    function levelDot(P, x, y, filled, col, excited, c, dx) {
      if (Math.abs(y) > EMAX) return;
      const X = P.X(x) + (dx || 0), Y = P.Y(y), ctx = P === PL ? cvL.ctx : cvR.ctx;
      ctx.save();
      if (excited) { ctx.strokeStyle = c.mark; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, 9, 0, 7); ctx.stroke(); }
      ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(X, Y, 6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(X, Y, 4.5, 0, 7);
      if (filled) { ctx.fillStyle = col; ctx.fill(); } else { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.restore();
    }

    function drawLeft() {
      const c = k.colors();
      PL.clear().frame();
      PL.clip((ctx) => { ctx.fillStyle = c.alpha(c.accent, c.dark ? 0.1 : 0.06); ctx.fillRect(PL.rect.l, PL.Y(0), PL.rect.w, PL.rect.b - PL.Y(0)); });
      PL.hline(0, { color: c.muted, width: 1 });
      levelLines(PL, c);
      for (let m = Math.ceil(XMIN - 0.5); m + 0.5 <= XMAX; m++) PL.dot(m + 0.5, 0, { color: c.ink2, r: 2.5, ring: false });
      PL.vline(phiRef, { color: c.muted, dash: [2, 4] });
      PL.vline(phi, { color: c.ink2, width: 1.5, dash: [5, 4] });
      for (let n = -NMAX; n <= NMAX; n++) {
        const er = ER(n, phi), el = EL(n, phi);
        levelDot(PL, phi, er, occR(n), c.series[0], (occR(n) && er > 0) || (!occR(n) && er < 0), c, -6);
        levelDot(PL, phi, el, occL(n), c.series[1], (occL(n) && el > 0) || (!occL(n) && el < 0), c, 6);
      }
      PL.text(phiRef, EMAX, "sea filled", { color: c.muted, size: 10, align: "center", dy: 8 });
    }
    function drawRight() {
      const c = k.colors();
      PR.clear().frame();
      PR.clip((ctx) => { ctx.fillStyle = c.alpha(c.accent, c.dark ? 0.1 : 0.06); ctx.fillRect(PR.rect.l, PR.Y(0), PR.rect.w, PR.rect.b - PR.Y(0)); });
      PR.hline(0, { color: c.muted, width: 1 });
      PR.fn((x) => x - phi, { color: c.series[0], width: 2, alpha: 0.85 });
      PR.fn((x) => -x + phi, { color: c.series[1], width: 2, alpha: 0.85 });
      for (let n = -NMAX; n <= NMAX; n++) {
        const kn = n + 0.5;
        if (kn < -3.6 || kn > 3.6) continue;
        const er = ER(n, phi), el = EL(n, phi);
        levelDot(PR, kn, er, occR(n), c.series[0], (occR(n) && er > 0) || (!occR(n) && er < 0), c, 0);
        levelDot(PR, kn, el, occL(n), c.series[1], (occL(n) && el > 0) || (!occL(n) && el < 0), c, 0);
        if (!occR(n) && er < 0 && er > -EMAX) PR.text(kn, er, "hole", { color: c.mark, size: 11, dx: 12, align: "left" });
        if (occL(n) && el > 0 && el < EMAX) PR.text(kn, el, "particle", { color: c.mark, size: 11, dx: 12, align: "left" });
        if (occR(n) && er > 0 && er < EMAX) PR.text(kn, er, "particle", { color: c.mark, size: 11, dx: 12, align: "left" });
        if (!occL(n) && el < 0 && el > -EMAX) PR.text(kn, el, "hole", { color: c.mark, size: 11, dx: 12, align: "left" });
      }
      PR.text(-3.5, -EMAX + 0.25, "Dirac sea", { color: c.ink2, size: 11, align: "left" });
    }
    function readouts() {
      const q = charges(phi);
      ro.set("f", "flux threaded since the sea was filled, $\\Delta\\Phi/2\\pi$ =", (phi - phiRef < 0 ? "−" : "") + Math.abs(phi - phiRef).toFixed(3));
      ro.set("r", "$Q_R$ =", fmtS(q.qR));
      ro.set("l", "$Q_L$ =", fmtS(q.qL));
      ro.set("q", "$Q=Q_R+Q_L$ =", fmtS(q.qR + q.qL));
      ro.set("q5", "$Q_5=Q_R-Q_L$ =", fmtS(q.qR - q.qL));
    }
    function keys() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "right-movers $E=k-\\Phi/L$", color: c.series[0] },
        { label: "left-movers $E=-k+\\Phi/L$", color: c.series[1] },
        { label: "empty level", color: c.muted, dash: true },
        { label: "Dirac sea $E\\lt 0$", color: c.alpha(c.accent, 0.3), swatch: true },
        { label: "particle or hole relative to the vacuum", color: c.mark },
      ]);
    }
    function drawAll() { drawLeft(); drawRight(); readouts(); }

    const setFromX = (p) => { if (anim.running) anim.stop(); phi = M.clamp(PL.ix(p.x), XMIN, XMAX); sl.set(phi, true); drawAll(); };
    k.pointer(cvL, { down: setFromX, move: setFromX });
    k.hover(cvR, PR, (x) => {
      const c = k.colors(), n = Math.round(x - 0.5);
      if (Math.abs(x - (n + 0.5)) > 0.25) return [];
      return [
        { label: `right-mover n = ${n}${occR(n) ? ", filled" : ", empty"}`, value: (ER(n, phi) < 0 ? "−" : "") + Math.abs(ER(n, phi)).toFixed(3), color: c.series[0] },
        { label: `left-mover n = ${n}${occL(n) ? ", filled" : ", empty"}`, value: (EL(n, phi) < 0 ? "−" : "") + Math.abs(EL(n, phi)).toFixed(3), color: c.series[1] },
      ];
    });
    sl.on((v) => { if (anim.running) anim.stop(); phi = v; drawAll(); });
    cvL.onResize = drawLeft; cvR.onResize = drawRight;
    k.onTheme(() => { keys(); drawAll(); });
    keys(); drawAll();
  },
});

})();
