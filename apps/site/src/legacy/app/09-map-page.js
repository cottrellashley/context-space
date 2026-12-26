  /* ---------------- a plate: one map of the atlas, on a page of its own ---------------- */
  // where an idea that is still to come is treated: "Skinner 3.1.3; MacKenzie 7"
  function sourceRefs(from) {
    const out = document.createDocumentFragment(), items = LIB.items || [];
    (from || []).forEach(([key, where], i) => {
      if (i) out.append("; ");
      const k = items.findIndex((it) => it.key === key), book = BOOKS[key];
      const name = k >= 0 ? items[k].short || authors(items[k].authors) : key === "nakahara" ? "Nakahara" : key === "schuller" ? "Schuller" : key;
      const text = `${name}${where ? " " + where : ""}`;
      out.append(k >= 0 ? h("a", { href: `#library--${k + 1}`, title: items[k].title, text }) : book ? h("a", { href: "#books", title: book.title, text }) : text);
    });
    return out;
  }
  // the plates an idea-by-idea link ties this plate to: those it draws on, and those that draw on it
  function platesBeside(pl) {
    const before = new Set(pl.leans), after = new Set(pl.feeds);
    for (const id of pl.ids) {
      const n = NODES.get(id);
      for (const x of n.needs.concat(n.roots)) { const q = NODES.get(x).plate; if (q !== pl) before.add(q); }
      for (const x of n.leads.concat(n.feeds)) { const q = NODES.get(x).plate; if (q !== pl) after.add(q); }
    }
    const inOrder = (set) => PLATES.filter((q) => set.has(q));
    return { before: inOrder(before), after: inOrder(after) };
  }
  function renderPlatePage(pl) {
    const lastRead = Store.last(), hereId = lastRead && NODES.has(lastRead) && NODES.get(lastRead).plate === pl ? lastRead : null;
    const page = h("div", { class: "pl-page" + (pl.drawn && pl.w <= 820 ? " narrow" : "") });
    if (pl.drawn) page.style.setProperty("--plate-w", Math.round(pl.w * 1.06) + "px");
    // the head: the map's numeral and name, and beside them the front page in miniature with its place marked
    const world = buildWorld(pl);
    onDispose(world.destroy);
    page.append(h("header", { class: "pl-head" },
      h("div", { class: "page-head" },
        h("p", { class: "pl-k" }, upLink(pl), h("span", { class: "fig-n", text: `Map ${pl.num}` })),
        h("h1", { text: pl.name }),
        h("p", { text: pl.blurb })),
      h("a", { class: "pl-world", href: "#map--" + pl.subject.in, title: "Open the front page here", "aria-label": `Where Map ${pl.num} is on the front page. Open it there.` },
        world.el, h("span", { class: "lc-cap" }, powers(pl.where)))));

    const tc = pl.to_come || [];
    if (pl.drawn) {
      const plate = buildPlate({ plate: pl, here: hereId, hereLabel: "You left off here" });
      const framed = withNavigator(plate, hereId);
      onDispose(plate.destroy);
      onDispose(framed.destroy);
      // the route drawn on the plates: the one being followed, until the reader picks another to look at (or none)
      const drawnNow = () => (shownRoute === undefined ? Store.route() || null : shownRoute);
      const offered = routesOn(pl);
      const pick = h("ul", { class: "routes-pick", "aria-label": "Draw a route on this map" }, h("li", null, h("b", { text: "Draw a route" })));
      const detail = h("div", { class: "pl-route" });
      const choose = (rid) => {
        const r = rid ? offered.find((x) => x.id === rid) : null;
        pick.querySelectorAll("button").forEach((b) => { const on = !!r && b.dataset.r === r.id; b.setAttribute("aria-pressed", String(on)); b.classList.toggle("hl", on); });
        plate.drawRoute(r || null);
        detail.textContent = "";
        if (r) detail.append(routeDetail(r, pl));
      };
      for (const r of offered) pick.append(h("li", null, h("button", { type: "button", "data-r": r.id, "aria-pressed": "false", title: r.order ? r.name : null, onclick: () => { shownRoute = drawnNow() === r.id ? null : r.id; choose(shownRoute); } }, r.order ? "This map, in order" : r.name)));
      const jump = pl.partList.length > 1 ? h("div", { class: "plate-jump" }, h("span", { text: "Go to" }), pl.partList.map((p) => h("button", { type: "button", onclick: () => plate.goPart(p) }, p.name))) : null;
      const st = plateStat(pl), ported = pl.ids.some((id) => plate.far(id).length);
      const sheet = h("div", { class: "sheet pl-sheet" },
        pick, framed.el, jump,
        h("div", { class: "plate-cap" },
          h("p", null, h("span", { class: "fig-n", text: `Map ${pl.num}.` }), `${plateCount(pl)} An arrow runs from an idea to one that leans on it, and the fine lines are the flow those arrows make.${ported ? " A small numeral beside a point is the number of another map the idea is tied to." : ""} `, h("span", { class: "plate-pan", text: "Drag sideways to follow it, or touch the small map in the corner." })),
          h("p", { class: "now-stat", text: `${plural(st.opened, "idea")} opened, ${st.got} understood.` })),
        legendOf());
      // the same ideas in reading order, part by part
      const parts = h("div", { class: "parts" });
      for (const p of pl.partList) {
        parts.append(h("section", { class: "part", id: `plate-${pl.id}--${p.id}` },
          h("h3", null, p.name, p.blurb ? h("i", { text: p.blurb }) : null),
          h("ol", null, p.nodes.map((id) => { const n = NODES.get(id); return h("li", null, h("a", { href: "#" + id }, mark(id), h("span", { class: "t", text: n.title }), h("small", null, typeset(n.short)))); }))));
      }
      const contents = h("section", { class: "pl-contents", id: `plate-${pl.id}--contents`, "aria-label": "Contents" },
        h("h2", { class: "sec-h", text: "Contents" }), h("p", { class: "sec-note", text: "The same ideas in reading order. Each one comes after everything it leans on." }), parts);
      page.append(h("div", { class: "pl-body" }, sheet, contents), detail);
      $main.append(page);
      choose(drawnNow());
      const place = () => { plate.settle(); plate.center(); framed.sync(); world.fit(); };
      place();
      requestAnimationFrame(place);
    } else {
      page.append(h("p", { class: "pl-none", text: "This map is laid out but not drawn yet. Its ideas are listed below with where each is treated; they become pages, and points on the map, as they are written from those sources." }));
      $main.append(page);
      world.fit();
    }
    if (tc.length) {
      page.append(h("section", { class: "rule-top pl-tocome", id: `plate-${pl.id}--to-come`, "aria-label": "Still to come" },
        h("h2", { class: "sec-h", text: pl.drawn ? "Still to come on this map" : "What this map will hold" }),
        pl.drawn ? h("p", { class: "sec-note", text: "Ideas the sources cover that have no page yet, each with where it is treated." }) : null,
        h("ul", { class: "tocome" }, tc.map((t) => h("li", null, h("span", { class: "t", text: t.title }), h("small", null, sourceRefs(t.from)))))));
    }
    // the plates beside this one, and the plates before and after it in the atlas
    const near = platesBeside(pl), links = h("dl", { class: "l-links pl-near" });
    const row = (label, set) => { if (set.length) { const dd = h("dd"); set.forEach((x, i) => { if (i) dd.append(h("span", { class: "sep", text: ", " })); dd.append(plateLink(x)); }); links.append(h("dt", { text: label }), dd); } };
    row("Leans on", near.before);
    row("Leads to", near.after);
    const prev = PLATES[pl.at - 1], next = PLATES[pl.at + 1];
    page.append(h("section", { class: "rule-top", "aria-label": "Beside this map" },
      h("h2", { class: "sec-h", text: "Beside this map" }),
      links.childNodes.length ? links : null,
      h("p", { class: "rline-ends pl-ends" },
        prev ? h("a", { href: "#plate-" + prev.id, rel: "prev" }, h("small", { text: `Map ${prev.num}` }), h("span", { text: prev.name })) : h("a", { href: "#plates" }, h("small", { text: "Back to" }), h("span", { text: "The plates" })),
        next ? h("a", { class: "next", href: "#plate-" + next.id, rel: "next" }, h("small", { text: `Map ${next.num}` }), h("span", { text: next.name })) : h("a", { class: "next", href: "#plates" }, h("small", { text: "Back to" }), h("span", { text: "The plates" })))));
  }
  function firstUnfinished(list) { return list.find((id) => Store.state(id) !== "got") || list[0]; }
  function nextUp() { return ORDER.filter((id) => Store.state(id) === "new" && NODES.get(id).needs.every((p) => Store.state(p) !== "new")); }
  function routeDetail(r, pl) {
    const chosen = Store.route() === r.id, target = firstUnfinished(r.nodes);
    const done = r.nodes.filter((id) => Store.state(id) === "got").length;
    const here = pl ? r.on.get(pl) : r.nodes.length, across = PLATES.filter((x) => r.on.get(x));
    return h("div", { class: "route" },
      h("div", null,
        h("h3", { text: r.name }),
        h("p", { class: "route-blurb", text: r.blurb }),
        h("div", { class: "route-act" },
          h("a", { class: "btn", href: "#" + target, onclick: () => Store.route(r.id), text: chosen ? "Continue this route" : "Follow this route" }),
          h("span", { text: `${cap(words(r.nodes.length))} ideas${here < r.nodes.length ? `, ${words(here)} of them on this map; it crosses ${plateNums(across)}` : ""}${done ? `, ${done} understood` : ""}${chosen ? ". You are on this route." : "."}` }))),
      // a stop on another plate carries that plate's numeral
      h("ol", { class: "route-stops" }, r.nodes.map((id) => { const n = NODES.get(id); return h("li", null, h("a", { href: "#" + id, title: n.short }, mark(id), h("span", { class: "t" }, n.title, pl && n.plate !== pl ? h("i", { class: "stop-pl", title: `On Map ${n.plate.num}, ${n.plate.name}`, text: n.plate.num }) : null))); })));
  }

