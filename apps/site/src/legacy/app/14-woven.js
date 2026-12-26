  /* ---------------- pages woven from the sources ----------------
     <cite data-k="mackenzie" data-p="5">§2.1</cite> names a place in a Library item and opens it there.
     <div class="stmt def|res|ex" data-name="…" data-id="…"> is a numbered statement; <span class="sref" data-to="…"> refers to one. */
  const STMT = { def: "Definition", res: "Result", ex: "Example" };
  function weave(prose) {
    prose.querySelectorAll("cite[data-k]").forEach((c) => {
      const it = LIBK.get(c.dataset.k);
      if (!it) return;
      const page = c.dataset.p ? Number(c.dataset.p) : null;
      const href = safeUrl(pdfLink(it, page));
      const text = `${it.short || authors(it.authors)} ${c.textContent.trim()}`.trim();
      const a = href ? ext(href, text, "cite") : h("span", { class: "cite", text });
      a.title = [it.title, page ? pageText(it, page) : null].filter(Boolean).join(", ");
      c.replaceWith(a);
    });
    const numbers = new Map();
    let k = 0;
    prose.querySelectorAll(".stmt").forEach((st) => {
      const kind = STMT[Object.keys(STMT).find((c) => st.classList.contains(c))] || "Result";
      const label = `${kind} ${++k}`;
      if (st.dataset.id) numbers.set(st.dataset.id, label);
      const first = st.querySelector(":scope > p") || st.insertBefore(h("p"), st.firstChild);
      const head = h("span", { class: "stmt-h" }, label);
      if (st.dataset.name) head.append(" ", h("span", { class: "stmt-n", text: `(${st.dataset.name})` }));
      head.append(".");
      first.prepend(head, " ");
    });
    prose.querySelectorAll(".sref[data-to]").forEach((r) => { r.textContent = numbers.get(r.dataset.to) || "the result above"; });
  }

