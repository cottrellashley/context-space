  /* The locator: the plate in miniature with one idea marked. It answers "where is this page on the map":
     the part it belongs to (drawn darker), what it leans on (arrows in) and what leans on it (arrows out).
     Marks are sized in screen pixels, so it reads the same at any width. */
  function buildLocator(id, o = {}) {
    const idea = id && NODES.has(id) ? NODES.get(id) : null, pl = o.plate || (idea && idea.plate) || PLATES[0];
    const P = pl, W = P.w, H = P.h, n = idea && idea.plate === pl ? idea : null;   // an idea is marked only on its own plate
    if (!n) id = null;
    const own = new Set(n && !o.bare ? n.part.nodes : []), near = new Set(n && !o.bare ? n.needs.concat(n.leads) : []);
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", focusable: "false" });
    const faint = S("g"), strong = S("g"), heads = [];
    // the shaded ground of the part: narrower on a small plate, so that it stays a ribbon
    if (n && !o.bare) svg.append(territory(n.part, Math.max(36, Math.min(66, W * 0.045))));
    for (const e of P.edges || []) {
      const hot = !o.bare && (e.from === id || e.to === id);
      (hot ? strong : faint).append(S("path", { class: "lc-e" + (hot ? " hot" : own.has(e.from) && own.has(e.to) ? " own" : ""), d: e.d }));
      if (hot && e.h) { const hd = S("path", { class: "lc-h" }); heads.push([hd, (e.h.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)]); strong.append(hd); }
    }
    const dots = S("g"), dotEls = [];
    let halo = null, ring = null, hereDot = null, way = null;
    for (const mid of pl.ids) {
      const m = NODES.get(mid), at = P.nodes && P.nodes[m.id];
      if (!at) continue;
      const kind = m.id === id ? "here" : near.has(m.id) ? "near" : own.has(m.id) ? "own" : "far";
      // the next stop keeps its own mark and gains a dashed ring, with a dotted line to it from here
      if (m.id === o.next && kind !== "here") {
        ring = S("circle", { class: "lc-ring", cx: at.x, cy: at.y });
        const from = P.nodes[id];
        if (from) { way = S("path", { class: "lc-go", d: `M${from.x} ${from.y}L${at.x} ${at.y}` }); strong.append(way); }
        dots.append(ring);
      }
      const c = S("circle", { class: `lc-n ${kind} ${Store.state(m.id)}`, cx: at.x, cy: at.y });
      dotEls.push([c, kind]);
      if (kind === "here") { halo = S("circle", { class: "lc-halo", cx: at.x, cy: at.y }); hereDot = c; } else dots.append(c);
    }
    svg.append(faint, strong);
    if (halo) svg.append(halo);
    svg.append(dots);
    if (hereDot) svg.append(hereDot);
    // the window a larger drawing of the plate is showing
    const frame = o.frame ? S("rect", { class: "lc-frame", x: 0, y: 0, width: W, height: H }) : null;
    if (frame) svg.append(frame);
    const PX = Object.assign({ far: 2.1, own: 2.6, near: 3.1, next: 3.1, here: 3.7, halo: 9.5 }, o.px);
    function fit() {
      const w = svg.getBoundingClientRect().width;
      if (!w) return;
      const u = W / w, f = Math.min(1.5, Math.max(1, w / 250));   // plate units per pixel; marks a little larger on a larger drawing
      for (const [c, kind] of dotEls) c.setAttribute("r", (PX[kind] * f * u).toFixed(1));
      if (halo) halo.setAttribute("r", (PX.halo * f * u).toFixed(1));
      // dashes are set in the drawing's own units: not every browser keeps a pattern at screen size on a scaled drawing
      if (ring) { ring.setAttribute("r", (7.2 * f * u).toFixed(1)); ring.setAttribute("stroke-width", (1.2 * u).toFixed(2)); ring.setAttribute("stroke-dasharray", `${(2.4 * u).toFixed(1)} ${(2.4 * u).toFixed(1)}`); }
      if (way) { way.setAttribute("stroke-width", (1.5 * u).toFixed(2)); way.setAttribute("stroke-dasharray", `0.01 ${(4.2 * u).toFixed(1)}`); }
      const k = Math.max(1, 0.62 * f * u);
      for (const [hd, q] of heads) {
        if (q.length < 8) continue;
        const cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4;
        const pt = (i) => `${(cx + (q[i] - cx) * k).toFixed(1)} ${(cy + (q[i + 1] - cy) * k).toFixed(1)}`;
        hd.setAttribute("d", `M${pt(0)}L${pt(2)}L${pt(4)}L${pt(6)}Z`);
      }
    }
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(svg);
    const setFrame = (x, y, w, hh) => { if (frame) { frame.setAttribute("x", x.toFixed(0)); frame.setAttribute("y", y.toFixed(0)); frame.setAttribute("width", w.toFixed(0)); frame.setAttribute("height", hh.toFixed(0)); } };
    return { el: svg, fit, setFrame, destroy: () => ro && ro.disconnect() };
  }
  // the small keys under a locator, drawn with the marks themselves
  const locKey = (kind, text) => {
    const m = S("svg", { class: "lc-keymark", viewBox: "0 0 16 16", "aria-hidden": "true" });
    if (kind === "here") m.append(S("circle", { class: "lc-halo", cx: 8, cy: 8, r: 8 }), S("circle", { class: "lc-n here", cx: 8, cy: 8, r: 3.1 }));
    else m.append(S("circle", { class: "lc-ring", cx: 8, cy: 8, r: 6.4, "stroke-width": 1.2, "stroke-dasharray": "2.4 2.4" }), S("circle", { class: "lc-n next", cx: 8, cy: 8, r: 2.7 }));
    return h("span", { class: "lc-key" }, m, text);
  };

  /* Where the plate is wider than its window (a phone), a miniature sits in the corner with the window drawn on it;
     touching the miniature moves the window. */
  function withNavigator(plate, hereId, own) {
    const P = plate.pl, W = P.w, H = P.h;
    const loc = own || buildLocator(hereId, { plate: P, bare: true, frame: true, px: { far: 1.25, own: 1.25, near: 1.25, next: 1.25, here: 2.2, halo: 5.4 } });
    // the miniature lies in a layer the size of the plate, and keeps to the bottom of the window inside it
    const nav = h("div", { class: "plate-nav", "aria-hidden": "true" }, loc.el);
    const wrap = h("div", { class: "plate-wrap" }, plate.el, h("div", { class: "plate-over" }, nav));
    const pl = plate.el;
    let raf = 0;
    function sync() {
      raf = 0;
      const over = pl.scrollWidth > pl.clientWidth + 2 || pl.scrollHeight > pl.clientHeight + 2;
      wrap.classList.toggle("panned", over);
      if (!over) return;
      const k = W / plate.svg.getBoundingClientRect().width;
      loc.setFrame(pl.scrollLeft * k, pl.scrollTop * k, Math.min(W, pl.clientWidth * k), Math.min(H, pl.clientHeight * k));
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(sync); };
    pl.addEventListener("scroll", later, { passive: true });
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(later) : null;
    if (ro) ro.observe(pl);
    // touch or drag on the miniature: that spot comes to the middle of the window
    const to = (e) => {
      const b = loc.el.getBoundingClientRect(), k = plate.svg.getBoundingClientRect().width / W;
      pl.scrollLeft = ((e.clientX - b.left) / b.width) * W * k - pl.clientWidth / 2;
      pl.scrollTop = ((e.clientY - b.top) / b.height) * H * k - pl.clientHeight / 2;
    };
    nav.addEventListener("pointerdown", (e) => { nav.setPointerCapture(e.pointerId); to(e); e.preventDefault(); });
    nav.addEventListener("pointermove", (e) => { if (nav.hasPointerCapture(e.pointerId)) to(e); });
    return { el: wrap, sync: later, destroy: () => { if (ro) ro.disconnect(); loc.destroy(); } };
  }

