  /* ---------------- reading ---------------- */
  function buildReading(n) {
    const items = [];
    for (const r of (LIB.readings && LIB.readings[n.id]) || []) {
      const it = LIBK.get(r.key);
      if (!it) continue;
      const href = safeUrl(pdfLink(it, r.page));
      items.push(h("li", null, h("div", null,
        h("span", { text: `${authors(it.authors)}, ` }),
        href ? ext(href, it.title, "r-t") : h("span", { class: "r-t", text: it.title }),
        it.year ? ` (${it.year})` : "",
        h("span", { class: "r-y", text: [r.where, r.page ? pageText(it, r.page) : null].filter(Boolean).join(", ") + "." }),
        r.why ? h("span", { class: "r-w", text: r.why }) : null)));
    }
    const nk = BOOKS.nakahara, sc = BOOKS.schuller;
    for (const ref of n.books || []) {
      if (ref.book === "nakahara" && nk && nk.chapters) {
        const ch = nk.chapters.find((c) => String(c.num) === String(ref.n));
        if (ch) items.push(h("li", null, h("div", null, "M. Nakahara, ", h("a", { class: "r-t", href: "#books", text: nk.title }),
          h("span", { class: "r-y", text: `${nk.edition ? nk.edition + " edition, " : ""}chapter ${ch.num}, ${ch.title}.` }), ref.why ? h("span", { class: "r-w", text: ref.why }) : null)));
      }
      if (ref.book === "schuller" && sc && sc.lectures) {
        const lec = sc.lectures.find((c) => String(c.num) === String(ref.n));
        const href = lec && safeUrl(lec.url);
        if (lec) items.push(h("li", null, h("div", null, "F. Schuller, ",
          href ? ext(href, sc.title || "Lectures on the Geometric Anatomy of Theoretical Physics", "r-t") : h("span", { class: "r-t", text: sc.title }),
          h("span", { class: "r-y", text: `Lecture ${lec.num}, ${lec.title}.` }), ref.why ? h("span", { class: "r-w", text: ref.why }) : null)));
      }
    }
    if (!items.length) return null;
    return h("section", { class: "block refs", "aria-label": "Further reading" },
      h("h2", { text: "Further reading" }),
      h("p", { class: "block-sub", text: "Each link opens the PDF at the page." }),
      h("ol", null, items));
  }

