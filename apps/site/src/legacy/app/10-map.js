  // the ground a part covers on the plate: its points and the arrows among them, thickened into one shape
  function territory(part, r) {
    const P = part.plate, own = new Set(part.nodes), g = S("g", { class: "terr", "aria-hidden": "true" });
    for (const e of P.edges || []) if (own.has(e.from) && own.has(e.to)) g.append(S("path", { d: e.d, "stroke-width": (r * 1.5).toFixed(1) }));
    for (const id of part.nodes) { const at = P.nodes && P.nodes[id]; if (at) g.append(S("circle", { cx: at.x, cy: at.y, r })); }
    return g;
  }

  /* The plate: every idea as a point, arrows from each idea to those that lean on it,
     over the flow those arrows make. Positions and the streamlines come with the data. */
  function buildPlate(o = {}) {
    const pl = o.plate || (o.here && NODES.has(o.here) && NODES.get(o.here).plate) || PLATES[0], P = pl;
    const W = P.w, H = P.h, R = 15.5;
    const here = o.here && NODES.has(o.here) && NODES.get(o.here).plate === pl ? o.here : null;
    const pos = (id) => P.nodes[id];
    const farOf = (id) => { const n = NODES.get(id); return PLATES.filter((q) => q !== pl && n.needs.concat(n.leads, n.feeds, n.roots).some((x) => NODES.get(x).plate === q)); };
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": `Map ${pl.num}, ${pl.name}. Each point is an idea; an arrow runs from an idea to one that leans on it.` });
    // never smaller than can be read (it slides sideways instead), and a small plate is not blown up to fill a wide page
    svg.style.minWidth = Math.round(W * 0.86) + "px";
    svg.style.maxWidth = Math.round(W * 1.06) + "px";
    const herePart = here ? NODES.get(here).part : null;
    // the flow
    if (P.streams) {
      const g = S("g", { "aria-hidden": "true" });
      for (const s of P.streams) { g.append(S("path", { class: "stream", d: s.d })); if (s.h) g.append(S("path", { class: "stream-head", d: s.h })); }
      svg.append(g);
    }
    // part names
    for (const p of pl.partList) {
      const at = (P.parts && P.parts[p.id]) || p;
      const t = S("text", { class: "part-name halo" + (p === herePart && o.bold ? " on" : ""), x: at.x, y: at.y, "text-anchor": at.anchor || "start" });
      t.textContent = p.name;
      svg.append(t);
      if (p.blurb) { const b = S("text", { class: "part-blurb halo", x: at.x, y: at.y + 19, "text-anchor": at.anchor || "start" }); b.textContent = p.blurb; svg.append(b); }
    }
    const routeG = S("g", { "aria-hidden": "true" }), edges = S("g", { "aria-hidden": "true" }), nodes = S("g", {});
    const edgeEls = [];
    for (const e of P.edges || []) {
      const path = S("path", { class: "edge", d: e.d }), ah = S("path", { class: "edge-head", d: e.h });
      edgeEls.push({ from: e.from, to: e.to, els: [path, ah] });
      edges.append(path, ah);
    }
    const nextSet = new Set(nextUp().slice(0, 4));
    const last = Store.last();
    const tip = h("div", { class: "map-tip", hidden: true });
    document.body.append(tip);
    const nodeEls = new Map();
    for (const n of DATA.nodes) {
      if (n.plate !== pl) continue;
      const at = pos(n.id), st = Store.state(n.id);
      // an idea tied to another plate (it leans on an idea there, or is used there) carries that plate's numeral
      const far = farOf(n.id);
      const g = S("g", { class: `node ${st}${nextSet.has(n.id) ? " next" : ""}`, tabindex: "0", role: "link", "aria-label": `${n.title}. ${n.short} (${cap(stateWord[st])}.)`, transform: `translate(${at.x} ${at.y})` });
      g.append(S("circle", { class: "ready", r: R + 7.5 }), S("circle", { class: "disc", r: R }), S("path", { class: "ring-w", d: TS.wobble, transform: `scale(${(R / 15).toFixed(3)})` }));
      const gl = S("g", { class: "gl", transform: "translate(-10 -10) scale(0.8333)", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round" });
      gl.innerHTML = TS.glyphs[n.id] || "";
      g.append(gl);
      const lines = at.lines || [n.title], LH = 16, x0 = at.lx || 0, y0 = at.ly == null ? R + 18 : at.ly, anchor = at.ax || "middle";
      const t = S("text", { class: "lab halo", "text-anchor": anchor });
      lines.forEach((ln, i) => { const ts = S("tspan", { x: x0, y: y0 + i * LH }); ts.textContent = ln; t.append(ts); });
      g.append(t);
      if (far.length) {
        // the numeral takes the corner of the point its name leaves free
        const k = R * 0.72, side = anchor === "start" ? "sw" : anchor === "end" || y0 < 0 ? "se" : "ne";
        const sx = side === "sw" ? -1 : 1, sy = side === "ne" ? -1 : 1;
        const pt = S("text", { class: "port halo", x: (sx * (k + 8)).toFixed(1), y: (sy < 0 ? -k - 5 : k + 14).toFixed(1), "text-anchor": sx < 0 ? "end" : "start" });
        pt.textContent = far.map((q) => q.num).join(" ");
        g.append(S("path", { class: "port-tick", d: `M${(sx * k).toFixed(1)} ${(sy * k).toFixed(1)}l${5.5 * sx} ${5.5 * sy}` }), pt);
        g.setAttribute("aria-label", `${g.getAttribute("aria-label")} Linked to map ${far.map((q) => q.num).join(" and ")}.`);
      }
      g.dataset.id = n.id;
      // picking a point: remember where it was on the screen, so the page can grow out of it
      const open = () => { fromNode = { id: n.id, rect: Move.emblemBox(g.querySelector(".disc")), inv: st === "got", at: performance.now() }; tip.hidden = true; if (o.onPick) o.onPick(n.id); else go(n.id); };
      g.addEventListener("click", open);
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      const hot = (on) => {
        for (const e of edgeEls) { const mine = e.from === n.id || e.to === n.id; e.els.forEach((el) => { el.classList.toggle("hot", on && mine); el.classList.toggle("dim", on && !mine); }); }
        nodeEls.forEach((o, oid) => { if (oid !== n.id) o.classList.toggle("dim", on && !n.needs.includes(oid) && !n.leads.includes(oid)); });
      };
      const place = (e) => { const w = tip.offsetWidth || 220; let x = e.clientX + 16; if (x + w > innerWidth - 8) x = e.clientX - w - 16; tip.style.left = Math.max(8, x) + "px"; tip.style.top = e.clientY + 18 + "px"; };
      g.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;
        hot(true); tip.hidden = false; tip.textContent = "";
        tip.append(h("b", { text: n.title }), typeset(n.short));
        // what ties it to other plates, each idea with its plate's numeral
        const names = (ids) => ids.filter((x) => NODES.get(x).plate !== pl).map((x) => `${NODES.get(x).title} (${NODES.get(x).plate.num})`).join(", ");
        if (names(n.needs)) tip.append(h("i", { text: `Builds on: ${names(n.needs)}.` }));
        if (names(n.roots)) tip.append(h("i", { text: `Rests on: ${names(n.roots)}.` }));
        if (names(n.leads)) tip.append(h("i", { text: `Leads to: ${names(n.leads)}.` }));
        if (names(n.feeds)) tip.append(h("i", { text: `Used in: ${names(n.feeds)}.` }));
        place(e);
      });
      g.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") place(e); });
      g.addEventListener("pointerleave", () => { hot(false); tip.hidden = true; });
      g.addEventListener("focus", () => hot(true));
      g.addEventListener("blur", () => hot(false));
      nodeEls.set(n.id, g);
      nodes.append(g);
    }
    // where the reader is (or was): a ring of highlighter round the point, and the words beside it
    let hereLab = null;
    if (here) {
      const g = nodeEls.get(here), at = pos(here), below = at.ly == null || at.ly > 0;
      g.classList.add("here");
      g.insertBefore(S("circle", { class: "here-halo", r: R + 12.5 }), g.firstChild);
      hereLab = S("text", { class: "here-lab halo", x: 0, y: below ? -(R + 19) : R + 30, "text-anchor": "middle" });
      hereLab.textContent = o.hereLabel || "You are here";
      g.append(hereLab);
      g.setAttribute("aria-label", `${g.getAttribute("aria-label")} ${o.hereLabel || "You are here"}.`);
    }
    // once the plate is on the page: put the words where no name is in the way (above, below, or to one side)
    function settle() {
      if (!hereLab || !svg.isConnected) return;
      const at = pos(here), lines = (at.lines || [""]).length, below = at.ly == null || at.ly > 0, ly = at.ly == null ? R + 18 : at.ly;
      const spots = [
        below ? [0, -(R + 19), "middle"] : [0, R + 30, "middle"],
        below ? [0, ly + lines * 16 + 6, "middle"] : [0, ly - 20, "middle"],
        [R + 17, 5, "start"], [-(R + 17), 5, "end"],
      ];
      const taken = [...svg.querySelectorAll("text")].filter((t) => t !== hereLab && !t.classList.contains("route-n")).map((t) => t.getBoundingClientRect())
        .concat([...nodeEls].filter(([id]) => id !== here).map(([, g]) => g.querySelector(".disc").getBoundingClientRect()));
      // the arrows that touch this point, as a string of small boxes along each (the words should not lie across one)
      const k = svg.getBoundingClientRect().width / W, box = svg.getBoundingClientRect();
      for (const e of edgeEls) {
        if (e.from !== here && e.to !== here) continue;
        const path = e.els[0], len = path.getTotalLength();
        for (let d = 0; d <= len; d += 9) { const p = path.getPointAtLength(d), x = box.left + p.x * k, y = box.top + p.y * k; taken.push({ left: x - 3, right: x + 3, top: y - 3, bottom: y + 3 }); }
      }
      let best = spots[0], least = Infinity;
      for (const sp of spots) {
        hereLab.setAttribute("x", sp[0]); hereLab.setAttribute("y", sp[1]); hereLab.setAttribute("text-anchor", sp[2]);
        const b = hereLab.getBoundingClientRect();
        let hit = 0;
        for (const q of taken) { const w = Math.min(b.right, q.right) - Math.max(b.left, q.left) + 4, hh = Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top) + 2; if (w > 0 && hh > 0) hit += w * hh; }
        if (hit < least) { least = hit; best = sp; }
        if (!hit) break;
      }
      hereLab.setAttribute("x", best[0]); hereLab.setAttribute("y", best[1]); hereLab.setAttribute("text-anchor", best[2]);
    }
    svg.append(routeG, edges, nodes);
    const el = h("div", { class: "plate", tabindex: "-1" }, svg);
    // a route on the map: its stops marked with the highlighter and numbered in order, the rest set back
    function drawRoute(r) {
      routeG.textContent = "";
      // a route that never touches this plate leaves it as it is
      if (r && !r.nodes.some((id) => nodeEls.has(id))) r = null;
      svg.classList.toggle("routed", !!r);
      nodeEls.forEach((g) => g.classList.remove("on-route"));
      if (!r) return;
      let d = "", pen = false;
      r.nodes.forEach((id) => { const q = nodeEls.has(id) ? pos(id) : null; if (q) d += (pen ? "L" : "M") + q.x + " " + q.y; pen = !!q; });
      if (d) routeG.append(S("path", { class: "route-line", d }));
      r.nodes.forEach((id, i) => {
        if (!nodeEls.has(id)) return;
        const q = pos(id);
        nodeEls.get(id).classList.add("on-route");
        routeG.append(S("circle", { class: "route-stop", cx: q.x, cy: q.y, r: R + 7.5 }));
        const t = S("text", { class: "route-n halo", x: q.x - R - 3, y: q.y - R + 2, "text-anchor": "end" });
        t.textContent = String(i + 1);
        routeG.append(t);
      });
    }
    // bring an idea into view where the plate is larger than its window
    function center(id, fx = 0.32) {
      const on = (x) => (x && nodeEls.has(x) ? x : null);
      const at = pos(on(id) || here || on(last) || pl.ids[0]), k = svg.getBoundingClientRect().width / W;
      if (el.scrollWidth > el.clientWidth + 2) el.scrollLeft = Math.max(0, at.x * k - el.clientWidth * fx);
      if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = Math.max(0, at.y * k - el.clientHeight * 0.5);
    }
    // on a narrow screen the plate is wider than the window: bring one part of it into view
    function goPart(p) {
      const xs = p.nodes.map((id) => pos(id).x), k = svg.getBoundingClientRect().width / W;
      const mid = ((Math.min(...xs) + Math.max(...xs)) / 2) * k;
      el.scrollTo({ left: Math.max(0, mid - el.clientWidth / 2), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    return { el, svg, pl, drawRoute, center, goPart, settle, far: farOf, destroy: () => tip.remove() };
  }

