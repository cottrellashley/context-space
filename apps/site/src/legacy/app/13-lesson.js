  /* ---------------- a lesson ---------------- */
  function renderLesson(id) {
    const n = NODES.get(id), tpl = template(id), part = n.part, pl = n.plate;
    if (!n.planned) Store.visit(id);
    setHere(`${n.code}\u2002${n.title}`);

    const page = h("article", { class: "lesson" });
    /* The small map, in two levels like the corner map of a game: the front page with this map's place marked, and under it
       the map with this page marked. Two fine lines open the mark in the picture out into the map.
       It sits beside the emblem on a narrow page, and at the head of the outline rail on a wide one. */
    const world = buildWorld(pl);
    onDispose(world.destroy);
    const worldLink = h("a", { class: "mm-world", href: "#map--" + pl.subject.in, title: `${pl.subject.name}, on the front page`, "aria-label": `This page belongs to ${pl.subject.name}. Open the front page there.` }, world.el);
    const locBtn = h("button", { type: "button", class: "locator main", title: "Open the map (m)", "aria-label": `You are here on Map ${pl.num}, in ${part.name}. Open the map.`, onclick: () => MapSheet.open(id, locBtn) });
    locBtn.style.setProperty("--ar", (pl.w / pl.h).toFixed(3));
    const zoomPath = S("path", {}), zoom = S("svg", { class: "mm-zoom", "aria-hidden": "true", focusable: "false" }, zoomPath);
    const mm = h("div", { class: "minimap" }, worldLink, locBtn, zoom);
    let locator = null;
    // the two lines, and a fine frame round the plate they open onto
    const tie = () => {
      const box = mm.getBoundingClientRect(), a = world.el.getBoundingClientRect(), b = locator ? locator.el.getBoundingClientRect() : null;
      if (!box.width || !a.width || !b || !b.width || !world.spot) { zoomPath.setAttribute("d", ""); return; }
      const x = a.left - box.left + world.spot[0] * a.width, y = a.top - box.top + world.spot[1] * a.height, m = 0.5;
      const l = b.left - box.left - m, r = b.right - box.left + m, t = b.top - box.top - m, bt = b.bottom - box.top + m;
      zoom.setAttribute("viewBox", `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
      const [x2, y2] = a.right <= b.left ? [l, bt] : [r, t];      // the picture stands to the left of the map on a narrow page, and over it in the rail
      zoomPath.setAttribute("d", `M${x.toFixed(1)} ${y.toFixed(1)}L${l.toFixed(1)} ${t.toFixed(1)}M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}M${l.toFixed(1)} ${t.toFixed(1)}H${r.toFixed(1)}V${bt.toFixed(1)}H${l.toFixed(1)}Z`);
    };
    // drawn again when the reader changes route: in the rail it also marks the next stop
    const drawLocator = () => {
      if (locator) locator.destroy();
      const r = routeFor(id), next = r.nodes[r.nodes.indexOf(id) + 1] || null;
      locator = buildLocator(id, { next });
      locBtn.textContent = "";
      const nextKey = next ? locKey("next", "Next") : null;
      if (nextKey) nextKey.classList.add("next");
      locBtn.append(locator.el, h("span", { class: "lc-cap" }, locKey("here", "You are here"), nextKey, h("span", { class: "lc-open", text: "Open the map" })));
      locator.fit(); world.fit(); tie();
    };
    drawLocator();
    onDispose(() => locator && locator.destroy());
    if (typeof ResizeObserver === "function") { const ro = new ResizeObserver(tie); ro.observe(mm); onDispose(() => ro.disconnect()); }
    const top = h("div", { class: "l-top" }, TS.glyph(id, null, "l-glyph"));
    const head = h("header", { class: "l-head" },
      top,
      // where it is: its number, its plate, its part (unless the part has the plate's own name), and its place in the plate's reading order
      h("p", { class: "l-where" }, h("span", { class: "code", text: n.code }), h("a", { class: "l-pl", href: "#plate-" + pl.id, title: `Map ${pl.num}: open its page`, text: pl.name }),
        part.name === pl.name ? null : h("button", { type: "button", class: "l-part", title: "Show this part on the map", onclick: (e) => MapSheet.open(id, e.currentTarget) }, part.name),
        h("span", { text: `idea ${n.at} of ${pl.ids.length}` })),
      h("h1", { text: n.title }),
      h("p", { class: "l-idea" }, typeset(n.short)));
    const links = h("dl", { class: "l-links" });
    // what it builds on and leads to: first on its own plate, then plate by plate across the atlas (the label is written once)
    const rows = (label, ids, none) => {
      let said = false;
      const add = (dd) => { links.append(h("dt", { text: said ? "" : label }), dd); said = true; };
      const own = ids.filter((x) => NODES.get(x).plate === pl);
      if (own.length) add(h("dd", null, ideaList(own)));
      for (const q of PLATES) {
        const there = ids.filter((x) => NODES.get(x).plate === q && q !== pl);
        if (there.length) add(h("dd", null, ideaList(there), h("a", { class: "l-plate", href: "#plate-" + q.id, text: `on Map ${q.num}, ${q.name}` })));
      }
      if (!said && none) add(h("dd", { text: none }));
    };
    rows("Builds on", n.needs, "Nothing. This map begins here.");
    rows("Leads to", n.leads, "Nothing further on the map yet.");
    // where this idea is used, and the mathematics it rests on
    rows("Rests on", n.roots);
    rows("Used in", n.feeds);
    head.append(links);
    let line = buildRouteLine(id, () => lessonRefresh && lessonRefresh());
    head.append(line);
    if (n.counts) {
      const c = n.counts;
      head.append(h("p", { class: "l-facts", text: [plural(c.sections, "section"), c.figures ? plural(c.figures, "live figure") : null, c.exercises ? plural(c.exercises, "exercise") : null].filter(Boolean).join(", ") + "." }));
    }
    page.append(head);

    const prose = h("div", { class: "prose" });
    if (tpl) prose.append(document.importNode(tpl.content, true));
    else {
      prose.append(h("p", { class: "empty", text: "This page is being written. Its figure, derivations and exercises will appear here; the lines above show what it builds on and where it leads." }));
      if (n.plan && n.plan.length) prose.append(h("section", null, h("h2", { text: "What this page will cover" }), h("ul", { class: "plan" }, n.plan.map((t) => h("li", null, typeset(curlText(t))))),
        h("p", { text: "Until it is written, the reading below covers the same ground." })));
    }
    weave(prose);
    // tables scroll on their own on a phone
    prose.querySelectorAll("table").forEach((t) => { if (!t.parentElement.classList.contains("tablebox")) { const b = h("div", { class: "tablebox" }); t.replaceWith(b); b.append(t); } });
    // derivations get a body wrapper
    prose.querySelectorAll("details.derivation").forEach((d) => { const s = d.querySelector(":scope > summary"); const body = h("div", { class: "d-body" }); [...d.childNodes].forEach((c) => { if (c !== s) body.append(c); }); d.append(body); });
    // in the drawn diagrams a label that is a lone symbol is a variable: italic, with upright digits
    prose.querySelectorAll("svg.diagram text").forEach((t) => {
      const own = [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.nodeValue).join("");
      if (!/^\s*[\u2212+]?[A-Za-z]{1,2}[*\u2032]?\s*$/.test(own)) return;
      t.style.fontStyle = "italic";
      t.querySelectorAll("tspan").forEach((ts) => { if (/^[\s0-9+\u2212=]*$/.test(ts.textContent)) ts.style.fontStyle = "normal"; });
    });
    // sections can be linked to
    const outline = [];
    [...prose.querySelectorAll(":scope > section")].forEach((sec, i) => { const h2 = sec.querySelector(":scope > h2"); if (!h2) return; h2.id = `${id}--${i + 1}`; const label = document.createDocumentFragment(); h2.childNodes.forEach((c) => label.append(c.cloneNode(true))); outline.push({ n: String(i + 1), el: h2, id: h2.id, label }); });
    const quizSrc = prose.querySelector(".quiz");
    if (quizSrc) quizSrc.remove();

    const rawText = tpl ? tpl.content.textContent.replace(/\s+/g, " ").trim() : n.short;
    const tail = [];
    if (quizSrc) tail.push(["ex", "Exercises", buildQuiz(id, quizSrc)]);
    if (!n.planned) tail.push(["ask", "Ask about this page", buildAsk(n, rawText)]);
    const reading = buildReading(n);
    if (reading) tail.push(["reading", "Further reading", reading]);
    if (!n.planned) tail.push(["notes", "Your notes", buildNotes(id)]);
    for (const [key, label, el] of tail) { const h2 = el.querySelector("h2"); h2.id = `${id}--${key}`; outline.push({ n: "", el: h2, id: h2.id, label: document.createTextNode(label) }); }

    // the outline: a list under the head on small screens, a rail beside the text on wide ones
    const toc = h("nav", { class: "toc", "aria-label": "On this page" }, h("p", { class: "toc-h", text: "On this page" }),
      h("ol", null, outline.map((o) => h("li", null, h("a", { href: "#" + o.id, "data-for": o.id }, h("span", { class: "n", text: o.n }), h("span", { class: "t" }, h("span", { class: "tt" }, o.label)))))));
    const railLoc = h("div", { class: "rail-loc" });
    page.append(h("aside", { class: "rail" }, railLoc, toc), prose);
    for (const [, , el] of tail) page.append(el);
    const finish = n.planned ? null : buildFinish(id, () => lessonRefresh && lessonRefresh());
    if (finish) { page.append(finish.el); onDispose(finish.destroy); }
    $main.append(page);
    const wide = matchMedia("(min-width: 1180px)"), rail = railLoc.parentNode;
    const seat = () => { (wide.matches ? railLoc : top).append(mm); locator.fit(); world.fit(); tie(); };
    seat();
    // the outline holds its place just under the map, however tall the map's caption runs
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => rail.style.setProperty("--loc-h", railLoc.offsetHeight + "px"));
      ro.observe(railLoc);
      onDispose(() => ro.disconnect());
    }
    wide.addEventListener("change", seat);
    onDispose(() => wide.removeEventListener("change", seat));
    // a change of route redraws the line at the head and the way onward at the foot, nothing else
    lessonRefresh = () => { const again = buildRouteLine(id, () => lessonRefresh && lessonRefresh()); line.replaceWith(again); line = again; drawLocator(); if (finish) finish.refresh(); };
    onDispose(() => { lessonRefresh = null; });
    renderMath(page);
    const unmount = TS.mountSims(prose);
    onDispose(unmount);

    // which section is being read
    const links2 = new Map([...toc.querySelectorAll("a[data-for]")].map((a) => [a.dataset.for, a]));
    spy = {
      headBottom: 0, cur: undefined,
      update() {
        const h1 = head.querySelector("h1");
        this.headBottom = h1.getBoundingClientRect().bottom + window.scrollY - 52;
        let cur = null;
        for (const o of outline) { if (o.el.getBoundingClientRect().top < window.innerHeight * 0.32) cur = o.id; else break; }
        links2.forEach((a, key) => { if (key === cur) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
        if (cur !== this.cur) {
          // the section reached, set in the bar as the outline sets it (formulas and all)
          this.cur = cur;
          $hereS.textContent = "";
          const a = cur && links2.get(cur);
          if (a) { const num = a.querySelector(".n").textContent; if (num) $hereS.append(num + "\u2002"); a.querySelector(".tt").childNodes.forEach((c) => $hereS.append(c.cloneNode(true))); }
        }
      },
    };
    onDispose(() => { spy = null; });
  }

