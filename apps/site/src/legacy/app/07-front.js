  /* ---------------- the front page: scale, complexity and time ----------------
     One chart that fills the screen (context-space/things.js and drawing.js, spliced in here). Every thing on it opens the plates of its field.
     It is one fragment, set inside a shadow root, so its styles and the site's cannot reach each other; the site's colours and faces
     come through. */
/*@front/things.js*/
/*@front/leaf.js*/
/*@front/drawing.js*/
    spots() { const r = stage.getBoundingClientRect(); return new Map(Object.entries(D.points).map(([id, p]) => { const g = L ? L.chart : null; return [id, g ? { x: r.left + L.x + p.at[0] / D.tall.w * g.w, y: r.top + g.y + g.head + p.at[1] / D.tall.h * (g.h - g.head) } : { x: r.left, y: r.top }]; })); },
    // where the names on the page of a field are, by plate
    links() { return new Map(at && S.z > 0.5 ? Array.from(page.querySelectorAll("li a")).map((a) => { const r = a.getClientRects()[0] || a.getBoundingClientRect(); return [a.getAttribute("href").replace("#plates--", ""), { x: r.left, y: r.top + r.height / 2 }]; }) : []); },
    land() { if (still.matches) return; let i = 0; for (const k in D.things) if (D.things[k].on[1] === 0) bumps.set(k, { t: -0.012 * i++ }); wake(); },
  };
  return () => { alive = false; cancelAnimationFrame(frame); clearTimeout(nap); clearTimeout(rolled); clearTimeout(dwell); clearTimeout(passing); refit.disconnect(); dressed.disconnect(); scheme.removeEventListener("change", recolour); document.removeEventListener("keydown", escape); plates.clear(); delete host.space; };
}
  let front = null;            // the front page while it is open: { host, space, onward }
  const shadow = (cls, text) => { const host = h("div", { class: cls }), root = host.attachShadow({ mode: "open" }); $main.append(host); root.innerHTML = text; return { host, root }; };
  // the reader's place in the address, without a step added to the history
  const note = (hash) => { try { history.replaceState(history.state, "", "#" + hash); } catch (e) { /* not allowed here */ } };
  function renderFront(sub) {
    document.body.classList.add("one-picture");
    onDispose(() => document.body.classList.remove("one-picture"));
    const { host, root } = shadow("studies", WORLDS.text), row = root.querySelector(".onward");
    // straight back to the page the reader was on, or to the first
    const onward = () => {
      const last = Store.last(), back = last && NODES.has(last), n = NODES.get(back ? last : START);
      row.querySelector(".lead").textContent = back ? "Go on with" : "Begin with";
      const a = row.querySelector("a");
      a.href = "#" + n.id; a.textContent = n.title;
    };
    onward();
    // the opening is played in full once, and is over quickly for a reader who has seen it ("seen" and "chart" were said of the two openings before this one)
    let been = false;
    try { been = localStorage.getItem("ts.front.v1") === "ages"; } catch (e) { /* storage off */ }
    const stop = initStudies(root, { at: sub, brief: been, landing: Flight.on, go: (id) => { if (current === "map") go(id ? "map--" + id : "map"); }, begin: whereToBegin, take: (id) => Store.route(id), inside: fieldInside, plate: plateInBrief });
    if (host.space && host.space.playing) try { localStorage.setItem("ts.front.v1", "ages"); } catch (e) { /* storage off */ }
    front = { host, space: host.space, onward: () => { onward(); host.space.again(); }, dots: () => {
      // from the page of a field its plates set out from their names, and from the chart every plate sets out from the thing it lives at
      const at = host.space.spots(), open = host.space.links(), out = new Map(), seen = {};
      for (const p of SUBJECTS.values()) { const q = at.get(p.at), i = seen[p.at] = (seen[p.at] || 0) + 1, a = i * 2.4, r = 2.6 * Math.sqrt(i), n = open.get(p.id); out.set(p.id, n ? { x: n.x - 7, y: n.y, w: p.world, seen: true, r: 2.2 } : { x: q.x + r * Math.cos(a), y: q.y + r * Math.sin(a), w: p.world, seen: !open.size, r: 2.2 }); }
      return out;
    }, land: () => host.space.land() };
    if (sub != null) openField(sub);
    onDispose(() => { stop(); front = null; });
  }
  // What the leaf beside the chart is told of the atlas (context-space/leaf.js): where the reader is and the paths there are, the order in
  // which the plates of a field build on one another, and what is in a plate
  function whereToBegin() {
    const last = Store.last(), back = !!last && NODES.has(last), n = NODES.get(back ? last : START);
    return { back, id: n.id, title: n.title, short: n.short, ways: ROUTES.filter((r) => !r.order).map((r) => ({ id: r.id, name: r.name, first: firstUnfinished(r.nodes), n: r.nodes.length, done: r.nodes.filter((x) => Store.state(x) === "got").length, on: Store.route() === r.id })) };
  }
  const source = (k, part) => { const [title, who, at, kind, href] = LIST.data.src[k]; return { title, who, at, kind, href, part }; };
  function fieldInside(id) {
    const f = LIST.data.fields.find((x) => x.plates[0].in === id), here = new Set(f.plates.map((p) => p.id)), deep = new Map();
    const level = (p) => { if (!deep.has(p.id)) { deep.set(p.id, 0); deep.set(p.id, Math.max(0, ...Object.keys(p.needs).filter((k) => here.has(k)).map((k) => level(SUBJECTS.get(k)) + 1))); } return deep.get(p.id); };
    const order = [];
    for (const p of f.plates) (order[level(p)] = order[level(p)] || []).push(p.id);
    return { order, start: f.start.map((k) => source(k)) };
  }
  function plateInBrief(id) {
    const p = SUBJECTS.get(id);
    return { name: p.name, field: p.in, mods: p.mods, needs: p.needs, opens: Array.from(SUBJECTS.values()).filter((q) => id in q.needs).map((q) => q.id), shelf: LIST.data.shelf[id].map(([k, part]) => source(k, part)), have: p.have, now: subjectNow(id) };
  }
  // an address may name a field, or one of the places that were addresses before the front page was a chart: those open the field they are in
  function openField(sub) { const f = front.space.seek(sub); if (f !== sub) note(f ? "map--" + f : "map"); }

