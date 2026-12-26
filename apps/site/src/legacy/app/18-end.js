  /* ---------------- notes and the end of a page ---------------- */
  function buildNotes(id) {
    const ta = h("textarea", { id: `note-${id}`, placeholder: "Your own words, a derivation you want to keep, a question for later…", "aria-label": "Your notes on this idea" });
    ta.value = Store.note(id);
    const saved = h("div", { class: "saved", "aria-live": "polite" });
    const view = h("div", { class: "note-view", "aria-label": "Your notes, typeset" });
    const typeset = () => { const v = ta.value; if (/\$[^$]+\$/.test(v)) { view.innerHTML = md(v); renderMath(view); } else view.textContent = ""; };
    let t = 0, t2 = 0;
    ta.addEventListener("input", () => {
      saved.textContent = "Saving…";
      clearTimeout(t); clearTimeout(t2);
      t2 = setTimeout(typeset, 250);
      t = setTimeout(() => Store.setNote(id, ta.value, (ok) => { saved.textContent = ok ? (Store.mode === "account" ? "Saved to your account." : "Saved in this browser.") : "Couldn’t save just now. Your text is still here."; }), 400);
    });
    typeset();
    return h("section", { class: "block notes", "aria-label": "Your notes" },
      h("h2", { text: "Your notes" }),
      h("p", { class: "block-sub", text: "Private to you. Mathematics between dollar signs is typeset underneath as you write." }), ta, saved, view);
  }
  function routeFor(id) {
    const rid = Store.route();
    return ROUTES.find((x) => x.id === rid && x.nodes.includes(id)) || ROUTES.find((x) => x.order && x.plate === NODES.get(id).plate);
  }
  function buildFinish(id, onRoute) {
    const n = NODES.get(id);
    const got = h("button", { type: "button", class: "btn plain" }, TS.mark("got"), "I’ve got this");
    const shaky = h("button", { type: "button", class: "btn plain" }, TS.mark("shaky"), "Still shaky");
    const onward = h("section", { class: "onward", "aria-label": "Where next" });
    let endLoc = null;
    // Where next: the reader's position on the map once more, the next stop on the route, and whatever else this idea opens.
    function fill() {
      if (endLoc) endLoc.destroy();
      onward.textContent = "";
      const r = routeFor(id), i = r.nodes.indexOf(id), all = !!r.order;
      const prev = r.nodes[i - 1] || null, next = r.nodes[i + 1] || null;
      endLoc = buildLocator(id, { next });
      const locBtn = h("button", { type: "button", class: "locator end", "aria-label": "You are here on the map. Open the map.", onclick: () => MapSheet.open(id, locBtn) },
        endLoc.el, h("span", { class: "lc-cap" }, locKey("here", "You are here"), next ? locKey("next", "Next") : null, h("span", { class: "lc-open", text: "Open the map" })));
      const list = h("div", { class: "onward-list" });
      if (next) {
        const m = NODES.get(next);
        const a = h("a", { class: "onward-next", href: "#" + next, rel: "next" }, TS.glyph(next, null, "onward-glyph"),
          h("small", { text: all ? `Next in reading order, idea ${i + 2} of ${r.nodes.length}` : `Next on ${r.name}, stop ${i + 2} of ${r.nodes.length}` }),
          h("b", { text: m.title }), h("span", { class: "onward-s" }, typeset(m.short)));
        // the next page grows out of this emblem
        a.addEventListener("click", (e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) fromNode = { id: next, rect: a.querySelector(".onward-glyph").getBoundingClientRect(), inv: false, at: performance.now() }; });
        list.append(a);
      } else {
        list.append(h("p", { class: "onward-done", text: all ? "This is the last idea on this map." : `This is the last stop on ${r.name}.` }));
      }
      const elsewhere = next ? [] : nextUp().filter((x) => x !== id && !n.leads.includes(x)).slice(0, 4);
      const also = n.leads.filter((x) => x !== next);
      if (also.length) {
        list.append(h("p", { class: "onward-k", text: next ? "This idea also opens" : "This idea opens" }));
        list.append(h("ul", { class: "onward-also" }, also.map((x) => {
          const miss = NODES.get(x).needs.filter((q) => q !== id && Store.state(q) === "new");
          return h("li", null, idea(x), miss.length ? h("small", null, "also leans on ", ideaList(miss, ", ")) : h("small", { text: "nothing else needed first" }));
        })));
      }
      // the end of a route is not the end of the map
      if (elsewhere.length) {
        list.append(h("p", { class: "onward-k", text: "Ready next elsewhere in the atlas" }));
        list.append(h("ul", { class: "onward-also" }, elsewhere.map((x) => h("li", null, idea(x), h("small", null, typeset(NODES.get(x).short))))));
      }
      if (prev) list.append(h("p", { class: "onward-prev" }, h("span", { text: all ? "Before this: " : `Before this on ${r.name}: ` }), idea(prev)));
      onward.append(h("h2", { class: "onward-h", text: "From here" }), buildRouteLine(id, onRoute, { compact: true }), h("div", { class: "onward-grid" }, locBtn, list));
      endLoc.fit();
    }
    const sync = () => { const st = Store.state(id); got.setAttribute("aria-pressed", String(st === "got")); shaky.setAttribute("aria-pressed", String(st === "shaky")); };
    got.addEventListener("click", () => { Store.setStatus(id, Store.state(id) === "got" ? null : "got"); sync(); fill(); });
    shaky.addEventListener("click", () => { Store.setStatus(id, Store.state(id) === "shaky" ? null : "shaky"); sync(); fill(); });
    sync();
    const el = h("footer", { class: "l-end" },
      h("div", { class: "feel" }, h("p", { class: "feel-q", text: "How does this idea sit with you?" }), got, shaky), onward);
    fill();
    return { el, refresh: fill, destroy: () => endLoc && endLoc.destroy() };
  }

