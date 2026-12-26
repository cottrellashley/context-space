  /* ---------------- library ---------------- */
  function renderLibrary() {
    $main.append(h("header", { class: "page-head" },
      h("h1", { text: "Library" }),
      h("p", { text: "Lecture notes chosen for the path-integral road to renormalization, with their contents and the exact pages each idea points to." })));
    const usedBy = new Map();
    for (const [nid, rs] of Object.entries(LIB.readings || {})) for (const r of rs) { if (!usedBy.has(r.key)) usedBy.set(r.key, new Set()); if (NODES.has(nid)) usedBy.get(r.key).add(nid); }
    const groups = [["first", "Start here"], ["core", "The core"], ["deep", "Going deeper"]];
    if (!(LIB.items || []).length) $main.append(h("p", { class: "empty", text: "The library is being assembled." }));
    for (const [lvl, name] of groups) {
      const its = (LIB.items || []).filter((it) => (it.level || "core") === lvl);
      if (!its.length) continue;
      $main.append(h("section", { class: "lib-group" }, h("h2", { text: name }), h("div", { class: "lib" }, its.map((it) => {
        const abs = safeUrl(it.url), pdf = safeUrl(it.pdf_url);
        const toc = (it.toc || []).length ? h("details", null, h("summary", { text: `Contents, ${plural(it.toc.length, "entry", "entries")}` }),
          h("ol", null, it.toc.map((t) => { const href = safeUrl(pdfLink(it, t.page)); const label = `${t.num ? t.num + "\u2002" : ""}${t.title}`; return h("li", null, href ? ext(href, label) : h("span", { text: label, style: { color: "inherit" } }), t.page ? h("span", { text: `p. ${t.page}` }) : null); }))) : null;
        const used = ORDER.filter((id) => (usedBy.get(it.key) || new Set()).has(id));
        const open = [abs ? ext(abs, it.arxiv ? "arXiv page" : "Source page") : null, pdf ? ext(pdf, "PDF") : null].filter(Boolean);
        return h("article", { class: "item", id: "library--" + (LIB.items.indexOf(it) + 1) },
          h("h3", null, abs ? ext(abs, it.title) : it.title),
          h("p", { class: "by", text: `${authors(it.authors)}${it.year ? ` (${it.year})` : ""}${it.pages ? `, ${it.pages} pages` : ""}${it.arxiv ? `. arXiv:${it.arxiv}` : ""}.` }),
          it.best_for ? h("p", { class: "for", text: it.best_for }) : null,
          it.note ? h("p", { class: "meta", text: it.note }) : null,
          h("p", { class: "meta" }, it.approach ? h("span", null, h("span", { class: "k", text: "Approach" }), it.approach + ". ") : null,
            open.length ? h("span", null, h("span", { class: "k", text: "Open" }), ...open.flatMap((a, i) => (i ? [", ", a] : [a])), ".") : null),
          used.length ? h("p", { class: "meta" }, h("span", { class: "k", text: "Used by" }), ideaList(used)) : null,
          toc);
      }))));
    }
  }

