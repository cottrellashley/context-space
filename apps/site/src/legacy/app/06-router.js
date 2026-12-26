  /* ---------------- router ---------------- */
  let disposeView = null, current = null, fresh = true;
  let fromNode = null;        // the point on the map (or the "next" emblem) the reader has just picked: { id, rect, inv, at }
  let lessonRefresh = null;   // redraws the route parts of the open lesson when the reader changes route
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scrollMemo = new Map();
  const onDispose = (fn) => { const prev = disposeView; disposeView = () => { try { fn(); } finally { if (prev) prev(); } }; };
  // the plate whose page a view is, if it is one
  const plateOfView = (v) => (typeof v === "string" && v.startsWith("plate-") ? PLATES.find((pl) => "plate-" + pl.id === v) || null : null);
  function parseHash() {
    const raw = decodeURIComponent((location.hash || "").slice(1)) || "map";
    const i = raw.indexOf("--");
    let id = i > 0 ? raw.slice(0, i) : raw, sub = i > 0 ? raw.slice(i + 2) : null;
    // addresses from earlier shapes of the site: what is on the front page now had a section of its own while it was being tried out; each
    // map has had its own page since the atlas was split, and the maps and routes were listed on the front page (the places on the front
    // page that were addresses are looked up when it is opened: see openField)
    const old = DATA.old_plates || {};
    if (id === "space" || id === "studies") { id = "map"; sub = null; }
    if (id === "map" && sub && /^plate-/.test(sub)) { id = sub; sub = null; }
    if (id === "map" && sub === "plates") { id = "plates"; sub = null; }
    if (id === "map" && sub === "routes") { id = "plates"; sub = "fieldtheory"; }
    if (/^plate-/.test(id) && old[id.slice(6)]) id = "plate-" + old[id.slice(6)];
    return { id, sub, moved: (sub == null ? id : id + "--" + sub) !== raw && raw !== "map" };
  }
  /* Moves between the map and a page (where the browser can do them, and the reader has not asked for stillness).
     Two things carry over: the emblem of the idea, and the map itself, large or small. Their names are given
     only for the length of one move. */
  const Move = (() => {
    const named = new Set(), ghosts = new Set();
    let latest = null;
    const can = () => typeof document.startViewTransition === "function" && !calm() && !document.hidden;
    const inView = (el) => { if (!el) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth; };
    const name = (el, nm) => { if (el) { el.style.viewTransitionName = nm; named.add(el); } };
    const clear = () => { named.forEach((el) => { el.style.viewTransitionName = ""; }); named.clear(); ghosts.forEach((g) => g.remove()); ghosts.clear(); };
    // a stand-in for an emblem that is drawn inside the map (parts of a drawing cannot be carried, a box can)
    const ghost = (id, rect, inv) => {
      const g = h("div", { class: "vt-ghost" + (inv ? " inv" : "") + (id ? "" : " disc"), "aria-hidden": "true" }, id ? TS.glyph(id) : null);
      Object.assign(g.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
      document.body.append(g); ghosts.add(g);
      return g;
    };
    // the emblem inside a point on a plate, as a box on the screen
    const emblemBox = (disc) => { const b = disc.getBoundingClientRect(), k = (20 / 31) * b.width; return { left: b.left + (b.width - k) / 2, top: b.top + (b.height - k) / 2, width: k, height: k }; };
    // a plate can be carried when none of it is cut off by a frame narrower than the screen
    const plateOf = (pl) => {
      if (!pl || !inView(pl)) return null;
      const b = pl.getBoundingClientRect(), tall = pl.scrollHeight <= pl.clientHeight + 2;
      return tall && (pl.scrollWidth <= pl.clientWidth + 2 || (b.left <= 1 && b.right >= innerWidth - 1)) ? pl.querySelector("svg") : null;
    };
    function run(update) {
      let move;
      try { move = document.startViewTransition(() => { clear(); update(); }); }
      catch (e) { clear(); update(); return; }
      latest = move;
      const done = () => { if (latest === move) { clear(); latest = null; } };
      if (move.ready && move.ready.catch) move.ready.catch(() => {});
      if (move.finished) move.finished.then(done, done); else done();
    }
    return { can, inView, name, clear, ghost, emblemBox, plateOf, run };
  })();

  function route() {
    const { id, sub, moved } = parseHash();
    const view = id === "library" || id === "books" || id === "plates" || id.startsWith("lab-") || NODES.has(id) || plateOfView(id) ? id : "map";
    // an old address is rewritten as the new one, without adding a step to the history
    if (moved) { try { history.replaceState(history.state, "", "#" + (sub == null ? id : id + "--" + sub)); } catch (e) { /* not allowed here */ } }
    if (view === current) {
      // the same page: move within it, never redraw (answers and figures stay as they are)
      MapSheet.close(false);
      if (view === "plates") { subjects.choose(sub); setBearing(); }
      else if (view === "map") { if (sub != null) openField(sub); else front.space.pick(null); }
      else if (sub != null) jump(view, sub); else window.scrollTo(0, fresh ? 0 : scrollMemo.get(view) || 0);
      fresh = false; fromNode = null;
      return;
    }
    if (current) scrollMemo.set(current, window.scrollY);
    const top = fresh, from = current, pick = fromNode && fromNode.id === view && performance.now() - fromNode.at < 1200 ? fromNode : null;
    fresh = false; fromNode = null;
    // the front page and the plates take the place they are given in the address as they are drawn
    const own = view === "map" || view === "plates";
    const paint = () => {
      MapSheet.close(false);
      draw(view, sub);
      if (own) window.scrollTo(0, view === "plates" && sub == null && !top ? scrollMemo.get(view) || 0 : view === "plates" && sub != null ? window.scrollY : 0);
      else if (sub != null) jump(view, sub, true); else window.scrollTo(0, top ? 0 : scrollMemo.get(view) || 0);
      onScroll();
    };
    const isIdea = (v) => !!v && NODES.has(v), isPlate = (v) => !!plateOfView(v);
    const q = (sel) => document.querySelector(sel);
    if (own && (from === "map" || from === "plates")) { Flight.run(from === "map" ? front : subjects, paint, () => (view === "map" ? front : subjects)); return; }
    if (!Move.can() || !from || !(isIdea(from) || isIdea(view))) { paint(); return; }
    // what the move starts from: the point that was picked (or the emblem at the head of the page), and the map on screen
    Move.clear();
    // on a plate's page, the plate that holds a given idea
    const pagePlate = (x) => { const g = isIdea(x) ? q(`.pl-page .plate .node[data-id="${x}"]`) : null; return g ? g.closest(".plate") : null; };
    if (pick && pick.rect && pick.rect.width) Move.name(Move.ghost(view, pick.rect, pick.inv), "ts-glyph");
    else if (Move.inView(q(".l-glyph"))) Move.name(q(".l-glyph"), "ts-glyph");
    if (q(".msheet")) Move.name(Move.plateOf(q(".msheet .plate")), "ts-map");
    else if (isPlate(from)) Move.name(Move.plateOf(pagePlate(view)), "ts-map");
    else if (Move.inView(q(".locator.main > svg"))) Move.name(q(".locator.main > svg"), "ts-map");
    Move.run(() => {
      paint();
      // what it ends on: the emblem and locator of the new page, or the map and the point the reader came from
      if (isIdea(view)) { Move.name(q(".l-glyph"), "ts-glyph"); Move.name(q(".locator.main > svg"), "ts-map"); }
      else if (isPlate(view)) {
        Move.name(Move.plateOf(pagePlate(from)), "ts-map");
        const g = isIdea(from) ? q(`.pl-page .plate .node[data-id="${from}"]`) : null, disc = g && g.querySelector(".disc");
        if (disc && Move.inView(disc)) Move.name(Move.ghost(from, Move.emblemBox(disc), g.classList.contains("got")), "ts-glyph");
      }
    });
  }
  function draw(view, sub) {
    if (disposeView) { try { disposeView(); } catch (e) { console.error(e); } disposeView = null; }
    $main.textContent = "";
    document.querySelectorAll(".nav a").forEach((a) => a.removeAttribute("aria-current"));
    setHere("");
    current = view;
    $bar.classList.toggle("reading", NODES.has(view));
    try {
      if (view === "map") { navOn("map"); renderFront(sub); }
      else if (plateOfView(view)) { navOn("plates"); renderPlatePage(plateOfView(view)); }
      else if (view === "library") { navOn("library"); renderLibrary(); }
      else if (view === "books") { navOn("books"); renderBooks(); }
      else if (view === "plates") { navOn("plates"); renderSubjects(sub); }
      else if (view.startsWith("lab-")) renderLab(view.slice(4));
      else renderLesson(view);
    } catch (e) {
      console.error(e);
      $main.append(h("div", { class: "fail" }, h("h1", { text: "This page did not open" }), h("p", { text: "Something went wrong while drawing it: " + (e && e.message) + "." }), h("a", { class: "btn", href: "#map", text: "Back to the front page" })));
    }
    setBearing();
  }
  /* The bearing, beside "Map" in the bar at the size of a word: what that link opens, with the reader's place marked. In a lesson it is
     the map the lesson is on. Elsewhere it is the front page, marked where the open plate lives, or else the page last read. */
  let bearing = null;
  function setBearing() {
    const slot = document.getElementById("nav-map"), link = slot && slot.closest("a");
    if (!slot) return;
    if (bearing) { bearing.destroy(); bearing = null; }
    slot.textContent = "";
    const last = Store.last(), n = NODES.has(current) ? NODES.get(current) : null, map = plateOfView(current);
    const open = map ? map.subject : subjects && SUBJECTS.get(subjects.chosen) || (last && NODES.has(last) ? NODES.get(last).plate.subject : null);
    bearing = n ? buildLocator(n.id, { bare: true, px: { far: 0.8, own: 0.8, near: 0.8, next: 0.8, here: 1.7, halo: 4.4 } })
      : miniature(WORLDS.data, open && open.at, { px: { speck: 0, here: 1.4, halo: 3.7 } });
    slot.append(bearing.el); bearing.fit();
    link.setAttribute("aria-label", n ? `Map: you are at ${n.code}, ${n.title}` : "Map");
    if (current === "map") link.removeAttribute("title"); else link.title = n ? `You are here: ${n.code} ${n.title}. Open the map (m)` : "The front page (m)";
  }
  function jump(view, sub, instant) {
    // a place on a page, named for the page ("plate-flow--contents")
    const el = document.getElementById(view + "--" + sub);
    if (!el) return;
    if (el.tagName === "DETAILS") el.open = true;
    el.scrollIntoView({ block: "start", behavior: instant || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function navOn(k) { const a = document.querySelector(`.nav a[data-nav="${k}"]`); if (a) a.setAttribute("aria-current", "page"); }
  // the bar names the page being read and, under it, the section the reader has reached
  const $hereT = document.getElementById("here-t"), $hereS = document.getElementById("here-s");
  function setHere(text) { $hereT.textContent = text; $hereS.textContent = ""; }
  // The page keeps its own record of where each view was left, so the browser need not move it first.
  try { history.scrollRestoration = "manual"; } catch (e) { /* not allowed here */ }
  // A click on a link is a fresh visit and starts at the top; back and forward return to where you were. (A link inside the front page or
  // the plates is in a shadow root, where the first element of the event's path is the one that was touched.)
  document.addEventListener("click", (e) => { const t = e.composedPath()[0], a = t && t.closest && t.closest('a[href^="#"]'); if (a) fresh = true; }, true);
  const go = (hash) => { fresh = true; location.hash = hash; };

  /* reading position: the hairline under the bar, the title in the bar, the current section in the outline */
  let spy = null, ticking = false;
  const $reading = document.getElementById("reading"), $bar = document.getElementById("bar");
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const doc = document.documentElement, max = doc.scrollHeight - window.innerHeight;
      $reading.style.transform = `scaleX(${spy && max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      $bar.classList.toggle("scrolled", !!spy && window.scrollY > spy.headBottom);
      if (spy) spy.update();
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

