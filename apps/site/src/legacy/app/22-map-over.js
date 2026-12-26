  /* ---------------- the map, over the page ---------------- */
  /* The same plate, opened over whatever is being read, with the reader's place marked on it.
     Picking an idea goes there; closing it leaves the page exactly as it was. */
  const MapSheet = (() => {
    let box = null, plate = null, framed = null, opener = null, drawn = null, reading = null, sizer = null, resize = null;
    const minis = [];
    function mount(id) {
      const last = Store.last();
      reading = id && NODES.has(id) ? id : null;
      const hereId = reading || (last && NODES.has(last) ? last : null), n = hereId ? NODES.get(hereId) : null;
      const sheets = PLATES.filter((pl) => pl.drawn), many = sheets.length > 1, hereLabel = reading ? "You are here" : "You left off here";
      const where = h("p", { class: "msheet-where" });
      if (reading) where.append("You are reading ", h("b", { text: `${n.code}\u2002${n.title}` }), `, idea ${n.at} of ${n.plate.ids.length} on Map ${n.plate.num}, ${n.plate.name}.`);
      else if (n) where.append("You left off at ", h("b", { text: `${n.code}\u2002${n.title}` }), ". Pick any idea to open it.");
      else where.append("Pick any idea to open it.");
      const shut = h("button", { type: "button", class: "link-btn msheet-x", onclick: () => close() }, "Close");
      // the plates of the atlas, each as a miniature: one is open at a time
      const tabs = many ? h("div", { class: "msheet-plates", role: "group", "aria-label": "The maps" }) : null;
      const out = h("span", { class: "msheet-out" });
      const pick = h("ul", { class: "routes-pick", "aria-label": "Draw a route on the map" });
      const act = h("p", { class: "msheet-route", "aria-live": "polite" });
      const slot = h("div", { class: "msheet-slot" });
      // a route drawn on the map, and the choice to follow it
      const show = (rid) => {
        drawn = rid;
        const r = rid ? ROUTES.find((x) => x.id === rid) : null;
        pick.querySelectorAll("button").forEach((b) => { const on = b.dataset.r === String(rid); b.setAttribute("aria-pressed", String(on)); b.classList.toggle("hl", on); });
        plate.drawRoute(r);
        act.textContent = "";
        if (resize) requestAnimationFrame(resize);
        if (!r) return;
        const i = reading ? r.nodes.indexOf(reading) : -1, cur = Store.route(), all = !!r.order, mine = all ? !cur || cur === r.id : cur === r.id;
        const here = r.on.get(plate.pl);
        act.append(h("b", { text: r.name }), `, ${words(r.nodes.length)} ${all ? "ideas" : "stops"}${many && !all ? (here ? `, ${words(here)} on this map` : ", none on this map") : ""}${i >= 0 ? `; this page is ${all ? "idea" : "stop"} ${i + 1}` : reading && !all ? "; this page is not on it" : ""}. `);
        if (mine) act.append("You are following it.");
        else act.append(h("button", { type: "button", class: "link-btn", onclick: () => {
          Store.route(all ? null : r.id);
          if (i >= 0) { if (lessonRefresh) lessonRefresh(); close(); } else go(firstUnfinished(r.nodes));
        } }, i >= 0 ? "Follow it from here" : `Follow it from ${NODES.get(firstUnfinished(r.nodes)).title}`));
      };
      const turn = (pl) => {
        if (framed) framed.destroy();
        if (plate) plate.destroy();
        plate = buildPlate({ plate: pl, here: hereId, hereLabel, bold: !!reading, onPick: (to) => { if (to === current) close(); else go(to); } });
        framed = withNavigator(plate, hereId);
        slot.textContent = "";
        slot.append(framed.el);
        pick.textContent = "";
        pick.append(h("li", null, h("b", { text: "Draw a route" })));
        for (const r of routesOn(pl)) pick.append(h("li", null, h("button", { type: "button", "data-r": r.id, "aria-pressed": "false", title: r.order ? r.name : null, onclick: () => show(drawn === r.id ? null : r.id) }, r.order && many ? "This map, in order" : r.name)));
        if (tabs) tabs.querySelectorAll("button").forEach((b) => { const on = b.dataset.plate === pl.id; b.setAttribute("aria-pressed", String(on)); if (on && tabs.scrollWidth > tabs.clientWidth + 2) tabs.scrollLeft = b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2; });
        // ways out of the sheet: this map's own page, its subject among the plates, and the front page
        out.textContent = "";
        if (current !== "plate-" + pl.id) out.append(h("a", { class: "msheet-front", href: "#plate-" + pl.id, text: `Map ${pl.num}, its page and contents` }));
        out.append(h("a", { class: "msheet-front", href: "#plates--" + pl.subject.id, text: pl.subject.name === pl.name.replace("&", "and") ? "Among the plates" : pl.subject.name }), h("a", { class: "msheet-front", href: "#map", text: "The front page" }));
        show(drawn);
        if (resize) { resize(); plate.settle(); plate.center(hereId, 0.5); framed.sync(); }
      };
      if (tabs) for (const pl of sheets) {
        const mini = buildLocator(hereId, { plate: pl, bare: true, px: { far: 0.9, own: 0.9, near: 0.9, next: 0.9, here: 1.9, halo: 4.6 } });
        minis.push(mini);
        mini.el.style.aspectRatio = `${pl.w} / ${pl.h}`;
        tabs.append(h("button", { type: "button", "data-plate": pl.id, "aria-pressed": "false", "aria-label": `Map ${pl.num}, ${pl.name}`, onclick: () => turn(pl) }, mini.el, h("span", { class: "fig-n", text: pl.num }), h("span", { class: "msheet-pn", text: pl.short || pl.name })));
      }
      const legend = legendOf();
      box = h("div", { class: "msheet", onpointerdown: (e) => { if (e.target === box) close(); } },
        h("div", { class: "msheet-box", role: "dialog", "aria-modal": "true", "aria-label": "The map", tabindex: "-1" },
          h("header", { class: "msheet-head" }, h("h2", { text: "The map" }), where, tabs, shut),
          pick, act, slot,
          h("footer", { class: "msheet-foot" }, legend, out)));
      document.body.append(box);
      document.documentElement.style.overflow = "hidden";
      const chosen = Store.route();
      drawn = chosen && ROUTES.some((r) => r.id === chosen) ? chosen : null;
      turn((n && n.plate) || sheets[0]);
      /* The plate is drawn as large as the window allows without scrolling up and down, never smaller than can be read;
         on a wide screen the sheet then closes round it. */
      const inner = box.querySelector(".msheet-box");
      const size = () => {
        if (!box) return;
        const P = plate.pl, room = framed.el;
        const cs = getComputedStyle(box), full = matchMedia("(max-width: 1100px)").matches;   // there the sheet fills the screen
        const availW = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (full ? 0 : 2);
        for (let pass = 0; pass < 2; pass++) {
          const chrome = inner.offsetHeight - room.offsetHeight;
          const availH = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - chrome - (full ? 0 : 2);
          const tall = Math.floor((availH * P.w) / P.h), lo = Math.round(P.w * 0.705), hi = Math.round(P.w * 1.15);
          // room for the whole map: fit it; otherwise it slides sideways, so let it take the height
          const w = availW >= lo ? Math.max(lo, Math.min(availW, tall, hi)) : Math.max(lo, Math.min(hi, tall));
          plate.svg.style.minWidth = plate.svg.style.width = plate.svg.style.maxWidth = w + "px";
          // the sheet closes round the map, but stays wide enough for its own head
          inner.style.width = full ? "" : Math.min(availW, Math.max(w, 1000)) + 2 + "px";
        }
        framed.sync();
      };
      resize = size;
      size();
      plate.settle();
      plate.center(hereId, 0.5);
      framed.sync();
      // the route in use may be off the edge of the row on a phone
      const on = pick.querySelector('[aria-pressed="true"]');
      if (on && pick.scrollWidth > pick.clientWidth + 2) pick.scrollLeft += on.getBoundingClientRect().left - pick.getBoundingClientRect().left - 96;
      if (typeof ResizeObserver === "function") { sizer = new ResizeObserver(size); sizer.observe(box); }
      box.addEventListener("keydown", onKey);
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      // keep the keyboard inside the sheet while it is open
      const items = [...box.querySelectorAll('button, a[href], [tabindex="0"]')].filter((el) => el.getClientRects().length);
      if (!items.length) return;
      const first = items[0], lastEl = items[items.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || !box.contains(at) || at === box.firstChild)) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && at === lastEl) { e.preventDefault(); first.focus(); }
    }
    function unmount() {
      if (!box) return;
      box.remove(); box = null;
      if (sizer) { sizer.disconnect(); sizer = null; }
      resize = null;
      if (framed) framed.destroy();
      if (plate) plate.destroy();
      plate = framed = null;
      while (minis.length) minis.pop().destroy();
      document.documentElement.style.overflow = "";
    }
    // the small map on the page opens out into the large one, and folds back into it
    function morph(change) {
      if (!Move.can()) { change(); return; }
      const small = () => { const el = document.querySelector(".locator.main > svg"); return Move.inView(el) ? el : null; };
      Move.clear();
      Move.name(box ? Move.plateOf(plate.el) : small(), "ts-map");
      Move.run(() => { const was = !!box; change(); Move.name(was ? small() : box ? Move.plateOf(plate.el) : null, "ts-map"); });
    }
    function open(id, from) {
      if (box) return;
      opener = from || document.activeElement;
      morph(() => { if (box) return; mount(id); box.querySelector(".msheet-box").focus({ preventScroll: true }); });
    }
    // back = true: the reader closed it; false: the page underneath is changing and takes care of the move itself
    function close(back = true) {
      if (!box) return;
      if (!back) { unmount(); return; }
      morph(() => { unmount(); if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true }); });
    }
    return { open, close, toggle: (id, from) => (box ? close() : open(id, from)), get isOpen() { return !!box; } };
  })();

