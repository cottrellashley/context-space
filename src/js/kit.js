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

