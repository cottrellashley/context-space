  /* ---------------- shared pieces ---------------- */
  // Data strings are plain text; a subscript written as T_c is set as one.
  function typeset(str) {
    const out = document.createDocumentFragment();
    String(str).split(/([A-Za-z])_([A-Za-z0-9])(?![A-Za-z0-9])/).forEach((part, i) => {
      if (i % 3 === 0) { if (part) out.append(part); }
      else if (i % 3 === 1) out.append(h("i", { text: part }));
      else out.append(h("sub", { text: part }));
    });
    return out;
  }
  const stateWord = { new: "not opened", seen: "opened", shaky: "still shaky", got: "understood", planned: "being written" };
  const mark = (id) => TS.mark(Store.state(id));
  // An idea, as a link: its state mark, then its name.
  function idea(id) {
    const n = NODES.get(id);
    // the mark never parts from the first word of its name
    const cut = n.title.indexOf(" "), first = cut < 0 ? n.title : n.title.slice(0, cut), rest = cut < 0 ? "" : n.title.slice(cut);
    return h("a", { href: "#" + id, title: `${n.short} (${cap(stateWord[Store.state(id)])}.)` },
      h("span", { class: "nowrap" }, mark(id), h("span", { class: "il", text: first })), rest ? h("span", { class: "il", text: rest }) : null);
  }
  function ideaList(ids, sep = ", ") {
    const out = h("span", { class: "idea-list" });
    ids.forEach((id, i) => { if (i) out.append(h("span", { class: "sep", text: sep })); out.append(idea(id)); });
    return out;
  }
  // A link that opens a PDF at a page. Skinner's notes are separate chapter PDFs (page = page of the merged
  // local file); Google Drive viewers ignore #page, so those links open the file and the page is given in words.
  function pdfLink(item, page) {
    if (!item) return null;
    if (item.parts && item.parts.length) {
      if (!page) return item.url;
      const part = [...item.parts].reverse().find((pt) => page >= pt.first_page) || item.parts[0];
      return `${part.pdf_url}#page=${page - part.first_page + 1}`;
    }
    const base = item.pdf_url || item.url;
    if (!base) return null;
    if (/drive\.google\.com/.test(base)) return base;
    return page ? `${base}#page=${page}` : base;
  }
  function pageText(item, page) {
    if (item.parts && item.parts.length) {
      const pt = [...item.parts].reverse().find((x) => page >= x.first_page) || item.parts[0];
      return `chapter PDF “${pt.title}”, page ${page - pt.first_page + 1}`;
    }
    return `PDF page ${page}`;
  }
  const safeUrl = (u) => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);
  const ext = (href, text, cls) => h("a", { href, target: "_blank", rel: "noopener", class: cls || null, text });
  const authors = (list) => { const a = list || []; return a.length > 3 ? `${a[0]} and others` : a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a.join(""); };

