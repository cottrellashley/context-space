/* The leaf beside the chart. A page with room for it has one: it lies on the edges of the pile of ages, and says more about whatever the
   reader is looking at. At rest that is where to begin. It can also be the field under the pointer, an age, the field the reader is in, or
   one plate of it. There is one leaf and it stays where it is: only what is on it changes, and its picture is drawn there by the same hand
   as the chart, large enough to look at.

   `D` is the page's data. The site gives in `o` what the chart itself does not know, and the leaf does with less where it is not there:
     begin()     where the reader is: { back, id, title, short, ways: [{ id, name, first, n, done, on }] }
     take(id)    the reader takes one of those ways
     inside(id)  a field: { order: [[plate, ...], ...], start: [source, ...] }
     plate(id)   a plate: { name, field, mods, needs, opens, shelf, have, now }
   and drawing.js in `kit` the colours, how often each drawing moves, and what a touch on the leaf does to the chart.
   `lay` puts it somewhere, `tell` turns it to something ({ kind: "begin" | "field" | "age" | "inside" | "laws" | "plate", ... }), `tick` moves its
   picture on, and `again` writes the same thing anew, when what the reader has read has changed. */
function leafOf(box, D, o, kit) {
  "use strict";
  const el = box.querySelector(".leaf"), cv = el.querySelector("canvas"), c = cv.getContext("2d"), inner = el.querySelector(".lf"), { esc, cap, clamp } = kit;
  const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
  const count = (n, one) => `${NUM[n] || n} ${one}${n === 1 ? "" : "s"}`, low = (s) => (/^Earth/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
  let R = null, what = null, key = "", pic = null, stale = true, way = -1, drawn = 0, stood = null;

  // ---------------------------------------------------------------- what is written on it
  const plateLink = (p, text) => `<a href="#plates--${p.id}" data-plate="${p.id}"${p.have ? ' class="have"' : ""}>${esc(text || p.name)}</a>`;
  const run = (list, end = ".") => list.join(", ") + end;
  const shelf = (list, drop) => `<ul class="read">${list.map((s, i) => `<li${i ? ` data-drop="${drop + i}"` : ""}><a href="${esc(s.href)}" target="_blank" rel="noopener">${esc(s.title)}</a>${s.part ? ", " + esc(s.part) : ""}<small>${esc([s.who, s.at].filter(Boolean).join(", "))}${s.kind ? `. ${esc(cap(s.kind))}` : ""}</small></li>`).join("")}</ul>`;
  const figure = (name, how, to) => `<div class="at ${how}${to ? " leads" : ""}" data-draw="${name}"${/tail/.test(how) ? "" : ' data-drop="1"'}>${D.called[name] ? `<span>${esc(D.called[name])}</span>` : ""}</div>`;
  // `to`: a touch on the picture goes where the heading goes, or the first line at the foot.
  // The picture of a plate, and of a field one is in, comes after what is written, in the room that is left there, as a tailpiece does in a
  // book. Where there is not enough it goes beside the heading instead
  const tail = (name, to) => (R.across ? [figure(name, "tail big", to), ""] : ["", figure(name, "tail big", to)]);
  // Each is written in two parts. On a leaf that stands beside the chart the second is under the first, and on one that lies along the foot of a
  // page they are side by side
  const write = {
    begin() {
      const b = o.begin && o.begin();
      if (!b) return [figure("histories", "big") + "<h2>Touch anything to study it</h2>", ""];
      return [figure("histories", "big", true) + `<p class="lead">${b.back ? "Go on with" : "Begin with"}</p><h2><a href="#${b.id}">${esc(b.title)}</a></h2><p class="tell" data-drop="2">${esc(b.short)}</p>`,
        `<h3><span>or take a path</span><span>pages</span></h3><ol class="toc">${b.ways.map((w) => `<li${w.on ? ' class="on"' : ""}><a href="#${w.first}" data-way="${w.id}"><span>${esc(w.name)}</span></a><i></i><b>${w.done ? `${w.done} of ${w.n}` : w.n}</b></li>`).join("")}</ol>`];
    },
    field({ id, thing }) {
      const F = D.fields[id], P = F.figures.flatMap((f) => f.plates), IN = o.inside && o.inside(id), order = IN ? IN.order.flat() : P.map((p) => p.id), by = new Map(P.map((p) => [p.id, p]));
      return [figure(thing || F.hero, "big", true) + `<h2><a href="#map--${id}" data-field="${id}">${esc(F.name)}</a></h2><p class="tell">${esc(F.say)}</p>`,
        `<dl data-drop="2"><div><dt>Scale</dt><dd>${esc(F.scale)}</dd></div><div><dt>Complexity</dt><dd>${esc(F.complexity)}</dd></div><div><dt>Time</dt><dd>${esc(F.time)}</dd></div></dl>
        <h3>${count(P.length, "plate")}</h3><p class="run">${run(order.map((i) => plateLink(by.get(i))))}</p>`];
    },
    age({ id }) {
      const M = D.sheets[id], all = D.ago[D.ago.length - 1], along = (q) => ((1 - D.ago[q] / all) * 100).toFixed(2), from = along(stood === null ? 0 : stood), then = kit.studied(id), now = then.filter((f) => f.fresh), was = then.filter((f) => !f.fresh), name = (f) => `<a href="#map--${f.id}" data-field="${f.id}" class="caps">${esc(D.fields[f.id].name)}</a>`;
      return [figure(M.hero, "big"), `<p class="when-">${esc(M.when)}</p><h2>${esc(cap(M.what))}</h2><p class="tell">${esc(M.say)}</p>
        <div class="whole" data-drop="2" aria-hidden="true"><div>${D.ago.map((v, q) => `<i style="left:${along(q)}%"></i>`).join("")}<b style="left:${along(id)}%;--from:${from}%"></b></div><p><span>the Big Bang</span><span>all of time, to scale</span><span>today</span></p></div>
        <h3>there to study by then</h3><p class="run">${was.length ? run(was.map(name), now.length ? "," : ".") : ""}${now.length ? `${was.length ? " and now " : ""}${run(now.map((f) => `<mark>${name(f)}</mark>`))}` : ""}</p>
        <p class="foot"><button type="button" class="today">Back to today</button></p>`];
    },
    inside({ id, thing }) {
      const F = D.fields[id], IN = o.inside && o.inside(id), by = new Map(F.figures.flatMap((f) => f.plates).map((p) => [p.id, p])), names = (l) => run(l.map((i) => plateLink(by.get(i)))), pic = F.door ? tail("cube", true) : tail(thing || F.hero);
      return [`<h2 class="say-">${F.door ? esc(F.say).replace(F.door[0], `<a href="#map--${F.door[1]}" data-field="${F.door[1]}">${F.door[0]}</a>`) : esc(F.say)}</h2>` + pic[0],
        `${IN ? `<h3>${IN.order.length > 1 ? "the order they build in" : "in any order"}</h3><ol class="order">${IN.order.map((l, i) => `<li>${IN.order.length > 1 ? `<i>${i + 1}</i>` : ""}<p>${names(l)}</p></li>`).join("")}</ol>
        <h3 data-drop="3">to start reading</h3>${shelf(IN.start, 4).replace('class="read"', 'class="read" data-drop="3"')}` : ""}
        ${pic[1]}<p class="foot"><a href="#map" class="home">Back to everything</a></p>`];
    },
    laws() {
      const F = D.fields.laws, pic = tail("pendulum");
      return [`<h2 class="say-">${esc(F.say)}</h2>` + pic[0], `<p class="tell">${D.laws.axes.map(([k, v]) => `<em>${esc(k)}</em> counts for what is ${esc(v)}`).join(", ")}. Along each edge of the cube one of them is taken into account, and the theory changes.</p>
        <h3>eight corners</h3><p class="run">${run(D.laws.corners.map((a) => plateLink(kit.about(a.plate), a.name.join(" "))))}</p>
        ${pic[1]}<p class="foot"><a href="#map--${F.in}" data-field="${F.in}">Back to ${esc(low(D.fields[F.in].name))}</a></p>`];
    },
    plate({ id, thing, field }) {
      const p = o.plate && o.plate(id);
      if (!p) return ["", ""];
      const first = Object.entries(p.needs), opens = p.opens, pic = tail(thing, true);
      return [`<h2>${esc(p.name)}</h2>
        ${first.length ? `<ul class="first">${first.map(([i, why], n) => `<li><i>${n ? "" : "first"}</i><p>${plateLink(kit.about(i))} <em data-drop="1">${esc(why)}</em></p></li>`).join("")}</ul>` : "<p class=\"tell\">Nothing has to come first.</p>"}
        ${p.now ? '<div class="here"></div>' : ""}${pic[0]}`,
        `<h3>in it</h3><ol class="mods">${p.mods.map(([m, t]) => `<li>${esc(m)}${t ? ` <em data-drop="0">${esc(t)}</em>` : ""}</li>`).join("")}</ol>
        ${opens.length ? `<h3 data-drop="2">it opens</h3><p class="run" data-drop="2">${run(opens.map((i) => plateLink(kit.about(i))))}</p>` : ""}
        ${p.shelf.length ? `<h3 data-drop="5">to study it from</h3>${shelf(p.shelf, 6).replace('class="read"', 'class="read" data-drop="5"')}` : ""}
        ${pic[1]}<p class="foot"><a href="#plates--${id}">Open this plate</a> <button type="button" class="back-">Back to ${esc(low(D.fields[field].name))}</button></p>`];
    },
  };
  // Where there is less room than words, first the picture gives way, then whole parts are left off, from the least wanted, and last of all
  // the type. Nothing is cut in the middle
  function fit() {
    const parts = Array.from(inner.querySelectorAll("[data-drop]")), full = () => (R.across ? Array.from(inner.children) : [inner]).some((e) => e.scrollHeight > e.clientHeight + 1), last = inner.querySelector(".at.tail"), large = (yes) => { last.classList.toggle("big", yes); last.classList.toggle("small", !yes); inner.classList.toggle("beside", !yes); };
    let type = R.type; el.style.setProperty("--lt", type + "px");
    for (const e of parts) e.hidden = false;
    if (last) { large(true); if (!R.across && full()) large(false); }
    for (const n of Array.from(new Set(parts.map((e) => +e.dataset.drop))).sort((a, b) => b - a)) { if (!full()) break; for (const e of parts) if (+e.dataset.drop === n) e.hidden = true; }
    while (full() && type > 12) el.style.setProperty("--lt", (type -= 0.5) + "px");
    const at = inner.querySelector(".at:not([hidden])"), big = at && at.classList.contains("big");
    if (!at) { pic = null; aim(); return; }
    const r = at.getBoundingClientRect(), q = el.getBoundingClientRect(), k = q.width / el.offsetWidth || 1, foot = big && at.firstElementChild ? at.firstElementChild.offsetHeight + 4 : 0;
    pic = { name: at.dataset.draw, x: (r.left - q.left) / k, y: (r.top - q.top) / k, w: r.width / k, h: r.height / k - foot };
    aim();
  }
  function tell(next) {
    const k = JSON.stringify(next);
    if (!R || !next || k === key) return;
    const same = !!what && what.kind === next.kind;
    stood = what && what.kind === "age" ? what.id : null;
    key = k; what = next; way = -1;
    inner.className = "lf lf-" + next.kind; inner.innerHTML = write[next.kind](next).map((t) => `<div>${t}</div>`).join("");
    if (next.kind === "begin") way = Array.from(inner.querySelectorAll(".toc li")).findIndex((e) => e.classList.contains("on"));
    if (next.kind === "plate") { const at = inner.querySelector(".here"), p = at && o.plate(next.id); if (at) { at.append(...p.now.children); at.querySelector(".stat").dataset.drop = 3; } }
    fit(); kit.wake();
    // one plate after another, or one age, is a change of ink on the same page. Where a picture was that has to go first, the words wait for it
    const soft = same || !cuts.some((k) => k.old);
    if (!kit.still() && inner.animate) inner.animate([{ opacity: soft ? 0.25 : 0 }, { opacity: 1 }], { duration: soft ? 260 : 360, delay: soft ? 0 : 90, fill: "backwards", easing: "ease-out" });
  }

  // ---------------------------------------------------------------- its picture
  // A picture is drawn in its place, stroke by stroke, once the one before has been taken back. If the same picture is wanted a little to one
  // side, or a little larger, it goes there. It never crosses the words: when it is wanted somewhere else altogether it is drawn again there
  let cuts = [];
  function aim() {
    if (!pic) { for (const k of cuts) k.old = true; return; }
    const e = D.extents[pic.name], s = Math.min(pic.w * 0.96 / (e[1] - e[0]), pic.h * 0.96 / (e[3] - e[2])), to = { x: pic.x + pic.w / 2 - (e[0] + e[1]) / 2 * s, y: pic.y + pic.h / 2 - (e[2] + e[3]) / 2 * s, s };
    if (kit.still()) { cuts = [{ name: pic.name, g: 1, to, ...to }]; stale = true; return; }
    let now = null;
    for (const k of cuts) { if (!k.old && k.name === pic.name && Math.hypot(k.x - to.x, k.y - to.y) < 0.4 * Math.max(pic.w, pic.h) && Math.abs(Math.log(k.s / to.s)) < 0.5) now = k; else k.old = true; }
    if (!now) cuts.push(now = { name: pic.name, g: 0, ...to });
    now.to = to; stale = true;
  }
  // returns whether anything on it is still on its way
  function tick(dt, clock) {
    if (!R) return false;
    let going = false;
    for (const k of cuts) if (k.old) { k.g -= dt / 0.2; going = true; }
    cuts = cuts.filter((k) => !k.old || k.g > 0);
    const late = cuts.some((k) => k.old && k.g > 0.25);
    for (const k of cuts) if (!k.old) {
      if (k.g < 1) { if (!late) k.g = Math.min(1, k.g + dt / 0.85); going = true; }
      const u = 1 - Math.exp(-dt * 8.5), d = Math.hypot(k.to.x - k.x, k.to.y - k.y) + Math.abs(k.to.s - k.s);
      if (d > 0.3) { for (const v of ["x", "y", "s"]) k[v] += (k.to[v] - k[v]) * u; going = true; } else Object.assign(k, k.to);
    }
    // at rest it is drawn again only as often as what is in it moves
    drawn += dt;
    if (!going && !stale && (kit.still() || !pic || drawn < 1 / kit.rate(pic.name) - 0.004)) return false;
    stale = false; drawn = 0;
    c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0); c.clearRect(0, 0, R.w, R.h);
    for (const k of cuts) if (k.g > 0) { const K = kit.washed(k.g); c.save(); c.translate(k.x, k.y); things[k.name](c, k.s, 1.2 + clock, k.name === "histories" ? Object.assign({}, K, { way }) : K, k.g); c.restore(); }
    return going;
  }

  // ---------------------------------------------------------------- where it lies
  function lay(r, dpr) {
    if (!r) { R = null; key = ""; what = null; cuts = []; el.hidden = true; inner.innerHTML = ""; return; }
    el.hidden = false; R = Object.assign({ dpr }, r);
    Object.assign(el.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" }); el.classList.toggle("across", !!r.across);
    cv.width = Math.round(r.w * dpr); cv.height = Math.round(r.h * dpr);
    // on a page of another size what it says is set again, and its picture is simply there
    if (what) { const w = what; key = ""; cuts = []; tell(w); for (const k of cuts) k.g = 1; }
    stale = true;
  }

  // ---------------------------------------------------------------- what a hand does on it
  inner.addEventListener("click", (e) => {
    if (e.target.closest(".at.leads")) { const to = inner.querySelector("h2 a, .foot a"); if (to) to.click(); return; }
    const a = e.target.closest("a, button");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.dataset.way) { if (o.take) o.take(a.dataset.way); return; }
    if (a.dataset.plate && what.kind !== "begin") { e.preventDefault(); kit.plate(a.dataset.plate); } else if (a.classList.contains("today")) kit.today(); else if (a.classList.contains("back-")) kit.plate(null);
  });
  const over = (e) => { const a = e.target.closest && e.target.closest("[data-way]"); if (!what || what.kind !== "begin") return; const L = Array.from(inner.querySelectorAll(".toc li")), n = a ? L.indexOf(a.closest("li")) : L.findIndex((x) => x.classList.contains("on")); if (n !== way) { way = n; stale = true; kit.wake(); } };
  // what is pointed at on the leaf is shown on the chart
  const show = (e) => { const a = e.target.closest && e.target.closest("[data-plate], [data-field]"); kit.show(a ? { plate: a.dataset.plate, field: a.dataset.field } : null); };
  for (const k of ["pointerover", "focusin"]) inner.addEventListener(k, show);
  for (const k of ["pointerleave", "focusout"]) inner.addEventListener(k, () => kit.show(null));
  inner.addEventListener("pointerover", over); inner.addEventListener("focusin", over); inner.addEventListener("pointerleave", () => over({ target: inner }));
  return { el, lay, tell, tick, redraw() { stale = true; }, again() { if (what) { const w = what; key = ""; tell(w); } }, get what() { return what; }, get cuts() { return cuts; }, get busy() { return cuts.some((k) => k.old || k.g < 1); } };
}

