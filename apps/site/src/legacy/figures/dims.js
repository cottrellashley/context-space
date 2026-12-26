/* sim: dims.js */
(function(){
/* Scaling dimensions and power counting.
   Card 1: mass dimensions of couplings as functions of the spacetime dimension d,
     [φ] = (d−2)/2,  [g_n] = d − n(d−2)/2 for φ^n,  [e] = [y] = (4−d)/2,  [G_F] = [G_N] = 2−d,
     as lines against d and as bars at the chosen d (relevant > 0, marginal = 0, irrelevant < 0).
   Card 2: power counting in φ^n theory. For E external legs and V vertices,
     I = (nV − E)/2,  L = I − V + 1,  ω = dL − 2I = d − (d−2)E/2 − [g_n]V. */
TS.sim("dims", {
  title: "Scaling dimensions against d",
  hint: "drag d, or jump to 2, 3, 4, 6",
  mount(root, opts, k) {
    const M = k.math;
    const DMIN = 1, DMAX = 7, YMIN = -6, YMAX = 6, BMIN = -8, BMAX = 6;
    const EPS = 1e-9;
    const gdim = (n, d) => d - (n * (d - 2)) / 2;
    const fphi = (d) => (d - 2) / 2;
    const SUP = (n) => TS.sup(n);

    // Lines (identical dimensions share a line) and bars (one row per coupling).
    const LINES = [3, 4, 5, 6, 7, 8].map((n, i) => ({ n, label: "φ" + SUP(n), f: (d) => gdim(n, d), s: i }));
    LINES.push({ label: "e, y", f: (d) => (4 - d) / 2, s: 6 });
    LINES.push({ label: "G_F, G_N", f: (d) => 2 - d, s: 7 });
    const BARS = [3, 4, 5, 6, 7, 8].map((n, i) => ({ n, label: "φ" + SUP(n), note: n === 3 ? "cubic" : n === 4 ? "quartic" : "", f: (d) => gdim(n, d), s: i }));
    BARS.push({ label: "e", note: "QED charge", f: (d) => (4 - d) / 2, s: 6 });
    BARS.push({ label: "y", note: "Yukawa", f: (d) => (4 - d) / 2, s: 6 });
    BARS.push({ label: "G_F", note: "Fermi", f: (d) => 2 - d, s: 7 });
    BARS.push({ label: "G_N", note: "Newton", f: (d) => 2 - d, s: 7 });
    const cls = (v) => (v > 0.005 ? "relevant" : v < -0.005 ? "irrelevant" : "marginal");
    const sgn = (v) => (Math.abs(v) < 0.005 ? "0" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(2));

    // Canvas text with subscripts: "G_F" draws F as a subscript. Halo like the kit's P.text.
    const FONT = () => getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
    function rtext(ctx, x, y, str, o = {}) {
      const c = k.colors(), size = o.size || 11, w8 = o.bold ? "600 " : "";
      const segs = [];
      for (let i = 0; i < str.length; i++) {
        if (str[i] === "_" && i + 1 < str.length) { segs.push({ t: str[i + 1], sub: true }); i++; }
        else if (segs.length && !segs[segs.length - 1].sub) segs[segs.length - 1].t += str[i];
        else segs.push({ t: str[i], sub: false });
      }
      ctx.save();
      const fnt = (sub) => `${w8}${sub ? size * 0.78 : size}px ${FONT()}`;
      let W = 0; for (const sg of segs) { ctx.font = fnt(sg.sub); sg.w = ctx.measureText(sg.t).width; W += sg.w; }
      let X = o.align === "right" ? x - W : o.align === "center" ? x - W / 2 : x;
      ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      for (const sg of segs) {
        ctx.font = fnt(sg.sub); const Y = y + (sg.sub ? size * 0.28 : 0);
        if (o.halo !== false) { ctx.lineWidth = 4; ctx.strokeStyle = c.panel; ctx.strokeText(sg.t, X, Y); }
        ctx.fillStyle = o.color || c.ink; ctx.fillText(sg.t, X, Y); X += sg.w;
      }
      ctx.restore();
    }

    /* ================= card 1: dimensions ================= */
    const ui = k.card({ cols: true, title: "Scaling dimensions against d" });
    const colL = k.h("div"), colR = k.h("div");
    ui.stage.append(colL, colR);
    const H = (w) => M.clamp(Math.round(w * 0.74), 270, 360);
    const cvA = k.canvas(colL, { height: H }), cvB = k.canvas(colR, { height: H });
    const pA = k.plot(cvA, { x: [DMIN, DMAX], y: [YMIN, YMAX], xlabel: "spacetime dimension d", ylabel: "mass dimension", pad: { r: 70 }, xticks: [1, 2, 3, 4, 5, 6, 7] });
    const pB = k.plot(cvB, { x: [BMIN, BMAX], y: [0, BARS.length], xlabel: "mass dimension at this d", yticks: [], pad: { l: 92, r: 104 } });

    const dS = k.slider(ui.controls, { label: "dimension $d$", min: DMIN, max: DMAX, step: 0.01, value: opts.d != null ? opts.d : 4, fmt: (v) => v.toFixed(2), id: "d" });
    const presets = [2, 3, 4, 6].map((v) => k.button(ui.controls, `d = ${v}`, () => dS.set(v)));
    const ro = k.readout(ui.readout);

    /* ================= card 2: power counting ================= */
    const ui2 = k.card({ title: "Power counting, diagram by diagram", hint: "click a cell, or use the sliders" });
    ui2.card.style.marginTop = "14px";
    const gridHost = k.h("div");
    ui2.stage.append(gridHost);
    const EMAX = 8, VMAX = 8;
    const cvG = k.canvas(gridHost, { height: (w) => (w < 480 ? 300 : 286) });
    const theory = k.select(ui2.controls, {
      label: "theory",
      options: [{ value: "3", label: "φ³" }, { value: "4", label: "φ⁴" }, { value: "6", label: "φ⁶" }],
      value: String(opts.n || 4),
    });
    const dS2 = k.slider(ui2.controls, { label: "dimension $d$", min: DMIN, max: DMAX, step: 0.01, value: dS.value, fmt: (v) => v.toFixed(2), id: "d2" });
    const ES = k.slider(ui2.controls, { label: "external legs $E$", min: 0, max: EMAX, step: 1, value: opts.E != null ? opts.E : 4, fmt: (v) => String(Math.round(v)) });
    const VS = k.slider(ui2.controls, { label: "vertices $V$", min: 1, max: VMAX, step: 1, value: opts.V || 2, fmt: (v) => String(Math.round(v)) });
    const ro2 = k.readout(ui2.readout);

    // Diagram bookkeeping for φ^n with E external legs and V vertices.
    function diagram(n, d, E, V) {
      const twoI = n * V - E;
      if (twoI < 0 || twoI % 2) return { kind: "none" };
      const I = twoI / 2, L = I - V + 1;
      if (L < 0) return { kind: "none" };
      const w = d * L - 2 * I;
      return { kind: L === 0 ? "tree" : "loop", I, L, w };
    }
    const fmtW = (w) => { const r = Math.round(w); return Math.abs(w - r) < 1e-6 ? String(r).replace("-", "−") : w.toFixed(2).replace("-", "−"); };
    const degName = (w) => { const r = Math.round(w); if (Math.abs(w - r) > 1e-6) return w >= 0 ? "power-law" : "convergent"; return w < 0 ? "convergent" : ["logarithmic", "linear", "quadratic", "cubic", "quartic"][r] || `degree ${r}`; };

    // Which amplitudes diverge, summarized by E. ω = A − gV with A = d − (d−2)E/2.
    function summary(n, d) {
      const g = gdim(n, d), out = [];
      for (let E = 0; E <= 12; E++) {
        const A = d - ((d - 2) * E) / 2;
        const okV = (V) => V >= 1 && (n * V - E) % 2 === 0 && (n - 2) * V >= E; // a graph with at least one loop
        let V1 = 1; while (V1 < 64 && !okV(V1)) V1++;                              // fewest vertices for a loop graph
        if (!okV(V1)) continue;                                                     // e.g. odd E in φ⁴: no graphs at all
        if (g > EPS) {                                                              // ω falls with V
          let V = Math.floor((A + EPS) / g); while (V >= V1 && !okV(V)) V--;
          if (V < V1) continue;
          out.push(V === V1 ? `E=${E} (V=${V})` : `E=${E} (V≤${V})`);
        } else if (g < -EPS) {                                                      // ω grows with V
          let V = Math.max(V1, A >= 0 ? 1 : Math.ceil((-A - EPS) / -g)); while (!okV(V)) V++;
          out.push(`E=${E} (V≥${V})`);
        } else if (A >= -EPS) out.push(`E=${E}`);                                  // ω independent of V
      }
      if (!out.length) return "none: every loop integral converges";
      if (Math.abs(g) <= EPS) return out.join(", ") + " at every order";
      if (g > 0) return "only " + out.join(", ");
      return out.slice(0, 6).join(", ") + ", … every E diverges at high enough order";
    }

    /* ---------- drawing card 1 ---------- */
    function drawA() {
      const c = k.colors(), d = dS.value, nSel = +theory.value;
      pA.clear().frame();
      const R = pA.rect;
      // classification bands, with words (never colour alone)
      pA.clip((ctx) => {
        ctx.fillStyle = c.alpha(c.div(1), 0.07); ctx.fillRect(R.l, R.t, R.w, pA.Y(0) - R.t);
        ctx.fillStyle = c.alpha(c.div(-1), 0.07); ctx.fillRect(R.l, pA.Y(0), R.w, R.b - pA.Y(0));
      });
      const wide = R.w > 380;
      pA.text(R.l + 8, R.t + 12, wide ? "relevant (grows toward the infrared)" : "relevant", { px: true, color: c.ink2, size: 11 });
      pA.text(R.l + 8, R.b - 12, wide ? "irrelevant (dies away in the infrared)" : "irrelevant", { px: true, color: c.ink2, size: 11 });
      pA.hline(0, { color: c.ink2, width: 1.2 });
      for (const v of [2, 3, 4, 6]) pA.vline(v, { color: c.muted, dash: [2, 4] });
      // [φ]
      pA.fn(fphi, { color: c.ink, width: 1.5, dash: [6, 4] });
      // couplings
      const ends = [];
      for (const Ln of LINES) {
        const hi = Ln.n === nSel;
        pA.fn(Ln.f, { color: c.series[Ln.s], width: hi ? 3.2 : 2 });
        const yEnd = Ln.f(DMAX);
        if (yEnd >= YMIN) ends.push({ y: pA.Y(yEnd), label: Ln.label, col: c.series[Ln.s] });
        else { // exits through the bottom edge
          const slope = (Ln.f(DMAX) - Ln.f(DMIN)) / (DMAX - DMIN), dx = DMIN + (YMIN - Ln.f(DMIN)) / slope;
          rtext(cvA.ctx, pA.X(dx) - 3, pA.Y(YMIN) - 9, Ln.label, { align: "right" });
        }
      }
      ends.push({ y: pA.Y(fphi(DMAX)), label: "[φ]", col: c.ink });
      ends.sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
      for (const e of ends) {
        rtext(cvA.ctx, R.r + 6, e.y, e.label);
      }
      // current d
      pA.vline(d, { color: c.accent, width: 1.5 });
      for (const Ln of LINES) { const v = Ln.f(d); if (v >= YMIN && v <= YMAX) pA.dot(d, v, { color: c.series[Ln.s], r: 3.5 }); }
      pA.dot(d, fphi(d), { color: c.ink, r: 3.5 });
    }

    function hatch(ctx, x, y, w, h, col) {
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.9; ctx.beginPath();
      for (let s = -h; s < w + h; s += 6) { ctx.moveTo(x + s, y + h); ctx.lineTo(x + s + h, y); }
      ctx.stroke(); ctx.restore();
    }
    function drawB() {
      const c = k.colors(), d = dS.value, ctx = cvB.ctx, nSel = +theory.value;
      pB.clear().frame();
      const R = pB.rect, nb = BARS.length;
      pB.vline(0, { color: c.ink2, width: 1.2 });
      BARS.forEach((b, i) => {
        const v = b.f(d), yc = nb - i - 0.5, Y = pB.Y(yc), bh = Math.min(16, (R.h / nb) * 0.62);
        const vc = M.clamp(v, BMIN, BMAX), x0 = pB.X(0), x1 = pB.X(vc);
        const k3 = cls(v), sel = b.n === nSel;
        // label column
        rtext(ctx, R.l - 8, Y, b.label + (b.note ? "  " + b.note : ""), { align: "right", color: sel ? c.ink : c.ink2, size: 11.5, bold: sel });
        if (k3 === "relevant") {
          ctx.fillStyle = c.div(0.85); ctx.globalAlpha = 0.85; ctx.fillRect(x0, Y - bh / 2, x1 - x0, bh); ctx.globalAlpha = 1;
        } else if (k3 === "irrelevant") {
          hatch(ctx, x1, Y - bh / 2, x0 - x1, bh, c.div(-0.9));
          ctx.strokeStyle = c.div(-0.9); ctx.lineWidth = 1.2; ctx.strokeRect(x1 + 0.5, Y - bh / 2 + 0.5, x0 - x1 - 1, bh - 1);
        } else {
          ctx.save(); ctx.translate(x0, Y); ctx.rotate(Math.PI / 4); ctx.fillStyle = c.ink; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
        }
        if (v < BMIN) pB.text(R.l + 2, Y, "◀", { px: true, color: c.ink, size: 10 });
        if (sel) { ctx.strokeStyle = c.accent; ctx.lineWidth = 1.5; ctx.strokeRect(R.l - 90, Y - bh / 2 - 3, R.w + 90 + 102, bh + 6); }
        pB.text(R.r + 6, Y, `${sgn(v)} ${k3}`, { px: true, color: c.ink, size: 11 });
      });
    }

    /* ---------- drawing card 2 ---------- */
    const geo = { x0: 0, y0: 0, cw: 0, ch: 0 };
    function drawG() {
      const c = k.colors(), ctx = cvG.ctx, W = cvG.width, Hh = cvG.height;
      const n = +theory.value, d = dS2.value, E0 = Math.round(ES.value), V0 = Math.round(VS.value);
      const font = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      ctx.save(); ctx.setTransform(cvG.dpr, 0, 0, cvG.dpr, 0, 0);
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, Hh);
      const lw = 50, top = 40, cw = Math.min(64, (W - lw - 8) / VMAX), ch = Math.min(26, (Hh - top - 8) / (EMAX + 1));
      const x0 = lw + Math.max(0, (W - lw - 8 - cw * VMAX) / 2), y0 = top;
      Object.assign(geo, { x0, y0, cw, ch });
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = c.ink2; ctx.font = `13px ${font}`;
      ctx.fillText("vertices V →", x0 + (cw * VMAX) / 2, 11);
      ctx.fillStyle = c.muted; ctx.font = `12px ${font}`;
      for (let V = 1; V <= VMAX; V++) ctx.fillText(String(V), x0 + (V - 0.5) * cw, top - 11);
      ctx.textAlign = "right";
      for (let E = 0; E <= EMAX; E++) ctx.fillText(`E = ${E}`, x0 - 8, y0 + (E + 0.5) * ch);
      for (let E = 0; E <= EMAX; E++) for (let V = 1; V <= VMAX; V++) {
        const D = diagram(n, d, E, V), cx = x0 + (V - 0.5) * cw, cy = y0 + (E + 0.5) * ch;
        ctx.textAlign = "center";
        if (D.kind === "none") { ctx.fillStyle = c.rule; ctx.fillText("·", cx, cy); continue; }
        if (D.kind === "tree") { ctx.fillStyle = c.muted; ctx.font = `11px ${font}`; ctx.fillText("tree", cx, cy); ctx.font = `12px ${font}`; continue; }
        const div = D.w >= -EPS;
        if (div) { ctx.fillStyle = c.alpha(c.bad, c.dark ? 0.3 : 0.16); ctx.fillRect(cx - cw / 2 + 1.5, cy - ch / 2 + 1.5, cw - 3, ch - 3); }
        ctx.fillStyle = div ? c.ink : c.muted; ctx.font = `${div ? "600 " : ""}13px ${font}`;
        ctx.fillText(fmtW(D.w), cx, cy); ctx.font = `12px ${font}`;
      }
      // selection ring
      ctx.strokeStyle = c.accent; ctx.lineWidth = 2;
      ctx.strokeRect(x0 + (V0 - 1) * cw + 1, y0 + E0 * ch + 1, cw - 2, ch - 2);
      // frame
      ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, cw * VMAX, ch * (EMAX + 1));
      ctx.restore();
    }

    function readouts() {
      const d = dS.value, n = +theory.value, g = gdim(n, d);
      ro.set("phi", "field $[\\varphi]=\\tfrac{d-2}{2}$ =", sgn(fphi(d)).replace(/^\+/, ""));
      const marg = BARS.filter((b) => Math.abs(b.f(d)) < 0.005).map((b) => (b.n ? b.label : b.note === "QED charge" ? "e (QED)" : b.note === "Yukawa" ? "y (Yukawa)" : b.note === "Fermi" ? "Fermi's G" : "Newton's G"));
      ro.set("m", "marginal here:", marg.length ? marg.join(", ") : "none");
      const E = Math.round(ES.value), V = Math.round(VS.value), D = diagram(n, d, E, V);
      const kind = Math.abs(g) < EPS ? "renormalizable" : g > 0 ? "super-renormalizable" : "non-renormalizable";
      ro2.set("g", "coupling $[g]=d-\\tfrac{n(d-2)}{2}$ =", `${sgn(g).replace(/^\+/, "")}  (φ${SUP(n)} in d = ${d.toFixed(2)}: ${kind})`);
      if (D.kind === "none") {
        const why = n * V - E < 0 ? "more external legs than the vertices have" : (n * V - E) % 2 ? "the legs cannot pair up" : "too few internal lines to connect the vertices";
        ro2.set("IL", "diagram:", `no connected ${E}-point graph with ${V} vertices (${why})`);
        ro2.set("w", "$\\omega=dL-2I$ =", "—");
        ro2.set("w2", "$\\omega=d-\\tfrac{d-2}{2}E-[g]V$ =", "—");
      } else {
        ro2.set("IL", "diagram:", `I = (${n}·${V} − ${E})/2 = ${D.I},  L = I − V + 1 = ${D.L}`);
        if (D.kind === "tree") { ro2.set("w", "$\\omega=dL-2I$ =", "tree graph: no loop integral, nothing to diverge"); ro2.set("w2", "$\\omega=d-\\tfrac{d-2}{2}E-[g]V$ =", "—"); }
        else {
          const g = gdim(n, d), chk = d - ((d - 2) * E) / 2 - g * V;  // the same number from E and V
          ro2.set("w", "$\\omega=dL-2I$ =", `${fmtW(D.w)}  (${D.w >= -EPS ? "superficially divergent, " + degName(D.w) : "superficially convergent"})`);
          const gt = Math.abs(g) < 0.005 ? `− 0·${V}` : g > 0 ? `− ${g.toFixed(2)}·${V}` : `+ ${(-g).toFixed(2)}·${V}`;
          ro2.set("w2", "$\\omega=d-\\tfrac{d-2}{2}E-[g]V$ =", `${d.toFixed(2)} − ${((d - 2) / 2).toFixed(2)}·${E} ${gt} = ${fmtW(chk)}`);
        }
      }
      ro2.set("s", "superficially divergent amplitudes:", summary(n, d));
    }

    function drawAll() { drawA(); drawB(); drawG(); readouts(); }
    k.key(ui.key, []);
    function keyA() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "couplings $[g]$ (labelled at the right edge)", color: c.series[0] },
        { label: "field $[\\varphi]$", color: c.ink, dash: true },
        { label: "relevant: solid bar", color: c.div(0.85), swatch: true },
        { label: "irrelevant: hatched bar", color: c.div(-0.9), swatch: true },
        { label: "marginal: diamond at 0", color: c.ink, swatch: true },
      ]);
      k.key(ui2.key, [
        { label: "number in each cell: $\\omega$; shaded and bold when $\\omega\\ge 0$ (superficially divergent)", color: c.alpha(c.bad, 0.4), swatch: true },
        { label: "tree: no loops; dot: no such graph", color: c.muted, swatch: true },
      ]);
    }

    // keep the two d sliders in step
    dS.on((v) => { dS2.set(v, true); drawAll(); });
    dS2.on((v) => { dS.set(v, true); drawAll(); });
    theory.on(drawAll); ES.on(drawAll); VS.on(drawAll);
    k.pointer(cvG, {
      down(p) {
        const V = Math.floor((p.x - geo.x0) / geo.cw) + 1, E = Math.floor((p.y - geo.y0) / geo.ch);
        if (V >= 1 && V <= VMAX && E >= 0 && E <= EMAX) { ES.set(E, true); VS.set(V, true); drawAll(); }
      },
    });
    k.hover(cvA, pA, (x) => {
      if (x < DMIN || x > DMAX) return [];
      const c = k.colors();
      return [{ label: `[φ] at d = ${x.toFixed(2)}`, value: sgn(fphi(x)), color: c.ink }].concat(LINES.map((Ln) => ({ label: Ln.label, value: sgn(Ln.f(x)), color: c.series[Ln.s] })));
    });
    cvA.onResize = drawA; cvB.onResize = drawB; cvG.onResize = drawG;
    k.onTheme(() => { keyA(); drawAll(); });
    keyA();
    drawAll();
  },
});

})();
