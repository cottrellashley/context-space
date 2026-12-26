/* The plates: every subject in one list, with a line from each to the ones it needs first and the ones that take it deeper. Touching a
   name folds the list down to the road that leads there, and opens the plate's own page under it (beside it, on a wide screen).
   `root` is the shadow root the page is set in and `D` the plates, their modules and what to study them from. The site gives in `o`:
   go(id)       opens a plate, or the whole list for null, by its address, so that the browser's own way back works
   at           the plate to open on, if there is one
   chart(id)    the front page in miniature with the plate's place marked: { el, fit, destroy }
   now(id), map(id, i), ways(id)   what the atlas has to read for a plate: where the reader is, the map of one of its modules, the routes
   Returns { choose, again, dots, land, destroy }. */
function initPlates(root, D, o) {
  "use strict";
  const $ = (s) => root.querySelector(s), page = $(".plates"), list = $(".list"), weave = $(".weave"), live = $(".live"), NS = "http://www.w3.org/2000/svg";
  const still = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 900px)");
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; }, mk = (c, w) => { const e = document.createElementNS(NS, "path"); e.setAttribute("class", c); if (w) e.dataset.w = w; return e; };
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // names in a sentence: a name never parts from the comma after it
  const words = (a, or = "and", end = ".") => a.map((s, i) => `<span class="nb">${s}${i < a.length - 2 ? "," : i === a.length - 1 ? end : ""}</span>`).reduce((x, y, i) => x + (i === a.length - 1 ? ` ${or} ` : " ") + y);
  const low = (s) => (/^Earth/.test(s) ? s : s[0].toLowerCase() + s.slice(1)), cap = (s) => s[0].toUpperCase() + s.slice(1);
  const count = (n) => ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen"][n] || String(n);
  const out = (k) => `<a href="${esc(D.src[k][4])}" target="_blank" rel="noopener">${esc(D.src[k][0]).replace(/(\S+ I+)$/, '<span class="nb">$1</span>')}</a>`;
  const board = () => getComputedStyle(document.documentElement).getPropertyValue("--surface").trim() === "board";

  // ---- everything that has a place in the list
  const P = new Map(), items = [], add = (it) => { it.y = 0; it.a = 0; list.append(it.e); items.push(it); return it; };
  let chosen = null, open = null, G = 104, rowH = 26, tween = null, back = 0, fold = 0, lampFrame = 0, chart = null, alive = true;
  for (const f of D.fields) {
    if (f.note) add({ kind: "note", f, e: el("p", "note", esc(f.note)) });
    const h = el("button", "field", `<b>${esc(f.name)}</b><i>,</i> <i class="cut">${esc(f.cut)}</i>`);
    h.type = "button"; h.dataset.w = f.world; h.setAttribute("aria-expanded", "false");
    f.head = add({ kind: "field", f, e: h });
    f.tell = add({ kind: "why", f, e: el("div", "why", `<p>${esc(f.why)}${f.link ? ` <a href="${esc(f.link[1])}" target="_blank" rel="noopener">${esc(f.link[0])}</a>.` : ""}</p><p>Start with ${f.start.map((k, i) => (i ? (i === f.start.length - 1 ? " or " : ", ") : "") + `${out(k)} (${esc(D.src[k][2] || D.src[k][1])})`).join("")}.</p>`) });
    h.addEventListener("click", () => { open = open === f ? null : f; for (const g of D.fields) g.head.e.setAttribute("aria-expanded", String(g === open)); go(false, true, f.head); });
    for (const p of f.plates) {
      const b = el("button", "row" + (p.have ? " have" : ""), `<span>${esc(p.name)}</span><i></i>`);
      b.type = "button"; b.dataset.w = p.world; b.dataset.id = p.id; b.setAttribute("aria-pressed", "false");
      P.set(p.id, add({ kind: "plate", f, p, e: b, why: b.lastChild }));
      b.addEventListener("click", () => o.go(chosen === p.id ? null : p.id));
    }
  }
  const last = add({ kind: "note", e: el("p", "note", esc(D.close)) }), label = add({ kind: "label", e: el("p", "label", "to go deeper") }), sheet = add({ kind: "sheet", e: el("section", "sheet") });
  sheet.e.setAttribute("aria-live", "polite");
  const under = (id, s = new Set()) => { for (const n in P.get(id).p.needs) if (!s.has(n)) { s.add(n); under(n, s); } return s; }, U = new Map(Array.from(P.keys(), (id) => [id, under(id)]));
  const opens = (id, k) => Array.from(P.values()).filter((it) => id in it.p[k]).map((it) => it.p.id), edges = [];
  for (const it of P.values()) for (const k of ["needs", "deeper"]) for (const n in it.p[k]) edges.push({ a: P.get(n), b: it, dot: k === "deeper", w: P.get(n).p.world, key: n + ">" + it.p.id });

  // ---- the whole list, or folded down to the road that leads to one plate
  const lines = new Map();
  function plan() {
    const to = new Map(), set = (it, y, a) => to.set(it, { y, a }), on = chosen && new Set([...U.get(chosen), chosen]);
    let y = 0, foot = 0, end = 0;
    const far = chosen ? Object.keys(P.get(chosen).p.deeper).filter((id) => !on.has(id)).map((id) => P.get(id)) : [], step = chosen ? rowH - 1 : rowH;
    const row = (it) => { set(it, y, 1); y += step + (it.e.classList.contains("told") ? it.why.offsetHeight + 3 : 0); };
    for (const it of items) {
      if (it.kind === "note") { if (!on) { y += 26; set(it, y, 1); y += it.e.offsetHeight + 2; } else set(it, y, 0); }
      else if (it.kind === "field") { const seen = !on || it.f.plates.some((p) => on.has(p.id)); if (seen) y += y ? (on ? 5 : 20) : 0; set(it, y, seen ? 1 : 0); if (seen) y += on ? 32 : 34; }
      else if (it.kind === "why") { const seen = open === it.f && to.get(it.f.head).a; set(it, y + 2, seen ? 1 : 0); if (seen) y += it.e.offsetHeight + 12; }
      else if (it.kind === "plate" && !far.includes(it)) { if (!on || on.has(it.p.id)) row(it); else set(it, y, 0); }
    }
    foot = y;
    if (far.length) { y += 4; set(label, y, 1); y += 25; far.forEach(row); } else set(label, y, 0);
    end = y;
    if (!wide.matches) { set(sheet, y + 22, chosen ? 1 : 0); if (chosen) y += 22 + sheet.e.offsetHeight; } else set(sheet, 0, 1);
    return { to, foot, end, h: chosen ? Math.max(y, innerHeight - 40) : y + 14 };
  }
  function measure() {
    G = Math.round(wide.matches ? 236 : Math.max(72, list.clientWidth * 0.285)); rowH = wide.matches ? 28 : 26;
    list.style.setProperty("--gut-l", G + "px"); list.style.setProperty("--h", rowH + "px"); list.style.setProperty("--fs", (wide.matches ? 19 : list.clientWidth < 300 ? 15 : 17) + "px");
  }
  const mid = (it, y = it.y) => y + rowH / 2 + 0.5;
  function curve(y0, y1, span) { const d = Math.abs(y1 - y0), h = (G - 12) * Math.pow(d / Math.max(span, 1), 0.46) * 1.32, x = G - 5; return [x, y0, x - h, y0, x - h, y1, x, y1]; }
  const draw = (c) => `M${c[0]} ${c[1].toFixed(1)}C${c[2].toFixed(1)} ${c[3].toFixed(1)} ${c[4].toFixed(1)} ${c[5].toFixed(1)} ${c[6]} ${c[7].toFixed(1)}`;
  let spun = "";
  function spin(to) {      // the whole weave, drawn once for the open list and again only if the list changes
    const now = [G, rowH, last.e.offsetHeight, to.get(last).y].join();
    if (now === spun) return;
    spun = now;
    let span = 1;
    for (const g of edges) { g.y0 = mid(g.a, to.get(g.a).y); g.y1 = mid(g.b, to.get(g.b).y); span = Math.max(span, Math.abs(g.y1 - g.y0)); }
    for (const g of edges) { if (!g.e) weave[g.dot ? "prepend" : "append"](g.e = mk(g.dot ? "dot" : "ink", g.w)); g.e.setAttribute("d", draw(curve(g.y0, g.y1, span))); }
  }
  function place() {
    for (const it of items) {
      if (it.kind === "sheet" && wide.matches) { it.e.style.cssText = it.was = ""; continue; }
      const s = it.a < 0.01 ? "visibility:hidden" : `transform:translateY(${it.y.toFixed(1)}px);opacity:${it.a.toFixed(2)}`;
      if (s !== it.was) it.e.style.cssText = it.was = s;
    }
    let span = 1;
    for (const l of lines.values()) span = Math.max(span, Math.abs(mid(l.g.b) - mid(l.g.a)));
    const slate = board();
    for (const l of lines.values()) {
      l.c = curve(mid(l.g.a), mid(l.g.b), span);
      const d = draw(l.c);
      l.ink.setAttribute("d", d); l.ink.style.opacity = (l.a * (slate && !l.g.dot ? 0 : 1)).toFixed(3);
      if (l.glow) { l.glow.setAttribute("d", d); l.glow.style.opacity = l.a.toFixed(3); l.glow.style.strokeWidth = slate ? 2 : 6; }
    }
  }
  function go(now, stay, held) {
    const { to, foot, end, h } = plan(), s0 = scrollY, head = document.getElementById("bar"), bar = head ? head.offsetHeight : 0, top = list.getBoundingClientRect().top + s0 - bar, seat = wide.matches ? 34 : 10, high = innerHeight - bar;
    const s1 = held ? Math.max(0, s0 + to.get(held).y - held.y) : stay ? s0 : chosen ? Math.max(0, top - seat, wide.matches ? Math.min(top + end - high + 24, top + foot - rowH * 2) : top + foot - high * 0.56) : back;
    const from = new Map(items.map((it) => [it, { y: it.y, a: it.a }])), h0 = list.offsetHeight, f0 = fold, t0 = performance.now(), ms = now || still.matches ? 0 : 640;
    const want = new Set(chosen ? edges.filter((g) => (g.dot ? g.b.p.id === chosen : g.b.p.id === chosen || U.get(chosen).has(g.b.p.id))) : []);
    for (const l of lines.values()) { l.a0 = l.a; l.a1 = want.has(l.g) ? 1 : 0; }
    for (const g of want) if (!lines.has(g.key)) { const l = { g, a: 0, a0: 0, a1: 1, ink: mk(g.dot ? "dot" : "ink", g.w), glow: g.dot ? null : mk("glow") }; if (l.glow) live.prepend(l.glow); live.append(l.ink); lines.set(g.key, l); }
    if (!chosen) spin(to);
    page.classList.toggle("folded", !!chosen);
    if (tween) cancelAnimationFrame(tween);
    list.classList.toggle("moving", ms > 0);
    const step = () => {
      if (!alive) return;
      const t = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, k = ease(t);
      for (const it of items) { const a = from.get(it), b = to.get(it); it.y = a.a < 0.01 && it.kind !== "plate" ? b.y : a.y + (b.y - a.y) * k; it.a = a.a + (b.a - a.a) * (b.a < a.a ? Math.min(1, k * 1.8) : Math.max(0, k * 1.8 - 0.8)); }
      for (const [key, l] of lines) { l.a = l.a0 + (l.a1 - l.a0) * k; if (t === 1 && !l.a1) { l.ink.remove(); if (l.glow) l.glow.remove(); lines.delete(key); } }
      fold = f0 + ((chosen ? 1 : 0) - f0) * k; list.style.height = (h0 + (h - h0) * k).toFixed(1) + "px"; place();
      if (s1 !== s0) scrollTo(0, s0 + (s1 - s0) * k);
      if (t < 1) tween = requestAnimationFrame(step); else { tween = null; list.classList.remove("moving"); }
    };
    step();
  }

  // ---- light runs down the full lines to what was chosen
  const lamps = Array.from({ length: 34 }, () => { const e = document.createElementNS(NS, "circle"); for (const [k, v] of Object.entries({ r: 2.1, fill: "var(--paper)", stroke: "var(--ink)", "stroke-width": 0.8, opacity: 0 })) e.setAttribute(k, v); return e; });
  function light(t) {
    if (!alive) return;
    lampFrame = requestAnimationFrame(light);
    if (still.matches) return;
    const lit = fold > 0.98 && chosen ? Array.from(lines.values()).filter((l) => l.glow) : [];
    if (lit.length && live.lastChild !== lamps[33]) live.append(...lamps);
    lamps.forEach((c, i) => {
      const l = lit[i];
      if (!l || !l.c) { if (c.getAttribute("opacity") !== "0") c.setAttribute("opacity", 0); return; }
      const u = ((t / 2600 - l.c[1] / 900 + i * 0.013) % 1 + 1) % 1, k = u / 0.55;
      if (k >= 1) { c.setAttribute("opacity", 0); return; }
      const m = 1 - k, q = l.c, at = (j) => m * m * m * q[j] + 3 * m * m * k * q[j + 2] + 3 * m * k * k * q[j + 4] + k * k * k * q[j + 6];
      c.setAttribute("cx", at(0).toFixed(1)); c.setAttribute("cy", at(1).toFixed(1)); c.setAttribute("opacity", Math.min(1, k * 8, m * 8).toFixed(2));
    });
  }

  // ---- words
  const link = (id) => `<button type="button" data-to="${id}">${esc(low(P.get(id).p.name))}</button>`;
  const shelf = (id) => `<h3>to study it from</h3>` + (D.shelf[id].length ? `<ul>${D.shelf[id].map(([k, part]) => { const [, who, at, what, , flag] = D.src[k]; return `<li>${out(k)}${part ? ", " + esc(part) : ""}<small>${esc([who, at].filter(Boolean).join(", "))}. ${esc(cap(what))}${flag.includes("o") ? ", open licence" : ""}.</small></li>`; }).join("")}</ul>` : `<p class="books">No good free source found yet.</p>`);
  function tell(id) {
    const p = P.get(id).p, n = U.get(id).size, a = opens(id, "needs"), b = opens(id, "deeper");
    for (const it of P.values()) { const w = p.needs[it.p.id] || p.deeper[it.p.id]; if (w) it.why.textContent = w; it.e.classList.toggle("told", !!w); it.e.classList.toggle("lit", it.p.id === id || U.get(id).has(it.p.id)); it.e.setAttribute("aria-pressed", String(it.p.id === id)); }
    sheet.e.innerHTML = `<div class="head"><h2>${esc(p.name)}</h2><p class="first">${n ? `${count(n)} plate${n === 1 ? " comes" : "s come"} first.` : "Nothing has to come first."}</p></div>
      <ol>${p.mods.map(([m, t], i) => `<li data-l="${"ABCDEFG"[i]}">${esc(m)}${t ? `<small>${esc(t)}</small>` : ""}</li>`).join("")}</ol>
      <div class="ways"></div>
      ${shelf(id)}
      ${a.length ? `<p>Opens ${words(a.map(link))}</p>` : ""}${b.length ? `<p>Adds to ${words(b.map(link))}</p>` : ""}
      ${p.have || !p.books ? "" : `<p class="books">Likely textbooks: ${esc(p.books)}.</p>`}`;
    // what the atlas has of it already
    const head = sheet.e.querySelector(".head"), now = o.now(id), ways = o.ways(id);
    if (chart) chart.destroy();
    chart = o.chart(id); head.prepend(chart.el); chart.fit();
    if (now) head.after(now);
    sheet.e.querySelectorAll("ol li").forEach((li, i) => { const m = o.map(id, i, li.firstChild.textContent); if (m) { li.firstChild.replaceWith(m.name); li.append(m.stat); } });
    if (ways) sheet.e.querySelector(".ways").append(ways);
    sheet.e.scrollTop = 0;
  }
  // what has been read here has changed (on another device, or the account has just arrived): say it again without moving the page
  function again() { if (!chosen) return; const y = sheet.e.scrollTop; tell(chosen); sheet.e.scrollTop = y; go(true, true); }
  function hush() { for (const it of P.values()) { it.e.classList.remove("told", "lit"); it.e.setAttribute("aria-pressed", "false"); } if (wide.matches) sheet.e.innerHTML = ""; }
  function choose(id, now) {
    if (id && !P.has(id)) id = null;
    if (id === chosen && !now) return;
    const was = chosen;
    if (id && !was && !now) back = scrollY;
    chosen = id;
    if (id) tell(id); else hush();
    go(now, !id && !was);
  }
  $(".index").innerHTML = words(D.fields.map((f, i) => `<button type="button" data-f="${i}" data-w="${f.world}">${esc(i ? low(f.name) : f.name)}</button>`));
  $(".count").innerHTML = `${P.size} plates, ${D.modules} modules, ${D.lines} lines and ${D.sources} free sources. The filled dots can be read here already: ${link("fieldtheory")}, and ${link("geometry")}. Or try ${words(["sets", "chips", "mathpsych"].map(link), "or")}`;
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.to) o.go(b.dataset.to);
    else if ("all" in b.dataset) o.go(null);
    else if (b.dataset.f) { const f = D.fields[+b.dataset.f], head = document.getElementById("bar"); scrollTo({ top: list.getBoundingClientRect().top + scrollY + f.head.y - 16 - (head ? head.offsetHeight : 0), behavior: still.matches ? "auto" : "smooth" }); }
  });
  const key = (e) => { if (e.key === "Escape" && chosen && !e.defaultPrevented) o.go(null); };
  addEventListener("keydown", key);

  let W = 0, H = 0;
  function start() { W = list.clientWidth; measure(); go(true, true); H = sheet.e.offsetHeight; }
  const seen = new ResizeObserver(() => { if (!alive) return; if (list.clientWidth !== W) start(); else if (chosen && !wide.matches && Math.abs(sheet.e.offsetHeight - H) > 1) { H = sheet.e.offsetHeight; if (!tween) go(false, true); } });
  seen.observe(sheet.e); seen.observe(list);
  const dress = new MutationObserver(() => { root.host.classList.toggle("board", board()); place(); }), scheme = matchMedia("(prefers-color-scheme: dark)"), dressed = () => { root.host.classList.toggle("board", board()); place(); };
  dress.observe(document.documentElement, { attributes: true, attributeFilter: ["data-surface", "data-theme"] }); scheme.addEventListener("change", dressed);
  root.host.classList.toggle("board", board());
  W = list.clientWidth; measure();
  if (o.at && P.has(o.at)) choose(o.at, true); else go(true, true);
  H = sheet.e.offsetHeight;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (alive && !tween) go(true, true); });
  lampFrame = requestAnimationFrame(light);
  return {
    choose, again, P, U, D, lines, get chosen() { return chosen; }, get tween() { return tween; },
    // where the dot of every plate is on the screen, whether or not it can be seen
    dots() { const r = list.getBoundingClientRect(); return new Map(Array.from(P, ([id, it]) => [id, { x: r.left + G, y: r.top + it.y + rowH / 2 + 0.5, w: it.p.world, seen: it.a > 0.5 }])); },
    // while the dots are on their way here from the front page the list waits for them, and its lines are drawn as they land
    land(ms) {
      if (still.matches || !weave.animate) return;
      list.classList.add("landing"); setTimeout(() => list.classList.remove("landing"), ms);
      for (const it of items) if (it.kind !== "sheet" && it.a > 0.5) it.e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: ms, easing: "ease-out" });
      weave.animate([{ clipPath: "inset(0 0 100% 0)", opacity: 0 }, { clipPath: "inset(0 0 100% 0)", opacity: 1, offset: 0.5 }, { clipPath: `inset(0 0 calc(100% - ${innerHeight}px) 0)`, opacity: 1 }], { duration: ms * 1.7, easing: "cubic-bezier(0.3, 0.1, 0.3, 1)" });
    },
    destroy() { alive = false; cancelAnimationFrame(tween); cancelAnimationFrame(lampFrame); seen.disconnect(); dress.disconnect(); scheme.removeEventListener("change", dressed); removeEventListener("keydown", key); if (chart) chart.destroy(); },
  };
}
