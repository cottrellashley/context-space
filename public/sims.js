/* kit */
/* Theory Space simulation kit.
   A simulation registers with TS.sim(name, { title, hint, mount(root, opts, k) }).
   `k` is a scoped kit: every loop, canvas, listener and observer made through it is
   torn down when the reader leaves the page, so a simulation never has to clean up. */
(function () {
  "use strict";
  const TS = (window.TS = window.TS || {});
  TS.sims = TS.sims || {};
  TS.sim = function (name, def) { TS.sims[name] = def; };

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------------- colour ---------------- */
  function parseColor(s) {
    s = String(s || "").trim();
    let m = s.match(/^#([0-9a-f]{3,8})$/i);
    if (m) {
      let h = m[1];
      if (h.length === 3) h = h.split("").map((c) => c + c).join("");
      const n = parseInt(h.slice(0, 6), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1];
    }
    m = s.match(/^rgba?\(([^)]+)\)$/i);
    if (m) {
      const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    }
    return [128, 128, 128, 1];
  }
  const rgbStr = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a == null ? c[3] : a})`;
  function ramp(stops) {
    const cs = stops.map(parseColor);
    return function (t) {
      t = clamp(t, 0, 1) * (cs.length - 1);
      const i = Math.min(cs.length - 2, Math.floor(t)), f = t - i;
      return [lerp(cs[i][0], cs[i + 1][0], f), lerp(cs[i][1], cs[i + 1][1], f), lerp(cs[i][2], cs[i + 1][2], f)];
    };
  }
  // The stylesheet resolves the surface (the viewer's theme, the system setting, or the reader's own
  // choice) and publishes it as --surface: "paper" or "board". Figures only ever read that.
  function isDark() { return getComputedStyle(document.documentElement).getPropertyValue("--surface").trim() === "board"; }
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue("--" + n).trim();
    const c = {
      paper: g("paper"), panel: g("panel"), panel2: g("panel-2"), ink: g("ink"), ink2: g("ink-2"),
      muted: g("muted"), rule: g("rule"), rule2: g("rule-2"), accent: g("accent"), accentInk: g("accent-ink"),
      flow: g("flow"), mark: g("mark"), good: g("good"), bad: g("bad"), hi: g("hi"), dark: isDark(),
      fontSmall: g("f-ui"), fontText: g("f-body"),
    };
    c.series = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => g("s" + i));
    const seqR = ramp([0, 1, 2, 3, 4].map((i) => g("seq-" + i)));
    const divR = ramp([g("div-neg"), g("div-mid"), g("div-pos")]);
    c.seqRGB = seqR;                                  // t in [0,1] -> [r,g,b]
    c.seq = (t) => rgbStr(seqR(t), 1);
    c.divRGB = (t) => divR((clamp(t, -1, 1) + 1) / 2); // t in [-1,1]
    c.div = (t) => rgbStr(c.divRGB(t), 1);
    c.alpha = (col, a) => rgbStr(parseColor(col), a);
    c.mix = (a, b, t) => { const x = parseColor(a), y = parseColor(b); return rgbStr([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)], 1); };
    c.rgb = (col) => parseColor(col);
    return c;
  }
  let colorCache = null;
  TS.colors = () => colorCache || (colorCache = readColors());
  const themeListeners = new Set();
  function themeChanged() {
    colorCache = null;
    themeListeners.forEach((fn) => { try { fn(TS.colors()); } catch (e) { console.error(e); } });
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", themeChanged);
  new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-surface"] });
  TS.redrawFigures = themeChanged;
  // Canvas text does not wait for web fonts. Load every face the figures use, then redraw once.
  TS.fontsReady = (document.fonts && document.fonts.load
    ? Promise.all(['400 12px "TS Small"', 'italic 400 12px "TS Small"', '700 12px "TS Small"', '400 12px "TS Roman"', 'italic 400 12px "TS Roman"', '700 12px "TS Roman"']
        .map((f) => document.fonts.load(f, "aλ0⁴₀∫").catch(() => null)))
    : Promise.resolve()).then(() => { themeChanged(); });
  /* Font shorthand for canvas labels: the small optical cut of the text face. */
  TS.font = (px, opt) => `${opt && opt.italic ? "italic " : ""}${opt && opt.bold ? "700 " : ""}${px}px ${TS.colors().fontSmall}`;

  /* ---------------- numbers ---------------- */
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const sup = (n) => String(n).split("").map((ch) => SUP[ch] || ch).join("");
  const trimZeros = (s) => (s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s);
  function fmt(v, sig = 3) {
    if (v == null || Number.isNaN(v)) return "—";
    if (!Number.isFinite(v)) return v > 0 ? "∞" : "−∞";
    if (v === 0) return "0";
    const neg = v < 0, a = Math.abs(v);
    let s;
    if (a >= 1e5 || a < 1e-3) {
      let e = Math.floor(Math.log10(a));
      const m = a / Math.pow(10, e);
      let ms = m.toPrecision(sig);
      if (parseFloat(ms) >= 10) { e += 1; ms = (m / 10).toPrecision(sig); }
      ms = trimZeros(ms);
      s = (ms === "1" ? "" : ms + "×") + "10" + sup(e);
    } else {
      s = a.toPrecision(sig);
      if (s.includes("e")) s = String(+s);
      s = trimZeros(s);
    }
    return (neg ? "−" : "") + s;
  }
  TS.fmt = fmt;
  TS.sup = sup;
  /* Hints are written for a mouse; on a touch screen they say what a finger does. */
  TS.touch = !!(window.matchMedia && window.matchMedia("(hover: none)").matches);
  TS.forTouch = (t) => (TS.touch ? String(t).replace(/\bclick or tap\b/gi, "tap").replace(/\bhover over\b/gi, "touch").replace(/\bhover\b/g, "touch").replace(/\bHover\b/g, "Touch").replace(/\bclick\b/g, "tap").replace(/\bClick\b/g, "Tap") : t);
  /* Plain strings may write a subscript as T_c or G_F. The text face carries upright subscript
     letters in its private-use area (and the Unicode subscript digits), so the same string
     sets correctly on a canvas and in the page. */
  TS.subs = (s) => String(s).replace(/([A-Za-z\u0370-\u03FF)])_([A-Za-z0-9]{1,3})(?![A-Za-z0-9])/g,
    (_, b, sub) => b + [...sub].map((ch) => (/[0-9]/.test(ch) ? String.fromCharCode(0x2080 + +ch) : String.fromCharCode(0xe000 + ch.charCodeAt(0)))).join(""));

  /* ---------------- maths helpers ---------------- */
  const LG = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function gamma(x) {
    if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
    x -= 1;
    let a = 0.99999999999980993;
    const t = x + 7.5;
    for (let i = 0; i < 8; i++) a += LG[i] / (x + i + 1);
    return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
  }
  function lgamma(x) { // log|Γ(x)| for x > 0
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    x -= 1;
    let a = 0.99999999999980993;
    const t = x + 7.5;
    for (let i = 0; i < 8; i++) a += LG[i] / (x + i + 1);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function simpson(f, a, b, n = 1000) {
    if (n % 2) n++;
    const h = (b - a) / n;
    let s = f(a) + f(b);
    for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
    return (s * h) / 3;
  }
  function linspace(a, b, n) { const out = new Array(n); for (let i = 0; i < n; i++) out[i] = a + ((b - a) * i) / (n - 1); return out; }
  function logspace(a, b, n) { return linspace(Math.log10(a), Math.log10(b), n).map((e) => Math.pow(10, e)); }
  // Lowest eigenpairs of a real symmetric tridiagonal matrix (diag d, off-diagonal e) by bisection + inverse iteration.
  function tridiagEigen(d, e, count = 1) {
    const n = d.length;
    const sturm = (x) => { let c = 0, q = d[0] - x; if (q < 0) c++; for (let i = 1; i < n; i++) { q = d[i] - x - (e[i - 1] * e[i - 1]) / (q === 0 ? 1e-300 : q); if (q < 0) c++; } return c; };
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { const r = (i > 0 ? Math.abs(e[i - 1]) : 0) + (i < n - 1 ? Math.abs(e[i]) : 0); lo = Math.min(lo, d[i] - r); hi = Math.max(hi, d[i] + r); }
    const vals = [], vecs = [];
    for (let k = 0; k < count; k++) {
      let a = lo, b = hi;
      for (let it = 0; it < 200 && b - a > 1e-13 * Math.max(1, Math.abs(a) + Math.abs(b)); it++) { const m = (a + b) / 2; if (sturm(m) > k) b = m; else a = m; }
      const lam = (a + b) / 2; vals.push(lam);
      // inverse iteration (Thomas algorithm on (T - lam I + tiny))
      const shift = lam + 1e-10 * Math.max(1, Math.abs(lam));
      let v = new Float64Array(n).fill(1);
      for (let it = 0; it < 4; it++) {
        const c = new Float64Array(n), y = new Float64Array(n);
        let bb = d[0] - shift; c[0] = (e[0] || 0) / bb; y[0] = v[0] / bb;
        for (let i = 1; i < n; i++) { bb = d[i] - shift - e[i - 1] * c[i - 1]; if (i < n - 1) c[i] = e[i] / bb; y[i] = (v[i] - e[i - 1] * y[i - 1]) / bb; }
        for (let i = n - 2; i >= 0; i--) y[i] -= c[i] * y[i + 1];
        let s = 0; for (let i = 0; i < n; i++) s += y[i] * y[i]; s = Math.sqrt(s);
        for (let i = 0; i < n; i++) v[i] = y[i] / s;
      }
      vecs.push(v);
    }
    return { values: vals, vectors: vecs };
  }
  // Seeded PRNG: sfc32 (128-bit state, period ~2^127; safe for cluster Monte Carlo), seeded by splitmix32, with a normal deviate.
  function rng(seed = 1) {
    let x = seed >>> 0;
    const split = () => { x = (x + 0x9e3779b9) | 0; let z = x; z = Math.imul(z ^ (z >>> 16), 0x85ebca6b); z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35); return (z ^ (z >>> 16)) >>> 0; };
    let a = split(), b = split(), c = split(), d = split();
    const next = () => { a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0; let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0; return t >>> 0; };
    for (let i = 0; i < 12; i++) next();
    const r = function () { return next() / 4294967296; };
    let spare = null;
    r.normal = function () { if (spare != null) { const s = spare; spare = null; return s; } let u, v, s; do { u = 2 * r() - 1; v = 2 * r() - 1; s = u * u + v * v; } while (s >= 1 || s === 0); const m = Math.sqrt((-2 * Math.log(s)) / s); spare = v * m; return u * m; };
    return r;
  }
  TS.math = { clamp, lerp, gamma, lgamma, simpson, linspace, logspace, tridiagEigen };
  TS.rng = rng;

  /* ---------------- maths typesetting ---------------- */
  TS.macros = {
    "\\R": "\\mathbb{R}", "\\C": "\\mathbb{C}", "\\Z": "\\mathbb{Z}", "\\D": "\\mathcal{D}",
    "\\dd": "\\mathrm{d}", "\\ee": "\\mathrm{e}", "\\ii": "\\mathrm{i}",
    "\\tr": "\\operatorname{tr}", "\\Tr": "\\operatorname{Tr}", "\\order": "\\mathcal{O}",
    "\\half": "\\tfrac{1}{2}", "\\Lag": "\\mathcal{L}", "\\bra": "\\langle #1 |", "\\ket": "| #1 \\rangle",
    "\\braket": "\\langle #1 \\rangle", "\\vev": "\\langle #1 \\rangle", "\\del": "\\partial",
    "\\slashed": "\\mathrlap{/}{#1}",
    "\\N": "\\mathbb{N}", "\\Q": "\\mathbb{Q}", "\\H": "\\mathbb{H}", "\\RP": "\\mathbb{R}P", "\\CP": "\\mathbb{C}P",
    "\\g": "\\mathfrak{g}", "\\h": "\\mathfrak{h}", "\\id": "\\mathrm{id}", "\\Ad": "\\mathrm{Ad}", "\\ad": "\\mathrm{ad}",
    "\\im": "\\operatorname{im}", "\\rank": "\\operatorname{rank}", "\\Hom": "\\operatorname{Hom}", "\\End": "\\operatorname{End}",
    "\\Lie": "\\mathcal{L}", "\\ind": "\\operatorname{ind}", "\\sgn": "\\operatorname{sgn}", "\\vol": "\\mathrm{vol}",
    "\\O": "\\mathcal{O}", "\\T": "\\mathcal{T}", "\\X": "\\mathfrak{X}", "\\Pexp": "\\mathcal{P}\\exp",
  };
  TS.tex = function (el, src, display = false) {
    if (window.katex) {
      try { window.katex.render(src, el, { displayMode: display, throwOnError: false, macros: TS.macros }); return; } catch (e) { /* fall through */ }
    }
    el.textContent = src;
  };
  TS.texString = function (src, display = false) {
    if (window.katex) { try { return window.katex.renderToString(src, { displayMode: display, throwOnError: false, macros: TS.macros }); } catch (e) { /* fall through */ } }
    const d = document.createElement("span"); d.textContent = src; return d.innerHTML;
  };
  /* A label that may hold $maths$: the text is escaped, plain subscripts are set, and a formula
     keeps the punctuation that follows it on its own line. */
  TS.texLabel = function (label) {
    const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const parts = String(label == null ? "" : label).split(/\$([^$]+)\$/g);
    let out = "";
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 0) { out += esc(TS.subs(parts[i])); continue; }
      const m = (parts[i + 1] || "").match(/^[.,;:!?)\]]+/);
      if (m) { out += '<span class="nowrap">' + TS.texString(parts[i]) + esc(m[0]) + "</span>"; parts[i + 1] = parts[i + 1].slice(m[0].length); }
      else out += TS.texString(parts[i]);
    }
    return out;
  };

  /* ---------------- DOM helper ---------------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return el;
  }
  TS.h = h;

  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let uid = 0;

  /* ---------------- the scoped kit ---------------- */
  TS.scope = function (root, simName) {
    const disposers = [];
    const vis = { visible: true, fns: new Set() };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((ents) => {
        for (const en of ents) vis.visible = en.isIntersecting;
        vis.fns.forEach((f) => f());
      }, { rootMargin: "120px" });
      io.observe(root);
      disposers.push(() => io.disconnect());
    }
    const onVis = () => vis.fns.forEach((f) => f());
    document.addEventListener("visibilitychange", onVis);
    disposers.push(() => document.removeEventListener("visibilitychange", onVis));
    const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const idBase = `${simName || "sim"}-${(root.dataset.simIndex || "0")}`;

    const k = {
      root, h, fmt, colors: TS.colors, math: TS.math, rng, tex: TS.tex, texString: TS.texString,
      reducedMotion: reducedMotion(),
      get visible() { return vis.visible && !document.hidden; },
      defer(fn) { disposers.push(fn); },
      on(target, type, fn, opts) { target.addEventListener(type, fn, opts); disposers.push(() => target.removeEventListener(type, fn, opts)); },
      onTheme(fn) { themeListeners.add(fn); disposers.push(() => themeListeners.delete(fn)); },
      dispose() { while (disposers.length) { try { disposers.pop()(); } catch (e) { console.error(e); } } },

      /* Card: a panel with a stage (canvases), a key, a controls row and a readout row. */
      card({ title, hint, cols = false } = {}) {
        const def = TS.sims[simName] || {};
        const titleEl = h("span", { class: "sim-title", text: title || def.title || "" });
        const hintEl = h("span", { class: "sim-hint", text: TS.forTouch(hint || def.hint || "") });
        const head = h("div", { class: "sim-head" }, h("span", { class: "sim-name" }, h("span", { class: "sim-fig", "aria-hidden": "true" }), titleEl), hintEl);
        const stage = h("div", { class: "sim-stage" + (cols ? " cols" : "") });
        const key = h("div", { class: "sim-key" });
        const controls = h("div", { class: "sim-controls" });
        const readout = h("div", { class: "sim-readout" });
        const card = h("div", { class: "sim-card" }, head, stage, key, controls, readout);
        const cap = root.querySelector(":scope > figcaption");
        root.insertBefore(card, cap || null);
        // a figure with several panels letters them: Fig. 1a, Fig. 1b
        if (root.querySelectorAll(":scope > .sim-card").length > 1) root.classList.add("multi");
        return { card, head, stage, key, controls, readout, setTitle: (t) => { titleEl.textContent = t; }, setHint: (t) => { hintEl.textContent = TS.forTouch(t); } };
      },

      /* A canvas sized to its container's width; height may be a number or a function of width. */
      canvas(parent, { height = (w) => clamp(Math.round(w * 0.56), 240, 460), onResize, drag = false } = {}) {
        const cv = h("canvas");
        if (drag) cv.style.touchAction = "none";
        else cv.style.touchAction = "pan-y";
        parent.appendChild(cv);
        const ctx = cv.getContext("2d");
        const obj = { canvas: cv, ctx, width: 0, height: 0, dpr: 1, onResize: onResize || null };
        obj.resize = function () {
          const w = Math.max(40, Math.round(cv.getBoundingClientRect().width || parent.clientWidth || 600));
          const hh = Math.max(40, Math.round(typeof height === "function" ? height(w) : height));
          const dpr = Math.min(2.5, window.devicePixelRatio || 1);
          if (w === obj.width && hh === obj.height && dpr === obj.dpr) return false;
          obj.width = w; obj.height = hh; obj.dpr = dpr;
          cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); cv.style.height = hh + "px";
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          if (obj.onResize) obj.onResize(obj);
          return true;
        };
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(() => obj.resize());
          ro.observe(cv);
          disposers.push(() => ro.disconnect());
        } else { k.on(window, "resize", () => obj.resize()); }
        obj.resize();
        return obj;
      },

      /* Pointer events in CSS pixels relative to the canvas. Handlers: down, move, up, hover, leave. */
      pointer(cvObj, hd) {
        const cv = cvObj.canvas;
        const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, e }; };
        let dragging = false;
        k.on(cv, "pointerdown", (e) => { dragging = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} hd.down && hd.down(pos(e)); });
        k.on(cv, "pointermove", (e) => { const p = pos(e); if (dragging) hd.move && hd.move(p); else hd.hover && hd.hover(p); });
        const end = (e) => { if (!dragging) return; dragging = false; hd.up && hd.up(pos(e)); };
        k.on(cv, "pointerup", end);
        k.on(cv, "pointercancel", end);
        k.on(cv, "pointerleave", (e) => { if (!dragging) hd.leave && hd.leave(pos(e)); });
      },

      /* An animation loop that runs only while the figure is on screen and the tab is visible.
         With reduced motion, loops do not autoplay: give the reader a Run button. */
      loop(step, { autoplay = true } = {}) {
        let raf = 0, last = 0, alive = true, wanted = autoplay && !reducedMotion();
        const subs = [];
        const frame = (t) => {
          raf = 0;
          if (!alive || !wanted) return;
          const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
          last = t;
          try { step(dt, t / 1000); } catch (e) { console.error(e); ctl.stop(); return; }
          schedule();
        };
        const schedule = () => {
          if (alive && wanted && vis.visible && !document.hidden && !raf) raf = requestAnimationFrame(frame);
          if ((!vis.visible || document.hidden) && raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
        };
        const ctl = {
          start() { wanted = true; last = 0; schedule(); subs.forEach((f) => f(true)); },
          stop() { wanted = false; if (raf) cancelAnimationFrame(raf); raf = 0; subs.forEach((f) => f(false)); },
          toggle() { wanted ? ctl.stop() : ctl.start(); },
          get running() { return wanted; },
          onChange(f) { subs.push(f); },
        };
        vis.fns.add(schedule);
        disposers.push(() => { alive = false; vis.fns.delete(schedule); if (raf) cancelAnimationFrame(raf); });
        schedule();
        return ctl;
      },

      /* ---------- controls ---------- */
      slider(parent, { label, min = 0, max = 1, step = 0.01, value = 0, log = false, fmt: f, id, width } = {}) {
        const cid = `${idBase}-${id || slug(label || "s")}`;
        const input = h("input", { type: "range", id: cid, class: "ctl-i" });
        const out = h("output", { for: cid, class: "ctl-o" });
        const lab = h("label", { for: cid, class: "ctl-l" });
        if (label && label.includes("$")) lab.innerHTML = TS.texLabel(label); else lab.textContent = TS.subs(label || "");
        if (width) input.style.width = width;
        const STEPS = 10000;
        const toPos = (v) => (log ? (Math.log(v) - Math.log(min)) / (Math.log(max) - Math.log(min)) * STEPS : v);
        const fromPos = (p) => (log ? Math.exp(Math.log(min) + (p / STEPS) * (Math.log(max) - Math.log(min))) : +p);
        if (log) { input.min = 0; input.max = STEPS; input.step = 1; } else { input.min = min; input.max = max; input.step = step; }
        input.value = toPos(value);
        // keep the exact value that was set (a log slider's position is rounded) until the reader moves it
        let exact = log ? value : fromPos(input.value);
        // the filled part of the track follows the knob
        const fill = () => { const lo = +input.min, hi = +input.max; input.style.setProperty("--p", (hi > lo ? ((+input.value - lo) / (hi - lo)) * 100 : 0).toFixed(2) + "%"); };
        const show = (v) => { out.textContent = TS.subs(f ? f(v) : fmt(v, 3)); fill(); };
        const subs = [];
        const api = {
          el: null, input,
          get value() { return exact; },
          set(v, silent) { input.value = toPos(v); exact = log ? v : fromPos(input.value); show(exact); if (!silent) subs.forEach((fn) => fn(exact)); },
          on(fn) { subs.push(fn); return api; },
          // change the range after creation (linear sliders; log sliders keep their endpoints)
          setRange(lo, hi, st) { if (log) return api; min = lo; max = hi; input.min = lo; input.max = hi; if (st != null) input.step = st; exact = Math.min(hi, Math.max(lo, exact)); input.value = exact; show(exact); return api; },
        };
        k.on(input, "input", () => { exact = fromPos(input.value); show(exact); subs.forEach((fn) => fn(exact)); });
        show(api.value);
        api.el = h("div", { class: "ctl ctl-range" }, lab, input, out);
        parent.appendChild(api.el);
        return api;
      },
      select(parent, { label, options = [], value, id } = {}) {
        const cid = `${idBase}-${id || slug(label || "sel")}`;
        const sel = h("select", { id: cid });
        for (const o of options) sel.append(h("option", { value: o.value, text: o.label }));
        if (value != null) sel.value = value;
        const subs = [];
        const api = { el: null, input: sel, get value() { return sel.value; }, set(v, silent) { sel.value = v; if (!silent) subs.forEach((fn) => fn(sel.value)); }, on(fn) { subs.push(fn); return api; } };
        k.on(sel, "change", () => subs.forEach((fn) => fn(sel.value)));
        api.el = h("div", { class: "ctl ctl-select" }, label ? h("label", { for: cid, class: "ctl-l", text: label }) : null, h("span", { class: "ctl-sel" }, sel));
        parent.appendChild(api.el);
        return api;
      },
      check(parent, { label, value = false, id } = {}) {
        const cid = `${idBase}-${id || slug(label || "chk")}`;
        const box = h("input", { type: "checkbox", id: cid });
        box.checked = !!value;
        const subs = [];
        const api = { el: null, input: box, get value() { return box.checked; }, set(v, silent) { box.checked = !!v; if (!silent) subs.forEach((fn) => fn(box.checked)); }, on(fn) { subs.push(fn); return api; } };
        k.on(box, "change", () => subs.forEach((fn) => fn(box.checked)));
        api.el = h("div", { class: "ctl ctl-check" }, box, h("label", { for: cid, text: label || "" }));
        parent.appendChild(api.el);
        return api;
      },
      button(parent, label, onClick, { primary = false, id } = {}) {
        const b = h("button", { type: "button", class: "ctl-btn" + (primary ? " primary" : ""), id: `${idBase}-${id || slug(label)}`, text: TS.subs(label) });
        k.on(b, "click", onClick);
        parent.appendChild(b);
        return b;
      },
      /* A Run/Pause button bound to a loop. */
      playButton(parent, loop, { run = "Run", pause = "Pause" } = {}) {
        const b = k.button(parent, loop.running ? pause : run, () => loop.toggle(), { primary: true, id: "play" });
        loop.onChange((on) => { b.textContent = on ? pause : run; });
        return b;
      },
      /* Readout: labelled numbers under the controls. Labels may contain $tex$. */
      readout(parent) {
        const items = new Map();
        const setLabel = (l, label) => { if (label && label.includes("$")) l.innerHTML = TS.texLabel(label); else l.textContent = TS.subs(label || ""); };
        return {
          set(key, label, value) {
            let it = items.get(key);
            if (!it) {
              const l = h("span"), v = h("b");
              setLabel(l, label);
              it = { el: h("span", null, l, " ", v), l, v, label };
              items.set(key, it);
              parent.appendChild(it.el);
            } else if (label != null && label !== it.label) { setLabel(it.l, label); it.label = label; }
            it.v.textContent = typeof value === "number" ? fmt(value, 4) : TS.subs(value);
          },
          remove(key) { const it = items.get(key); if (it) { it.el.remove(); items.delete(key); } },
          clear() { items.clear(); parent.textContent = ""; },
        };
      },
      /* Key (legend) entries: [{label, color, dash, swatch}] — labels may contain $tex$. */
      key(parent, entries) {
        parent.textContent = "";
        for (const en of entries) {
          const mark = h("i", { class: en.swatch ? "sw" : en.dash ? "dash" : "" });
          if (en.swatch) mark.style.background = en.color; else mark.style.color = en.color;
          const lab = h("span");
          if (en.label && en.label.includes("$")) lab.innerHTML = TS.texLabel(en.label); else lab.textContent = TS.subs(en.label);
          parent.appendChild(h("span", null, mark, lab));
        }
      },
      /* Hover crosshair + tooltip for a plot. rows(x) returns [{label, value, color}] at data x. */
      hover(cvObj, plot, rows) {
        const stage = cvObj.canvas.parentElement;
        if (getComputedStyle(stage).position === "static") stage.style.position = "relative";
        const line = h("div", { style: { position: "absolute", width: "1px", pointerEvents: "none", display: "none" } });
        const tip = h("div", { class: "sim-tip", style: { display: "none" } });
        stage.append(line, tip);
        const hide = () => { line.style.display = tip.style.display = "none"; };
        const showAt = (px, py) => {
          const R = plot.rect;
          if (px < R.l || px > R.r || py < R.t || py > R.b) return hide();
          const x = plot.ix(px);
          const rs = rows(x) || [];
          if (!rs.length) return hide();
          const off = cvObj.canvas.offsetLeft, offT = cvObj.canvas.offsetTop;
          line.style.background = TS.colors().muted;
          Object.assign(line.style, { display: "block", left: off + px + "px", top: offT + R.t + "px", height: R.h + "px" });
          tip.textContent = "";
          for (const r of rs) {
            const row = h("div");
            if (r.color) row.append(h("span", { style: { display: "inline-block", width: "10px", height: "0", borderTop: `2px solid ${r.color}`, marginRight: "6px", verticalAlign: "middle" } }));
            row.append(h("b", { text: r.value }), " ", h("span", { style: { opacity: 0.75 }, text: TS.subs(r.label) }));
            tip.append(row);
          }
          tip.style.display = "block";
          const tw = tip.offsetWidth, sw = stage.clientWidth;
          let left = off + px + 12; if (left + tw > sw - 4) left = off + px - tw - 12;
          tip.style.left = Math.max(4, left) + "px";
          tip.style.top = offT + Math.max(R.t, py - 40) + "px";
        };
        let linger = 0;
        const at = (e) => { clearTimeout(linger); const r = cvObj.canvas.getBoundingClientRect(); showAt(e.clientX - r.left, e.clientY - r.top); };
        k.on(cvObj.canvas, "pointermove", at);
        k.on(cvObj.canvas, "pointerdown", at);       // a tap reads the plot too
        k.on(cvObj.canvas, "pointerleave", (e) => { clearTimeout(linger); if (e.pointerType === "touch") linger = setTimeout(hide, 2600); else hide(); });
        k.on(cvObj.canvas, "pointercancel", () => { clearTimeout(linger); linger = setTimeout(hide, 2600); });
        return { hide };
      },

      /* ---------- 2D plotting on a canvas ---------- */
      plot(cvObj, opt = {}) { return makePlot(cvObj, opt); },
    };
    return k;
  };

  /* Nice ticks */
  function niceStep(span, n) {
    const raw = span / Math.max(1, n);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / p;
    return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  }
  function linTicks(a, b, n) {
    const s = niceStep(b - a, n), out = [];
    for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) out.push(Math.abs(v) < s * 1e-9 ? 0 : v);
    return out;
  }
  function logTicks(a, b) {
    const out = [];
    const e0 = Math.ceil(Math.log10(a) - 1e-9), e1 = Math.floor(Math.log10(b) + 1e-9);
    let stride = 1; while ((e1 - e0) / stride > 7) stride++;
    for (let e = e0; e <= e1; e += stride) out.push(Math.pow(10, e));
    return out;
  }
  const logLabel = (v) => { const e = Math.round(Math.log10(v)); if (e >= 0 && e <= 3) return String(Math.pow(10, e)); if (e === -1) return "0.1"; if (e === -2) return "0.01"; return "10" + sup(e); };

  function makePlot(cvObj, opt) {
    const P = { opt: Object.assign({ x: [0, 1], y: [0, 1], xlog: false, ylog: false, pad: null, grid: true }, opt) };
    const ctx = cvObj.ctx;
    const sx = (v) => (P.opt.xlog ? Math.log10(v) : v), sy = (v) => (P.opt.ylog ? Math.log10(v) : v);
    const isx = (u) => (P.opt.xlog ? Math.pow(10, u) : u), isy = (u) => (P.opt.ylog ? Math.pow(10, u) : u);
    function layout() {
      const pad = Object.assign({ l: P.opt.ylabel ? 60 : 46, r: 16, t: 14, b: P.opt.xlabel ? 48 : 30 }, P.opt.pad || {});
      // a named axis needs room for its numbers and its name, whatever the figure asked for
      if (P.opt.xlabel && String(P.opt.xlabel).trim() && pad.b < 46) pad.b = 46;
      const R = { l: pad.l, t: pad.t, r: cvObj.width - pad.r, b: cvObj.height - pad.b };
      R.w = Math.max(10, R.r - R.l); R.h = Math.max(10, R.b - R.t);
      P.rect = R;
    }
    P.set = (o) => { Object.assign(P.opt, o); layout(); return P; };
    P.X = (x) => { const R = P.rect, a = sx(P.opt.x[0]), b = sx(P.opt.x[1]); return R.l + ((sx(x) - a) / (b - a)) * R.w; };
    P.Y = (y) => { const R = P.rect, a = sy(P.opt.y[0]), b = sy(P.opt.y[1]); return R.b - ((sy(y) - a) / (b - a)) * R.h; };
    P.ix = (px) => { const R = P.rect, a = sx(P.opt.x[0]), b = sx(P.opt.x[1]); return isx(a + ((px - R.l) / R.w) * (b - a)); };
    P.iy = (py) => { const R = P.rect, a = sy(P.opt.y[0]), b = sy(P.opt.y[1]); return isy(a + ((R.b - py) / R.h) * (b - a)); };
    P.inside = (px, py) => px >= P.rect.l && px <= P.rect.r && py >= P.rect.t && py <= P.rect.b;
    P.clear = () => { layout(); const c = TS.colors(); ctx.save(); ctx.setTransform(cvObj.dpr, 0, 0, cvObj.dpr, 0, 0); ctx.fillStyle = c.panel; ctx.fillRect(0, 0, cvObj.width, cvObj.height); ctx.restore(); return P; };
    P.clip = (fn) => { const R = P.rect; ctx.save(); ctx.beginPath(); ctx.rect(R.l, R.t, R.w, R.h); ctx.clip(); try { fn(ctx); } finally { ctx.restore(); } };
    // Minor ticks on a log axis: 2…9 in each decade when there is room, otherwise one per decade.
    function minor(rng, fn, pixels) {
      const e0 = Math.floor(Math.log10(rng[0])), e1 = Math.ceil(Math.log10(rng[1]));
      const per = pixels / Math.max(1e-9, Math.log10(rng[1] / rng[0]));
      for (let e = e0; e <= e1; e++) {
        const base = Math.pow(10, e);
        if (per >= 34) { for (let m = 2; m <= 9; m++) { const v = m * base; if (v > rng[0] && v < rng[1]) fn(v); } }
        else if (base > rng[0] && base < rng[1]) fn(base);
      }
    }
    /* The frame of a journal figure: a closed box, ticks pointing in on all four sides,
       numbers and names set in the small cut of the text face. */
    P.frame = () => {
      const c = TS.colors(), R = P.rect, o = P.opt;
      ctx.save();
      ctx.lineWidth = 1; ctx.setLineDash([]);
      const xt = o.xticks || (o.xlog ? logTicks(o.x[0], o.x[1]) : linTicks(o.x[0], o.x[1], Math.max(3, Math.round(R.w / 90))));
      const yt = o.yticks || (o.ylog ? logTicks(o.y[0], o.y[1]) : linTicks(o.y[0], o.y[1], Math.max(3, Math.round(R.h / 55))));
      const xf = o.xfmt || (o.xlog ? logLabel : (v) => fmt(v, 3));
      const yf = o.yfmt || (o.ylog ? logLabel : (v) => fmt(v, 3));
      const px = (v) => Math.round(v) + 0.5;
      if (o.grid) {
        ctx.strokeStyle = c.rule; ctx.globalAlpha = 0.7;
        ctx.beginPath();
        for (const v of yt) { const y = px(P.Y(v)); if (y > R.t + 1 && y < R.b - 1) { ctx.moveTo(R.l, y); ctx.lineTo(R.r, y); } }
        for (const v of xt) { const x = px(P.X(v)); if (x > R.l + 1 && x < R.r - 1) { ctx.moveTo(x, R.t); ctx.lineTo(x, R.b); } }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = c.ink2;
      ctx.strokeRect(px(R.l), px(R.t), Math.round(R.w), Math.round(R.h));
      const T = 5, t = 3;
      ctx.beginPath();
      for (const v of xt) { const x = px(P.X(v)); if (x >= R.l - 0.5 && x <= R.r + 1) { ctx.moveTo(x, R.b); ctx.lineTo(x, R.b - T); ctx.moveTo(x, R.t); ctx.lineTo(x, R.t + T); } }
      for (const v of yt) { const y = px(P.Y(v)); if (y >= R.t - 0.5 && y <= R.b + 1) { ctx.moveTo(R.l, y); ctx.lineTo(R.l + T, y); ctx.moveTo(R.r, y); ctx.lineTo(R.r - T, y); } }
      if (o.xlog && !o.xticks) minor(o.x, (v) => { const x = px(P.X(v)); ctx.moveTo(x, R.b); ctx.lineTo(x, R.b - t); ctx.moveTo(x, R.t); ctx.lineTo(x, R.t + t); }, R.w);
      if (o.ylog && !o.yticks) minor(o.y, (v) => { const y = px(P.Y(v)); ctx.moveTo(R.l, y); ctx.lineTo(R.l + t, y); ctx.moveTo(R.r, y); ctx.lineTo(R.r - t, y); }, R.h);
      ctx.stroke();
      ctx.fillStyle = c.ink2; ctx.font = TS.font(12);
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      for (const v of xt) { const x = P.X(v); if (x >= R.l - 1 && x <= R.r + 1) ctx.fillText(xf(v), x, R.b + 7); }
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      for (const v of yt) { const y = P.Y(v); if (y >= R.t - 1 && y <= R.b + 1) ctx.fillText(yf(v), R.l - 7, y); }
      ctx.fillStyle = c.ink; ctx.font = TS.font(13.5);
      if (o.xlabel) { ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText(o.xlabel, R.l + R.w / 2, cvObj.height - 8); }
      if (o.ylabel) { ctx.save(); ctx.translate(14, R.t + R.h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.ylabel, 0, 0); ctx.restore(); }
      ctx.restore();
      return P;
    };
    const stroke = (s = {}) => {
      const c = TS.colors();
      ctx.strokeStyle = s.color || c.series[0]; ctx.lineWidth = s.width || 2; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.setLineDash(s.dash || []); ctx.globalAlpha = s.alpha == null ? 1 : s.alpha;
    };
    P.line = (xs, ys, s = {}) => {
      P.clip(() => {
        stroke(s); ctx.beginPath(); let pen = false;
        for (let i = 0; i < xs.length; i++) {
          const X = P.X(xs[i]), Y = P.Y(ys[i]);
          if (!Number.isFinite(X) || !Number.isFinite(Y) || Math.abs(Y) > 1e6) { pen = false; continue; }
          if (pen) ctx.lineTo(X, Y); else { ctx.moveTo(X, Y); pen = true; }
        }
        ctx.stroke();
      });
      return P;
    };
    P.fn = (f, s = {}) => {
      const R = P.rect, n = s.n || Math.max(200, Math.round(R.w));
      const x0 = s.x0 != null ? P.X(s.x0) : R.l, x1 = s.x1 != null ? P.X(s.x1) : R.r;
      P.clip(() => {
        stroke(s); ctx.beginPath(); let pen = false, lastY = null, lastV = null;
        const span = Math.abs(P.opt.y[1] - P.opt.y[0]);
        for (let i = 0; i <= n; i++) {
          const px = x0 + ((x1 - x0) * i) / n, v = f(P.ix(px));
          const Y = P.Y(v);
          // break at non-finite values, at huge jumps, and (breakSign: true) where the curve jumps through a pole
          const pole = s.breakSign && lastV != null && v * lastV < 0 && Math.max(Math.abs(v), Math.abs(lastV)) > span;
          if (!Number.isFinite(Y) || Math.abs(Y) > 1e6 || pole || (lastY != null && Math.abs(Y - lastY) > R.h * 1.5)) { pen = false; lastY = Number.isFinite(Y) ? Y : null; lastV = Number.isFinite(v) ? v : null; continue; }
          if (pen) ctx.lineTo(px, Y); else { ctx.moveTo(px, Y); pen = true; }
          lastY = Y; lastV = v;
        }
        ctx.stroke();
      });
      return P;
    };
    P.area = (xs, ys, s = {}) => {
      const base = s.base == null ? (P.opt.ylog ? P.opt.y[0] : 0) : s.base;
      P.clip(() => {
        ctx.fillStyle = s.color || TS.colors().series[0]; ctx.globalAlpha = s.alpha == null ? 0.12 : s.alpha;
        ctx.beginPath(); ctx.moveTo(P.X(xs[0]), P.Y(base));
        for (let i = 0; i < xs.length; i++) ctx.lineTo(P.X(xs[i]), P.Y(ys[i]));
        ctx.lineTo(P.X(xs[xs.length - 1]), P.Y(base)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      });
      return P;
    };
    P.dot = (x, y, s = {}) => {
      const c = TS.colors(), X = P.X(x), Y = P.Y(y), r = s.r || 4;
      if (!Number.isFinite(X) || !Number.isFinite(Y)) return P;
      if (s.clip !== false && !P.inside(X, Y)) return P;   // dots outside the plot area are skipped unless {clip: false}
      ctx.save(); ctx.setLineDash([]);
      if (s.ring !== false) { ctx.beginPath(); ctx.arc(X, Y, r + 2, 0, 7); ctx.fillStyle = c.panel; ctx.fill(); }
      ctx.beginPath(); ctx.arc(X, Y, r, 0, 7);
      if (s.hollow) { ctx.lineWidth = 2; ctx.strokeStyle = s.color || c.series[0]; ctx.stroke(); }
      else { ctx.fillStyle = s.color || c.series[0]; ctx.fill(); }
      ctx.restore();
      return P;
    };
    P.text = (x, y, str, s = {}) => {
      const c = TS.colors();
      ctx.save();
      ctx.font = s.font || TS.font(s.size ? s.size + 1 : 13, { italic: s.italic, bold: s.bold });
      ctx.textAlign = s.align || "left"; ctx.textBaseline = s.baseline || "middle";
      let X = (s.px ? x : P.X(x)) + (s.dx || 0);
      const Y = (s.px ? y : P.Y(y)) + (s.dy || 0);
      str = TS.subs(str);
      // a label never runs off the sheet: slide it back inside the canvas
      const tw = ctx.measureText(str).width, al = ctx.textAlign;
      const left = al === "right" || al === "end" ? X - tw : al === "center" ? X - tw / 2 : X;
      if (left + tw > cvObj.width - 2) X -= left + tw - (cvObj.width - 2);
      else if (left < 2) X += 2 - left;
      if (s.halo !== false) { ctx.lineWidth = 4; ctx.strokeStyle = c.panel; ctx.lineJoin = "round"; ctx.strokeText(str, X, Y); }
      ctx.fillStyle = s.color || c.ink2; ctx.fillText(str, X, Y);
      ctx.restore();
      return P;
    };
    P.hline = (y, s = {}) => { const R = P.rect; P.clip(() => { stroke(Object.assign({ width: 1, color: TS.colors().muted }, s)); ctx.beginPath(); ctx.moveTo(R.l, P.Y(y)); ctx.lineTo(R.r, P.Y(y)); ctx.stroke(); }); return P; };
    P.vline = (x, s = {}) => { const R = P.rect; P.clip(() => { stroke(Object.assign({ width: 1, color: TS.colors().muted }, s)); ctx.beginPath(); ctx.moveTo(P.X(x), R.t); ctx.lineTo(P.X(x), R.b); ctx.stroke(); }); return P; };
    P.band = (x0, x1, s = {}) => { const R = P.rect; P.clip(() => { ctx.fillStyle = s.color || TS.colors().flow; ctx.globalAlpha = s.alpha == null ? 0.1 : s.alpha; ctx.fillRect(P.X(x0), R.t, P.X(x1) - P.X(x0), R.h); ctx.globalAlpha = 1; }); return P; };
    layout();
    return P;
  }

  /* Mount every figure.sim inside `container`; returns a disposer. */
  TS.mountSims = function (container) {
    const scopes = [];
    container.querySelectorAll("figure.sim[data-sim]").forEach((fig, i) => {
      const name = fig.getAttribute("data-sim");
      const def = TS.sims[name];
      fig.dataset.simIndex = String(i);
      if (!def) { fig.insertBefore(h("div", { class: "sim-card sim-error", text: `Simulation “${name}” is not built yet.` }), fig.firstChild); return; }
      let opts = {};
      try { opts = JSON.parse(fig.getAttribute("data-opts") || "{}"); } catch (e) { console.error("bad data-opts on", name, e); }
      const k = TS.scope(fig, name);
      scopes.push(k);
      try { def.mount(fig, opts, k); }
      catch (e) {
        console.error(`sim ${name} failed`, e);
        k.dispose();
        fig.querySelectorAll(".sim-card").forEach((n) => n.remove());
        fig.insertBefore(h("div", { class: "sim-card sim-error", text: `This simulation failed to start (${e && e.message ? e.message : e}).` }), fig.firstChild);
      }
    });
    return () => scopes.forEach((k) => k.dispose());
  };
})();


/* Pictograms: generated by tools/glyphs.py. One per idea, 24-unit grid, drawn in currentColor. */
(function () {
  "use strict";
  const TS = (window.TS = window.TS || {});
  TS.glyphs = {
  "paths": "<path d=\"M4 17.5C8 7 14 3.4 20 6.5\"/><path d=\"M4 17.5L20 6.5\"/><path d=\"M4 17.5C9.5 21.2 17 19 20 6.5\"/><circle cx=\"4\" cy=\"17.5\" r=\"1.6\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"20\" cy=\"6.5\" r=\"1.6\" fill=\"currentColor\" stroke=\"none\"/>",
  "gaussian": "<path d=\"M2.5 18.6H21.5\"/><path d=\"M3 17.7C8.3 17.5 8.6 5.4 12 5.4S15.7 17.5 21 17.7\"/>",
  "fermions": "<path d=\"M3.5 5.5C10 5.5 14 18.5 20.5 18.5\"/><path d=\"M3.5 18.5C7.2 18.5 9.4 15.2 10.8 13.2M13.2 10.8C14.6 8.8 16.8 5.5 20.5 5.5\"/><circle cx=\"3.5\" cy=\"5.5\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"3.5\" cy=\"18.5\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"20.5\" cy=\"5.5\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"20.5\" cy=\"18.5\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/>",
  "fields": "<path d=\"M2.5 10.5C4.6 5.2 7.9 5.2 10.4 10.5S16.2 15.8 18.6 10.5C19.7 8 20.6 7 21.5 6.7\"/><circle cx=\"4\" cy=\"19.6\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"8\" cy=\"19.6\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"19.6\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"16\" cy=\"19.6\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"20\" cy=\"19.6\" r=\"0.95\" fill=\"currentColor\" stroke=\"none\"/>",
  "euclid": "<path d=\"M2.5 12H21.5M12 2.5V21.5\"/><path d=\"M18.3 13.11A6.4 6.4 0 0 1 14.19 18.01\"/><path d=\"M15.56 16.29L14.19 18.01L16.34 18.45\"/>",
  "instantons": "<path d=\"M3 4.5C4 19.4 9.7 19.8 12 11.6C14.3 19.8 20 19.4 21 4.5\"/><path d=\"M5.4 14.6H18.6\" stroke-dasharray=\"1.7 1.9\" stroke-linecap=\"butt\"/><circle cx=\"7.6\" cy=\"14.6\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/>",
  "oscillator": "<path d=\"M3.4 4.2C4.6 22.6 19.4 22.6 20.6 4.2\"/><path d=\"M7 15.2H17M5.2 10.4H18.8\"/>",
  "classical-limit": "<path d=\"M2.2 12C2.6 8 3.4 8 3.8 12S5 16 5.4 12S6.8 7 7.6 12C8.8 19.4 15.2 19.4 16.4 12S18.2 7 18.6 12S19.8 16 20.2 12S21.4 8 21.8 12\"/><circle cx=\"12\" cy=\"17.5\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/>",
  "zerod": "<circle cx=\"7.6\" cy=\"12\" r=\"4.4\"/><circle cx=\"16.4\" cy=\"12\" r=\"4.4\"/><circle cx=\"12\" cy=\"12\" r=\"1.6\" fill=\"currentColor\" stroke=\"none\"/>",
  "diagrams": "<path d=\"M3 5L8.5 12L3 19M8.5 12H15.5M21 5L15.5 12L21 19\"/><circle cx=\"8.5\" cy=\"12\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"15.5\" cy=\"12\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/>",
  "effective-action": "<path d=\"M3.5 3.5L8.5 8.5M20.5 3.5L15.5 8.5M3.5 20.5L8.5 15.5M20.5 20.5L15.5 15.5\"/><circle cx=\"12\" cy=\"12\" r=\"4.9\"/><path d=\"M8.9 13.5L13.5 8.9M10.5 15.1L15.1 10.5\"/>",
  "loops": "<path d=\"M2 12H22\"/><circle cx=\"12\" cy=\"12\" r=\"6.2\"/><circle cx=\"5.8\" cy=\"12\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"18.2\" cy=\"12\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>",
  "divergences": "<path d=\"M4 3.5V20H21\"/><path d=\"M5.6 18.5C12 18.3 16 16.4 17.2 4\"/><path d=\"M18.6 3.5V20\" stroke-dasharray=\"1.5 1.8\"/>",
  "power-counting": "<path d=\"M8.6 4.5H5.4V19.5H8.6M15.4 4.5H18.6V19.5H15.4\"/><circle cx=\"12\" cy=\"12\" r=\"1.7\" fill=\"currentColor\" stroke=\"none\"/>",
  "regularization": "<path d=\"M2.5 19.5H21.5\"/><path d=\"M3 18.3C9 17.9 12.4 13 15.2 5.6\"/><path d=\"M15.2 3V19.5\"/><path d=\"M17.4 8.2L20.6 5M17.4 12.7L21 9.1M17.4 17.2L21 13.6\"/>",
  "renormalization-idea": "<path d=\"M3 6.5C9 8.5 15 15.5 21 17.5M3 17.5C9 15.5 15 8.5 21 6.5M3 12H21\"/><circle cx=\"12\" cy=\"12\" r=\"1.9\" fill=\"currentColor\" stroke=\"none\"/>",
  "counterterms": "<path d=\"M2 12H7.6M16.4 12H22\"/><circle cx=\"12\" cy=\"12\" r=\"4.4\"/><path d=\"M8.9 8.9L15.1 15.1M15.1 8.9L8.9 15.1\"/>",
  "running": "<path d=\"M4 3.5V20H21\"/><path d=\"M5.6 17.6C10.5 17 15.4 13.4 19.2 6.4\"/><path d=\"M19.21 8.9L19.2 6.4L17.1 7.76\"/>",
  "callan-symanzik": "<path d=\"M3 7.8C9 7.8 13 5 21 4M3 12.2C9 12.2 13 9.6 21 8.8M3 16.6C9 16.6 13 14.3 21 13.6M3 21C9 21 13 19 21 18.4\"/><circle cx=\"6.6\" cy=\"12.15\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"17.4\" cy=\"9.35\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/>",
  "birkhoff": "<circle cx=\"12\" cy=\"12\" r=\"7.4\"/><path d=\"M10.2 10.2L13.8 13.8M13.8 10.2L10.2 13.8\"/><path d=\"M19.02 6.57L16.56 6.17L17.55 8.46\"/>",
  "wilson": "<circle cx=\"12\" cy=\"12\" r=\"8.6\"/><circle cx=\"12\" cy=\"12\" r=\"4.6\"/><path d=\"M17.27 14.18L18.93 14.87M14.18 17.27L14.87 18.93M9.82 17.27L9.13 18.93M6.73 14.18L5.07 14.87M6.73 9.82L5.07 9.13M9.82 6.73L9.13 5.07M14.18 6.73L14.87 5.07M17.27 9.82L18.93 9.13\"/>",
  "block-spins": "<path d=\"M4.5 4.5H19.5V19.5H4.5ZM4.5 9.5H19.5M4.5 14.5H19.5M9.5 4.5V19.5M14.5 4.5V19.5\"/><rect x=\"5.7\" y=\"5.7\" width=\"2.6\" height=\"2.6\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"10.7\" y=\"5.7\" width=\"2.6\" height=\"2.6\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"5.7\" y=\"10.7\" width=\"2.6\" height=\"2.6\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"15.7\" y=\"15.7\" width=\"2.6\" height=\"2.6\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"10.7\" y=\"15.7\" width=\"2.6\" height=\"2.6\" fill=\"currentColor\" stroke=\"none\"/>",
  "fixed-points": "<circle cx=\"12\" cy=\"12\" r=\"1.9\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M2.8 12H8.2M21.2 12H15.8M12 8.6V3.4M12 15.4V20.6\"/><path d=\"M6.58 13.1L8.6 12L6.58 10.9\"/><path d=\"M17.42 10.9L15.4 12L17.42 13.1\"/><path d=\"M13.1 5.02L12 3L10.9 5.02\"/><path d=\"M10.9 18.98L12 21L13.1 18.98\"/>",
  "eft": "<path d=\"M4 4L20 20M20 4L4 20\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\" fill=\"currentColor\" stroke=\"none\"/>",
  "asymptotic-freedom": "<path d=\"M4 3.5V20H21\"/><path d=\"M5.9 4.8C7 13.6 12 17.4 20.6 18.3\"/>",
  "connections": "<path d=\"M3 20.2C9 18.6 15 18.6 21 20.2\"/><path d=\"M6 4.5V18.9M12 3.5V18.4M18 4.5V18.9\"/><path d=\"M6 14C9.5 13.4 14.5 9.4 18 7.6\"/><circle cx=\"6\" cy=\"14\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"11.25\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"18\" cy=\"7.6\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>",
  "gauge-fixing": "<path d=\"M3 6C9 9 15 9 21 6M3 11.5C9 14.5 15 14.5 21 11.5M3 17C9 20 15 20 21 17\"/><path d=\"M12 2.5V22\"/><circle cx=\"12\" cy=\"8.25\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"13.75\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"19.25\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>",
  "anomalies": "<path d=\"M7.5 6V18L17 12Z\"/><path d=\"M2.5 6H7.5M2.5 18H7.5M17 12H21.5\"/>",
  "topology": "<path d=\"M20.2 12C20.2 12.84 20.05 13.73 19.77 14.52C19.49 15.31 19.05 16.1 18.53 16.74C18.01 17.39 17.34 17.97 16.65 18.4C15.95 18.82 15.15 19.14 14.37 19.31C13.6 19.48 12.76 19.5 12 19.41C11.24 19.31 10.47 19.07 9.81 18.74C9.15 18.41 8.54 17.94 8.05 17.44C7.56 16.94 7.16 16.33 6.88 15.72C6.6 15.12 6.43 14.45 6.37 13.83C6.3 13.21 6.37 12.57 6.5 12C6.63 11.43 6.88 10.89 7.17 10.43C7.46 9.97 7.84 9.57 8.23 9.26C8.61 8.94 9.06 8.71 9.49 8.54C9.92 8.38 10.37 8.3 10.79 8.28C11.21 8.26 11.63 8.31 12 8.41C12.37 8.5 12.72 8.67 13.02 8.85C13.33 9.03 13.59 9.26 13.82 9.5C14.04 9.73 14.23 10.01 14.37 10.28C14.52 10.55 14.62 10.84 14.69 11.12C14.77 11.41 14.8 11.71 14.8 12C14.8 12.29 14.77 12.59 14.69 12.88C14.62 13.16 14.52 13.45 14.37 13.72C14.23 13.99 14.04 14.27 13.82 14.5C13.59 14.74 13.33 14.97 13.02 15.15C12.72 15.33 12.37 15.5 12 15.59C11.63 15.69 11.21 15.74 10.79 15.72C10.37 15.7 9.92 15.62 9.49 15.46C9.06 15.29 8.61 15.06 8.23 14.74C7.84 14.43 7.46 14.03 7.17 13.57C6.88 13.11 6.63 12.57 6.5 12C6.37 11.43 6.3 10.79 6.37 10.17C6.43 9.55 6.6 8.88 6.88 8.28C7.16 7.67 7.56 7.06 8.05 6.56C8.54 6.06 9.15 5.59 9.81 5.26C10.47 4.93 11.24 4.69 12 4.59C12.76 4.5 13.6 4.52 14.37 4.69C15.15 4.86 15.95 5.18 16.65 5.6C17.34 6.03 18.01 6.61 18.53 7.26C19.05 7.9 19.49 8.69 19.77 9.48C20.05 10.27 20.2 11.16 20.2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/>",
  "theory-space": "<circle cx=\"4.6\" cy=\"12\" r=\"1.9\"/><circle cx=\"19.4\" cy=\"12\" r=\"2\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M6.5 12H17.2\"/><path d=\"M11.18 13.1L13.2 12L11.18 10.9\"/><path d=\"M3.2 4.4C10 4.8 15.6 7.8 18.2 10.4\"/><path d=\"M9.98 6.78L12.28 6.57L10.87 4.76\"/><path d=\"M3.2 19.6C10 19.2 15.6 16.2 18.2 13.6\"/><path d=\"M10.87 19.24L12.28 17.42L9.98 17.22\"/>",
  "topological-spaces": "<circle cx=\"8.8\" cy=\"12\" r=\"6.2\" stroke-dasharray=\"1.9 1.8\"/><circle cx=\"15.2\" cy=\"12\" r=\"6.2\" stroke-dasharray=\"1.9 1.8\"/><circle cx=\"12\" cy=\"12\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/>",
  "invariants": "<path d=\"M2.6 12C2.6 8.2 6.8 5.6 12 5.6S21.4 8.2 21.4 12S17.2 18.4 12 18.4S2.6 15.8 2.6 12Z\"/><path d=\"M7.6 11.2C9.2 13.4 14.8 13.4 16.4 11.2\"/><path d=\"M9 12.3C10.4 10.7 13.6 10.7 15 12.3\"/>",
  "homotopy": "<path d=\"M4.2 16.5C3.9 15.68 4.67 11.42 5.8 9.5C6.93 7.58 9.1 5.65 11 5C12.9 4.35 15.67 4.67 17.2 5.6C18.73 6.53 20.17 8.87 20.2 10.6C20.23 12.33 18.83 14.97 17.4 16C15.97 17.03 13.23 17.07 11.6 16.8C9.97 16.53 8.83 14.45 7.6 14.4C6.37 14.35 4.5 17.32 4.2 16.5Z\"/><circle cx=\"13.2\" cy=\"10.6\" r=\"1.9\"/><circle cx=\"4.2\" cy=\"16.5\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M18.01 8.29L19.9 9.6L19.98 7.3\"/>",
  "homology": "<path d=\"M3.4 18.6H13.4L8.4 6.6ZM13.4 18.6L20.6 9.2L8.4 6.6\"/><circle cx=\"3.4\" cy=\"18.6\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"13.4\" cy=\"18.6\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"8.4\" cy=\"6.6\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"20.6\" cy=\"9.2\" r=\"1.35\" fill=\"currentColor\" stroke=\"none\"/>",
  "manifolds": "<path d=\"M3.6 8.2C9 5 15 5 20.4 8.2M3.6 17.6C9 14.4 15 14.4 20.4 17.6M3.6 8.2C4.8 11.2 4.8 14.6 3.6 17.6M20.4 8.2C19.2 11.2 19.2 14.6 20.4 17.6\"/><path d=\"M9.2 6.3C10 9.4 10 12.6 9.2 15.7M14.8 6.3C14 9.4 14 12.6 14.8 15.7M4.4 12.9C9.2 9.8 14.8 9.8 19.6 12.9\"/>",
  "tangent-vectors": "<path d=\"M3 19.4C9.5 19.4 13.5 15 14.6 4.4\"/><circle cx=\"11.06\" cy=\"15.58\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M11.06 15.58L16.57 8.21\"/><path d=\"M16.23 10.59L16.57 8.21L14.39 9.21\"/>",
  "tensor-fields": "<path d=\"M2.8 18.6C8.8 15.4 15.2 15.4 21.2 18.6\"/><path d=\"M5.4 17.3L3.6 10.2\"/><path d=\"M5.16 11.89L3.6 10.2L3.03 12.43\"/><path d=\"M9.8 16.4L9.8 7.4\"/><path d=\"M10.9 9.42L9.8 7.4L8.7 9.42\"/><path d=\"M14.2 16.4L16.6 10.4\"/><path d=\"M16.87 12.68L16.6 10.4L14.83 11.86\"/><path d=\"M18.6 17.3L21 13.2\"/><path d=\"M20.93 15.5L21 13.2L19.03 14.38\"/>",
  "flows": "<path d=\"M4.4 18.4H15.6\"/><path d=\"M15.6 18.4L19.6 8.4\"/><path d=\"M19.87 10.68L19.6 8.4L17.83 9.86\"/><path d=\"M4.4 18.4L8.4 8.4\"/><path d=\"M8.4 8.4L17 5.6\"/><path d=\"M15.42 7.27L17 5.6L14.74 5.18\"/><path d=\"M17.9 6.2L19 7.6\" stroke-dasharray=\"0.1 1.4\"/><circle cx=\"4.4\" cy=\"18.4\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/>",
  "forms": "<path d=\"M3.6 18.4H14.6L20.4 6.6H9.4Z\"/><path d=\"M12.58 19.5L14.6 18.4L12.58 17.3\"/><path d=\"M9.5 8.9L9.4 6.6L7.52 7.93\"/><path d=\"M8.2 15.2L13.6 9.8M11.2 15.6L15.6 11.2\"/>",
  "stokes": "<path d=\"M4 12.6C4.17 10.87 4.97 7.97 6.4 6.6C7.83 5.23 10.57 4.4 12.6 4.4C14.63 4.4 17.33 5.27 18.6 6.6C19.87 7.93 20.43 10.47 20.2 12.4C19.97 14.33 18.8 17.03 17.2 18.2C15.6 19.37 12.57 19.6 10.6 19.4C8.63 19.2 6.5 18.13 5.4 17C4.3 15.87 3.83 14.33 4 12.6Z\"/><path d=\"M16.95 6.08L18.9 7.1L18.71 4.91\"/><path d=\"M7.02 17.68L5.1 16.6L5.23 18.8\"/><path d=\"M8.6 13.4L12 10M10.8 16L15.4 11.4M13.6 17.2L16.6 14.2\"/>",
  "de-rham": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"2.7\"/><circle cx=\"12\" cy=\"12\" r=\"5.8\" stroke-dasharray=\"1.7 1.7\"/><path d=\"M16.79 10.46L17.8 12.3L18.81 10.46\"/>",
  "riemannian": "<circle cx=\"12\" cy=\"12\" r=\"8.8\"/><path d=\"M12 5.2C9 8.4 7.4 12.6 7.6 16.6M12 5.2C15 8.4 16.6 12.6 16.4 16.6M7.6 16.6C10.4 18.3 13.6 18.3 16.4 16.6\"/>",
  "lie-groups": "<circle cx=\"12\" cy=\"13.6\" r=\"6.6\"/><path d=\"M3.6 7H20.4\"/><path d=\"M18.38 8.1L20.4 7L18.38 5.9\"/><circle cx=\"12\" cy=\"7\" r=\"1.6\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M13.23 10.22A3.6 3.6 0 0 1 14.76 15.91\"/><path d=\"M15.13 14.05L14.76 15.91L16.53 15.22\"/>",
  "group-actions": "<circle cx=\"12\" cy=\"12\" r=\"1.6\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"4.6\"/><circle cx=\"12\" cy=\"12\" r=\"8.6\"/><path d=\"M13.66 8.31L15.52 9.04L15.13 7.08\"/><path d=\"M6.43 17.44L4.55 16.3L4.6 18.5\"/>",
  "representations": "<circle cx=\"19.8\" cy=\"12\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"15.9\" cy=\"18.75\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"8.1\" cy=\"18.75\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"4.2\" cy=\"12\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"8.1\" cy=\"5.25\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"15.9\" cy=\"5.25\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"1.45\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"3.3\"/>",
  "covering-groups": "<ellipse cx=\"12\" cy=\"5.6\" rx=\"7.6\" ry=\"2.5\"/><ellipse cx=\"12\" cy=\"11\" rx=\"7.6\" ry=\"2.5\"/><ellipse cx=\"12\" cy=\"19\" rx=\"7.6\" ry=\"2.5\"/><path d=\"M16.6 7.6V17\" stroke-dasharray=\"1.5 1.7\"/><circle cx=\"16.6\" cy=\"7.6\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"16.6\" cy=\"13\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"16.6\" cy=\"21\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/>",
  "root-systems": "<circle cx=\"4.6\" cy=\"12\" r=\"2.3\"/><circle cx=\"12\" cy=\"12\" r=\"2.3\"/><circle cx=\"19.4\" cy=\"12\" r=\"2.3\"/><path d=\"M6.9 12H9.7M14.1 11H17.3M14.1 13H17.3\"/><path d=\"M15 9.6L16.9 12L15 14.4\"/>",
  "fibre-bundles": "<path d=\"M2.8 20.4C8.8 18.8 15.2 18.8 21.2 20.4\"/><path d=\"M4.6 4.4V18.4M8.3 3.6V17.8M12 3.3V17.6M15.7 3.6V17.8M19.4 4.4V18.4\"/>",
  "principal-bundles": "<path d=\"M2.8 20.4C8.8 18.8 15.2 18.8 21.2 20.4\"/><circle cx=\"5.6\" cy=\"11\" r=\"3\"/><circle cx=\"12\" cy=\"9.4\" r=\"3\"/><circle cx=\"18.4\" cy=\"11\" r=\"3\"/><path d=\"M5.6 14V18.4M12 12.4V17.8M18.4 14V18.4\" stroke-dasharray=\"1.3 1.5\"/><circle cx=\"2.78\" cy=\"9.97\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"13.03\" cy=\"6.58\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"21.22\" cy=\"12.03\" r=\"1.25\" fill=\"currentColor\" stroke=\"none\"/>",
  "bundle-connections": "<path d=\"M12 2.8V21.2\"/><path d=\"M3.4 16.6L20.6 7.4\"/><circle cx=\"12\" cy=\"12\" r=\"1.7\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M12 9.2L14.5 7.9L15.9 10.2\"/>",
  "parallel-transport": "<circle cx=\"12\" cy=\"11.2\" r=\"7.2\"/><circle cx=\"12\" cy=\"18.4\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M12 18.4L12 10.6\"/><path d=\"M13.05 12.53L12 10.6L10.95 12.53\"/><path d=\"M12 18.4L16.6 12.2\" stroke-dasharray=\"1.6 1.5\"/><path d=\"M16.3 14.38L16.6 12.2L14.6 13.12\"/><path d=\"M6.94 7.18L7.87 5.3L5.78 5.53\"/>",
  "curvature": "<path d=\"M4.6 4.6H19.4V19.4H4.6Z\"/><path d=\"M11.47 20.45L13.4 19.4L11.47 18.35\"/><path d=\"M20.45 12.53L19.4 10.6L18.35 12.53\"/><path d=\"M12.53 3.55L10.6 4.6L12.53 5.65\"/><path d=\"M3.55 11.47L4.6 13.4L5.65 11.47\"/><circle cx=\"12\" cy=\"12\" r=\"2.9\"/><circle cx=\"12\" cy=\"12\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>",
  "covariant-derivative": "<path d=\"M4 5.2H20L12 19.6Z\"/><path d=\"M7.4 8.2H16.6L12 16.4Z\"/>",
  "characteristic-classes": "<circle cx=\"12\" cy=\"12\" r=\"1.7\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"12\" r=\"6.3\" stroke-dasharray=\"1.6 1.7\"/><path d=\"M14.94 13.7L20.31 16.8\"/><path d=\"M18.41 16.76L20.31 16.8L19.33 15.18\"/><path d=\"M12 15.4L12 21.6\"/><path d=\"M11.09 19.93L12 21.6L12.91 19.93\"/><path d=\"M9.06 13.7L3.69 16.8\"/><path d=\"M4.67 15.18L3.69 16.8L5.59 16.76\"/><path d=\"M9.06 10.3L3.69 7.2\"/><path d=\"M5.59 7.24L3.69 7.2L4.67 8.82\"/><path d=\"M12 8.6L12 2.4\"/><path d=\"M12.91 4.07L12 2.4L11.09 4.07\"/><path d=\"M14.94 10.3L20.31 7.2\"/><path d=\"M19.33 8.82L20.31 7.2L18.41 7.24\"/>",
  "index-theorem": "<path d=\"M2.4 15.6H21.6\"/><path d=\"M5 13.4V17.8M8.2 13.4V17.8M15.8 13.4V17.8M19 13.4V17.8\"/><circle cx=\"12\" cy=\"15.6\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"11.2\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"12\" cy=\"6.8\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/>",
  "spin-structures": "<circle cx=\"12\" cy=\"14.4\" r=\"6.4\"/><circle cx=\"12\" cy=\"8\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M12 8L18.2 8\"/><path d=\"M16.36 9.01L18.2 8L16.36 6.99\"/><path d=\"M12 8L12 2.2\"/><path d=\"M13.01 4.04L12 2.2L10.99 4.04\"/>"
};
  TS.marks = {
  "new": "<circle cx=\"7\" cy=\"7\" r=\"5.3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\"/>",
  "seen": "<circle cx=\"7\" cy=\"7\" r=\"5.3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\"/><circle cx=\"7\" cy=\"7\" r=\"2.2\" fill=\"currentColor\"/>",
  "shaky": "<path fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.2\" stroke-linejoin=\"round\" d=\"M12.25 7C12.5 7.3 12.88 7.71 12.91 8.04C12.94 8.37 12.7 8.74 12.42 8.97C12.13 9.2 11.53 9.28 11.2 9.43C10.87 9.57 10.57 9.62 10.42 9.87C10.27 10.12 10.36 10.54 10.29 10.92C10.21 11.3 10.18 11.88 9.97 12.15C9.76 12.41 9.36 12.55 9.01 12.51C8.65 12.47 8.2 12.08 7.86 11.9C7.53 11.72 7.29 11.45 7 11.45C6.71 11.45 6.47 11.72 6.14 11.9C5.8 12.08 5.35 12.47 4.99 12.51C4.64 12.55 4.24 12.41 4.03 12.15C3.82 11.88 3.79 11.3 3.71 10.92C3.64 10.54 3.73 10.12 3.58 9.87C3.43 9.62 3.13 9.57 2.8 9.43C2.47 9.28 1.87 9.2 1.58 8.97C1.3 8.74 1.06 8.37 1.09 8.04C1.12 7.71 1.5 7.3 1.75 7C2 6.7 2.44 6.49 2.57 6.22C2.7 5.95 2.63 5.72 2.55 5.38C2.47 5.04 2.14 4.55 2.11 4.17C2.08 3.8 2.14 3.34 2.37 3.12C2.61 2.9 3.14 2.88 3.54 2.87C3.93 2.86 4.41 3.09 4.72 3.05C5.03 3.02 5.19 2.89 5.41 2.64C5.63 2.39 5.78 1.84 6.04 1.56C6.31 1.28 6.68 0.95 7 0.95C7.32 0.95 7.69 1.28 7.96 1.56C8.22 1.84 8.37 2.39 8.59 2.64C8.81 2.89 8.97 3.02 9.28 3.05C9.59 3.09 10.07 2.86 10.46 2.87C10.86 2.88 11.39 2.9 11.63 3.12C11.86 3.34 11.92 3.8 11.89 4.18C11.86 4.55 11.53 5.04 11.45 5.38C11.37 5.72 11.3 5.95 11.43 6.22C11.56 6.49 12 6.7 12.25 7Z\"/>",
  "got": "<circle cx=\"7\" cy=\"7\" r=\"5.9\" fill=\"currentColor\"/>",
  "planned": "<circle cx=\"7\" cy=\"7\" r=\"5.3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.15\" stroke-dasharray=\"1.7 2\"/>"
};
  TS.icons = {
  "find": "<circle cx=\"10.5\" cy=\"10.5\" r=\"6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"/><path d=\"M15 15L20.5 20.5\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"/>",
  "surface": "<circle cx=\"12\" cy=\"12\" r=\"8.2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"/><path d=\"M12 3.8A8.2 8.2 0 0 1 12 20.2Z\" fill=\"currentColor\"/>",
  "brand": "<circle cx=\"12\" cy=\"12\" r=\"11\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.2\"/><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.25\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.2 7.2C9 7.4 13.2 9 15.8 11.2\"/><path d=\"M4.2 16.8C9 16.6 13.2 15 15.8 12.8\"/><path d=\"M3.4 12H14.4\"/><path d=\"M8.36 13.01L10.2 12L8.36 10.99\"/></g><circle cx=\"17.4\" cy=\"12\" r=\"2.1\" fill=\"currentColor\"/>"
};
  TS.wobble = "M15 0C15.38 0.56 15.91 1.21 16.04 1.81C16.18 2.41 16.1 3.08 15.81 3.61C15.52 4.14 14.84 4.6 14.3 5C13.76 5.41 13.01 5.67 12.56 6.05C12.12 6.43 11.8 6.78 11.62 7.3C11.44 7.82 11.55 8.5 11.49 9.17C11.44 9.83 11.5 10.68 11.28 11.28C11.06 11.88 10.68 12.46 10.17 12.76C9.66 13.06 8.89 13.08 8.22 13.08C7.55 13.08 6.76 12.79 6.14 12.76C5.53 12.73 5 12.68 4.51 12.89C4.02 13.11 3.67 13.6 3.21 14.05C2.75 14.51 2.29 15.24 1.76 15.62C1.23 16 0.59 16.35 0 16.35C-0.59 16.35 -1.23 16 -1.76 15.62C-2.29 15.24 -2.75 14.51 -3.21 14.05C-3.67 13.6 -4.02 13.11 -4.51 12.89C-5 12.68 -5.53 12.73 -6.14 12.76C-6.76 12.79 -7.55 13.08 -8.22 13.08C-8.89 13.08 -9.66 13.06 -10.17 12.76C-10.68 12.46 -11.06 11.88 -11.28 11.28C-11.5 10.68 -11.44 9.83 -11.49 9.17C-11.55 8.5 -11.44 7.82 -11.62 7.3C-11.8 6.78 -12.12 6.43 -12.56 6.05C-13.01 5.67 -13.76 5.41 -14.3 5C-14.84 4.6 -15.52 4.14 -15.81 3.61C-16.1 3.08 -16.18 2.41 -16.04 1.81C-15.91 1.21 -15.38 0.56 -15 0C-14.62 -0.56 -14.03 -1.04 -13.77 -1.55C-13.51 -2.06 -13.4 -2.51 -13.44 -3.07C-13.48 -3.63 -13.84 -4.25 -14.02 -4.9C-14.19 -5.55 -14.5 -6.34 -14.47 -6.97C-14.43 -7.59 -14.2 -8.23 -13.78 -8.66C-13.36 -9.09 -12.6 -9.33 -11.96 -9.54C-11.32 -9.75 -10.5 -9.74 -9.93 -9.93C-9.36 -10.12 -8.9 -10.3 -8.53 -10.7C-8.17 -11.1 -8.02 -11.73 -7.74 -12.32C-7.47 -12.92 -7.26 -13.76 -6.87 -14.27C-6.48 -14.79 -5.96 -15.27 -5.4 -15.42C-4.83 -15.58 -4.1 -15.4 -3.47 -15.19C-2.84 -14.99 -2.18 -14.45 -1.6 -14.19C-1.02 -13.93 -0.53 -13.65 0 -13.65C0.53 -13.65 1.02 -13.93 1.6 -14.19C2.18 -14.45 2.84 -14.99 3.47 -15.19C4.1 -15.4 4.83 -15.58 5.4 -15.42C5.96 -15.27 6.48 -14.79 6.87 -14.27C7.26 -13.76 7.47 -12.92 7.74 -12.32C8.02 -11.73 8.17 -11.1 8.53 -10.7C8.9 -10.3 9.36 -10.12 9.93 -9.93C10.5 -9.74 11.32 -9.75 11.96 -9.54C12.6 -9.33 13.36 -9.09 13.78 -8.66C14.2 -8.23 14.43 -7.59 14.47 -6.97C14.5 -6.34 14.19 -5.55 14.02 -4.9C13.84 -4.25 13.48 -3.63 13.44 -3.07C13.4 -2.51 13.51 -2.06 13.77 -1.55C14.03 -1.04 14.62 -0.56 15 0Z";
  const NS = "http://www.w3.org/2000/svg";
  /* An idea's pictogram as an <svg>; `size` in CSS pixels, or omit it to size by CSS. */
  TS.glyph = function (id, size, cls) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "glyph" + (cls ? " " + cls : ""));
    if (size) { s.setAttribute("width", size); s.setAttribute("height", size); }
    s.innerHTML = '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' + (TS.glyphs[id] || "") + "</g>";
    return s;
  };
  TS.mark = function (state, label) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 14 14"); s.setAttribute("class", "mk mk-" + state);
    if (label) { s.setAttribute("role", "img"); s.setAttribute("aria-label", label); } else s.setAttribute("aria-hidden", "true");
    s.innerHTML = TS.marks[state] || TS.marks.new;
    return s;
  };
  TS.icon = function (name) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = TS.icons[name] || "";
    return s;
  };
})();

/* helper: _view3.js — a turnable orthographic view of three-space, shared by the figures of Plate II */
(function(){
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const unit = (a) => mul(a, 1 / (len(a) || 1));
  /* rotate v about the unit axis u by the angle a (Rodrigues) */
  function rot(v, u, a) {
    const c = Math.cos(a), s = Math.sin(a), uv = cross(u, v), ud = dot(u, v) * (1 - c);
    return [v[0] * c + uv[0] * s + u[0] * ud, v[1] * c + uv[1] * s + u[1] * ud, v[2] * c + uv[2] * s + u[2] * ud];
  }
  TS.v3 = { dot, cross, len, mul, add, sub, unit, rot };

  /* World z is up. yaw turns the scene about z; pitch tips its top towards the reader.
     to(w) returns view coordinates: x to the right, y up, z towards the reader. */
  TS.view3 = function (o) {
    o = o || {};
    const V = { yaw: o.yaw || 0, pitch: o.pitch == null ? 0.45 : o.pitch };
    V.to = (w) => {
      const cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), cp = Math.cos(V.pitch), sp = Math.sin(V.pitch);
      const x1 = cy * w[0] + sy * w[1], y1 = -sy * w[0] + cy * w[1], z1 = w[2];
      return [x1, z1 * cp + y1 * sp, z1 * sp - y1 * cp];
    };
    /* drag to turn: attach to a kit canvas */
    V.attach = (k, cvObj, redraw) => {
      let last = null;
      k.pointer(cvObj, {
        down: (p) => { last = p; },
        move: (p) => {
          if (!last) { last = p; return; }
          V.yaw -= (p.x - last.x) * 0.011;
          V.pitch = Math.max(-1.45, Math.min(1.45, V.pitch + (p.y - last.y) * 0.011));
          last = p; redraw();
        },
        up: () => { last = null; },
      });
    };
    return V;
  };
})();

/* sim: birkhoff.js */
(function(){
/* The Connes–Kreimer picture, computed. Dimensional regularization with z = ε/2 = (4 − d)/2.
   One loop: the s-channel bubble of massless φ⁴ at Euclidean momentum p, times 16π² (couplings stripped):
       f(z) = ∫₀¹dx Γ(z) (x(1−x)p²/4πμ²)^(−z) = Γ(z)Γ(1−z)²/Γ(2−2z) · u^(−z),   u = p²/(4πμ²).
   Two loops, nested: the "eye" graph Γ of the four-point function with one leg at zero momentum; a bubble γ
   sits inside the bubble Γ/γ. With massless G-functions,
       F(z) = Γ(z)Γ(1−z)²/Γ(2−2z) · Γ(2z)Γ(1−2z)Γ(1−z)/(Γ(1+z)Γ(2−3z)) · u^(−2z).
   Coproduct Δ(Γ) = Γ⊗1 + 1⊗Γ + γ⊗(Γ/γ), and Γ/γ is the one-loop bubble at momentum p.
   Birkhoff decomposition with T = pole part in z (minimal subtraction):
       φ₋(γ) = −T f,                 φ₊(γ) = f + φ₋(γ)
       R̄(Γ) = F + φ₋(γ) f,           φ₋(Γ) = −T R̄(Γ),       φ₊(Γ) = R̄(Γ) + φ₋(Γ)
   Laurent coefficients come from the trapezoidal rule on |z| = 0.25 (exponentially accurate).
   Scale: ℓ = ln(p²/μ̄²) with μ̄² = 4π e^(−γ_E) μ² (MS-bar), so ln u = ℓ − γ_E. */
TS.sim("birkhoff", {
  title: "Birkhoff decomposition of a dimensionally regularized loop",
  hint: "drag the radius and the scale; press Shrink",
  mount(root, opts, k) {
    const M = k.math, EG = 0.5772156649015329;
    /* ---------- complex arithmetic and Γ ---------- */
    const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const cexp = (a) => { const e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; };
    const clog = (a) => [Math.log(Math.hypot(a[0], a[1])), Math.atan2(a[1], a[0])];
    const csin = (a) => [Math.sin(a[0]) * Math.cosh(a[1]), Math.cos(a[0]) * Math.sinh(a[1])];
    const sc = (s, a) => [s * a[0], s * a[1]];
    const LG = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    function G(z) {
      if (z[0] < 0.5) return div([Math.PI, 0], mul(csin(sc(Math.PI, z)), G([1 - z[0], -z[1]])));
      const x = [z[0] - 1, z[1]], t = [x[0] + 7.5, x[1]];
      let a = [0.99999999999980993, 0];
      for (let i = 0; i < 8; i++) a = add(a, div([LG[i], 0], [x[0] + i + 1, x[1]]));
      return mul(sc(Math.sqrt(2 * Math.PI), cexp(sub(mul([x[0] + 0.5, x[1]], clog(t)), t))), a);
    }
    const lin = (a, z) => [a[0] + a[1] * z[0], a[1] * z[1]];            // a0 + a1 z  for real a0, a1 (as [a0, a1])
    const G11 = (z) => div(mul(G(z), mul(G(lin([1, -1], z)), G(lin([1, -1], z)))), G(lin([2, -2], z)));
    const G1z1 = (z) => div(mul(mul(G(sc(2, z)), G(lin([1, -2], z))), G(lin([1, -1], z))), mul(G(lin([1, 1], z)), G(lin([2, -3], z))));
    const upow = (lnu, n, z) => cexp(sc(-n * lnu, z));                  // u^(−n z)

    /* ---------- the card ---------- */
    const ui = k.card({ cols: true });
    const cols = [k.h("div"), k.h("div"), k.h("div")];
    ui.stage.append(...cols);
    const H = (w) => M.clamp(Math.round(w * 0.92), 250, 360);
    const cvs = cols.map((d) => k.canvas(d, { height: H }));
    const pad = { l: 40, r: 10, t: 28, b: 34 };
    const Ps = cvs.map((cv) => k.plot(cv, { x: [-1, 1], y: [-1, 1], pad, xlabel: " ", ylabel: "" }));
    const [zP, bP, rP] = Ps;

    const graph = k.select(ui.controls, { label: "graph", id: "graph", value: opts.graph === "nested" ? "nested" : "one", options: [
      { value: "one", label: "one loop: the bubble γ" }, { value: "nested", label: "two loops: a bubble inside a bubble" }] });
    const rad = k.slider(ui.controls, { label: "circle radius $r$", id: "r", min: 0.02, max: 0.45, value: opts.r || (opts.graph === "nested" ? 0.1 : 0.3), log: true, fmt: (v) => v.toFixed(3) });
    const scale = k.slider(ui.controls, { label: "scale $\\bar\\mu/p$", id: "mu", min: 0.1, max: 10, value: opts.mu || 1, log: true, fmt: (v) => v.toFixed(2) });
    const naive = k.check(ui.controls, { label: "compare naive subtraction", id: "naive", value: !!opts.naive });
    let dirn = -1;
    const shrink = k.loop((dt) => {
      const lr = Math.log(rad.value) + dirn * dt * 0.9, lo = Math.log(0.02), hi = Math.log(0.45);
      if (lr <= lo) dirn = 1; if (lr >= hi) dirn = -1;
      rad.set(Math.exp(M.clamp(lr, lo, hi)), true);
      draw();
    }, { autoplay: false });
    k.playButton(ui.controls, shrink, { run: "Shrink", pause: "Pause" });
    const ro = k.readout(ui.readout);

    /* ---------- Laurent coefficients (cached per scale) ---------- */
    let cache = null;
    function coeffs() {
      const ell = -2 * Math.log(scale.value), key = ell.toFixed(10);
      if (cache && cache.key === key) return cache;
      const lnu = ell - EG;
      const f = (z) => mul(G11(z), upow(lnu, 1, z));
      const F = (z) => mul(mul(G11(z), G1z1(z)), upow(lnu, 2, z));
      const Rb = (z) => sub(F(z), div(f(z), z));
      const N = 64, rho = 0.25;
      const lau = (g, n) => { let s = [0, 0]; for (let j = 0; j < N; j++) { const th = (2 * Math.PI * j) / N, z = [rho * Math.cos(th), rho * Math.sin(th)]; s = add(s, mul(g(z), cexp(sc(-n, clog(z))))); } return s[0] / N; };
      cache = { key, ell, lnu, f, F, Rb,
        f1: lau(f, -1), f0: lau(f, 0),
        R2: lau(Rb, -2), R1: lau(Rb, -1), R0: lau(Rb, 0),
        F2: lau(F, -2), F1: lau(F, -1), F0: lau(F, 0) };
      return cache;
    }

    /* ---------- drawing helpers ---------- */
    function square(P, cx, cy, half) {
      P.set({}); const R = P.rect, asp = R.h / R.w;
      let hw = half, hh = half * asp;
      if (hh < half) { hh = half; hw = half / asp; }
      P.set({ x: [cx - hw, cx + hw], y: [cy - hh, cy + hh] });
    }
    function axes(P) { const c = k.colors(); P.hline(0, { color: c.muted, alpha: 0.7 }); P.vline(0, { color: c.muted, alpha: 0.7 }); }
    function title(P, s) { P.text(P.rect.l, 14, s, { px: true, size: 12, color: k.colors().ink, halo: false }); }
    const NS = 360;
    const thetas = Array.from({ length: NS + 1 }, (_, j) => (2 * Math.PI * j) / NS);
    function gradientPath(P, pts, opt = {}) {        // pts[j] at angle θ_j; colour runs along the parameter
      const c = k.colors(), ctx = P === zP ? cvs[0].ctx : P === bP ? cvs[1].ctx : cvs[2].ctx;
      P.clip(() => {
        ctx.lineWidth = opt.width || 2.5; ctx.lineCap = "round"; ctx.setLineDash([]);
        for (let j = 0; j < NS; j++) {
          const a = pts[j], b = pts[j + 1];
          if (!a || !b) continue;
          ctx.strokeStyle = c.seq(0.32 + 0.66 * (j / NS));
          ctx.beginPath(); ctx.moveTo(P.X(a[0]), P.Y(a[1])); ctx.lineTo(P.X(b[0]), P.Y(b[1])); ctx.stroke();
        }
      });
      arrow(P, pts, Math.round(NS * 0.06), c.seq(0.4));
    }
    function solidPath(P, pts, color, dash, width) {
      P.line(pts.map((q) => q[0]), pts.map((q) => q[1]), { color, width: width || 2, dash });
      arrow(P, pts, Math.round(NS * 0.06), color);
    }
    function arrow(P, pts, j, color) {
      const a = pts[j], b = pts[j + 2];
      if (!a || !b) return;
      const ctx = (P === zP ? cvs[0] : P === bP ? cvs[1] : cvs[2]).ctx;
      const x0 = P.X(a[0]), y0 = P.Y(a[1]), x1 = P.X(b[0]), y1 = P.Y(b[1]);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      if (!Number.isFinite(ang) || !P.inside(x1, y1)) return;
      ctx.save(); ctx.fillStyle = color; ctx.beginPath();
      ctx.moveTo(x1 + 7 * Math.cos(ang), y1 + 7 * Math.sin(ang));
      ctx.lineTo(x1 + 6 * Math.cos(ang + 2.5), y1 + 6 * Math.sin(ang + 2.5));
      ctx.lineTo(x1 + 6 * Math.cos(ang - 2.5), y1 + 6 * Math.sin(ang - 2.5));
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    function cross(P, x, y, color, label) {
      const ctx = (P === zP ? cvs[0] : P === bP ? cvs[1] : cvs[2]).ctx, X = P.X(x), Y = P.Y(y);
      if (!P.inside(X, Y)) return;
      ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(X - 5, Y - 5); ctx.lineTo(X + 5, Y + 5); ctx.moveTo(X + 5, Y - 5); ctx.lineTo(X - 5, Y + 5); ctx.stroke(); ctx.restore();
      if (label) P.text(x, y, label, { dy: 14, align: "center", size: 11, color: k.colors().ink2 });
    }
    const fitHalf = (sets, cx, cy) => { let m = 0; for (const s of sets) for (const q of s) if (q) m = Math.max(m, Math.abs(q[0] - cx), Math.abs(q[1] - cy)); return m; };

    let lastG = null;
    function draw() {
      const c = k.colors(), K = coeffs(), r = rad.value, nested = graph.value === "nested", showNaive = nested && naive.value;
      naive.el.style.display = nested ? "" : "none";
      if (lastG !== graph.value) { ro.clear(); lastG = graph.value; }
      const zs = thetas.map((t) => [r * Math.cos(t), r * Math.sin(t)]);

      /* values on the circle */
      let bare, minus, plus, plus0, nMinus = null, nPlus = null, nPlus0 = null;
      if (!nested) {
        bare = zs.map(K.f);
        minus = zs.map((z) => sc(-K.f1, div([1, 0], z)));                  // φ₋ = −(res)/z
        plus = zs.map((z, j) => add(bare[j], minus[j]));
        plus0 = [K.f0, 0];
      } else {
        bare = zs.map(K.F);
        const Rb = zs.map(K.Rb);
        minus = zs.map((z) => { const iz = div([1, 0], z); return sc(-1, add(sc(K.R2, mul(iz, iz)), sc(K.R1, iz))); });
        plus = zs.map((z, j) => add(Rb[j], minus[j]));
        plus0 = [K.R0, 0];
        if (showNaive) {
          nMinus = zs.map((z) => { const iz = div([1, 0], z); return sc(-1, add(sc(K.F2, mul(iz, iz)), sc(K.F1, iz))); });
          nPlus = zs.map((z, j) => add(bare[j], nMinus[j]));
          nPlus0 = [K.F0, 0];
        }
      }

      /* ---- z-plane ---- */
      square(zP, 0, 0, 1.08);
      zP.set({ xlabel: "Re z   (d = 4 − 2z)" }).clear().frame();
      title(zP, "Complex dimension z = ε/2");
      zP.clip((ctx) => {
        ctx.fillStyle = c.alpha(c.series[2], 0.12); ctx.fillRect(zP.rect.l, zP.rect.t, zP.rect.w, zP.rect.h);
        ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(zP.X(0), zP.Y(0), zP.X(r) - zP.X(0), 0, 7); ctx.fill();
        ctx.fillStyle = c.alpha(c.series[0], 0.12); ctx.beginPath(); ctx.arc(zP.X(0), zP.Y(0), zP.X(r) - zP.X(0), 0, 7); ctx.fill();
      });
      axes(zP);
      gradientPath(zP, zs);
      const sing = nested ? [[-0.5, "d = 5"], [0.5, "d = 3"]] : [[-1, "d = 6"], [1, "d = 2"]];
      for (const [x, l] of sing) cross(zP, x, 0, c.muted, l);
      cross(zP, 0, 0, c.mark, "");
      zP.text(0, 0, "d = 4", { dx: 8, dy: -10, size: 11, color: c.mark });
      zP.text(zP.rect.l + 6, zP.rect.b - 26, "disc C₊ ∋ 0: γ₊ holomorphic", { px: true, size: 11, color: c.ink2 });
      zP.text(zP.rect.l + 6, zP.rect.b - 11, "outside C₋ ∋ ∞: γ₋ holomorphic", { px: true, size: 11, color: c.ink2 });

      /* ---- bare loop and counterterm ---- */
      const sets = [bare, minus].concat(nMinus ? [nMinus] : []);
      const half = Math.max(1.5, fitHalf(sets, 0, 0) * 1.08);
      square(bP, 0, 0, half);
      bP.set({ xlabel: "Re" }).clear().frame();
      title(bP, nested ? "Bare φ(Γ) and its counterterm" : "Bare φ(γ) and its counterterm");
      axes(bP);
      if (nMinus) solidPath(bP, nMinus, c.flow, [6, 5], 2);
      solidPath(bP, minus, c.mark, null, 2);
      gradientPath(bP, bare);

      /* ---- renormalised ---- */
      if (!nested) square(rP, 2, 0, 6.2); else square(rP, 9, 0, 11);
      rP.set({ xlabel: "Re" }).clear().frame();
      title(rP, "Renormalized: γ₊ on the circle");
      axes(rP);
      // where γ₊(0) goes as the scale runs (μ̄/p from 0.1 to 10). The finite parts are polynomials in
      // ℓ = ln(p²/μ̄²): 2 − ℓ (one loop), c − 3ℓ + ℓ²/2 (two loops), c' − 5ℓ + ℓ² (naive); constants from K.
      const e0 = K.ell;
      const traj = nested ? ((cR) => (ell) => cR - 3 * ell + 0.5 * ell * ell)(K.R0 + 3 * e0 - 0.5 * e0 * e0) : ((c1) => (ell) => c1 - ell)(K.f0 + e0);
      const ells = M.linspace(-2 * Math.log(10), 2 * Math.log(10), 120);
      rP.line(ells.map(traj), ells.map(() => 0), { color: c.ink2, width: 6, alpha: 0.18 });
      for (const m of [0.1, 1, 10]) { const x = traj(-2 * Math.log(m)); rP.dot(x, 0, { color: c.ink2, r: 2.5, ring: false }); if (m !== 1 && rP.inside(rP.X(x), rP.Y(0))) rP.text(x, 0, `μ̄/p = ${m}`, { dy: 16, align: "center", size: 10, color: c.muted }); }
      if (nPlus) {
        const ntraj = ((cN) => (ell) => cN - 5 * ell + ell * ell)(K.F0 + 5 * e0 - e0 * e0);
        rP.line(ells.map(ntraj), ells.map(() => 0), { color: c.flow, width: 6, alpha: 0.16 });
        solidPath(rP, nPlus, c.flow, [6, 5], 2);
        rP.dot(nPlus0[0], 0, { color: c.flow, r: 5 });
      }
      gradientPath(rP, plus);
      rP.dot(plus0[0], 0, { color: c.ink, r: 5 });
      const pxPerUnit = (rP.X(1) - rP.X(0)), lift = Math.min(rP.rect.h / 2 - 8, fitHalf([plus], plus0[0], 0) * pxPerUnit + 12);
      rP.text(plus0[0], 0, "γ₊(0)", { dy: -Math.max(16, lift), align: "center", size: 11, color: c.ink });

      /* ---- key + numbers ---- */
      const size = fitHalf([plus], plus0[0], 0);
      k.key(ui.key, [
        { label: "the circle |z| = r and its images (colour follows the angle)", color: c.seq(0.7) },
        { label: nested ? "counterterm $\\varphi_-(\\Gamma)=-T\\bar R(\\Gamma)$" : "counterterm $\\varphi_-(\\gamma)=-Tf$", color: c.mark },
        ...(showNaive ? [{ label: "naive: $-T\\varphi(\\Gamma)$ and $\\varphi-T\\varphi$", color: c.flow, dash: true }] : []),
      ]);
      const pm = (x) => (x < 0 ? "− " + Math.abs(x).toFixed(4) : "+ " + x.toFixed(4));
      const sg = (x) => (x < 0 ? "−" + Math.abs(x).toFixed(4) : x.toFixed(4));
      if (!nested) {
        ro.set("res", "residue of $f$ at $z=0$:", K.f1.toFixed(6));
        ro.set("ct", "counterterm $\\varphi_-$:", `${sg(-K.f1)} / z   (the same for every p and μ̄)`);
        ro.set("val", "$\\gamma_+(0)=2-\\ln(p^2/\\bar\\mu^2)$ =", K.f0.toFixed(5));
        ro.set("size", "size of the $\\gamma_+$ loop:", TS.fmt(size, 3));
      } else {
        ro.set("ct", "counterterm $\\varphi_-(\\Gamma)$:", `${sg(-K.R2)} / z² ${pm(-K.R1)} / z   (the same for every p and μ̄)`);
        ro.set("val", "$\\varphi_+(\\Gamma)(0)$ =", K.R0.toFixed(5));
        ro.set("size", "size of the $\\gamma_+$ loop:", TS.fmt(size, 3));
        if (showNaive) {
          ro.set("nct", "naive $-T\\varphi(\\Gamma)$:", `${sg(-K.F2)} / z² ${pm(-K.F1)} / z   (changes with p/μ̄)`);
          ro.set("nval", "naive finite part:", K.F0.toFixed(5));
        } else { ro.set("nct", "naive $-T\\varphi(\\Gamma)$:", "tick the box to compare"); ro.set("nval", "naive finite part:", "—"); }
      }
    }

    graph.on((g) => { rad.set(g === "nested" ? 0.1 : 0.3, true); draw(); });
    rad.on(draw); scale.on(draw); naive.on(draw);
    cvs.forEach((cv) => { cv.onResize = draw; });
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: cflow.js */
(function(){
/* A toy theory space with a c-function. Couplings g = (g1, g2); the RG is a gradient flow,
     β^i = μ dg^i/dμ = G^{ij} ∂_j c,     so towards the infrared (t = ln μ0/μ)  dg/dt = −G^{-1}∇c  and  dc/dt = −β·G·β ≤ 0.
   c(g) = 1 − ε1 g1²/2 − ε2 g2²/2 + (g1³ + g2³)/3 + κ g1² g2²  with ε1 = 1, ε2 = 0.8, κ = 0.15:
   a UV maximum at 0, saddles A = (1, 0) and B = (0, 0.8), an IR minimum.
   A "scheme change" is the diffeomorphism g' = φ(g): u = g1 + a g2², v = g2 + b u² (explicit inverse). Fixed points
   move, flows bend, but the eigenvalues of ∂β at fixed points and the values of c there do not change. */
TS.sim("cflow", {
  title: "RG flow as a gradient flow on theory space",
  hint: "click the plane to start a flow",
  mount(root, opts, k) {
    const M = k.math, E1 = 1, E2 = 0.8, KA = 0.15, SA = 0.5, SB = -0.45;
    const cfun = (x, y) => 1 - (E1 * x * x) / 2 - (E2 * y * y) / 2 + (x ** 3 + y ** 3) / 3 + KA * x * x * y * y;
    const grad = (x, y) => [-E1 * x + x * x + 2 * KA * x * y * y, -E2 * y + y * y + 2 * KA * x * x * y];
    let curved = opts.metric !== "flat", scheme = opts.scheme === "B" ? "B" : "A";
    // Zamolodchikov-like metric: δ_ij at the UV fixed point; its off-diagonal part vanishes on the axes, so the axes stay invariant
    function Ginv(x, y) {
      if (!curved) return [[1, 0], [0, 1]];
      const a = 1 + 1.5 * y * y, b = 0.9 * x * y, d = 1 + 1.5 * x * x, det = a * d - b * b;
      return [[d / det, -b / det], [-b / det, a / det]];
    }
    const beta = (x, y) => { const g = grad(x, y), Gi = Ginv(x, y); return [Gi[0][0] * g[0] + Gi[0][1] * g[1], Gi[1][0] * g[0] + Gi[1][1] * g[1]]; };
    // scheme change and its inverse
    const phi = (x, y) => { const u = x + SA * y * y; return [u, y + SB * u * u]; };
    const phiInv = (u, v) => { const y = v - SB * u * u; return [u - SA * y * y, y]; };
    const toView = (p) => (scheme === "A" ? p : phi(p[0], p[1]));
    const fromView = (p) => (scheme === "A" ? p : phiInv(p[0], p[1]));
    function betaView(u, v) { // β in the displayed coordinates: β' = J β
      if (scheme === "A") return beta(u, v);
      const [x, y] = phiInv(u, v), b = beta(x, y), uu = x + SA * y * y;
      const J = [[1, 2 * SA * y], [2 * SB * uu, 1 + 2 * SB * uu * 2 * SA * y]];
      return [J[0][0] * b[0] + J[0][1] * b[1], J[1][0] * b[0] + J[1][1] * b[1]];
    }

    // fixed points (in scheme-A coordinates)
    function newtonIR() {
      let x = 0.9, y = 0.55;
      for (let i = 0; i < 60; i++) {
        const f1 = -E1 + x + 2 * KA * y * y, f2 = -E2 + y + 2 * KA * x * x, a = 1, b = 4 * KA * y, cc = 4 * KA * x, d = 1, det = a * d - b * cc;
        x -= (d * f1 - b * f2) / det; y -= (-cc * f1 + a * f2) / det;
      }
      return [x, y];
    }
    const FP = [{ name: "UV", p: [0, 0] }, { name: "A", p: [E1, 0] }, { name: "B", p: [0, E2] }, { name: "IR", p: newtonIR() }];
    function exponents(pv) { // eigenvalues of ∂β'/∂g' at a fixed point, by central differences in the displayed coordinates
      const h = 1e-5, a = betaView(pv[0] + h, pv[1]), b = betaView(pv[0] - h, pv[1]), cc = betaView(pv[0], pv[1] + h), d = betaView(pv[0], pv[1] - h);
      const m = [[(a[0] - b[0]) / (2 * h), (cc[0] - d[0]) / (2 * h)], [(a[1] - b[1]) / (2 * h), (cc[1] - d[1]) / (2 * h)]];
      const tr = m[0][0] + m[1][1], det = m[0][0] * m[1][1] - m[0][1] * m[1][0], disc = tr * tr / 4 - det;
      if (disc < 0) return null; // would mean complex exponents: impossible for a gradient flow
      const s = Math.sqrt(disc);
      return [-(tr / 2 - s), -(tr / 2 + s)].sort((p, q) => q - p); // RG eigenvalues y = −λ, y > 0 relevant
    }

    /* ---------- trajectories (integrated in scheme A) ---------- */
    function flowFrom(p0, tMax = 60) {
      const pts = [p0.slice()], ts = [0], cs = [cfun(p0[0], p0[1])];
      let p = p0.slice(), t = 0;
      const f = (q) => { const b = beta(q[0], q[1]); return [-b[0], -b[1]]; };
      const dt = 0.02;
      while (t < tMax) {
        const k1 = f(p), k2 = f([p[0] + (dt / 2) * k1[0], p[1] + (dt / 2) * k1[1]]), k3 = f([p[0] + (dt / 2) * k2[0], p[1] + (dt / 2) * k2[1]]), k4 = f([p[0] + dt * k3[0], p[1] + dt * k3[1]]);
        p = [p[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), p[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
        t += dt;
        pts.push(p); ts.push(t); cs.push(cfun(p[0], p[1]));
        if (p[0] < -0.6 || p[0] > 1.7 || p[1] < -0.6 || p[1] > 1.5) { pts.out = true; break; }
        if (Math.hypot(k1[0], k1[1]) < 1e-6) break;
      }
      return { pts, ts, cs, out: !!pts.out };
    }
    function separatrices() { // unstable manifolds: UV → A, UV → B, A → IR, B → IR (and out of the frame)
      const out = [];
      const eps = 1e-3;
      out.push(flowFrom([eps, 0]), flowFrom([0, eps]), flowFrom([E1, eps]), flowFrom([E1, -eps]), flowFrom([eps, E2]), flowFrom([-eps, E2]), flowFrom([-eps, 0]), flowFrom([0, -eps]));
      for (const f of out) { const n = f.pts.length; f.pts = f.pts.filter((_, i) => i % 4 === 0 || i === n - 1); } // thin for drawing
      return out;
    }

    /* ---------- card ---------- */
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.82), 270, 430);
    const cvL = k.canvas(left, { height: HT, drag: true }), cvR = k.canvas(right, { height: HT });
    const RANGE = { A: { x: [-0.3, 1.3], y: [-0.3, 1.12] }, B: { x: [-0.3, 1.3], y: [-0.75, 1.0] } };
    const PL = k.plot(cvL, { x: RANGE[scheme].x, y: RANGE[scheme].y, xlabel: "coupling g₁", ylabel: "coupling g₂", grid: false });
    const PR = k.plot(cvR, { x: [0, 20], y: [0.78, 1.02], xlabel: "RG time  t = ln(μ₀/μ)", ylabel: "c along the flow" });
    const schemeSel = k.select(ui.controls, { label: "coordinates", value: scheme, options: [{ value: "A", label: "scheme A: g" }, { value: "B", label: "scheme B: g′ = φ(g)" }] });
    const metricChk = k.check(ui.controls, { label: "curved Zamolodchikov metric", value: curved });
    const anim = k.loop(step);
    k.playButton(ui.controls, anim);
    const ro = k.readout(ui.readout);

    let traj = flowFrom(opts.start || [0.06, 0.025]), seps = separatrices(), sAnim = 0;
    const off = document.createElement("canvas"), offCtx = off.getContext("2d");
    let heatKey = "";
    function renderHeat(c) {
      const R = PL.rect, n = 150, key = `${scheme}|${c.dark}|${Math.round(R.w)}|${Math.round(R.h)}`;
      if (key === heatKey) return;
      off.width = n; off.height = n;
      const img = offCtx.createImageData(n, n), d = img.data, pan = c.rgb(c.panel);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const u = PL.ix(R.l + ((i + 0.5) / n) * R.w), v = PL.iy(R.t + ((j + 0.5) / n) * R.h), g = fromView([u, v]);
        const t = M.clamp((cfun(g[0], g[1]) - 0.78) / (1.0 - 0.78), 0, 1), col = c.seqRGB(0.06 + 0.42 * t), a = 0.65, o = 4 * (j * n + i);
        d[o] = pan[0] + (col[0] - pan[0]) * a; d[o + 1] = pan[1] + (col[1] - pan[1]) * a; d[o + 2] = pan[2] + (col[2] - pan[2]) * a; d[o + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      heatKey = key;
    }
    function contourSegs(levels) { // marching squares on c in displayed coordinates
      const nx = 70, ny = 70, X = PL.opt.x, Y = PL.opt.y, V = [];
      for (let j = 0; j <= ny; j++) { const row = []; for (let i = 0; i <= nx; i++) { const u = X[0] + ((X[1] - X[0]) * i) / nx, v = Y[0] + ((Y[1] - Y[0]) * j) / ny, g = fromView([u, v]); row.push(cfun(g[0], g[1])); } V.push(row); }
      const segs = [];
      const P = (i, j) => [X[0] + ((X[1] - X[0]) * i) / nx, Y[0] + ((Y[1] - Y[0]) * j) / ny];
      for (const L of levels) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = V[j][i] - L, b = V[j][i + 1] - L, cc = V[j + 1][i + 1] - L, d = V[j + 1][i] - L, pts = [];
        const edge = (va, vb, pa, pb) => { if ((va > 0) !== (vb > 0)) { const t = va / (va - vb); pts.push([pa[0] + t * (pb[0] - pa[0]), pa[1] + t * (pb[1] - pa[1])]); } };
        edge(a, b, P(i, j), P(i + 1, j)); edge(b, cc, P(i + 1, j), P(i + 1, j + 1)); edge(cc, d, P(i + 1, j + 1), P(i, j + 1)); edge(d, a, P(i, j + 1), P(i, j));
        if (pts.length >= 2) segs.push([pts[0], pts[1]]); if (pts.length === 4) segs.push([pts[2], pts[3]]);
      }
      return segs;
    }
    let cont = null, contKey = "";
    function drawLeft() {
      const c = k.colors(), ctx = cvL.ctx;
      PL.set({ x: RANGE[scheme].x, y: RANGE[scheme].y, xlabel: scheme === "A" ? "coupling g₁" : "coupling g′₁", ylabel: scheme === "A" ? "coupling g₂" : "coupling g′₂" }).clear();
      renderHeat(c);
      const R = PL.rect;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(off, R.l, R.t, R.w, R.h); ctx.restore();
      PL.frame();
      const ck = `${scheme}|${R.w}|${R.h}`;
      if (ck !== contKey) { cont = contourSegs([0.8, 0.82, 0.84, 0.86, 0.88, 0.9, 0.92, 0.94, 0.96, 0.98]); contKey = ck; }
      PL.clip(() => {
        ctx.strokeStyle = c.muted; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.beginPath();
        for (const s of cont) { ctx.moveTo(PL.X(s[0][0]), PL.Y(s[0][1])); ctx.lineTo(PL.X(s[1][0]), PL.Y(s[1][1])); }
        ctx.stroke(); ctx.globalAlpha = 1;
        // the direction field (towards the infrared), as short arrows
        ctx.strokeStyle = c.ink2; ctx.fillStyle = c.ink2; ctx.globalAlpha = 0.42; ctx.lineWidth = 1.2;
        const nA = 11;
        for (let j = 0; j <= nA; j++) for (let i = 0; i <= nA; i++) {
          const u = PL.opt.x[0] + ((PL.opt.x[1] - PL.opt.x[0]) * (i + 0.5)) / (nA + 1), v = PL.opt.y[0] + ((PL.opt.y[1] - PL.opt.y[0]) * (j + 0.5)) / (nA + 1);
          const b = betaView(u, v); let dx = -b[0] * (PL.X(1) - PL.X(0)), dy = -b[1] * (PL.Y(1) - PL.Y(0)); const l = Math.hypot(dx, dy);
          if (l < 1e-9) continue;
          dx /= l; dy /= l; const L = 9, x0 = PL.X(u) - (dx * L) / 2, y0 = PL.Y(v) - (dy * L) / 2, x1 = x0 + dx * L, y1 = y0 + dy * L;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - dx * 4 - dy * 2.5, y1 - dy * 4 + dx * 2.5); ctx.lineTo(x1 - dx * 4 + dy * 2.5, y1 - dy * 4 - dx * 2.5); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;
      });
      for (const s of seps) { const v = s.pts.map(toView); PL.line(v.map((q) => q[0]), v.map((q) => q[1]), { color: c.ink, width: 1.4, alpha: 0.7 }); }
      const tv = traj.pts.map(toView);
      PL.line(tv.map((q) => q[0]), tv.map((q) => q[1]), { color: c.flow, width: 2.8 });
      PL.dot(tv[0][0], tv[0][1], { color: c.flow, r: 4, hollow: true });
      if (anim.running) { const i = Math.min(tv.length - 1, Math.floor(sAnim * (tv.length - 1))); PL.dot(tv[i][0], tv[i][1], { color: c.flow, r: 5.5 }); }
      for (const f of FP) {
        const v = toView(f.p);
        PL.dot(v[0], v[1], { color: c.mark, r: 5.5 });
        PL.text(v[0], v[1], f.name, { color: c.ink, size: 12, dx: 9, dy: -9, font: `600 12px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}` });
      }
    }
    function drawRight() {
      const c = k.colors();
      PR.clear().frame();
      for (const f of FP) { const cv = cfun(f.p[0], f.p[1]); PR.hline(cv, { color: c.mark, dash: [4, 4], alpha: 0.8 }); PR.text(20, cv, `c(${f.name})`, { color: c.ink2, size: 11, align: "right", dx: -4, dy: -9 }); }
      PR.line(traj.ts, traj.cs, { color: c.flow, width: 2.6 });
      if (anim.running) { const i = Math.min(traj.ts.length - 1, Math.floor(sAnim * (traj.ts.length - 1))); PR.dot(traj.ts[i], traj.cs[i], { color: c.flow, r: 5 }); }
    }
    function readouts() {
      ro.clear();
      for (const f of FP) {
        const v = toView(f.p), ex = exponents(v);
        const fx = (z) => (z < 0 && Math.abs(z) >= 5e-4 ? "−" : "") + Math.abs(z).toFixed(3);
        ro.set(f.name, `${f.name}: g* = (${fx(v[0])}, ${fx(v[1])}), c = ${cfun(f.p[0], f.p[1]).toFixed(4)}, RG eigenvalues y =`, ex ? ex.map(fx).join(", ") : "complex");
      }
      const last = traj.cs.length - 1;
      ro.set("dc", "this flow: c from", `${traj.cs[0].toFixed(4)} to ${traj.cs[last].toFixed(4)}${traj.out ? " where it leaves the frame" : ""}, never increasing`);
    }
    function keys() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "c (stronger tint = larger)", color: c.seq(0.45), swatch: true },
        { label: "contours of c", color: c.muted },
        { label: "flows between fixed points", color: c.ink },
        { label: "your flow", color: c.flow },
        { label: "fixed points", color: c.mark, swatch: true },
      ]);
    }
    function drawAll() { drawLeft(); drawRight(); readouts(); }
    function step(dt) { sAnim += dt / 5; if (sAnim > 1.2) sAnim = 0; drawLeft(); drawRight(); }

    k.pointer(cvL, {
      down(p) {
        if (!PL.inside(p.x, p.y)) return;
        const g = fromView([PL.ix(p.x), PL.iy(p.y)]);
        traj = flowFrom(g); sAnim = 0; drawAll();
      },
    });
    k.hover(cvR, PR, (t) => {
      if (t < 0) return [];
      let i = 0; while (i < traj.ts.length - 1 && traj.ts[i] < t) i++;
      return [{ label: `c at t = ${t.toFixed(1)}`, value: traj.cs[i].toFixed(4), color: k.colors().flow }];
    });
    schemeSel.on((v) => { scheme = v; heatKey = ""; contKey = ""; drawAll(); });
    metricChk.on((v) => { curved = v; seps = separatrices(); traj = flowFrom(traj.pts[0]); drawAll(); });
    anim.onChange(() => drawAll());
    cvL.onResize = () => { heatKey = ""; contKey = ""; drawLeft(); }; cvR.onResize = drawRight;
    k.onTheme(() => { heatKey = ""; keys(); drawAll(); });
    keys(); drawAll();
  },
});

})();

/* sim: characteristics.js */
(function(){
/* Characteristics of the Callan–Symanzik equation for φ⁴ in d = 4 − ε, with g = λ/16π²:
       β(g) = μ dg/dμ = −ε g + 3 g²   (one loop),      γ(g) = g²/12   (two loops),
   fixed point g* = ε/3, η = 2γ(g*) = ε²/54.
   The flow is solvable: u = 1/g obeys du/dt = ε u − 3, so u(t) = 3/ε + (u0 − 3/ε) e^{εt}  (u0 − 3t at ε = 0).
   Left: the plane (t = ln μ/μ0, g). Its colour is the coupling an experiment at the fixed probe scale μ0 would
   measure, i.e. the flow of (t, g) back to t = 0; it is constant along every characteristic, the integral curves of
   ∂_t + β(g)∂_g. Right: along the chosen characteristic, the local exponent of the propagator, G(p) ∝ p^(−2+η_eff)
   with η_eff = 2γ(ḡ) (up to O(g³) terms that vanish at the fixed point). */
TS.sim("characteristics", {
  title: "Characteristics of the Callan–Symanzik equation",
  hint: "drag the point; change the dimension",
  mount(root, opts, k) {
    const M = k.math;
    const T0 = -8, T1 = 8, GMAX = 0.8;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.74), 250, 380);
    const cvL = k.canvas(left, { height: H, drag: true }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [T0, T1], y: [0, GMAX], xlabel: "ln(μ/μ₀): the scale where the coupling is quoted", ylabel: "coupling g = λ/16π²", pad: { t: 30 } });
    const pR = k.plot(cvR, { x: [T0, T1], y: [0, 0.05], xlabel: "ln(p/μ₀)", ylabel: "local anomalous exponent", pad: { t: 30, l: 60 } });

    const eps = k.slider(ui.controls, { label: "$\\epsilon$ in $d=4-\\epsilon$", id: "eps", min: 0, max: 1, step: 0.01, value: opts.eps != null ? opts.eps : 1, fmt: (v) => v.toFixed(2) });
    const lines = k.check(ui.controls, { label: "show the vector field", id: "vf", value: true });
    const ro = k.readout(ui.readout);
    const P = { t: opts.t != null ? opts.t : 0, g: opts.g != null ? opts.g : 0.12 };

    /* ---------- the flow ---------- */
    const beta = (g, e) => -e * g + 3 * g * g;
    const gamma = (g) => (g * g) / 12;
    function flow(g0, dt, e) {                       // coupling after running by dt from g0; NaN past a Landau pole
      if (!(g0 > 0)) return 0;
      const u0 = 1 / g0;
      const u = e < 1e-5 ? u0 - 3 * dt : 3 / e + (u0 - 3 / e) * Math.exp(e * dt);
      return u > 0 ? 1 / u : NaN;
    }

    /* ---------- background: the coupling at the probe scale, cached as an offscreen image ---------- */
    let bg = null, bgKey = "";
    function background() {
      const c = k.colors(), e = eps.value, R = pL.rect, w = Math.max(1, Math.round(R.w / 2)), h = Math.max(1, Math.round(R.h / 2));   // half resolution, smoothed when drawn
      const key = [e, w, h, c.dark].join();
      if (bg && bgKey === key) return bg;
      const off = document.createElement("canvas"); off.width = w; off.height = h;
      const ctx = off.getContext("2d"), img = ctx.createImageData(w, h), d = img.data;
      const undef = c.rgb(c.rule);
      for (let j = 0; j < h; j++) {
        const g = GMAX * (1 - (j + 0.5) / h);
        for (let i = 0; i < w; i++) {
          const t = T0 + ((i + 0.5) / w) * (T1 - T0);
          const gp = flow(g, -t, e), o = 4 * (j * w + i);
          if (Number.isFinite(gp)) { const col = c.seqRGB(0.08 + 0.52 * Math.min(1, gp / GMAX)); d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
          else { d[o] = undef[0]; d[o + 1] = undef[1]; d[o + 2] = undef[2]; d[o + 3] = 255; }
        }
      }
      ctx.putImageData(img, 0, 0);
      bg = off; bgKey = key;
      return bg;
    }

    function curve(t0, g0, e, n = 400) {
      const ts = M.linspace(T0, T1, n), gs = ts.map((t) => flow(g0, t - t0, e));
      return { ts, gs };
    }
    function title(Pl, s) { Pl.text(Pl.rect.l, 15, s, { px: true, size: 12, color: k.colors().ink, halo: false }); }

    function draw() {
      const c = k.colors(), e = eps.value, gs = e / 3, eta = (e * e) / 54;
      /* ---- left ---- */
      pL.clear();
      const R = pL.rect;
      cvL.ctx.save(); cvL.ctx.imageSmoothingEnabled = true; cvL.ctx.drawImage(background(), R.l, R.t, R.w, R.h); cvL.ctx.restore();
      pL.frame();
      title(pL, "Characteristics: integral curves of ∂/∂t + β(g) ∂/∂g");
      if (lines.value) {                              // the vector field (1, β), drawn in screen space
        const ctx = cvL.ctx;
        pL.clip(() => {
          ctx.strokeStyle = c.alpha(c.ink, 0.45); ctx.fillStyle = c.alpha(c.ink, 0.45); ctx.lineWidth = 1.2; ctx.setLineDash([]);
          for (let t = T0 + 1; t < T1; t += 2) for (let g = 0.05; g < GMAX; g += 0.1) {
            const x = pL.X(t), y = pL.Y(g), dx = pL.X(t + 1) - x, dy = pL.Y(g + beta(g, e)) - y, L = Math.hypot(dx, dy) || 1;
            const ux = dx / L, uy = dy / L, s = 9;
            ctx.beginPath(); ctx.moveTo(x - ux * s, y - uy * s); ctx.lineTo(x + ux * s, y + uy * s); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + ux * (s + 3), y + uy * (s + 3)); ctx.lineTo(x + ux * s - uy * 3, y + uy * s + ux * 3); ctx.lineTo(x + ux * s + uy * 3, y + uy * s - ux * 3); ctx.fill();
          }
        });
      }
      for (const gp of [0.03, 0.06, 0.1, 0.15, 0.22, 0.3, 0.42, 0.58]) {   // a family of characteristics, labelled by their probe value
        const cu = curve(0, gp, e);
        pL.line(cu.ts, cu.gs, { color: c.alpha(c.ink, 0.5), width: 1.1 });
      }
      if (e > 0) { pL.hline(gs, { color: c.mark, width: 1.8, dash: [6, 4] }); pL.text(T1, gs, "fixed point g*", { dx: -6, dy: -10, align: "right", size: 11, color: c.mark }); }
      pL.vline(0, { color: c.ink2, dash: [2, 3] });
      if (!Number.isFinite(flow(GMAX * 0.9, -T0, e))) pL.text(pL.rect.l + 6, pL.rect.t + 14, "a Landau pole lies", { px: true, size: 11, color: c.ink2 }).text(pL.rect.l + 6, pL.rect.t + 29, "between here and μ₀", { px: true, size: 11, color: c.ink2 });
      pL.text(0, GMAX, "probe scale μ₀", { dx: 5, dy: 10, size: 11, color: c.ink2 });
      const cu = curve(P.t, P.g, e);
      pL.line(cu.ts, cu.gs, { color: c.panel, width: 6 });
      pL.line(cu.ts, cu.gs, { color: c.accent, width: 2.5 });
      pL.dot(P.t, P.g, { color: c.accent, r: 6 });
      const gProbe = flow(P.g, -P.t, e);
      if (Number.isFinite(gProbe) && gProbe < GMAX) pL.dot(0, gProbe, { color: c.ink, r: 4, hollow: true });

      /* ---- right ---- */
      const etas = cu.gs.map((g) => (Number.isFinite(g) ? 2 * gamma(g) : NaN));
      let top = Math.max(1.6 * eta, 0.004);
      for (const v of etas) if (Number.isFinite(v) && v < 0.12) top = Math.max(top, v * 1.12);
      pR.set({ y: [0, Math.min(top, 0.12)] }).clear().frame();
      title(pR, "Anomalous scaling along this curve");
      if (e > 0) { pR.hline(eta, { color: c.mark, width: 1.8, dash: [6, 4] }); pR.text(T0, eta, `η = ε²/54 = ${eta.toFixed(4)}`, { dx: 6, dy: -10, size: 11, color: c.mark }); }
      pR.line(cu.ts, etas, { color: c.accent, width: 2.5 });
      pR.vline(P.t, { color: c.ink2, dash: [2, 3] });

      /* ---- numbers ---- */
      ro.set("gs", "fixed point $g^*=\\epsilon/3$:", e > 0 ? `${gs.toFixed(4)}  (λ* = ${(16 * Math.PI * Math.PI * gs).toFixed(2)})` : "none: only g = 0 in d = 4");
      ro.set("eta", "$\\eta=2\\gamma(g^*)=\\epsilon^2/54$:", e > 0 ? eta.toFixed(4) + (Math.abs(e - 1) < 1e-9 ? "  (3D Ising, exact: 0.0363)" : "") : "0");
      ro.set("pt", "the point:", `ln(μ/μ₀) = ${P.t.toFixed(2)}, g = ${P.g.toFixed(4)}`);
      ro.set("probe", "coupling seen at the probe scale, constant along the curve:", Number.isFinite(gProbe) ? gProbe.toFixed(4) : "none (a Landau pole lies in between)");
    }

    /* ---------- dragging the point ---------- */
    const setFrom = (q) => {
      if (!pL.inside(q.x, q.y)) return;
      P.t = M.clamp(pL.ix(q.x), T0, T1); P.g = M.clamp(pL.iy(q.y), 0.002, GMAX * 0.995);
      draw();
    };
    k.pointer(cvL, { down: setFrom, move: setFrom });

    k.hover(cvR, pR, (x) => {
      const c = k.colors(), g = flow(P.g, x - P.t, eps.value);
      if (!Number.isFinite(g)) return [{ label: `ln(p/μ₀) = ${x.toFixed(2)}: past the Landau pole`, value: "", color: null }];
      return [{ label: "local exponent 2γ(ḡ)", value: (2 * gamma(g)).toFixed(5), color: c.accent }, { label: "running coupling ḡ", value: g.toFixed(4), color: null }, { label: `at ln(p/μ₀) = ${x.toFixed(2)}`, value: "", color: null }];
    });
    eps.on(draw); lines.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(() => { bg = null; draw(); });
    draw();
  },
});

})();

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

/* sim: chern.js */
(function(){
/* The first Chern number of a U(1) bundle over the sphere. In the northern gauge A_N = −i a(θ) dφ with
   a(θ) = (n/2)(1 − cos θ) + ε sin²θ + δ sin²θ cos θ. The last two terms are a globally defined one-form: adding
   them changes the connection and its curvature but not the bundle, whose transition function e^{inφ} is fixed
   by a(π) − a(0) = n. The flux density (i/2π)F, integrated over φ, is a′(θ) dθ, and it always sums to n. */
TS.sim("chern", {
  title: "Moving curvature about without changing the total",
  hint: "change the connection, then the bundle",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.72), 240, 340);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const ticks = [0, PI / 4, PI / 2, (3 * PI) / 4, PI], tf = (v) => ["0", "\u03c0/4", "\u03c0/2", "3\u03c0/4", "\u03c0"][Math.round(v / (PI / 4))];
    const PL = k.plot(cvL, { x: [0, PI], y: [-2.6, 3.4], xlabel: "colatitude \u03b8, from the north pole", ylabel: "flux per unit \u03b8", xticks: ticks, xfmt: tf });
    const PR = k.plot(cvR, { x: [0, PI], y: [-2.6, 3.4], xlabel: "colatitude \u03b8", ylabel: "flux through the cap above \u03b8", xticks: ticks, xfmt: tf });
    const sn = k.slider(ui.controls, { label: "winding n of the transition function", min: -2, max: 3, step: 1, value: opts.n == null ? 1 : opts.n, fmt: (v) => String(Math.round(v)).replace("-", "\u2212") });
    const se = k.slider(ui.controls, { label: "deformation \u03b5 of the connection", min: -1.2, max: 1.2, step: 0.02, value: opts.eps || 0, fmt: (v) => v.toFixed(2).replace("-", "\u2212") });
    const sd = k.slider(ui.controls, { label: "a second deformation, \u03b4", min: -1.2, max: 1.2, step: 0.02, value: opts.delta || 0, fmt: (v) => v.toFixed(2).replace("-", "\u2212") });
    const ro = k.readout(ui.readout);

    function draw() {
      const c = k.colors(), n = Math.round(sn.value), e = se.value, d = sd.value;
      const a = (t) => (n / 2) * (1 - Math.cos(t)) + e * Math.sin(t) ** 2 + d * Math.sin(t) ** 2 * Math.cos(t);
      const da = (t) => (n / 2) * Math.sin(t) + e * Math.sin(2 * t) + d * (2 * Math.sin(t) * Math.cos(t) ** 2 - Math.sin(t) ** 3);
      const ts = M.linspace(0, PI, 200);
      PL.clear().frame();
      PL.hline(0, { color: c.muted });
      PL.area(ts, ts.map(da), { color: c.series[0], alpha: 0.16 });
      PL.line(ts, ts.map((t) => (n / 2) * Math.sin(t)), { color: c.muted, width: 1.4, dash: [4, 4] });
      PL.line(ts, ts.map(da), { color: c.series[0], width: 2.2 });
      PR.clear().frame();
      PR.hline(0, { color: c.muted });
      PR.hline(n, { color: c.series[1], dash: [5, 4], width: 1.4 });
      PR.line(ts, ts.map(a), { color: c.ink, width: 2.2 });
      PR.dot(PI, a(PI), { color: c.series[1], r: 5, clip: false });
      // the total, by quadrature, to show it is not put in by hand
      const total = M.simpson ? M.simpson(da, 0, PI, 400) : ts.reduce((s, t, i) => s + (i ? ((da(t) + da(ts[i - 1])) / 2) * (t - ts[i - 1]) : 0), 0);
      const f = (v) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(4).replace("-", "\u2212");
      ro.set("c", "$c_1 = \\tfrac{\\ii}{2\\pi}\\int_{S^2} F$ =", f(total));
      ro.set("n", "winding of $\\ee^{\\ii n\\varphi}$ on the equator =", String(n).replace("-", "\u2212"));
      ro.set("m", "largest flux density =", f(Math.max(...ts.map((t) => Math.abs(da(t))))));
    }
    k.key(ui.key, [
      { label: "flux density of this connection", color: k.colors().series[0] },
      { label: "the round connection, $\\tfrac n2\\sin\\theta$", color: k.colors().muted, dash: [4, 4] },
      { label: "flux accumulated from the north pole", color: k.colors().ink },
      { label: "the total, an integer", color: k.colors().series[1], dash: [5, 4] },
    ]);
    sn.on(draw); se.on(draw); sd.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: commutator.js */
(function(){
/* Two one-parameter subgroups of SO(3), rotation about x and rotation about y, applied to a point of the
   sphere in both orders. The gap between the two results is, to leading order, the rotation generated by
   the Lie bracket [X, Y] = Z, through the angle a·b. */
TS.sim("commutator", {
  title: "Rotations in the two orders",
  hint: "drag the sphere to turn it",
  mount(root, opts, k) {
    const M = k.math, v3 = TS.v3, PI = Math.PI, DEG = 180 / PI;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.6), 290, 430), drag: true });
    const view = TS.view3({ yaw: 0.95, pitch: 0.5 });
    const fmtDeg = (v) => v.toFixed(0) + "°";
    const sa = k.slider(ui.controls, { label: "a, the angle about x", min: 2, max: 90, step: 1, value: opts.a || 40, fmt: fmtDeg });
    const sb = k.slider(ui.controls, { label: "b, the angle about y", min: 2, max: 90, step: 1, value: opts.b || 40, fmt: fmtDeg });
    const ro = k.readout(ui.readout);
    const EX = [1, 0, 0], EY = [0, 1, 0], EZ = [0, 0, 1];
    const P0 = v3.unit([0.75, 0.3, 0.6]);

    function draw() {
      const c = k.colors(), ctx = cv.ctx, W = cv.width, H = cv.height;
      const R = Math.min(W, H) * 0.39, cx = W / 2, cy = H / 2;
      const a = sa.value / DEG, b = sb.value / DEG;
      const S = (w) => { const p = view.to(w); return [cx + p[0] * R, cy - p[1] * R, p[2]]; };
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // a curve on the sphere: solid in front, faint behind
      const path = (f, n, col, wd, dash) => {
        let prev = S(f(0));
        for (let i = 1; i <= n; i++) {
          const q = S(f(i / n));
          const front = prev[2] + q[2] > 0;
          ctx.strokeStyle = front ? col : c.alpha(col, 0.28); ctx.lineWidth = front ? wd : wd * 0.8; ctx.setLineDash(dash || []);
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
          prev = q;
        }
        ctx.setLineDash([]);
      };
      // graticule and outline
      for (const z of [-0.6, 0, 0.6]) path((t) => { const r = Math.sqrt(1 - z * z); return [r * Math.cos(2 * PI * t), r * Math.sin(2 * PI * t), z]; }, 72, c.rule2, 1);
      for (let j = 0; j < 4; j++) path((t) => { const th = PI * t, ph = (j * PI) / 4; return [Math.sin(th) * Math.cos(ph) * (1), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }, 36, c.rule2, 1);
      for (let j = 0; j < 4; j++) path((t) => { const th = PI * t, ph = (j * PI) / 4 + PI; return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }, 36, c.rule2, 1);
      ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * PI); ctx.stroke();
      // the three axes
      ctx.font = TS.font(13, { italic: true }); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const [e, name] of [[EX, "x"], [EY, "y"], [EZ, "z"]]) {
        const p0 = S(e), p1 = S(v3.mul(e, 1.28));
        if (!(p0[2] < 0 && Math.hypot(p1[0] - cx, p1[1] - cy) < R)) { ctx.strokeStyle = c.muted; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); }
        const pl = S(v3.mul(e, 1.4)); ctx.fillStyle = c.ink2; ctx.fillText(name, pl[0], pl[1]);
      }
      const colA = c.series[0], colB = c.series[1], colG = c.series[2];
      const A1 = v3.rot(P0, EX, a), A2 = v3.rot(A1, EY, b);   // x first, then y
      const B1 = v3.rot(P0, EY, b), B2 = v3.rot(B1, EX, a);   // y first, then x
      path((t) => v3.rot(P0, EX, a * t), 40, colA, 2.4);
      path((t) => v3.rot(A1, EY, b * t), 40, colA, 2.4);
      path((t) => v3.rot(P0, EY, b * t), 40, colB, 2.4);
      path((t) => v3.rot(B1, EX, a * t), 40, colB, 2.4);
      // the commutator K = Ry(b) Rx(a) Ry(-b) Rx(-a) carries the second end point to the first
      const Kf = (w) => v3.rot(v3.rot(v3.rot(v3.rot(w, EX, -a), EY, -b), EX, a), EY, b);
      const cols = [EX, EY, EZ].map(Kf);
      const tr = cols[0][0] + cols[1][1] + cols[2][2];
      const ang = Math.acos(M.clamp((tr - 1) / 2, -1, 1));
      let axis = [cols[1][2] - cols[2][1], cols[2][0] - cols[0][2], cols[0][1] - cols[1][0]];
      axis = v3.len(axis) > 1e-12 ? v3.unit(axis) : [0, 0, -1];
      path((t) => v3.rot(B2, axis, ang * t), 30, colG, 2, [4, 4]);
      const dot = (w, col, r, label, dx, dy) => {
        const p = S(w);
        ctx.fillStyle = p[2] > 0 ? col : c.alpha(col, 0.35); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * PI); ctx.fill();
        if (label) { ctx.font = TS.font(13, { italic: true }); ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.strokeStyle = c.panel; ctx.strokeText(label, p[0] + dx, p[1] + dy); ctx.fillStyle = c.ink; ctx.fillText(label, p[0] + dx, p[1] + dy); }
      };
      dot(A1, colA, 3.2); dot(B1, colB, 3.2);
      dot(A2, colA, 5.5); dot(B2, colB, 5.5);
      dot(P0, c.ink, 5.5, "p", -12, -11);

      const f = (v, d) => v.toFixed(d).replace("-", "\u2212");
      ro.set("g", "angle between the two results, seen from the centre =", f(Math.acos(M.clamp(v3.dot(A2, B2), -1, 1)) * DEG, 2) + "°");
      ro.set("k", "the commutator is a rotation by", f(ang * DEG, 2) + "°");
      ro.set("ab", "$a\\,b$ =", f(a * b * DEG, 2) + "°");
      ro.set("n", "about the axis", `(${f(axis[0], 2)}, ${f(axis[1], 2)}, ${f(axis[2], 2)})`);
    }
    view.attach(k, cv, draw);
    k.key(ui.key, [
      { label: "about $x$ by $a$, then about $y$ by $b$", color: k.colors().series[0] },
      { label: "about $y$ by $b$, then about $x$ by $a$", color: k.colors().series[1] },
      { label: "the gap, closed by the commutator", color: k.colors().series[2], dash: [4, 4] },
    ]);
    sa.on(draw); sb.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: cutoff.js */
(function(){
/* Cutting off a one-loop integral.
     I_a(d) = ∫ d^dk/(2π)^d (k²+m²)^(−a) = Ω_d/(2π)^d ∫_0^∞ dk k^(d−1)/(k²+m²)^a,   Ω_d = 2π^(d/2)/Γ(d/2).
   Left: the radial integrand with the area up to the cutoff Λ shaded. On the log-k axis we plot k·f(k),
   so the shaded area is still the integral (dk = k d ln k) and each e-fold of k is weighed fairly.
   Right: I_a(Λ) against Λ on log–log axes, approaching Γ(a−d/2)/((4π)^(d/2)Γ(a)) m^(d−2a) when d < 2a. */
TS.sim("cutoff", {
  title: "Cutting off a loop integral",
  hint: "drag the sliders; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const LMIN = 0.1, LMAX = 1e4;           // cutoff slider range = right-hand axis range
    const near = (x, y) => Math.abs(x - y) < 1e-9;

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.7), 230, 340);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [0.01, 100], y: [0, 1], xlog: true, xlabel: "loop momentum k", ylabel: "k · f(k)" });
    const pR = k.plot(cvR, { x: [LMIN, LMAX], y: [1e-8, 1], xlog: true, ylog: true, xlabel: "cutoff Λ", ylabel: "I(Λ)" });

    const dS = k.slider(ui.controls, { label: "dimension $d$", min: 1, max: 6, step: 0.05, value: opts.d != null ? opts.d : 4, fmt: (v) => v.toFixed(2) });
    const aS = k.select(ui.controls, {
      label: "propagators a",
      options: [{ value: "1", label: "1 (tadpole)" }, { value: "2", label: "2 (bubble)" }, { value: "3", label: "3 (triangle)" }],
      value: String(opts.a || 1),
    });
    const mS = k.slider(ui.controls, { label: "mass $m$", min: 0.1, max: 10, log: true, value: opts.m || 1, fmt: (v) => v.toPrecision(2) });
    const LS = k.slider(ui.controls, { label: "cutoff $\\Lambda$", min: LMIN, max: LMAX, log: true, value: opts.L || 30, fmt: (v) => TS.fmt(v, 3) });
    const view = k.select(ui.controls, {
      label: "k axis",
      options: [{ value: "log", label: "log k (area-true)" }, { value: "lin", label: "linear k" }],
      value: opts.view === "lin" ? "lin" : "log",
    });
    const ro = k.readout(ui.readout);

    /* ---------- the mathematics ---------- */
    const C = (d) => (2 * Math.pow(Math.PI, d / 2)) / M.gamma(d / 2) / Math.pow(2 * Math.PI, d); // Ω_d/(2π)^d
    // Exact value for d < 2a (master formula); +∞ otherwise.
    const exact = (d, a, m) => (d < 2 * a - 1e-12 ? (M.gamma(a - d / 2) / (Math.pow(4 * Math.PI, d / 2) * M.gamma(a))) * Math.pow(m, d - 2 * a) : Infinity);

    // Cumulative integral F(k) = ∫_0^k f on a grid in u = ln k, Simpson on every cell (midpoints included).
    let T = null, tKey = "";
    function table(d, a, m) {
      const key = d.toFixed(4) + "|" + a + "|" + m.toPrecision(8);
      if (key === tKey) return T;
      const c = C(d), m2 = m * m;
      const g = (u) => { const kk = Math.exp(u); return (c * Math.pow(kk, d)) / Math.pow(kk * kk + m2, a); }; // f(k)·k
      const k0 = 1e-4 * Math.min(m, LMIN), u0 = Math.log(k0), u1 = Math.log(LMAX * 40);
      const N = 2600, h = (u1 - u0) / N;
      const F = new Float64Array(N + 1), G = new Float64Array(N + 1);
      // ∫_0^{k0} f dk with f ≈ c k^{d−1} m^{−2a}(1 − a k²/m²) for k ≪ m
      F[0] = (c * Math.pow(k0, d) / Math.pow(m2, a)) * (1 / d - (a * k0 * k0) / ((d + 2) * m2));
      G[0] = g(u0);
      for (let i = 1; i <= N; i++) {
        const u = u0 + i * h;
        G[i] = g(u);
        F[i] = F[i - 1] + (h / 6) * (G[i - 1] + 4 * g(u - h / 2) + G[i]);
      }
      T = { F, G, g, h, u0, N, c, d, a, m };
      tKey = key;
      return T;
    }
    function Icut(L, t) { // ∫_0^L f dk
      const u = Math.log(L);
      const i = M.clamp(Math.floor((u - t.u0) / t.h), 0, t.N - 1);
      const ui0 = t.u0 + i * t.h, du = u - ui0;
      return t.F[i] + (du / 6) * (t.G[i] + 4 * t.g(ui0 + du / 2) + t.g(u));
    }
    const fk = (kk, t) => (t.c * Math.pow(kk, t.d - 1)) / Math.pow(kk * kk + t.m * t.m, t.a);

    // "Λ²" for integer powers, "Λ^1.95" otherwise
    const pow = (w) => (near(w, Math.round(w)) ? "Λ" + TS.sup(Math.round(w)) : "Λ^" + String(+w.toFixed(2)).replace("-", "−"));
    function degreeWord(w) {
      if (w < -1e-9) return "convergent";
      if (near(w, 0)) return "logarithmic";
      if (near(w, 1)) return "linear";
      if (near(w, 2)) return "quadratic";
      if (near(w, 3)) return "cubic";
      if (near(w, 4)) return "quartic";
      return "power-law";
    }

    /* ---------- drawing ---------- */
    function draw() {
      const c = k.colors();
      const d = dS.value, a = +aS.value, m = mS.value, L = LS.value, w = d - 2 * a;
      const t = table(d, a, m);
      const IL = Icut(L, t), Iinf = exact(d, a, m), finite = Number.isFinite(Iinf);
      const logv = view.value === "log";

      // ---- left: the integrand ----
      let xs = [], ys = [], kLo, kHi;
      if (logv) {
        kLo = Math.min(m, L) / 100; kHi = Math.max(L, m) * 8;
        const n = 360;
        for (let i = 0; i <= n; i++) { const kk = kLo * Math.pow(kHi / kLo, i / n); xs.push(kk); ys.push(kk * fk(kk, t)); }
      } else {
        kLo = 0; kHi = Math.max(1.3 * L, 3 * m);
        const n = 360;
        for (let i = 0; i <= n; i++) { const kk = (kHi * i) / n; xs.push(kk); ys.push(kk === 0 ? (d === 1 ? t.c / Math.pow(m * m, a) : 0) : fk(kk, t)); }
      }
      let ymax = 0;
      for (let i = 0; i < xs.length; i++) if (xs[i] <= L * 1.0000001 && Number.isFinite(ys[i])) ymax = Math.max(ymax, ys[i]);
      if (!(ymax > 0)) ymax = Math.max(...ys.filter(Number.isFinite));
      pL.set({ x: logv ? [kLo, kHi] : [0, kHi], xlog: logv, y: [0, ymax * 1.15], ylabel: logv ? "k · f(k)" : "f(k)" }).clear().frame();
      const sx = [], sy = [];
      for (let i = 0; i < xs.length; i++) { if (xs[i] > L) break; sx.push(xs[i]); sy.push(ys[i]); }
      sx.push(L); sy.push(logv ? L * fk(L, t) : fk(L, t));
      pL.area(sx, sy, { color: c.series[0], alpha: 0.2 });
      pL.vline(m, { color: c.muted, dash: [3, 4] });
      pL.line(xs, ys, { color: c.series[0], width: 2 });
      pL.vline(L, { color: c.ink, width: 1.5 });
      const labLeft = w > 1e-9 || (!logv && w > -1e-9);
      pL.text(L, ymax * 1.15, "Λ", { dx: labLeft ? -6 : 6, dy: 12, align: labLeft ? "right" : "left", color: c.ink, size: 12 });
      pL.text(m, ymax * 1.15, "k = m", { dx: m < L ? -6 : 6, dy: 12, align: m < L ? "right" : "left", color: c.muted, size: 11 });

      // ---- right: I(Λ) on log–log axes ----
      const Ls = M.logspace(LMIN, LMAX, 260), Is = Ls.map((x) => Icut(x, t));
      let lo = Math.min(...Is), hi = Math.max(Is[Is.length - 1], finite ? Iinf : 0);
      let e0 = Math.floor(Math.log10(lo)), e1 = Math.ceil(Math.log10(hi * 2));
      if (e1 - e0 < 3) e0 = e1 - 3;
      if (e1 - e0 > 18) e0 = e1 - 18;
      pR.set({ y: [Math.pow(10, e0), Math.pow(10, e1)] }).clear().frame();
      pR.vline(m, { color: c.muted, dash: [3, 4] });
      pR.text(m, Math.pow(10, e1), "Λ = m", { dx: 6, dy: 12, color: c.muted, size: 11 });
      if (finite) {
        pR.hline(Iinf, { color: c.series[1], width: 2, dash: [6, 5] });
        pR.text(LMAX, Iinf, "exact, Λ → ∞", { align: "right", dx: -6, dy: -12, color: c.ink2, size: 11 });
      } else {
        // a guide with the asymptotic slope, pinned to the curve at the right edge
        const Iend = Is[Is.length - 1];
        const guide = near(w, 0) ? (x) => Iend + t.c * Math.log(x / LMAX) : (x) => Iend * Math.pow(x / LMAX, w);
        pR.line(Ls, Is, { color: c.series[0], width: 2 });
        pR.fn(guide, { color: c.ink2, width: 1.5, dash: [5, 5], x0: Math.max(LMIN, m), x1: LMAX });
        const lab = near(w, 0) ? "∝ ln Λ" : `slope ω = ${+w.toFixed(2)}`;
        const xm = Math.sqrt(Math.max(LMIN, m) * LMAX);
        pR.text(xm, guide(xm), lab, { align: "right", dx: -6, dy: -14, color: c.ink2, size: 11 });
      }
      if (finite) pR.line(Ls, Is, { color: c.series[0], width: 2 });
      pR.vline(L, { color: c.ink, width: 1, alpha: 0.5 });
      pR.dot(L, IL, { color: c.series[0], r: 4.5 });

      k.key(ui.key, [
        { label: logv ? "$k\\,f(k)$ against $\\ln k$" : "radial integrand $f(k)=\\frac{\\Omega_d}{(2\\pi)^d}\\frac{k^{d-1}}{(k^2+m^2)^a}$", color: c.series[0] },
        { label: "shaded area $=I(\\Lambda)$", color: c.alpha(c.series[0], 0.35), swatch: true },
        { label: "$I(\\Lambda)$ against $\\Lambda$", color: c.series[0] },
        finite ? { label: "exact $\\frac{\\Gamma(a-d/2)}{(4\\pi)^{d/2}\\Gamma(a)}m^{d-2a}$", color: c.series[1], dash: true } : { label: "pure power $\\Lambda^{\\omega}$ (or $\\ln\\Lambda$)", color: c.ink2, dash: true },
      ]);

      ro.set("w", "superficial degree $\\omega=d-2a$ =", `${TS.fmt(w, 3)}  (${degreeWord(w)})`);
      ro.set("I", "$I(\\Lambda)$ =", TS.fmt(IL, 4));
      if (finite) {
        ro.set("x", "exact $I(\\infty)$ =", TS.fmt(Iinf, 4));
        ro.set("f", "reached so far", `${(100 * IL / Iinf).toFixed(IL / Iinf > 0.999 ? 2 : 1)} %`);
      } else {
        ro.set("x", "exact $I(\\infty)$ =", near(w, 0) ? "∞ (grows like ln Λ)" : `∞ (grows like ${pow(w)})`);
        ro.set("f", "reached so far", "—");
      }
      const frac = finite ? IL / Iinf : 0;
      ro.set("src", "the area comes from", L < m ? "just below Λ, because Λ < m" : w > 1e-9 ? "the top e-folds below Λ"
        : near(w, 0) ? "every e-fold between m and Λ equally" : frac > 0.99 ? "k ≈ m; the tail is negligible" : `k ≈ m, but the tail shrinks only like ${pow(w)}`);
    }

    k.hover(cvL, pL, (x) => {
      const t = table(dS.value, +aS.value, mS.value), c = k.colors();
      if (!(x > 0)) return [];
      const logv = view.value === "log";
      return [
        { label: `k = ${TS.fmt(x, 3)}`, value: TS.fmt(logv ? x * fk(x, t) : fk(x, t), 3), color: c.series[0] },
        { label: "∫ from 0 to k", value: TS.fmt(Icut(x, t), 4) },
      ];
    });
    k.hover(cvR, pR, (x) => {
      const d = dS.value, a = +aS.value, m = mS.value, t = table(d, a, m), c = k.colors();
      const rows = [{ label: `I(Λ), Λ = ${TS.fmt(x, 3)}`, value: TS.fmt(Icut(x, t), 4), color: c.series[0] }];
      const ex = exact(d, a, m);
      if (Number.isFinite(ex)) rows.push({ label: "exact, Λ → ∞", value: TS.fmt(ex, 4), color: c.series[1] });
      return rows;
    });

    dS.on(draw); aS.on(draw); mS.on(draw); LS.on(draw); view.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: decimation.js */
(function(){
/* Real-space renormalization on a single coupling K = J/k_BT, drawn as a cobweb plot.
   1D Ising, decimating every other spin (exact):     K' = ½ ln cosh 2K      (tanh K' = tanh² K)
   Migdal–Kadanoff, b = 2, d dimensions (approximate): move bonds K -> 2^{d-1} K, then decimate:
                                                       K' = ½ ln cosh(2^d K)
   Left: the map, the diagonal and the orbit K0, K1, ...; under it, the flow on the K axis.
   Right: the correlation length ξ(K) (log scale); every step lands exactly a factor 2 lower.
   ξ is defined from the flow itself, which makes the factor 2 exact:
     K < K*:  ⟨s0 s_r⟩ = tanh K_n at r = 2^n on the hierarchical lattice for which the map is exact,
              ξ = lim 2^n / (−ln tanh K_n)
     K > K*:  K_n grows like the area of an interface, K_n ≈ (2^n/ξ)^{d−1},  ξ = lim 2^n / K_n^{1/(d−1)}
   (1D: ξ = −1/ln tanh K exactly.) */
TS.sim("decimation", {
  title: "Decimation: the RG as a map on couplings",
  hint: "click or drag on the left plot to choose K₀",
  mount(root, opts, k) {
    const M = k.math, LN2 = Math.LN2;
    const lncosh = (x) => { x = Math.abs(x); return x + Math.log1p(Math.exp(-2 * x)) - LN2; };
    const MODELS = {
      "1d": { d: 1, label: "1D Ising (exact)", kmax: 2.4, K0: 1.6, ylo: 0.2, yhi: 400 },
      "mk2": { d: 2, label: "Migdal–Kadanoff, d = 2", kmax: 0.72, K0: 0.318, exactKc: 0.4406868, exactNu: "1", ylo: 0.2, yhi: 3e4 },
      "mk3": { d: 3, label: "Migdal–Kadanoff, d = 3", kmax: 0.26, K0: 0.0675, exactKc: 0.2216544, exactNu: "0.630", ylo: 0.2, yhi: 3e4 },
    };
    const R = (K, d) => 0.5 * lncosh(Math.pow(2, d) * K);
    const dR = (K, d) => 0.5 * Math.pow(2, d) * Math.tanh(Math.pow(2, d) * K);

    function fixedPoint(d) {
      if (d === 1) return null;
      // f(K) = R(K) − K is negative just above 0 and positive at large K: bisect.
      let a = 1e-4, b = 5;
      for (let i = 0; i < 200; i++) { const m = 0.5 * (a + b); if (R(m, d) - m < 0) a = m; else b = m; }
      return 0.5 * (a + b);
    }
    // Correlation length from the flow (see header). Returns NaN at the fixed point.
    function xi(K, d, Ks) {
      if (d === 1) return -1 / Math.log(Math.tanh(K));
      if (Math.abs(K - Ks) < 1e-13) return Infinity;
      let n = 0, Kn = K;
      if (K < Ks) {
        while (Kn > 1e-6 && n < 400) { Kn = R(Kn, d); n++; }
        // past here K' = 2^{2d−2} K² to 1e-11 relative: v = ln K + (2d−2) ln 2 doubles each step
        const v = Math.log(Kn) + (2 * d - 2) * LN2;
        return Math.pow(2, n) / -v;
      }
      while (Kn < 40 && n < 400) { Kn = R(Kn, d); n++; }
      // past here K' = 2^{d−1} K − ½ ln 2 exactly in floating point: w = K − c/(a−1) grows by 2^{d−1}
      const a = Math.pow(2, d - 1), w = Kn - 0.5 * LN2 / (a - 1);
      return Math.pow(2, n) / Math.pow(w, 1 / (d - 1));
    }

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const STRIP = 64;
    const H = (w) => M.clamp(Math.round(w * 0.78), 270, 390);
    const cvL = k.canvas(left, { height: (w) => H(w) + STRIP });
    const cvR = k.canvas(right, { height: (w) => H(w) + STRIP });
    const pL = k.plot(cvL, { x: [0, 1], y: [0, 1], ylabel: "K′ = R(K)", pad: { b: 28 + 22 + STRIP } });
    const pR = k.plot(cvR, { x: [0, 1], y: [0.1, 1e3], ylog: true, ylabel: "correlation length ξ (lattice spacings)", pad: { b: 28 + 22 + STRIP } });

    const modelSel = k.select(ui.controls, {
      label: "map", value: MODELS[opts.model] ? opts.model : "mk2",
      options: Object.entries(MODELS).map(([v, m]) => ({ value: v, label: m.label })),
    });
    let mdl = MODELS[modelSel.value];
    const k0 = k.slider(ui.controls, { label: "start $K_0$", min: 0.005, max: mdl.kmax, step: 0.0005, value: opts.K0 || mdl.K0, fmt: (v) => v.toFixed(4) });
    const stepBtn = k.button(ui.controls, "Step", () => {
      loop.stop();
      progress = progress >= orbit.length - 1 - 1e-9 ? 0 : Math.min(orbit.length - 1, Math.floor(progress + 1e-9) + 1);
      draw();
    });
    const nearBtn = k.button(ui.controls, "Start just above K*", () => {
      const s = fixedPoint(mdl.d); if (s == null) return;
      k0.set(+(s + (mdl.d === 2 ? 0.0015 : 0.0004)).toFixed(4));
    });
    const ro = k.readout(ui.readout);

    let Ks = null, orbit = [], progress = 0;
    const SECS_PER_STEP = 0.75;

    function buildOrbit() {
      const d = mdl.d, K0 = k0.value;
      orbit = [K0];
      let Kn = K0;
      for (let n = 0; n < 24; n++) {
        Kn = R(Kn, d);
        orbit.push(Kn);
        if (Kn < 2e-4 * mdl.kmax || Kn > 3 * mdl.kmax) break;
      }
    }
    function setModel() {
      mdl = MODELS[modelSel.value];
      Ks = fixedPoint(mdl.d);
      k0.input.max = String(mdl.kmax);
      k0.set(Math.min(k0.value, mdl.kmax), true);
      nearBtn.style.display = mdl.d === 1 ? "none" : "";
      pL.set({ x: [0, mdl.kmax], y: [0, mdl.kmax] });
      pR.set({ x: [0, mdl.kmax], y: [mdl.ylo, mdl.yhi] });
    }

    function wrap(g, text, x, y, maxW, lh) {
      let line = "", yy = y;
      for (const w of text.split(" ")) {
        const t = line ? line + " " + w : w;
        if (g.measureText(t).width > maxW && line) { g.fillText(line, x, yy); yy += lh; line = w; } else line = t;
      }
      if (line) g.fillText(line, x, yy);
    }
    // Chevrons along the K axis pointing the way the flow goes.
    function strip(P, cv, c, yS, upto) {
      const ctx = cv.ctx, R0 = P.rect, d = mdl.d;
      ctx.save();
      ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(R0.l, yS); ctx.lineTo(R0.r, yS); ctx.stroke();
      const dir = (K) => (d === 1 || K < Ks ? -1 : 1);
      const xs = Ks == null ? [] : [P.X(Ks)];
      const nCh = Math.max(6, Math.round(R0.w / 46));
      ctx.strokeStyle = c.flow; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
      for (let i = 0; i < nCh; i++) {
        const X = R0.l + ((i + 0.5) / nCh) * R0.w;
        if (xs.some((x0) => Math.abs(X - x0) < 14)) continue;
        const s = dir(P.ix(X));
        ctx.beginPath(); ctx.moveTo(X - 4 * s, yS - 5); ctx.lineTo(X + 3 * s, yS); ctx.lineTo(X - 4 * s, yS + 5); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx.textBaseline = "top";
      // the T = 0 end
      ctx.fillStyle = c.muted; ctx.textAlign = "right";
      ctx.fillText(d === 1 ? "K → ∞ (T = 0): unstable" : "→ K = ∞ (ordered)", R0.r, yS + 12);
      ctx.textAlign = "left";
      ctx.fillText(d === 1 ? "K = 0: stable" : "K = 0 (disordered)", R0.l, yS + 12);
      // exact critical coupling for comparison
      if (mdl.exactKc && mdl.exactKc < mdl.kmax) {
        const X = P.X(mdl.exactKc);
        ctx.strokeStyle = c.ink2; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(X, yS - 9); ctx.lineTo(X, yS + 9); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = c.ink2; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText(TS.subs("exact K_c"), X, yS - 10);
      }
      // fixed points
      const fp = (X, hollow) => {
        ctx.beginPath(); ctx.arc(X, yS, 7, 0, 7); ctx.fillStyle = c.panel; ctx.fill();
        ctx.beginPath(); ctx.arc(X, yS, 5, 0, 7);
        if (hollow) { ctx.lineWidth = 2; ctx.strokeStyle = c.mark; ctx.stroke(); } else { ctx.fillStyle = c.mark; ctx.fill(); }
      };
      fp(R0.l, false);
      if (Ks != null) {
        fp(P.X(Ks), true);
        ctx.fillStyle = c.mark; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText("K*", P.X(Ks), yS - 10);
      }
      // the orbit so far
      for (let n = 0; n <= upto && n < orbit.length; n++) {
        const K = orbit[n];
        if (K > mdl.kmax * 1.0001) continue;
        const X = P.X(K);
        ctx.beginPath(); ctx.arc(X, yS, n === 0 ? 4.5 : 3.5, 0, 7);
        ctx.fillStyle = n === 0 ? c.ink : c.flow; ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      const c = k.colors(), d = mdl.d, kmax = mdl.kmax;
      const full = Math.floor(progress + 1e-9), frac = progress - full;
      // ---------- left: cobweb ----------
      pL.clear().frame();
      const RL = pL.rect;
      const ctx = cvL.ctx;
      ctx.save();
      ctx.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx.fillStyle = c.ink2; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText("coupling K = J/kT", RL.l + RL.w / 2, RL.b + 24);
      ctx.restore();
      pL.line([0, kmax], [0, kmax], { color: c.muted, width: 1.5, dash: [5, 4] });
      pL.fn((K) => R(K, d), { color: c.series[0], width: 2.5 });
      pL.text(kmax * 0.9, kmax * 0.9, "K′ = K", { align: "left", dx: 8, dy: 6, color: c.muted, size: 11 });
      // cobweb
      pL.clip((g) => {
        g.strokeStyle = c.flow; g.lineWidth = 2; g.lineJoin = "round"; g.setLineDash([]);
        g.beginPath();
        g.moveTo(pL.X(orbit[0]), pL.Y(orbit[0]));
        const seg = (n, f) => {
          const a = orbit[n], b = orbit[n + 1];
          if (f <= 0.5) { const t = f / 0.5; g.lineTo(pL.X(a), pL.Y(a + (b - a) * t)); }
          else { g.lineTo(pL.X(a), pL.Y(b)); const t = (f - 0.5) / 0.5; g.lineTo(pL.X(a + (b - a) * t), pL.Y(b)); }
        };
        for (let n = 0; n < full && n + 1 < orbit.length; n++) seg(n, 1);
        if (full + 1 < orbit.length && frac > 0) seg(full, frac);
        g.stroke();
      });
      if (Ks != null) {
        pL.dot(Ks, Ks, { color: c.mark, r: 5, hollow: true });
        pL.text(Ks, Ks, `K* = ${Ks.toFixed(4)}`, { dx: 10, dy: 12, color: c.mark, size: 11 });
      }
      pL.dot(0, 0, { color: c.mark, r: 5 });
      const cur = Math.min(full, orbit.length - 1);
      const Kc = orbit[cur];
      if (Kc <= kmax) pL.dot(Kc, Kc, { color: c.flow, r: 5 });
      pL.dot(orbit[0], orbit[0], { color: c.ink, r: 4 });
      strip(pL, cvL, c, RL.b + 22 + 24 + 22, full);

      // ---------- right: correlation length ----------
      pR.clear().frame();
      const fx = (K) => xi(K, d, Ks);
      if (Ks == null) pR.fn(fx, { color: c.ink, width: 2 });
      else {
        // sample densely near K* so the divergence reaches the top of the plot
        const side = (sgn) => {
          const xs = [];
          for (let i = 0; i <= 240; i++) { const K = (sgn < 0 ? 0.002 * kmax + (Ks - 0.002 * kmax) * i / 240 : Ks + (kmax - Ks) * i / 240); xs.push(K); }
          for (let e = -7; e <= -1; e += 0.05) xs.push(Ks + sgn * Math.pow(10, e));
          const ok = xs.filter((K) => K > 0 && K <= kmax && sgn * (K - Ks) > 1e-12).sort((a, b) => a - b);
          return [ok, ok.map(fx)];
        };
        const [xa, ya] = side(-1), [xb, yb] = side(1);
        pR.line(xa, ya, { color: c.ink, width: 2 });
        pR.line(xb, yb, { color: c.ink, width: 2 });
        pR.vline(Ks, { color: c.mark, dash: [4, 4] });
        pR.text(Ks, mdl.yhi, "K*", { dx: 6, dy: 10, color: c.mark, size: 11 });
      }
      const RR = pR.rect;
      const pts = [];
      for (let n = 0; n <= cur; n++) {
        const K = orbit[n]; if (!(K > 0) || K > kmax) continue;
        const v = fx(K); if (!(v >= mdl.ylo) || !(v <= mdl.yhi)) continue;
        pts.push([K, v, n]);
      }
      // the halvings: a short arrow from each point to the next
      pR.clip((g) => {
        g.strokeStyle = c.flow; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.globalAlpha = 0.9;
        g.beginPath();
        for (let i = 0; i + 1 < pts.length; i++) { g.moveTo(pR.X(pts[i][0]), pR.Y(pts[i][1])); g.lineTo(pR.X(pts[i + 1][0]), pR.Y(pts[i + 1][1])); }
        g.stroke(); g.setLineDash([]);
      });
      for (const [K, v, n] of pts) {
        pR.dot(K, v, { color: n === 0 ? c.ink : c.flow, r: n === 0 ? 4.5 : 4 });
        if (n < 7 && v > mdl.ylo * 1.5) pR.text(K, v, n === 0 ? "ξ₀" : `ξ₀/${Math.pow(2, n)}`, { dx: 8, dy: -9, size: 10, color: c.ink2 });
      }
      // label strip under the right plot
      const ctx2 = cvR.ctx; ctx2.save();
      ctx2.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx2.fillStyle = c.muted; ctx2.textAlign = "left"; ctx2.textBaseline = "top";
      ctx2.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx2.fillStyle = c.ink2; ctx2.textAlign = "center";
      ctx2.fillText("coupling K = J/kT", RR.l + RR.w / 2, RR.b + 24);
      ctx2.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      ctx2.fillStyle = c.muted; ctx2.textAlign = "left";
      const note = (d === 1 ? "Exact: ξ = −1/ln tanh K. " : "ξ on the hierarchical lattice where this map is exact. ")
        + "Each step doubles the lattice spacing, so ξ in lattice units halves.";
      wrap(ctx2, note, RR.l, RR.b + 48, RR.w, 15);
      ctx2.restore();

      // ---------- key and readouts ----------
      k.key(ui.key, [
        { label: d === 1 ? "$K'=\\tfrac12\\ln\\cosh 2K$" : `$K'=\\tfrac12\\ln\\cosh(${Math.pow(2, d)}K)$`, color: c.series[0] },
        { label: "diagonal $K'=K$", color: c.muted, dash: true },
        { label: "orbit $K_0\\to K_1\\to\\cdots$", color: c.flow },
        { label: "fixed points", color: c.mark, swatch: true },
        { label: "$\\xi(K)$", color: c.ink },
      ]);
      const xi0 = fx(orbit[0]);
      if (d === 1) {
        ro.set("fp1", "fixed points:", "K = 0 (stable) and K = ∞ (unstable), none in between");
        ro.set("inf1", "near $K=\\infty$: $t=e^{-2K}\\to 2t$, so $y_t=1$ and $\\xi\\approx\\tfrac12 e^{2K}$", "");
      } else {
        const lam = dR(Ks, d), yt = Math.log(lam) / LN2;
        ro.set("fp", "$K^*$ =", `${Ks.toFixed(5)}  (exact ${mdl.exactKc.toFixed(4)})`);
        ro.set("lam", "$\\lambda=R'(K^*)$ =", lam.toFixed(4));
        ro.set("yt", "$y_t=\\log_2\\lambda$ =", yt.toFixed(4));
        ro.set("nu", "$\\nu=1/y_t$ =", `${(1 / yt).toFixed(3)}  (exact ${mdl.exactNu})`);
      }
      const n = cur, Kn = orbit[n];
      ro.set("step", "step", `n = ${n}:  K_${n} = ${Kn > 1e3 ? TS.fmt(Kn, 3) : Kn.toPrecision(4)}`);
      ro.set("xi", "ξ =", Number.isFinite(xi0) ? `${TS.fmt(xi0, 4)} → ${TS.fmt(xi0 / Math.pow(2, n), 4)} = ξ₀/2${TS.sup(n)}` : "∞ (at the fixed point)");
    }

    const loop = k.loop((dt) => {
      progress += dt / SECS_PER_STEP;
      if (progress >= orbit.length - 1) { progress = orbit.length - 1; loop.stop(); }
      draw();
    }, { autoplay: true });
    const playBtn = k.playButton(ui.controls, loop, { run: "Run", pause: "Pause" });
    // Run replays the orbit from the start once it has finished.
    k.on(playBtn, "click", () => { if (!loop.running && progress >= orbit.length - 1 - 1e-9) progress = 0; }, { capture: true });
    ui.controls.insertBefore(playBtn, stepBtn);

    function restart(animate) {
      buildOrbit();
      if (animate && loop.running) progress = 0;
      else progress = orbit.length - 1;
      draw();
    }
    modelSel.on(() => { setModel(); ro.clear(); k0.set(mdl.K0, true); loop.stop(); restart(false); });
    k0.on(() => { loop.stop(); restart(false); });

    // click / drag on the cobweb (or its flow line) to choose K0
    const setFromX = (p) => {
      const R0 = pL.rect;
      if (p.x < R0.l - 6 || p.x > R0.r + 6) return;
      const K = M.clamp(pL.ix(p.x), 0.005, mdl.kmax);
      k0.set(+K.toFixed(4));
    };
    k.pointer(cvL, { down: setFromX, move: setFromX });

    setModel();
    buildOrbit();
    progress = loop.running ? 0 : orbit.length - 1;
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: dimreg.js */
(function(){
/* Dimensional regularization.
   (a) Ω(d) = 2π^(d/2)/Γ(d/2), the area of the unit sphere S^(d−1), and the unit-ball volume π^(d/2)/Γ(d/2+1) = Ω(d)/d,
       as smooth functions of real d (maxima near d ≈ 7.257 and 5.257).
   (b) The bubble I(d) = ∫ d^dk/(2π)^d (k²+Δ)^(−2) = Γ(2−d/2)/(4π)^(d/2) Δ^(d/2−2), poles at d = 4, 6, 8, …
   (c) Near d = 4 − ε, with x = ε/2 and c = ln(4π/Δ) − γ_E:
       16π² I = Γ(1+x)/x · e^{x ln(4π/Δ)} = 2/ε + c + (c² + ζ₂) ε/4 + (c³/6 + cζ₂/2 − ζ₃/3) ε²/4 + O(ε³).
   Δ is measured in units of μ² (μ = 1), so the readouts are μ^ε I. */
TS.sim("dimreg", {
  title: "Dimensional regularization",
  hint: "drag d through 4; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const GE = 0.5772156649015329, Z2 = (Math.PI * Math.PI) / 6, Z3 = 1.2020569031595943;
    const K = 16 * Math.PI * Math.PI;
    const Om = (d) => (2 * Math.pow(Math.PI, d / 2)) / M.gamma(d / 2);
    const Vb = (d) => Math.pow(Math.PI, d / 2) / M.gamma(d / 2 + 1);
    const bubble = (d, D) => (M.gamma(2 - d / 2) / Math.pow(4 * Math.PI, d / 2)) * Math.pow(D, d / 2 - 2);
    const atPole = (d) => d > 4 - 1e-7 && Math.abs((d - 4) / 2 - Math.round((d - 4) / 2)) < 5e-8; // d = 4, 6, 8, …
    const cfin = (D) => Math.log((4 * Math.PI) / D) - GE;               // 16π² × finite part
    const c1 = (D) => { const c = cfin(D); return (c * c + Z2) / 4; };  // 16π² × coefficient of ε
    function rem(eps, D) {                                               // 16π² I − 2/ε, smooth through ε = 0
      const c = cfin(D);
      if (Math.abs(eps) < 0.01) return c + ((c * c + Z2) * eps) / 4 + ((c * c * c) / 6 + (c * Z2) / 2 - Z3 / 3) * (eps * eps) / 4;
      return K * bubble(4 - eps, D) - 2 / eps;
    }

    const ui = k.card({ cols: true });
    const cols = [k.h("div"), k.h("div"), k.h("div")];
    ui.stage.append(...cols);
    const H = (w) => M.clamp(Math.round(w * 0.86), 250, 320);
    const cvA = k.canvas(cols[0], { height: H }), cvB = k.canvas(cols[1], { height: H }), cvC = k.canvas(cols[2], { height: H });
    const top = { t: 30 };
    const pA = k.plot(cvA, { x: [0, 16], y: [0, 36], xlabel: "dimension d", ylabel: "area or volume", pad: top, xticks: [0, 2, 4, 6, 8, 10, 12, 14, 16] });
    const pB = k.plot(cvB, { x: [1, 9], y: [-25, 25], xlabel: "dimension d", ylabel: "16π² · I(d)", pad: top, xticks: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
    const pC = k.plot(cvC, { x: [3.4, 4.6], y: [0, 4], xlabel: "dimension d", ylabel: "16π² · I − 2/ε", pad: top });

    const dS = k.slider(ui.controls, { label: "dimension $d$", min: 1, max: 9, step: 0.01, value: opts.d != null ? opts.d : 3.8, fmt: (v) => v.toFixed(2) });
    const DS = k.slider(ui.controls, { label: "$\\Delta/\\mu^2$", min: 0.01, max: 100, log: true, value: opts.Delta || 1, fmt: (v) => TS.fmt(v, 3), id: "delta" });
    const ro = k.readout(ui.readout);

    const Dval = () => { const v = DS.value; return Math.abs(Math.log(v)) < 1e-9 ? 1 : v; }; // the log slider lands on 1 ± 1e-16
    function title(P, cv, str) { P.text(P.rect.l, 14, str, { px: true, color: k.colors().ink2, size: 12, halo: false }); }

    function draw() {
      const c = k.colors(), d = dS.value, D = Dval(), eps = 4 - d;
      const sA = c.series[0], sB = c.series[1], sX = c.series[2], sL = c.series[3], sE = c.series[4], sMS = c.series[6];

      /* (a) sphere area and ball volume */
      pA.clear().frame();
      title(pA, cvA, "unit sphere area and unit ball volume");
      pA.fn(Om, { color: sA, width: 2 });
      pA.fn(Vb, { color: sB, width: 2 });
      for (let n = 1; n <= 16; n++) { pA.dot(n, Om(n), { color: sA, r: 2.2, ring: false }); pA.dot(n, Vb(n), { color: sB, r: 2.2, ring: false }); }
      pA.dot(7.25695, 33.16119, { color: sA, r: 4, hollow: true });
      pA.text(7.25695, 33.16119, "max at d ≈ 7.26", { dx: 8, dy: -2, size: 11, color: c.ink2 });
      pA.dot(5.25695, 5.27777, { color: sB, r: 4, hollow: true });
      pA.text(5.25695, 5.27777, "max at d ≈ 5.26", { dx: 8, dy: -10, size: 11, color: c.ink2 });
      pA.vline(d, { color: c.accent, width: 1.5 });
      pA.dot(d, Om(d), { color: sA, r: 4.5 });
      pA.dot(d, Vb(d), { color: sB, r: 4.5 });

      /* (b) the bubble against d */
      pB.clear().frame();
      title(pB, cvB, "the bubble, continued in d");
      pB.hline(0, { color: c.muted });
      for (const p of [4, 6, 8]) { pB.vline(p, { color: c.muted, dash: [3, 4] }); pB.text(p, 25, "pole", { dx: 4, dy: 10, size: 10, color: c.muted }); }
      // draw each branch between poles separately, so the curve never jumps across a pole
      for (const [a, b] of [[1, 4], [4, 6], [6, 8], [8, 9]]) pB.fn((x) => K * bubble(x, D), { color: sX, width: 2, x0: a + 1e-7, x1: b - 1e-7, n: 320 });
      pB.fn((x) => 2 / (4 - x) + cfin(D), { color: sL, width: 2, dash: [6, 5], x0: 3, x1: 5, n: 300 });
      pB.vline(d, { color: c.accent, width: 1.5 });
      if (!atPole(d)) { const v = K * bubble(d, D); if (Math.abs(v) < 25) pB.dot(d, v, { color: sX, r: 4.5 }); }

      /* (c) near d = 4, pole removed */
      const xs = M.linspace(3.4, 4.6, 241), rs = xs.map((x) => rem(4 - x, D));
      const cst = cfin(D), msb = -Math.log(D);
      let lo = Math.min(...rs, msb, cst), hi = Math.max(...rs, msb, cst);
      const padY = 0.12 * (hi - lo) + 0.2;
      pC.set({ y: [lo - padY, hi + padY] }).clear().frame();
      title(pC, cvC, "near d = 4, after removing 2/ε");
      pC.vline(4, { color: c.muted, dash: [3, 4] });
      // labels sit on the left, in the band between the two lines: for d < 4 the curve stays above the MS line
      pC.hline(msb, { color: sMS, width: 1.5 });
      pC.text(3.42, msb, "MS-bar finite part", { dy: -11, size: 11, color: c.ink2 });
      pC.hline(cst, { color: sL, width: 2, dash: [6, 5] });
      pC.text(3.42, cst, "MS finite part", { dy: 11, size: 11, color: c.ink2 });
      pC.fn((x) => cst + c1(D) * (4 - x), { color: sE, width: 1.5, dash: [2, 3] });
      pC.line(xs, rs, { color: sX, width: 2 });
      pC.dot(4, cst, { color: sL, r: 4, hollow: true });
      if (d >= 3.4 && d <= 4.6) { pC.vline(d, { color: c.accent, width: 1.5 }); pC.dot(d, rem(eps, D), { color: sX, r: 4.5 }); }

      k.key(ui.key, [
        { label: "$\\Omega(d)=2\\pi^{d/2}/\\Gamma(d/2)$", color: sA },
        { label: "ball volume $\\Omega(d)/d$", color: sB },
        { label: "exact $16\\pi^2 I(d)$", color: sX },
        { label: "Laurent: $\\frac{2}{\\epsilon}-\\gamma_E+\\ln4\\pi-\\ln\\Delta$", color: sL, dash: true },
        { label: "with the $O(\\epsilon)$ term", color: sE, dash: true },
        { label: "$\\overline{\\rm MS}$ remainder", color: sMS },
      ]);

      ro.set("om", "$\\Omega(d)$ =", TS.fmt(Om(d), 5));
      ro.set("vb", "ball $V(d)$ =", TS.fmt(Vb(d), 5));
      ro.set("eps", "$\\epsilon=4-d$ =", TS.fmt(eps, 3));
      if (atPole(d)) ro.set("I", "$\\mu^{\\epsilon}I(d)$ =", "pole (Γ has no value here)");
      else ro.set("I", "$\\mu^{\\epsilon}I(d)$ =", TS.fmt(bubble(d, D), 5));
      const pole = Math.abs(eps) < 1e-9 ? Infinity : 1 / (8 * Math.PI * Math.PI * eps);
      ro.set("p", "pole $\\frac{1}{8\\pi^2\\epsilon}$ =", Number.isFinite(pole) ? TS.fmt(pole, 5) : "∞");
      ro.set("f", "finite $\\frac{-\\gamma_E+\\ln 4\\pi-\\ln\\Delta}{16\\pi^2}$ =", TS.fmt(cst / K, 5));
      ro.set("ms", "$\\overline{\\rm MS}$ remainder $-\\frac{\\ln(\\Delta/\\mu^2)}{16\\pi^2}$ =", TS.fmt(msb / K, 4));
      if (atPole(d) && Math.abs(eps) > 1e-6) ro.set("r", "rest, exact − pole − finite =", "—");
      else ro.set("r", "rest, exact − pole − finite =", Math.abs(eps) < 1e-9 ? "0" : `${TS.fmt((rem(eps, D) - cst) / K, 3)}  (O(ε): ${TS.fmt((c1(D) * eps) / K, 3)})`);
    }

    k.hover(cvA, pA, (x) => {
      if (x < 0) return [];
      const c = k.colors();
      return [{ label: `Ω at d = ${x.toFixed(2)}`, value: TS.fmt(Om(x), 4), color: c.series[0] }, { label: "ball volume", value: TS.fmt(Vb(x), 4), color: c.series[1] }];
    });
    k.hover(cvB, pB, (x) => {
      const c = k.colors(), D = Dval();
      if (atPole(x)) return [{ label: `d = ${x.toFixed(2)}`, value: "pole" }];
      const rows = [{ label: `16π²·I at d = ${x.toFixed(2)}`, value: TS.fmt(K * bubble(x, D), 4), color: c.series[2] }];
      if (x > 3 && x < 5 && Math.abs(4 - x) > 1e-9) rows.push({ label: "Laurent, two terms", value: TS.fmt(2 / (4 - x) + cfin(D), 4), color: c.series[3] });
      return rows;
    });
    k.hover(cvC, pC, (x) => {
      const c = k.colors(), D = Dval();
      return [
        { label: `exact − 2/ε at d = ${x.toFixed(3)}`, value: TS.fmt(rem(4 - x, D), 4), color: c.series[2] },
        { label: "constant term", value: TS.fmt(cfin(D), 4), color: c.series[3] },
        { label: "MS-bar remainder", value: TS.fmt(-Math.log(D), 4), color: c.series[6] },
      ];
    });
    dS.on(draw); DS.on(draw);
    cvA.onResize = draw; cvB.onResize = draw; cvC.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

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

/* sim: eft.js */
(function(){
/* Integrating out a heavy particle (Euclidean momentum q, mass M):
     full propagator   D(q) = 1/(q² + M²)
     EFT to order k    D_k(q) = (1/M²) Σ_{j=0}^{k} (−q²/M²)^j
   Summing the geometric series gives D_k − D = −(−q²/M²)^{k+1} D, so the relative error is exactly
   (q/M)^{2(k+1)}: a straight line of slope 2(k+1) on log axes, and no truncation helps for q > M.
   Fermi theory (Minkowski, mostly minus; massless leptons; tree level): ν_μ e⁻ → μ⁻ ν_e. The W is
   exchanged in the t channel, t = −s(1 − cos θ)/2, and matching at q² ≪ M_W² gives
   G_F/√2 = g²/(8 M_W²). For left-handed electrons only the J = 0 partial wave contributes,
     a₀ = (1/32π) ∫ d(cos θ) M(θ),   M_Fermi = 4√2 G_F s,   M_W = M_Fermi · M_W²/(M_W² − t),
   so a₀(Fermi) = G_F s/(2√2 π) and a₀(W) = (g²/16π) ln(1 + s/M_W²). An inelastic channel must
   obey |a₀| ≤ ½. */
TS.sim("eft", {
  title: "Integrating out a heavy particle",
  hint: "drag the sliders; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const g = 0.652, MW = 80.4, GF = 1.1664e-5;            // GeV units
    const GFmatch = (Math.SQRT2 * g * g) / (8 * MW * MW);
    const a0F = (s) => (GF * s) / (2 * Math.SQRT2 * Math.PI);
    const a0W = (s) => ((g * g) / (16 * Math.PI)) * Math.log1p(s / (MW * MW));
    const sStar = Math.sqrt((Math.SQRT2 * Math.PI) / GF);    // a0F = 1/2
    const full = (x) => 1 / (1 + x * x);
    const eftK = (x, kk) => { let s = 0, t = 1; for (let j = 0; j <= kk; j++) { s += t; t *= -x * x; } return s; };
    const KMAX = 8;

    const ui = k.card({ cols: true });
    const cols = [k.h("div"), k.h("div"), k.h("div")];
    ui.stage.append(...cols);
    const H = (w) => M.clamp(Math.round(w * 0.82), 240, 330);
    const cv = cols.map((c) => k.canvas(c, { height: H }));
    const pA = k.plot(cv[0], { x: [0, 2], y: [-0.6, 1.5], xlabel: "q / M", ylabel: "M² × propagator" });
    const pB = k.plot(cv[1], { x: [0.01, 3], y: [1e-16, 1e3], xlog: true, ylog: true, xlabel: "q / M", ylabel: "relative error" });
    const pC = k.plot(cv[2], { x: [1, 3000], y: [1e-7, 10], xlog: true, ylog: true, xlabel: "√s  (GeV)", ylabel: "|a₀|  (s-wave amplitude)" });

    const kS = k.slider(ui.controls, { label: "EFT order $k$", min: 0, max: KMAX, step: 1, value: opts.k != null ? opts.k : 2, fmt: (v) => String(Math.round(v)) });
    const qS = k.slider(ui.controls, { label: "$q/M$", min: 0.02, max: 2.5, log: true, value: opts.q || 0.3, fmt: (v) => v.toFixed(3) });
    const sS = k.slider(ui.controls, { label: "$\\sqrt s$ (GeV)", min: 1, max: 3000, log: true, value: opts.rs || 300, fmt: (v) => TS.fmt(v, 2) });
    const ro = k.readout(ui.readout);

    function draw() {
      const c = k.colors(), kk = Math.round(kS.value), x = qS.value, rs = sS.value, s = rs * rs;
      const faint = (j) => c.mix(c.series[0], c.panel, 0.65);
      // ---- A: the propagator and its truncations
      pA.clear().frame();
      pA.band(1, 2, { color: c.bad, alpha: 0.06 });
      pA.text(1.97, -0.45, "q > M: the series diverges", { align: "right", size: 11, color: c.ink2 });
      pA.hline(0, { color: c.muted });
      for (let j = 0; j < kk; j++) pA.fn((t) => eftK(t, j), { color: faint(j), width: 1.5 });
      pA.fn(full, { color: c.ink, width: 2.5 });
      pA.fn((t) => eftK(t, kk), { color: c.series[0], width: 2 });
      pA.vline(x, { color: c.flow, width: 1.5 });
      if (x <= 2) { pA.dot(x, full(x), { color: c.ink, r: 4 }); const e = eftK(x, kk); if (e > -0.6 && e < 1.5) pA.dot(x, e, { color: c.series[0], r: 4 }); }
      // ---- B: relative error, exactly (q/M)^{2(k+1)}
      pB.clear().frame();
      pB.band(1, 3, { color: c.bad, alpha: 0.06 });
      pB.hline(1, { color: c.muted, dash: [3, 3] });
      for (let j = 0; j <= KMAX; j++) if (j !== kk) pB.fn((t) => Math.pow(t, 2 * (j + 1)), { color: faint(j), width: 1.2 });
      pB.fn((t) => Math.pow(t, 2 * (kk + 1)), { color: c.series[0], width: 2.5 });
      pB.vline(x, { color: c.flow, width: 1.5 });
      const err = Math.pow(x, 2 * (kk + 1));
      if (err >= 1e-16) pB.dot(x, err, { color: c.series[0], r: 4.5 });
      const lx = 0.03, ly = Math.pow(lx, 2 * (kk + 1));
      if (ly > 1e-15) pB.text(lx, ly, `slope ${2 * (kk + 1)}`, { dx: 6, dy: -10, size: 11, color: c.ink2 });
      else pB.text(0.12, Math.pow(0.12, 2 * (kk + 1)), `slope ${2 * (kk + 1)}`, { dx: 6, dy: -10, size: 11, color: c.ink2 });
      // ---- C: Fermi theory against W exchange
      pC.clear().frame();
      pC.band(sStar, 3000, { color: c.bad, alpha: 0.07 });
      pC.hline(0.5, { color: c.bad, width: 1.5, dash: [6, 4] });
      pC.text(1.3, 0.5, "unitarity: |a₀| ≤ ½", { dy: -10, size: 11, color: c.ink2 });
      pC.vline(MW, { color: c.muted, dash: [3, 3] });
      pC.text(MW, 1e-7, "M_W", { dx: 5, dy: -10, size: 11, color: c.ink2 });
      pC.fn((r) => a0W(r * r), { color: c.ink, width: 2.5 });
      pC.fn((r) => a0F(r * r), { color: c.series[0], width: 2 });
      pC.dot(sStar, 0.5, { color: c.bad, r: 4.5 });
      pC.text(sStar, 0.5, `${sStar.toFixed(0)} GeV`, { align: "left", dx: 8, dy: 13, size: 11, color: c.ink2 });
      pC.vline(rs, { color: c.flow, width: 1.5 });
      pC.dot(rs, a0F(s), { color: c.series[0], r: 4 });
      pC.dot(rs, a0W(s), { color: c.ink, r: 4 });

      k.key(ui.key, [
        { label: "full theory: $1/(q^2+M^2)$, or $W$ exchange", color: c.ink },
        { label: "EFT at order $k$ (right: Fermi, $k=0$)", color: c.series[0] },
        { label: "lower and higher orders", color: faint(0) },
        { label: "unitarity bound", color: c.bad, dash: true },
      ]);
      const D = full(x), Dk = eftK(x, kk);
      ro.set("p", "propagator:", `at q/M = ${x.toFixed(3)}, M²D = ${D.toPrecision(6)}; order ${kk} gives ${Math.abs(Dk) < 1e5 ? Dk.toPrecision(6) : TS.fmt(Dk, 3)}`);
      ro.set("e", "relative error $(q/M)^{2(k+1)}$ =", TS.fmt(err, 3));
      ro.set("gf", "matching $\\sqrt2\\,g^2/8M_W^2$ =", `${(GFmatch * 1e5).toFixed(4)}×10⁻⁵ GeV⁻²  (measured G_F = 1.1664×10⁻⁵)`);
      ro.set("a", "s-wave amplitude:", `at √s ≈ ${TS.fmt(rs, 2)} GeV, a₀(Fermi) = ${TS.fmt(a0F(s), 3)}, a₀(W) = ${TS.fmt(a0W(s), 3)}`);
      ro.set("u", "Fermi theory hits |a₀| = ½ at", `√s = ${sStar.toFixed(0)} GeV (cm momentum ${(sStar / 2).toFixed(0)} GeV)`);
    }
    k.hover(cv[0], pA, (t) => { if (t < 0) return []; const c = k.colors(), kk = Math.round(kS.value); return [{ label: `full, q/M=${t.toFixed(2)}`, value: full(t).toFixed(5), color: c.ink }, { label: `order ${kk}`, value: TS.fmt(eftK(t, kk), 5), color: c.series[0] }]; });
    k.hover(cv[1], pB, (t) => { const c = k.colors(), kk = Math.round(kS.value); return [{ label: `order ${kk}, q/M=${t.toPrecision(2)}`, value: TS.fmt(Math.pow(t, 2 * (kk + 1)), 3), color: c.series[0] }]; });
    k.hover(cv[2], pC, (r) => { const c = k.colors(); return [{ label: `W exchange, √s=${r.toPrecision(3)} GeV`, value: TS.fmt(a0W(r * r), 3), color: c.ink }, { label: "Fermi", value: TS.fmt(a0F(r * r), 3), color: c.series[0] }]; });
    kS.on(draw); qS.on(draw); sS.on(draw);
    cv.forEach((cc) => (cc.onResize = draw));
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: flow.js */
(function(){
/* The flow of a linear vector field X = A·x on the plane, φ_t = exp(tA). A square patch of points is carried
   along for time t. Its area changes by exp(t·tr A): the divergence of X is the rate at which the flow
   expands area, which is the Lie derivative of the area form. */
TS.sim("flow", {
  title: "A vector field and its flow",
  hint: "drag the patch; slide the time",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.6), 290, 440), drag: true });
    const P = k.plot(cv, { x: [-4, 4], y: [-3, 3], grid: false, pad: { l: 34, r: 12, t: 10, b: 26 } });
    const FIELDS = {
      rot: { label: "rotation:  X = \u2212y \u2202x + x \u2202y", A: [0, -1, 1, 0] },
      saddle: { label: "saddle:  X = x \u2202x \u2212 y \u2202y", A: [1, 0, 0, -1] },
      shear: { label: "shear:  X = y \u2202x", A: [0, 1, 0, 0] },
      source: { label: "source:  X = \u00bd(x \u2202x + y \u2202y)", A: [0.5, 0, 0, 0.5] },
      spiral: { label: "spiral sink:  X = (\u2212\u00bcx \u2212 y) \u2202x + (x \u2212 \u00bcy) \u2202y", A: [-0.25, -1, 1, -0.25] },
    };
    const sel = k.select(ui.controls, { label: "vector field", options: Object.keys(FIELDS).map((v) => ({ value: v, label: FIELDS[v].label })), value: FIELDS[opts.field] ? opts.field : "saddle" });
    const time = k.slider(ui.controls, { label: "time t", min: 0, max: 2, step: 0.01, value: opts.t == null ? 0.8 : opts.t, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);
    const st = { c: opts.centre || [1.3, 1.1] };
    // exp(tA) for a 2×2 matrix, by scaling and squaring of a Taylor series
    const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
    const expm = (A, t) => {
      const B = A.map((v) => (v * t) / 64); let E = [1, 0, 0, 1], T = [1, 0, 0, 1];
      for (let n = 1; n < 10; n++) { T = mul(T, B).map((v) => v / n); E = E.map((v, i) => v + T[i]); }
      for (let i = 0; i < 6; i++) E = mul(E, E);
      return E;
    };
    const app = (E, p) => [E[0] * p[0] + E[1] * p[1], E[2] * p[0] + E[3] * p[1]];

    function draw() {
      const c = k.colors(), A = FIELDS[sel.value].A, t = time.value;
      let ratio = 1;
      P.set({ x: [-4, 4], y: [-3, 3], pad: { l: 34, r: 12, t: 10, b: 26 } }); P.clear();
      let half = (3 * P.rect.w) / P.rect.h;
      if (half > 4.6) { const extra = (P.rect.w - (4.6 / 3) * P.rect.h) / 2; half = 4.6; P.set({ pad: { l: 34 + extra, r: 12 + extra, t: 10, b: 26 } }); }
      P.set({ x: [-half, half] }); P.clear();
      P.clip((ctx) => {
        ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
        // integral curves through a grid of starting points, with an arrowhead at the start
        ctx.strokeStyle = c.alpha(c.ink2, 0.5); ctx.lineWidth = 1;
        for (let x = -4.5; x <= 4.5; x += 0.9) for (let y = -2.7; y <= 2.71; y += 0.9) {
          ctx.beginPath();
          for (let i = 0; i <= 14; i++) { const q = app(expm(A, (i / 14) * 0.7 - 0.35), [x, y]); if (i) ctx.lineTo(P.X(q[0]), P.Y(q[1])); else ctx.moveTo(P.X(q[0]), P.Y(q[1])); }
          ctx.stroke();
          const e = app(expm(A, 0.35), [x, y]), d = app(A, e), m = Math.hypot(d[0], d[1]);
          if (m > 1e-6) { const a = Math.atan2(-d[1], d[0]), X = P.X(e[0]), Y = P.Y(e[1]); ctx.beginPath(); ctx.moveTo(X - 5 * Math.cos(a - 0.5), Y - 5 * Math.sin(a - 0.5)); ctx.lineTo(X, Y); ctx.lineTo(X - 5 * Math.cos(a + 0.5), Y - 5 * Math.sin(a + 0.5)); ctx.stroke(); }
        }
        // the patch at time 0, the paths of its corners, and the patch at time t
        const h = 0.45, [cx, cy] = st.c, sq = [[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h]];
        const poly = (pts) => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(P.X(q[0]), P.Y(q[1])) : ctx.moveTo(P.X(q[0]), P.Y(q[1])))); ctx.closePath(); };
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]); poly(sq); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = c.alpha(c.series[0], 0.6); ctx.lineWidth = 1.3;
        for (const q0 of sq) { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const q = app(expm(A, (t * i) / 40), q0); if (i) ctx.lineTo(P.X(q[0]), P.Y(q[1])); else ctx.moveTo(P.X(q[0]), P.Y(q[1])); } ctx.stroke(); }
        const E = expm(A, t), img = [];
        for (let s = 0; s < 4; s++) for (let i = 0; i < 10; i++) { const a = sq[s], b = sq[(s + 1) % 4], u = i / 10; img.push(app(E, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u])); }
        ctx.fillStyle = c.alpha(c.series[0], 0.18); poly(img); ctx.fill();
        ctx.strokeStyle = c.series[0]; ctx.lineWidth = 2.2; poly(img); ctx.stroke();
        // the area of the carried patch, measured from its outline
        let ar = 0; for (let i = 0; i < img.length; i++) { const u = img[i], v = img[(i + 1) % img.length]; ar += u[0] * v[1] - v[0] * u[1]; }
        ratio = Math.abs(ar) / 2 / (4 * h * h);
      });
      P.frame();
      const tr = A[0] + A[3], f = (v) => v.toFixed(3).replace("-", "\u2212");
      ro.set("d", "divergence of $X$ =", f(tr));
      ro.set("a", "area of the patch at time $t$ / area at time 0, measured =", f(ratio));
      ro.set("e", "$\\ee^{t\\,\\mathrm{div}X}$ =", f(Math.exp(tr * t)));
    }
    const move = (p) => { st.c = [M.clamp(P.ix(p.x), P.opt.x[0] + 0.5, P.opt.x[1] - 0.5), M.clamp(P.iy(p.y), -2.5, 2.5)]; draw(); };
    k.pointer(cv, { down: move, move });
    k.key(ui.key, [
      { label: "integral curves of $X$", color: k.colors().ink2 },
      { label: "a patch of points at time 0", color: k.colors().ink, dash: [4, 4] },
      { label: "the same points at time $t$", color: k.colors().series[0] },
    ]);
    sel.on(draw); time.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: forms.js */
(function(){
/* A one-form in the plane, a loop, and Stokes' theorem: the integral of ω round the loop against the
   integral of dω over the disc it bounds. The angle form is closed but not exact, and the loop finds out. */
TS.sim("forms", {
  title: "A one-form, a loop, and what the loop encloses",
  hint: "drag the loop",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.62), 290, 460), drag: true });
    const P = k.plot(cv, { x: [-4, 4], y: [-3, 3], grid: false, pad: { l: 34, r: 12, t: 10, b: 26 } });
    const FORMS = {
      xdy: { label: "\u03c9 = x dy", d: "d\u03c9 = dx\u2227dy", P: () => 0, Q: (x) => x, c: () => 1 },
      rot: { label: "\u03c9 = \u2212y dx + x dy", d: "d\u03c9 = 2 dx\u2227dy", P: (x, y) => -y, Q: (x) => x, c: () => 2 },
      shear: { label: "\u03c9 = y\u00b2 dx", d: "d\u03c9 = \u22122y dx\u2227dy", P: (x, y) => y * y, Q: () => 0, c: (x, y) => -2 * y },
      exact: { label: "\u03c9 = d(xy) = y dx + x dy", d: "d\u03c9 = 0, and \u03c9 is exact", P: (x, y) => y, Q: (x) => x, c: () => 0 },
      angle: { label: "\u03c9 = d\u03b8 = (\u2212y dx + x dy) / r\u00b2", d: "d\u03c9 = 0 away from the origin", P: (x, y) => -y / (x * x + y * y), Q: (x, y) => x / (x * x + y * y), c: () => 0, hole: true },
    };
    const sel = k.select(ui.controls, { label: "one-form", options: Object.keys(FORMS).map((v) => ({ value: v, label: FORMS[v].label })), value: opts.form || "xdy" });
    const rad = k.slider(ui.controls, { label: "radius of the loop", min: 0.3, max: 2.4, step: 0.05, value: opts.radius || 1, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);
    const st = { c: opts.centre || [1.2, 0.4] };

    const arrow = (ctx, x0, y0, x1, y1) => {
      const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), hd = Math.min(5.5, L * 0.5);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.moveTo(x1 - hd * Math.cos(a - 0.5), y1 - hd * Math.sin(a - 0.5)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - hd * Math.cos(a + 0.5), y1 - hd * Math.sin(a + 0.5));
      ctx.stroke();
    };

    function draw() {
      const c = k.colors(), F = FORMS[sel.value], R = rad.value, [cx, cy] = st.c;
      // keep the two axes at the same scale
      P.set({ x: [-4, 4], y: [-3, 3], pad: { l: 34, r: 12, t: 10, b: 26 } }); P.clear();
      let half = (3 * P.rect.w) / P.rect.h;
      if (half > 4.6) { const extra = (P.rect.w - (4.6 / 3) * P.rect.h) / 2; half = 4.6; P.set({ pad: { l: 34 + extra, r: 12 + extra, t: 10, b: 26 } }); }
      P.set({ x: [-half, half] }); P.clear();
      const sc = P.X(1) - P.X(0);
      P.clip((ctx) => {
        // wash: the density of dω, the coefficient of dx∧dy
        const n = 26, dx = (2 * half) / n, m = Math.round(6 / dx), dy = 6 / m;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const x = -half + (i + 0.5) * dx, y = -3 + (j + 0.5) * dy, v = F.c(x, y);
          if (!v) continue;
          ctx.globalAlpha = 0.34; ctx.fillStyle = c.div(M.clamp(v / 4, -1, 1));
          const X0 = Math.round(P.X(x - dx / 2)), X1 = Math.round(P.X(x + dx / 2)), Y0 = Math.round(P.Y(y + dy / 2)), Y1 = Math.round(P.Y(y - dy / 2));
          ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
        }
        ctx.globalAlpha = 1;
        // the one-form drawn as the arrows (P, Q)
        ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.1; ctx.lineCap = "round"; ctx.lineJoin = "round";
        const step = sc < 46 ? 0.75 : 0.6;
        for (let x = -Math.floor(half / step) * step; x <= half; x += step) for (let y = -3 + step / 2; y < 3; y += step) {
          if (F.hole && Math.hypot(x, y) < 0.25) continue;
          const a = F.P(x, y), b = F.Q(x, y), mag = Math.hypot(a, b);
          if (mag < 1e-9) continue;
          const L = (step * 0.42 * Math.min(1, mag / 1.6) + step * 0.12) * sc;
          const ux = a / mag, uy = b / mag, X0 = P.X(x), Y0 = P.Y(y);
          arrow(ctx, X0 - (ux * L) / 2, Y0 + (uy * L) / 2, X0 + (ux * L) / 2, Y0 - (uy * L) / 2);
        }
        if (F.hole) { ctx.fillStyle = c.panel; ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(P.X(0), P.Y(0), 5, 0, 2 * PI); ctx.fill(); ctx.stroke(); }
        // the loop, counter-clockwise
        ctx.fillStyle = c.alpha(c.ink, 0.1); ctx.beginPath(); ctx.arc(P.X(cx), P.Y(cy), R * sc, 0, 2 * PI); ctx.fill();
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(P.X(cx), P.Y(cy), R * sc, 0, 2 * PI); ctx.stroke();
        const ax = P.X(cx + R), ay = P.Y(cy);
        ctx.fillStyle = c.ink; ctx.beginPath(); ctx.moveTo(ax, ay - 8); ctx.lineTo(ax - 6, ay + 4); ctx.lineTo(ax + 6, ay + 4); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(P.X(cx), P.Y(cy), 3.5, 0, 2 * PI); ctx.fill();
      });
      P.frame();

      // the two sides of Stokes' theorem
      let line = 0; const N = 720;
      for (let i = 0; i < N; i++) {
        const t = ((i + 0.5) / N) * 2 * PI, x = cx + R * Math.cos(t), y = cy + R * Math.sin(t);
        line += (F.P(x, y) * -R * Math.sin(t) + F.Q(x, y) * R * Math.cos(t)) * ((2 * PI) / N);
      }
      let surf = 0; const nr = 48, nt = 96;
      for (let i = 0; i < nr; i++) for (let j = 0; j < nt; j++) {
        const r = ((i + 0.5) / nr) * R, t = ((j + 0.5) / nt) * 2 * PI;
        surf += F.c(cx + r * Math.cos(t), cy + r * Math.sin(t)) * r * (R / nr) * ((2 * PI) / nt);
      }
      const inside = Math.hypot(cx, cy) < R;
      const f = (v) => (Math.abs(v) < 5e-4 ? "0.000" : v.toFixed(3).replace("-", "\u2212"));
      ro.set("d", "", F.d);
      ro.set("l", "$\\oint\\omega$ round the loop =", f(line));
      ro.set("s", "$\\int\\dd\\omega$ over the disc =", F.hole && inside ? "not defined: the origin is inside" : f(surf));
      ro.set("a", "area of the disc =", f(PI * R * R));
    }
    const move = (p) => {
      const x = M.clamp(P.ix(p.x), P.opt.x[0] + 0.2, P.opt.x[1] - 0.2), y = M.clamp(P.iy(p.y), -2.8, 2.8);
      st.c = [x, y]; draw();
    };
    k.pointer(cv, { down: move, move });
    k.key(ui.key, [
      { label: "arrows: the components $(P, Q)$ of $\\omega = P\\,\\dd x + Q\\,\\dd y$", color: k.colors().ink2 },
      { label: "wash: the coefficient of $\\dd x\\wedge\\dd y$ in $\\dd\\omega$", color: k.colors().div(0.7) },
    ]);
    sel.on(draw); rad.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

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

/* sim: hint.js */
(function(){
/* A hint of renormalization: the φ⁴ four-point amplitude with a momentum cutoff Λ.
   One loop, symmetric point s = t = u = p² (Euclidean), p ≪ Λ:
       A(p) = λ0 − b λ0² ln(Λ²/p²),   b = 3/(32π²)   (three bubbles, each (1/16π²) ln(Λ²/p²), times λ0²/2)
   Measured coupling: λR ≡ A(μ). Holding λR fixed fixes the bare coupling,
       one loop:        λ0(Λ) = λR + b λR² ln(Λ²/μ²)
       leading logs:    λ0(Λ) = λR / (1 − b λR ln(Λ²/μ²))     (diverges at the Landau pole)
   and the prediction no longer knows about Λ:
       one loop:        A(p) = λR + b λR² ln(p²/μ²)
       leading logs:    1/A(p) = 1/λ0 + b ln(Λ²/p²) = 1/λR − b ln(p²/μ²).
   Left: λ0 against the cutoff. Right: A(p) computed through the bare route for four cutoffs at once. */
TS.sim("hint", {
  title: "A hint of renormalization",
  hint: "drag the sliders; hover the plots",
  mount(root, opts, k) {
    const M = k.math;
    const b = 3 / (32 * Math.PI * Math.PI);
    const XMIN = 1e-4, XMAX = 1e24;
    const WID = [2, 4.5, 7, 10];          // by cutoff index: the largest cutoff is drawn widest, underneath the others
    const L2 = (a, c) => 2 * Math.log(a / c); // ln(a²/c²)

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.74), 250, 380);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [XMIN, XMAX], xlog: true, xlabel: "cutoff Λ (log scale, any fixed unit)", ylabel: "bare coupling λ₀", pad: { t: 44 } });
    const pR = k.plot(cvR, { x: [XMIN, XMAX], xlog: true, xlabel: "momentum p (log scale, same unit)", ylabel: "prediction A(p)", pad: { t: 44 } });

    const lamR = k.slider(ui.controls, { label: "measured $\\lambda_R$", min: 0.1, max: 10, value: opts.lambda || 1, log: true, fmt: (v) => v.toFixed(2), id: "lamr" });
    const mu = k.slider(ui.controls, { label: "scale $\\mu$", min: 0.01, max: 100, value: opts.mu || 1, log: true, fmt: (v) => TS.fmt(v, 2), id: "mu" });
    const Lam = k.slider(ui.controls, { label: "cutoff $\\Lambda$", min: 100, max: 1e20, value: opts.cutoff || 1e12, log: true, fmt: (v) => TS.fmt(v, 2), id: "cut" });
    const mode = k.select(ui.controls, { label: "terms kept", options: [{ value: "one", label: "strict one loop" }, { value: "ll", label: "leading logs resummed" }], value: opts.resum ? "ll" : "one", id: "mode" });
    const naive = k.check(ui.controls, { label: "hold the bare λ₀ fixed instead", value: !!opts.naive, id: "naive" });
    const keep = k.check(ui.controls, { label: "moving μ keeps the same theory", value: !!opts.keep, id: "keep" });
    const ro = k.readout(ui.readout);
    let LR = opts.lambda || 1;          // exact λR (the slider itself is quantized to 1000 steps)

    /* ---------- physics ---------- */
    const ll = () => mode.value === "ll";
    const pole = (lr, m) => m * Math.exp(1 / (2 * b * lr));            // Λ_L = μ e^{16π²/(3λR)}
    function lam0Of(Lc, lr, m, resum) {                                  // bare coupling that gives A(μ) = λR
      const L = L2(Lc, m);
      if (!resum) return lr + b * lr * lr * L;
      const den = 1 - b * lr * L;
      return den > 0 ? lr / den : Infinity;
    }
    function ampTuned(p, Lc, lr, m, resum) {                             // A(p) through the bare route, λ0 tuned
      if (!resum) return lr + b * lr * lr * L2(Lc, m) - b * lr * lr * L2(Lc, p); // consistent to O(λR²)
      const l0 = lam0Of(Lc, lr, m, true);
      if (!Number.isFinite(l0)) return NaN;
      return 1 / (1 / l0 + b * L2(Lc, p));
    }
    function ampBare(p, Lc, l0, resum) {                                 // A(p) at fixed bare λ0
      if (!resum) return l0 - b * l0 * l0 * L2(Lc, p);
      return 1 / (1 / l0 + b * L2(Lc, p));
    }
    const cutoffs = () => {                                              // four cutoffs spread evenly (in log) between μ and Λ
      const m = mu.value, Lc = Math.max(Lam.value, 10 * m);
      return [1, 2, 3, 4].map((j) => m * Math.pow(Lc / m, j / 4));
    };

    /* blend between "tuned" (0) and "bare fixed" (1), animated */
    let blend = naive.value ? 1 : 0;
    const anim = k.loop((dt) => {
      const target = naive.value ? 1 : 0;
      const step = dt / 0.7;
      blend = target > blend ? Math.min(target, blend + step) : Math.max(target, blend - step);
      draw();
      if (blend === target) anim.stop();
    }, { autoplay: false });
    naive.on(() => { if (k.reducedMotion) { blend = naive.value ? 1 : 0; draw(); } else anim.start(); });

    function curveFns() {
      const lr = LR, m = mu.value, resum = ll(), cs = cutoffs();
      const l0s = cs.map((c) => lam0Of(c, lr, m, resum));
      let ref = -1;                                                       // the fixed bare coupling: tuned for the largest valid cutoff
      for (let j = 3; j >= 0; j--) if (Number.isFinite(l0s[j])) { ref = j; break; }
      const l0fix = ref >= 0 ? l0s[ref] : NaN;
      return cs.map((c, j) => {
        const ok = Number.isFinite(l0s[j]);
        const f = (p) => {
          if (!ok || p > c * 1.0000001) return NaN;
          const a = ampTuned(p, c, lr, m, resum);
          if (blend <= 0) return a;
          const bb = ampBare(p, c, l0fix, resum);
          return (1 - blend) * a + blend * bb;
        };
        return { c, l0: l0s[j], ok, f, l0fix };
      });
    }

    function spread(fs) {                                                 // largest disagreement between the predictions
      const valid = fs.filter((q) => q.ok);
      if (valid.length < 2) return NaN;
      const top = Math.min(...valid.map((q) => q.c));
      let worst = 0;
      for (const p of M.logspace(XMIN, top, 40)) {
        const vs = valid.map((q) => q.f(p)).filter(Number.isFinite);
        if (vs.length > 1) worst = Math.max(worst, Math.max(...vs) - Math.min(...vs));
      }
      return worst;
    }

    function panelTitle(P, s, sub) {
      P.text(P.rect.l + 2, 13, s, { px: true, size: 12, color: k.colors().ink, halo: false });
      if (sub) P.text(P.rect.l + 2, 29, sub, { px: true, size: 11, color: k.colors().ink2, halo: false });
    }

    let lastMode = null;
    function draw() {
      const c = k.colors(), lr = LR, m = mu.value, resum = ll();
      if (lastMode !== resum) { ro.clear(); lastMode = resum; }
      const cs = cutoffs(), fs = curveFns(), pl = pole(lr, m);
      const ymax = 3 * lr;
      const col = (j) => c.series[j];

      /* ---- left: the bare coupling ---- */
      pL.set({ y: [0, ymax] }).clear().frame();
      panelTitle(pL, "What the bare coupling must be", blend > 0.5 ? "held at one value for all four cutoffs" : "it runs off as the cutoff grows");
      if (pl < XMAX) {
        pL.band(pl, XMAX, { color: c.mark, alpha: 0.07 });
        pL.vline(pl, { color: c.mark, dash: [5, 4], width: 1.5 });
        const onLeft = pL.X(pl) > pL.rect.r - 112, al = onLeft ? "right" : "left", dx = onLeft ? -6 : 6;
        pL.text(pl, ymax * 0.94, resum ? "Landau pole" : "loop = tree here", { dx, align: al, size: 11, color: c.mark });
        if (resum) pL.text(pl, ymax * 0.94, "no bare λ₀ beyond", { dx, dy: 15, align: al, size: 11, color: c.mark });
      }
      pL.hline(lr, { color: c.ink2, dash: [2, 4], width: 1.2 });
      pL.text(XMIN, lr, `measured λR = ${lr.toFixed(2)}`, { dx: 6, dy: 11, size: 11, color: c.ink2 });
      pL.vline(m, { color: c.muted, dash: [2, 3] });
      pL.fn((x) => lam0Of(x, lr, m, resum), { color: c.ink, width: 2.5, x0: m, x1: Math.min(XMAX, resum ? pl * 0.999999 : XMAX) });
      if (blend > 0 && Number.isFinite(fs[0].l0fix)) pL.hline(fs[0].l0fix, { color: c.flow, width: 2, dash: [6, 4], alpha: blend });
      fs.forEach((q, j) => {
        if (q.ok) {
          const y = (1 - blend) * q.l0 + blend * q.l0fix;
          pL.dot(q.c, Math.min(y, ymax * 0.985), { color: col(j), r: 5 });
        } else pL.dot(q.c, ymax * 0.985, { color: col(j), r: 4.5, hollow: true });
      });
      pL.text(m, 0, "μ", { dy: -10, align: "center", size: 11, color: c.muted });

      /* ---- right: the predictions ---- */
      pR.set({ y: [0, ymax] }).clear().frame();
      panelTitle(pR, blend > 0.5 ? "Predictions with the same bare λ₀" : "Predictions from four different cutoffs", blend > 0.5 ? "they disagree: the cutoff leaks into the physics" : "they coincide: the cutoff has dropped out");
      for (let j = 3; j >= 0; j--) {
        const q = fs[j];
        if (!q.ok) continue;
        const w = blend > 0 ? M.lerp(WID[j], 2.25, blend) : WID[j];
        pR.fn(q.f, { color: col(j), width: w, x1: q.c, n: 420 });
      }
      for (let j = 3; j >= 0; j--) {
        const q = fs[j];
        if (!q.ok) continue;
        const y = q.f(q.c);
        if (Number.isFinite(y) && y < ymax) pR.dot(q.c, y, { color: col(j), r: 4.5 });
      }
      if (blend < 1) {
        pR.dot(m, lr, { color: c.ink, r: 4.5 });
        pR.text(m, lr, "A(μ) = λR", { dx: 10, dy: 16, size: 11, color: c.ink });
      }

      /* ---- key and numbers ---- */
      k.key(ui.key, [
        ...fs.map((q, j) => ({ label: `Λ${"₁₂₃₄"[j]} = ${TS.fmt(q.c, 2)}${q.ok ? "" : " (no bare λ₀ exists)"}`, color: col(j) })),
        { label: resum ? "bare $\\lambda_0(\\Lambda)$ for fixed $\\lambda_R$ (leading logs)" : "bare $\\lambda_0(\\Lambda)$ for fixed $\\lambda_R$ (one loop)", color: c.ink },
      ]);
      const top = fs[3];
      ro.set("l0", `bare coupling at $\\Lambda_4$:`, top.ok ? TS.fmt(top.l0, 4) : "none: past the Landau pole");
      ro.set("pole", resum ? "Landau pole $\\mu\\,e^{16\\pi^2/3\\lambda_R}$ =" : "loop term equals tree term at $\\Lambda$ =", TS.fmt(pl, 3));
      const sp = spread(fs);
      ro.set("spread", "largest gap between the four predictions:", !Number.isFinite(sp) ? "—" : sp < 1e-9 ? `${TS.fmt(sp, 1)} (rounding)` : TS.fmt(sp, 3));
      if (resum) {
        const Lc = Math.max(Lam.value, 10 * m);
        ro.set("triv", "largest $\\lambda_R$ any $\\lambda_0$ gives at $\\Lambda_4$:", TS.fmt(1 / (b * L2(Lc, m)), 3));
      }
    }

    /* moving μ with "keep the theory": λR follows the running coupling */
    let muPrev = mu.value;
    mu.on((mNew) => {
      if (keep.value) {
        const lrOld = LR, resum = ll();
        let lrNew = resum ? 1 / (1 / lrOld - b * L2(mNew, muPrev)) : lrOld + b * lrOld * lrOld * L2(mNew, muPrev);
        if (!(lrNew > 0) || !Number.isFinite(lrNew)) lrNew = 10;
        LR = M.clamp(lrNew, 0.1, 10);
        lamR.set(LR, true);
      }
      muPrev = mNew;
      draw();
    });
    lamR.on((v) => { LR = v; draw(); }); Lam.on(draw); mode.on(draw); keep.on(draw);

    k.hover(cvR, pR, (x) => {
      const c = k.colors(), fs = curveFns();
      return fs.map((q, j) => {
        const v = q.f(x);
        return { label: `Λ${"₁₂₃₄"[j]} = ${TS.fmt(q.c, 2)}`, value: q.ok ? (Number.isFinite(v) ? v.toFixed(5) : "p > Λ") : "no λ₀", color: c.series[j] };
      }).concat([{ label: `at p = ${TS.fmt(x, 3)}`, value: "", color: null }]);
    });
    k.hover(cvL, pL, (x) => {
      const c = k.colors(), lr = LR, m = mu.value;
      if (x < m) return [{ label: "a cutoff must lie above μ", value: "", color: null }];
      const v = lam0Of(x, lr, m, ll());
      return [{ label: `λ₀ at Λ = ${TS.fmt(x, 3)}`, value: Number.isFinite(v) ? v.toFixed(5) : "none (past the pole)", color: c.ink },
        { label: "λ₀ − λR, eaten by the loop", value: Number.isFinite(v) ? (v - lr).toFixed(5) : "—", color: null }];
    });

    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: holonomy.js */
(function(){
/* Parallel transport on the unit sphere.
   A tangent vector is carried round a closed loop by solving dv/ds = −(v·ṗ) p, renormalised to stay tangent
   and of unit length. It comes back turned by the area the loop encloses (Gauss–Bonnet with K = 1), mod 2π.
   The same loop, read as the path of a magnetic-field direction n(t), gives a spin-½ aligned with the field the
   Berry phase γ = −Ω/2; here γ is computed independently as −arg Π⟨n_i|n_{i+1}⟩ (Bargmann's invariant). */
TS.sim("holonomy", {
  title: "Parallel transport round a loop on the sphere",
  hint: "drag the sphere to turn it",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * Math.PI, DEG = 180 / PI;

    /* ---------- 3-vectors ---------- */
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const len = (a) => Math.hypot(a[0], a[1], a[2]);
    const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const unit = (a) => mul(a, 1 / (len(a) || 1));
    const sph = (th, ph) => [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
    const tangentPart = (v, p) => sub(v, mul(p, dot(v, p)));
    const modp = (x, m) => ((x % m) + m) % m;
    const wrapPi = (x) => { const y = modp(x + PI, TAU) - PI; return y === -PI ? PI : y; }; // (−π, π]
    const fx = (v, d) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; }; // typographic minus
    // rotate v about the unit axis u by angle a (Rodrigues)
    function rot(v, u, a) {
      const c = Math.cos(a), s = Math.sin(a), uv = cross(u, v), ud = dot(u, v) * (1 - c);
      return [v[0] * c + uv[0] * s + u[0] * ud, v[1] * c + uv[1] * s + u[1] * ud, v[2] * c + uv[2] * s + u[2] * ud];
    }
    function slerp(a, b, t) {
      const om = Math.acos(M.clamp(dot(a, b), -1, 1));
      if (om < 1e-9) return a.slice();
      const s = Math.sin(om);
      return unit(add(mul(a, Math.sin((1 - t) * om) / s), mul(b, Math.sin(t * om) / s)));
    }
    // Exact parallel transport along the great-circle arc a→b: the rotation about a×b that carries a to b.
    // (Along a geodesic, dv/ds = −(v·ṗ)p is solved by exactly this rotation.)
    function transportArc(v, a, b) {
      const ax = cross(a, b), s = len(ax);
      if (s < 1e-15) return v;
      return unit(tangentPart(rot(v, mul(ax, 1 / s), Math.atan2(s, dot(a, b))), b));
    }
    // Signed solid angle of the geodesic triangle (a,b,c): positive when a→b→c runs counterclockwise seen from outside.
    const triArea = (a, b, c) => 2 * Math.atan2(dot(a, cross(b, c)), 1 + dot(a, b) + dot(b, c) + dot(c, a));

    /* ---------- the view: world → view rotation, rows R0 R1 R2; view x right, y up, z towards the reader ---------- */
    let R0, R1, R2;
    {
      const tilt = 34 / DEG, c = Math.cos(tilt), s = Math.sin(tilt);
      const r1 = [0, 0, 1], r2 = [0, -1, 0];
      R0 = [1, 0, 0]; R1 = add(mul(r1, c), mul(r2, -s)); R2 = add(mul(r1, s), mul(r2, c));
    }
    const toView = (w) => [dot(R0, w), dot(R1, w), dot(R2, w)];
    const toWorld = (v) => add(add(mul(R0, v[0]), mul(R1, v[1])), mul(R2, v[2]));
    function turnView(ax, ang) {
      const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => rot(e, ax, ang)); // cols[j][i] = A_ij
      const rows = [R0, R1, R2];
      const nr = [0, 1, 2].map((i) => add(add(mul(rows[0], cols[0][i]), mul(rows[1], cols[1][i])), mul(rows[2], cols[2][i])));
      R0 = unit(nr[0]); R1 = unit(sub(nr[1], mul(R0, dot(nr[1], R0)))); R2 = cross(R0, R1);
    }
    const fromView2 = (x, y) => unit(toWorld([x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))]));

    /* ---------- loops ---------- */
    const BASE_LON = -128 / DEG;
    let mode = ["latitude", "triangle", "draw"].includes(opts.loop) ? opts.loop : "latitude";
    // the octant: equator at −135° → equator at −45° → north pole; three right angles, area π/2
    let tri = [sph(PI / 2, -135 / DEG), sph(PI / 2, -45 / DEG), [0, 0, 1]];
    let drawn = (() => { // a default hand-drawn-looking blob on the front of the sphere
      const pts = [];
      for (let i = 0; i < 160; i++) {
        const t = (TAU * i) / 160, r = 0.4 + 0.07 * Math.cos(3 * t) + 0.05 * Math.sin(2 * t);
        pts.push(fromView2(0.06 + r * Math.cos(t), -0.04 + 0.92 * r * Math.sin(t)));
      }
      return pts;
    })();

    // Close the bookkeeping for any loop: cumulative arc length, holonomy angle and Berry phase.
    function finish(P, V, area, inside, exact) {
      const n = P.length, Lc = new Float64Array(n);
      for (let i = 1; i < n; i++) Lc[i] = Lc[i - 1] + Math.acos(M.clamp(dot(P[i - 1], P[i]), -1, 1));
      const v0 = V[0], v1 = V[n - 1], p0 = P[0];
      const alpha = Math.atan2(dot(cross(v0, v1), p0), dot(v0, v1)); // counterclockwise about the outward normal
      // Berry phase of |n,+⟩ = (cos θ/2, e^{iφ} sin θ/2): γ = −arg Π ⟨n_i|n_{i+1}⟩ (gauge invariant)
      let re = 1, im = 0;
      const half = P.map((p) => { const th = Math.acos(M.clamp(p[2], -1, 1)); return [Math.cos(th / 2), Math.sin(th / 2), Math.atan2(p[1], p[0])]; });
      for (let i = 0; i + 1 < n; i++) {
        const a = half[i], b = half[i + 1], dph = b[2] - a[2];
        const or = a[0] * b[0] + a[1] * b[1] * Math.cos(dph), oi = a[1] * b[1] * Math.sin(dph);
        const nr = re * or - im * oi, ni = re * oi + im * or, m = Math.hypot(nr, ni) || 1;
        re = nr / m; im = ni / m;
      }
      const gamma = -Math.atan2(im, re);
      return { P, V, Lc, total: Lc[n - 1], area, inside, alpha, gamma, exact };
    }

    function buildLatitude(th) {
      const N = 720, P = [], V = [], st = Math.sin(th);
      const p = (s) => sph(th, BASE_LON + TAU * s);
      const pd = (s) => { const a = BASE_LON + TAU * s; return [-TAU * st * Math.sin(a), TAU * st * Math.cos(a), 0]; };
      const f = (s, v) => mul(p(s), -dot(v, pd(s)));   // dv/ds = −(v·ṗ) p
      let v = unit(pd(0));                              // start pointing along the path
      P.push(p(0)); V.push(v);
      const h = 1 / N;
      for (let i = 0; i < N; i++) {
        const s = i * h;
        const k1 = f(s, v), k2 = f(s + h / 2, add(v, mul(k1, h / 2))), k3 = f(s + h / 2, add(v, mul(k2, h / 2))), k4 = f(s + h, add(v, mul(k3, h)));
        v = add(v, mul(add(add(k1, mul(k2, 2)), add(mul(k3, 2), k4)), h / 6));
        const q = p(s + h);
        v = unit(tangentPart(v, q));                    // renormalise: tangent to the sphere, unit length
        P.push(q); V.push(v);
      }
      const cz = Math.cos(th);
      return finish(P, V, TAU * (1 - cz), (x, y, z) => z > cz, true);
    }

    function buildPolygon(Pts, area, inside) {
      const n = Pts.length, P = [];
      for (let i = 0; i < n; i++) {
        const a = Pts[i], b = Pts[(i + 1) % n], ang = Math.acos(M.clamp(dot(a, b), -1, 1)), m = Math.max(1, Math.ceil(ang / (0.75 / DEG)));
        for (let j = 0; j < m; j++) P.push(slerp(a, b, j / m));
      }
      P.push(Pts[0].slice());
      let v = unit(tangentPart(sub(P[1], P[0]), P[0]));
      const V = [v];
      for (let i = 0; i + 1 < P.length; i++) { v = transportArc(v, P[i], P[i + 1]); V.push(v); }
      return finish(P, V, area, inside, false);
    }

    function buildTriangle() {
      const [a, b, c] = tri, sgn = Math.sign(dot(a, cross(b, c))) || 1;
      const n1 = cross(a, b), n2 = cross(b, c), n3 = cross(c, a);
      const inside = (x, y, z) => sgn * (n1[0] * x + n1[1] * y + n1[2] * z) >= 0 && sgn * (n2[0] * x + n2[1] * y + n2[2] * z) >= 0 && sgn * (n3[0] * x + n3[1] * y + n3[2] * z) >= 0;
      return buildPolygon(tri, triArea(a, b, c), inside);
    }

    function buildDrawn() {
      const pts = drawn, n = pts.length;
      let cc = [0, 0, 0];
      for (const p of pts) cc = add(cc, p);
      cc = unit(cc);
      let area = 0;
      for (let i = 0; i < n; i++) area += triArea(cc, pts[i], pts[(i + 1) % n]);
      // inside test: gnomonic projection about cc maps great circles to straight lines, so a planar test is exact
      let cosMin = 1;
      for (const p of pts) cosMin = Math.min(cosMin, dot(p, cc));
      let inside = () => false;
      if (cosMin > 0.05) {
        const e1 = unit(Math.abs(cc[2]) < 0.9 ? cross([0, 0, 1], cc) : cross([1, 0, 0], cc)), e2 = cross(cc, e1);
        const U = new Float64Array(n), W = new Float64Array(n);
        pts.forEach((p, i) => { const d = dot(p, cc); U[i] = dot(p, e1) / d; W[i] = dot(p, e2) / d; });
        const cm = cosMin - 1e-9;
        inside = (x, y, z) => {
          const d = cc[0] * x + cc[1] * y + cc[2] * z;
          if (d < cm) return false;
          const u = (e1[0] * x + e1[1] * y + e1[2] * z) / d, w = (e2[0] * x + e2[1] * y + e2[2] * z) / d;
          let inn = false;
          for (let i = 0, j = n - 1; i < n; j = i++) {
            if ((W[i] > w) !== (W[j] > w) && u < ((U[j] - U[i]) * (w - W[i])) / (W[j] - W[i]) + U[i]) inn = !inn;
          }
          return inn;
        };
      }
      return buildPolygon(pts, area, inside);
    }

    let colat = M.clamp(opts.colat != null ? +opts.colat : 40, 5, 175);
    let loopData = null;
    const hist = [];
    function rebuild(record = true) {
      loopData = mode === "latitude" ? buildLatitude(colat / DEG) : mode === "triangle" ? buildTriangle() : buildDrawn();
      imgDirty = true;
      if (record) {
        const x = modp(loopData.area, 2 * TAU), last = hist[hist.length - 1];
        if (!last || Math.abs(last.x - x) > 0.04) { hist.push({ x, a: modp(loopData.alpha, TAU), g: modp(loopData.gamma, TAU) }); if (hist.length > 60) hist.shift(); }
      }
    }

    /* ---------- card ---------- */
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.84), 270, 440);
    const cvS = k.canvas(left, { height: HT, drag: true });
    const cvP = k.canvas(right, { height: HT });
    const piFmt = (v) => { const r = Math.round(v / PI); return r === 0 ? "0" : r === 1 ? "π" : `${r}π`; };
    const plot = k.plot(cvP, { x: [0, 2 * TAU], y: [-0.3, TAU + 0.3], xlabel: "enclosed area Ω  (mod 4π)", ylabel: "angle or phase  (mod 2π)",
      xticks: [0, PI, TAU, 3 * PI, 2 * TAU], yticks: [0, PI, TAU], xfmt: piFmt, yfmt: piFmt });

    const sel = k.select(ui.controls, { label: "loop", value: mode, options: [
      { value: "latitude", label: "latitude circle" }, { value: "triangle", label: "geodesic triangle" }, { value: "draw", label: "draw your own" }] });
    const col = k.slider(ui.controls, { label: "colatitude $\\theta_0$", min: 5, max: 175, step: 1, value: colat, fmt: (v) => `${Math.round(v)}°` });
    let armed = false;
    const drawBtn = k.button(ui.controls, "Draw a loop", () => { armed = !armed; syncControls(); });
    const anim = k.loop(step);
    k.playButton(ui.controls, anim);
    const ro = k.readout(ui.readout);
    const hintEl = ui.head.querySelector(".sim-hint");

    function syncControls() {
      col.el.style.display = mode === "latitude" ? "" : "none";
      drawBtn.style.display = mode === "draw" ? "" : "none";
      drawBtn.textContent = armed ? "Now drag on the sphere…" : "Draw a loop";
      drawBtn.classList.toggle("primary", armed);
      hintEl.textContent = mode === "triangle" ? "drag a corner to move it; drag elsewhere to turn the sphere"
        : mode === "draw" ? (armed ? "drag a closed loop on the sphere" : "press “Draw a loop”, then drag on the sphere")
        : "drag the sphere to turn it";
    }

    /* ---------- the sphere picture ---------- */
    const off = document.createElement("canvas"), offCtx = off.getContext("2d");
    let img = null, imgDirty = true;
    const S = { cx: 0, cy: 0, R: 100 };
    const LIGHT = unit([-0.45, 0.55, 0.7]);
    function renderSphereImage() {
      const n = Math.max(48, Math.round(2 * S.R * Math.min(1.25, cvS.dpr || 1)));
      if (off.width !== n || !img) { off.width = n; off.height = n; img = offCtx.createImageData(n, n); }
      const d = img.data, c = k.colors();
      const lit = c.rgb(c.dark ? c.rule : c.panel), dim = c.rgb(c.dark ? c.panel : c.panel2), acc = c.rgb(c.accent);
      const aR = c.dark ? 0.34 : 0.26, inside = loopData.inside, half = n / 2, inv = 1 / half;
      const a0 = R0, a1 = R1, a2 = R2;
      for (let j = 0; j < n; j++) {
        const vy = (half - j - 0.5) * inv;
        for (let i = 0; i < n; i++) {
          const vx = (i + 0.5 - half) * inv, q = vx * vx + vy * vy, o = 4 * (j * n + i);
          if (q >= 1) { d[o + 3] = 0; continue; }
          const vz = Math.sqrt(1 - q);
          const wx = a0[0] * vx + a1[0] * vy + a2[0] * vz, wy = a0[1] * vx + a1[1] * vy + a2[1] * vz, wz = a0[2] * vx + a1[2] * vy + a2[2] * vz;
          let f = vx * LIGHT[0] + vy * LIGHT[1] + vz * LIGHT[2];
          f = 0.3 + 0.7 * (f < 0 ? 0 : f);
          let r = dim[0] + (lit[0] - dim[0]) * f, g = dim[1] + (lit[1] - dim[1]) * f, b = dim[2] + (lit[2] - dim[2]) * f;
          if (inside(wx, wy, wz)) { r += (acc[0] - r) * aR; g += (acc[1] - g) * aR; b += (acc[2] - b) * aR; }
          d[o] = r; d[o + 1] = g; d[o + 2] = b;
          d[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(q)) * half * 1.5);
        }
      }
      offCtx.putImageData(img, 0, 0);
      imgDirty = false;
    }
    const proj = (w) => { const v = toView(w); return [S.cx + S.R * v[0], S.cy - S.R * v[1], v[2]]; };

    // graticule polylines (world coordinates), built once
    const grat = [];
    for (let la = 30; la < 180; la += 30) { const pts = []; for (let i = 0; i <= 120; i++) pts.push(sph(la / DEG, (TAU * i) / 120)); grat.push({ pts, eq: la === 90 }); }
    for (let lo = 0; lo < 180; lo += 30) { const pts = []; for (let i = 0; i <= 120; i++) pts.push(sph((TAU * i) / 120, lo / DEG)); grat.push({ pts, eq: false }); }

    function strokeFrontBack(ctx, pts, front, back) {
      let prev = proj(pts[0]);
      const segs = [[], []];
      for (let i = 1; i < pts.length; i++) {
        const q = proj(pts[i]);
        segs[prev[2] >= 0 && q[2] >= 0 ? 0 : 1].push(prev, q);
        prev = q;
      }
      [front, back].forEach((st, which) => {
        if (!st) return;
        ctx.save(); ctx.strokeStyle = st.color; ctx.lineWidth = st.width || 1; ctx.globalAlpha = st.alpha == null ? 1 : st.alpha;
        ctx.setLineDash(st.dash || []); ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath();
        const s = segs[which];
        for (let i = 0; i < s.length; i += 2) {
          if (i === 0 || s[i - 1] !== s[i]) ctx.moveTo(s[i][0], s[i][1]);
          ctx.lineTo(s[i + 1][0], s[i + 1][1]);
        }
        ctx.stroke(); ctx.restore();
      });
    }

    function arrow(ctx, p, v, L, st) {
      const a = proj(p), b = proj(add(p, mul(v, L)));
      const front = toView(p)[2] >= -0.02;
      ctx.save();
      ctx.globalAlpha = (st.alpha == null ? 1 : st.alpha) * (front ? 1 : 0.22);
      ctx.strokeStyle = st.color; ctx.fillStyle = st.color; ctx.lineWidth = st.width || 2; ctx.lineCap = "round";
      ctx.setLineDash(st.dash || []);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      if (l > 4) {
        const ux = dx / l, uy = dy / l, hl = Math.min(st.head || 9, l * 0.6), hw = hl * 0.5;
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - ux * hl - uy * hw, b[1] - uy * hl + ux * hw);
        ctx.lineTo(b[0] - ux * hl + uy * hw, b[1] - uy * hl - ux * hw);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // position along the loop at arc-length fraction s ∈ [0,1]: point and carried vector
    function along(s) {
      const D = loopData, target = M.clamp(s, 0, 1) * D.total, n = D.P.length;
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (D.Lc[mid] <= target) lo = mid; else hi = mid; }
      const seg = D.Lc[hi] - D.Lc[lo], f = seg > 0 ? (target - D.Lc[lo]) / seg : 0;
      const p = slerp(D.P[lo], D.P[hi], f);
      return { p, v: transportArc(D.V[lo], D.P[lo], p) };
    }

    let sAnim = 0;
    let drawing = null;
    function drawSphere() {
      const ctx = cvS.ctx, c = k.colors(), W = cvS.width, H = cvS.height, D = loopData;
      S.cx = W / 2; S.cy = H / 2; S.R = Math.max(40, Math.min(W, H) / 2 - 18);
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      if (imgDirty || !img) renderSphereImage();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, S.cx - S.R, S.cy - S.R, 2 * S.R, 2 * S.R);
      for (const g of grat) strokeFrontBack(ctx, g.pts, { color: c.muted, width: 1, alpha: g.eq ? 0.55 : 0.28 }, null);
      ctx.save(); ctx.strokeStyle = c.muted; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(S.cx, S.cy, S.R, 0, TAU); ctx.stroke(); ctx.restore();
      const np = proj([0, 0, 1]);
      if (np[2] > 0) {
        ctx.save(); ctx.fillStyle = c.ink2; ctx.beginPath(); ctx.arc(np[0], np[1], 2.5, 0, TAU); ctx.fill();
        ctx.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
        ctx.fillText("N", np[0] + 4, np[1] - 2); ctx.restore();
      }
      // the loop
      strokeFrontBack(ctx, D.P, { color: c.ink, width: 2 }, { color: c.ink2, width: 1.5, alpha: 0.45, dash: [4, 4] });
      // a comb of carried vectors along the loop
      const nP = D.P.length, every = Math.max(1, Math.round(nP / 26));
      for (let i = every; i < nP - 1; i += every) arrow(ctx, D.P[i], D.V[i], 0.19, { color: c.series[0], width: 1.5, alpha: 0.5, head: 6 });
      // start and end vectors at the base point, and the angle between them
      const p0 = D.P[0], v0 = D.V[0], v1 = D.V[nP - 1];
      if (Math.abs(D.alpha) > 0.02) {
        const e2 = cross(p0, v0), pts = [], m = 40;
        for (let i = 0; i <= m; i++) { const t = (D.alpha * i) / m; pts.push(add(p0, mul(add(mul(v0, Math.cos(t)), mul(e2, Math.sin(t))), 0.17))); }
        strokeFrontBack(ctx, pts, { color: c.mark, width: 1.5, alpha: 0.9 }, { color: c.mark, width: 1.5, alpha: 0.3 });
      }
      arrow(ctx, p0, v0, 0.34, { color: c.ink, width: 2, dash: [5, 4], head: 9 });
      arrow(ctx, p0, v1, 0.34, { color: c.mark, width: 2.5, head: 10 });
      // the vector being carried
      if (anim.running) {
        const cur = along(Math.min(1, sAnim));
        arrow(ctx, cur.p, cur.v, 0.3, { color: c.series[0], width: 3, head: 11 });
        const q = proj(cur.p);
        ctx.save(); ctx.globalAlpha = q[2] >= 0 ? 1 : 0.3; ctx.fillStyle = c.series[0]; ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, TAU); ctx.fill(); ctx.restore();
      }
      const b = proj(p0);
      ctx.save(); ctx.globalAlpha = b[2] >= 0 ? 1 : 0.35;
      ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(b[0], b[1], 6, 0, TAU); ctx.fill();
      ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(b[0], b[1], 4, 0, TAU); ctx.fill(); ctx.restore();
      if (mode === "triangle") for (const t of tri) {
        const q = proj(t);
        ctx.save(); ctx.globalAlpha = q[2] >= 0 ? 1 : 0.3;
        ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, TAU); ctx.fill();
        ctx.strokeStyle = c.accent; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(q[0], q[1], 6, 0, TAU); ctx.stroke(); ctx.restore();
      }
      if (drawing && drawing.length > 1) strokeFrontBack(ctx, drawing, { color: c.accent, width: 2.5 }, { color: c.accent, width: 1.5, alpha: 0.4 });
    }

    function drawPlot() {
      const c = k.colors(), D = loopData;
      plot.clear().frame();
      plot.line([0, TAU], [0, TAU], { color: c.ink2, width: 2 });
      plot.line([TAU, 2 * TAU], [0, TAU], { color: c.ink2, width: 2 });
      plot.line([0, 2 * TAU], [TAU, 0], { color: c.series[1], width: 2, dash: [6, 5] });
      const snap = (y, yl) => y + TAU * Math.round((yl - y) / TAU); // the vertical axis is a circle: draw on the branch nearest the line
      const hol = (x) => modp(x, TAU), ber = (x) => TAU - x / 2;
      for (const h of hist.slice(0, -1)) {
        plot.dot(h.x, snap(h.a, hol(h.x)), { color: c.series[0], r: 3, hollow: true, ring: false });
        plot.dot(h.x, snap(h.g, ber(h.x)), { color: c.series[1], r: 3, hollow: true, ring: false });
      }
      const x = modp(D.area, 2 * TAU);
      plot.dot(x, snap(modp(D.alpha, TAU), hol(x)), { color: c.series[0], r: 5.5 });
      plot.dot(x, snap(modp(D.gamma, TAU), ber(x)), { color: c.series[1], r: 5.5 });
      plot.text(0.15, TAU * 0.93, "spin-½: −Ω/2", { color: c.ink2, size: 11, dx: 6 });
      plot.text(TAU * 0.5, TAU * 0.5, "vector: Ω", { color: c.ink2, size: 11, dx: 10, dy: 8 });
    }

    let roMode = null;
    function girard() { // spherical excess from the three corner angles (Girard's theorem), an independent check of the area
      let s = 0;
      for (let i = 0; i < 3; i++) {
        const a = tri[i], b = tri[(i + 1) % 3], c = tri[(i + 2) % 3];
        s += Math.acos(M.clamp(dot(unit(tangentPart(b, a)), unit(tangentPart(c, a))), -1, 1));
      }
      return s - PI;
    }
    function readouts() {
      const D = loopData, diff = wrapPi(D.alpha - D.area);
      if (roMode !== mode) { ro.clear(); roMode = mode; }
      ro.set("om", mode === "draw" ? "enclosed area $\\Omega$ (sum of geodesic triangles) =" : "enclosed area $\\Omega$ =", `${fx(D.area, 4)} sr  (${fx(D.area * DEG, 2)}°)`);
      if (mode === "latitude") ro.set("ex", "$2\\pi(1-\\cos\\theta_0)$ =", `${fx(TAU * (1 - Math.cos(colat / DEG)), 4)} sr`);
      if (mode === "triangle") ro.set("ex", "Girard: $A+B+C-\\pi$ =", `${fx(girard(), 4)} sr`);
      ro.set("al", "vector turned by", `${fx(D.alpha * DEG, 2)}°`);
      ro.set("gb", "turn − Ω  (mod 360°)", `${fx(diff * DEG, 4)}°`);
      ro.set("be", "spin-½ Berry phase, from overlaps", `${fx(D.gamma, 4)} rad`);
      ro.set("b2", "$-\\Omega/2$ (mod $2\\pi$) =", `${fx(wrapPi(-D.area / 2), 4)} rad`);
    }
    function keys() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "loop", color: c.ink },
        { label: "region it encloses", color: c.alpha(c.accent, 0.45), swatch: true },
        { label: "vector carried along", color: c.series[0] },
        { label: "start", color: c.ink, dash: true },
        { label: "after one circuit", color: c.mark },
        { label: "turn = Ω (mod 2π)", color: c.ink2 },
        { label: "spin-½ Berry phase −Ω/2", color: c.series[1], dash: true },
      ]);
    }
    function drawAll() { drawSphere(); drawPlot(); readouts(); keys(); }

    function step(dt) {
      sAnim += dt / 7;
      if (sAnim > 1.25) sAnim = 0;
      drawSphere();
    }

    /* ---------- interaction ---------- */
    let drag = null;
    const unproject = (x, y) => {
      let vx = (x - S.cx) / S.R, vy = (S.cy - y) / S.R;
      const q = vx * vx + vy * vy;
      if (q > 1) { const s = 1 / Math.sqrt(q); vx *= s; vy *= s; }
      return unit(toWorld([vx, vy, Math.sqrt(Math.max(0, 1 - vx * vx - vy * vy))]));
    };
    function resampleClosed(pts, m) {
      const n = pts.length, Lc = [0];
      for (let i = 1; i <= n; i++) Lc.push(Lc[i - 1] + Math.acos(M.clamp(dot(pts[i - 1], pts[i % n]), -1, 1)));
      const tot = Lc[n], out = [];
      let j = 0;
      for (let i = 0; i < m; i++) {
        const t = (tot * i) / m;
        while (j < n - 1 && Lc[j + 1] < t) j++;
        const seg = Lc[j + 1] - Lc[j];
        out.push(slerp(pts[j], pts[(j + 1) % n], seg > 0 ? (t - Lc[j]) / seg : 0));
      }
      return { pts: out, tot };
    }
    k.pointer(cvS, {
      down(p) {
        if (mode === "draw" && armed) { drawing = [unproject(p.x, p.y)]; drag = { kind: "draw", x: p.x, y: p.y }; return; }
        if (mode === "triangle") {
          let best = -1, bd = 18;
          tri.forEach((t, i) => { const q = proj(t); const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (q[2] > -0.05 && d < bd) { bd = d; best = i; } });
          if (best >= 0) { drag = { kind: "vertex", i: best }; return; }
        }
        drag = { kind: "turn", x: p.x, y: p.y };
        cvS.canvas.style.cursor = "grabbing";
      },
      move(p) {
        if (!drag) return;
        if (drag.kind === "turn") {
          const dx = p.x - drag.x, dy = p.y - drag.y, d = Math.hypot(dx, dy);
          if (d > 0) { turnView([dy / d, dx / d, 0], d / S.R); imgDirty = true; }
          drag.x = p.x; drag.y = p.y;
          drawSphere();
        } else if (drag.kind === "vertex") {
          const w = unproject(p.x, p.y), o = tri.filter((_, j) => j !== drag.i);
          if (o.every((q) => dot(q, w) < Math.cos(3 / DEG))) { tri[drag.i] = w; rebuild(false); drawAll(); }
        } else if (drag.kind === "draw") {
          if (Math.hypot(p.x - drag.x, p.y - drag.y) > 3) { drawing.push(unproject(p.x, p.y)); drag.x = p.x; drag.y = p.y; drawSphere(); }
        }
      },
      up() {
        if (drag && drag.kind === "vertex") rebuild(true), drawAll();
        if (drag && drag.kind === "draw") {
          if (drawing.length >= 12) {
            const r = resampleClosed(drawing, 160);
            let cc = [0, 0, 0]; for (const q of r.pts) cc = add(cc, q);
            const spread = len(cc) / r.pts.length;
            if (r.tot > 0.4 && spread > 0.2) { drawn = r.pts; armed = false; rebuild(true); }
          }
          drawing = null; syncControls(); drawAll();
        }
        drag = null;
        cvS.canvas.style.cursor = "";
      },
      hover(p) {
        let cur = mode === "draw" && armed ? "crosshair" : "grab";
        if (mode === "triangle") tri.forEach((t) => { const q = proj(t); if (q[2] > -0.05 && Math.hypot(q[0] - p.x, q[1] - p.y) < 18) cur = "pointer"; });
        cvS.canvas.style.cursor = cur;
      },
    });

    sel.on((v) => { mode = v; armed = false; syncControls(); rebuild(true); drawAll(); });
    col.on((v) => { colat = v; rebuild(true); drawAll(); });
    anim.onChange(() => drawSphere());
    cvS.onResize = () => { imgDirty = true; drawSphere(); };
    cvP.onResize = drawPlot;
    k.onTheme(() => { imgDirty = true; drawAll(); });
    syncControls();
    rebuild(true);
    drawAll();
  },
});

})();

/* sim: hopf.js */
(function(){
/* The Hopf bundle S³ → S². Left: the base sphere with a ring of points. Right: the fibres over those
   points, circles in S³, shown in R³ by stereographic projection. The fibres over a circle of latitude
   sweep out a torus, and any two fibres are linked once. */
TS.sim("hopf", {
  title: "The fibres of the Hopf bundle",
  hint: "drag the right-hand picture to turn it",
  mount(root, opts, k) {
    const M = k.math, v3 = TS.v3, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    left.style.alignSelf = "center";
    const cvB = k.canvas(left, { height: (w) => M.clamp(Math.round(w * 0.62), 200, 300), drag: true });
    const cvF = k.canvas(right, { height: (w) => M.clamp(Math.round(w * 0.8), 270, 400), drag: true });
    const viewB = TS.view3({ yaw: 0.5, pitch: 0.42 }), viewF = TS.view3({ yaw: 0.5, pitch: 0.42 });
    const lat = k.slider(ui.controls, { label: "colatitude of the ring", min: 12, max: 168, step: 1, value: opts.colat || 70, fmt: (v) => v.toFixed(0) + "°" });
    const num = k.slider(ui.controls, { label: "points on the ring", min: 2, max: 24, step: 1, value: opts.n || 10, fmt: (v) => String(Math.round(v)) });
    const poles = k.check(ui.controls, { label: "show the fibres over the two poles", value: opts.poles !== false });
    const ro = k.readout(ui.readout);
    const NS = 96;
    // the fibre over the point (θ, φ) of the base, as a closed curve in R³
    const fibre = (th, ph) => {
      const pts = [];
      for (let i = 0; i <= NS; i++) {
        const ch = (2 * PI * i) / NS, c2 = Math.cos(th / 2), s2 = Math.sin(th / 2);
        const x1 = c2 * Math.cos(ph + ch), x2 = c2 * Math.sin(ph + ch), x3 = s2 * Math.cos(ch), x4 = s2 * Math.sin(ch);
        const d = 1 - x4;
        pts.push(d < 1e-4 ? null : [x1 / d, x2 / d, x3 / d]);
      }
      return pts;
    };
    const hue = (c, t) => { const s = [c.series[0], c.series[2], c.series[1]], u = (((t % 1) + 1) % 1) * 3, i = Math.floor(u) % 3; return c.mix(s[i], s[(i + 1) % 3], u - Math.floor(u)); };

    function draw() {
      const c = k.colors(), th = (lat.value * PI) / 180, n = Math.round(num.value);
      const pts = []; for (let j = 0; j < n; j++) pts.push({ th, ph: (2 * PI * j) / n, col: hue(c, j / n) });
      if (poles.value) { pts.push({ th: 0, ph: 0, col: c.ink, pole: "N" }); pts.push({ th: PI, ph: 0, col: c.muted, pole: "S" }); }

      // the base sphere
      {
        const ctx = cvB.ctx, W = cvB.width, H = cvB.height, R = Math.min(W, H) * 0.36, cx = W / 2, cy = H / 2;
        const S = (w) => { const p = viewB.to(w); return [cx + p[0] * R, cy - p[1] * R, p[2]]; };
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H); ctx.setLineDash([]); ctx.lineCap = "round";
        const ring = (z, col, wd) => { const r = Math.sqrt(1 - z * z); let prev = S([r, 0, z]); for (let i = 1; i <= 72; i++) { const a = (2 * PI * i) / 72, q = S([r * Math.cos(a), r * Math.sin(a), z]); const front = prev[2] + q[2] > 0; ctx.strokeStyle = front ? col : c.alpha(col, 0.3); ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); prev = q; } };
        ring(0, c.rule2, 1);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * PI); ctx.stroke();
        ring(Math.cos(th), c.ink2, 1.2);
        for (const p of pts.slice().sort((a, b) => S(sph(a))[2] - S(sph(b))[2])) {
          const q = S(sph(p));
          ctx.fillStyle = q[2] > 0 ? p.col : c.alpha(p.col, 0.35); ctx.beginPath(); ctx.arc(q[0], q[1], p.pole ? 4.5 : 4, 0, 2 * PI); ctx.fill();
          if (p.pole) { ctx.font = TS.font(12, { italic: true }); ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = c.ink2; ctx.fillText(p.pole, q[0] + 8, q[1] - 6); }
        }
        ctx.font = TS.font(12); ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("the base, S\u00b2", 6, 4);
      }
      // the fibres
      {
        const ctx = cvF.ctx, W = cvF.width, H = cvF.height, R = Math.min(W, H) * 0.23, cx = W / 2, cy = H / 2 + 6;
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H); ctx.setLineDash([]); ctx.lineCap = "round";
        const prims = [];
        for (const p of pts) {
          const f = fibre(p.th, p.ph).map((w) => (w ? viewF.to(w) : null));
          for (let i = 0; i < NS; i++) {
            const a = f[i], b = f[i + 1];
            if (!a || !b) continue;
            const far = Math.max(Math.hypot(a[0], a[1], a[2]), Math.hypot(b[0], b[1], b[2]));
            if (far > 6) continue;
            prims.push({ z: (a[2] + b[2]) / 2, a, b, col: p.col, al: M.clamp(1.9 - far / 2.2, 0, 1), wd: p.pole ? 2 : 2.4 });
          }
        }
        prims.sort((p, q) => p.z - q.z);
        for (const s of prims) {
          const dim = M.clamp(0.55 + 0.45 * (s.z / 2 + 0.5), 0.3, 1);
          // a thin gap in the curve behind makes the crossings readable
          ctx.lineCap = "butt"; ctx.strokeStyle = c.panel; ctx.lineWidth = s.wd + 3.5; ctx.globalAlpha = s.al;
          ctx.beginPath(); ctx.moveTo(cx + s.a[0] * R, cy - s.a[1] * R); ctx.lineTo(cx + s.b[0] * R, cy - s.b[1] * R); ctx.stroke();
          ctx.lineCap = "round"; ctx.strokeStyle = s.col; ctx.lineWidth = s.wd; ctx.globalAlpha = s.al * dim;
          ctx.beginPath(); ctx.moveTo(cx + s.a[0] * R, cy - s.a[1] * R); ctx.lineTo(cx + s.b[0] * R, cy - s.b[1] * R); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.font = TS.font(12); ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("their fibres in S\u00b3, flattened into space", 6, 4);
      }
      ro.set("f", "fibres drawn:", String(pts.length));
      ro.set("t", "the fibres over the ring lie on", "a torus");
      ro.set("l", "linking number of any two fibres =", "1");
    }
    function sph(p) { return [Math.sin(p.th) * Math.cos(p.ph), Math.sin(p.th) * Math.sin(p.ph), Math.cos(p.th)]; }
    viewF.attach(k, cvF, draw);
    // dragging up and down on the base moves the ring
    k.pointer(cvB, { down: setLat, move: setLat });
    function setLat(p) { const H = cvB.height, R = Math.min(cvB.width, H) * 0.36; const y = M.clamp((H / 2 - p.y) / (R * Math.cos(viewB.pitch)), -0.98, 0.98); lat.set(Math.round(M.clamp((Math.acos(y) * 180) / PI, 12, 168))); }
    lat.on(draw); num.on(draw); poles.on(draw);
    cvB.onResize = draw; cvF.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: horizontal.js */
(function(){
/* A U(1) bundle over a circle, cut open into a square: base coordinate x across, fibre angle φ up, both periodic.
   A connection is the field of horizontal directions dφ = −a(x) dx. Its integral curves are the horizontal lifts
   of the base circle. A gauge transformation φ → φ + λ(x) reshapes the field, a → a + dλ/dx, and leaves the
   displacement after one circuit, the holonomy, as it was. */
TS.sim("horizontal", {
  title: "A connection as a field of horizontal directions",
  hint: "drag the dot up and down the fibre",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * PI;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.56), 280, 430), drag: true });
    const piTicks = [0, PI / 2, PI, (3 * PI) / 2, TAU], piFmt = (v) => ["0", "\u03c0/2", "\u03c0", "3\u03c0/2", "2\u03c0"][Math.round(v / (PI / 2))];
    const P = k.plot(cv, { x: [0, TAU], y: [0, TAU], xlabel: "x, once round the base circle", ylabel: "\u03c6, round the fibre", grid: false, xticks: piTicks, yticks: piTicks, xfmt: piFmt, yfmt: piFmt });
    const flux = k.slider(ui.controls, { label: "$\\oint a\\,\\dd x$, as a fraction of $2\\pi$", min: 0, max: 1, step: 0.01, value: opts.flux == null ? 0.3 : opts.flux, fmt: (v) => v.toFixed(2) });
    const eps = k.slider(ui.controls, { label: "size of the gauge function $\\lambda$", min: 0, max: 1.4, step: 0.02, value: opts.gauge == null ? 0 : opts.gauge, fmt: (v) => v.toFixed(2) });
    const SEC = opts.mode === "section";
    const wind = SEC ? k.slider(ui.controls, { label: "winding of the section", min: -1, max: 2, step: 1, value: opts.winding == null ? 0 : opts.winding, fmt: (v) => String(Math.round(v)).replace("-", "\u2212") }) : null;
    const ro = k.readout(ui.readout);
    const st = { phi0: opts.phi0 == null ? 4.2 : opts.phi0, x0: opts.x0 == null ? 5.2 : opts.x0 };
    // a section of the bundle, as the phase of a matter field: φ = s(x), closing up after 2π·(winding)
    const sec = (x) => 1.9 + (wind ? Math.round(wind.value) : 0) * x + 0.75 * Math.sin(x + 0.6);
    const dsec = (x) => (wind ? Math.round(wind.value) : 0) + 0.75 * Math.cos(x + 0.6);
    const wrap = (v) => ((v % TAU) + TAU) % TAU;

    function draw() {
      const c = k.colors(), F = flux.value * TAU, e = eps.value;
      const a = (x) => F / TAU + e * Math.cos(x);                 // the gauge potential a(x) = Φ/2π + λ'(x), λ = ε sin x
      const lift = (x, p0) => p0 - (F * x) / TAU - e * Math.sin(x); // φ(x) with dφ/dx = −a
      P.clear();
      const sx = P.X(1) - P.X(0), sy = P.Y(0) - P.Y(1);
      P.clip((ctx) => {
        ctx.lineCap = "round"; ctx.setLineDash([]);
        // the horizontal directions: the same at every height in a fibre, which is equivariance
        ctx.strokeStyle = c.alpha(c.ink2, 0.55); ctx.lineWidth = 1.1;
        const nx = Math.max(10, Math.round(P.rect.w / 46)), ny = Math.max(7, Math.round(P.rect.h / 40));
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const x = ((i + 0.5) / nx) * TAU, y = ((j + 0.5) / ny) * TAU, s = -a(x);
          const dx = sx, dy = -s * sy, L = Math.hypot(dx, dy), h = 9;
          ctx.beginPath(); ctx.moveTo(P.X(x) - (dx / L) * h, P.Y(y) - (dy / L) * h); ctx.lineTo(P.X(x) + (dx / L) * h, P.Y(y) + (dy / L) * h); ctx.stroke();
        }
        // horizontal lifts through other points of the same fibre: the right action carries lifts to lifts
        const curve = (p0, col, wd) => {
          ctx.strokeStyle = col; ctx.lineWidth = wd;
          for (let kk = -3; kk <= 3; kk++) {
            ctx.beginPath();
            for (let i = 0; i <= 160; i++) { const x = (i / 160) * TAU, X = P.X(x), Y = P.Y(lift(x, p0) + kk * TAU); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
            ctx.stroke();
          }
        };
        if (!SEC) {
          for (let m = 1; m < 4; m++) curve(st.phi0 + (m * TAU) / 4, c.alpha(c.series[0], 0.28), 1.3);
          curve(st.phi0, c.series[0], 2.6);
        } else {
          const x0 = st.x0, y0 = sec(x0);
          // the horizontal lift that passes through the section at x0, and the section itself
          curve(y0 + (F * x0) / TAU + e * Math.sin(x0), c.alpha(c.series[0], 0.75), 1.6);
          ctx.strokeStyle = c.series[2]; ctx.lineWidth = 2.6;
          for (let kk = -4; kk <= 4; kk++) { ctx.beginPath(); for (let i = 0; i <= 160; i++) { const x = (i / 160) * TAU, X = P.X(x), Y = P.Y(sec(x) + kk * TAU); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke(); }
          // the two directions compared at x0
          const yy = wrap(y0), X0 = P.X(x0), Y0 = P.Y(yy), h = 46;
          const dir = (slope) => { const dx = sx, dy = -slope * sy, L = Math.hypot(dx, dy); return [dx / L, dy / L]; };
          const uh = dir(-a(x0)), us = dir(dsec(x0));
          // the wedge between the two directions is the covariant derivative
          ctx.fillStyle = c.alpha(c.hi, c.dark ? 0.4 : 0.85);
          ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X0 + uh[0] * h, Y0 + uh[1] * h); ctx.lineTo(X0 + us[0] * h, Y0 + us[1] * h); ctx.closePath(); ctx.fill();
          const stroke = (u, col) => { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0 - u[0] * h, Y0 - u[1] * h); ctx.lineTo(X0 + u[0] * h, Y0 + u[1] * h); ctx.stroke(); };
          stroke(uh, c.series[0]); stroke(us, c.series[2]);
        }
      });
      P.frame();
      if (SEC) {
        const x0 = st.x0, f = (v) => v.toFixed(3).replace("-", "\u2212");
        P.dot(x0, wrap(sec(x0)), { color: c.ink, r: 5.5 });
        ro.set("s", "slope of the section, $s'(x_0)$ =", f(dsec(x0)));
        ro.set("a", "slope of the horizontal direction, $-a(x_0)$ =", f(-a(x0)));
        ro.set("d", "covariant derivative, $s' + a$ =", f(dsec(x0) + a(x0)));
        ro.set("t", "$\\oint (s' + a)\\,\\dd x$ =", f(TAU * Math.round(wind.value) + F));
        return;
      }
      // start and end of the lift, and the displacement between them
      const end = wrap(st.phi0 - F), p0 = wrap(st.phi0);
      const ctx = cv.ctx;
      ctx.save();
      const xr = P.rect.r, y0 = P.Y(p0), y1 = P.Y(end);
      if (Math.abs(F) > 1e-6 && Math.abs(F - TAU) > 1e-6) {
        ctx.strokeStyle = c.series[1]; ctx.lineWidth = 2; ctx.setLineDash([]);
        ctx.beginPath();
        if (end < p0) { ctx.moveTo(xr + 7, y0); ctx.lineTo(xr + 7, y1); }
        else { ctx.moveTo(xr + 7, y0); ctx.lineTo(xr + 7, P.rect.b); ctx.moveTo(xr + 7, P.rect.t); ctx.lineTo(xr + 7, y1); }
        ctx.stroke();
      }
      ctx.restore();
      P.dot(0, p0, { color: c.series[0], r: 6, clip: false });
      P.dot(TAU, p0, { color: c.series[0], r: 5, hollow: true, clip: false });
      P.dot(TAU, end, { color: c.series[0], r: 6, clip: false });

      const f = (v) => v.toFixed(3).replace("-", "\u2212");
      ro.set("f", "$\\oint a\\,\\dd x$ =", f(F));
      ro.set("h", "after one circuit the lift is displaced by", f(-F) + " (mod 2\u03c0)");
      ro.set("g", "holonomy $\\ee^{-\\ii\\oint a}$ =", `${f(Math.cos(F))} ${Math.sin(F) > 0 ? "\u2212" : "+"} ${Math.abs(Math.sin(F)).toFixed(3)} i`);
    }
    const move = (p) => { if (SEC) st.x0 = M.clamp(P.ix(p.x), 0.05, TAU - 0.05); else st.phi0 = wrap(M.clamp(P.iy(p.y), 0.02, TAU - 0.02)); draw(); };
    k.pointer(cv, { down: move, move });
    k.key(ui.key, SEC ? [
      { label: "horizontal directions, $\\dd\\varphi = -a(x)\\,\\dd x$", color: k.colors().ink2 },
      { label: "a section $\\varphi = s(x)$, the phase of a matter field", color: k.colors().series[2] },
      { label: "the horizontal lift through the same point", color: k.colors().series[0] },
    ] : [
      { label: "horizontal directions, $\\dd\\varphi = -a(x)\\,\\dd x$", color: k.colors().ink2 },
      { label: "the horizontal lift of the base circle through the dot", color: k.colors().series[0] },
      { label: "its displacement along the fibre", color: k.colors().series[1] },
    ]);
    flux.on(draw); eps.on(draw); if (wind) wind.on(draw);
    if (SEC) { ui.setTitle && ui.setTitle("A section against the horizontal directions"); ui.setHint && ui.setHint("drag the dot along the section"); }
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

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

/* sim: laplace.js */
(function(){
/* Laplace's method on three integrals, I(ħ) = ∫ exp(−f(x)/ħ) dx, each with its minimum at c, f(c) = 0 after a shift, f''(c) = 1.
   Left: the integrand against the Gaussian exp(−(x−c)²/2ħ) that replaces it.
   Right: the exact integral divided by the leading term √(2πħ), as a function of ħ, with the straight line 1 + a₁ħ. */
TS.sim("laplace", {
  title: "Laplace's method",
  hint: "lower ħ; change the integral",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const EX = {
      stirling: { label: "f = x \u2212 ln x   (Stirling)", f: (x) => x - Math.log(x) - 1, c: 1, lo: 1e-9, hi: Infinity, view: [0, 4.2], a1: 1 / 12, a1s: "1/12",
        exact: (h) => { const s = 1 / h; return Math.exp(M.lgamma(s + 1) + s - s * Math.log(s) - 0.5 * Math.log(2 * PI * s)); } },
      quartic: { label: "f = (x\u00b2 + x\u2074)/2", f: (x) => (x * x + x * x * x * x) / 2, c: 0, lo: -Infinity, hi: Infinity, view: [-2.4, 2.4], a1: -1.5, a1s: "\u22123/2" },
      bessel: { label: "f = 1 \u2212 cos x on (\u2212\u03c0, \u03c0)   (Bessel)", f: (x) => 1 - Math.cos(x), c: 0, lo: -PI, hi: PI, view: [-PI, PI], a1: 1 / 8, a1s: "1/8" },
    };
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.72), 230, 350);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [0, 4.2], y: [0, 1.08], xlabel: "x", ylabel: "weight of x", grid: false });
    const pR = k.plot(cvR, { x: [0, 1], y: [0.5, 1.2], xlabel: "\u0127", ylabel: "exact \u00f7 leading term" });
    const sel = k.select(ui.controls, { label: "integral", options: Object.keys(EX).map((v) => ({ value: v, label: EX[v].label })), value: opts.f || "stirling" });
    const hb = k.slider(ui.controls, { label: "\u0127", min: 0.01, max: 1, value: opts.hbar || 0.25, log: true, fmt: (v) => v.toFixed(3) });
    const ro = k.readout(ui.readout);

    // exact integral over the domain divided by sqrt(2πħ); the integrand is negligible beyond a few widths
    const cache = new Map();
    function ratio(key, h) {
      const E = EX[key];
      if (E.exact) return E.exact(h);
      const id = key + h.toFixed(5);
      if (cache.has(id)) return cache.get(id);
      const L = 9 * Math.sqrt(h) + 2 * h, a = Math.max(E.lo, E.c - L), b = Math.min(E.hi, E.c + L);
      const v = M.simpson((x) => Math.exp(-E.f(x) / h), a, b, 1200) / Math.sqrt(2 * PI * h);
      cache.set(id, v);
      return v;
    }
    const num = (v, d = 4) => v.toFixed(d).replace("-", "\u2212");

    function draw() {
      const c = k.colors(), key = sel.value, E = EX[key], h = hb.value;
      // left: the integrand and its Gaussian
      pL.set({ x: E.view }).clear().frame();
      const xs = M.linspace(E.view[0], E.view[1], 420).filter((x) => x > E.lo && x < E.hi);
      const w = xs.map((x) => Math.exp(-E.f(x) / h)), g = xs.map((x) => Math.exp(-(x - E.c) * (x - E.c) / (2 * h)));
      pL.area(xs, w, { color: c.series[0], alpha: 0.13 });
      pL.line(xs, g, { color: c.ink2, width: 1.6, dash: [5, 4] });
      pL.line(xs, w, { color: c.series[0], width: 2.2 });
      pL.vline(E.c, { color: c.rule2 });
      pL.text(E.c, 1.08, "c", { italic: true, dx: 6, dy: 11, color: c.ink });
      // the width of the Gaussian, √ħ on either side of c
      pL.clip((ctx) => { const y = pL.Y(Math.exp(-0.5)); ctx.strokeStyle = c.ink; ctx.lineWidth = 1.2; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(pL.X(E.c - Math.sqrt(h)), y); ctx.lineTo(pL.X(E.c + Math.sqrt(h)), y); ctx.stroke(); });
      pL.text(E.c + Math.sqrt(h), Math.exp(-0.5), "2\u221a\u0127", { dx: 7, color: c.ink, size: 12 });

      // right: how good the leading term is, for every ħ
      const hs = M.linspace(0.006, 1, 90), rs = hs.map((x) => ratio(key, x));
      const lo = Math.min(1, ...rs, 1 + E.a1), hi = Math.max(1, ...rs, 1 + E.a1), pad = (hi - lo) * 0.12 + 0.01;
      pR.set({ y: [lo - pad, hi + pad] }).clear().frame();
      pR.hline(1, { color: c.ink2, width: 1.2 });
      pR.line([0, 1], [1, 1 + E.a1], { color: c.series[1], width: 2, dash: [6, 5] });
      pR.line([0].concat(hs), [1].concat(rs), { color: c.ink, width: 2.4 });
      pR.vline(h, { color: c.flow, width: 1.5 });
      const r = ratio(key, h);
      pR.dot(h, r, { color: c.ink, r: 4.5 });

      k.key(ui.key, [
        { label: "$\\ee^{-(f(x)-f(c))/\\hbar}$", color: c.series[0] },
        { label: "the Gaussian $\\ee^{-(x-c)^2/2\\hbar}$", color: c.ink2, dash: true },
        { label: "exact integral over $\\sqrt{2\\pi\\hbar}\\,\\ee^{-f(c)/\\hbar}$", color: c.ink },
        { label: "$1+a_1\\hbar$", color: c.series[1], dash: true },
      ]);
      ro.set("r", "exact \u00f7 leading term =", num(r, 5));
      ro.set("a1", "first correction a_1 =", E.a1s);
      ro.set("a", "1 + a_1\u0127 =", num(1 + E.a1 * h, 5));
      ro.set("d", "what the two terms still miss =", num(r - 1 - E.a1 * h, 5));
    }
    k.hover(cvR, pR, (x) => {
      if (x <= 0.004 || x > 1) return [];
      const c = k.colors(), E = EX[sel.value];
      return [{ label: `exact \u00f7 leading, \u0127=${x.toFixed(3)}`, value: num(ratio(sel.value, x), 5), color: c.ink }, { label: "1 + a_1\u0127", value: num(1 + E.a1 * x, 5), color: c.series[1] }];
    });
    sel.on(draw); hb.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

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

/* sim: legendre.js */
(function(){
/* The Legendre transform in zero dimensions.
   Z(J) = ∫ dφ/√(2πħ) exp(−(S(φ) − Jφ)/ħ),  S(φ) = ½m²φ² + λφ⁴/4!.
   W(J) = ħ log Z(J),  φ_cl = W′(J) = ⟨φ⟩_J,  Γ(φ_cl) = Jφ_cl − W(J).
   The measure dφ/√(2πħ) is chosen so that a Gaussian S gives Γ = S + (ħ/2) log S″ exactly, with no
   additive constant. Every J gives one exact point (φ_cl, Γ) by numerical integration (the
   trapezoid rule, which converges geometrically for these smooth, fast-decaying integrands), so Γ
   is drawn parametrically and never by inverting anything approximately. */
TS.sim("legendre", {
  title: "From W(J) to Γ(φ) by a Legendre transform",
  hint: "move J or drag a plot; lower ħ; make m² negative",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.78), 240, 380);
    const cvW = k.canvas(left, { height: HT, drag: true }), cvG = k.canvas(right, { height: HT, drag: true });
    const PW = k.plot(cvW, { x: [-1, 1], y: [0, 1], xlabel: "source J", ylabel: "W(J) = ħ log Z(J)" });
    const PG = k.plot(cvG, { x: [-1, 1], y: [0, 1], xlabel: "field φ", ylabel: "Γ(φ) and S(φ)" });

    const A = 5;                                   // J = Jmax·sinh(A s)/sinh(A): fine steps near J = 0
    let st = null, J = 0;
    const sJ = k.slider(ui.controls, { label: "source $J$", min: -1, max: 1, step: 0.001, value: 0.3, fmt: (s) => TS.fmt(Jof(s), 3), id: "J" });
    const sH = k.slider(ui.controls, { label: "$\\hbar$", min: 0.02, max: 2, log: true, value: opts.hbar || 0.5, fmt: (v) => v.toPrecision(3), id: "hbar" });
    const sL = k.slider(ui.controls, { label: "$\\lambda$", min: 0.2, max: 4, step: 0.05, value: opts.lambda || 1, fmt: (v) => v.toFixed(2), id: "lambda" });
    const sM = k.slider(ui.controls, { label: "$m^2$", min: -1.5, max: 1.5, step: 0.05, value: opts.m2 == null ? 1 : opts.m2, fmt: (v) => v.toFixed(2), id: "m2" });
    const ro = k.readout(ui.readout);

    function Jof(s) { return st ? (st.Jmax * Math.sinh(A * s)) / Math.sinh(A) : 0; }
    function sOf(j) { return st ? M.clamp(Math.asinh((j * Math.sinh(A)) / st.Jmax) / A, -1, 1) : 0; }

    function compute() {
      const hb = sH.value, lam = sL.value, m2 = sM.value;
      const S = (p) => 0.5 * m2 * p * p + (lam * p * p * p * p) / 24;
      const S1 = (p) => m2 * p + (lam * p * p * p) / 6;
      const S2 = (p) => m2 + (lam * p * p) / 2;
      const v = m2 < 0 ? Math.sqrt((-6 * m2) / lam) : 0;          // classical minima ±v
      const phiW = m2 < 0 ? Math.max(1.55 * v, 2.2) : 2.6;
      const Jmax = S1(phiW);
      // integration grid: wide enough that the integrand is below e^-40 of its peak at the edges,
      // fine enough to resolve the narrowest peak (width √(ħ/S″)) with several points
      let fmin = Infinity, pstar = 0; for (let i = 0; i <= 400; i++) { const p = (i / 400) * phiW * 1.4, f = S(p) - Jmax * p; if (f < fmin) { fmin = f; pstar = p; } }
      let R = Math.max(phiW, pstar); while (S(R) - Jmax * R < fmin + 40 * hb && R < 60) R += 0.02 * phiW;
      const curv = Math.max(S2(phiW * 1.1), Math.abs(m2), 0.05);
      const h0 = Math.min(Math.sqrt(hb / curv) / 3, R / 400);
      const N = Math.min(12000, Math.max(800, Math.ceil((2 * R) / h0)));
      const h = (2 * R) / N;
      const xs = new Float64Array(N + 1), Sg = new Float64Array(N + 1), ex = new Float64Array(N + 1);
      for (let i = 0; i <= N; i++) { xs[i] = -R + i * h; Sg[i] = S(xs[i]); }
      const norm = Math.log(h / Math.sqrt(2 * Math.PI * hb));
      function stats(j) {
        let emax = -Infinity, imax = 0;
        for (let i = 0; i <= N; i++) { const e = (j * xs[i] - Sg[i]) / hb; ex[i] = e; if (e > emax) { emax = e; imax = i; } }
        const ref = xs[imax];
        let z = 0, s1 = 0, s2 = 0;
        for (let i = 0; i <= N; i++) { const d = ex[i] - emax; if (d < -700) continue; const w = Math.exp(d), u = xs[i] - ref; z += w; s1 += w * u; s2 += w * u * u; }
        const m1 = s1 / z;
        return { J: j, W: hb * (emax + Math.log(z) + norm), phi: ref + m1, W2: (s2 / z - m1 * m1) / hb };
      }
      // J ≥ 0, refined wherever φ_cl moves fast (the jump across the flat region when m² < 0)
      let pts = []; const K0 = 96;
      for (let i = 0; i <= K0; i++) pts.push(stats((Jmax * i) / K0));
      const dphi = phiW / 170;
      for (let pass = 0; pass < 14 && pts.length < 1600; pass++) {
        const out = [pts[0]]; let added = 0;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          if (Math.abs(b.phi - a.phi) > dphi && b.J - a.J > 1e-9) { out.push(stats((a.J + b.J) / 2)); added++; }
          out.push(b);
        }
        pts = out;
        if (!added) break;
      }
      const all = [];
      for (let i = pts.length - 1; i >= 1; i--) all.push({ J: -pts[i].J, W: pts[i].W, phi: -pts[i].phi, W2: pts[i].W2 });
      for (const p of pts) all.push(p);
      for (const p of all) p.G = p.J * p.phi - p.W;
      // classical W₀(J) = max_φ (Jφ − S): parametrised by φ ≥ v, where S is convex
      const cl = [];
      for (let i = 0; i <= 240; i++) { const p = v + ((phiW * 1.08 - v) * i) / 240, j = S1(p); if (j > Jmax * 1.02) break; cl.push([j, j * p - S(p)]); }
      const W0 = [...cl.slice(1).reverse().map(([j, w]) => [-j, w]), ...cl];
      st = { hb, lam, m2, S, S1, S2, v, phiW, Jmax, all, W0, stats };
      J = M.clamp(J, -Jmax, Jmax);
      sJ.set(sOf(J), true);
    }

    // exact Γ at φ by interpolation in the dense parametric samples (for hover and dragging)
    function atPhi(p) {
      const a = st.all;
      let lo = 0, hi = a.length - 1;
      if (p <= a[0].phi) return a[0]; if (p >= a[hi].phi) return a[hi];
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid].phi < p) lo = mid; else hi = mid; }
      const t = (p - a[lo].phi) / (a[hi].phi - a[lo].phi || 1);
      return { J: a[lo].J + t * (a[hi].J - a[lo].J), G: a[lo].G + t * (a[hi].G - a[lo].G), phi: p };
    }
    function atJ(j) {
      const a = st.all;
      let lo = 0, hi = a.length - 1;
      if (j <= a[0].J) return a[0]; if (j >= a[hi].J) return a[hi];
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid].J < j) lo = mid; else hi = mid; }
      const t = (j - a[lo].J) / (a[hi].J - a[lo].J || 1);
      return { W: a[lo].W + t * (a[hi].W - a[lo].W), phi: a[lo].phi + t * (a[hi].phi - a[lo].phi) };
    }
    const oneLoop = (p) => { const s2 = st.S2(p); return s2 > 0 ? st.S(p) + 0.5 * st.hb * Math.log(s2) : NaN; };
    const hull = (p) => (Math.abs(p) < st.v ? st.S(st.v) : st.S(p));

    function draw() {
      if (!st) return;
      const c = k.colors(), { all, W0, phiW, Jmax, S, hb, m2, v } = st;
      const here = st.stats(J), phi = here.phi, G = J * phi - here.W;
      // ---- left: W(J) ----
      let wlo = Infinity, whi = -Infinity;
      for (const p of all) { wlo = Math.min(wlo, p.W); whi = Math.max(whi, p.W); }
      for (const [, w] of W0) { wlo = Math.min(wlo, w); whi = Math.max(whi, w); }
      // show the tangent's intercept −Γ when that costs at most half the plot again
      const showG = -G >= wlo - 0.5 * (whi - wlo) && -G <= whi + 0.5 * (whi - wlo);
      if (showG) { wlo = Math.min(wlo, -G); whi = Math.max(whi, -G); }
      const wpad = 0.08 * (whi - wlo || 1);
      PW.set({ x: [-Jmax, Jmax], y: [wlo - wpad, whi + wpad] }).clear().frame();
      PW.hline(0, { color: c.rule }); PW.vline(0, { color: c.rule });
      PW.line(W0.map((q) => q[0]), W0.map((q) => q[1]), { color: c.ink2, width: 1.6, dash: [5, 4] });
      PW.line(all.map((p) => p.J), all.map((p) => p.W), { color: c.series[0], width: 2.5 });
      PW.fn((x) => here.W + phi * (x - J), { color: c.flow, width: 1.6 });
      if (showG) { PW.dot(0, -G, { color: c.flow, r: 3.5, hollow: true }); PW.text(0, -G, "−Γ(φ)", { dx: 8, dy: 10, color: c.flow, size: 11 }); }
      PW.dot(J, here.W, { color: c.flow, r: 4.5 });
      PW.text(J, here.W, `slope φ = ${phi.toFixed(3)}`, { dx: J > 0 ? -10 : 10, dy: -16, align: J > 0 ? "right" : "left", color: c.ink2, size: 11 });
      // ---- right: Γ(φ) against S and the one-loop formula ----
      let glo = Infinity, ghi = -Infinity;
      for (const p of all) if (Math.abs(p.phi) <= phiW) { glo = Math.min(glo, p.G); ghi = Math.max(ghi, p.G); }
      for (let i = 0; i <= 120; i++) { const p = -phiW + (2 * phiW * i) / 120; glo = Math.min(glo, S(p)); ghi = Math.max(ghi, S(p)); const o = oneLoop(p); if (Number.isFinite(o)) glo = Math.min(glo, o); }
      const showW = -here.W >= glo - 0.5 * (ghi - glo) && -here.W <= ghi + 0.5 * (ghi - glo);
      if (showW) { glo = Math.min(glo, -here.W); ghi = Math.max(ghi, -here.W); }
      const gpad = 0.08 * (ghi - glo || 1);
      PG.set({ x: [-phiW, phiW], y: [glo - gpad, ghi + gpad * 0.6] }).clear().frame();
      PG.vline(0, { color: c.rule });
      if (m2 < 0) { PG.band(-v, v, { color: c.flow, alpha: 0.06 }); PG.fn(hull, { color: c.muted, width: 1.6, dash: [2, 4] }); }
      PG.fn(S, { color: c.ink2, width: 1.6, dash: [5, 4] });
      PG.fn(oneLoop, { color: c.series[1], width: 2 });
      PG.line(all.map((p) => p.phi), all.map((p) => p.G), { color: c.series[0], width: 2.5 });
      PG.fn((x) => G + J * (x - phi), { color: c.flow, width: 1.6 });
      if (showW) { PG.dot(0, -here.W, { color: c.flow, r: 3.5, hollow: true }); PG.text(0, -here.W, "−W(J)", { dx: 8, dy: 11, color: c.flow, size: 11 }); }
      PG.dot(phi, G, { color: c.flow, r: 4.5 });
      k.key(ui.key, [
        { label: "exact $W(J)$ and $\\Gamma(\\varphi)$", color: c.series[0] },
        { label: "classical: $\\max_\\varphi(J\\varphi-S)$ and $S(\\varphi)$", color: c.ink2, dash: true },
        { label: "one loop $S+\\tfrac{\\hbar}{2}\\log S''$", color: c.series[1] },
        ...(m2 < 0 ? [{ label: "convex hull of $S$", color: c.muted, dash: true }] : []),
        { label: "tangent at the chosen $J$", color: c.flow },
      ]);
      ro.set("J", "$J$ =", TS.fmt(J, 4));
      ro.set("phi", "$\\varphi_{cl}=W'(J)$ =", phi.toFixed(4));
      ro.set("W", "$W(J)$ =", here.W.toFixed(4));
      ro.set("G", "$\\Gamma(\\varphi_{cl})=J\\varphi_{cl}-W$ =", G.toFixed(4));
      ro.set("S", "$S(\\varphi_{cl})$ =", S(phi).toFixed(4));
      const o = oneLoop(phi);
      ro.set("one", "one loop =", Number.isFinite(o) ? o.toFixed(4) : "undefined (S″ < 0)");
      ro.set("curv", "$\\Gamma''=1/W''$ =", TS.fmt(1 / here.W2, 3));
    }

    let pending = 0;
    const recompute = () => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; compute(); draw(); }); };
    k.defer(() => pending && cancelAnimationFrame(pending));
    sJ.on((s) => { J = Jof(s); draw(); });
    sH.on(recompute); sL.on(recompute); sM.on(recompute);
    const setJ = (j) => { J = M.clamp(j, -st.Jmax, st.Jmax); sJ.set(sOf(J), true); draw(); };
    k.pointer(cvW, { down: (p) => setJ(PW.ix(p.x)), move: (p) => setJ(PW.ix(p.x)) });
    k.pointer(cvG, { down: (p) => setJ(atPhi(PG.ix(p.x)).J), move: (p) => setJ(atPhi(PG.ix(p.x)).J) });
    k.hover(cvW, PW, (x) => { if (!st) return []; const c = k.colors(), q = atJ(x); return [{ label: `W at J = ${x.toFixed(3)}`, value: q.W.toFixed(4), color: c.series[0] }, { label: "slope φ_cl", value: q.phi.toFixed(4), color: c.ink2 }]; });
    k.hover(cvG, PG, (x) => {
      if (!st) return [];
      const c = k.colors(), q = atPhi(x), o = oneLoop(x);
      const rows = [{ label: `Γ at φ = ${x.toFixed(3)}`, value: q.G.toFixed(4), color: c.series[0] }, { label: "S", value: st.S(x).toFixed(4), color: c.ink2 }];
      if (Number.isFinite(o)) rows.push({ label: "one loop", value: o.toFixed(4), color: c.series[1] });
      rows.push({ label: "J = Γ′(φ)", value: TS.fmt(q.J, 3), color: c.flow });
      return rows;
    });
    cvW.onResize = draw; cvG.onResize = draw;
    k.onTheme(draw);
    compute();
    J = opts.J != null ? M.clamp(+opts.J, -st.Jmax, st.Jmax) : 0.25 * st.Jmax;
    sJ.set(sOf(J), true);
    draw();
  },
});

})();

/* sim: loop-expansion.js */
(function(){
/* The loop expansion is an expansion in ħ.
   Zero-dimensional φ⁴ with m² > 0, Z(J) = ∫ dφ/√(2πħ) exp(−(S − Jφ)/ħ), W = ħ log Z, Γ = Jφ − W.
   Γ is computed exactly (numerical integration; Newton's method finds the J with ⟨φ⟩_J = φ₀) and
   compared with its loop expansion
       tree      Γ₀ = S
       one loop  + (ħ/2) log S″                                  (the Gaussian determinant)
       two loops + ħ² [ S⁗/(8 S″²) − S‴²/(12 S″³) ]            (figure-eight and theta graphs)
   Right panel: |Γ − truncation| at φ₀ against ħ on log–log axes; the slopes are 1, 2, 3. */
TS.sim("loop-expansion", {
  title: "Each loop costs one power of ħ",
  hint: "move ħ and φ₀; read the slopes on the right",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.74), 240, 360);
    const cvL = k.canvas(left, { height: HT }), cvR = k.canvas(right, { height: HT });
    const PL = k.plot(cvL, { x: [-2.5, 2.5], y: [-0.1, 0.5], xlabel: "field φ", ylabel: "quantum part Γ(φ) − S(φ)" });
    const PR = k.plot(cvR, { x: [0.01, 1], y: [1e-10, 1], xlog: true, ylog: true, xlabel: "ħ", ylabel: "error at φ₀ (log scale)" });

    const sH = k.slider(ui.controls, { label: "$\\hbar$", min: 0.01, max: 1, log: true, value: opts.hbar || 0.3, fmt: (v) => v.toPrecision(3), id: "hbar" });
    const sP = k.slider(ui.controls, { label: "$\\varphi_0$", min: 0, max: 2.5, step: 0.01, value: opts.phi0 == null ? 1 : opts.phi0, fmt: (v) => v.toFixed(2), id: "phi0" });
    const sL = k.slider(ui.controls, { label: "$\\lambda$", min: 0.2, max: 3, step: 0.05, value: opts.lambda || 1, fmt: (v) => v.toFixed(2), id: "lambda" });
    const sM = k.slider(ui.controls, { label: "$m^2$", min: 0.25, max: 2, step: 0.05, value: opts.m2 || 1, fmt: (v) => v.toFixed(2), id: "m2" });
    const ro = k.readout(ui.readout);
    const PHIW = 2.5;

    function theory(m2, lam) {
      const S = (p) => 0.5 * m2 * p * p + (lam * p * p * p * p) / 24;
      const S1 = (p) => m2 * p + (lam * p * p * p) / 6;
      const S2 = (p) => m2 + (lam * p * p) / 2;
      const one = (p, hb) => 0.5 * hb * Math.log(S2(p));
      const two = (p, hb) => { const g = 1 / S2(p), s3 = lam * p; return hb * hb * ((lam * g * g) / 8 - (s3 * s3 * g * g * g) / 12); };
      // exact moments of exp((Jφ − S)/ħ)/√(2πħ) on a grid that resolves the peak and reaches e^-40 in the tails
      const Jtop = S1(PHIW * 1.15);
      const grids = new Map();
      function grid(hb) {
        if (grids.has(hb)) return grids.get(hb);
        // start beyond the furthest peak (the minimiser of S − Jφ at the largest J), then go out until e^-40
        let fmin = Infinity, pstar = 0; for (let i = 0; i <= 400; i++) { const p = (i / 400) * PHIW * 1.6, f = S(p) - Jtop * p; if (f < fmin) { fmin = f; pstar = p; } }
        let R = Math.max(PHIW, pstar); while (S(R) - Jtop * R < fmin + 40 * hb && R < 60) R += 0.05;
        const h0 = Math.min(Math.sqrt(hb / S2(PHIW * 1.2)) / 3, R / 300);
        const N = Math.min(12000, Math.max(600, Math.ceil((2 * R) / h0)));
        const h = (2 * R) / N, xs = new Float64Array(N + 1), Sg = new Float64Array(N + 1);
        for (let i = 0; i <= N; i++) { xs[i] = -R + i * h; Sg[i] = S(xs[i]); }
        const g = { xs, Sg, N, norm: Math.log(h / Math.sqrt(2 * Math.PI * hb)), ex: new Float64Array(N + 1) };
        grids.set(hb, g);
        return g;
      }
      function stats(j, hb) {
        const { xs, Sg, N, norm, ex } = grid(hb);
        let emax = -Infinity, imax = 0;
        for (let i = 0; i <= N; i++) { const e = (j * xs[i] - Sg[i]) / hb; ex[i] = e; if (e > emax) { emax = e; imax = i; } }
        const ref = xs[imax];
        let z = 0, s1 = 0, s2 = 0;
        for (let i = 0; i <= N; i++) { const d = ex[i] - emax; if (d < -700) continue; const w = Math.exp(d), u = xs[i] - ref; z += w; s1 += w * u; s2 += w * u * u; }
        const m1 = s1 / z;
        return { W: hb * (emax + Math.log(z) + norm), phi: ref + m1, W2: (s2 / z - m1 * m1) / hb };
      }
      // Γ(φ₀) exactly: Newton's method on ⟨φ⟩_J = φ₀ (dφ/dJ = W″ > 0)
      function gammaAt(p0, hb) {
        let J = S1(p0), q = null;
        for (let it = 0; it < 40; it++) {
          q = stats(J, hb);
          const dJ = (p0 - q.phi) / q.W2;
          J += dJ;
          if (Math.abs(p0 - q.phi) < 1e-14 * Math.max(1, Math.abs(p0))) break;
        }
        q = stats(J, hb);
        return J * p0 - q.W;          // Γ(φ₀) = Jφ₀ − W(J); any residual in ⟨φ⟩ enters only at second order
      }
      return { S, S1, S2, one, two, stats, gammaAt };
    }

    let T = null, curve = null, errs = null;
    const HS = []; for (let i = 0; i <= 30; i++) HS.push(Math.pow(10, -2 + (2 * i) / 30));
    function computeTheory() { T = theory(sM.value, sL.value); computeErrors(); computeCurve(); }
    function computeErrors() {
      const p0 = sP.value;
      errs = HS.map((hb) => {
        const g = T.gammaAt(p0, hb), s = T.S(p0), o = T.one(p0, hb), t = T.two(p0, hb);
        return [hb, Math.abs(g - s), Math.abs(g - s - o), Math.abs(g - s - o - t), g];
      });
    }
    function computeCurve() {
      const hb = sH.value, Jtop = T.S1(PHIW * 1.03), pts = [];
      for (let i = 0; i <= 140; i++) { const j = Jtop * Math.pow(i / 140, 1.3), q = T.stats(j, hb); pts.push([q.phi, j * q.phi - q.W - T.S(q.phi)]); }
      curve = [...pts.slice(1).reverse().map(([p, g]) => [-p, g]), ...pts];
    }
    const slope = (col) => { const a = errs[0], b = errs[3]; return Math.log(b[col] / a[col]) / Math.log(b[0] / a[0]); };

    function draw() {
      if (!T) return;
      const c = k.colors(), hb = sH.value, p0 = sP.value;
      // ---- left: Γ − S and its loop expansion ----
      let lo = 0, hi = 0;
      for (const [p, g] of curve) if (Math.abs(p) <= PHIW) { lo = Math.min(lo, g); hi = Math.max(hi, g); }
      for (let i = 0; i <= 100; i++) { const p = -PHIW + (2 * PHIW * i) / 100, a = T.one(p, hb), b = a + T.two(p, hb); lo = Math.min(lo, a, b); hi = Math.max(hi, a, b); }
      const pad = 0.12 * (hi - lo || 1);
      PL.set({ y: [lo - pad, hi + pad] }).clear().frame();
      PL.hline(0, { color: c.ink2, width: 1.6, dash: [5, 4] });
      PL.vline(p0, { color: c.flow, width: 1.5 });
      PL.fn((p) => T.one(p, hb), { color: c.series[1], width: 2 });
      PL.fn((p) => T.one(p, hb) + T.two(p, hb), { color: c.series[2], width: 2, dash: [7, 4] });
      PL.line(curve.map((q) => q[0]), curve.map((q) => q[1]), { color: c.series[0], width: 2.5 });
      const gHere = T.gammaAt(p0, hb);
      PL.dot(p0, gHere - T.S(p0), { color: c.series[0], r: 4.5 });
      // ---- right: errors against ħ ----
      let emin = Infinity, emax = 0;
      for (const e of errs) for (let j = 1; j <= 3; j++) if (e[j] > 0) { emin = Math.min(emin, e[j]); emax = Math.max(emax, e[j]); }
      const yl = Math.pow(10, Math.floor(Math.log10(Math.max(emin, 1e-15))) - 0.3), yh = Math.pow(10, Math.ceil(Math.log10(emax)) + 0.2);
      PR.set({ y: [yl, yh] }).clear().frame();
      PR.vline(hb, { color: c.flow, width: 1.5 });
      const cols = [c.ink2, c.series[1], c.series[2]];
      for (let j = 1; j <= 3; j++) {
        PR.line(errs.map((e) => e[0]), errs.map((e) => Math.max(e[j], 1e-300)), { color: cols[j - 1], width: 2, dash: j === 1 ? [5, 4] : null });
        const s = slope(j);
        PR.text(errs[0][0], errs[0][j], `slope ${s.toFixed(2)}`, { dx: 6, dy: j === 1 ? -11 : 11, color: c.ink2, size: 11 });
      }
      const g = gHere, s0 = T.S(p0), o = T.one(p0, hb), t = T.two(p0, hb);
      const eNow = [Math.abs(g - s0), Math.abs(g - s0 - o), Math.abs(g - s0 - o - t)];
      eNow.forEach((e, j) => PR.dot(hb, Math.max(e, 1e-300), { color: cols[j], r: 4 }));
      k.key(ui.key, [
        { label: "exact", color: c.series[0] },
        { label: "tree: $\\Gamma\\approx S$", color: c.ink2, dash: true },
        { label: "one loop: $+\\tfrac{\\hbar}{2}\\log S''$", color: c.series[1] },
        { label: "two loops: $+\\hbar^2\\big[\\tfrac{S''''}{8S''^2}-\\tfrac{S'''^2}{12S''^3}\\big]$", color: c.series[2], dash: true },
      ]);
      ro.set("g", "$\\Gamma(\\varphi_0)-S(\\varphi_0)$ exact =", TS.fmt(g - s0, 6));
      ro.set("o", "one loop =", TS.fmt(o, 6));
      ro.set("t", "two loops =", TS.fmt(o + t, 6));
      ro.set("e", "errors: tree, one, two loops =", eNow.map((e) => TS.fmt(e, 2)).join(",  "));
      ro.set("s", "slopes at small ħ =", [1, 2, 3].map((j) => slope(j).toFixed(2)).join(",  "));
    }
    let pending = 0;
    const later = (fn) => { if (pending) cancelAnimationFrame(pending); pending = requestAnimationFrame(() => { pending = 0; fn(); draw(); }); };
    k.defer(() => pending && cancelAnimationFrame(pending));
    sH.on(() => later(computeCurve));
    sP.on(() => later(computeErrors));
    sL.on(() => later(computeTheory));
    sM.on(() => later(computeTheory));
    k.hover(cvL, PL, (x) => {
      const c = k.colors(), hb = sH.value;
      let best = curve[0]; for (const q of curve) if (Math.abs(q[0] - x) < Math.abs(best[0] - x)) best = q;
      return [{ label: `exact at φ = ${x.toFixed(2)}`, value: TS.fmt(best[1], 4), color: c.series[0] }, { label: "one loop", value: TS.fmt(T.one(x, hb), 4), color: c.series[1] }, { label: "two loops", value: TS.fmt(T.one(x, hb) + T.two(x, hb), 4), color: c.series[2] }];
    });
    k.hover(cvR, PR, (x) => {
      const c = k.colors();
      let best = errs[0]; for (const e of errs) if (Math.abs(Math.log(e[0] / x)) < Math.abs(Math.log(best[0] / x))) best = e;
      return [{ label: `tree error, ħ = ${best[0].toPrecision(2)}`, value: TS.fmt(best[1], 3), color: c.ink2 }, { label: "one-loop error", value: TS.fmt(best[2], 3), color: c.series[1] }, { label: "two-loop error", value: TS.fmt(best[3], 3), color: c.series[2] }];
    });
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    computeTheory();
    draw();
  },
});

})();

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

/* sim: open-sets.js */
(function(){
/* The eight subsets of a three-point set. The reader declares some of them open, and the figure checks the
   three axioms of a topology, reporting the first failure. There are 29 topologies on three points. */
TS.sim("open-sets", {
  title: "Which collections of subsets are topologies?",
  hint: "click a subset to declare it open, or not",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => (w < 520 ? 228 : 214) });
    const NAMES = ["a", "b", "c"];
    const name = (m) => (m === 0 ? "\u2205" : "{" + NAMES.filter((_, i) => m & (1 << i)).join(", ") + "}");
    const ORDER = [0, 1, 2, 4, 3, 5, 6, 7];
    const PRESETS = {
      chaotic: { label: "the chaotic topology: \u2205 and the whole set", sets: [0, 7] },
      discrete: { label: "the discrete topology: every subset", sets: [0, 1, 2, 3, 4, 5, 6, 7] },
      chain: { label: "\u2205, {a}, {a, b}, {a, b, c}", sets: [0, 1, 3, 7] },
      bad: { label: "\u2205, {a}, {b}, {a, b, c}", sets: [0, 1, 2, 7] },
      bad2: { label: "\u2205, {a, b}, {b, c}, {a, b, c}", sets: [0, 3, 6, 7] },
    };
    const sel = k.select(ui.controls, { label: "start from", options: Object.keys(PRESETS).map((v) => ({ value: v, label: PRESETS[v].label })), value: PRESETS[opts.start] ? opts.start : "bad" });
    const ro = k.readout(ui.readout);
    let open = new Set(PRESETS[sel.value].sets);
    let cells = [];

    function verdict() {
      if (!open.has(0)) return { ok: false, why: "the empty set is not in the collection" };
      if (!open.has(7)) return { ok: false, why: "the whole set {a, b, c} is not in the collection" };
      for (const u of open) for (const v of open) {
        if (!open.has(u & v)) return { ok: false, why: `${name(u)} \u2229 ${name(v)} = ${name(u & v)} is not in the collection` };
        if (!open.has(u | v)) return { ok: false, why: `${name(u)} \u222a ${name(v)} = ${name(u | v)} is not in the collection` };
      }
      return { ok: true };
    }
    // two points can be separated if they have disjoint open neighbourhoods
    const hausdorff = () => { for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { let sep = false; for (const u of open) for (const v of open) if ((u & (1 << i)) && (v & (1 << j)) && !(u & v)) sep = true; if (!sep) return false; } return true; };
    // connected: no subset other than ∅ and the whole set is both open and closed
    const connected = () => { for (const u of open) if (u !== 0 && u !== 7 && open.has(7 & ~u)) return false; return true; };

    function draw() {
      const c = k.colors(), ctx = cv.ctx, W = cv.width, H = cv.height;
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      const cw = W / 4, ch = H / 2;
      cells = [];
      ORDER.forEach((m, idx) => {
        const col = idx % 4, row = Math.floor(idx / 4), x = col * cw, y = row * ch, cx = x + cw / 2, cy = y + ch / 2 - 8;
        const on = open.has(m), gap = Math.min(26, cw / 4.4), r = Math.min(7, gap / 3.2);
        cells.push({ m, x, y, w: cw, h: ch });
        // an open set is marked with the highlighter; the outline shows what can be clicked
        const bw = gap * 2 + r * 2 + 22, bh = r * 2 + 26;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 8); else ctx.rect(cx - bw / 2, cy - bh / 2, bw, bh);
        if (on) { ctx.fillStyle = c.alpha(c.hi, c.dark ? 0.32 : 0.9); ctx.fill(); }
        ctx.strokeStyle = on ? c.ink : c.rule2; ctx.lineWidth = on ? 1.5 : 1; ctx.setLineDash(on ? [] : [3, 3]); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 3; i++) {
          const px = cx + (i - 1) * gap, inSet = m & (1 << i);
          ctx.beginPath(); ctx.arc(px, cy, r, 0, 2 * Math.PI);
          if (inSet) { ctx.fillStyle = c.ink; ctx.fill(); } else { ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2; ctx.stroke(); }
        }
        ctx.font = TS.font(13); ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = on ? c.ink : c.muted;
        ctx.fillText(name(m), cx, cy + bh / 2 + 7);
      });
      const v = verdict();
      ro.set("n", "declared open:", String(open.size) + " of 8 subsets");
      ro.set("v", "a topology?", v.ok ? "yes, one of the 29 on three points" : "no: " + v.why);
      if (v.ok) { ro.set("h", "Hausdorff:", hausdorff() ? "yes" : "no"); ro.set("c", "connected:", connected() ? "yes" : "no"); }
      else { ro.remove("h"); ro.remove("c"); }
    }
    k.pointer(cv, { down: (p) => { const hit = cells.find((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y < q.y + q.h); if (!hit) return; if (open.has(hit.m)) open.delete(hit.m); else open.add(hit.m); draw(); } });
    sel.on((v) => { open = new Set(PRESETS[v].sets); draw(); });
    k.key(ui.key, [{ label: "highlighted: declared open. Filled dots are the members of each subset.", color: k.colors().hi }]);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: orbits.js */
(function(){
/* Faddeev–Popov in two dimensions.
   Field space R², gauge group SO(2) acting by rotation, so the orbits are circles. The weight e^{−S(r)} is
   gauge invariant. A gauge slice is a curve G(x) = 0, oriented outwards with G > 0 on its left. Then
     Z = ∫ d²x e^{−S} = 2π ∫ d²x δ(G) |∂G/∂θ| e^{−S} = 2π ∫_slice |dr| r e^{−S}
   when the slice meets every orbit once. Where it meets an orbit several times (Gribov copies) |det| overcounts;
   the signed determinant ∂G/∂θ has the sign of dr along the slice, and the signed count is the intersection
   number of slice and orbit, so 2π ∫_slice dr r e^{−S} = 2π [W(r_end) − W(r_start)], W(r) = ∫_0^r ρ e^{−S(ρ)} dρ. */
TS.sim("orbits", {
  title: "Integrating over gauge orbits in two dimensions",
  hint: "hover to pick an orbit; drag the plane to rotate the slice",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * PI;
    const L = 3.3, RMAX = 6.5;
    const fx = (v, d) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; };

    /* ---------- the weight and its cumulative integral W(r) ---------- */
    const WEIGHTS = {
      ring: { S: (r) => (r - 2) * (r - 2) / (2 * 0.32 * 0.32), label: "ring" },
      gauss: { S: (r) => 0.5 * r * r, label: "Gaussian" },
    };
    let weight = WEIGHTS[opts.weight] ? opts.weight : "ring";
    const NW = 13000, DR = RMAX / NW;
    let Wtab = new Float64Array(NW + 1), Zexact = 0;
    function tabulate() {
      const S = WEIGHTS[weight].S, f = (r) => r * Math.exp(-S(r));
      Wtab[0] = 0;
      for (let i = 0; i < NW; i++) { const a = i * DR, b = a + DR; Wtab[i + 1] = Wtab[i] + (DR / 6) * (f(a) + 4 * f(a + DR / 2) + f(b)); }
      Zexact = TAU * Wtab[NW];
    }
    const Wf = (r) => { if (r <= 0) return 0; if (r >= RMAX) return Wtab[NW]; const x = r / DR, i = Math.floor(x), t = x - i; return Wtab[i] + (Wtab[i + 1] - Wtab[i]) * t; };
    const orbitWeight = (r) => TAU * r * Math.exp(-WEIGHTS[weight].S(r)); // 2πr e^{−S}: the weight of the whole orbit at radius r

    /* ---------- slices: polylines from the start outwards ---------- */
    let mode = ["ray", "spiral", "wiggly", "line", "draw"].includes(opts.slice) ? opts.slice : "wiggly";
    let theta0 = (opts.theta != null ? +opts.theta : 30) * PI / 180;
    let drawn = null;
    function polyOf(rOf, thOf, tMax, n) { const pts = []; for (let i = 0; i <= n; i++) { const t = (tMax * i) / n, r = rOf(t), th = thOf(t); pts.push([r * Math.cos(th), r * Math.sin(th)]); } return pts; }
    function slicePoints() {
      if (mode === "ray") return polyOf((t) => t, () => theta0, RMAX, 1300);
      if (mode === "line") { // the zero set of the smooth real function G = −x sin θ₀ + y cos θ₀: a whole line through the origin
        const pts = [], n = 2600;
        for (let i = 0; i <= n; i++) { const u = -RMAX + (2 * RMAX * i) / n; pts.push([u * Math.cos(theta0), u * Math.sin(theta0)]); }
        return pts;
      }
      if (mode === "spiral") {
        const a = twist.value, pts = [];
        let r = 0;
        while (r < RMAX && pts.length < 40000) { const th = theta0 + a * r; pts.push([r * Math.cos(th), r * Math.sin(th)]); r += 0.006 / Math.sqrt(1 + a * a * r * r); }
        pts.push([RMAX * Math.cos(theta0 + a * RMAX), RMAX * Math.sin(theta0 + a * RMAX)]);
        return pts;
      }
      if (mode === "wiggly") {
        const A = fold.value, c = 2, s = 0.45;
        return polyOf((t) => t - A * (t - c) * Math.exp(-((t - c) ** 2) / (2 * s * s)), (t) => theta0 + 0.5 * Math.sin(1.6 * t) + 0.12 * t, RMAX, 4000);
      }
      return drawn || [];
    }

    let slice = null;
    const NG = 1300, DG = RMAX / NG;
    const Ncount = new Int32Array(NG + 1), Icount = new Int32Array(NG + 1);
    function analyse() {
      const pts = slicePoints(), rr = pts.map((p) => Math.hypot(p[0], p[1]));
      let zAbs = 0, zSgn = 0, zNaive = 0;
      Ncount.fill(0); Icount.fill(0);
      const dN = new Int32Array(NG + 2), dI = new Int32Array(NG + 2);
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = rr[i], b = rr[i + 1], dW = Wf(b) - Wf(a);
        zAbs += Math.abs(dW); zSgn += dW;
        const ds = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), rm = 0.5 * (a + b);
        zNaive += ds * orbitWeight(rm);
        if (a === b) continue;
        const lo = Math.min(a, b), hi = Math.max(a, b), j0 = Math.floor(lo / DG) + 1, j1 = Math.min(NG, Math.floor(hi / DG));
        if (j1 >= j0) { const sg = b > a ? 1 : -1; dN[j0] += 1; dN[j1 + 1] -= 1; dI[j0] += sg; dI[j1 + 1] -= sg; }
      }
      let n = 0, m = 0;
      for (let j = 0; j <= NG; j++) { n += dN[j]; m += dI[j]; Ncount[j] = n; Icount[j] = m; }
      slice = { pts, rr, zAbs: TAU * zAbs, zSgn: TAU * zSgn, zNaive };
    }
    const countsAt = (r) => { const j = M.clamp(Math.round(r / DG), 0, NG); return { N: Ncount[j], I: Icount[j] }; };

    /* ---------- card ---------- */
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const HT = (w) => M.clamp(Math.round(w * 0.86), 270, 440);
    const cvL = k.canvas(left, { height: HT, drag: true });
    const cvR = k.canvas(right, { height: HT });
    const plot = k.plot(cvR, { x: [0, 3.6], y: [0, 1], xlabel: "orbit radius r", ylabel: "weight of the orbit × multiplicity" });

    const sel = k.select(ui.controls, { label: "slice", value: mode, options: [
      { value: "ray", label: "ray" }, { value: "spiral", label: "spiral θ = θ₀ + a r" },
      { value: "wiggly", label: "folded curve" }, { value: "line", label: "whole line (G real)" }, { value: "draw", label: "draw your own" }] });
    const twist = k.slider(ui.controls, { label: "twist $a$", min: -4, max: 4, step: 0.05, value: opts.a != null ? +opts.a : 1.5, fmt: (v) => fx(v, 2) });
    const fold = k.slider(ui.controls, { label: "fold", min: 0, max: 3, step: 0.05, value: opts.fold != null ? +opts.fold : 2.5, fmt: (v) => v.toFixed(2) });
    const wsel = k.select(ui.controls, { label: "weight", value: weight, options: [{ value: "ring", label: "ring" }, { value: "gauss", label: "Gaussian" }] });
    const ro = k.readout(ui.readout);
    const hintEl = ui.head.querySelector(".sim-hint");
    let rStar = 2.0;

    function syncControls() {
      twist.el.style.display = mode === "spiral" ? "" : "none";
      fold.el.style.display = mode === "wiggly" ? "" : "none";
      hintEl.textContent = mode === "draw" ? "drag in the plane to draw a slice, starting where you like" : "hover to pick an orbit; drag the plane to rotate the slice";
    }

    /* ---------- left: the plane ---------- */
    const off = document.createElement("canvas"), offCtx = off.getContext("2d");
    const NH = 200;
    off.width = NH; off.height = NH;
    let heatDirty = true;
    function renderHeat() {
      const c = k.colors(), img = offCtx.createImageData(NH, NH), d = img.data, S = WEIGHTS[weight].S;
      const pan = c.rgb(c.panel);
      for (let j = 0; j < NH; j++) for (let i = 0; i < NH; i++) {
        const x = -L + (2 * L * (i + 0.5)) / NH, y = L - (2 * L * (j + 0.5)) / NH, w = Math.exp(-S(Math.hypot(x, y)));
        const col = c.seqRGB(0.12 + 0.55 * w), a = 0.85 * w, o = 4 * (j * NH + i);
        d[o] = pan[0] + (col[0] - pan[0]) * a; d[o + 1] = pan[1] + (col[1] - pan[1]) * a; d[o + 2] = pan[2] + (col[2] - pan[2]) * a; d[o + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      heatDirty = false;
    }
    const G = { cx: 0, cy: 0, s: 1 };
    const X = (x) => G.cx + G.s * x, Y = (y) => G.cy - G.s * y;
    function drawPlane() {
      const ctx = cvL.ctx, c = k.colors(), W = cvL.width, H = cvL.height;
      G.cx = W / 2; G.cy = H / 2; G.s = (Math.min(W, H) - 16) / (2 * L);
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      if (heatDirty) renderHeat();
      ctx.save(); ctx.beginPath(); ctx.rect(X(-L), Y(L), 2 * L * G.s, 2 * L * G.s); ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, X(-L), Y(L), 2 * L * G.s, 2 * L * G.s);
      // orbits
      ctx.strokeStyle = c.muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.35;
      for (let r = 0.5; r < 4.7; r += 0.5) { ctx.beginPath(); ctx.arc(G.cx, G.cy, r * G.s, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
      // Gribov band: orbits met more than once
      ctx.fillStyle = c.alpha(c.bad, c.dark ? 0.18 : 0.12);
      ctx.strokeStyle = c.bad; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
      let j = 1;
      while (j <= NG) {
        if (Ncount[j] > 1) {
          const j0 = j; while (j <= NG && Ncount[j] > 1) j++;
          const r0 = j0 * DG, r1 = (j - 1) * DG;
          ctx.beginPath(); ctx.arc(G.cx, G.cy, r1 * G.s, 0, TAU); ctx.arc(G.cx, G.cy, r0 * G.s, 0, TAU, true); ctx.fill();
          ctx.beginPath(); ctx.arc(G.cx, G.cy, r1 * G.s, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.arc(G.cx, G.cy, r0 * G.s, 0, TAU); ctx.stroke();
        }
        j++;
      }
      ctx.setLineDash([]);
      // the highlighted orbit, with its direction of rotation
      ctx.strokeStyle = c.ink2; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(G.cx, G.cy, rStar * G.s, 0, TAU); ctx.stroke();
      const ah = -PI * 0.75, ax = X(rStar * Math.cos(ah)), ay = Y(rStar * Math.sin(ah)), tx = -Math.sin(ah), ty = -Math.cos(ah);
      ctx.fillStyle = c.ink2; ctx.beginPath(); ctx.moveTo(ax + tx * 7, ay + ty * 7); ctx.lineTo(ax - tx * 3 - ty * 5, ay - ty * 3 + tx * 5); ctx.lineTo(ax - tx * 3 + ty * 5, ay - ty * 3 - tx * 5); ctx.closePath(); ctx.fill();
      // the slice
      const P = slice.pts;
      if (P.length > 1) {
        ctx.strokeStyle = c.accent; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(X(P[0][0]), Y(P[0][1]));
        for (let i = 1; i < P.length; i++) ctx.lineTo(X(P[i][0]), Y(P[i][1]));
        ctx.stroke();
        // orientation arrow at the first point where the slice leaves r ≈ 2.9 (inside the view)
        let ia = P.length - 2, passed = slice.rr[0] < 2.95;
        for (let i = 1; i < P.length - 1; i++) { if (slice.rr[i] < 2.95) passed = true; else if (passed && slice.rr[i] > 2.95) { ia = i; break; } }
        const bx = X(P[ia][0]), by = Y(P[ia][1]); let dx = X(P[ia + 1][0]) - X(P[ia - 1 >= 0 ? ia - 1 : 0][0]), dy = Y(P[ia + 1][1]) - Y(P[ia - 1 >= 0 ? ia - 1 : 0][1]);
        const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(bx + dx * 9, by + dy * 9); ctx.lineTo(bx - dx * 4 - dy * 6, by - dy * 4 + dx * 6); ctx.lineTo(bx - dx * 4 + dy * 6, by - dy * 4 - dx * 6); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(X(P[0][0]), Y(P[0][1]), 3.5, 0, TAU); ctx.fill();
      }
      // intersections of the highlighted orbit with the slice, coloured by the sign of ∂G/∂θ
      const hits = [];
      for (let i = 0; i + 1 < P.length; i++) {
        const a = slice.rr[i], b = slice.rr[i + 1];
        if ((a < rStar) !== (b < rStar)) { const t = (rStar - a) / (b - a); hits.push({ x: P[i][0] + t * (P[i + 1][0] - P[i][0]), y: P[i][1] + t * (P[i + 1][1] - P[i][1]), s: b > a ? 1 : -1 }); }
      }
      ctx.font = `600 11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      for (const h of hits) {
        const hx = X(h.x), hy = Y(h.y), col = h.s > 0 ? c.good : c.bad;
        ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(hx, hy, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, hy, 5, 0, TAU); ctx.fill();
        const ox = h.x / Math.hypot(h.x, h.y) || 1, oy = h.y / Math.hypot(h.x, h.y) || 0;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = 3; ctx.strokeStyle = c.panel; ctx.strokeText(h.s > 0 ? "+1" : "−1", hx + ox * 16, hy - oy * 16);
        ctx.fillStyle = col; ctx.fillText(h.s > 0 ? "+1" : "−1", hx + ox * 16, hy - oy * 16);
      }
      // origin: the one point every rotation fixes
      ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(G.cx, G.cy, 2.5, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.strokeRect(X(-L) + 0.5, Y(L) + 0.5, 2 * L * G.s - 1, 2 * L * G.s - 1);
      return hits;
    }

    /* ---------- right: weight per orbit times multiplicity ---------- */
    function drawPlot() {
      const c = k.colors(), xs = [], ex = [], ab = [], sg = [];
      let ymax = 0;
      for (let j = 0; j <= NG; j++) {
        const r = j * DG; if (r > 3.6) break;
        const w = orbitWeight(r);
        xs.push(r); ex.push(w); ab.push(w * Ncount[j]); sg.push(w * Icount[j]);
        ymax = Math.max(ymax, w, w * Ncount[j], Math.abs(w * Icount[j]));
      }
      const ymin = Math.min(0, ...sg);
      plot.set({ y: [ymin < 0 ? ymin * 1.15 : 0, ymax * 1.12 || 1] }).clear().frame();
      // Gribov band
      let j = 1;
      while (j < xs.length) { if (Ncount[j] > 1) { const j0 = j; while (j < xs.length && Ncount[j] > 1) j++; plot.band(xs[j0], xs[j - 1], { color: c.bad, alpha: c.dark ? 0.16 : 0.1 }); } j++; }
      plot.area(xs, ex, { color: c.ink, alpha: c.dark ? 0.14 : 0.08 });
      plot.line(xs, ex, { color: c.ink, width: 2 });
      plot.line(xs, ab, { color: c.series[1], width: 2 });
      plot.line(xs, sg, { color: c.series[0], width: 2.5, dash: [6, 6] });
      if (ymin < 0) plot.hline(0, { color: c.muted });
      plot.vline(rStar, { color: c.ink2, dash: [4, 4] });
    }

    function readouts(hits) {
      const rel = (z) => (Zexact > 0 ? `  (×${(z / Zexact).toFixed(3)})` : "");
      ro.set("ex", "exact $2\\pi\\!\\int r\\,\\dd r\\,e^{-S}$ =", Zexact.toFixed(4));
      ro.set("ab", "slice with FP $|\\det|$ =", slice.zAbs.toFixed(4) + rel(slice.zAbs));
      ro.set("sg", "slice with signed $\\det$ =", fx(slice.zSgn, 4) + rel(slice.zSgn));
      ro.set("nv", "slice, no FP factor (arc length) =", slice.zNaive.toFixed(4) + rel(slice.zNaive));
      const n = countsAt(rStar);
      ro.set("or", `orbit r = ${rStar.toFixed(2)}:`, `met ${n.N}×, intersection number ${n.I > 0 ? "+" : n.I < 0 ? "−" : ""}${Math.abs(n.I)}`);
    }
    function keys() {
      const c = k.colors();
      k.key(ui.key, [
        { label: "weight $e^{-S}$", color: c.seq(0.5), swatch: true },
        { label: "slice $G=0$", color: c.accent },
        { label: "crossing with $\\partial G/\\partial\\theta\\gt 0$", color: c.good, swatch: true },
        { label: "with $\\partial G/\\partial\\theta\\lt 0$", color: c.bad, swatch: true },
        { label: "orbits met more than once", color: c.alpha(c.bad, 0.3), swatch: true },
        { label: "each orbit once: $2\\pi r e^{-S}$", color: c.ink },
        { label: "× crossings ($|\\det|$)", color: c.series[1] },
        { label: "× intersection number (signed)", color: c.series[0], dash: true },
      ]);
    }
    function drawAll() { const hits = drawPlane(); drawPlot(); readouts(hits); }
    function recompute() { analyse(); drawAll(); }

    /* ---------- interaction ---------- */
    const toData = (p) => [(p.x - G.cx) / G.s, (G.cy - p.y) / G.s];
    let drag = null;
    k.pointer(cvL, {
      down(p) {
        const q = toData(p);
        if (mode === "draw") { drag = { kind: "draw", pts: [q], last: p }; drawn = [q]; recompute(); return; }
        drag = { kind: "turn", ang: Math.atan2(q[1], q[0]) };
      },
      move(p) {
        const q = toData(p);
        if (!drag) return;
        if (drag.kind === "draw") {
          if (Math.hypot(p.x - drag.last.x, p.y - drag.last.y) < 2) return;
          const a = drag.pts[drag.pts.length - 1], n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 0.01));
          for (let i = 1; i <= n; i++) drag.pts.push([a[0] + ((q[0] - a[0]) * i) / n, a[1] + ((q[1] - a[1]) * i) / n]);
          drag.last = p; drawn = drag.pts; rStar = Math.hypot(q[0], q[1]); recompute();
        } else {
          const ang = Math.atan2(q[1], q[0]); let d = ang - drag.ang;
          if (d > PI) d -= TAU; if (d < -PI) d += TAU;
          theta0 += d; drag.ang = ang; recompute();
        }
      },
      up() { drag = null; },
      hover(p) { const q = toData(p); rStar = M.clamp(Math.hypot(q[0], q[1]), 0.02, 3.55); drawAll(); },
    });
    k.pointer(cvR, { hover(p) { if (plot.inside(p.x, p.y)) { rStar = M.clamp(plot.ix(p.x), 0.02, 3.55); drawAll(); } } });
    k.hover(cvR, plot, (r) => {
      if (r < 0) return [];
      const c = k.colors(), n = countsAt(r), w = orbitWeight(r);
      return [
        { label: `orbit weight at r = ${r.toFixed(2)}`, value: w.toFixed(3), color: c.ink },
        { label: "crossings", value: String(n.N), color: c.series[1] },
        { label: "intersection number", value: (n.I > 0 ? "+" : n.I < 0 ? "−" : "") + Math.abs(n.I), color: c.series[0] },
      ];
    });

    sel.on((v) => {
      mode = v;
      if (mode === "draw" && !drawn) drawn = (() => { // a default hand-drawn slice: starts at the centre, wanders out
        const pts = [];
        for (let i = 0; i <= 900; i++) { const t = (3.4 * i) / 900, r = t + 0.75 * Math.sin(2.4 * t) * Math.exp(-((t - 2) ** 2) / 0.9), th = 2.2 + 0.9 * Math.sin(1.3 * t); pts.push([r * Math.cos(th), r * Math.sin(th)]); }
        return pts;
      })();
      syncControls(); recompute();
    });
    twist.on(recompute); fold.on(recompute);
    wsel.on((v) => { weight = v; tabulate(); heatDirty = true; recompute(); });
    cvL.onResize = drawAll; cvR.onResize = drawAll;
    k.onTheme(() => { heatDirty = true; keys(); drawAll(); });
    tabulate(); syncControls(); keys(); recompute();
  },
});

})();

/* sim: osc-fan.js */
(function(){
/* The oscillator's fluctuation factor, computed twice.
   Left: classical paths leaving x_a with a spread of velocities, drawn up to the time T. Two neighbours are
   f(t) = sin(ωt)/ω apart per unit difference in velocity; f returns to zero at every half period (a focal time).
   Right: the factors 1 − (ωT/nπ)² of Euler's product and their running product, which tends to sin(ωT)/(ωT) = f(T)/T.
   A factor is negative exactly when its focal time has passed. */
TS.sim("osc-fan", {
  title: "One number, two computations",
  hint: "drag ωT through π, 2π and 3π",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.74), 230, 360);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const WMAX = 3.5 * PI, NMAX = 40, YMAX = 2.6;
    const piFmt = (v) => { const q = Math.round(v / PI); return q === 0 ? "0" : q === 1 ? "\u03c0" : `${q}\u03c0`; };
    const pL = k.plot(cvL, { x: [0, WMAX], y: [-2.3, 2.3], xlabel: "time, as \u03c9t", ylabel: "position x", grid: false, xticks: [0, PI, 2 * PI, 3 * PI], xfmt: piFmt, yticks: [-2, -1, 0, 1, 2] });
    const pR = k.plot(cvR, { x: [0, NMAX + 1], y: [-YMAX, YMAX], xlabel: "mode n", ylabel: "factor, and product so far", xticks: [1, 10, 20, 30, 40] });
    const wT = k.slider(ui.controls, { label: "$\\omega T$", min: 0.05, max: WMAX, step: 0.01, value: opts.wT || 2.2, fmt: (v) => `${(v / PI).toFixed(2)}\u03c0` });
    const modes = k.slider(ui.controls, { label: "modes kept, N", min: 1, max: NMAX, step: 1, value: opts.modes || 24, fmt: (v) => String(Math.round(v)) });
    const ro = k.readout(ui.readout);
    const xa = 1;
    const VS = [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6];   // initial velocities, in units of ω x_a
    const num = (v, d = 4) => (Math.abs(v) >= 1000 ? v.toExponential(2) : v.toFixed(d)).replace("-", "\u2212");

    function draw() {
      const c = k.colors(), W = wT.value, N = Math.round(modes.value);
      const path = (v) => (t) => xa * Math.cos(t) + v * Math.sin(t);

      // left: the fan of classical paths
      pL.clear().frame();
      const ts = M.linspace(0, W, 240), all = M.linspace(0, WMAX, 320);
      for (const v of VS) {
        pL.line(all, all.map(path(v)), { color: c.ink2, width: 1, alpha: 0.2 });
        pL.line(ts, ts.map(path(v)), { color: c.series[0], width: v === 0 ? 2.2 : 1.3, alpha: v === 0 ? 1 : 0.8 });
      }
      pL.line(all, all.map((t) => Math.sin(t)), { color: c.series[1], width: 2, dash: [6, 5] });
      pL.hline(0, { color: c.rule2 });
      pL.vline(W, { color: c.flow, width: 1.5 });
      for (let n = 1; n * PI <= WMAX; n++) pL.dot(n * PI, n % 2 ? -xa : xa, { color: c.ink, r: 4, hollow: n * PI > W });
      pL.dot(0, xa, { color: c.ink, r: 4.5 });
      pL.dot(W, Math.sin(W), { color: c.series[1], r: 4 });
      pL.text(0, xa, "x_a", { italic: true, dx: 9, dy: -13, color: c.ink });
      pL.text(W, 2.3, "T", { italic: true, dx: W > WMAX - 0.6 ? -12 : 7, dy: 12, color: c.ink });

      // right: Euler's product, factor by factor
      const q = [], prod = [];
      let p = 1, neg = 0;
      for (let n = 1; n <= NMAX; n++) { const f = 1 - (W / (n * PI)) ** 2; q.push(f); p *= f; prod.push(p); if (f < 0) neg++; }
      const lim = Math.sin(W) / W;
      pR.clear().frame();
      pR.band(N + 0.5, NMAX + 1, { color: c.rule, alpha: 0.45 });
      pR.hline(0, { color: c.rule2 });
      pR.hline(lim, { color: c.series[1], width: 2, dash: [6, 5] });
      const cap = (v) => M.clamp(v, -YMAX, YMAX);
      pR.clip((ctx) => {
        for (let n = 1; n <= NMAX; n++) {
          const f = q[n - 1], X = pR.X(n);
          ctx.strokeStyle = f < 0 ? c.bad : c.ink2; ctx.lineWidth = f < 0 ? 2.4 : 1.4; ctx.globalAlpha = n <= N ? 1 : 0.35; ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(X, pR.Y(0)); ctx.lineTo(X, pR.Y(cap(f))); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });
      const ns = M.linspace(1, N, N);
      pR.line(ns, prod.slice(0, N).map(cap), { color: c.series[2], width: 1.6 });
      for (let n = 1; n <= N; n++) {
        const v = prod[n - 1], off = Math.abs(v) > YMAX;
        pR.dot(n, cap(v) * (off ? 0.985 : 1), { color: c.series[2], r: off ? 2.4 : 3, hollow: off, ring: false });
      }
      pR.dot(N, cap(prod[N - 1]), { color: c.series[2], r: 4.5 });

      k.key(ui.key, [
        { label: "classical paths from $x_a$, up to $T$", color: c.series[0] },
        { label: "$f(t)=\\sin\\omega t/\\omega$, in units of $1/\\omega$", color: c.series[1], dash: true },
        { label: "factor $1-\\omega^2T^2/n^2\\pi^2$; negative ones heavy", color: c.ink2 },
        { label: "product of the first $n$ factors", color: c.series[2] },
        { label: "its limit, $\\sin\\omega T/\\omega T$", color: c.series[1], dash: true },
      ]);
      ro.set("f", "$\\omega f(T)=\\sin\\omega T$ =", num(Math.sin(W)));
      ro.set("p", `product of ${N} factors =`, num(prod[N - 1]));
      ro.set("l", "limit $\\sin\\omega T/\\omega T$ =", num(lim));
      ro.set("n", "negative factors (focal times passed) =", String(neg));
      ro.set("ph", "phase of the prefactor =", `\u2212${45 + 90 * neg}\u00b0`);
    }
    k.hover(cvR, pR, (x) => {
      const n = Math.round(x); if (n < 1 || n > NMAX) return [];
      const c = k.colors(), W = wT.value;
      let p = 1; for (let j = 1; j <= n; j++) p *= 1 - (W / (j * PI)) ** 2;
      return [{ label: `factor n=${n}`, value: num(1 - (W / (n * PI)) ** 2), color: c.ink2 }, { label: `product to n=${n}`, value: num(p), color: c.series[2] }];
    });
    wT.on(draw); modes.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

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

/* sim: phasor.js */
(function(){
/* Feynman's sum over paths, one mode at a time.
   Paths from (0, −X) to (T, +X) of the form x(t) = x_cl(t) + a sin(πt/T). The action is exactly
   quadratic in a, with no linear term because x_cl is stationary:
     free particle:        S(a) = S_cl + α a²,  α = mπ²/(4T)
     harmonic oscillator:  S(a) = S_cl + α a²,  α = (mT/4)(π²/T² − ω²)
   Left: the fan of paths, each coloured by its phase (S − S_cl)/ħ on a cyclic scale.
   Right: the arrows Δa·e^{i(S−S_cl)/ħ} added head to tail. The chain traces a Cornu spiral; its
   resultant is compared with the Fresnel integral ∫da e^{iαa²/ħ} = √(πħ/|α|) e^{±iπ/4}.
   Phases are measured from the classical path's phase S_cl/ħ, which rotates every arrow equally. */
TS.sim("phasor", {
  title: "Adding up the paths",
  hint: "hover a path or an arrow; slide ħ down",
  mount(root, opts, k) {
    const M = k.math;
    // Fresnel integrals C(x) = ∫₀ˣ cos(πt²/2) dt, S(x) = ∫₀ˣ sin(πt²/2) dt: series below 1.5, continued fraction above
    function fresnel(x) {
      const EPS = 1e-15, ax = Math.abs(x);
      let c, s;
      if (ax < 1e-150) { c = ax; s = 0; }
      else if (ax <= 1.5) {
        let sum = 0, sums = 0, sumc = ax, sign = 1, odd = true, term = ax, n = 3;
        const fact = (Math.PI / 2) * ax * ax;
        for (let j = 1; j < 200; j++) {
          term *= fact / j; sum += (sign * term) / n;
          const test = Math.abs(sum) * EPS;
          if (odd) { sign = -sign; sums = sum; sum = sumc; } else { sumc = sum; sum = sums; }
          if (term < test) break;
          odd = !odd; n += 2;
        }
        c = sumc; s = sums;
      } else {
        const pix2 = Math.PI * ax * ax;
        let br = 1, bi = -pix2, ccr = 1e300, cci = 0, den = br * br + bi * bi, dr = br / den, di = -bi / den, hr = dr, hi = di, n = -1;
        for (let j = 2; j < 400; j++) {
          n += 2; const a = -n * (n + 1); br += 4;
          const tr = a * dr + br, ti = a * di + bi; den = tr * tr + ti * ti; dr = tr / den; di = -ti / den;
          den = ccr * ccr + cci * cci; ccr = br + (a * ccr) / den; cci = bi - (a * cci) / den;
          const delr = ccr * dr - cci * di, deli = ccr * di + cci * dr, nhr = hr * delr - hi * deli; hi = hr * deli + hi * delr; hr = nhr;
          if (Math.abs(delr - 1) + Math.abs(deli) < EPS) break;
        }
        const h2r = ax * (hr + hi), h2i = ax * (hi - hr), co = Math.cos(0.5 * pix2), si = Math.sin(0.5 * pix2);
        const pr = 1 - (co * h2r - si * h2i), pi = -(co * h2i + si * h2r);
        c = 0.5 * (pr - pi); s = 0.5 * (pi + pr);
      }
      return x < 0 ? [-c, -s] : [c, s];
    }
    const m = 1, T = 1, X = 0.5;            // units: m = T = 1, endpoints x_a = −X, x_b = +X
    const NT = 56;                          // time samples per drawn path
    const ts = M.linspace(0, T, NT + 1);
    const sn = ts.map((t) => Math.sin((Math.PI * t) / T));

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.78), 250, 380);
    const cvL = k.canvas(left, { height: H }), cvR = k.canvas(right, { height: H });
    const pL = k.plot(cvL, { x: [0, T], y: [-1, 1], xlabel: "time t", ylabel: "position x" });
    const pR = k.plot(cvR, { x: [-1, 1], y: [-1, 1], xlabel: "Re", ylabel: "Im", pad: { r: 18 } });

    const mode = k.select(ui.controls, { label: "system", value: opts.mode === "oscillator" ? "osc" : "free",
      options: [{ value: "free", label: "free particle" }, { value: "osc", label: "harmonic oscillator" }] });
    const hb = k.slider(ui.controls, { label: "$\\hbar$", min: 0.002, max: 2, log: true, value: opts.hbar || 0.02, fmt: (v) => TS.fmt(v, 2) });
    const spread = k.slider(ui.controls, { label: "spread $A$", min: 0.05, max: 1.5, step: 0.01, value: opts.spread || 0.6, fmt: (v) => v.toFixed(2) });
    const npaths = k.slider(ui.controls, { label: "paths", min: 20, max: 1000, step: 1, log: true, value: opts.n || 301, fmt: (v) => String(Math.round(v)) });
    const wT = k.slider(ui.controls, { label: "$\\omega T/\\pi$", min: 0, max: 1.6, step: 0.01, value: opts.wT != null ? opts.wT : 0.6, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);

    let hoverJ = -1;
    const S = {};                            // current state, filled by compute()

    function compute() {
      const osc = mode.value === "osc", w = osc ? (wT.value * Math.PI) / T : 0;
      const hbar = hb.value, A = spread.value, N = Math.round(npaths.value);
      const alpha = ((m * T) / 4) * ((Math.PI * Math.PI) / (T * T) - w * w);
      // classical path, regular through ωT = π:  x_cl = X sin(ω(t − T/2)) / sin(ωT/2)
      const xcl = ts.map((t) => (w > 1e-6 ? (X * Math.sin(w * (t - T / 2))) / Math.sin((w * T) / 2) : -X + (2 * X * t) / T));
      const Scl = w > 1e-6 ? m * w * X * X / Math.tan((w * T) / 2) : (2 * m * X * X) / T;
      const da = (2 * A) / N;
      const as = new Float64Array(N), ph = new Float64Array(N), zx = new Float64Array(N + 1), zy = new Float64Array(N + 1);
      let inside = 0;
      for (let j = 0; j < N; j++) {
        const a = -A + (j + 0.5) * da;
        as[j] = a; ph[j] = (alpha * a * a) / hbar;
        zx[j + 1] = zx[j] + da * Math.cos(ph[j]); zy[j + 1] = zy[j] + da * Math.sin(ph[j]);
        if (Math.abs(ph[j]) <= 1) inside++;
      }
      const caustic = Math.abs(alpha) < 1e-9;
      const ac = caustic ? Infinity : Math.sqrt(hbar / Math.abs(alpha));          // |ΔS| = ħ at a = a_c
      const exMod = caustic ? Infinity : Math.sqrt((Math.PI * hbar) / Math.abs(alpha));
      const exArg = alpha > 0 ? Math.PI / 4 : -Math.PI / 4;
      // exact integral over the window [−A, A] and over each tail [A, ∞), from the Fresnel functions
      let wx = 2 * A, wy = 0, tx = 0, ty = 0;
      if (!caustic) {
        const sg = alpha > 0 ? 1 : -1, sc0 = Math.sqrt(hbar / Math.abs(alpha)) * Math.sqrt(Math.PI / 2);
        const [C, Sf] = fresnel(A * Math.sqrt((2 * Math.abs(alpha)) / (Math.PI * hbar)));
        wx = 2 * sc0 * C; wy = 2 * sg * sc0 * Sf; tx = sc0 * (0.5 - C); ty = sg * sc0 * (0.5 - Sf);
      }
      const edgeStep = (2 * Math.abs(alpha) * A * da) / hbar;                      // phase jump between neighbours at the edge
      Object.assign(S, { osc, w, hbar, A, N, alpha, xcl, Scl, da, as, ph, zx, zy, inside, caustic, ac, exMod, exArg, edgeStep, wx, wy, tx, ty });
    }

    // cyclic colour scale built from the theme's categorical colours, in hue order
    function cyclic(c) {
      const stops = [0, 6, 4, 1, 3, 2].map((i) => c.rgb(c.series[i]));   // blue, purple, pink, orange, amber, green
      const n = stops.length;
      return (phi) => {
        let t = (phi / (2 * Math.PI)) % 1; if (t < 0) t += 1;
        const u = t * n, i = Math.floor(u) % n, f = u - Math.floor(u), p = stops[i], q = stops[(i + 1) % n];
        return `rgb(${Math.round(p[0] + (q[0] - p[0]) * f)},${Math.round(p[1] + (q[1] - p[1]) * f)},${Math.round(p[2] + (q[2] - p[2]) * f)})`;
      };
    }

    function arrow(ctx, x0, y0, x1, y1, col, width, head) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (L < 2) return;
      const ux = dx / L, uy = dy / L, hs = Math.min(head, L * 0.5);
      ctx.beginPath(); ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - hs * ux + hs * 0.45 * uy, y1 - hs * uy - hs * 0.45 * ux);
      ctx.lineTo(x1 - hs * ux - hs * 0.45 * uy, y1 - hs * uy + hs * 0.45 * ux);
      ctx.closePath(); ctx.fill();
    }

    function drawLeft(c, col) {
      const { xcl, as, ph, N, A, ac } = S;
      let lo = Infinity, hi = -Infinity;
      for (let s = 0; s <= NT; s++) { lo = Math.min(lo, xcl[s] - A * sn[s]); hi = Math.max(hi, xcl[s] + A * sn[s]); }
      const padY = 0.08 * (hi - lo);
      pL.set({ y: [lo - padY, hi + padY] }).clear().frame();
      const ctx = cvL.ctx;
      pL.clip(() => {
        // the fan, drawn from the outside in so the near-classical paths sit on top
        const stride = Math.max(1, Math.ceil(N / 400));
        const order = [];
        for (let j = 0; j < N; j += stride) order.push(j);
        order.sort((p, q) => Math.abs(as[q]) - Math.abs(as[p]));
        ctx.lineWidth = N > 200 ? 1.1 : 1.5; ctx.lineJoin = "round"; ctx.setLineDash([]);
        for (const j of order) {
          ctx.strokeStyle = col(ph[j]); ctx.globalAlpha = 0.9;
          ctx.beginPath();
          for (let s = 0; s <= NT; s++) { const X1 = pL.X(ts[s]), Y1 = pL.Y(xcl[s] + as[j] * sn[s]); if (s) ctx.lineTo(X1, Y1); else ctx.moveTo(X1, Y1); }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // the coherent tube: paths whose action is within ħ of the classical action
        const tube = Math.min(ac, A);
        ctx.beginPath();
        for (let s = 0; s <= NT; s++) ctx.lineTo(pL.X(ts[s]), pL.Y(xcl[s] + tube * sn[s]));
        for (let s = NT; s >= 0; s--) ctx.lineTo(pL.X(ts[s]), pL.Y(xcl[s] - tube * sn[s]));
        ctx.closePath(); ctx.fillStyle = c.alpha(c.flow, 0.22); ctx.fill();
        ctx.strokeStyle = c.flow; ctx.lineWidth = 1.5; ctx.stroke();
        if (hoverJ >= 0 && hoverJ < N) {
          ctx.beginPath();
          for (let s = 0; s <= NT; s++) ctx.lineTo(pL.X(ts[s]), pL.Y(xcl[s] + as[hoverJ] * sn[s]));
          ctx.strokeStyle = c.panel; ctx.lineWidth = 5; ctx.stroke();
          ctx.strokeStyle = col(ph[hoverJ]); ctx.lineWidth = 2.5; ctx.stroke();
        }
      });
      pL.line(ts, xcl, { color: c.ink, width: 2.5 });
      pL.dot(0, -X, { color: c.ink, r: 4.5, clip: false }); pL.dot(T, X, { color: c.ink, r: 4.5, clip: false });
      // phase wheel: colour = direction of the arrow in the right panel
      const R = pL.rect, cx = R.l + 28, cy = R.t + 26, rr = 15;
      for (let i = 0; i < 48; i++) {
        const a0 = (i / 48) * 2 * Math.PI, a1 = ((i + 1.15) / 48) * 2 * Math.PI;
        ctx.beginPath(); ctx.arc(cx, cy, rr, -a1, -a0); ctx.strokeStyle = col(a0 + Math.PI / 48); ctx.lineWidth = 6; ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + rr + 3, cy); ctx.strokeStyle = c.ink2; ctx.lineWidth = 1; ctx.stroke();
      pL.text(cx, cy + rr + 12, "phase", { px: true, align: "center", size: 10, color: c.muted });
    }

    function drawRight(c, col) {
      const { zx, zy, N, ph, caustic, da, wx, wy, tx, ty } = S;
      // equal-aspect window around the chain and the exact resultant
      let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
      for (let j = 0; j <= N; j++) { x0 = Math.min(x0, zx[j]); x1 = Math.max(x1, zx[j]); y0 = Math.min(y0, zy[j]); y1 = Math.max(y1, zy[j]); }
      if (!caustic) for (const [ex, ey] of [[-tx, -ty], [wx + tx, wy + ty]]) { x0 = Math.min(x0, ex); x1 = Math.max(x1, ex); y0 = Math.min(y0, ey); y1 = Math.max(y1, ey); }
      let dx = Math.max(x1 - x0, 1e-9), dy = Math.max(y1 - y0, 1e-9);
      const span = Math.max(dx, dy) * 0.1;
      x0 -= span; x1 += span; y0 -= span; y1 += span; dx = x1 - x0; dy = y1 - y0;
      pR.set({ x: [x0, x1], y: [y0, y1] });
      const R = pR.rect, sc = Math.min(R.w / dx, R.h / dy), cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2;
      pR.set({ x: [cxm - R.w / sc / 2, cxm + R.w / sc / 2], y: [cym - R.h / sc / 2, cym + R.h / sc / 2] }).clear().frame();
      const ctx = cvR.ctx;
      pR.clip(() => {
        // axes through the origin
        ctx.strokeStyle = c.muted; ctx.lineWidth = 1; ctx.globalAlpha = 0.5; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(R.l, pR.Y(0)); ctx.lineTo(R.r, pR.Y(0)); ctx.moveTo(pR.X(0), R.t); ctx.lineTo(pR.X(0), R.b); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        // highlight under the arrows of paths within ħ of the classical action
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.beginPath(); let pen = false;
        for (let j = 0; j < N; j++) {
          if (Math.abs(ph[j]) <= 1) { if (!pen) { ctx.moveTo(pR.X(zx[j]), pR.Y(zy[j])); pen = true; } ctx.lineTo(pR.X(zx[j + 1]), pR.Y(zy[j + 1])); }
        }
        ctx.strokeStyle = c.alpha(c.flow, 0.28); ctx.lineWidth = 12; ctx.stroke();
        // the chain itself
        const headPx = da * sc > 7 ? Math.min(7, da * sc * 0.4) : 0;
        for (let j = 0; j < N; j++) {
          const X0 = pR.X(zx[j]), Y0 = pR.Y(zy[j]), X1 = pR.X(zx[j + 1]), Y1 = pR.Y(zy[j + 1]);
          if (headPx) arrow(ctx, X0, Y0, X1, Y1, col(ph[j]), 1.8, headPx);
          else { ctx.strokeStyle = col(ph[j]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X1, Y1); ctx.stroke(); }
        }
        // all paths (A → ∞): the chain would wind on into the two eyes, so the exact resultant runs eye to eye
        if (!caustic) {
          const ex0 = pR.X(-tx), ey0 = pR.Y(-ty), ex1 = pR.X(wx + tx), ey1 = pR.Y(wy + ty);
          ctx.setLineDash([6, 5]); arrow(ctx, ex0, ey0, ex1, ey1, c.muted, 2, 0); ctx.setLineDash([]);
          arrow(ctx, ex1 - 0.001 * (ex1 - ex0), ey1 - 0.001 * (ey1 - ey0), ex1, ey1, c.muted, 2, 9);
          for (const [qx, qy] of [[ex0, ey0], [ex1, ey1]]) { ctx.beginPath(); ctx.arc(qx, qy, 3, 0, 7); ctx.fillStyle = c.muted; ctx.fill(); }
        }
        ctx.strokeStyle = c.panel; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(pR.X(0), pR.Y(0)); ctx.lineTo(pR.X(zx[N]), pR.Y(zy[N])); ctx.stroke();
        arrow(ctx, pR.X(0), pR.Y(0), pR.X(zx[N]), pR.Y(zy[N]), c.ink, 2.5, 11);
        if (hoverJ >= 0 && hoverJ < N) {
          const X0 = pR.X(zx[hoverJ]), Y0 = pR.Y(zy[hoverJ]), X1 = pR.X(zx[hoverJ + 1]), Y1 = pR.Y(zy[hoverJ + 1]);
          ctx.beginPath(); ctx.arc((X0 + X1) / 2, (Y0 + Y1) / 2, 8, 0, 7); ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.stroke();
        }
      });
      pR.dot(0, 0, { color: c.ink, r: 3.5 });
    }

    function draw() {
      const c = k.colors(), col = cyclic(c);
      drawLeft(c, col); drawRight(c, col);
      const { N, zx, zy, exMod, exArg, caustic, ac, inside, edgeStep, osc, alpha, Scl, hbar, wx, wy } = S;
      k.key(ui.key, [
        { label: "classical path", color: c.ink },
        { label: "paths with $|S-S_{cl}|\\lt\\hbar$", color: c.alpha(c.flow, 0.45), swatch: true },
        { label: "sum over the paths shown", color: c.ink },
        ...(caustic ? [] : [{ label: "sum over all $a$ (Fresnel), eye to eye", color: c.muted, dash: true }]),
      ]);
      const mod = Math.hypot(zx[N], zy[N]), arg = (Math.atan2(zy[N], zx[N]) * 180) / Math.PI;
      ro.set("ac", "coherence width $a_c=\\sqrt{\\hbar/|\\alpha|}$:", caustic ? "∞ (caustic)" : TS.fmt(ac, 3));
      const wmod = Math.hypot(wx, wy), warg = (Math.atan2(wy, wx) * 180) / Math.PI;
      const deg = (v) => (Math.abs(v) < 0.05 ? "0.0" : (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1)) + "°";
      ro.set("mod", "$|\\Sigma|$:", `${TS.fmt(mod, 4)}; exact for this window ${TS.fmt(wmod, 4)}; all paths ${caustic ? "∞" : TS.fmt(exMod, 4)}`);
      ro.set("arg", "phase of $\\Sigma$:", `${deg(arg)}; exact for this window ${deg(warg)}; all paths ${caustic ? "undefined" : (exArg > 0 ? "+45°" : "−45°")}`);
      ro.set("in", "paths within $\\hbar$ of $S_{cl}$:", `${inside} of ${N}`);
      ro.set("scl", "$S_{cl}/\\hbar$:", (Math.abs(Scl / hbar) < 1e-9 ? "0" : TS.fmt(Scl / hbar, 4)) + " rad (removed from every arrow)");
      if (osc) ro.set("mi", "negative modes (Morse index):", alpha < -1e-9 ? "1: phase drops by 90°" : alpha > 1e-9 ? "0" : "zero mode");
      else ro.set("mi", "negative modes (Morse index):", "0");
      ro.set("warn", edgeStep > Math.PI ? "too few paths:" : "phase step at the edge:", edgeStep > Math.PI ? `neighbours differ by ${edgeStep.toFixed(1)} rad > π, the sum is aliased` : `${edgeStep.toFixed(2)} rad`);
    }

    function update() { wT.el.style.display = mode.value === "osc" ? "" : "none"; compute(); draw(); }

    // hover: left panel picks the path through the pointer, right panel picks the nearest arrow
    k.pointer(cvL, {
      hover(p) {
        const t = pL.ix(p.x), x = pL.iy(p.y);
        if (!pL.inside(p.x, p.y) || t <= 0.04 || t >= T - 0.04) { if (hoverJ !== -1) { hoverJ = -1; draw(); } return; }
        const s = Math.sin((Math.PI * t) / T);
        const w = S.w, xc = w > 1e-6 ? (X * Math.sin(w * (t - T / 2))) / Math.sin((w * T) / 2) : -X + (2 * X * t) / T;
        const a = (x - xc) / s;
        const j = Math.abs(a) > S.A + S.da ? -1 : M.clamp(Math.round((a + S.A) / S.da - 0.5), 0, S.N - 1);
        if (j !== hoverJ) { hoverJ = j; draw(); }
        showHover();
      },
      leave() { hoverJ = -1; draw(); ro.set("hov", "hovered path:", "—"); },
    });
    k.pointer(cvR, {
      hover(p) {
        if (!pR.inside(p.x, p.y)) return;
        let best = -1, bd = 400;
        for (let j = 0; j < S.N; j++) {
          const d = (pR.X((S.zx[j] + S.zx[j + 1]) / 2) - p.x) ** 2 + (pR.Y((S.zy[j] + S.zy[j + 1]) / 2) - p.y) ** 2;
          if (d < bd) { bd = d; best = j; }
        }
        if (best !== hoverJ) { hoverJ = best; draw(); }
        showHover();
      },
      leave() { hoverJ = -1; draw(); ro.set("hov", "hovered path:", "—"); },
    });
    function showHover() {
      if (hoverJ < 0) { ro.set("hov", "hovered path:", "—"); return; }
      const a = S.as[hoverJ], phi = S.ph[hoverJ];
      ro.set("hov", "hovered path:", `a = ${TS.fmt(a, 3)},  (S − S_cl)/ħ = ${TS.fmt(phi, 3)} rad`);
    }

    [mode, hb, spread, npaths, wT].forEach((ctl) => ctl.on(() => { hoverJ = -1; update(); }));
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    ro.set("hov", "hovered path:", "—");
    update();
  },
});

})();

/* sim: plaquette.js */
(function(){
/* Holonomy round a shrinking square. The gauge field is constant and non-Abelian, A = s T₁ dx + s T₂ dy in
   so(3), so dA = 0 and all of the curvature comes from the commutator: F = [A_x, A_y] dx∧dy = s² T₃ dx∧dy.
   An internal vector is carried round a square of side L by solving v' = −A(γ')v leg by leg. It comes back
   rotated, and the angle divided by the area tends to |F| = s² as the square shrinks. */
TS.sim("plaquette", {
  title: "Holonomy round a shrinking loop",
  hint: "drag the sphere to turn it",
  mount(root, opts, k) {
    const M = k.math, v3 = TS.v3, PI = Math.PI;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.78), 250, 380);
    const cvS = k.canvas(left, { height: H, drag: true }), cvP = k.canvas(right, { height: H });
    const view = TS.view3({ yaw: 0.9, pitch: 0.5 });
    const P = k.plot(cvP, { x: [0, 2.3], y: [0, 3.2], xlabel: "area of the loop, L\u00b2", ylabel: "holonomy angle, radians" });
    const sL = k.slider(ui.controls, { label: "side L of the square", min: 0.05, max: 1.5, step: 0.01, value: opts.L || 0.9, fmt: (v) => v.toFixed(2) });
    const sS = k.slider(ui.controls, { label: "strength s of the potential", min: 0.4, max: 1.6, step: 0.02, value: opts.s || 1, fmt: (v) => v.toFixed(2) });
    const ro = k.readout(ui.readout);
    const EX = [1, 0, 0], EY = [0, 1, 0];
    const V0 = v3.unit([0.55, 0.45, 0.7]);
    // transport along a leg: moving by +L in x multiplies by exp(−sL T₁), a rotation about x by −sL, and so on
    const legs = (s, L) => [[EX, -s * L], [EY, -s * L], [EX, s * L], [EY, s * L]];
    const holonomy = (s, L) => {
      const f = (w) => legs(s, L).reduce((u, [ax, an]) => v3.rot(u, ax, an), w);
      const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(f);
      const tr = cols[0][0] + cols[1][1] + cols[2][2];
      return { angle: Math.acos(M.clamp((tr - 1) / 2, -1, 1)), f };
    };

    function draw() {
      const c = k.colors(), L = sL.value, s = sS.value, hol = holonomy(s, L);
      // the internal vector on its sphere
      {
        const ctx = cvS.ctx, W = cvS.width, Hh = cvS.height, R = Math.min(W, Hh) * 0.36, cx = W / 2, cy = Hh / 2 + 4;
        const S = (w) => { const p = view.to(w); return [cx + p[0] * R, cy - p[1] * R, p[2]]; };
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, Hh); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
        const path = (f, n, col, wd, dash) => {
          let prev = S(f(0));
          for (let i = 1; i <= n; i++) {
            const q = S(f(i / n)), front = prev[2] + q[2] > 0;
            ctx.strokeStyle = front ? col : c.alpha(col, 0.28); ctx.lineWidth = wd; ctx.setLineDash(dash || []);
            ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); prev = q;
          }
          ctx.setLineDash([]);
        };
        for (const z of [-0.6, 0, 0.6]) path((t) => { const r = Math.sqrt(1 - z * z); return [r * Math.cos(2 * PI * t), r * Math.sin(2 * PI * t), z]; }, 72, c.rule2, 1);
        for (let j = 0; j < 4; j++) path((t) => { const th = 2 * PI * t, ph = (j * PI) / 4; return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; }, 72, c.rule2, 1);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * PI); ctx.stroke();
        let v = V0;
        legs(s, L).forEach(([ax, an], i) => { const from = v; path((t) => v3.rot(from, ax, an * t), 30, c.series[i % 2], 2.4); v = v3.rot(from, ax, an); });
        const gapAxis = v3.cross(v, V0), gl = v3.len(gapAxis);
        if (gl > 1e-9) { const ang = Math.atan2(gl, v3.dot(v, V0)), ax = v3.mul(gapAxis, 1 / gl), from = v; path((t) => v3.rot(from, ax, ang * t), 20, c.series[2], 2, [4, 4]); }
        const dot = (w, fill, r) => { const p = S(w); ctx.fillStyle = p[2] > 0 ? fill : c.alpha(fill, 0.35); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * PI); ctx.fill(); };
        dot(v, c.series[2], 5); dot(V0, c.ink, 5.5);
        // the loop in the base, as an inset
        const q = Math.min(54, W * 0.16), ox = 12, oy = 12, a = M.clamp(L / 1.5, 0.12, 1) * q;
        ctx.strokeStyle = c.rule2; ctx.lineWidth = 1; ctx.strokeRect(ox + 0.5, oy + 0.5, q, q);
        const x0 = ox + 6, y0 = oy + q - 6;
        const side = Math.max(6, a - 8);
        const cor = [[x0, y0], [x0 + side, y0], [x0 + side, y0 - side], [x0, y0 - side], [x0, y0]];
        for (let i = 0; i < 4; i++) { ctx.strokeStyle = c.series[i % 2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cor[i][0], cor[i][1]); ctx.lineTo(cor[i + 1][0], cor[i + 1][1]); ctx.stroke(); }
        ctx.font = TS.font(11.5); ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText("the loop in the base", ox + q + 8, oy + 2);
        ctx.fillText("the internal vector, below", ox + q + 8, oy + 18);
      }
      // holonomy angle against area
      {
        const F = s * s;
        P.clear().frame();
        const as = M.linspace(0.0004, 2.3, 140);
        P.line(as, as.map((a) => F * a), { color: c.series[0], width: 1.6, dash: [5, 4] });
        P.line(as, as.map((a) => holonomy(s, Math.sqrt(a)).angle), { color: c.ink, width: 2.2 });
        P.vline(L * L, { color: c.muted, dash: [3, 3] });
        P.dot(L * L, hol.angle, { color: c.series[2], r: 5 });
        const f = (v, d) => v.toFixed(d).replace("-", "\u2212");
        ro.set("h", "holonomy angle =", f(hol.angle, 4));
        ro.set("fa", "$|F|\\times$ area $= s^2L^2$ =", f(F * L * L, 4));
        ro.set("r", "angle / area =", f(hol.angle / (L * L), 4));
        ro.set("F", "$|F| = s^2$ =", f(F, 4));
      }
    }
    view.attach(k, cvS, draw);
    k.key(ui.key, [
      { label: "legs along $x$", color: k.colors().series[0] },
      { label: "legs along $y$", color: k.colors().series[1] },
      { label: "what the round trip did", color: k.colors().series[2], dash: [4, 4] },
      { label: "exact holonomy angle", color: k.colors().ink },
      { label: "$|F|\\times$ area", color: k.colors().series[0], dash: [5, 4] },
    ]);
    sL.on(draw); sS.on(draw);
    cvS.onResize = draw; cvP.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: running.js */
(function(){
/* Running couplings at one loop. Everything here is "1/coupling is piecewise linear in ln μ":
     φ⁴:   μ dλ/dμ = 3λ²/16π²                 →  1/λ(μ) = 1/λ(μ0) − (3/16π²) ln(μ/μ0)
     QED:  μ dα/dμ = (2α²/3π) Σ N_c Q_f²       →  1/α(μ) = 1/α(μ0) − (2/3π) Σ N_c Q_f² ln(μ/μ0)
     QCD:  μ dα_s/dμ = −β0 α_s²/2π, β0 = 11 − 2n_f/3  →  1/α_s(μ) = 1/α_s(μ0) + (β0/2π) ln(μ/μ0)
     SM:   1/α_i(μ) = 1/α_i(M_Z) − (b_i/2π) ln(μ/M_Z),  b = (41/10, −19/6, −7), α_1 = (5/3) α_Y.
   Thresholds: a fermion of mass m is switched on at μ = m (one-loop matching, continuous coupling). */
TS.sim("running", {
  title: "Running couplings at one loop",
  hint: "pick a theory; hover the plot for values",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI;
    const MZ = 91.1876, ME = 0.000510999, MMU = 0.1056584, MTAU = 1.77686, MC = 1.27, MB = 4.18, MT = 172.7, MLIGHT = 0.3;
    const A_QED = 137.036, AS_MZ = 0.1180;
    const SM_INV = [59.02, 29.59, 8.475], SM_B = [41 / 10, -19 / 6, -7];
    const b0 = (n) => 11 - (2 * n) / 3;

    /* Integrate d(1/α)/d ln μ = slope(μ) from (ref, refInv) to x; slope is piecewise constant with breaks. */
    function runner(ref, refInv, breaks, slopeAt) {
      const cuts = breaks.map(Math.log);
      return (x) => {
        const a = Math.log(ref), b = Math.log(x), lo = Math.min(a, b), hi = Math.max(a, b);
        let cur = lo, acc = 0;
        for (const c of cuts.filter((t) => t > lo && t < hi).concat([hi])) { acc += slopeAt(Math.exp(0.5 * (cur + c))) * (c - cur); cur = c; }
        return refInv + (b >= a ? acc : -acc);
      };
    }
    function zeroOf(inv, lo, hi) {           // bisection in ln μ for 1/α = 0 (assumes a sign change)
      let a = Math.log(lo), b = Math.log(hi), fa = inv(lo);
      if (fa * inv(hi) > 0) return NaN;
      for (let i = 0; i < 200; i++) { const m = 0.5 * (a + b), fm = inv(Math.exp(m)); if (fm * fa > 0) { a = m; fa = fm; } else b = m; }
      return Math.exp(0.5 * (a + b));
    }

    /* ---- the theories ---- */
    const QED_F = [[ME, 1, "e"], [MMU, 1, "μ"], [MTAU, 1, "τ"], [MLIGHT, 4 / 3, ""], [MLIGHT, 1 / 3, ""], [MLIGHT, 1 / 3, "u d s"], [MC, 4 / 3, "c"], [MB, 1 / 3, "b"], [MT, 4 / 3, "t"]];
    const qedAll = runner(ME, A_QED, [...new Set(QED_F.map((f) => f[0]))].sort((x, y) => x - y),
      (mu) => -(2 / (3 * PI)) * QED_F.reduce((s, f) => s + (mu > f[0] ? f[1] : 0), 0));
    const qedE = (mu) => (mu > ME ? A_QED - (2 / (3 * PI)) * Math.log(mu / ME) : A_QED);
    const nfAt = (mu) => 3 + (mu > MC) + (mu > MB) + (mu > MT);
    const qcd = runner(MZ, 1 / AS_MZ, [MC, MB, MT], (mu) => b0(nfAt(mu)) / (2 * PI));
    const qcdFixed = (n) => (mu) => 1 / AS_MZ + (b0(n) / (2 * PI)) * Math.log(mu / MZ);
    const phi = (l0) => (mu) => 1 / l0 - (3 / (16 * PI * PI)) * Math.log(mu);
    const sm = (i) => (mu) => SM_INV[i] - (SM_B[i] / (2 * PI)) * Math.log(mu / MZ);

    /* ---- card ---- */
    const ui = k.card({});
    const cv = k.canvas(ui.stage, { height: (w) => M.clamp(Math.round(w * 0.5), 280, 440) });
    const P = k.plot(cv, { xlog: true, x: [1, 10], y: [0, 1], pad: { t: 26, r: 18, l: 68 } });
    const preset0 = ["phi4", "qed", "qcd", "sm"].includes(opts.preset) ? opts.preset : "qcd";
    const theory = k.select(ui.controls, { label: "theory", id: "theory", value: preset0, options: [
      { value: "phi4", label: "φ⁴ scalar" }, { value: "qed", label: "QED" }, { value: "qcd", label: "QCD" }, { value: "sm", label: "Standard Model gauge couplings" }] });
    const view = k.select(ui.controls, { label: "plot", id: "view", value: preset0 === "sm" ? "inv" : "a", options: [
      { value: "a", label: "the coupling" }, { value: "inv", label: "1 / coupling (straight lines)" }] });
    const lam = k.slider(ui.controls, { label: "$\\lambda$ at $\\mu_0=1$", id: "lam", min: 0.1, max: 10, value: opts.lambda || 1, log: true, fmt: (v) => v.toFixed(2) });
    const far = k.check(ui.controls, { label: "zoom out to the Landau poles", id: "far", value: !!opts.far });
    const nf = k.slider(ui.controls, { label: "what if $n_f$ were", id: "nf", min: 0, max: 20, step: 1, value: opts.nf != null ? opts.nf : 5, fmt: (v) => String(Math.round(v)) });
    const ro = k.readout(ui.readout);

    function sync() {
      const t = theory.value;
      lam.el.style.display = t === "phi4" ? "" : "none";
      far.el.style.display = t === "qed" ? "" : "none";
      nf.el.style.display = t === "qcd" ? "" : "none";
    }

    /* Build the current scene: curves (as 1/coupling), ranges, markers, readouts. */
    function scene() {
      const c = k.colors(), t = theory.value, inv = view.value === "inv";
      const S = { curves: [], marks: [], dots: [], poles: [], notes: [], ro: [] };
      if (t === "phi4") {
        const l0 = lam.value, f = phi(l0), pole = Math.exp(16 * PI * PI / (3 * l0));
        S.x = [1e-6, 1e30]; S.xlabel = "energy scale μ (log scale, units of μ₀)"; S.sym = "λ";
        S.curves.push({ f, label: "$\\lambda(\\mu)$, $\\beta=3\\lambda^2/16\\pi^2$", plain: "λ", color: c.series[0] });
        S.y = inv ? [0, f(1e-6) * 1.08] : [0, 3 * l0];
        if (pole < S.x[1]) S.poles.push({ x: pole, label: "Landau pole" });
        S.dots.push({ x: 1, f, color: c.series[0] });
        S.ro.push(["Landau pole $\\mu_0\\,e^{16\\pi^2/3\\lambda}$ =", TS.fmt(pole, 3) + " μ₀"]);
        S.ro.push(["$\\beta(\\lambda)$ at $\\mu_0$ =", TS.fmt(3 * l0 * l0 / (16 * PI * PI), 3)]);
      } else if (t === "qed") {
        const zoom = far.value;
        S.x = zoom ? [1e-4, 1e300] : [1e-4, 1e3]; S.xlabel = "energy scale μ (GeV, log scale)"; S.sym = "α";
        if (zoom) S.xticks = [1, 1e50, 1e100, 1e150, 1e200, 1e250, 1e300];
        S.curves.push({ f: qedE, label: "electron loops only", plain: "electron only", color: c.series[0] });
        S.curves.push({ f: qedAll, label: "all charged leptons and quarks (thresholds approximate)", plain: "all charged fermions", color: c.series[1] });
        S.y = zoom ? (inv ? [0, 142] : [0, 0.03]) : (inv ? [125.5, 138] : [1 / 138, 1 / 125.5]);
        const pE = ME * Math.exp(A_QED * 3 * PI / 2), pAll = zeroOf(qedAll, MT, 1e200);
        if (pE < S.x[1]) S.poles.push({ x: pE, label: "pole (e only)" });
        if (pAll < S.x[1]) S.poles.push({ x: pAll, label: "pole (all)" });
        if (!zoom) QED_F.forEach((f) => { if (f[2]) S.marks.push({ x: f[0], label: f[2] }); });
        S.dots.push({ x: MZ, f: qedAll, color: c.series[1] });
        S.ro.push(["$1/\\alpha(M_Z)$, all fermions =", qedAll(MZ).toFixed(2) + "  (measured ≈ 128 to 129)"]);
        S.ro.push(["$1/\\alpha(M_Z)$, electron only =", qedE(MZ).toFixed(2)]);
        S.ro.push(["Landau pole, electron only =", TS.fmt(pE, 2) + " GeV"]);
        S.ro.push(["Landau pole, all fermions ≈", TS.fmt(pAll, 2) + " GeV"]);
      } else if (t === "qcd") {
        const n = Math.round(nf.value), fx = qcdFixed(n), B = b0(n);
        S.x = [0.1, 1e19]; S.xlabel = "energy scale μ (GeV, log scale)"; S.sym = "αₛ";
        S.curves.push({ f: qcd, label: "QCD with quark thresholds at $m_c, m_b, m_t$", plain: "QCD (thresholds)", color: c.series[0] });
        S.curves.push({ f: fx, label: `what if $n_f=${n}$ at all scales`, plain: `${n} flavours, fixed`, color: c.series[1], dash: [6, 5] });
        S.y = inv ? [0, 56] : [0, 0.7];
        [[MC, "c"], [MB, "b"], [MT, "t"]].forEach(([x, l]) => S.marks.push({ x, label: l, bottom: true }));
        const L3 = zeroOf(qcd, 0.01, MC);
        S.poles.push({ x: L3, label: "Λ(QCD)" });
        const pf = zeroOf(fx, 1e-30, 1e200);
        if (Number.isFinite(pf) && pf > S.x[0] && pf < S.x[1] && Math.abs(pf - L3) / L3 > 0.02) S.poles.push({ x: pf, label: B > 0 ? `Λ (${n} flavours)` : `Landau pole (${n} flavours)`, color: c.series[1] });
        S.dots.push({ x: MZ, f: qcd, color: c.series[0] });
        S.ro.push(["$\\alpha_s(m_\\tau)$ =", (1 / qcd(MTAU)).toFixed(3)]);
        S.ro.push(["$\\alpha_s(m_b)$ =", (1 / qcd(MB)).toFixed(3)]);
        S.ro.push(["$\\alpha_s(m_t)$ =", (1 / qcd(MT)).toFixed(4)]);
        S.ro.push(["one-loop $\\Lambda^{(5)}$ =", (1000 * MZ * Math.exp(-2 * PI / (b0(5) * AS_MZ))).toFixed(0) + " MeV"]);
        S.ro.push(["$\\alpha_s$ blows up at $\\Lambda^{(3)}$ =", (1000 * L3).toFixed(0) + " MeV"]);
        S.ro.push([`what if: $\\beta_0=11-\\tfrac23 n_f$ =`, `${B.toFixed(2)}  (${B > 0 ? "asymptotically free" : B < 0 ? "not free: grows at high energy" : "no running"}; zero at 16.5 flavours)`]);
      } else {
        S.x = [10, 1e19]; S.xlabel = "energy scale μ (GeV, log scale)"; S.sym = "α";
        const names = ["$\\alpha_1=\\tfrac53\\alpha_Y$  (b = 41/10)", "$\\alpha_2$, SU(2)  (b = −19/6)", "$\\alpha_3=\\alpha_s$, SU(3)  (b = −7)"];
        for (let i = 0; i < 3; i++) S.curves.push({ f: sm(i), label: names[i], plain: ["α₁", "α₂", "α₃"][i], color: c.series[i], x0: MZ });
        S.y = inv ? [0, 64] : [0, 0.125];
        const pairs = [[0, 1, "α₁ = α₂"], [1, 2, "α₂ = α₃"], [0, 2, "α₁ = α₃"]];
        for (const [i, j, lab] of pairs) {
          const tt = (SM_INV[i] - SM_INV[j]) / ((SM_B[i] - SM_B[j]) / (2 * PI)), x = MZ * Math.exp(tt);
          S.dots.push({ x, f: sm(i), color: c.ink, hollow: true });
          S.ro.push([`${lab} at`, `${TS.fmt(x, 2)} GeV  (1/α = ${sm(i)(x).toFixed(1)})`]);
        }
        S.notes.push("one loop, all SM particles active from M(Z) up");
      }
      return S;
    }

    let lastKey = "";
    function draw() {
      const c = k.colors(), inv = view.value === "inv", S = scene();
      const val = (f) => (x) => { const v = f(x); return inv ? v : v > 0 ? 1 / v : NaN; };
      const ylab = inv ? `1 / ${S.sym}` : S.sym;
      P.set({ x: S.x, y: S.y, xlabel: S.xlabel, ylabel: ylab, xticks: S.xticks || null }).clear().frame();
      const R = P.rect;
      cv.ctx.font = `11px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;
      let lastRight = -Infinity, row = 0;
      for (const m of [...S.marks].sort((u, v) => u.x - v.x)) {   // stagger labels that would collide
        P.vline(m.x, { color: c.muted, dash: [2, 4] });
        const w = cv.ctx.measureText(m.label).width, X = P.X(m.x);
        row = X - w / 2 < lastRight + 3 ? 1 - row : 0;
        if (row === 0 || X - w / 2 >= lastRight + 3) lastRight = X + w / 2; else lastRight = Math.max(lastRight, X + w / 2);
        const off = 9 + 13 * row;
        if (m.bottom) P.text(m.x, S.y[0], m.label, { dy: -off, align: "center", size: 11, color: c.muted });
        else P.text(m.x, S.y[1], m.label, { dy: off, align: "center", size: 11, color: c.muted });
      }
      for (const p of S.poles) {
        P.vline(p.x, { color: p.color || c.mark, dash: [5, 4], width: 1.5 });
        const right = P.X(p.x) > R.r - 120;
        P.text(p.x, S.y[0] + 0.07 * (S.y[1] - S.y[0]), p.label, { dx: right ? -6 : 6, align: right ? "right" : "left", size: 11, color: p.color ? c.ink2 : c.mark });
      }
      if (theory.value === "qcd") {                                // n_f labels between thresholds
        const segs = [[S.x[0], MC, "3"], [MC, MB, "4"], [MB, MT, "5"], [MT, S.x[1], "6"]];
        P.text(R.l, R.t - 13, "flavours", { px: true, align: "right", dx: -6, size: 11, color: c.ink2 });
        for (const [a, b, n] of segs) P.text(Math.sqrt(a * b), S.y[1], n, { dy: -13, align: "center", size: 11, color: c.ink2 });
      }
      for (const cu of S.curves) P.fn(val(cu.f), { color: cu.color, width: 2.25, dash: cu.dash, x0: cu.x0, n: 900 });
      for (const d of S.dots) { const y = val(d.f)(d.x); if (Number.isFinite(y)) P.dot(d.x, y, { color: d.color, r: 4.5, hollow: d.hollow }); }
      if (theory.value === "qcd") P.text(MZ, val(qcd)(MZ), "αₛ = 0.1180 at M(Z)", { dx: 8, dy: inv ? 12 : -12, size: 11, color: c.ink });
      if (theory.value === "qed") P.text(MZ, val(qedAll)(MZ), "M(Z)", { dx: 0, dy: inv ? 14 : -14, align: "center", size: 11, color: c.ink });
      if (theory.value === "sm") P.text(MZ, S.y[1], "M(Z)", { dy: 9, align: "center", size: 11, color: c.muted });
      for (const n of S.notes) P.text(R.r - 4, R.t + 12, n, { px: true, align: "right", size: 11, color: c.muted });

      k.key(ui.key, S.curves.map((cu) => ({ label: cu.label, color: cu.color, dash: !!cu.dash })));
      const key = theory.value + view.value;
      if (key !== lastKey) { ro.clear(); lastKey = key; }
      S.ro.forEach(([l, v], i) => ro.set("r" + i + theory.value, l, v));
    }

    k.hover(cv, P, (x) => {
      const S = scene(), inv = view.value === "inv";
      const rows = S.curves.map((cu) => {
        if (cu.x0 && x < cu.x0) return null;
        const v = cu.f(x);
        const shown = inv ? v.toFixed(3) : v > 0 ? TS.fmt(1 / v, 4) : "∞ (past the pole)";
        return { label: cu.plain, value: shown, color: cu.color };
      }).filter(Boolean);
      const extra = theory.value === "qcd" ? `, ${nfAt(x)} active flavours` : "";
      rows.push({ label: `μ = ${TS.fmt(x, 3)}${theory.value === "phi4" ? " μ₀" : " GeV"}${extra}`, value: "", color: null });
      return rows;
    });

    theory.on(() => { view.set(theory.value === "sm" ? "inv" : "a", true); sync(); draw(); });
    view.on(draw); lam.on(draw); far.on(draw); nf.on(draw);
    cv.onResize = draw;
    k.onTheme(draw);
    sync();
    draw();
  },
});

})();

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

/* sim: tangent.js */
(function(){
/* One tangent vector seen in two charts of the punctured plane: Cartesian (x, y) and polar (r, θ).
   The curve and its velocity are the same object; the pair of components is not. */
TS.sim("tangent", {
  title: "One tangent vector, two charts",
  hint: "drag the point, or the tip of the arrow",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.86), 250, 400);
    const cvL = k.canvas(left, { height: H, drag: true }), cvR = k.canvas(right, { height: H });
    const PI = Math.PI;
    const pL = k.plot(cvL, { x: [-3, 3], y: [-3, 3], xlabel: "x", ylabel: "y", grid: false });
    const pR = k.plot(cvR, { x: [0, 4.3], y: [-PI, PI], xlabel: "r", ylabel: "\u03b8", grid: false,
      yticks: [-PI, -PI / 2, 0, PI / 2, PI], yfmt: (v) => ["\u2212\u03c0", "\u2212\u03c0/2", "0", "\u03c0/2", "\u03c0"][Math.round(v / (PI / 2)) + 2] });
    const FN = {
      r2: { label: "f = x\u00b2 + y\u00b2", f: (x, y) => x * x + y * y, g: (x, y) => [2 * x, 2 * y] },
      x: { label: "f = x", f: (x) => x, g: () => [1, 0] },
      xy: { label: "f = x y", f: (x, y) => x * y, g: (x, y) => [y, x] },
      th: { label: "f = \u03b8, the polar angle", f: (x, y) => Math.atan2(y, x), g: (x, y) => [-y / (x * x + y * y), x / (x * x + y * y)] },
    };
    const sel = k.select(ui.controls, { label: "test function", options: Object.keys(FN).map((v) => ({ value: v, label: FN[v].label })), value: opts.f || "r2" });
    const bend = k.slider(ui.controls, { label: "bend of the curve", min: -1.5, max: 1.5, step: 0.05, value: opts.bend == null ? 0.6 : opts.bend, fmt: (v) => v.toFixed(2).replace("-", "\u2212") });
    const ro = k.readout(ui.readout);
    const st = { p: opts.p || [1.4, 0.9], v: opts.v || [-0.6, 1.1] };
    let grab = null;

    const arrow = (ctx, x0, y0, x1, y1, col, w) => {
      const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), hd = Math.min(10, L * 0.45);
      ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w || 2.2; ctx.lineCap = "round"; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * hd * 0.7, y1 - Math.sin(a) * hd * 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - hd * Math.cos(a - 0.42), y1 - hd * Math.sin(a - 0.42)); ctx.lineTo(x1 - hd * Math.cos(a + 0.42), y1 - hd * Math.sin(a + 0.42)); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    // the curve through p with velocity v at t = 0; the bend changes the curve but not its velocity there
    const curve = (t) => {
      const [px, py] = st.p, [vx, vy] = st.v, b = bend.value;
      return [px + t * vx - 0.5 * b * t * t * vy, py + t * vy + 0.5 * b * t * t * vx];
    };

    function draw() {
      const c = k.colors(), [px, py] = st.p, [vx, vy] = st.v;
      const r = Math.hypot(px, py), th = Math.atan2(py, px);
      const vr = (px * vx + py * vy) / r, vth = (px * vy - py * vx) / (r * r);
      const colV = c.series[0], colC = c.ink;

      // left: the plane with both coordinate grids
      pL.clear();
      pL.clip((ctx) => {
        ctx.lineWidth = 1; ctx.setLineDash([]);
        ctx.strokeStyle = c.rule;
        for (let g = -3; g <= 3; g++) { ctx.beginPath(); ctx.moveTo(pL.X(g), pL.Y(-3)); ctx.lineTo(pL.X(g), pL.Y(3)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(pL.X(-3), pL.Y(g)); ctx.lineTo(pL.X(3), pL.Y(g)); ctx.stroke(); }
        ctx.strokeStyle = c.alpha(c.series[1], 0.5);
        const sc = pL.X(1) - pL.X(0);
        for (let rr = 1; rr <= 4; rr++) { ctx.beginPath(); ctx.arc(pL.X(0), pL.Y(0), rr * sc, 0, 2 * PI); ctx.stroke(); }
        for (let a = 0; a < 12; a++) { const t = (a * PI) / 6; ctx.beginPath(); ctx.moveTo(pL.X(0), pL.Y(0)); ctx.lineTo(pL.X(5 * Math.cos(t)), pL.Y(5 * Math.sin(t))); ctx.stroke(); }
      });
      pL.frame();
      const ts = M.linspace(-2.2, 2.2, 160), cs = ts.map(curve);
      pL.line(cs.map((q) => q[0]), cs.map((q) => q[1]), { color: colC, width: 1.6 });
      pL.clip((ctx) => arrow(ctx, pL.X(px), pL.Y(py), pL.X(px + vx), pL.Y(py + vy), colV));
      pL.dot(px, py, { color: c.ink, r: 5 });
      pL.dot(px + vx, py + vy, { color: colV, r: 4, hollow: true });
      pL.text(px, py, "p", { italic: true, dx: -12, dy: 12, color: c.ink });

      // right: the same picture read off in the polar chart
      pR.clear();
      pR.clip((ctx) => {
        ctx.lineWidth = 1; ctx.strokeStyle = c.alpha(c.series[1], 0.5);
        for (let rr = 1; rr <= 4; rr++) { ctx.beginPath(); ctx.moveTo(pR.X(rr), pR.Y(-PI)); ctx.lineTo(pR.X(rr), pR.Y(PI)); ctx.stroke(); }
        for (let a = -5; a <= 5; a++) { ctx.beginPath(); ctx.moveTo(pR.X(0), pR.Y((a * PI) / 6)); ctx.lineTo(pR.X(4.3), pR.Y((a * PI) / 6)); ctx.stroke(); }
      });
      pR.frame();
      // image of the curve, broken where the angle jumps across the cut
      let xs = [], ys = [], last = null;
      for (const q of cs) {
        const rr = Math.hypot(q[0], q[1]), tt = Math.atan2(q[1], q[0]);
        if (last != null && Math.abs(tt - last) > PI) { pR.line(xs, ys, { color: colC, width: 1.6 }); xs = []; ys = []; }
        xs.push(rr); ys.push(tt); last = tt;
      }
      pR.line(xs, ys, { color: colC, width: 1.6 });
      pR.clip((ctx) => arrow(ctx, pR.X(r), pR.Y(th), pR.X(r + vr), pR.Y(th + vth), colV));
      pR.dot(r, th, { color: c.ink, r: 5 });
      pR.text(r, th, "p", { italic: true, dx: -12, dy: 12, color: c.ink });

      const F = FN[sel.value], g = F.g(px, py);
      const vf = vx * g[0] + vy * g[1];
      // the same derivative from the polar components, using the chain rule in the polar chart
      const fr = g[0] * Math.cos(th) + g[1] * Math.sin(th), fth = -g[0] * py + g[1] * px;
      const n = (v) => v.toFixed(3).replace("-", "\u2212");
      ro.set("c", "Cartesian components $(v^x, v^y)$ =", `(${n(vx)}, ${n(vy)})`);
      ro.set("p", "polar components $(v^r, v^\\theta)$ =", `(${n(vr)}, ${n(vth)})`);
      ro.set("f1", "$v(f)$ from the Cartesian chart =", n(vf));
      ro.set("f2", "from the polar chart =", n(vr * fr + vth * fth));
    }
    const hit = (p) => {
      const tip = [pL.X(st.p[0] + st.v[0]), pL.Y(st.p[1] + st.v[1])], base = [pL.X(st.p[0]), pL.Y(st.p[1])];
      const dT = Math.hypot(p.x - tip[0], p.y - tip[1]), dB = Math.hypot(p.x - base[0], p.y - base[1]);
      return dT < 22 && dT <= dB ? "v" : "p";
    };
    const move = (p) => {
      const x = M.clamp(pL.ix(p.x), -2.9, 2.9), y = M.clamp(pL.iy(p.y), -2.9, 2.9);
      if (grab === "v") { st.v = [x - st.p[0], y - st.p[1]]; if (Math.hypot(st.v[0], st.v[1]) < 0.05) st.v = [0.05, 0]; }
      else { if (Math.hypot(x, y) < 0.3) return; st.p = [x, y]; }
      draw();
    };
    k.pointer(cvL, { down: (p) => { grab = hit(p); move(p); }, move, up: () => { grab = null; } });
    k.key(ui.key, [
      { label: "a curve through $p$", color: k.colors().ink },
      { label: "its velocity, the tangent vector $v$", color: k.colors().series[0] },
      { label: "lines of constant $r$ and $\\theta$", color: k.colors().series[1] },
    ]);
    sel.on(draw); bend.on(draw);
    cvL.onResize = draw; cvR.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();

/* sim: wf-flow.js */
(function(){
/* One-loop Wilson RG for the O(n) model in d = 4 − ε, in the plane of (r, u).
   Normalisation (momentum shell, cutoff Λ = 1, b = e^l):
     βH = ∫ d^dx [ ½(∇φ)² + ½ r₀ φ² + g (φ·φ)² ],   r = r₀/Λ²,   u = K_d Λ^{−ε} g,   K_d = S_{d−1}/(2π)^d
     dr/dl = 2r + 4(n+2) u/(1+r)
     du/dl = ε u − 4(n+8) u²/(1+r)²
   (Kardar, Statistical Physics of Fields, ch. 5; Tong, Statistical Field Theory §4.2 with u = g̃/8π².)
   With "expand" the denominators are expanded to the order the one-loop calculation controls:
     dr/dl = 2r + 4(n+2) u (1 − r),   du/dl = ε u − 4(n+8) u²,
   whose eigenvalues are exactly y_t = 2 − (n+2)ε/(n+8) and −ε.
   The Jacobian at the fixed point is taken by central differences of the vector field. */
TS.sim("wf-flow", {
  title: "The Wilson–Fisher fixed point",
  hint: "click or tap the flow to launch a trajectory",
  mount(root, opts, k) {
    const M = k.math;
    const NU3D = { 0: 0.5876, 1: 0.6300, 2: 0.6717, 3: 0.7116 };
    const NAMES = { 0: "polymers", 1: "Ising", 2: "XY", 3: "Heisenberg" };

    const ui = k.card({ cols: true });
    const left = k.h("div"), right = k.h("div");
    ui.stage.append(left, right);
    const H = (w) => M.clamp(Math.round(w * 0.86), 280, 430);
    const cvF = k.canvas(left, { height: H });
    const cvN = k.canvas(right, { height: H });
    const pF = k.plot(cvF, { x: [-0.7, 0.5], y: [-0.02, 0.04], xlabel: "r  (mass², units of Λ²)", ylabel: "u  (quartic coupling)" });
    const pN = k.plot(cvN, { x: [-0.5, 2], y: [0.45, 1.05], xlabel: "ε = 4 − d", pad: { l: 50 } });

    const epsS = k.slider(ui.controls, { label: "$\\epsilon=4-d$", min: -0.5, max: 2, step: 0.05, value: opts.eps != null ? opts.eps : 1, fmt: (v) => `${v.toFixed(2)}  (d = ${(4 - v).toFixed(2)})` });
    const nS = k.slider(ui.controls, { label: "$n$", min: 0, max: 10, step: 1, value: opts.n != null ? opts.n : 1, fmt: (v) => `${Math.round(v)}${NAMES[Math.round(v)] ? " (" + NAMES[Math.round(v)] + ")" : ""}` });
    const expand = k.check(ui.controls, { label: "expand 1/(1+r) (strict one loop)", value: !!opts.expand });
    k.button(ui.controls, "Clear trajectories", () => { trajs = []; draw(); });
    const ro = k.readout(ui.readout);

    /* ---------- the flow ---------- */
    const par = () => ({ n: Math.round(nS.value), eps: epsS.value, ex: expand.value });
    function field(p) {
      const a = 4 * (p.n + 2), b = 4 * (p.n + 8), e = p.eps;
      if (p.ex) return (r, u) => [2 * r + a * u * (1 - r), e * u - b * u * u];
      return (r, u) => { const q = 1 + r; return [2 * r + (a * u) / q, e * u - (b * u * u) / (q * q)]; };
    }
    function wfPoint(p) {
      const n = p.n, e = p.eps;
      if (p.ex) { const u = e / (4 * (n + 8)); return [(-4 * (n + 2) * u) / (2 - 4 * (n + 2) * u), u]; }
      const r = (-(n + 2) * e) / (2 * (n + 8) + (n + 2) * e);
      return [r, (e * (1 + r) * (1 + r)) / (4 * (n + 8))];
    }
    // numerical linearisation: central differences, then the eigen-decomposition of a 2×2 matrix
    function linearise(F, r, u) {
      const h = 1e-6, fr1 = F(r + h, u), fr0 = F(r - h, u), fu1 = F(r, u + h), fu0 = F(r, u - h);
      const A = [[(fr1[0] - fr0[0]) / (2 * h), (fu1[0] - fu0[0]) / (2 * h)], [(fr1[1] - fr0[1]) / (2 * h), (fu1[1] - fu0[1]) / (2 * h)]];
      const tr = A[0][0] + A[1][1], det = A[0][0] * A[1][1] - A[0][1] * A[1][0], disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
      const l1 = tr / 2 + disc, l2 = tr / 2 - disc;
      const vec = (lam) => { let v = Math.abs(A[0][1]) > 1e-14 ? [A[0][1], lam - A[0][0]] : Math.abs(A[1][0]) > 1e-14 ? [lam - A[1][1], A[1][0]] : lam === A[0][0] ? [1, 0] : [0, 1]; const m = Math.hypot(v[0], v[1]); return [v[0] / m, v[1] / m]; };
      return { A, l1, l2, v1: vec(l1), v2: vec(l2) };
    }
    const nuFlow = (p) => {
      if (p.eps <= 1e-9) return 0.5;
      const F = field(p), [r, u] = wfPoint(p);
      return 1 / linearise(F, r, u).l1;
    };
    const nu1 = (n, e) => 0.5 + ((n + 2) * e) / (4 * (n + 8));
    const nu2 = (n, e) => nu1(n, e) + ((n + 2) * (n * n + 23 * n + 60) * e * e) / (8 * Math.pow(n + 8, 3));

    // RK4 with a step fixed in data units (u measured in units of 1/(4(n+8))), so that every path,
    // and the bisection that locates the critical surface, uses identical arithmetic.
    function integrate(F, us, r, u, sign, maxL, stop) {
      const pts = [[r, u, 0]]; let l = 0, end = 0;
      const G = (rr, uu) => { const f = F(rr, uu); return [sign * f[0], sign * f[1]]; };
      for (let i = 0; i < 12000 && l < maxL; i++) {
        const f = G(r, u), dl = Math.min(0.03, 0.005 / Math.max(1e-12, Math.hypot(f[0], f[1] / us)));
        const k1 = f, k2 = G(r + 0.5 * dl * k1[0], u + 0.5 * dl * k1[1]), k3 = G(r + 0.5 * dl * k2[0], u + 0.5 * dl * k2[1]), k4 = G(r + dl * k3[0], u + dl * k3[1]);
        r += (dl / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
        u += (dl / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
        l += dl;
        if (!Number.isFinite(r) || !Number.isFinite(u)) break;
        pts.push([r, u, l]);
        if ((end = stop(r, u))) break;
      }
      return { pts, end };
    }
    // stop when the path leaves the window (with a margin) or reaches the 1 + r = 0 singularity
    const outside = (ex) => (r, u) => {
      const [x0, x1] = pF.opt.x, [y0, y1] = pF.opt.y, mx = 0.15 * (x1 - x0), my = 0.15 * (y1 - y0);
      return r < x0 - mx || r > x1 + mx || u < y0 - my || u > y1 + my || (!ex && 1 + r < 0.03) ? 1 : 0;
    };

    /* ---------- cached geometry for the current parameters ---------- */
    let geo = null, trajs = [];
    function build() {
      const p = par(), F = field(p), us = 1 / (4 * (p.n + 8));
      const wf = wfPoint(p), G = [0, 0];
      // keep both fixed points comfortably inside the window
      pF.set({ x: [Math.max(-2.6, Math.min(-0.7, wf[0] - 0.3)), 0.5], y: [-0.8 * us, Math.max(1.5 * us, wf[1] + 0.5 * us)] });
      const linG = linearise(F, 0, 0), linW = linearise(F, wf[0], wf[1]);
      const saddle = p.eps > 1e-9 ? wf : G, lin = p.eps > 1e-9 ? linW : linG;
      const out = outside(p.ex);
      const near = (pt, px) => (r, u) => out(r, u) || Math.hypot(pF.X(r) - pF.X(pt[0]), pF.Y(u) - pF.Y(pt[1])) < px;
      // the critical surface: the stable manifold of the saddle, by backward integration
      const vs = lin.v2, crit = [];
      for (const sgn of [1, -1]) {
        if (p.eps <= 1e-9 && sgn * vs[1] < 0) continue;            // at the Gaussian point keep only u > 0
        const path = integrate(F, us, saddle[0] + sgn * 1e-5 * vs[0], saddle[1] + sgn * 1e-5 * vs[1], -1, 60, saddle === wf ? near(G, 3) : out).pts;
        crit.push(path.map((q) => [q[0], q[1]]));
      }
      // the unstable manifold of the saddle (the renormalized trajectory)
      const vu = lin.v1, unst = [];
      for (const sgn of [1, -1]) {
        const path = integrate(F, us, saddle[0] + sgn * 1e-5 * vu[0], saddle[1] + sgn * 1e-5 * vu[1], 1, 60, out).pts;
        unst.push(path.map((q) => [q[0], q[1]]));
      }
      geo = { p, F, us, wf, G, linG, linW, saddle, lin, crit, unst, lines: streamlines(F, [G, wf]) };
    }

    // Fixed labels on the flow panel. Streamlines stop at their boxes, so no line or arrowhead runs through the text.
    const LAB_DIS = "→ disordered (high T)", LAB_ORD = "ordered (low T) ←", LAB_NEG = "u < 0: potential unbounded below";
    function labelBoxes() {
      const R = pF.rect, g = cvF.ctx, font = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      g.save();
      g.font = `12px ${font}`; const wD = g.measureText(LAB_DIS).width, wO = g.measureText(LAB_ORD).width;
      g.font = `11px ${font}`; const wN = g.measureText(LAB_NEG).width;
      g.restore();
      const px = 5, py = 9;
      return [
        [R.r - 6 - wD - px, R.t + 12 - py, R.r, R.t + 12 + py],
        [R.l, R.t + 12 - py, R.l + 6 + wO + px, R.t + 12 + py],
        [R.r - 6 - wN - px, R.b - 9 - py, R.r, R.b],
      ];
    }

    // Evenly spaced streamlines in screen space (after Jobard and Lefer, 1997).
    function streamlines(F, fps) {
      const R = pF.rect, dsep = R.w < 380 ? 16 : 19, dtest = 0.55 * dsep;
      const boxes = labelBoxes(), inBox = (X, Y) => boxes.some((b) => X > b[0] && X < b[2] && Y > b[1] && Y < b[3]);
      const sx = R.w / (pF.opt.x[1] - pF.opt.x[0]), sy = R.h / (pF.opt.y[1] - pF.opt.y[0]);
      const vel = (X, Y) => { const f = F(pF.ix(X), pF.iy(Y)); const vx = f[0] * sx, vy = -f[1] * sy, m = Math.hypot(vx, vy); return m > 0 && Number.isFinite(m) ? [vx / m, vy / m] : null; };
      const gw = Math.ceil(R.w / dsep) + 1, gh = Math.ceil(R.h / dsep) + 1;
      const grid = Array.from({ length: gw * gh }, () => []);
      const cell = (X, Y) => { const i = Math.floor((X - R.l) / dsep), j = Math.floor((Y - R.t) / dsep); return i < 0 || j < 0 || i >= gw || j >= gh ? -1 : j * gw + i; };
      const clear = (X, Y, d) => {
        const i = Math.floor((X - R.l) / dsep), j = Math.floor((Y - R.t) / dsep);
        for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
          if (a < 0 || b < 0 || a >= gw || b >= gh) continue;
          for (const q of grid[b * gw + a]) if ((q[0] - X) ** 2 + (q[1] - Y) ** 2 < d * d) return false;
        }
        return true;
      };
      const fpx = fps.map((f) => [pF.X(f[0]), pF.Y(f[1])]);
      const nearFP = (X, Y) => fpx.some((f) => Math.hypot(X - f[0], Y - f[1]) < 8);
      const seeds = [];
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) seeds.push([R.l + (i + 0.5) * dsep, R.t + (j + 0.5) * dsep]);
      const rnd = TS.rng(7);
      for (let i = seeds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
      const lines = [];
      for (const [X0, Y0] of seeds) {
        if (!clear(X0, Y0, dsep) || nearFP(X0, Y0) || inBox(X0, Y0)) continue;
        const trace = (dir) => {
          const pts = []; let X = X0, Y = Y0; const h = 1.6 * dir;
          for (let s = 0; s < 900; s++) {
            const a = vel(X, Y); if (!a) break;
            const b = vel(X + 0.5 * h * a[0], Y + 0.5 * h * a[1]); if (!b) break;
            X += h * b[0]; Y += h * b[1];
            if (X < R.l || X > R.r || Y < R.t || Y > R.b || nearFP(X, Y) || inBox(X, Y) || !clear(X, Y, dtest)) break;
            if (pts.length > 4) { const q = pts[pts.length - 4]; if (Math.hypot(q[0] - X, q[1] - Y) < 1) break; }
            pts.push([X, Y]);
          }
          return pts;
        };
        const fw = trace(1), bw = trace(-1).reverse();
        const pts = bw.concat([[X0, Y0]], fw);
        if (pts.length < 14) continue;
        for (const q of pts) { const c = cell(q[0], q[1]); if (c >= 0) grid[c].push(q); }
        lines.push(pts);
      }
      return lines;
    }

    /* ---------- drawing ---------- */
    function arrowHead(g, x0, y0, x1, y1, size) {
      const a = Math.atan2(y1 - y0, x1 - x0);
      g.beginPath();
      g.moveTo(x1 - size * Math.cos(a - 0.45), y1 - size * Math.sin(a - 0.45));
      g.lineTo(x1, y1);
      g.lineTo(x1 - size * Math.cos(a + 0.45), y1 - size * Math.sin(a + 0.45));
      g.stroke();
    }
    function polyline(g, pts, toPx) {
      g.beginPath(); let pen = false;
      for (const q of pts) { const [X, Y] = toPx(q); if (!Number.isFinite(X) || !Number.isFinite(Y)) { pen = false; continue; } if (pen) g.lineTo(X, Y); else { g.moveTo(X, Y); pen = true; } }
      g.stroke();
    }
    const dataPx = (q) => [pF.X(q[0]), pF.Y(q[1])];
    const TRAJ_COLORS = [0, 2, 3, 4, 6, 5];
    const SPEED = 2.2; // RG time l per second

    function drawFlow(now) {
      const c = k.colors(), g = cvF.ctx, p = geo.p;
      pF.clear();
      const R = pF.rect;
      // u < 0: the potential is unbounded below
      g.save(); g.fillStyle = c.alpha(c.muted, c.dark ? 0.1 : 0.07); g.fillRect(R.l, pF.Y(0), R.w, R.b - pF.Y(0)); g.restore();
      pF.frame();
      pF.hline(0, { color: c.muted, width: 1 }); pF.vline(0, { color: c.muted, width: 1, alpha: 0.5 });
      pF.text(pF.opt.x[1], pF.opt.y[0], LAB_NEG, { align: "right", dx: -6, dy: -9, size: 10, color: c.muted });
      // streamlines
      pF.clip(() => {
        g.lineWidth = 1.1; g.strokeStyle = c.alpha(c.muted, c.dark ? 0.6 : 0.55); g.lineJoin = "round"; g.lineCap = "round";
        for (const pts of geo.lines) {
          g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
          const m = Math.floor(pts.length / 2);
          if (pts.length > 24) arrowHead(g, pts[m - 2][0], pts[m - 2][1], pts[m + 1][0], pts[m + 1][1], 5);
        }
        // renormalized trajectory (unstable manifold of the saddle)
        g.strokeStyle = c.ink2; g.lineWidth = 1.6; g.setLineDash([5, 4]);
        for (const pts of geo.unst) polyline(g, pts, dataPx);
        g.setLineDash([]);
        // critical surface (stable manifold)
        g.strokeStyle = c.flow; g.lineWidth = 3;
        for (const pts of geo.crit) polyline(g, pts, dataPx);
        // arrowheads: along the critical surface towards the saddle, along the renormalized trajectory away from it
        // place by on-screen arc length (points crowd near a fixed point where the flow is slow)
        const arrowAt = (pts, frac, towardStart, size) => {
          const v = pts.map(dataPx).filter((q) => pF.inside(q[0], q[1]));
          if (v.length < 8) return;
          const cum = [0]; for (let i = 1; i < v.length; i++) cum.push(cum[i - 1] + Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]));
          const tot = cum[cum.length - 1]; if (tot < 60) return;
          let i = cum.findIndex((x) => x >= frac * tot); i = M.clamp(i, 1, v.length - 2);
          let j = i; while (j < v.length - 1 && cum[j] - cum[i] < 6) j++;
          if (towardStart) arrowHead(g, v[j][0], v[j][1], v[i][0], v[i][1], size); else arrowHead(g, v[i][0], v[i][1], v[j][0], v[j][1], size);
        };
        g.lineWidth = 2.5; g.strokeStyle = c.flow;
        for (const pts of geo.crit) arrowAt(pts, 0.4, true, 8);
        g.lineWidth = 1.6; g.strokeStyle = c.ink2;
        for (const pts of geo.unst) arrowAt(pts, 0.5, false, 7);
        // user trajectories, revealed in RG time
        trajs.forEach((t, i) => {
          const col = c.series[TRAJ_COLORS[i % TRAJ_COLORS.length]];
          const lmax = now == null ? Infinity : (now - t.born) * SPEED;
          const shown = t.pts.filter((q) => q[2] <= lmax);
          g.strokeStyle = col; g.lineWidth = 2; polyline(g, shown, dataPx);
          const head = shown[shown.length - 1];
          if (head && shown.length > 3) { const a = shown[Math.max(0, shown.length - 4)]; g.lineWidth = 2; arrowHead(g, pF.X(a[0]), pF.Y(a[1]), pF.X(head[0]), pF.Y(head[1]), 7); }
          const s0 = t.pts[0];
          g.beginPath(); g.arc(pF.X(s0[0]), pF.Y(s0[1]), 3.5, 0, 7); g.fillStyle = c.panel; g.fill(); g.lineWidth = 2; g.stroke();
        });
      });
      // labels for the curves
      const lab = (pts, frac, text, color, dy) => {
        const q = pts[Math.min(pts.length - 1, Math.floor(pts.length * frac))]; if (!q) return;
        const X = pF.X(q[0]), Y = pF.Y(q[1]);
        if (X < R.l + 20 || X > R.r - 20 || Y < R.t + 8 || Y > R.b - 8) return;
        pF.text(X, Y, text, { px: true, dx: 8, dy, size: 11, color });
      };
      const upper = geo.crit.reduce((a, b) => (b.length && b[b.length - 1][1] > (a[a.length - 1] || [0, -1])[1] ? b : a), []);
      if (upper.length) lab(upper.filter((q) => pF.Y(q[1]) > R.t + 14), 0.88, "critical surface", c.flow, 0);
      // fixed points
      const wf = geo.wf;
      pF.dot(0, 0, { color: c.mark, r: 5.5, hollow: p.eps > 1e-9 });
      pF.text(0, 0, "G", { dx: 9, dy: p.eps > 0 ? 12 : -12, size: 12, color: c.mark });
      if (Math.abs(p.eps) > 1e-9) {
        pF.dot(wf[0], wf[1], { color: c.mark, r: 5.5, hollow: p.eps < 0 });
        pF.text(wf[0], wf[1], "WF", { dx: 9, dy: p.eps > 0 ? -11 : 12, size: 12, color: c.mark });
      }
      // phases
      pF.text(R.r - 6, R.t + 12, LAB_DIS, { px: true, align: "right", size: 11, color: c.ink2 });
      pF.text(R.l + 6, R.t + 12, LAB_ORD, { px: true, align: "left", size: 11, color: c.ink2 });
    }

    function drawNu() {
      const c = k.colors(), p = geo.p, n = p.n;
      pN.clear().frame();
      { const g = cvN.ctx, R = pN.rect; g.save(); g.fillStyle = c.ink2; g.font = `italic 17px ${getComputedStyle(document.documentElement).getPropertyValue("--f-body")}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ν", 13, R.t + R.h / 2); g.restore(); }
      pN.hline(0.5, { color: c.muted, dash: [2, 3] });
      pN.text(-0.45, 0.5, "mean field ½", { dy: -9, size: 10, color: c.muted });
      pN.vline(0, { color: c.muted, width: 1 });
      pN.text(0, 1.05, "d = 4", { dx: 5, dy: 10, size: 10, color: c.muted });
      // ε-expansion
      pN.fn((e) => (e <= 0 ? 0.5 : nu1(n, e)), { color: c.series[1], width: 2, dash: [7, 5] });
      pN.fn((e) => (e <= 0 ? 0.5 : nu2(n, e)), { color: c.series[2], width: 2, dash: [2, 3] });
      // this flow, linearised numerically
      const xs = M.linspace(-0.5, 2, 126), ys = xs.map((e) => nuFlow({ n, eps: e, ex: p.ex }));
      pN.line(xs, ys, { color: c.series[0], width: 2.5 });
      // known values
      if (NU3D[n] != null) { pN.dot(1, NU3D[n], { color: c.ink, r: 4.5 }); pN.text(1, NU3D[n], `3D ${NAMES[n]}: ${NU3D[n].toFixed(4)}`, { dx: -9, dy: -10, align: "right", size: 11, color: c.ink }); }
      if (n === 1) { pN.dot(2, 1, { color: c.ink, r: 4.5 }); pN.text(2, 1, "2D Ising: 1", { align: "right", dx: -9, dy: 0, size: 11, color: c.ink }); }
      if (n === 0) { pN.dot(2, 0.75, { color: c.ink, r: 4.5 }); pN.text(2, 0.75, "2D: ¾", { align: "right", dx: -9, size: 11, color: c.ink }); }
      const e = p.eps, nuNow = nuFlow(p);
      pN.vline(e, { color: c.flow, width: 1.5 });
      pN.dot(e, nuNow, { color: c.series[0], r: 5 });
    }

    function readouts() {
      const p = geo.p, n = p.n, e = p.eps;
      const lw = geo.linW, lg = geo.linG;
      ro.set("g", "Gaussian point: eigenvalues", `${lg.l1.toFixed(3)}, ${lg.l2.toFixed(3)}  (2 and ε: ${e > 1e-9 ? "u relevant, flows away" : e < -1e-9 ? "u irrelevant, G is critical" : "u marginal"})`);
      if (Math.abs(e) < 1e-9) { ro.set("wf", "Wilson–Fisher point:", "merges with G at d = 4"); ro.set("y", "eigenvalues:", "—"); ro.set("nu", "$\\nu$ (this flow):", "0.5"); }
      else {
        ro.set("wf", "Wilson–Fisher point:", `r* = ${geo.wf[0].toFixed(4)}, u* = ${geo.wf[1].toFixed(5)}${e < 0 ? "  (u* < 0: unphysical)" : ""}`);
        ro.set("y", "its eigenvalues:", `y_t = ${lw.l1.toFixed(4)},  y₂ = −ω = ${lw.l2.toFixed(4)}`);
        ro.set("nu", "$\\nu=1/y_t$ (this flow):", e > 0 ? (1 / lw.l1).toFixed(4) : "0.5 (Gaussian point is the critical one)");
      }
      ro.set("eps", "ε-expansion of $\\nu$:", e > 0 ? `${nu1(n, e).toFixed(4)} at O(ε),  ${nu2(n, e).toFixed(4)} at O(ε²)` : "½ for d ≥ 4");
      ro.set("d3", "3D value of $\\nu$:", NU3D[n] != null ? `${NU3D[n].toFixed(4)} (${NAMES[n]}, ε = 1)` : "—");
    }

    function draw() {
      const now = performance.now() / 1000;
      drawFlow(trajs.length ? now : null);
      drawNu();
      readouts();
      const c = k.colors();
      k.key(ui.key, [
        { label: "critical surface (stable manifold)", color: c.flow },
        { label: "renormalized trajectory", color: c.ink2, dash: true },
        { label: "fixed points", color: c.mark, swatch: true },
        { label: "$\\nu$ from this flow", color: c.series[0] },
        { label: "$O(\\epsilon)$", color: c.series[1], dash: true },
        { label: "$O(\\epsilon^2)$", color: c.series[2], dash: true },
      ]);
    }
    const anim = k.loop(() => {
      const now = performance.now() / 1000;
      drawFlow(now);
      if (trajs.every((t) => (now - t.born) * SPEED > t.lmax)) anim.stop();
    }, { autoplay: false });

    function launch(r, u, born, preset) {
      const pts = integrate(geo.F, geo.us, r, u, 1, 40, outside(geo.p.ex)).pts;
      trajs.push({ pts, born, lmax: pts[pts.length - 1][2], preset: !!preset });
      while (trajs.length > 6) { const i = trajs.findIndex((t) => t.preset); trajs.splice(i >= 0 ? i : 0, 1); }
    }
    // Which phase does the flow from (r, u) end in? +1 disordered, −1 ordered.
    function fate(r, u) {
      const rw = geo.wf[0], ex = geo.p.ex;
      const res = integrate(geo.F, geo.us, r, u, 1, 80, (rr) => (rr - rw > 1.5 ? 1 : rr - rw < -1 || (!ex && 1 + rr < 0.05) ? -1 : 0));
      return res.end || (res.pts[res.pts.length - 1][0] > rw ? 1 : -1);
    }
    // r on the critical surface at height u, by bisection on the fate
    function criticalR(u) {
      let a = pF.opt.x[0] - 0.3, b = pF.opt.x[1] + 0.5;
      if (fate(a, u) !== -1 || fate(b, u) !== 1) return null;
      for (let i = 0; i < 40; i++) { const m = 0.5 * (a + b); if (fate(m, u) > 0) b = m; else a = m; }
      return 0.5 * (a + b);
    }
    function presets() {
      trajs = trajs.filter((t) => !t.preset);
      if (geo.p.eps <= 1e-9) return;
      // Start near the Gaussian point on either side of the critical surface, offset so that the
      // paths arrive within a few pixels of WF (the offset grows like e^{y_t l} on the way), and
      // once from strong coupling.
      const t0 = k.reducedMotion ? -1e3 : performance.now() / 1000 + 0.3;
      const uLo = 0.12 * geo.us * Math.min(1, geo.p.eps), uHi = pF.opt.y[1] * 0.9;
      const la = Math.log(Math.max(1.5, geo.wf[1] / uLo)) / geo.p.eps;
      const del = Math.max(3e-9, 5e-4 * Math.exp(-1.3 * geo.linW.l1 * la));
      const r1 = criticalR(uLo), r2 = criticalR(uHi);
      if (r1 != null) { launch(r1 + del, uLo, t0, true); launch(r1 - del, uLo, t0, true); }
      if (r2 != null && r2 + 0.01 > pF.opt.x[0]) launch(r2 + 0.01, uHi, t0, true);
    }
    function rebuild(resetPresets) {
      build();
      trajs = trajs.filter((t) => !(resetPresets && t.preset)).map((t) => { const pts = integrate(geo.F, geo.us, t.pts[0][0], t.pts[0][1], 1, 40, outside(geo.p.ex)).pts; return { pts, born: t.born, lmax: pts[pts.length - 1][2], preset: t.preset }; });
      if (resetPresets) presets();
      draw();
      if (trajs.length && !k.reducedMotion) anim.start();
    }
    k.pointer(cvF, {
      down: (pt) => {
        if (!pF.inside(pt.x, pt.y)) return;
        launch(pF.ix(pt.x), pF.iy(pt.y), performance.now() / 1000, false);
        if (k.reducedMotion) trajs[trajs.length - 1].born = -1e3;
        draw(); anim.start();
      },
    });
    epsS.on(() => rebuild(true));
    nS.on(() => rebuild(true));
    expand.on(() => rebuild(true));
    cvF.onResize = () => { if (geo) rebuild(false); };
    cvN.onResize = () => { if (geo) drawNu(); };
    k.onTheme(draw);
    build();
    presets();
    draw();
    if (trajs.length && !k.reducedMotion) anim.start();
  },
});

})();

/* sim: wick.js */
(function(){
/* The Wick contraction machine for φ⁴ theory.
   n four-legged vertices and E labelled external points give 4n+E legs. A perfect matching of the
   legs is one Wick contraction, and it draws a multigraph. All (4n+E−1)!! matchings are enumerated
   once per (n, E) and grouped twice: into labelled multigraphs (which vertex joins which), then into
   isomorphism classes (externals fixed, the n internal vertices permuted in all n! ways). A class
   reached by `count` matchings has weight count/((4!)^n n!) = 1/S, where S = |Aut| is its
   symmetry factor (orbit–stabiliser for the group of leg and vertex relabellings).
   Options: {"vertices":0-3, "external":0|2|4|6|8, "lock":["vertices","external"]}. */

const MAX_LEGS = 14;            // 13!! = 135135 matchings at most
const LIST_MAX = 120;           // above this many labelled classes, only shapes are listed
const CACHE = new Map();        // "n,E" -> analysis, shared by every wick figure on the site
const SUBS = "₀₁₂₃₄₅₆₇₈₉";
const sub = (k) => String(k).split("").map((d) => SUBS[+d]).join("");
const fact = (m) => { let r = 1; for (let q = 2; q <= m; q++) r *= q; return r; };
const dfact = (m) => { let r = 1; for (let q = m; q > 1; q -= 2) r *= q; return r; };
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
function frac(p, q) { if (p === 0) return "0"; const g = gcd(p, q); p /= g; q /= g; return q === 1 ? String(p) : `${p}/${q}`; }
function perms(n) {
  const out = [], a = [...Array(n).keys()];
  const go = (i) => { if (i === n) { out.push(a.slice()); return; } for (let j = i; j < n; j++) { [a[i], a[j]] = [a[j], a[i]]; go(i + 1); [a[i], a[j]] = [a[j], a[i]]; } };
  go(0);
  return out;
}

/* ---------------- enumeration and classification ---------------- */
function analyse(n, E) {
  const id = n + "," + E;
  if (CACHE.has(id)) return CACHE.get(id);
  const N = 4 * n + E, V = E + n, P = N >> 1;
  // leg h belongs to node owner[h]: externals 0..E−1, then vertex v owns legs E+4v … E+4v+3
  const owner = new Int32Array(N);
  for (let h = 0; h < N; h++) owner[h] = h < E ? h : E + ((h - E) >> 2);
  const used = new Uint8Array(N), codes = new Int32Array(P), tmp = new Array(P);
  const lab = new Map();
  let depth = 0;
  // a labelled multigraph is the sorted list of its edge codes a·V+b (a ≤ b)
  const keyOf = (src) => {
    for (let i = 0; i < P; i++) { const v = src[i]; let j = i - 1; while (j >= 0 && tmp[j] > v) { tmp[j + 1] = tmp[j]; j--; } tmp[j + 1] = v; }
    return String.fromCharCode.apply(null, tmp);
  };
  (function rec() {
    let i = 0;
    while (i < N && used[i]) i++;
    if (i === N) { const s = keyOf(codes); lab.set(s, (lab.get(s) || 0) + 1); return; }
    used[i] = 1;
    const a = owner[i] * V;               // owner is non-decreasing, so owner[i] ≤ owner[j] for j > i
    for (let j = i + 1; j < N; j++) {
      if (used[j]) continue;
      used[j] = 1; codes[depth++] = a + owner[j];
      rec();
      depth--; used[j] = 0;
    }
    used[i] = 0;
  })();

  const PS = perms(n);
  const decode = (s) => { const e = []; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); e.push([Math.floor(c / V), c % V]); } return e; };
  const relabel = (u, p) => (u < E ? u : E + p[u - E]);
  const canon = (edges) => {
    let best = null;
    for (const p of PS) {
      const cs = edges.map(([a, b]) => { const A = relabel(a, p), B = relabel(b, p); return A <= B ? A * V + B : B * V + A; }).sort((x, y) => x - y);
      const s = String.fromCharCode.apply(null, cs);
      if (best === null || s < best) best = s;
    }
    return best;
  };
  // shape: the class up to relabelling the externals too (externals are leaves, so only
  // "how many externals sit on each vertex" and "how many free lines" survive)
  const shapeKey = (edges) => {
    let best = null;
    for (const p of PS) {
      const ext = new Array(n).fill(0), loop = new Array(n).fill(0), mult = new Array(n * n).fill(0);
      let free = 0;
      for (const [a, b] of edges) {
        if (b < E) free++;
        else if (a < E) ext[p[b - E]]++;
        else if (a === b) loop[p[a - E]]++;
        else { const u = p[a - E], v = p[b - E]; mult[Math.min(u, v) * n + Math.max(u, v)]++; }
      }
      const s = [free, ...ext, ...loop, ...mult].join(",");
      if (best === null || s < best) best = s;
    }
    return best;
  };

  const byCanon = new Map(), raw = [], labCanon = new Map();
  for (const [s, count] of lab) {
    const c = canon(decode(s));
    labCanon.set(s, c);
    let cl = byCanon.get(c);
    if (!cl) { cl = { key: c, edges: decode(c), count: 0 }; byCanon.set(c, cl); raw.push(cl); }
    cl.count += count;
  }
  const denom = Math.pow(24, n) * fact(n);
  for (const cl of raw) {
    cl.S = Math.round(denom / cl.count);
    const par = [...Array(V).keys()];
    const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (const [a, b] of cl.edges) par[find(a)] = find(b);
    const roots = new Set(); for (let x = 0; x < V; x++) roots.add(find(x));
    cl.components = roots.size;
    cl.connected = roots.size === 1;
    cl.loops = cl.edges.length - V + roots.size;                   // first Betti number b₁
    cl.vacuum = [...roots].filter((r) => { for (let x = 0; x < E; x++) if (find(x) === r) return false; return true; }).length;
    cl.onePI = cl.connected && n >= 1 && bridgeless(cl.edges.filter(([a, b]) => a >= E && b >= E).map(([a, b]) => [a - E, b - E]), n);
    cl.shape = shapeKey(cl.edges);
  }
  const order = (a, b) => (b.connected - a.connected) || (b.onePI - a.onePI) || (a.loops - b.loops) || (a.S - b.S) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  raw.sort(order);
  raw.forEach((cl, i) => (cl.index = i));
  const labToClass = new Map();
  for (const [s, c] of labCanon) labToClass.set(s, byCanon.get(c).index);

  // shapes, each represented by its tidiest labelling
  const shapeMap = new Map(), shapes = [];
  for (const cl of raw) {
    let sh = shapeMap.get(cl.shape);
    if (!sh) { sh = { key: cl.shape, classes: [], count: 0 }; shapeMap.set(cl.shape, sh); shapes.push(sh); }
    sh.classes.push(cl.index); sh.count += cl.count;
  }
  for (const sh of shapes) {
    let best = null, bs = Infinity;
    for (const ci of sh.classes) { const s = tidiness(raw[ci].edges, E); if (s < bs - 1e-9) { bs = s; best = ci; } }
    const r = raw[best];
    Object.assign(sh, { rep: best, edges: r.edges, S: r.S, per: r.count, connected: r.connected, onePI: r.onePI, loops: r.loops, vacuum: r.vacuum, labellings: sh.classes.length });
  }
  shapes.sort(order);
  shapes.forEach((sh, i) => { sh.index = i; for (const ci of sh.classes) raw[ci].shapeIndex = i; });

  const out = { n, E, N, V, owner, total: dfact(N - 1), denom, classes: raw, shapes, labToClass };
  CACHE.set(id, out);
  return out;
}

// Is the graph on n vertices (self-loops allowed) connected with no bridge?
function bridgeless(edges, n) {
  const conn = (es) => {
    const par = [...Array(n).keys()];
    const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (const [a, b] of es) par[find(a)] = find(b);
    const r = find(0); for (let x = 1; x < n; x++) if (find(x) !== r) return false;
    return true;
  };
  if (!conn(edges)) return false;
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    if (a === b) continue;
    if (!conn(edges.filter((_, j) => j !== i))) return false;
  }
  return true;
}

/* Where the external points sit: x₁…x_{E/2} down the left side, the rest down the right. */
function extSlot(i, E) { const L = E >> 1; return i < L ? { side: 0, k: i, of: L } : { side: 1, k: i - L, of: E - L }; }

// A cheap score for how tidy a labelling looks (used to pick a shape's representative).
function tidiness(edges, E) {
  if (!E) return 0;
  const pos = (i) => { const s = extSlot(i, E); return [s.side * 1.6, s.of === 1 ? 0.5 : s.k / (s.of - 1)]; };
  const att = new Map(), segs = [];
  let score = 0;
  for (const [a, b] of edges) {
    if (b < E) { const p = pos(a), q = pos(b); score += (p[1] - q[1]) ** 2 + (p[0] === q[0] ? 1.2 : 0); segs.push([p, q]); }
    else if (a < E) { if (!att.has(b)) att.set(b, []); att.get(b).push(pos(a)); }
  }
  const cen = new Map();
  for (const [v, ps] of att) {
    const c = [ps.reduce((s, p) => s + p[0], 0) / ps.length * 0.6 + 0.32, ps.reduce((s, p) => s + p[1], 0) / ps.length];
    cen.set(v, c);
    const right = ps.filter((p) => p[0] > 0).length;
    score += 0.6 * Math.min(right, ps.length - right);   // a vertex's externals prefer one side
    for (const p of ps) { score += 0.5 * ((p[1] - c[1]) ** 2); segs.push([p, c]); }
  }
  for (const [a, b] of edges) if (a >= E && b >= E && a !== b && cen.has(a) && cen.has(b)) segs.push([cen.get(a), cen.get(b)]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (crosses(segs[i][0], segs[i][1], segs[j][0], segs[j][1])) score += 1;
  return score;
}
function crosses(p, q, r, s) {
  const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const near = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
  if (near(p, r) || near(p, s) || near(q, r) || near(q, s)) return false;
  const d1 = d(p, q, r), d2 = d(p, q, s), d3 = d(r, s, p), d4 = d(r, s, q);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/* ---------------- drawing a diagram ----------------
   Components without external points (vacuum bubbles) get a fixed template: one vertex, a path,
   or a triangle, set in a row. Components with external points get a small force layout in which
   the external points may slide up and down their own side. Self-loops point into free space. */
const LOOP_R = 8.5;
function graphInfo(edges, n, E) {
  const V = E + n, R = LOOP_R;
  const loopsAt = new Array(V).fill(0), adj = new Map();
  for (const [a, b] of edges) { if (a === b) loopsAt[a]++; else { const key = a * 64 + b; adj.set(key, (adj.get(key) || 0) + 1); } }
  const pairs = [...adj].map(([key, m]) => [Math.floor(key / 64), key % 64, m]);
  const nbrs = [...Array(V)].map(() => []);
  for (const [a, b, m] of pairs) { nbrs[a].push([b, m]); nbrs[b].push([a, m]); }
  const par = [...Array(V).keys()];
  const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (const [a, b] of edges) par[find(a)] = find(b);
  const extRoots = new Set(); for (let i = 0; i < E; i++) extRoots.add(find(i));
  const vac = [];
  for (let v = E; v < V; v++) { const r = find(v); if (extRoots.has(r)) continue; let c = vac.find((g) => g.r === r); if (!c) vac.push((c = { r, vs: [] })); c.vs.push(v); }
  const extInternal = []; for (let v = E; v < V; v++) if (extRoots.has(find(v))) extInternal.push(v);
  // vacuum bubbles get templates: one vertex, a pair, a path of three, or a triangle
  const boxes = vac.map((g) => {
    const vs = g.vs, k = vs.length;
    const P = [];
    if (k === 1) P.push([0, 0]);
    else if (k === 2) { const m = (nbrs[vs[0]].find(([u]) => u === vs[1]) || [0, 1])[1]; const d = m >= 3 ? 34 : 26; P.push([-d / 2, 0], [d / 2, 0]); }
    else {
      const adjv = (a, b) => nbrs[a].some(([u]) => u === b);
      if (adjv(vs[0], vs[1]) && adjv(vs[1], vs[2]) && adjv(vs[0], vs[2])) {
        const lp = vs.find((v) => loopsAt[v]);
        if (lp != null) { vs.splice(0, 3, lp, ...vs.filter((v) => v !== lp)); }
        const s = vs.some((v) => loopsAt[v]) ? 30 : 38;
        P.push([0, -s * 0.5], [-s * 0.55, s * 0.42], [s * 0.55, s * 0.42]);
      } else {                         // a path: the vertex adjacent to both others goes in the middle
        const mid = vs.find((v) => vs.every((u) => u === v || adjv(u, v)));
        const ends = vs.filter((v) => v !== mid);
        vs.splice(0, 3, ends[0], mid, ends[1]);
        P.push([-28, 0], [0, 0], [28, 0]);
      }
    }
    // loops point away from the vertex's neighbours (a lone figure-eight opens left and right)
    const ang = new Map();
    vs.forEach((v, i) => {
      if (!loopsAt[v]) return;
      if (loopsAt[v] === 2) { ang.set(v, [Math.PI, 0]); return; }
      let sx = 0, sy = 0;
      for (const [u, m] of nbrs[v]) { const j = vs.indexOf(u), dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], d = Math.hypot(dx, dy) || 1; sx += (m * dx) / d; sy += (m * dy) / d; }
      ang.set(v, [Math.hypot(sx, sy) < 0.3 ? -Math.PI / 2 : Math.atan2(-sy, -sx)]);
    });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    vs.forEach((v, i) => {
      const [x, y] = P[i];
      x0 = Math.min(x0, x - 4); x1 = Math.max(x1, x + 4); y0 = Math.min(y0, y - 4); y1 = Math.max(y1, y + 4);
      for (const a of ang.get(v) || []) { const cx = x + R * Math.cos(a), cy = y + R * Math.sin(a); x0 = Math.min(x0, cx - R - 1); x1 = Math.max(x1, cx + R + 1); y0 = Math.min(y0, cy - R - 1); y1 = Math.max(y1, cy + R + 1); }
    });
    return { vs, P, ang, w: x1 - x0, h: y1 - y0, x0, y0, y1 };
  });
  return { V, R, loopsAt, pairs, nbrs, find, extRoots, extInternal, boxes };
}
// height a diagram needs: room for the external points and what hangs off them, plus a strip of bubbles
function diagramHeight(edges, n, E) {
  const G = graphInfo(edges, n, E);
  const vacH = G.boxes.length ? Math.max(...G.boxes.map((b) => b.h)) + 8 : 0;
  if (!E) return Math.max(62, vacH + 22);
  const ni = G.extInternal.length;
  const content = E === 2 ? [0, 40, 52, 64][ni] : 18 * ((E >> 1) - 1) + [0, 22, 36, 46][ni];
  return 26 + content + vacH;
}
function layoutDiagram(edges, n, E, W, H) {
  const mx = 18, cx = W / 2;
  const { V, R, loopsAt, pairs, nbrs, find, extRoots, extInternal, boxes } = graphInfo(edges, n, E);
  const X = new Float64Array(V), Y = new Float64Array(V);
  const vacH = E && boxes.length ? Math.max(...boxes.map((b) => b.h)) + 8 : 0;   // a strip along the bottom
  const top = 13, bot = H - 13 - vacH;
  if (boxes.length) {
    const gap = 14, total = boxes.reduce((s, b) => s + b.w, 0) + gap * (boxes.length - 1);
    let x = cx - total / 2;
    const yc = E ? H - vacH / 2 - 5 : H / 2;
    for (const b of boxes) { b.vs.forEach((v, i) => { X[v] = x - b.x0 + b.P[i][0]; Y[v] = yc - (b.y0 + b.y1) / 2 + b.P[i][1]; }); x += b.w + gap; }
  }

  // ---- components with external points: force layout ----
  const slotY = (i) => { const s = extSlot(i, E); return s.of === 1 ? (top + bot) / 2 : top + ((bot - top) * s.k) / (s.of - 1); };
  for (let i = 0; i < E; i++) { X[i] = extSlot(i, E).side ? W - mx : mx; Y[i] = slotY(i); }
  if (extInternal.length) {
    const ph = []; for (const v of extInternal) for (let j = 0; j < loopsAt[v]; j++) ph.push(v);
    const M = V + ph.length, cy = (top + bot) / 2;
    const extOf = (v) => nbrs[v].filter(([u]) => u < E).map(([u]) => u);
    const run = (variant) => {
      const x = new Float64Array(M), y = new Float64Array(M);
      for (let i = 0; i < E; i++) { x[i] = X[i]; y[i] = Y[i]; }
      const flip = variant & 1 ? 1 : -1, jig = TS.rng(97 + variant * 31);
      const jit = () => (variant >= 4 ? (jig() - 0.5) * 30 : 0);
      extInternal.forEach((v, idx) => {
        const es = extOf(v);
        if (es.length) {
          const mxx = es.reduce((s, i) => s + x[i], 0) / es.length, myy = es.reduce((s, i) => s + y[i], 0) / es.length;
          x[v] = cx + (mxx - cx) * 0.45 + (idx - (extInternal.length - 1) / 2) * 4 + jit(); y[v] = myy + jit() * 0.5;
        } else { x[v] = cx + (idx - (extInternal.length - 1) / 2) * 18 * (variant & 2 ? -1 : 1) + jit(); y[v] = cy + flip * 22 + jit() * 0.5; }
      });
      ph.forEach((v, k) => { const a = variant >= 4 ? jig() * 2 * Math.PI : flip * (variant & 2 ? -1 : 1) * Math.PI / 2; x[V + k] = x[v] + R * Math.cos(a); y[V + k] = y[v] + R * Math.sin(a); });
      const fx = new Float64Array(M), fy = new Float64Array(M);
      const iters = 360;
      for (let it = 0; it < iters; it++) {
        const temp = 3.5 * (1 - it / iters) + 0.15;
        fx.fill(0); fy.fill(0);
        for (const [a, b, m] of pairs) {
          if (b < E || (a >= E && !extRoots.has(find(a)))) continue;  // free lines and bubbles do not move
          const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.max(0.5, Math.hypot(dx, dy));
          const L = a < E ? 28 : 22 + 8 * m, f = 0.09 * (d - L);
          fx[a] += (dx / d) * f; fy[a] += (dy / d) * f; fx[b] -= (dx / d) * f; fy[b] -= (dy / d) * f;
        }
        ph.forEach((v, k) => {
          const p = V + k, dx = x[p] - x[v], dy = y[p] - y[v], d = Math.max(0.5, Math.hypot(dx, dy)), f = 0.35 * (d - R - 1);
          fx[p] -= (dx / d) * f; fy[p] -= (dy / d) * f; fx[v] += (dx / d) * f * 0.3; fy[v] += (dy / d) * f * 0.3;
        });
        const nodes = [...extInternal, ...ph.map((_, k) => V + k)];
        const all = [...Array(E).keys(), ...nodes, ...boxes.flatMap((b) => b.vs)];
        for (const i of nodes) for (const j of all) {
          if (j === i || (nodes.includes(j) && j < i)) continue;
          if ((i >= V && ph[i - V] === j) || (j >= V && ph[j - V] === i)) continue;   // a loop and its own vertex
          let dx = x[i] - (j < V ? (j < E || extRoots.has(find(j)) ? x[j] : X[j]) : x[j]), dy = y[i] - (j < V ? (j < E || extRoots.has(find(j)) ? y[j] : Y[j]) : y[j]);
          let d2 = dx * dx + dy * dy;
          if (d2 < 0.25) { dx = 0.3 * (i - j || 1); dy = 0.4; d2 = dx * dx + dy * dy; }
          const d = Math.sqrt(d2), isPh = i >= V || j >= V, kr = (j < E ? 250 : isPh ? 420 : 650) * (i >= V && j >= V ? 1.2 : 1);
          if (d > 70) continue;
          const f = Math.min(6, kr / d2);
          fx[i] += (dx / d) * f; fy[i] += (dy / d) * f;
          if (nodes.includes(j)) { fx[j] -= (dx / d) * f; fy[j] -= (dy / d) * f; }
          else if (j < E) fy[j] -= (dy / d) * f * 0.5;
        }
        // keep vertices and loops off lines they do not touch
        for (const i of nodes) {
          const owner = i >= V ? ph[i - V] : i;
          for (const [a, b] of pairs) {
            if (a === owner || b === owner || (a >= E && !extRoots.has(find(a)))) continue;
            const ax = x[a], ay = y[a], ex = x[b] - ax, ey = y[b] - ay, L2 = ex * ex + ey * ey || 1;
            const t = Math.max(0, Math.min(1, ((x[i] - ax) * ex + (y[i] - ay) * ey) / L2));
            let dx = x[i] - (ax + t * ex), dy = y[i] - (ay + t * ey), d = Math.hypot(dx, dy);
            const want = i >= V ? R + 3 : 9;
            if (d < want) { if (d < 0.01) { dx = -ey; dy = ex; d = Math.hypot(dx, dy) || 1; } const f = Math.min(4, 0.5 * (want - d)); fx[i] += (dx / d) * f; fy[i] += (dy / d) * f; }
          }
        }
        for (const v of extInternal) { fx[v] += (cx - x[v]) * 0.008; fy[v] += (cy - y[v]) * 0.01; }
        for (let i = 0; i < M; i++) {
          if (i < E) {                                       // external points slide along their side
            fy[i] += (Y[i] - y[i]) * 0.03;
            y[i] += Math.max(-temp, Math.min(temp, fy[i]));
            continue;
          }
          if (i < V && !extRoots.has(find(i))) continue;
          const d = Math.hypot(fx[i], fy[i]);
          if (d > 0) { const s = Math.min(d, temp) / d; x[i] += fx[i] * s; y[i] += fy[i] * s; }
          const pad = i >= V ? R + 2 : 6;
          x[i] = Math.min(W - mx - 10, Math.max(mx + 10, x[i]));
          y[i] = Math.min(bot + 6 - pad, Math.max(top - 6 + pad, y[i]));
        }
        for (const side of [0, 1]) {                          // keep each column in order, evenly clear
          const col = [...Array(E).keys()].filter((i) => extSlot(i, E).side === side);
          const gap = Math.min(18, (bot - top) / Math.max(1, col.length - 1));
          for (let q = 0; q < col.length; q++) { const i = col[q]; y[i] = Math.max(top, Math.min(bot, y[i])); if (q) y[i] = Math.max(y[i], y[col[q - 1]] + gap); }
          for (let q = col.length - 1; q >= 0; q--) { const i = col[q]; if (y[i] > bot) y[i] = bot; if (q < col.length - 1) y[i] = Math.min(y[i], y[col[q + 1]] - gap); }
        }
      }
      // score: crossings, crowding, loops over lines
      let bad = 0;
      const P = (i) => (i < V && i >= E && !extRoots.has(find(i)) ? [X[i], Y[i]] : [x[i], y[i]]);
      const segs = pairs.map(([a, b]) => [P(a), P(b), a, b]);
      for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (crosses(segs[i][0], segs[i][1], segs[j][0], segs[j][1])) bad += 8;
      const nodes = [...extInternal, ...ph.map((_, k) => V + k)];
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j], d = Math.hypot(x[a] - x[b], y[a] - y[b]); const want = a >= V && b >= V ? 2 * R + 3 : a >= V || b >= V ? R + 5 : 20; if (d < want) bad += want - d; }
      ph.forEach((v, k) => { for (const [[ax, ay], [bx, by], a, b] of segs) { if (a === v || b === v) continue; const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x[V + k] - ax) * ex + (y[V + k] - ay) * ey) / L2)), d = Math.hypot(ax + t * ex - x[V + k], ay + t * ey - y[V + k]); if (d < R + 2) bad += (R + 2 - d) * 1.5; } });
      for (let i = 0; i < E; i++) bad += Math.abs(y[i] - Y[i]) * 0.02;
      return { x, y, bad };
    };
    let best = null;
    for (let variant = 0; variant < 8; variant++) { const r = run(variant); if (!best || r.bad < best.bad - 1e-6) best = r; if (best.bad < 0.5) break; }
    for (let i = 0; i < E; i++) Y[i] = best.y[i];
    for (const v of extInternal) { X[v] = best.x[v]; Y[v] = best.y[v]; }
    var phPos = ph.map((v, k) => [v, best.x[V + k], best.y[V + k]]);
  }
  // ---- loop directions ----
  const loops = [];
  for (const b of boxes) for (const [v, as] of b.ang) for (const a of as) loops.push([v, a]);
  if (typeof phPos !== "undefined") for (const [v, px, py] of phPos) loops.push([v, Math.atan2(py - Y[v], px - X[v])]);
  return { X, Y, R, pairs, loops, V };
}

const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
function drawDiagram(edges, n, E, label, H) {
  const W = 150;
  H = H || diagramHeight(edges, n, E);
  const { X, Y, R, pairs, loops, V } = layoutDiagram(edges, n, E, W, H);
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label, width: "100%" });
  svg.style.display = "block";
  const g = svgEl("g", { fill: "none", "stroke-width": "1.6", "stroke-linecap": "round", style: "stroke: var(--ink)" });
  svg.append(g);
  for (const [a, b, m] of pairs) {
    const dx = X[b] - X[a], dy = Y[b] - Y[a], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    if (a < E && b < E && extSlot(a, E).side === extSlot(b, E).side) {
      // a free line between two points on one side bulges into the page
      const s = extSlot(a, E).side ? -1 : 1, bul = Math.min(22, 0.3 * d + 7);
      g.append(svgEl("path", { d: `M${X[a]},${Y[a]} Q${(X[a] + X[b]) / 2 + s * bul * 2},${(Y[a] + Y[b]) / 2} ${X[b]},${Y[b]}` }));
      continue;
    }
    const spread = Math.min(15, (m === 2 ? 0.21 : 0.3) * d);   // largest bulge of a multiple line
    for (let i = 0; i < m; i++) {
      const o = m === 1 ? 0 : ((2 * i - (m - 1)) / (m - 1)) * spread * 2;   // control offset = 2 × bulge
      if (Math.abs(o) < 1e-6) g.append(svgEl("path", { d: `M${X[a]},${Y[a]} L${X[b]},${Y[b]}` }));
      else g.append(svgEl("path", { d: `M${X[a]},${Y[a]} Q${(X[a] + X[b]) / 2 + nx * o},${(Y[a] + Y[b]) / 2 + ny * o} ${X[b]},${Y[b]}` }));
    }
  }
  for (const [v, ang] of loops) g.append(svgEl("circle", { cx: X[v] + R * Math.cos(ang), cy: Y[v] + R * Math.sin(ang), r: R }));
  const dots = svgEl("g", {});
  svg.append(dots);
  for (let v = E; v < V; v++) dots.append(svgEl("circle", { cx: X[v], cy: Y[v], r: 3.3, style: "fill: var(--ink)" }));
  const t = svgEl("g", { "font-size": "10.5", style: "font-family: var(--f-ui); fill: var(--ink-2)" });
  svg.append(t);
  for (let i = 0; i < E; i++) {
    dots.append(svgEl("circle", { cx: X[i], cy: Y[i], r: 2.7, "stroke-width": "1.4", style: "fill: var(--panel); stroke: var(--ink)" }));
    const s = extSlot(i, E);
    const tx = svgEl("text", { x: s.side ? X[i] + 5 : X[i] - 5, y: Y[i] + 3.6, "text-anchor": s.side ? "start" : "end" });
    tx.textContent = "x" + sub(i + 1);
    t.append(tx);
  }
  return svg;
}

/* ---------------- random contractions ---------------- */
function randomMatching(N, rnd) {
  const free = [...Array(N).keys()], pairs = [];
  while (free.length) {
    const a = free.shift();                              // lowest unpaired leg …
    const b = free.splice(Math.floor(rnd() * free.length), 1)[0];  // … with a uniformly random partner
    pairs.push([a, b]);
  }
  return pairs;  // every perfect matching has probability 1/(N−1)!!
}
function classOfMatching(A, pairs) {
  const cs = pairs.map(([a, b]) => { const u = A.owner[a], v = A.owner[b]; return u <= v ? u * A.V + v : v * A.V + u; }).sort((x, y) => x - y);
  return A.labToClass.get(String.fromCharCode.apply(null, cs));
}

/* Leg geometry for the contraction picture. */
function legGeometry(n, E, w, h) {
  const legs = [], nodes = [];
  const mx = 34, top = h * 0.14, bot = h * 0.86;
  for (let i = 0; i < E; i++) {
    const s = extSlot(i, E);
    const x = s.side ? w - mx : mx, y = s.of === 1 ? h / 2 : top + ((bot - top) * s.k) / (s.of - 1);
    const dx = s.side ? -1 : 1;
    nodes.push({ x, y, ext: true, label: "x" + sub(i + 1), side: s.side });
    legs.push({ node: i, x, y, dx, dy: 0, tx: x + dx * 13, ty: y });
  }
  const span = Math.min(w * 0.18, h * 0.45);
  const centres = n === 1 ? [[0.5, 0.5]] : n === 2 ? [[0.5 - span / w, 0.5], [0.5 + span / w, 0.5]] : n === 3 ? [[0.5, 0.26], [0.5 - (span * 0.95) / w, 0.74], [0.5 + (span * 0.95) / w, 0.74]] : [];
  const st = Math.max(12, Math.min(22, h * 0.075));
  centres.forEach(([fx, fy], v) => {
    const x = fx * w, y = fy * h;
    nodes.push({ x, y, ext: false, label: "y" + sub(v + 1) });
    for (let q = 0; q < 4; q++) {
      const ang = -Math.PI * 3 / 4 + (q * Math.PI) / 2;   // the four legs of the vertex, an X
      const dx = Math.cos(ang), dy = Math.sin(ang);
      legs.push({ node: E + v, x, y, dx, dy, tx: x + dx * st, ty: y + dy * st });
    }
  });
  return { legs, nodes };
}
function curveFor(G, a, b) {
  const A = G.legs[a], B = G.legs[b];
  const d = Math.hypot(B.tx - A.tx, B.ty - A.ty);
  if (A.node === B.node) {
    // two legs of one vertex close into a loop that swings out between them
    let bx = A.dx + B.dx, by = A.dy + B.dy, bl = Math.hypot(bx, by);
    if (bl < 1e-6) { bx = -A.dy; by = A.dx; bl = 1; }
    bx /= bl; by /= bl;
    const L = 24;
    const ux = A.dx + bx, uy = A.dy + by, ul = Math.hypot(ux, uy), vx = B.dx + bx, vy = B.dy + by, vl = Math.hypot(vx, vy);
    return [A.tx, A.ty, A.tx + (ux / ul) * L, A.ty + (uy / ul) * L, B.tx + (vx / vl) * L, B.ty + (vy / vl) * L, B.tx, B.ty];
  }
  const c = Math.min(0.28 * d + 8, 44);
  return [A.tx, A.ty, A.tx + A.dx * c, A.ty + A.dy * c, B.tx + B.dx * c, B.ty + B.dy * c, B.tx, B.ty];
}
// the part of a cubic Bézier between parameters t0 and t1 (de Casteljau)
function cubicPart(c, t0, t1) {
  const split = (p, t) => {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = p;
    const ax = x0 + (x1 - x0) * t, ay = y0 + (y1 - y0) * t, bx = x1 + (x2 - x1) * t, by = y1 + (y2 - y1) * t, cx = x2 + (x3 - x2) * t, cy = y2 + (y3 - y2) * t;
    const dx = ax + (bx - ax) * t, dy = ay + (by - ay) * t, ex = bx + (cx - bx) * t, ey = by + (cy - by) * t;
    const fx = dx + (ex - dx) * t, fy = dy + (ey - dy) * t;
    return [[x0, y0, ax, ay, dx, dy, fx, fy], [fx, fy, ex, ey, cx, cy, x3, y3]];
  };
  const right = split(c, t0)[1];
  return split(right, t0 >= 1 ? 1 : (t1 - t0) / (1 - t0))[0];
}

TS.sim("wick", {
  title: "Wick contractions become Feynman diagrams",
  hint: "Run pairs legs at random; the gallery sorts all pairings",
  mount(root, opts, k) {
    const lock = new Set(opts.lock || []);
    const allowed = (n, E) => 4 * n + E <= MAX_LEGS && 4 * n + E > 0;
    let n = Math.max(0, Math.min(3, Math.round(opts.vertices == null ? 2 : +opts.vertices || 0)));
    let E = [0, 2, 4, 6, 8].includes(+opts.external) ? +opts.external : 2;
    while (!allowed(n, E)) E = 4 * n + E <= 0 ? 2 : E - 2;

    const ui = k.card();
    const top = k.h("div", { style: { display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 290px), 1fr))" } });
    const leftCol = k.h("div"), rightCol = k.h("div");
    top.append(leftCol, rightCol);
    const galleryHead = k.h("div", { class: "wick-note" });
    const gallery = k.h("div", { class: "wick-gallery" });
    ui.stage.append(top, galleryHead, gallery);
    const HT = (w) => Math.max(210, Math.min(290, Math.round(w * 0.58)));
    const cvC = k.canvas(leftCol, { height: HT });
    const cvT = k.canvas(rightCol, { height: HT });
    const PT = k.plot(cvT, { x: [0.5, 3.5], y: [0, 1], xlabel: "diagram", ylabel: "fraction of contractions", pad: { r: 12 } });

    const ctlN = lock.has("vertices") ? null : k.select(ui.controls, { label: "vertices n", options: [0, 1, 2, 3].map((v) => ({ value: String(v), label: String(v) })), value: String(n) });
    const ctlE = lock.has("external") ? null : k.select(ui.controls, { label: "external points E", options: [0, 2, 4, 6, 8].map((v) => ({ value: String(v), label: String(v) })), value: String(E) });
    const ctlF = k.select(ui.controls, { label: "show", options: [{ value: "all", label: "all diagrams" }, { value: "conn", label: "connected" }, { value: "1pi", label: "1PI" }], value: ["all", "conn", "1pi"].includes(opts.filter) ? opts.filter : "all" });
    const ctlG = k.select(ui.controls, { label: "list", options: [{ value: "each", label: "every labelling" }, { value: "shape", label: "shapes" }], value: "each" });
    const rnd = TS.rng(20261205);
    let A = null, tally = null, sampled = 0, cur = null, last = -1, single = false, pref = null;   // pref: the reader's own choice of listing
    const ro = k.readout(ui.readout);

    const grouped = () => ctlG.value === "shape";
    const items = () => (grouped() ? A.shapes : A.classes);
    const shown = (it) => ctlF.value === "all" || (ctlF.value === "conn" ? it.connected : it.onePI);
    const itemOf = (ci) => (grouped() ? A.classes[ci].shapeIndex : ci);
    const syncOptions = () => { if (ctlE) for (const o of ctlE.input.options) o.disabled = !allowed(n, +o.value); };

    function rebuild() {
      A = analyse(n, E);
      const many = A.classes.length > LIST_MAX;
      ctlG.input.options[0].disabled = many;
      // with no vertices every pairing is its own diagram, and seeing them all is the point
      ctlG.set(many ? "shape" : pref || (n > 0 && A.classes.length > 16 ? "shape" : "each"), true);
      ui.head.querySelector(".sim-title").textContent = n ? "Wick contractions become Feynman diagrams" : "Wick's theorem: every pairing of the points";
      ui.head.querySelector(".sim-hint").textContent = n ? "Run pairs legs at random; the gallery sorts all pairings" : "Run pairs the points at random";
      tally = new Float64Array(A.classes.length);
      sampled = 0;
      preview();
      buildGallery();
      drawAll();
    }

    let cards = [];
    function buildGallery() {
      gallery.textContent = "";
      cards = [];
      const list = items(), f = ctlF.value, vis = list.filter(shown);
      const nConn = list.filter((x) => x.connected).length, n1 = list.filter((x) => x.onePI).length;
      const what = grouped() ? `${list.length} shape${list.length === 1 ? "" : "s"} (${A.classes.length} labelled classes)` : `${list.length} ${n ? "class" + (list.length === 1 ? "" : "es") : "pairing" + (list.length === 1 ? "" : "s")}`;
      galleryHead.textContent = n
        ? `${what}, ${nConn} connected, ${n1} 1PI. Under each diagram: its symmetry factor S and how many of the ${A.total.toLocaleString("en")} contractions draw it.` + (f === "1pi" ? " 1PI means the diagram, external legs cut off, stays connected when any one internal line is cut." : "")
        : `${what}: with no vertices, Wick's theorem pairs the ${E} points in every possible way, each pairing once.`;
      if (!vis.length) {
        gallery.append(k.h("div", { class: "wick-none" },
          f === "1pi" && n === 0 ? "No 1PI diagrams without vertices: cut the legs off a bare line and nothing is left." : f === "1pi" ? "None of these diagrams is 1PI." : "No connected diagrams here: these points can only be joined in separate pieces."));
        return;
      }
      const H = Math.max(...vis.map((it) => diagramHeight(it.edges, n, E)));
      for (const it of vis) {
        const card = k.h("div", { class: "wick-item" });
        card.append(k.h("div", { class: "wick-top" }, k.h("span", { class: "wick-n", text: String(it.index + 1) }), n ? k.h("span", { text: `${it.loops} loop${it.loops === 1 ? "" : "s"}` }) : null));
        card.append(drawDiagram(it.edges, n, E, n ? `diagram ${it.index + 1}, symmetry factor ${it.S}` : `pairing ${it.index + 1}`, H));
        const count = grouped() ? it.per : it.count;
        if (n) card.append(k.h("div", { class: "wick-s" }, k.h("i", { text: "S" }), ` = ${it.S}`));
        card.append(k.h("div", { style: { fontVariantNumeric: "tabular-nums" }, text: grouped() && it.labellings > 1 ? `${count.toLocaleString("en")} contractions each, ×${it.labellings} labellings` : `${count.toLocaleString("en")} of ${A.total.toLocaleString("en")} contractions` }));
        if (n) {
          const tags = [it.connected ? "connected" : "disconnected"];
          if (it.onePI) tags.push("1PI");
          if (it.vacuum && E) tags.push(it.vacuum === 1 ? "bubble" : `${it.vacuum} bubbles`);
          card.append(k.h("div", { class: "wick-tags", text: tags.join(", ") }));
        }
        cards[it.index] = card;
        gallery.append(card);
      }
      highlight();
    }
    function highlight() {
      cards.forEach((c, i) => { if (c) c.classList.toggle("on", i === last); });
    }

    // ---- one contraction at a time: each pair snaps shut in turn ----
    const PAIR_T = 0.17, HOLD = 0.9;
    const duration = () => cur.pairs.length * PAIR_T;
    function preview() {                       // a finished contraction to look at; not counted
      const pairs = randomMatching(A.N, rnd);
      cur = { pairs, ci: classOfMatching(A, pairs), t: 0, counted: true };
      cur.t = duration();
      last = itemOf(cur.ci);
    }
    function newContraction() {
      const pairs = randomMatching(A.N, rnd);
      cur = { pairs, ci: classOfMatching(A, pairs), t: 0, counted: false };
    }
    function record() {
      cur.counted = true;
      tally[cur.ci]++; sampled++;
      last = itemOf(cur.ci);
      highlight();
    }
    const loop = k.loop((dt) => {
      if (fast.value && !single) {
        for (let r = 0; r < 25; r++) { const pairs = randomMatching(A.N, rnd), ci = classOfMatching(A, pairs); tally[ci]++; sampled++; cur = { pairs, ci, t: 0, counted: true }; cur.t = duration(); }
        if (last !== -1) { last = -1; highlight(); }
        drawAll();
        return;
      }
      cur.t += dt;
      if (cur.t >= duration() && !cur.counted) { record(); drawTally(); readouts(); }
      if (cur.t >= duration() + HOLD) { if (single) { single = false; loop.stop(); } else newContraction(); }
      drawContraction();
    }, { autoplay: true });
    k.playButton(ui.controls, loop);
    k.button(ui.controls, "Contract once", () => { single = true; newContraction(); if (!loop.running) loop.start(); });
    const fast = k.check(ui.controls, { label: "fast", value: false });
    k.button(ui.controls, "Reset tally", () => { tally.fill(0); sampled = 0; drawTally(); readouts(); });

    function drawContraction() {
      const c = k.colors(), ctx = cvC.ctx, w = cvC.width, h = cvC.height;
      ctx.save();
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, w, h);
      const G = legGeometry(n, E, w, h - 30);
      const font = getComputedStyle(document.documentElement).getPropertyValue("--f-ui");
      const paired = new Uint8Array(A.N);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      cur.pairs.forEach(([a, b], i) => {
        const s = Math.max(0, Math.min(1, (cur.t - i * PAIR_T) / PAIR_T));
        if (s <= 0) return;
        const e = 1 - (1 - s) * (1 - s), cv = curveFor(G, a, b), active = s < 1;
        if (!active) paired[a] = paired[b] = 1;
        ctx.strokeStyle = active ? c.accent : c.ink; ctx.lineWidth = active ? 2.4 : 1.8;
        const p1 = cubicPart(cv, 0, e / 2), p2 = cubicPart(cv, 1 - e / 2, 1);
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]); ctx.bezierCurveTo(p1[2], p1[3], p1[4], p1[5], p1[6], p1[7]);
        ctx.moveTo(p2[0], p2[1]); ctx.bezierCurveTo(p2[2], p2[3], p2[4], p2[5], p2[6], p2[7]);
        ctx.stroke();
      });
      G.legs.forEach((L, i) => {
        ctx.strokeStyle = paired[i] ? c.ink : c.muted; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.tx, L.ty); ctx.stroke();
        if (!paired[i]) { ctx.fillStyle = c.muted; ctx.beginPath(); ctx.arc(L.tx, L.ty, 2.2, 0, 7); ctx.fill(); }
      });
      ctx.textBaseline = "middle";
      G.nodes.forEach((N) => {
        if (N.ext) {
          ctx.beginPath(); ctx.arc(N.x, N.y, 3.6, 0, 7); ctx.fillStyle = c.panel; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = c.ink; ctx.stroke();
          ctx.font = `13px ${font}`; ctx.fillStyle = c.ink2; ctx.textAlign = N.side ? "left" : "right"; ctx.fillText(N.label, N.x + (N.side ? 8 : -8), N.y);
        } else {
          ctx.beginPath(); ctx.arc(N.x, N.y, 4, 0, 7); ctx.fillStyle = c.ink; ctx.fill();
          ctx.font = `12px ${font}`; ctx.fillStyle = c.muted; ctx.textAlign = "left"; ctx.fillText(N.label, N.x + 9, N.y + 1);
        }
      });
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      if (cur.t >= duration()) {
        const cl = A.classes[cur.ci], it = items()[itemOf(cur.ci)];
        const bits = [n ? `diagram ${it.index + 1}` : `pairing ${it.index + 1}`];
        if (n) { bits.push(`S = ${cl.S}`); bits.push(cl.connected ? "connected" : "disconnected"); if (cl.onePI) bits.push("1PI"); }
        if (!shown(it)) bits.push("(filtered out)");
        ctx.fillStyle = c.ink; ctx.font = `13.5px ${font}`;
        ctx.fillText(bits.join(", "), w / 2, h - 10);
      } else {
        ctx.fillStyle = c.muted; ctx.font = `13px ${font}`;
        ctx.fillText(`pair ${Math.min(cur.pairs.length, Math.floor(cur.t / PAIR_T) + 1)} of ${cur.pairs.length}: lowest free leg, random partner`, w / 2, h - 10);
      }
      ctx.restore();
    }
    function drawTally() {
      const c = k.colors(), list = items(), K = list.length, ctx = cvT.ctx;
      const obs = new Float64Array(K), exp = new Float64Array(K);
      for (let ci = 0; ci < A.classes.length; ci++) { const j = itemOf(ci); obs[j] += tally[ci]; exp[j] += A.classes[ci].count / A.total; }
      if (sampled) for (let j = 0; j < K; j++) obs[j] /= sampled;
      let ym = 0.05; for (let j = 0; j < K; j++) ym = Math.max(ym, exp[j], obs[j]);
      const step = K <= 16 ? 1 : K <= 40 ? 5 : 10;
      const xt = []; for (let j = 1; j <= K; j++) if (j === 1 || j % step === 0) xt.push(j);
      PT.set({ x: [0.4, K + 0.6], y: [0, ym * 1.15], xticks: xt, xfmt: (v) => String(v) }).clear().frame();
      const R = PT.rect, bw = Math.max(1.5, Math.min(26, (R.w / (K + 0.2)) * 0.62));
      PT.clip(() => {
        for (let j = 0; j < K; j++) {
          const x = PT.X(j + 1), y0 = PT.Y(0), y1 = PT.Y(obs[j]);
          ctx.globalAlpha = shown(list[j]) ? 0.85 : 0.3;
          ctx.fillStyle = j === last && !fast.value ? c.accent : c.series[0];
          if (sampled) ctx.fillRect(x - bw / 2, y1, bw, y0 - y1);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = c.ink; ctx.lineWidth = 2;
          const ye = Math.round(PT.Y(exp[j])) + 0.5;
          ctx.beginPath(); ctx.moveTo(x - bw / 2 - 2, ye); ctx.lineTo(x + bw / 2 + 2, ye); ctx.stroke();
        }
      });
      PT.text(R.r - 4, R.t + 10, sampled ? `${sampled.toLocaleString("en")} contraction${sampled === 1 ? "" : "s"}` : loop.running ? "sampling…" : "press Run to sample", { px: true, align: "right", color: c.ink2, size: 11 });
      k.key(ui.key, [
        { label: "observed fraction of random contractions", color: c.series[0], swatch: true },
        { label: "expected: count / (4n+E−1)!!", color: c.ink },
      ]);
    }
    function readouts() {
      const list = items();
      let num = 0;
      for (const cl of A.classes) if (shown(list[itemOf(cl.index)])) num += cl.count;
      ro.set("p", "Wick pairings $(4n+E-1)!!$ =", A.total.toLocaleString("en"));
      if (n) ro.set("w", "$\\sum 1/S$ over the diagrams shown =", `${frac(num, A.denom)} = ${(num / A.denom).toPrecision(4)}`);
      else ro.set("w", "pairings shown =", String(num));
      let tv = 0;
      if (sampled) {
        const obs = new Float64Array(list.length), exp = new Float64Array(list.length);
        for (const cl of A.classes) { const j = itemOf(cl.index); obs[j] += tally[cl.index] / sampled; exp[j] += cl.count / A.total; }
        for (let j = 0; j < list.length; j++) tv += Math.abs(obs[j] - exp[j]);
        tv /= 2;
      }
      ro.set("tv", "distance from expected $\\tfrac12\\sum|f-p|$ =", sampled ? tv.toFixed(3) : "—");
    }
    function drawAll() { drawContraction(); drawTally(); readouts(); }

    if (ctlN) ctlN.on((v) => { n = +v; if (!allowed(n, E)) { E = Math.max(0, Math.min(E, MAX_LEGS - 4 * n)); if (!allowed(n, E)) E = 2; if (ctlE) ctlE.set(String(E), true); } syncOptions(); rebuild(); });
    if (ctlE) ctlE.on((v) => { E = +v; syncOptions(); rebuild(); });
    ctlF.on(() => { buildGallery(); drawAll(); });
    ctlG.on((v) => { pref = v; last = cur ? itemOf(cur.ci) : -1; buildGallery(); drawAll(); });
    fast.on(() => { if (!fast.value && cur) { last = itemOf(cur.ci); highlight(); } drawAll(); });
    cvC.onResize = () => A && drawContraction();
    cvT.onResize = () => A && drawTally();
    k.onTheme(() => A && drawAll());
    syncOptions();
    rebuild();
  },
});

})();

/* sim: winding.js */
(function(){
/* Winding. Mode "field": a complex field ψ on a circle (a periodic Catmull–Rom spline through 8 draggable values).
   Its winding number w = (1/2π)∮ d arg ψ is an integer, unchanged by any deformation that keeps ψ ≠ 0.
   Mode "ring": a particle on a ring with a θ-term, H = (p − θ/2π)²/2I + V0(1 − cos φ), ħ = I = 1.
   For V0 = 0 the levels are E_n(θ) = (n − θ/2π)²/2; for V0 > 0 the bands come from diagonalising H in the
   basis e^{inφ} (tridiagonal, n = −14…14). The Euclidean partition function decomposes into winding sectors,
   Z(θ) = Σ_W e^{iθW} Z_W, and Z_W is recovered from the bands by a Fourier transform in θ. */
TS.sim("winding", {
  title: "Winding numbers and the θ-vacuum",
  hint: "drag the handles",
  mount(root, opts, k) {
    const M = k.math, PI = Math.PI, TAU = 2 * PI;
    let mode = opts.mode === "ring" ? "ring" : "field";
    const fs = (v, d) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; };
    const font = (px, w = 400) => `${w} ${px}px ${getComputedStyle(document.documentElement).getPropertyValue("--f-ui")}`;

    const ui = k.card({ cols: true });
    const hintEl = ui.head.querySelector(".sim-hint");
    const colA = k.h("div"), colB = k.h("div"), colC = k.h("div"), colD = k.h("div");
    ui.stage.append(colA, colB, colC, colD);
    const HT = (w) => M.clamp(Math.round(w * 0.82), 260, 420);
    const cvA = k.canvas(colA, { height: HT, drag: true }), cvB = k.canvas(colB, { height: HT, drag: true });
    const cvC = k.canvas(colC, { height: HT }), cvD = k.canvas(colD, { height: HT });

    const modeSel = k.select(ui.controls, { label: "picture", value: mode, options: [{ value: "field", label: "maps S¹ → S¹" }, { value: "ring", label: "θ-vacuum: particle on a ring" }] });
    const presetBox = k.h("div", { class: "ctl" });
    ui.controls.appendChild(presetBox);
    presetBox.append(k.h("label", { text: "start from w =" }));
    const ro = k.readout(ui.readout);

    /* =================== mode 1: a field on a circle =================== */
    const NC = 8, XK = Array.from({ length: NC }, (_, i) => (TAU * i) / NC);
    let Z = [];
    function preset(w) {
      Z = XK.map((x) => {
        const r = 1 + 0.22 * Math.cos(2 * x + 0.6), a = w * x + 0.35 * Math.sin(3 * x + 0.4) + (w === 0 ? 0.9 : 0.2);
        return [r * Math.cos(a), r * Math.sin(a)];
      });
    }
    preset(opts.w != null ? +opts.w : 1);
    for (const w of [-1, 0, 1, 2]) k.button(presetBox, w < 0 ? "−" + -w : String(w), () => { preset(w); drawField(); }, { id: `w${w}` });

    function psi(x) { // periodic Catmull–Rom through Z at XK
      const u = (((x / TAU) % 1) + 1) % 1 * NC, i = Math.floor(u), t = u - i;
      const P0 = Z[(i - 1 + NC) % NC], P1 = Z[i % NC], P2 = Z[(i + 1) % NC], P3 = Z[(i + 2) % NC];
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
      return [f(P0[0], P1[0], P2[0], P3[0]), f(P0[1], P1[1], P2[1], P3[1])];
    }
    const NS = 960;
    function analyseField() {
      let tot = 0, minAbs = Infinity, xMin = 0, prev = psi(0);
      for (let i = 1; i <= NS; i++) {
        const x = (TAU * i) / NS, q = psi(x);
        let d = Math.atan2(q[1], q[0]) - Math.atan2(prev[1], prev[0]);
        if (d > PI) d -= TAU; if (d < -PI) d += TAU;
        tot += d; prev = q;
        const m = Math.hypot(q[0], q[1]); if (m < minAbs) { minAbs = m; xMin = x; }
      }
      return { w: tot / TAU, minAbs, xMin };
    }
    let hoverX = null, dragI = -1;
    const GA = { cx: 0, cy: 0, R: 1, s: 1 }, GB = { cx: 0, cy: 0, s: 1 };
    const BOXB = 2.0;
    function drawField() {
      if (mode !== "field") return;
      const c = k.colors(), an = analyseField();
      // left: the field on the base circle
      {
        const ctx = cvA.ctx, W = cvA.width, H = cvA.height, m = Math.min(W, H);
        GA.cx = W / 2; GA.cy = H / 2; GA.R = 0.29 * m; GA.s = 0.12 * m;
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = c.ink2; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(GA.cx, GA.cy, GA.R, 0, TAU); ctx.stroke();
        const arrow = (bx, by, vx, vy, col, wid, head) => {
          const L = Math.hypot(vx, vy), cap = 0.2 * m, sc = L > cap ? cap / L : 1, ex = bx + vx * sc, ey = by + vy * sc, l = L * sc;
          ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = wid; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
          if (l > 5) { const ux = (ex - bx) / l, uy = (ey - by) / l, h = Math.min(head, l * 0.5); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - ux * h - uy * h * 0.5, ey - uy * h + ux * h * 0.5); ctx.lineTo(ex - ux * h + uy * h * 0.5, ey - uy * h - ux * h * 0.5); ctx.closePath(); ctx.fill(); }
        };
        for (let j = 0; j < 48; j++) {
          const x = (TAU * j) / 48, q = psi(x), bx = GA.cx + GA.R * Math.cos(x), by = GA.cy - GA.R * Math.sin(x);
          arrow(bx, by, q[0] * GA.s, -q[1] * GA.s, c.alpha(c.series[0], 0.75), 1.6, 7);
        }
        Z.forEach((z, i) => {
          const x = XK[i], bx = GA.cx + GA.R * Math.cos(x), by = GA.cy - GA.R * Math.sin(x);
          arrow(bx, by, z[0] * GA.s, -z[1] * GA.s, c.accent, 2.6, 10);
          const L = Math.hypot(z[0], z[1]) * GA.s, cap = 0.2 * m, sc = L > cap ? cap / L : 1;
          const tx = bx + z[0] * GA.s * sc, ty = by - z[1] * GA.s * sc;
          ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(tx, ty, 6, 0, TAU); ctx.fill();
          ctx.strokeStyle = c.accent; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, TAU); ctx.stroke();
        });
        if (an.minAbs < 0.12) { // where the field (nearly) vanishes
          const bx = GA.cx + GA.R * Math.cos(an.xMin), by = GA.cy - GA.R * Math.sin(an.xMin);
          ctx.strokeStyle = c.mark; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by, 10, 0, TAU); ctx.stroke();
        }
        if (hoverX != null) {
          const bx = GA.cx + GA.R * Math.cos(hoverX), by = GA.cy - GA.R * Math.sin(hoverX), q = psi(hoverX);
          arrow(bx, by, q[0] * GA.s, -q[1] * GA.s, c.flow, 3, 11);
          ctx.fillStyle = c.flow; ctx.beginPath(); ctx.arc(bx, by, 4, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = c.ink2; ctx.font = font(12); ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("base circle", GA.cx, GA.cy - 8); ctx.fillText("x ↦ ψ(x)", GA.cx, GA.cy + 10);
      }
      // right: the image curve in the plane
      {
        const ctx = cvB.ctx, W = cvB.width, H = cvB.height;
        GB.cx = W / 2; GB.cy = H / 2; GB.s = (Math.min(W, H) - 20) / (2 * BOXB);
        const X = (u) => GB.cx + GB.s * u, Y = (v) => GB.cy - GB.s * v;
        ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = c.rule; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(X(-BOXB), Y(0)); ctx.lineTo(X(BOXB), Y(0)); ctx.moveTo(X(0), Y(-BOXB)); ctx.lineTo(X(0), Y(BOXB)); ctx.stroke();
        ctx.beginPath(); ctx.arc(GB.cx, GB.cy, GB.s, 0, TAU); ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = c.accent; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.beginPath();
        for (let i = 0; i <= NS; i += 2) { const q = psi((TAU * i) / NS); if (i === 0) ctx.moveTo(X(q[0]), Y(q[1])); else ctx.lineTo(X(q[0]), Y(q[1])); }
        ctx.closePath(); ctx.stroke();
        for (let j = 0; j < 4; j++) { // orientation arrows along the curve
          const x = (TAU * (j + 0.5)) / 4, a = psi(x), b = psi(x + 0.02);
          let dx = X(b[0]) - X(a[0]), dy = Y(b[1]) - Y(a[1]); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
          const px = X(a[0]), py = Y(a[1]);
          ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(px + dx * 8, py + dy * 8); ctx.lineTo(px - dx * 4 - dy * 5, py - dy * 4 + dx * 5); ctx.lineTo(px - dx * 4 + dy * 5, py - dy * 4 - dx * 5); ctx.closePath(); ctx.fill();
        }
        Z.forEach((z, i) => {
          ctx.fillStyle = c.panel; ctx.beginPath(); ctx.arc(X(z[0]), Y(z[1]), 7.5, 0, TAU); ctx.fill();
          ctx.strokeStyle = c.accent; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(X(z[0]), Y(z[1]), 5.5, 0, TAU); ctx.stroke();
          if (i === dragI) { ctx.fillStyle = c.accent; ctx.beginPath(); ctx.arc(X(z[0]), Y(z[1]), 3, 0, TAU); ctx.fill(); }
        });
        if (hoverX != null) { const q = psi(hoverX); ctx.fillStyle = c.flow; ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), 5, 0, TAU); ctx.fill(); }
        // the forbidden point
        ctx.strokeStyle = c.mark; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(X(0) - 6, Y(0) - 6); ctx.lineTo(X(0) + 6, Y(0) + 6); ctx.moveTo(X(0) - 6, Y(0) + 6); ctx.lineTo(X(0) + 6, Y(0) - 6); ctx.stroke();
        ctx.font = font(11); ctx.fillStyle = c.mark; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText("ψ = 0", X(0) + 8, Y(0) + 6);
        const w = Math.round(an.w);
        ctx.font = font(15, 600); ctx.fillStyle = c.ink; ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText(`w = ${w > 0 ? "+" : w < 0 ? "−" : ""}${Math.abs(w)}`, 10, 10);
        ctx.font = font(11); ctx.fillStyle = c.ink2; ctx.fillText("image of the circle in ℂ", 10, 30);
      }
      ro.set("w", "winding number $w=\\frac{1}{2\\pi}\\oint \\dd\\arg\\psi$ =", fs(an.w, 4));
      ro.set("m", "smallest $|\\psi|$ on the circle =", an.minAbs.toFixed(3));
    }
    const nearHandleB = (p) => { let best = -1, bd = 16; Z.forEach((z, i) => { const d = Math.hypot(GB.cx + GB.s * z[0] - p.x, GB.cy - GB.s * z[1] - p.y); if (d < bd) { bd = d; best = i; } }); return best; };
    const tipA = (i) => { const z = Z[i], m = Math.min(cvA.width, cvA.height), L = Math.hypot(z[0], z[1]) * GA.s, cap = 0.2 * m, sc = L > cap ? cap / L : 1, x = XK[i]; return [GA.cx + GA.R * Math.cos(x) + z[0] * GA.s * sc, GA.cy - GA.R * Math.sin(x) - z[1] * GA.s * sc]; };
    const nearHandleA = (p) => { let best = -1, bd = 16; Z.forEach((_, i) => { const t = tipA(i), d = Math.hypot(t[0] - p.x, t[1] - p.y); if (d < bd) { bd = d; best = i; } }); return best; };
    let dragFrom = null;
    k.pointer(cvB, {
      down(p) { dragI = nearHandleB(p); dragFrom = "B"; drawField(); },
      move(p) { if (dragI < 0) return; Z[dragI] = [M.clamp((p.x - GB.cx) / GB.s, -BOXB, BOXB), M.clamp((GB.cy - p.y) / GB.s, -BOXB, BOXB)]; drawField(); },
      up() { dragI = -1; drawField(); },
      hover(p) { cvB.canvas.style.cursor = nearHandleB(p) >= 0 ? "grab" : ""; },
    });
    k.pointer(cvA, {
      down(p) { dragI = nearHandleA(p); dragFrom = "A"; drawField(); },
      move(p) {
        if (dragI < 0) return;
        const x = XK[dragI], bx = GA.cx + GA.R * Math.cos(x), by = GA.cy - GA.R * Math.sin(x);
        Z[dragI] = [M.clamp((p.x - bx) / GA.s, -BOXB, BOXB), M.clamp((by - p.y) / GA.s, -BOXB, BOXB)]; drawField();
      },
      up() { dragI = -1; drawField(); },
      hover(p) {
        cvA.canvas.style.cursor = nearHandleA(p) >= 0 ? "grab" : "";
        const dx = p.x - GA.cx, dy = GA.cy - p.y, r = Math.hypot(dx, dy);
        hoverX = Math.abs(r - GA.R) < 0.35 * GA.R ? ((Math.atan2(dy, dx) % TAU) + TAU) % TAU : null; drawField();
      },
      leave() { hoverX = null; drawField(); },
    });

    /* =================== mode 2: particle on a ring =================== */
    const KMAX = 14, BETA = 30, NT = 128, NB = 6;
    const V0s = k.slider(ui.controls, { label: "potential $V_0$", min: 0, max: 2, step: 0.01, value: opts.V0 != null ? +opts.V0 : 0, fmt: (v) => v.toFixed(2) });
    const thS = k.slider(ui.controls, { label: "$\\theta/\\pi$", min: -2, max: 2, step: 0.01, value: opts.theta != null ? +opts.theta : 0.6, fmt: (v) => fs(v, 2) });
    function bandsAt(theta, V0) {
      const d = [], e = [];
      for (let n = -KMAX; n <= KMAX; n++) { d.push(0.5 * (n - theta / TAU) ** 2 + V0); if (n < KMAX) e.push(-V0 / 2); }
      if (V0 === 0) return d.slice().sort((a, b) => a - b).slice(0, NB);
      return M.tridiagEigen(d, e, NB).values;
    }
    let BT = null; // bands on θ ∈ [0, 2π), NT points
    function analyseRing() {
      const V0 = V0s.value, E = [];
      for (let j = 0; j < NT; j++) E.push(bandsAt((TAU * j) / NT, V0));
      const e0 = E[0][0], Zt = E.map((row) => row.reduce((s, x) => s + Math.exp(-BETA * (x - e0)), 0));
      const sectors = [];
      for (let W = 0; W <= 4; W++) { let s = 0; for (let j = 0; j < NT; j++) s += Zt[j] * Math.cos((TAU * j * W) / NT); sectors.push(s / NT); }
      const z0 = sectors[0];
      BT = { V0, E, sect: sectors.map((s) => s / z0) };
    }
    const bandAt = (theta, b) => { // periodic interpolation of band b
      const u = ((((theta / TAU) % 1) + 1) % 1) * NT, i = Math.floor(u), t = u - i;
      return BT.E[i % NT][b] * (1 - t) + BT.E[(i + 1) % NT][b] * t;
    };
    const PC = k.plot(cvC, { x: [-1.25, 1.25], y: [0, 2.6], xlabel: "θ/2π", ylabel: "energy  E·I/ħ²" });
    const PD = k.plot(cvD, { x: [-4.6, 4.6], y: [-0.45, 1.08], xlabel: "winding sector W", ylabel: "weight of sector W  (relative to W = 0)", xticks: [-4, -3, -2, -1, 0, 1, 2, 3, 4] });
    function drawRing() {
      if (mode !== "ring") return;
      const c = k.colors(), V0 = V0s.value, th = thS.value * PI, tx = th / TAU;
      if (!BT || BT.V0 !== V0) analyseRing();
      PC.clear().frame();
      const par = (n) => (x) => 0.5 * (n - x) ** 2;
      for (let n = -2; n <= 2; n++) PC.fn(par(n), { color: c.series[(n + 4) % 8], width: V0 > 0 ? 1.2 : 2, dash: V0 > 0 ? [4, 4] : [], alpha: V0 > 0 ? 0.55 : 0.9 });
      if (V0 > 0) for (let b = 1; b < 4; b++) PC.fn((x) => bandAt(x * TAU, b), { color: c.ink2, width: 1.6, alpha: 0.8 });
      PC.fn((x) => bandAt(x * TAU, 0), { color: c.ink, width: 3.2 });
      if (V0 === 0) for (let n = -1; n <= 1; n++) PC.text(n, 0, `n = ${n < 0 ? "−" + -n : n}`, { color: c.ink2, size: 11, align: "center", dy: -12 });
      PC.vline(tx, { color: c.flow, width: 1.5, dash: [5, 4] });
      PC.dot(tx, bandAt(th, 0), { color: c.ink, r: 5 });
      // right: winding sectors of the Euclidean path integral
      PD.clear().frame();
      PD.hline(0, { color: c.muted });
      const ctx = cvD.ctx;
      for (let W = -4; W <= 4; W++) {
        const zw = BT.sect[Math.abs(W)], ph = Math.cos(th * W) * zw, x0 = PD.X(W - 0.32), x1 = PD.X(W + 0.32);
        ctx.save();
        ctx.fillStyle = c.alpha(c.series[0], 0.18); ctx.fillRect(x0, PD.Y(zw), x1 - x0, PD.Y(0) - PD.Y(zw));
        ctx.strokeStyle = c.alpha(c.series[0], 0.7); ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, PD.Y(zw) + 0.5, x1 - x0 - 1, PD.Y(0) - PD.Y(zw));
        const y0 = PD.Y(0), y1 = PD.Y(ph), xa = PD.X(W - 0.16), xb = PD.X(W + 0.16);
        ctx.fillStyle = ph >= 0 ? c.series[0] : c.series[1]; ctx.fillRect(xa, Math.min(y0, y1), xb - xa, Math.abs(y1 - y0));
        ctx.restore();
      }
      const sumZ = BT.sect.reduce((s, z, W) => s + (W === 0 ? z : 2 * z * Math.cos(th * W)), 0) / BT.sect.reduce((s, z, W) => s + (W === 0 ? z : 2 * z), 0);
      // readouts
      const e0 = bandAt(th, 0), w = bandAt(PI, 0) - bandAt(0, 0);
      ro.set("e0", "ground state $E_0(\\theta)$ =", e0.toFixed(4));
      ro.set("bw", "$E_0(\\pi)-E_0(0)$ =", TS.fmt(w, 4));
      if (V0 > 0) {
        const q = 4 * V0, inst = 4 * Math.sqrt(2 / PI) * Math.pow(q, 0.75) * Math.exp(-4 * Math.sqrt(q));
        ro.set("in", "dilute instanton gas, $\\frac{4}{I}\\sqrt{2/\\pi}\\,q^{3/4}e^{-S_0}$ =", `${TS.fmt(inst, 4)}  (S₀ = ${(8 * Math.sqrt(V0)).toFixed(2)})`);
        ro.set("gp", "gap at $\\theta=\\pi$ =", bandAt(PI, 1) - bandAt(PI, 0) > 1e-9 ? (bandAt(PI, 1) - bandAt(PI, 0)).toFixed(4) : "0");
      } else {
        ro.set("in", "at $V_0=0$: $\\tfrac12(\\tfrac12)^2$ =", "0.1250  (exact)");
        ro.set("gp", "gap at $\\theta=\\pi$ =", "0  (level crossing)");
      }
      ro.set("z1", "tunnelling sector $Z_1/Z_0$ =", TS.fmt(BT.sect[1], 3));
      ro.set("zt", "$Z(\\theta)/Z(0)=\\sum_W\\cos(\\theta W)Z_W/\\sum_W Z_W$ =", sumZ.toFixed(4));
    }

    function keysFor() {
      const c = k.colors();
      if (mode === "field") k.key(ui.key, [
        { label: "field $\\psi(x)$ on the circle", color: c.series[0] },
        { label: "control values (drag them)", color: c.accent },
        { label: "point under the cursor", color: c.flow },
        { label: "$\\psi=0$, where winding can change", color: c.mark },
      ]);
      else k.key(ui.key, [
        { label: "levels $E_n(\\theta)=\\tfrac12(n-\\theta/2\\pi)^2$, one colour per $n$", color: c.series[4] },
        { label: "ground state $E_0(\\theta)$", color: c.ink },
        ...(V0s.value > 0 ? [{ label: "higher bands", color: c.ink2 }] : []),
        { label: "sector weight $Z_W/Z_0$ ($\\beta=30$)", color: c.alpha(c.series[0], 0.35), swatch: true },
        { label: "weight × $\\cos\\theta W\\gt 0$", color: c.series[0], swatch: true },
        { label: "weight × $\\cos\\theta W\\lt 0$", color: c.series[1], swatch: true },
      ]);
    }
    function sync() {
      const f = mode === "field";
      colA.style.display = colB.style.display = f ? "" : "none";
      colC.style.display = colD.style.display = f ? "none" : "";
      presetBox.style.display = f ? "" : "none";
      V0s.el.style.display = thS.el.style.display = f ? "none" : "";
      hintEl.textContent = f ? "drag the blue handles in either picture" : "move θ; switch on the periodic potential";
      ro.clear(); keysFor();
      if (f) drawField(); else drawRing();
    }
    modeSel.on((v) => { mode = v; sync(); });
    V0s.on(() => { keysFor(); drawRing(); }); thS.on(drawRing);
    cvA.onResize = drawField; cvB.onResize = drawField; cvC.onResize = drawRing; cvD.onResize = drawRing;
    k.onTheme(() => { keysFor(); if (mode === "field") drawField(); else drawRing(); });
    sync();
  },
});

})();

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
