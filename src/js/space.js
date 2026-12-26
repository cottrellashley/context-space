  /* ---------- the chart the atlas opens on ----------
     One level above the plates. The size of a thing runs across and its complexity runs up, and each plate is a disc
     at its place. tools/make_data.py composes the chart with the routines that compose the plates, and it is drawn
     here with their marks, so that it reads as one more sheet of the same atlas: fine lines for the flow, names in
     small capitals, a disc for each place that can be entered.
     Time is the third direction. The chart is drawn for one stretch of time, chosen on the rule at its top right;
     a stretch always hangs from one end, the first so-long after the Big Bang or the last so-long before today. */
  // "10^-19" in running words becomes a power set as a superscript
  function powers(str) {
    const f = document.createDocumentFragment();
    String(str).split(/(10\^-?\d+)/).forEach((part) => {
      const m = /^10\^(-?\d+)$/.exec(part);
      if (m) f.append("10", h("sup", { text: m[1].replace("-", "\u2212") })); else if (part) f.append(part);
    });
    return f;
  }
  // how far the reader has gone on a plate
  function plateStat(pl) {
    const written = pl.ids.filter((id) => !NODES.get(id).planned);
    return { written, opened: written.filter((id) => Store.state(id) !== "new").length, got: written.filter((id) => Store.state(id) === "got").length };
  }
  const plateState = (pl) => { const st = plateStat(pl); return !pl.drawn ? "planned" : st.got && st.got === st.written.length ? "got" : st.opened ? "seen" : "new"; };
  const plateCount = (pl) => (pl.drawn ? `${cap(words(pl.ids.length))} ideas in ${pl.partList.length === 1 ? "one part" : words(pl.partList.length) + " parts"}.` : `Not drawn yet. ${cap(words((pl.to_come || []).length))} ideas are listed from the sources.`);
  let chartSeq = 0, fromPlate = null;   // fromPlate: the disc the reader has just picked on the chart: { id, rect, at }
  function buildChart(o = {}) {
    const P = DATA.space, W = P.w, H = P.h, R = 15.5;
    const text = (cls, x, y, str, anchor) => { const t = S("text", { class: cls, x, y, "text-anchor": anchor || "start" }); t.textContent = str; return t; };
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "Context Space: the atlas on one chart. The size of a thing runs across and its complexity runs up. Each disc is a plate." });
    // the mountain is drawn whole and shown through a window: the levels that exist by the end of the chosen stretch, as far as the horizon
    const cid = "chart-then-" + ++chartSeq, win = S("rect", { x: P.x0 - 2, y: 0, width: P.x1 - P.x0 + 4, height: P.ground });
    svg.append(S("defs", null, S("clipPath", { id: cid }, win)));
    const mount = S("g", { "clip-path": `url(#${cid})`, "aria-hidden": "true" });
    // the body of the mountain, as the faintest wash, so that what exists stands out from the empty sheet
    mount.append(S("path", { class: "sp-body", d: P.outline }));
    for (const s of P.streams) { mount.append(S("path", { class: "stream", d: s.d })); if (s.h) mount.append(S("path", { class: "stream-head", d: s.h })); }
    mount.append(S("path", { class: "sp-shore", d: P.outline }));
    // a wash of paper over the levels a late stretch is not about
    const veil = S("rect", { class: "sp-veil", x: P.x0 + 1, y: 0, width: P.x1 - P.x0 + 2, height: 0 });
    mount.append(veil);
    const deep = S("g", { "aria-hidden": "true" });
    for (const s of P.deep) { deep.append(S("path", { class: "stream", d: s.d })); if (s.h) deep.append(S("path", { class: "stream-head", d: s.h })); }
    const brow = S("path", { class: "sp-shore" }), far = S("path", { class: "sp-far" }), farT = text("sp-mark-t halo", 0, 0, "the horizon");
    // the ground under the mountain, and the two axes: sizes along the foot of the sheet, levels up its left edge
    const rule = S("g", { "aria-hidden": "true" }), ay = P.top - 24, ax = P.x1 + 14;
    rule.append(S("path", { class: "sp-ground", d: `M${P.x0} ${P.ground}H${P.x1}` }),
      S("path", { class: "sp-axis", d: `M${P.x0} ${ay}V${P.frame}H${ax}` }),
      S("path", { class: "sp-axis-head", d: `M${P.x0} ${ay - 9}l3.6 10l-3.6 -2.5l-3.6 2.5Z` }),
      S("path", { class: "sp-axis-head", d: `M${ax + 9} ${P.frame}l-10 -3.6l2.5 3.6l-2.5 3.6Z` }));
    for (const t of P.ticks) {
      rule.append(S("path", { class: "sp-tick", d: `M${t.x} ${P.frame}v6` }));
      const lab = S("text", { class: "sp-pow", x: t.x, y: P.frame + 22, "text-anchor": "middle" });
      if (t.exp === 0) lab.textContent = "1 m";
      else { lab.append("10"); const e = S("tspan", { class: "sp-exp", dy: "-5" }); e.textContent = String(t.exp).replace("-", "\u2212"); const m = S("tspan", { dy: "5" }); m.textContent = "\u2009m"; lab.append(e, m); }
      rule.append(lab);
    }
    rule.append(text("sp-mark-t", P.x0, P.frame + 41, "the Planck length"), text("sp-mark-t", P.x1, P.frame + 41, "the edge of what can be seen", "end"));
    svg.append(mount, brow, far, deep, rule, farT);
    // the names of the axes, set as the parts of a plate are named
    const mid = (P.x0 + P.x1) / 2;
    svg.append(text("part-name", P.x0 + 14, ay + 3, "Complexity"), text("part-blurb", P.x0 + 14, ay + 22, "how intricately a thing\u2019s parts are organised"),
      text("part-name", mid - 8, P.frame + 41, "Scale", "end"), text("part-blurb", mid + 4, P.frame + 41, "the size of a thing, in metres"));
    // the levels, each named where it begins, with a tick on the axis and a dotted line across to the name
    const levelEls = P.levels.map((l) => {
      const g = S("g", { class: "sp-level" }), y = l.ny - 5;
      g.append(S("path", { class: "sp-tick", d: `M${P.x0} ${y}h6` }));
      if (l.grat) g.append(S("path", { class: "sp-grat", d: `M${l.grat[0]} ${y}H${l.grat[1]}` }));
      const blurb = text("part-blurb halo", l.x, l.ny + 19, l.blurb, l.anchor);
      g.append(text("part-name halo", l.x, l.ny, l.name, l.anchor), blurb);
      svg.append(g);
      return { g, blurb };
    });
    svg.append(text("part-name halo", P.under.x, P.under.y, P.under.name), text("part-blurb halo", P.under.bx, P.under.y, P.under.blurb));
    // an arrow runs from a plate to one that leans on it
    const edges = S("g", { "aria-hidden": "true" });
    const edgeEls = P.edges.map((e) => { const els = [S("path", { class: "edge", d: e.d }), S("path", { class: "edge-head", d: e.h })]; edges.append(...els); return { e, els }; });
    svg.append(edges);
    // a few familiar things, to give the mountain its bearings
    const markEls = P.marks.map((m) => {
      const g = S("g", { class: "sp-mark", "aria-hidden": "true" });
      g.append(S("circle", { cx: m.x, cy: m.y, r: 2.6 }), text("sp-mark-t halo", m.x + m.lx, m.y + m.ly, m.name, m.ax));
      svg.append(g);
      return g;
    });
    // the plates: discs like the ideas on a plate, each carrying its numeral
    const tip = h("div", { class: "map-tip", hidden: true });
    document.body.append(tip);
    const plateEls = new Map();
    // (in the order of their numerals, so that the keyboard walks them in order)
    for (const pl of PLATES) {
      const q = P.plates.find((x) => x.id === pl.id);
      if (!q) continue;
      const here = o.here === pl, state = plateState(pl);
      const g = S("g", { class: `node ${state}${here ? " here" : ""}`, transform: `translate(${q.x} ${q.y})`, tabindex: "0", role: "link", "aria-label": `Plate ${pl.num}, ${pl.name}. ${q.where} ${plateCount(pl)}${here ? " You left off here." : ""}` });
      g.dataset.plate = pl.id;
      if (here) g.append(S("circle", { class: "here-halo", r: R + 12.5 }));
      g.append(S("circle", { class: "disc", r: R }), text("sp-num", 0, 5, pl.num, "middle"));
      const lab = S("text", { class: "lab halo", "text-anchor": q.ax });
      q.lines.forEach((ln, i) => { const ts = S("tspan", { x: q.lx, y: q.ly + i * 16 }); ts.textContent = ln; lab.append(ts); });
      g.append(lab);
      // the words go where the sheet is clear: over the name, or under it where the name stands close under an edge
      if (here) { const over = q.ly - 18; g.append(text("here-lab halo", q.lx, !q.under && q.y + over < P.levels[0].top + 26 ? q.ly + q.lines.length * 16 + 2 : over, "You left off here", q.ax)); }
      const open = () => { tip.hidden = true; fromPlate = { id: pl.id, rect: g.querySelector(".disc").getBoundingClientRect(), at: performance.now() }; go("plate-" + pl.id); };
      g.addEventListener("click", open);
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      const hot = (on) => {
        for (const { e, els } of edgeEls) { const mine = e.from === pl.id || e.to === pl.id; els.forEach((el) => { el.classList.toggle("hot", on && mine); el.classList.toggle("dim", on && !mine); }); }
        plateEls.forEach((other, id) => { if (id !== pl.id) other.g.classList.toggle("dim", on && !pl.leans.some((x) => x.id === id) && !pl.feeds.some((x) => x.id === id)); });
      };
      const place = (e) => { const w = tip.offsetWidth || 220; let x = e.clientX + 16; if (x + w > innerWidth - 8) x = e.clientX - w - 16; tip.style.left = Math.max(8, x) + "px"; tip.style.top = e.clientY + 18 + "px"; };
      g.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;
        hot(true); tip.hidden = false; tip.textContent = "";
        tip.append(h("b", { text: `Plate ${pl.num}. ${pl.name}` }), pl.blurb, h("i", { text: plateCount(pl) }));
        place(e);
      });
      g.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") place(e); });
      g.addEventListener("pointerleave", () => { hot(false); tip.hidden = true; });
      g.addEventListener("focus", () => hot(true));
      g.addEventListener("blur", () => hot(false));
      plateEls.set(pl.id, { g, q });
      svg.append(g);
    }
    // where the outline of the mountain crosses a level line or an upright line
    const poly = P.outline.slice(1).split("L").map((s) => s.split(" ").map(Number));
    const cross = (at, upright) => {
      const out = [], a = upright ? 0 : 1, b = 1 - a;
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length];
        if ((p[a] > at) !== (q[a] > at)) out.push(p[b] + ((at - p[a]) * (q[b] - p[b])) / (q[a] - p[a]));
      }
      return out;
    };
    const summit = P.levels[P.levels.length - 1].top;
    // the window on the mountain: everything up to the level "top", as far across as "x"
    function frame(x, top) {
      win.setAttribute("y", (top - 1).toFixed(1)); win.setAttribute("height", (P.ground - top + 1).toFixed(1)); win.setAttribute("width", (x - P.x0 + 2).toFixed(1));
      // the brow: the top of the highest level there is so far
      const xs = top > summit + 0.5 ? cross(top + 0.5, false) : [];
      const xl = xs.length ? Math.min(...xs) : 0, xr = xs.length ? Math.min(x, Math.max(...xs)) : 0;
      brow.setAttribute("d", xr > xl ? `M${xl.toFixed(1)} ${top.toFixed(1)}H${xr.toFixed(1)}` : "");
      // the horizon: how far light has had time to travel
      const near = x < P.x1 - 1.5, ys = near ? cross(x, true) : [], y0 = ys.length ? Math.max(top, Math.min(...ys)) : top;
      far.setAttribute("d", near ? `M${x.toFixed(1)} ${y0.toFixed(1)}V${P.ground}` : "");
      farT.style.display = near ? "" : "none";
      if (near) { const left = x > P.x1 - 120; farT.setAttribute("x", (x + (left ? -8 : 8)).toFixed(1)); farT.setAttribute("y", (y0 + 15).toFixed(1)); farT.setAttribute("text-anchor", left ? "end" : "start"); }
    }
    // the chart for one stretch of time: i counts the stops of the rule
    let now = null, raf = 0;
    function setRange(i, quick) {
      const r = P.ranges[i], alive = new Set(r.levels), told = new Set(r.active);
      P.levels.forEach((l, k) => {
        const { g, blurb } = levelEls[k];
        g.classList.toggle("off", !alive.has(l.id)); g.classList.toggle("quiet", alive.has(l.id) && !told.has(l.id));
        // the base is named inside itself, and in the earliest stretches its gloss would run past the horizon
        if (!k) blurb.style.display = l.x + 190 > r.x ? "none" : "";
      });
      P.marks.forEach((m, k) => { markEls[k].style.display = m.born > r.to || m.x > r.x ? "none" : ""; markEls[k].classList.toggle("quiet", !told.has(m.level)); });
      // a plate is inked when the stretch is about the level it stands on; mathematics always is
      plateEls.forEach(({ g, q }) => { g.classList.toggle("quiet", !!q.level && !told.has(q.level)); g.style.display = q.level && (!alive.has(q.level) || q.x > r.x) ? "none" : ""; });
      for (const { e, els } of edgeEls) { const a = plateEls.get(e.from), b = plateEls.get(e.to), quiet = !!(b && b.g.classList.contains("quiet")) || !!(a && a.q.level && a.g.classList.contains("quiet")); els.forEach((el) => el.classList.toggle("quiet", quiet)); }
      if (r.veil) { veil.setAttribute("y", r.veil[0]); veil.setAttribute("height", r.veil[1] - r.veil[0]); } else veil.setAttribute("height", 0);
      svg.classList.toggle("late", r.side === "last");
      // the window moves to its new place, so that the mountain is seen to grow
      const to = { x: r.x, top: r.top };
      cancelAnimationFrame(raf);
      if (!now || quick || calm()) { now = to; frame(now.x, now.top); return; }
      const from = now, t0 = performance.now(), D = 460;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
        now = { x: from.x + (to.x - from.x) * e, top: from.top + (to.top - from.top) * e };
        frame(now.x, now.top);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    setRange(o.range == null ? P.start : o.range, true);
    const el = h("div", { class: "plate space-map", tabindex: "-1" }, svg);
    // on a narrow screen the sheet is wider than its window: start with the plates, names and all, in the middle of it
    function center() {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      const box = svg.getBoundingClientRect();
      let lo = Infinity, hi = -Infinity;
      plateEls.forEach(({ g }) => { const b = g.getBoundingClientRect(); if (b.width) { lo = Math.min(lo, b.left - box.left); hi = Math.max(hi, b.right - box.left); } });
      if (hi > lo) el.scrollLeft = Math.max(0, (lo + hi) / 2 - el.clientWidth / 2);
    }
    const discOf = (id) => { const p = plateEls.get(id); return p ? p.g.querySelector(".disc") : null; };
    return { el, svg, pl: P, setRange, center, discOf, mini: () => buildWorld({ frame: true }), destroy: () => { cancelAnimationFrame(raf); tip.remove(); } };
  }

  /* The chart in miniature: the outline of the mountain, the ground, and the plates as points, one of them marked.
     With the miniature of a plate under it, it makes the small map on a page: where the plate lies in the whole,
     and where the page lies on the plate. Marks are sized in screen pixels, as on the locator. */
  function buildWorld(o = {}) {
    const P = DATA.space, W = P.w, Hh = P.frame + 6, here = o.plate || null;
    const svg = S("svg", { viewBox: `0 0 ${W} ${Hh}`, "aria-hidden": "true", focusable: "false" });
    svg.append(S("path", { class: "lc-e own", d: P.outline }), S("path", { class: "lc-e own", d: `M${P.x0} ${P.top - 20}V${P.frame}H${P.x1}M${P.x0} ${P.ground}H${P.x1}` }));
    for (const e of P.edges) svg.append(S("path", { class: "lc-e", d: e.d }));
    const dots = [];
    let halo = null, at = null;
    for (const q of P.plates) {
      const pl = PLATES.find((x) => x.id === q.id);
      if (!pl) continue;
      const mine = pl === here, c = S("circle", { class: `lc-n ${mine ? "here" : "near"}${pl.drawn ? "" : " todo"}`, cx: q.x, cy: q.y });
      if (mine) { halo = S("circle", { class: "lc-halo", cx: q.x, cy: q.y }); svg.append(halo); at = q; }
      dots.push([c, mine]);
    }
    for (const [c, mine] of dots) if (!mine) svg.append(c);
    for (const [c, mine] of dots) if (mine) svg.append(c);
    const frame = o.frame ? S("rect", { class: "lc-frame", x: 0, y: 0, width: W, height: Hh }) : null;
    if (frame) svg.append(frame);
    const PX = Object.assign({ dot: 2.2, here: 3.2, halo: 7.5 }, o.px);
    function fit() {
      const w = svg.getBoundingClientRect().width;
      if (!w) return;
      const u = W / w, f = Math.min(1.5, Math.max(1, w / 250));
      for (const [c, mine] of dots) c.setAttribute("r", ((mine ? PX.here : PX.dot) * f * u).toFixed(1));
      if (halo) halo.setAttribute("r", (PX.halo * f * u).toFixed(1));
    }
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(svg);
    const setFrame = (x, y, w, hh) => { if (frame) { frame.setAttribute("x", x.toFixed(0)); frame.setAttribute("y", Math.max(0, y).toFixed(0)); frame.setAttribute("width", w.toFixed(0)); frame.setAttribute("height", Math.min(Hh, hh).toFixed(0)); } };
    // where the marked plate is, as fractions of the drawing
    return { el: svg, fit, setFrame, spot: at ? [at.x / W, at.y / Hh] : null, destroy: () => ro && ro.disconnect() };
  }

  /* The rule of time. It runs from the Big Bang at its left end to today at its right, and a stretch hangs from one end:
     moving the knob rightward lengthens "the first so-long" until it is the whole, then shortens "the last so-long".
     Its stops are the stretches that have a story of their own. */
  function buildWhen(start, onPick) {
    const P = DATA.space, RG = P.ranges, n = RG.length;
    const Wd = 300, A = 7, B = Wd - 7, Y = 15, at = (i) => A + ((i + 1) / (n + 1)) * (B - A);
    const svg = S("svg", { viewBox: `0 0 ${Wd} 30`, focusable: "false" });
    const band = S("rect", { class: "when-band", y: Y - 7.5, height: 15 });
    svg.append(band, S("path", { class: "when-line", d: `M${A} ${Y}H${B}M${A} ${Y - 10}v20M${B} ${Y - 10}v20` }));
    RG.forEach((r, i) => {
      const x = at(i);
      // at the middle the two halves of the rule meet: one counts from the beginning, the other back from today
      svg.append(r.side === "all" ? S("path", { class: "when-tick", d: `M${x - 4.5} ${Y + 6}l4 -12M${x + 0.5} ${Y + 6}l4 -12` }) : S("path", { class: "when-tick", d: `M${x} ${Y - 5}v10` }));
    });
    const knob = S("circle", { class: "when-knob", cy: Y, r: 6.5 });
    svg.append(knob);
    // each stop says what it is when the pointer rests on it
    RG.forEach((r, i) => { const hit = S("rect", { class: "when-hit", x: (at(i) - (B - A) / (n + 1) / 2).toFixed(1), y: 0, width: ((B - A) / (n + 1)).toFixed(1), height: 30 }), t = S("title", {}); t.textContent = r.name; hit.append(t); svg.append(hit); });
    const input = h("input", { type: "range", class: "when-in", min: "0", max: String(n - 1), step: "1", value: String(start), "aria-label": "The stretch of time the chart shows" });
    const name = h("p", { class: "when-name" });
    const rule = h("div", { class: "when-rule" }, svg, input);
    const el = h("div", { class: "when", role: "group", "aria-label": "Time" },
      h("p", { class: "when-k", text: "Time" }), name, rule,
      h("p", { class: "when-ends", "aria-hidden": "true" }, h("span", { text: "the Big Bang" }), h("span", { text: "today" })));
    let cur = -1;
    function show(i, quiet) {
      i = Math.max(0, Math.min(n - 1, i));
      if (i === cur) return;
      cur = i;
      const r = RG[i], x = at(i), a = r.side === "last" ? x : A, b = r.side === "first" ? x : B;
      knob.setAttribute("cx", x.toFixed(1));
      band.setAttribute("x", a.toFixed(1)); band.setAttribute("width", (b - a).toFixed(1));
      name.textContent = r.name;
      input.value = String(i); input.setAttribute("aria-valuetext", r.name);
      if (!quiet) onPick(i);
    }
    input.addEventListener("input", () => show(+input.value));
    // a touch or a drag anywhere on the rule goes to the nearest stop
    const pick = (e) => { const b = svg.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * Wd; let best = 0; for (let i = 1; i < n; i++) if (Math.abs(at(i) - x) < Math.abs(at(best) - x)) best = i; show(best); };
    rule.addEventListener("pointerdown", (e) => { if (e.button) return; rule.setPointerCapture(e.pointerId); pick(e); input.focus({ preventScroll: true }); e.preventDefault(); });
    rule.addEventListener("pointermove", (e) => { if (rule.hasPointerCapture(e.pointerId)) pick(e); });
    show(start, true);
    return { el, show, get value() { return cur; } };
  }
