  /* ---------------- find ---------------- */
  const Find = (() => {
    const box = document.getElementById("find"), input = document.getElementById("q"), res = document.getElementById("qres");
    let hits = [], sel = 0, index = null, opener = null;
    const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
    const plain = (s) => s.replace(/\$([^$]*)\$/g, (_, t) => t.replace(/\\hbar/g, "ħ").replace(/\\([a-zA-Z]+)/g, "$1").replace(/[{}^_]/g, ""));
    function build() {
      index = [];
      for (const id of ORDER) {
        const n = NODES.get(id);
        index.push({ kind: "idea", id, title: n.title, sub: `${n.code}\u2002${n.short}`, a: norm(n.title), b: norm(n.short + " " + (n.keywords || "")), href: "#" + id });
        (n.sections || []).forEach((s, i) => index.push({ kind: "section", id, title: plain(s), sub: `${n.code}\u2002${n.title}, section ${i + 1}`, a: norm(plain(s)), b: "", href: `#${id}--${i + 1}` }));
      }
      for (const p of SUBJECTS.values()) index.push({ kind: "plate", title: p.name, sub: `${p.field}\u2002${p.mods.map((m) => m[0]).join(", ")}`, a: norm(p.name), b: norm(p.field + " " + p.mods.map((m) => m.join(" ")).join(" ")), href: "#plates--" + p.id });
      for (const pl of PLATES) index.push({ kind: "map", title: pl.name, sub: `Map ${pl.num}\u2002${pl.blurb}`, a: norm(pl.name), b: norm(pl.blurb + " " + pl.partList.map((p) => p.name).join(" ")), href: "#plate-" + pl.id });
      (LIB.items || []).forEach((it, i) => index.push({ kind: "notes", title: it.title, sub: `${authors(it.authors)}${it.year ? ` (${it.year})` : ""}`, a: norm(it.title), b: norm((it.authors || []).join(" ") + " " + (it.approach || "")), href: `#library--${i + 1}` }));
    }
    function search(q) {
      q = norm(q.trim());
      if (!q) return ORDER.slice(0, 0);
      const terms = q.split(/\s+/);
      const score = (e) => {
        let s = 0;
        for (const t of terms) { if (e.a.startsWith(t)) s += 6; else if (e.a.includes(" " + t)) s += 4; else if (e.a.includes(t)) s += 3; else if (e.b.includes(t)) s += 1; else return 0; }
        return s + (e.kind === "idea" || e.kind === "map" ? 2 : e.kind === "plate" ? 2.5 : 0);
      };
      return index.map((e) => [score(e), e]).filter((x) => x[0]).sort((x, y) => y[0] - x[0]).slice(0, 14).map((x) => x[1]);
    }
    function show() {
      res.textContent = "";
      const q = input.value.trim();
      if (!q) {
        res.append(h("div", { class: "find-k", text: "Ready next" }));
        hits = (nextUp().slice(0, 5).length ? nextUp().slice(0, 5) : [START]).map((id) => index.find((e) => e.kind === "idea" && e.id === id));
      } else if (!hits.length) { res.append(h("p", { class: "empty", text: "Nothing by that name. Try a neighbouring word: the ideas are also filed under their keywords." })); return; }
      let lastKind = q ? null : "idea";
      const label = { idea: "Ideas", plate: "Plates", map: "Maps", section: "Sections", notes: "Library" };
      hits.forEach((e, i) => {
        if (e.kind !== lastKind) { res.append(h("div", { class: "find-k", text: label[e.kind] })); lastKind = e.kind; }
        const a = h("a", { href: e.href, class: i === sel ? "on" : "", role: "option", "aria-selected": String(i === sel), onclick: () => close(false) },
          e.kind === "idea" ? mark(e.id) : h("span"), h("b", null, h("span", { text: e.title })), h("small", null, typeset(e.sub)));
        res.append(a);
      });
      const on = res.querySelector("a.on"); if (on) on.scrollIntoView({ block: "nearest" });
    }
    function open() {
      if (!index) build();
      opener = document.activeElement;
      box.hidden = false; input.value = ""; hits = []; sel = 0; show();
      document.documentElement.style.overflow = "hidden";
      input.focus();
    }
    function close(back = true) {
      if (box.hidden) return;
      box.hidden = true;
      document.documentElement.style.overflow = "";
      if (back && opener && opener.focus) opener.focus();
    }
    input.addEventListener("input", () => { hits = search(input.value); sel = 0; show(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { sel = Math.min(hits.length - 1, sel + 1); show(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); show(); e.preventDefault(); }
      else if (e.key === "Enter" && hits[sel]) { e.preventDefault(); const hr = hits[sel].href; close(false); go(hr.slice(1)); }
      else if (e.key === "Escape") { e.preventDefault(); close(); }
    });
    box.addEventListener("pointerdown", (e) => { if (e.target === box) close(); });
    document.getElementById("find-close").addEventListener("click", () => close());
    document.getElementById("find-open").addEventListener("click", open);
    return { open, close, get isOpen() { return !box.hidden; } };
  })();

