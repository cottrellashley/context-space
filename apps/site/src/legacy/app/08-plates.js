  /* ---------------- the plates: every subject, and the road to each ---------------- */
/*@plates/list.js*/
  let subjects = null;         // the list of the plates while it is open
  function renderSubjects(sub) {
    document.body.classList.add("full-page");
    onDispose(() => document.body.classList.remove("full-page"));
    const { host, root } = shadow("subjects", LIST.text);
    const list = initPlates(root, LIST.data, { at: sub, go: (id) => go(id ? "plates--" + id : "plates"), chart: (id) => chartLink(id), now: subjectNow, map: subjectMap, ways: subjectWays });
    subjects = host.plates = Object.assign(list, { host });       // on the host too, for the checks
    onDispose(() => { list.destroy(); subjects = null; });
  }
  // the front page in miniature with a plate's place marked; it opens the field there
  function chartLink(id) {
    const p = SUBJECTS.get(id), mini = miniature(WORLDS.data, p.at);
    return { el: h("a", { class: "where", href: "#map--" + p.in, title: `${p.name}, on the front page`, "aria-label": `Where this is on the front page: ${WORLDS.data.points[p.at].name}. Open ${WORLDS.data.fields[p.in].name} there.` }, mini.el), fit: mini.fit, destroy: mini.destroy };
  }
  // what there is to read here of a plate: where the reader is in it, the map of each module, and the routes through it
  const mapsOf = (id) => PLATES.filter((pl) => pl.subject && pl.subject.id === id);
  function subjectNow(id) {
    const maps = mapsOf(id), ids = maps.flatMap((pl) => pl.ids);
    if (!ids.length) return null;
    const last = Store.last(), back = last && ids.includes(last), at = back ? last : ids.find((x) => !NODES.get(x).planned) || ids[0];
    const written = ids.filter((x) => !NODES.get(x).planned), opened = written.filter((x) => Store.state(x) !== "new").length, got = written.filter((x) => Store.state(x) === "got").length;
    const ready = nextUp().filter((x) => ids.includes(x) && x !== at).slice(0, 3), shaky = ids.filter((x) => Store.state(x) === "shaky" && x !== at).slice(0, 3);
    const names = (list) => list.flatMap((x, i) => [i ? ", " : null, h("a", { href: "#" + x, text: NODES.get(x).title })]);
    return h("div", null,
      h("p", { class: "now" }, back ? "You were reading " : "Begin with ", h("b", null, h("a", { href: "#" + at, text: NODES.get(at).title })), "."),
      h("p", { class: "stat" }, `${opened} of ${written.length} pages opened, ${got} understood.`, ready.length && opened ? [" Ready next: ", ...names(ready), "."] : null, shaky.length ? [" Worth another pass: ", ...names(shaky), "."] : null));
  }
  function subjectMap(id, i, text) {
    const at = SUBJECTS.get(id).maps[i];
    if (!at) return null;
    const [mid, part] = at.split("--"), pl = PLATES.find((q) => q.id === mid), ids = part ? (pl.partList.find((q) => q.id === part) || { nodes: [] }).nodes : pl.ids;
    const opened = ids.filter((x) => /seen|shaky|got/.test(Store.state(x))).length;
    return { name: h("a", { href: "#plate-" + at, text }), stat: h("small", { text: `Map ${pl.num}. ${pl.drawn ? `${cap(words(ids.length))} ideas${opened ? `, ${opened} opened` : ""}.` : "Laid out, not drawn yet."}` }) };
  }
  function subjectWays(id) {
    const maps = mapsOf(id), own = ROUTES.filter((r) => !r.order && maps.reduce((n, pl) => n + r.on.get(pl), 0) * 3 >= r.nodes.length);
    if (!own.length) return null;
    return h("div", null, h("h3", { text: "ways through it" }), h("ul", null, own.map((r) => {
      const at = firstUnfinished(r.nodes), done = r.nodes.filter((x) => Store.state(x) === "got").length, on = PLATES.filter((pl) => r.on.get(pl));
      return h("li", null, h("a", { href: "#" + at, onclick: () => Store.route(r.id), text: r.name }), h("small", { text: `${r.blurb} ${cap(words(r.nodes.length))} ideas on ${plateNums(on)}${done ? `, ${done} understood` : ""}.${Store.route() === r.id ? " You are on this route." : ""}` }));
    })));
  }

  /* The plates travel with the reader: from their places in the picture to their rows in the list, and back again. The page that is left
     fades where it stands, and a hundred and sixteen dots cross over it. */
  const Flight = (() => {
    let off = null;
    const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    function run(old, paint, next) {
      if (off) off();
      if (calm() || document.hidden || !old || !old.host.isConnected) { paint(); return; }
      const a = old.dots(), r = old.host.getBoundingClientRect(), host = old.host;
      api.on = true; paint(); api.on = false;          // the page that is drawn now has plates coming in to land, and should be ready for them
      const now = next();
      if (!now) return;
      const b = now.dots(), ghost = h("div", { class: "ghost", "aria-hidden": "true", style: `top:${r.top}px;left:${r.left}px;width:${r.width}px;height:${r.height}px` }, host);
      const c = h("canvas", { class: "flight", "aria-hidden": "true" }), dpr = Math.min(2, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight, x = c.getContext("2d");
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      document.body.append(ghost, c);
      // the words of one page are gone before the words of the next arrive
      const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230, easing: "ease-out", fill: "forwards" }), ms = 900, t0 = performance.now();
      now.host.animate([{ opacity: 0 }, { opacity: 0, offset: now === front ? 0.2 : 0.38 }, { opacity: 1 }], { duration: 520, easing: "ease-out" });
      const ink = { matter: css("--sx-mat-line"), mind: css("--sx-mind-line"), maths: css("--sx-math-line") }, paper = css("--paper");
      const all = Array.from(b).filter(([id, q]) => a.has(id) && (q.seen || a.get(id).seen) && Math.min(q.y, a.get(id).y) < H + 40).map(([id, q], i, l) => ({ a: a.get(id), b: q, late: 0.36 * i / l.length }));
      if (now.land && now !== front) now.land(ms);
      let frame = 0;
      const smooth = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      off = () => { off = null; cancelAnimationFrame(frame); fade.cancel(); ghost.remove(); c.remove(); };
      const step = () => {
        const t = (performance.now() - t0) / ms;
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.lineWidth = 1.35; x.fillStyle = paper;
        for (const d of all) {
          const k = smooth(Math.max(0, Math.min(1, (t - d.late) / 0.64))), u = 1 - k, mx = (d.a.x + d.b.x) / 2 + (d.b.y - d.a.y) * 0.16, my = (d.a.y + d.b.y) / 2 - (d.b.x - d.a.x) * 0.16;
          const px = u * u * d.a.x + 2 * u * k * mx + k * k * d.b.x, py = u * u * d.a.y + 2 * u * k * my + k * k * d.b.y;
          if (py < -10 || py > H + 10) continue;
          x.globalAlpha = (d.a.seen ? 1 : k) * (d.b.seen ? 1 : u) * Math.min(1, (1.12 - t) * 9);
          x.beginPath(); x.arc(px, py, (d.a.r || 4.3) * u + (d.b.r || 4.3) * k, 0, Math.PI * 2); x.fill(); x.strokeStyle = ink[d.b.w]; x.stroke();
        }
        if (t < 1.12) frame = requestAnimationFrame(step); else { off(); if (now === front && front) front.land(); }
      };
      step();
    }
    const api = { run, on: false };
    return api;
  })();

  // "10^-19" in running words becomes a power set as a superscript
  function powers(str) {
    const f = document.createDocumentFragment();
    String(str).split(/(10\^-?\d+)/).forEach((part) => {
      const m = /^10\^(-?\d+)$/.exec(part);
      if (m) f.append("10", h("sup", { text: m[1].replace("-", "\u2212") })); else if (part) f.append(part);
    });
    return f;
  }
  // how far the reader has gone on a map
  function plateStat(pl) {
    const written = pl.ids.filter((id) => !NODES.get(id).planned);
    return { written, opened: written.filter((id) => Store.state(id) !== "new").length, got: written.filter((id) => Store.state(id) === "got").length };
  }
  const plateCount = (pl) => (pl.drawn ? `${cap(words(pl.ids.length))} ideas in ${pl.partList.length === 1 ? "one part" : words(pl.partList.length) + " parts"}.` : `Not drawn yet. ${cap(words((pl.to_come || []).length))} ideas are listed from the sources.`);
  // where a map lies on the front page, in miniature: at the point its subject lives at
  const buildWorld = (pl, px) => miniature(WORLDS.data, pl.subject.at, { px });
  // the way up from a map: to its subject among the plates (the one map that covers a whole subject would only repeat its own name)
  const upLink = (pl) => h("a", { href: "#plates--" + pl.subject.id, text: mapsOf(pl.subject.id).length > 1 ? pl.subject.name : "The plate" });
  let shownRoute;              // the route drawn on a map's own page, until the reader picks another
  // the routes offered beside a map: those that spend real time on it (or the one being followed), then the plate read in order
  const routesOn = (pl) => ROUTES.filter((r) => (r.order ? r.plate === pl : r.on.get(pl) >= 3 || r.on.get(pl) * 3 >= r.nodes.length || (r.id === Store.route() && r.on.get(pl) > 0)));
  // "Maps I, III and IV"
  const plateNums = (list) => (list.length === 1 ? `Map ${list[0].num}` : `Maps ${list.slice(0, -1).map((pl) => pl.num).join(", ")} and ${list[list.length - 1].num}`);
  const plateLink = (pl) => h("a", { class: "pl-link", href: "#plate-" + pl.id }, h("span", { class: "fig-n", text: pl.num }), h("span", { class: "t", text: pl.name }));
  const legendOf = () => h("ul", { class: "legend", "aria-label": "Marks" },
    ...["new", "seen", "shaky", "got"].map((st) => h("li", null, TS.mark(st), cap(stateWord[st]))),
    DATA.nodes.some((n) => n.planned) ? h("li", null, TS.mark("planned"), "Being written") : null,
    h("li", null, h("span", { class: "hl", text: "\u2002Ready next\u2002" })));

