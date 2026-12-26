  /* ---------------- books ---------------- */
  function renderBooks() {
    $main.append(h("header", { class: "page-head" },
      h("h1", { text: "From the books to the map" }),
      h("p", { text: "Each chapter and lecture, with the ideas on the map that use it. A row without ideas is territory still to chart." })));
    const wrap = h("div", { class: "books" });
    const nodesFor = (kind, num) => DATA.nodes.filter((n) => (n.books || []).some((b) => b.book === kind && String(b.n) === String(num))).map((n) => n.id);
    const inOrder = (ids) => ORDER.filter((id) => ids.includes(id));
    const nk = BOOKS.nakahara;
    if (nk && nk.chapters) {
      wrap.append(h("section", { class: "book" },
        h("h2", { text: nk.title || "Geometry, Topology and Physics" }),
        h("p", { class: "by", text: `M. Nakahara${nk.edition ? `, ${nk.edition} edition` : ""}${nk.year ? ` (${nk.year})` : ""}${nk.publisher ? `. ${nk.publisher}` : ""}.` }),
        h("ol", null, nk.chapters.map((c) => {
          const ids = inOrder([...new Set([...(c.nodes || []), ...nodesFor("nakahara", c.num)])].filter((x) => NODES.has(x)));
          return h("li", { class: ids.length ? "" : "todo" }, h("span", { class: "n", text: c.num }), h("span", { class: "t" }, c.title, c.page ? h("span", { class: "v", text: `p. ${c.page}` }) : null),
            (c.sections || []).length ? h("span", { class: "secs", text: c.sections.map((s) => `${s.num} ${s.title}`).join(", ") }) : null,
            ids.length ? h("span", { class: "ns" }, ideaList(ids)) : h("span", { class: "secs", text: "Not on the map yet." }));
        }))));
    }
    const sc = BOOKS.schuller;
    if (sc && sc.lectures) {
      wrap.append(h("section", { class: "book" },
        h("h2", { text: sc.title || "Lectures on the Geometric Anatomy of Theoretical Physics" }),
        h("p", { class: "by" }, sc.lecturer ? sc.lecturer + ". " : "Frederic Schuller. ", safeUrl(sc.playlist) ? ext(sc.playlist, "The whole playlist") : null),
        h("ol", null, sc.lectures.map((l) => {
          const ids = inOrder([...new Set([...(l.nodes || []), ...nodesFor("schuller", l.num)])].filter((x) => NODES.has(x)));
          const href = safeUrl(l.url);
          const nt = l.notes && LIBK.get(l.notes.key);
          const nhref = nt && safeUrl(pdfLink(nt, l.notes.page));
          return h("li", { class: ids.length ? "" : "todo" }, h("span", { class: "n", text: l.num }),
            h("span", { class: "t" }, l.title, href ? ext(href, "Watch", "v") : null, nhref ? ext(nhref, `Notes, p. ${l.notes.page}`, "v") : null),
            ids.length ? h("span", { class: "ns" }, ideaList(ids)) : h("span", { class: "secs", text: "Not on the map yet." }));
        }))));
    }
    if (!wrap.children.length) wrap.append(h("p", { class: "empty", text: "The book maps are being assembled." }));
    $main.append(wrap);
  }

