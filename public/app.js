/* Theory Space: the map, the lessons, exercises, asking, reading lists, notes and progress.
   Content lives beside this file: lessons.html (one <template> per idea) and data.json.
   Everything is fetched once at start, so a long session never needs the network again. */
(function () {
  "use strict";
  const TS = window.TS, h = TS.h;
  const $main = document.getElementById("main");
  const NS = "http://www.w3.org/2000/svg";
  const S = (tag, attrs, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] != null && attrs[k] !== false) el.setAttribute(k, attrs[k]);
    for (const kid of kids.flat()) if (kid != null) el.append(kid);
    return el;
  };

  /* ---------------- loading ---------------- */
  async function get(url, kind) {
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(url + " answered " + r.status);
        return kind === "json" ? await r.json() : await r.text();
      } catch (e) { last = e; await new Promise((ok) => setTimeout(ok, 350 * (i + 1))); }
    }
    throw last;
  }
  async function loadData() {
    const el = document.getElementById("ts-data");
    return el ? JSON.parse(el.textContent) : get("data.json", "json");
  }
  // the picture on the front page and the list of the plates: each is one fragment (styles, words, and its data as JSON)
  async function loadPart(name, id) {
    const tpl = document.getElementById("ts-" + name), text = tpl ? tpl.innerHTML : await get(name + ".html", "text");
    const m = text.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`));
    return { text, data: JSON.parse(m[1]) };
  }
  async function loadLessons() {
    if (document.querySelector('template[id^="node-"]')) return document;
    return new DOMParser().parseFromString(await get("lessons.html", "text"), "text/html");
  }

  /* Two words to keep apart. On the site a plate is a subject, one of a hundred and sixteen (SUBJECTS, from plates.html), and each of its
     modules can have a map of ideas to read. In this file a map is still called a plate (PLATES, buildPlate, #plate-flow), which was its
     name until the subjects took it. */
  let DATA, LESSONS, NODES, PARTS, PLATES, LIB, LIBK, BOOKS, ORDER, START, ROUTES, WORLDS, LIST, SUBJECTS;
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const words = (n) => (n < 20 ? SMALL[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? "-" + SMALL[n % 10] : "") : String(n));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

  function prepare(data, lessons, worlds, list) {
    DATA = data; LESSONS = lessons; WORLDS = worlds; LIST = list;
    SUBJECTS = new Map(LIST.data.fields.flatMap((f) => f.plates.map((p) => [p.id, Object.assign(p, { field: f.name })])));
    // prose that arrives as data gets printer's quotes once, here
    const PROSE = new Set(["title", "name", "short", "blurb", "best_for", "note", "where", "why", "approach", "source", "publisher", "lecturer"]);
    (function walk(o) {
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (!o || typeof o !== "object") return;
      for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === "string") { if (PROSE.has(k)) o[k] = curlText(v); } else if (k !== "streams" && k !== "edges") walk(v); }
    })(DATA);
    NODES = new Map(DATA.nodes.map((n) => [n.id, n]));
    for (const n of DATA.nodes) { n.needs = (n.needs || []).filter((p) => NODES.has(p)); n.leads = []; }
    for (const n of DATA.nodes) for (const p of n.needs) NODES.get(p).leads.push(n.id);
    /* The atlas: each plate is one map with its own parts, and each part has its ideas in reading order.
       The plates are numbered; an idea is numbered by its plate and its place in the plate's reading order.
       A plate that is not drawn yet has no ideas, only a list of what is to come. */
    PLATES = (DATA.plates || []).map((pl, i) => Object.assign(pl, { num: ROMAN[i] || String(i + 1), at: i }));
    PARTS = DATA.regions.map((r) => {
      const own = DATA.nodes.filter((n) => n.region === r.id).map((n) => n.id);
      const listed = (r.order || []).filter((id) => own.includes(id));
      return Object.assign({}, r, { nodes: listed.concat(own.filter((id) => !listed.includes(id))), plate: PLATES.find((pl) => pl.id === r.plate) || PLATES[0] });
    });
    ORDER = topo(PARTS.flatMap((p) => p.nodes));
    for (const p of PARTS) p.nodes.forEach((id) => { const n = NODES.get(id); n.part = p; n.plate = p.plate; });
    for (const pl of PLATES) {
      pl.partList = PARTS.filter((p) => p.plate === pl);
      pl.ids = ORDER.filter((id) => NODES.get(id).plate === pl);
      pl.ids.forEach((id, i) => { const n = NODES.get(id); n.at = i + 1; n.code = `${pl.num}.${i + 1}`; });
      pl.drawn = !!(pl.nodes && pl.ids.length);
      // the plates this one leans on, and (below) the plates that lean on it
      pl.leans = (pl.leans || []).map((id) => PLATES.find((q) => q.id === id)).filter(Boolean);
    }
    for (const pl of PLATES) pl.feeds = PLATES.filter((q) => q.leans.includes(pl));
    // the subject each map belongs to
    for (const sub of SUBJECTS.values()) for (const at of sub.maps) { const pl = PLATES.find((q) => q.id === at.split("--")[0]); if (pl) pl.subject = sub; }
    // links from one plate to another: an idea is used there, or rests on mathematics here. Never a prerequisite.
    for (const n of DATA.nodes) { n.feeds = (n.feeds || []).filter((x) => NODES.has(x)); n.roots = []; }
    for (const n of DATA.nodes) for (const x of n.feeds) NODES.get(x).roots.push(n.id);
    LIB = DATA.library || { items: [], readings: {} };
    LIBK = new Map((LIB.items || []).map((it) => [it.key, it]));
    BOOKS = DATA.books || {};
    START = ORDER.find((id) => !NODES.get(id).planned) || ORDER[0];
    // the routes, and each plate read in its own order (the first keeps the name stored progress knows it by)
    ROUTES = (DATA.routes || []).map((r) => Object.assign({}, r, { nodes: r.nodes.filter((id) => NODES.has(id)) }))
      .concat(PLATES.filter((pl) => pl.drawn).map((pl) => ({ id: pl.at ? "all-" + pl.id : "all", name: `${pl.name}, in order`, blurb: "Every idea on this map, each one after the ideas it leans on.", nodes: pl.ids, order: true, plate: pl })));
    for (const r of ROUTES) r.on = new Map(PLATES.map((pl) => [pl, r.nodes.filter((id) => NODES.get(id).plate === pl).length]));
    for (const n of DATA.nodes) {
      const tpl = template(n.id);
      n.planned = n.planned || !tpl;
      if (!tpl) continue;
      const c = tpl.content;
      n.sections = [...c.querySelectorAll("section > h2")].map((x) => curlText(x.textContent.trim()));
      n.counts = { sections: n.sections.length, figures: c.querySelectorAll("figure.sim").length, exercises: c.querySelectorAll(".quiz > .q").length };
    }
  }
  // A reading order that respects every prerequisite, staying as close as it can to the order given.
  function topo(pref) {
    const seen = new Set(), out = [];
    const visit = (id) => { if (seen.has(id)) return; seen.add(id); for (const p of NODES.get(id).needs) visit(p); out.push(id); };
    pref.forEach(visit);
    return out;
  }
  const template = (id) => LESSONS.getElementById("node-" + id);

  /* ---------------- progress and notes ---------------- */
  const Store = (() => {
    const LS_P = "ts.progress.v1", LS_N = "ts.notes.v1";
    const lsRead = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
    const lsWrite = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } };
    let progress = lsRead(LS_P) || { nodes: {}, last: null, route: null };
    if (!progress.nodes) progress.nodes = {};
    let notes = lsRead(LS_N) || {};
    let progRef = null, notesRef = null, lastRev = null;
    const St = { mode: "local", subs: new Set() };
    const emit = () => St.subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    function writer(getRef, getData, onSaved) {
      let busy = false, again = false, timer = 0;
      async function flush() {
        const ref = getRef();
        if (!ref) return;
        if (busy) { again = true; return; }
        busy = true;
        try { await ref.set(getData()); onSaved && onSaved(true); }
        catch (e) { console.warn("save failed", e && e.code); onSaved && onSaved(false, e); }
        busy = false;
        if (again) { again = false; flush(); }
      }
      return (delay = 700) => { clearTimeout(timer); timer = setTimeout(flush, delay); };
    }
    const saveProgDb = writer(() => progRef, () => { lastRev = Math.random().toString(36).slice(2); progress.rev = lastRev; return JSON.parse(JSON.stringify(progress)); });
    let noteSaved = null;
    const saveNotesDb = writer(() => notesRef, () => JSON.parse(JSON.stringify(notes)), (ok) => noteSaved && noteSaved(ok));
    const saveProg = () => { progress.t = Date.now(); lsWrite(LS_P, progress); saveProgDb(); emit(); };
    function mergeNodes(a, b) {
      const out = Object.assign({}, a);
      for (const [id, v] of Object.entries(b || {})) {
        const u = out[id];
        if (!u) { out[id] = v; continue; }
        const pick = (v.t || 0) > (u.t || 0) ? v : u, other = pick === v ? u : v;
        out[id] = Object.assign({}, other, pick, { quiz: Object.assign({}, other.quiz, pick.quiz), seen: Math.min(u.seen || Infinity, v.seen || Infinity) });
      }
      return out;
    }
    St.connect = async function () {
      if (!window.claude || typeof window.claude.use !== "function") return;
      try {
        const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
        if (!db || !user) return;
        const id = await user.id();
        if (!id) return;
        progRef = db.doc(`data/users/${id}/progress`);
        notesRef = db.doc(`data/users/${id}/notes`);
        const [ps, ns] = await Promise.all([progRef.get(), notesRef.get()]);
        const localHad = Object.keys(progress.nodes).length > 0;
        if (ps.exists) {
          const remote = JSON.parse(JSON.stringify(ps.data()));
          progress = Object.assign({}, progress, remote, { nodes: mergeNodes(remote.nodes || {}, progress.nodes) });
        }
        if (ns.exists) notes = Object.assign({}, notes, JSON.parse(JSON.stringify(ns.data())));
        lsWrite(LS_P, progress); lsWrite(LS_N, notes);
        St.mode = "account";
        if (!ps.exists && localHad) saveProgDb(10);
        if (!ns.exists && Object.keys(notes).length) saveNotesDb(10);
        emit();
        progRef.onSnapshot((snap) => {
          if (!snap.exists || snap.metadata.hasPendingWrites) return;
          const d = snap.data();
          if (d.rev && d.rev === lastRev) return;
          progress = JSON.parse(JSON.stringify(d));
          if (!progress.nodes) progress.nodes = {};
          lsWrite(LS_P, progress);
          emit();
        }, () => {});
      } catch (e) { console.warn("progress store unavailable", e && e.code); }
    };
    St.subscribe = (f) => { St.subs.add(f); return () => St.subs.delete(f); };
    St.node = (id) => progress.nodes[id] || {};
    const touch = (id) => (progress.nodes[id] = Object.assign({ quiz: {} }, progress.nodes[id] || {}, { t: Date.now() }));
    St.visit = (id) => { const n = touch(id); if (!n.seen) n.seen = Date.now(); progress.last = id; saveProg(); };
    St.setStatus = (id, st) => { const n = touch(id); if (st) n.status = st; else delete n.status; saveProg(); };
    St.quiz = (id, qi, ok) => { const n = touch(id); const prev = n.quiz[qi]; n.quiz[qi] = { ok: prev && prev.first != null ? prev.ok || ok : ok, first: prev && prev.first != null ? prev.first : ok, tries: ((prev && prev.tries) || 0) + 1 }; saveProg(); };
    St.quizState = (id, qi) => (St.node(id).quiz || {})[qi];
    St.route = (r) => { if (r === undefined) return progress.route; progress.route = r; saveProg(); };
    St.last = () => progress.last;
    St.state = (id) => { if (NODES.get(id) && NODES.get(id).planned) return "planned"; const n = progress.nodes[id]; if (!n) return "new"; if (n.status === "got") return "got"; if (n.status === "shaky") return "shaky"; return n.seen ? "seen" : "new"; };
    St.stats = () => { let got = 0, seen = 0, built = 0; for (const n of DATA.nodes) { const s = St.state(n.id); if (s === "planned") continue; built++; if (s === "got") got++; if (s !== "new") seen++; } return { got, seen, total: DATA.nodes.length, built }; };
    St.note = (id) => notes[id] || "";
    St.setNote = (id, text, onSaved) => { if (text) notes[id] = text; else delete notes[id]; lsWrite(LS_N, notes); noteSaved = onSaved; saveNotesDb(1200); if (St.mode !== "account" && onSaved) setTimeout(() => onSaved(true), 300); };
    return St;
  })();

  /* ---------------- mathematics ---------------- */
  const DELIMS = [
    { left: "$$", right: "$$", display: true }, { left: "\\[", right: "\\]", display: true },
    { left: "$", right: "$", display: false }, { left: "\\(", right: "\\)", display: false },
  ];
  function renderMath(el) {
    if (typeof window.renderMathInElement === "function") {
      try { window.renderMathInElement(el, { delimiters: DELIMS, throwOnError: false, macros: TS.macros, ignoredClasses: ["no-math"] }); }
      catch (e) { console.error("math", e); }
      glueMath(el);
    }
    smarten(el);
  }
  /* Typewriter quotes become printer's quotes. `before` is the character that precedes the string. */
  function curl(str, before) {
    if (str.indexOf("'") < 0 && str.indexOf('"') < 0) return str;
    return str.replace(/["']/g, (q, i) => {
      const b = i ? str[i - 1] : before || "", a = str[i + 1] || "";
      const opens = (!b || /[\s(\[{\u2014\u2013\u2018\u201c\/-]/.test(b)) && !/[\s.,;:!?)\]}]/.test(a);
      if (q === '"') return opens ? "\u201c" : "\u201d";
      if (opens && str.startsWith("t Hooft", i + 1)) return "\u2019";      // the Dutch 't is an elision
      return opens && a ? "\u2018" : "\u2019";
    });
  }
  // A string of prose that may hold $maths$: primes inside the maths stay as typed.
  const curlText = (t) => (/['"]/.test(t) ? String(t).split(/(\$[^$]*\$)/).map((part, i) => (i % 2 ? part : curl(part, i ? "x" : ""))).join("") : t);
  /* The same for a rendered page. Runs after the mathematics is set, so every formula is a box to step over;
     the character before a quote may sit in the previous text node (a quote can open before an <em>). */
  const SMART_SKIP = "svg, .katex, code, pre, kbd, samp, script, style, textarea, select, .sim-card, .no-math";
  const SMART_BLOCK = new Set(["P", "LI", "DIV", "SECTION", "ARTICLE", "ASIDE", "H1", "H2", "H3", "H4", "TD", "TH", "FIGCAPTION", "SUMMARY", "DETAILS", "BLOCKQUOTE", "DT", "DD", "UL", "OL", "TABLE", "TR", "FIGURE", "BR"]);
  function smarten(root) {
    if (!root || (root.nodeType === 1 && root.matches(SMART_SKIP)) || (root.nodeType === 1 && root.closest && root.closest(SMART_SKIP))) return;
    let before = "";
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
        if (n.matches(SMART_SKIP)) { before = "x"; return NodeFilter.FILTER_REJECT; }
        if (SMART_BLOCK.has(n.tagName)) before = "";
        return NodeFilter.FILTER_SKIP;
      },
    });
    let t;
    while ((t = walker.nextNode())) {
      const v = t.nodeValue;
      if (!v) continue;
      if (v.indexOf("'") >= 0 || v.indexOf('"') >= 0) t.nodeValue = curl(v, before);
      before = v[v.length - 1];
    }
  }
  // Keep punctuation that follows inline mathematics on the same line as the mathematics.
  /* An inline formula is a row of boxes to the line breaker, so a line may end between it and the
     comma, bracket or hyphenated word set against it. A short formula is tied to its neighbours as
     one unbreakable piece. A long one must stay free to break at its relations, so its punctuation
     is pinned inside its first and last box instead (a hidden copy stays in the text for readers
     that skip the drawn formula). */
  function glueMath(el) {
    const units = new Map();
    el.querySelectorAll(".katex").forEach((k) => {
      if (k.closest(".katex-display, .nowrap")) return;
      let u = k;
      while (u.parentElement && u.parentElement !== el && u.parentElement.tagName === "SPAN" && !u.parentElement.className && u.parentElement.childNodes.length === 1) u = u.parentElement;
      units.set(u, k);
    });
    const OPEN = /[(\[\u2018\u201c]+$/, CLOSE = /^[.,;:!?)\]\u2019\u201d]+/;
    const isShort = (k) => {
      const n = k.querySelectorAll(".katex-html > .base").length, a = k.querySelector("annotation");
      return n <= 1 || (n <= 4 && !!a && a.textContent.length <= 28);
    };
    const hidden = (t) => { const x = document.createElement("span"); x.className = "sr"; x.textContent = t; return x; };
    const pin = (base, t, front) => { const x = document.createElement("span"); x.className = "pin"; x.textContent = t; if (front) base.insertBefore(x, base.firstChild); else base.appendChild(x); };
    const taken = new Set();
    units.forEach((k, u) => {
      if (taken.has(u) || !u.parentNode) return;
      const before = u.previousSibling;
      if (!isShort(k)) {
        const bases = k.querySelectorAll(".katex-html > .base");
        if (!bases.length) return;
        const after = u.nextSibling;
        if (after && after.nodeType === 3) {
          const m = after.nodeValue.match(CLOSE);
          if (m) { pin(bases[bases.length - 1], m[0], false); after.nodeValue = after.nodeValue.slice(m[0].length); u.after(hidden(m[0])); }
        }
        if (before && before.nodeType === 3) {
          const m = before.nodeValue.match(OPEN);
          if (m) { pin(bases[0], m[0], true); before.nodeValue = before.nodeValue.slice(0, -m[0].length); u.before(hidden(m[0])); }
        }
        return;
      }
      const group = [u];
      let lead = "", trail = "", tailNode = null;
      if (before && before.nodeType === 3) {
        const m = before.nodeValue.match(/[^\s]+$/);
        if (m) lead = m[0].length <= 14 ? m[0] : (m[0].match(OPEN) || [""])[0];
      }
      let cur = u, room = 2;
      for (;;) {
        const n = cur.nextSibling;
        if (!n) break;
        if (units.has(n)) { if (!room || !isShort(units.get(n))) break; room--; group.push(n); taken.add(n); cur = n; continue; }
        if (n.nodeType !== 3) break;
        const m = n.nodeValue.match(/^[^\s]+/);
        if (!m) break;
        const nx = n.nextSibling;
        if (room && m[0].length === n.nodeValue.length && m[0].length <= 3 && units.has(nx) && isShort(units.get(nx))) { room--; group.push(n, nx); taken.add(nx); cur = nx; continue; }
        trail = m[0].length <= 16 ? m[0] : (m[0].match(CLOSE) || [""])[0];
        tailNode = n;
        break;
      }
      if (!lead && !trail && group.length === 1) return;
      const wrap = document.createElement("span");
      wrap.className = "nowrap";
      u.parentNode.insertBefore(wrap, u);
      if (lead) { before.nodeValue = before.nodeValue.slice(0, -lead.length); wrap.append(lead); }
      group.forEach((g) => wrap.append(g));
      if (trail) { tailNode.nodeValue = tailNode.nodeValue.slice(trail.length); wrap.append(trail); }
    });
  }
  /* Small, safe Markdown for generated answers and for notes: escape first, keep $maths$ intact. */
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function inlineMd(s) {
    const parts = s.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|`[^`\n]+`)/g);
    return parts.map((p, i) => {
      if (i % 2) return p.startsWith("`") ? `<code>${esc(p.slice(1, -1))}</code>` : esc(p);
      return esc(p).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
    }).join("");
  }
  function md(text) {
    const blocks = String(text).replace(/\r/g, "").split(/\n{2,}/);
    return blocks.map((b) => {
      const lines = b.split("\n");
      if (/^#{1,4}\s/.test(b)) return `<p><strong>${inlineMd(b.replace(/^#{1,4}\s+/, ""))}</strong></p>`;
      if (lines.every((l) => /^\s*[-*]\s+/.test(l))) return "<ul>" + lines.map((l) => `<li>${inlineMd(l.replace(/^\s*[-*]\s+/, ""))}</li>`).join("") + "</ul>";
      if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) return "<ol>" + lines.map((l) => `<li>${inlineMd(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>`).join("") + "</ol>";
      if (/^\$\$[\s\S]*\$\$$/.test(b.trim())) return `<div>${esc(b.trim())}</div>`;
      return `<p>${lines.map(inlineMd).join("<br>")}</p>`;
    }).join("");
  }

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

  /* ---------------- the front page: scale, complexity and time ----------------
     One chart that fills the screen (context-space/things.js and drawing.js, spliced in here). Every thing on it opens the plates of its field.
     It is one fragment, set inside a shadow root, so its styles and the site's cannot reach each other; the site's colours and faces
     come through. */
/* The things on the front page, drawn as an engraver would: a contour, a flat wash laid a little out of register as on a hand-coloured
   plate, and tone made of lines and dots. Each is a function of a canvas context whose origin is the middle of the thing, its height in
   pixels, the time in seconds, the colours (see readInks in drawing.js), and `g`, how much of it there is yet, from 0 to 1. Each comes
   in its own way: a tree branches, a city goes up house by house, a ship sails in. At 1 a drawing is complete, and moves only with the
   time. Nothing here knows about the page. */
const things = (() => {
  const TAU = Math.PI * 2;
  // numbers that look random and are the same every time
  const seeded = (n) => () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const once = (f) => { let v; return () => v || (v = f()); };
  // the weight of the line for a thing of this height: finer when it is small, and never so fine that it goes grey
  const weight = (s) => Math.max(0.8, Math.min(1.6, 0.42 + s / 72));
  const pts = (P, s) => P.map(([x, y]) => [x * s, y * s]), pairs = (L) => { const o = []; for (let i = 0; i < L.length; i += 2) o.push([L[i], L[i + 1]]); return o; };
  const mirror = (R) => [...R, ...R.slice().reverse().map(([x, y]) => [-x, y])];
  function poly(c, P, close = true) { P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); }
  // a smooth curve through the points
  function flow(c, P, close) {
    const n = P.length, at = (i) => close ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]; c.moveTo(P[0][0], P[0][1]);
    for (let i = 0; i < (close ? n : n - 1); i++) { const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
    if (close) c.closePath();
  }
  // a shape in paper, so that what is behind does not show, and then its wash
  function body(c, s, K, tone, path, off = [0.035, 0.03]) {
    c.fillStyle = K.paper; c.beginPath(); path(); c.fill(); if (!tone) return;
    c.save(); c.beginPath(); path(); c.clip(); c.translate(off[0] * s, off[1] * s); c.beginPath(); path(); c.fillStyle = tone; c.fill(); c.restore();
  }
  const line = (c, w, col, path) => { c.beginPath(); path(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  // tone: parallel lines, kept inside a shape
  function hatch(c, s, clip, ang, gap, w, col, a = 1) {
    c.save(); c.beginPath(); clip(); c.clip(); c.rotate(ang); c.beginPath(); gap = Math.max(gap, 1.7); for (let y = -s; y < s; y += gap) { c.moveTo(-s, y); c.lineTo(s, y); } c.lineWidth = w; c.strokeStyle = col; c.globalAlpha *= a; c.stroke(); c.restore();
  }
  const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }, speck = (c, x, y, r) => r < 0.75 ? c.fillRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8) : dot(c, x, y, r);
  // everything but a disc: the shaded side of a round thing
  const moon = (c, s, r, dx, dy) => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(dx + r, dy); c.arc(dx, dy, r, 0, TAU, true); };
  const turn = (v, a, b) => { const x = v[0] * Math.cos(a) + v[2] * Math.sin(a), z = -v[0] * Math.sin(a) + v[2] * Math.cos(a); return [x, v[1] * Math.cos(b) - z * Math.sin(b), v[1] * Math.sin(b) + z * Math.cos(b)]; };
  // land or sea, from a mask of two degrees to a cell
  const masks = new Map();
  function landOf(G) {
    if (!masks.has(G)) { const b = atob(G.b), m = new Uint8Array(G.w * G.h); for (let i = 0; i < m.length; i++) m[i] = b.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1; masks.set(G, (lon, lat) => m[Math.min(G.h - 1, Math.floor((90 - lat) / 180 * G.h)) * G.w + ((Math.floor((lon + 180) / 360 * G.w) % G.w) + G.w) % G.w]); }
    return masks.get(G);
  }

  // ---- coming into being
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), mixed = (a, b, u) => a + (b - a) * u;
  const stage = (g, a, b) => { const u = clamp01((g - a) / (b - a)); return u * u * (3 - 2 * u); };              // from a to b of the way, eased at both ends
  const nth = (g, i, n, soft = 2) => clamp01((g * (n - 1 + soft) - i) / soft);                                    // the i-th of n pieces, one after another
  const slow = (u) => 1 - Math.pow(1 - clamp01(u), 3);                                                           // fast at first, and then it settles
  const past = (u) => (u >= 1 ? 1 : u <= 0 ? 0 : 1 + 2.3 * Math.pow(u - 1, 3) + 1.3 * Math.pow(u - 1, 2));       // a little past the mark, and back to it
  const bounce = (x) => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + 0.75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + 0.9375 : n * (x -= 2.625 / d) * x + 0.984375; };
  // The plain ways of coming, for a thing that is not made of parts. Each moves the pen before the thing is drawn, and the caller puts it
  // back. Nothing is ever half transparent: ink is there or it is not
  const about = (c, s, x, y, kx, ky = kx) => { c.translate(x * s, y * s); c.scale(kx, ky); c.translate(-x * s, -y * s); };
  const comes = {
    bloom(c, s, g, spin = 0.6) { const k = past(g); c.rotate(-spin * (1 - slow(g))); c.scale(k, k); },
    drop(c, s, g, from = 0.8) { const k = past(clamp01(g / 0.22)); c.translate(0, -from * s * (1 - bounce(clamp01(g)))); c.scale(k, k); },
    nearer(c, s, g, dx, dy = 0, x = 0, y = 0.47) { const u = slow(g); c.translate(dx * s * (1 - u), dy * s * (1 - u)); about(c, s, x, y, Math.min(1, u * 1.04)); },
    swing(c, s, g, a, x, y) { const k = slow(g * 1.2); c.translate(x * s, y * s); c.rotate(a * (1 - past(g))); c.scale(k, k); c.translate(-x * s, -y * s); },
    sprout(c, s, g, x, y, a = -0.7) { const k = past(g); c.translate(x * s, y * s); c.rotate(a * (1 - slow(g))); c.scale(k, k); c.translate(-x * s, -y * s); },
    built(c, s, g, top, foot) { const y = mixed(foot, top, stage(g, 0, 1)); c.beginPath(); c.rect(-3 * s, y * s, 6 * s, (foot - y) * s); c.clip(); },
    opened(c, s, g) { c.scale(past(g), 0.86 + 0.14 * slow(g)); },
    // a planet turns, and its new face comes round the edge of it
    round(c, s, g) { const r = s * 0.53, u = stage(g, 0, 1), q = Math.cos(Math.PI * u) * r; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(q), r, 0, Math.PI / 2, -Math.PI / 2, q > 0); c.closePath(); c.clip(); },
  };
  // the part of a line between two fractions of its length
  function between(P, a, b) {
    let n = 0; const D = [0]; for (let i = 1; i < P.length; i++) D.push(n += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    a = clamp01(a) * n; b = clamp01(b) * n; const o = [], at = (d) => { let i = 1; while (i < P.length - 1 && D[i] < d) i++; const u = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [mixed(P[i - 1][0], P[i][0], u), mixed(P[i - 1][1], P[i][1], u)]; };
    if (b - a < 1e-6) return o; o.push(at(a)); for (let i = 0; i < P.length; i++) if (D[i] > a && D[i] < b) o.push(P[i]); o.push(at(b)); return o;
  }

  // ---- worked out once
  const cloud = once(() => { const r = seeded(4), o = []; let k = 0; while (o.length < 330 && k++ < 60000) { const q = r() * 8.6, p = q * q * (2 - q) * (2 - q) * Math.exp(-q); if (r() * 1.55 < p * (q < 2 ? 6.5 : 1)) o.push([q / 8.6, r() * TAU, r() < 0.5 ? 1 : -1, 0.6 + r() * 0.6]); } return o; });
  const stars = once(() => {
    const r = seeded(17), o = [], g = () => (r() + r() + r() - 1.5) / 1.5;
    for (let i = 0; i < 620; i++) { const u = Math.pow(r(), 0.62), q = 0.10 + 0.90 * u, th = Math.log(q / 0.10) * 1.95 + (i % 2) * Math.PI + g() * (0.62 - 0.22 * u); o.push([q * (1 + g() * 0.05), th, r() < 0.07 ? 1.5 : 0.7 + r() * 0.45]); }
    for (let i = 0; i < 230; i++) o.push([Math.pow(r(), 0.75) * 0.98, r() * TAU, 0.5 + r() * 0.25]);
    for (let i = 0; i < 170; i++) o.push([Math.abs(g()) * 0.17, r() * TAU, 0.85]);
    return o;
  });
  const oak = once(() => {
    const r = seeded(9), B = [], L = [];
    (function grow(x, y, a, l, d) { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, bend = (r() - 0.5) * l * 0.25; B.push([x, y, (x + x1) / 2 - Math.sin(a) * bend, (y + y1) / 2 + Math.cos(a) * bend, x1, y1, d]);
      if (d >= 6 || l < 0.03) { for (let i = 0; i < 5; i++) L.push([x1 + (r() - 0.5) * 0.1, y1 + (r() - 0.5) * 0.09, 0.5 + r() * 0.6]); return; }
      const n = d < 1 ? 3 : r() < 0.4 ? 3 : 2; for (let i = 0; i < n; i++) grow(x1, y1, a + (i / (n - 1) - 0.5) * 2 * (d < 1 ? 0.62 : 0.52) + (r() - 0.5) * 0.35, l * (0.66 + r() * 0.16), d + 1);
    })(0, 0.5, -Math.PI / 2, 0.27, 0);
    return { B, L };
  });
  const tracks = once(() => { // charged particles in a magnetic field: they lose speed, so they curl in
    const run = (x, y, a, k, grow, n) => { const P = [[x, y]]; for (let i = 0; i < n; i++) { a += k * 0.012; k *= grow; x += Math.cos(a) * 0.012; y += Math.sin(a) * 0.012; P.push([x, y]); } return P; };
    return [[1.15, run(-0.64, 0.17, -0.10, 0.05, 1, 28)], [1, run(-0.305, 0.13, -0.58, 0.14, 1, 76)], [1, run(-0.305, 0.13, 0.36, -0.22, 1, 74)], [0.85, run(-0.305, 0.13, -0.98, 5.6, 1.0112, 176)], [0.85, run(-0.305, 0.13, 0.86, -6.6, 1.0126, 150)], [0.8, run(-0.305, 0.13, -1.75, -1.4, 1.004, 46)], [0.75, run(0.17, 0.02, -0.02, -1.2, 1.012, 42)], [0.75, run(0.17, 0.02, 0.16, 1.5, 1.012, 40)]];
  });
  const ico = once(() => { const f = (1 + Math.sqrt(5)) / 2, V = []; for (const a of [-1, 1]) for (const b of [-f, f]) V.push([0, a, b], [a, b, 0], [b, 0, a]); const E = [], n = Math.hypot(1, f), F = []; const near = (i, j) => Math.abs(Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]) - 2) < 1e-6; for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) if (near(i, j)) { E.push([i, j]); for (let k = 0; k < j; k++) if (near(i, k) && near(j, k)) F.push([i, j, k]); } return { V: V.map((v) => v.map((q) => q / n)), E, F }; });
  const spray = once(() => { const r = seeded(31), o = []; for (let i = 0; i < 900; i++) { const a = r() * TAU, q = 0.30 + 0.27 * Math.pow(r(), 0.8); o.push([Math.cos(a) * q * 1.02, Math.sin(a) * q * 1.08 + 0.02, 0.5 + r() * 0.8]); } return o; });
  const spiral = once(() => { const n = 23 * 23, isP = (k) => { if (k < 2) return false; for (let d = 2; d * d <= k; d++) if (k % d === 0) return false; return true; }, o = []; let x = 0, y = 0, dx = 1, dy = 0, run = 1, left = 1, turns = 0; for (let k = 1; k <= n; k++) { o.push([x, y, isP(k)]); x += dx; y += dy; if (--left === 0) { [dx, dy] = [dy, -dx]; if (++turns % 2 === 0) run++; left = run; } } return o; });
  const storm = once(() => { let x = 0.6, y = 1, z = 22; const o = [], h = 0.006; for (let i = 0; i < 3600; i++) { const dx = 10 * (y - x), dy = x * (28 - z) - y, dz = x * y - 8 / 3 * z; x += dx * h; y += dy * h; z += dz * h; if (i > 300) o.push([x / 46 + y / 260, 0.53 - z / 48]); } return o; });
  const pits = [[-0.20, -0.16, 0.13], [0.16, 0.12, 0.10], [0.10, -0.26, 0.07], [-0.12, 0.22, 0.09], [0.29, -0.09, 0.06], [-0.34, 0.08, 0.055], [-0.02, -0.02, 0.05], [0.02, 0.37, 0.05], [0.30, 0.25, 0.05]];

  return {
    // ================= simple things, from the smallest to the largest
    particle(c, s, t, K, g = 1) { // two particles meet, and what comes of it curls in a magnetic field. At rest it happens again every few seconds
      const w = weight(s), k = 0.98 * s, every = 6.2, n = Math.floor(t / every), q = t - n * every, T = tracks(), on = [[0, 0.3], [0.3, 0.8], [0.3, 0.8], [0.3, 1], [0.3, 1], [0.3, 0.7], [0.6, 1], [0.6, 1]];
      const event = (n, g, a) => {
        c.save(); c.globalAlpha *= a; if (n % 2) { c.translate(0, 0.26 * k); c.scale(1, -1); } c.lineCap = "round"; c.lineJoin = "round";
        T.forEach(([u, P], i) => { const m = Math.ceil(P.length * clamp01((g - on[i][0]) / (on[i][1] - on[i][0]))); if (m > 1) line(c, w * u, K.ink, () => poly(c, pts(m < P.length ? P.slice(0, m) : P, k), false)); });
        if (g > 0.28) { c.fillStyle = K.ink; dot(c, -0.305 * k, 0.13 * k, w * 1.5); } c.restore();
      };
      // the last one is still fading as the next begins, so that the place is never empty
      if (g >= 1 && n > 0 && q < 1.3) { if (q < 0.9) event(n - 1, 1, 1 - q / 0.9); event(n, clamp01((q - 0.15) / 1.15), 1); } else event(n, g, 1);
    },
    atom(c, s, t, K, g = 1) { // the cloud of an electron, closing in on its nucleus
      c.fillStyle = K.ink; const k = Math.max(0.5, s / 74), e = slow(g), R = s * 0.56 * (1 + 0.8 * (1 - e)), P = cloud(), n = P.length * g; let i = 0, j = 0;
      for (const [q, a, d, r] of P) { if (++j > n) break; if (s < 64 && i++ % 5 > 2 && q > 0.24) continue; const an = a + d * (t * 0.13 + (e - 1) * 1.6) / (0.3 + q); speck(c, Math.cos(an) * q * R, Math.sin(an) * q * R, r * k * (0.86 + 0.24 * Math.sin(t * 2.4 + j * 1.7))); }
      dot(c, 0, 0, Math.max(1.3, s * 0.035) * past(clamp01(g * 2.5)));
    },
    molecule(c, s, t, K, g = 1) { // caffeine, one atom after another
      const w = weight(s), k = s * 0.24, A = [["C", 0, 1], ["C", 0.866, 0.5], ["C", 0.866, -0.5], ["N", 0, -1], ["C", -0.866, -0.5], ["N", -0.866, 0.5], ["O", 0, 2.02], ["O", -1.75, -1.0], ["C", -1.75, 1.0], ["C", 0, -2.02], ["N", 1.817, 0.809], ["C", 2.405, 0], ["N", 1.817, -0.809], ["C", 2.13, 1.77]], B = [[0, 1], [1, 2, 1], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6, 1], [4, 7, 1], [5, 8], [3, 9], [1, 10], [10, 11], [11, 12, 1], [12, 2], [10, 13]];
      c.save(); c.rotate(-0.24 + 0.06 * Math.sin(t * 0.6) - 0.8 * (1 - slow(g))); const u = (i) => past(nth(g, i, A.length, 5)), p = (i) => [(A[i][1] - 0.33 + 0.045 * Math.sin(t * 2.3 + i * 1.9)) * k, (-A[i][2] + 0.045 * Math.cos(t * 2 + i * 2.7)) * k]; c.lineCap = "round";
      for (const [i, j, two] of B) { const m = Math.min(1, u(i), u(j)); if (m <= 0) continue; const a = p(i), e = p(j), b = [mixed(a[0], e[0], m), mixed(a[1], e[1], m)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * k * 0.10, ny = -(b[0] - a[0]) / l * k * 0.10; line(c, w * 0.95, K.ink, () => { for (const d of two ? [-1, 1] : [0]) { c.moveTo(a[0] + nx * d, a[1] + ny * d); c.lineTo(b[0] + nx * d, b[1] + ny * d); } }); }
      A.forEach(([e], i) => { const [x, y] = p(i), r = k * (e === "C" ? 0.34 : 0.37) * u(i), ball = () => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }; if (r <= 0) return; if (e === "C") { c.fillStyle = K.ink; c.beginPath(); ball(); c.fill(); c.fillStyle = K.paper; c.beginPath(); c.arc(x - r * 0.32, y - r * 0.34, r * 0.24, 0, TAU); c.fill(); } else { body(c, r, K, e === "O" ? K.tone.warm : K.tone.matter, ball, [0, 0]); line(c, w * 0.95, K.ink, ball); } });
      c.restore();
    },
    snowflake(c, s, t, K, g = 1) { // its arms grow outward, and branch as they go
      const w = weight(s), e = slow(g); c.save(); c.rotate(t * 0.08 - 0.9 * (1 - e)); c.lineCap = "round";
      for (let k = 0; k < 6; k++) { c.save(); c.rotate(k * TAU / 6); line(c, w, K.ink, () => { c.moveTo(0, 0); c.lineTo(0, -s * 0.5 * e); });
        line(c, w * 0.72, K.ink, () => { for (const [u, l0] of [[0.17, 0.07], [0.27, 0.125], [0.36, 0.1], [0.43, 0.055]]) { const l = l0 * stage(g, u * 1.5, u * 1.5 + 0.35); if (l > 0) for (const d of [-1, 1]) { c.moveTo(0, -s * u); c.lineTo(d * s * l * 0.866, -s * (u + l * 0.5)); } } if (g > 0.3) { c.moveTo(-s * 0.052, -s * 0.09); c.lineTo(0, -s * 0.12); c.lineTo(s * 0.052, -s * 0.09); } }); c.restore(); }
      c.restore();
    },
    stone(c, s, t, K, g = 1) { if (g < 1) comes.drop(c, s, g);
      const w = weight(s), O = pts([[-0.60, 0.33], [-0.655, 0.06], [-0.44, -0.23], [-0.10, -0.37], [0.27, -0.33], [0.53, -0.10], [0.665, 0.17], [0.55, 0.36], [0.06, 0.405], [-0.38, 0.39]], s), [a, b, d, e] = pts([[-0.20, -0.11], [0.21, -0.13], [0.15, 0.16], [-0.30, 0.15]], s), out = () => poly(c, O); c.lineJoin = "round"; c.lineCap = "round";
      body(c, s, K, K.tone.matter, out);
      c.save(); c.beginPath(); out(); c.clip();
      hatch(c, s, () => poly(c, [b, O[5], O[6], O[7], d]), 1.05, s * 0.040, w * 0.6, K.ink, 0.9);
      hatch(c, s, () => poly(c, [e, d, O[7], O[8], O[9], O[0]]), 0.10, s * 0.044, w * 0.55, K.ink, 0.75);
      hatch(c, s, () => poly(c, [a, b, d, e]), -0.95, s * 0.075, w * 0.45, K.ink, 0.55);
      hatch(c, s, () => poly(c, [O[4], O[5], b]), 1.05, s * 0.062, w * 0.5, K.ink, 0.7);
      line(c, w * 0.75, K.ink, () => { poly(c, [O[2], a, b, O[4]], false); poly(c, [O[3], a, e, O[0]], false); poly(c, [b, d, e], false); poly(c, [b, O[5]], false); poly(c, [d, O[7]], false); poly(c, [O[1], e], false); });
      c.restore(); line(c, w * 1.2, K.ink, out);
    },
    person(c, s, t, K, u = 1) { // walking, seen from the side
      if (u < 1) comes.nearer(c, s, u, -0.7); const g = Math.sin(t * 3.3), limb = (x, y, a, l, r0, r1) => { const X = x + Math.sin(a) * l, Y = y + Math.cos(a) * l, nx = Math.cos(a), ny = -Math.sin(a); c.beginPath(); c.moveTo(x + nx * r0, y + ny * r0); c.lineTo(X + nx * r1, Y + ny * r1); c.arc(X, Y, r1, -a, -a + Math.PI); c.lineTo(x - nx * r0, y - ny * r0); c.arc(x, y, r0, -a + Math.PI, -a + TAU); c.fill(); return [X, Y]; };
      c.save(); c.scale(s, s); c.fillStyle = K.person || K.ink; const hip = [0, 0.005];
      const leg = (a, k, foot) => { const q = limb(hip[0], hip[1], a, 0.225, 0.047, 0.031), f = limb(q[0], q[1], a - k, 0.225, 0.031, 0.016); limb(f[0], f[1], Math.PI / 2 + foot, 0.062, 0.017, 0.010); };
      const arm = (a, k) => { const q = limb(0.004, -0.292, a, 0.145, 0.024, 0.017), f = limb(q[0], q[1], a + k, 0.135, 0.017, 0.011); dot(c, f[0], f[1], 0.014); };
      arm(-0.36 * g - 0.02, 0.22); leg(0.40 * g, 0.10 + 0.28 * Math.max(0, -g), 0.10 * g); leg(-0.40 * g, 0.10 + 0.28 * Math.max(0, g), -0.10 * g);
      c.beginPath(); flow(c, [[-0.030, -0.350], [0.020, -0.352], [0.050, -0.300], [0.062, -0.225], [0.046, -0.130], [0.048, -0.040], [0.046, 0.028], [0, 0.046], [-0.050, 0.030], [-0.058, -0.030], [-0.040, -0.130], [-0.054, -0.225], [-0.056, -0.300]], true); c.fill();
      limb(0.002, -0.335, Math.PI - 0.12, 0.05, 0.024, 0.021); c.beginPath(); c.ellipse(0.014, -0.432, 0.047, 0.060, 0.16, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0.055, -0.440); c.lineTo(0.070, -0.420); c.lineTo(0.052, -0.408); c.fill(); arm(0.36 * g + 0.02, 0.26); c.restore();
    },
    earth(c, s, t, K, g = 1, G = K.geo) { if (g < 1) comes.round(c, s, g);
      const r = s * 0.5, w = weight(s), l0 = 0.12 - t * 0.09, b0 = 0.36, sb = Math.sin(b0), cb = Math.cos(b0), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }, on = landOf(G.mask);
      body(c, s, K, K.tone.sea, disc, [0.05, 0.04]);
      const at = (lon, lat) => { const l = lon * Math.PI / 180 - l0, b = lat * Math.PI / 180, x = Math.cos(b) * Math.sin(l), y0 = Math.sin(b), z0 = Math.cos(b) * Math.cos(l); return [x * r, -(y0 * cb - z0 * sb) * r, y0 * sb + z0 * cb]; };
      const land = (x, y) => { const X = x / r, Y = -y / r, q = 1 - X * X - Y * Y; if (q <= 0) return 0; const z = Math.sqrt(q), y0 = Y * cb + z * sb, z0 = z * cb - Y * sb; return on((Math.atan2(X, z0) + l0) * 180 / Math.PI, Math.asin(y0) * 180 / Math.PI); };
      const gap = Math.max(1.8, s * 0.034), ca = Math.cos(-0.5), sa = Math.sin(-0.5), st = Math.max(0.9, s * 0.014);
      c.lineCap = "butt"; line(c, w * 0.62, K.ink, () => { for (let v = -r; v < r; v += gap) { let pen = false; for (let u = -r; u <= r; u += st) { const x = u * ca - v * sa, y = u * sa + v * ca, l = land(x, y); if (l && !pen) { c.moveTo(x, y); pen = true; } else if (!l && pen) { c.lineTo(x, y); pen = false; } } } });
      c.lineJoin = "round"; line(c, w * 0.72, K.ink, () => { for (const L of G.land) { const n = L.length; let pen = false; for (let i = 0; i <= n; i += 2) { const p = at(L[i % n], L[(i + 1) % n]); if (p[2] > 0.03) { pen ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); pen = true; } else pen = false; } } });
      c.save(); c.beginPath(); disc(); c.clip(); hatch(c, s, () => moon(c, s, r * 1.10, -r * 0.30, -r * 0.24), 0.62, s * 0.032, w * 0.55, K.ink, 0.75); c.restore(); line(c, w * 1.15, K.ink, disc);
    },
    sun(c, s, t, K, g = 1) { // it lights, and then it shines
      if (g < 0.04) return; const r = s * 0.235 * past(stage(g, 0, 0.6)), far = stage(g, 0.35, 1), w = weight(s), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; c.lineCap = "round";
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU + t * 0.03, long = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.70 : 0.42, l = (0.07 + 0.17 * long) * (1 + 0.13 * Math.sin(t * 1.7 + i * 2.4)) * far; if (l > 0) line(c, w * (i % 4 === 0 ? 0.95 : 0.6), K.ink, () => { c.moveTo(Math.cos(a) * r * 1.20, Math.sin(a) * r * 1.20); c.lineTo(Math.cos(a) * (r * 1.20 + l * s), Math.sin(a) * (r * 1.20 + l * s)); }); }
      body(c, s, K, K.tone.warm, disc); c.save(); c.beginPath(); disc(); c.clip(); hatch(c, s, () => moon(c, s, r, -r * 0.22, -r * 0.22), 0.7, s * 0.034, w * 0.55, K.ink, 0.7); c.restore(); line(c, w * 1.1, K.ink, disc);
    },
    galaxy(c, s, t, K, g = 1) { // it winds itself out from the middle
      c.save(); c.rotate(-0.40); c.fillStyle = K.ink; const k = Math.max(0.42, s / 104), e = slow(g), sp = t * 0.10 - 2.6 * (1 - e), R = s * 0.68 * (0.1 + 0.9 * e), n = stars().length * clamp01(g * 1.25); let i = 0, j = 0;
      for (const [q, th, r] of stars()) { if (++j > n) break; if (s < 72 && i++ % 5 > 2 && r < 1.4) continue; const a = th - sp; speck(c, Math.cos(a) * q * R, Math.sin(a) * q * R * 0.44, r * k); }
      { const m = past(clamp01(g * 2)); c.beginPath(); c.ellipse(0, 0, s * 0.062 * m, s * 0.040 * m, 0, 0, TAU); c.fill(); } c.restore();
    },

    // ================= living things
    dna(c, s, t, K, g = 1) { // it is written from one end to the other
      const w = weight(s), A = s * 0.15, n = 72, tw = 1.55, ph = t * 0.7; c.save(); c.rotate(0.42); c.lineCap = "round";
      const at = (i, o) => { const u = i / n, a = u * TAU * tw + ph + o; return [Math.sin(a) * A, (u - 0.5) * s * 1.06, Math.cos(a)]; };
      line(c, w * 0.7, K.ink, () => { for (let i = 3; i < n * g; i += 5) { const a = at(i, 0), b = at(i, 2.5); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } });
      const strand = (front, o) => { for (let i = 0; i < n * g; i++) { const a = at(i, o), b = at(i + 1, o); if ((a[2] + b[2] > 0) === front) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } } };
      for (const o of [0, 2.5]) line(c, w * 0.95, K.ink, () => strand(false, o)); for (const o of [0, 2.5]) { c.lineCap = "butt"; line(c, w * 3.8, K.paper, () => strand(true, o)); c.lineCap = "round"; line(c, w * 1.7, K.ink, () => strand(true, o)); }
      c.restore();
    },
    cell(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 0.5);
      const w = weight(s), n = 12, rim = (g) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = 1 + 0.05 * Math.sin(a * 3 + t * 0.8) + 0.03 * Math.sin(a * 5 - t * 0.6); P.push([Math.cos(a) * s * 0.58 * q * g, Math.sin(a) * s * 0.47 * q * g]); } return P; }, R = rim(1), out = () => flow(c, R, true);
      body(c, s, K, K.tone.life, out); line(c, w * 1.15, K.ink, out); const I = rim(0.92); line(c, w * 0.5, K.ink, () => flow(c, I, true));
      const nx = -0.10 * s, ny = 0.01 * s, nr = 0.19 * s, nuc = () => { c.moveTo(nx + nr, ny); c.ellipse(nx, ny, nr, nr * 0.92, 0, 0, TAU); }; c.fillStyle = K.paper; c.beginPath(); nuc(); c.fill(); hatch(c, s, nuc, 0.7, s * 0.042, w * 0.55, K.ink, 0.7); line(c, w * 0.9, K.ink, nuc); c.fillStyle = K.ink; dot(c, nx + nr * 0.2, ny - nr * 0.15, nr * 0.32);
      for (const [r0, a0, a1] of [[1.28, -0.9, 0.9], [1.5, -0.7, 0.75], [1.72, -0.45, 0.6]]) line(c, w * 0.6, K.ink, () => c.ellipse(nx, ny, nr * r0, nr * r0 * 0.92, 0, a0, a1));
      for (const [x, y, a] of [[0.36, -0.16, 0.5], [0.33, 0.21, -0.5], [-0.30, -0.27, -0.45], [-0.12, 0.33, 0.15]]) { c.save(); c.translate(x * s, y * s); c.rotate(a + 0.1 * Math.sin(t + x * 9)); line(c, w * 0.7, K.ink, () => c.ellipse(0, 0, s * 0.078, s * 0.036, 0, 0, TAU)); if (s > 44) line(c, w * 0.5, K.ink, () => { for (let i = -2; i <= 2; i++) { c.moveTo(i * s * 0.024, -s * 0.026); c.lineTo(i * s * 0.024, s * 0.018); } }); c.restore(); }
      for (const [x, y] of [[0.12, 0.34], [0.45, 0.03], [-0.42, 0.10], [0.06, -0.37]]) line(c, w * 0.55, K.ink, () => c.arc(x * s, y * s, s * 0.022, 0, TAU));
    },
    ant(c, s, t, K, u = 1) {
      const w = weight(s); c.save(); c.rotate(0.5); if (u < 1) comes.nearer(c, s, u, 0, 0.9, 0, 0); c.lineCap = "round"; c.lineJoin = "round"; const g = (i) => 0.035 * Math.sin(t * 6 + i * 2.1);
      line(c, w * 0.85, K.ink, () => { for (const d of [-1, 1]) { for (const [i, y, kx, ky, fx, fy] of [[0, -0.07, 0.17, -0.20, 0.31, -0.33], [1, -0.02, 0.21, 0.00, 0.37, 0.03], [2, 0.03, 0.17, 0.14, 0.31, 0.36]]) { c.moveTo(d * 0.03 * s, y * s); c.lineTo(d * kx * s, (ky + g(i + d)) * s); c.lineTo(d * fx * s, (fy + g(i + d) * 1.4) * s); } c.moveTo(d * 0.03 * s, -0.27 * s); c.lineTo(d * 0.10 * s, -0.37 * s); c.lineTo(d * (0.15 + g(d) * 0.4) * s, -0.47 * s); } });
      c.fillStyle = K.ink; for (const [y, rx, ry] of [[-0.215, 0.072, 0.082], [-0.04, 0.048, 0.105], [0.215, 0.092, 0.145]]) { c.beginPath(); c.ellipse(0, y * s, rx * s, ry * s, 0, 0, TAU); c.fill(); }
      line(c, w * 0.6, K.paper, () => { for (const y of [0.13, 0.19, 0.25]) { c.moveTo(0.08 * s, y * s + 0.012 * s); c.ellipse(0, y * s, 0.082 * s, 0.03 * s, 0, 0.3, Math.PI - 0.3); } }); c.restore();
    },
    leaf(c, s, t, K, g = 1) {
      const w = weight(s), N = 26; c.save(); if (g < 1) comes.sprout(c, s, g, -0.40, 0.52); c.rotate(0.05 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 2.3)); const mid = (u) => [(-0.30 + 0.62 * u + 0.10 * Math.sin(u * Math.PI)) * s, (0.40 - 0.88 * u) * s];
      const half = (d) => { const P = []; for (let i = 0; i <= N; i++) { const u = i / N, p = mid(u), q = mid(Math.min(1, u + 0.01)), r = mid(Math.max(0, u - 0.01)), l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, wd = 0.275 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.86) * s; P.push([p[0] + d * (q[1] - r[1]) / l * wd, p[1] - d * (q[0] - r[0]) / l * wd]); } return P; };
      const A = half(1), B = half(-1), M = []; for (let i = 0; i <= N; i++) M.push(mid(i / N)); const out = () => poly(c, [...A, ...B.slice().reverse()]); body(c, s, K, K.tone.life, out);
      const vein = (d, u) => { const i = Math.round(u * N), j = Math.min(N, i + Math.round(N * 0.17)), a = M[i], b = (d > 0 ? A : B)[j]; c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + b[0]) / 2 + (M[j][0] - a[0]) * 0.10, (a[1] + b[1]) / 2 + (M[j][1] - a[1]) * 0.02, b[0], b[1]); };
      const fine = s > 90 ? 46 : 24; c.save(); c.globalAlpha *= 0.85; line(c, w * 0.45, K.ink, () => { for (let i = 1; i < fine; i++) vein(-1, 0.03 + 0.80 * i / fine); }); c.restore(); line(c, w * 0.72, K.ink, () => { for (let i = 0; i < 7; i++) for (const d of [1, -1]) vein(d, 0.07 + i * 0.112); });
      c.lineJoin = "round"; c.lineCap = "round"; line(c, w * 1.05, K.ink, out); const st = mid(0); line(c, w * 1.3, K.ink, () => poly(c, [[st[0] - 0.10 * s, st[1] + 0.12 * s], st, ...M], false)); c.restore();
    },
    tree(c, s, t, K, g = 1) { // branch by branch, and then the leaves
      const { B, L } = oak(), w = weight(s), tall = g < 1 ? g * 9.5 : 99, leaves = L.length * stage(g, 0.62, 1), sway = (x, y) => [x * s * 0.94 + (0.5 - y) * s * (0.013 * Math.sin(t * 0.8 + y * 3) + 0.005 * Math.sin(t * 2.1 + x * 5)), y * s]; c.lineCap = "round";
      c.save(); const crown = 0.6 + 0.4 * stage(g, 0.4, 1); c.scale(crown, crown); c.fillStyle = K.tone.life; c.beginPath(); flow(c, pts([[-0.46, -0.03], [-0.44, -0.24], [-0.22, -0.42], [0.06, -0.48], [0.34, -0.36], [0.52, -0.12], [0.50, 0.08], [0.20, 0.02], [-0.10, 0.04], [-0.30, 0.08]], s * 1.02), true); if (g > 0.4) c.fill(); c.restore();
      for (const [x, y, mx, my, x1, y1, d] of B) { const u = clamp01(tall - d); if (u <= 0) continue; const a = sway(x, y), e = sway(x1, y1), n = sway(mx, my), b = u < 1 ? [mixed(a[0], e[0], u), mixed(a[1], e[1], u)] : e, m = u < 1 ? [mixed(a[0], n[0], u), mixed(a[1], n[1], u)] : n; line(c, w * Math.max(0.42, 3.0 * Math.pow(0.63, d)) * (g < 1 ? 0.5 + 0.5 * stage(g, 0, 0.8) : 1), K.ink, () => { c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); }); }
      c.fillStyle = K.ink; let i = 0; for (const [x, y, r] of L) { if (++i > leaves) break; const p = sway(x, y); speck(c, p[0], p[1], r * Math.max(0.48, s / 85) * 0.72); }
    },

    // ================= minds, and what they make
    brain(c, s, t, K, g = 1) { // it folds in on itself. At rest something is always running along one of the folds
      if (g < 1) comes.bloom(c, s, g, 0);
      const k = s / 80, w = weight(s), G = K.geo.brain, ink = K.mind || K.ink, at = (L) => pairs(L).map(([x, y]) => [(x - 50) * k, (y - 42) * k]); c.lineJoin = "round"; c.lineCap = "round";
      const stem = at([58, 60, 61, 70, 66, 82, 74, 82, 73, 72, 74, 62]), cb = () => { c.moveTo(45 * k, 20 * k); c.ellipse(31 * k, 20.5 * k, 14 * k, 9.4 * k, -0.18, 0, TAU); }, out = at(G.outline), rim = () => poly(c, out);
      body(c, s, K, K.tone.mind, () => flow(c, stem, true)); hatch(c, s, () => flow(c, stem, true), 1.3, s * 0.036, w * 0.55, ink, 0.7); line(c, w, ink, () => flow(c, stem));
      body(c, s, K, K.tone.mind, cb); hatch(c, s, cb, -0.12, s * 0.030, w * 0.55, ink, 0.9); line(c, w, ink, cb);
      body(c, s, K, K.tone.mind, rim, [0.03, 0.035]); G.folds.forEach((L, i) => { if (i < G.folds.length * stage(g, 0.3, 1)) line(c, w * 0.82, ink, () => flow(c, at(L))); }); if (g >= 1) for (let i = 0; i < 4; i++) { const p = t * 0.62 + i * 0.27, n = Math.floor(p), u = p - n, L = between(at(G.folds[(n * 11 + i * 17) % G.folds.length]), u * 1.6 - 0.6, u * 1.6); if (L.length > 1) line(c, w * 1.9, ink, () => poly(c, L, false)); } line(c, w * 1.3, ink, () => flow(c, at(G.sylvian))); line(c, w, ink, () => flow(c, at(G.central))); line(c, w * 1.25, ink, rim);
    },
    book(c, s, t, K, g = 1) { // it opens, and now and then a page is turned
      if (g < 1) comes.opened(c, s, g); const w = weight(s), k = s * 1.22, ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round";
      const page = (d, o = 0) => { c.moveTo(0, -0.215 * k); c.bezierCurveTo(d * 0.10 * k, -0.315 * k, d * 0.30 * k, -0.300 * k, d * 0.50 * k, -0.235 * k); c.lineTo(d * 0.50 * k, (0.205 + o) * k); c.bezierCurveTo(d * 0.30 * k, (0.140 + o) * k, d * 0.10 * k, (0.125 + o) * k, 0, (0.225 + o) * k); };
      for (const o of [0.075, 0.05, 0.025, 0]) for (const d of [-1, 1]) { body(c, s, K, o ? null : K.tone.mind, () => page(d, o)); line(c, w * (o === 0.075 ? 1.15 : o ? 0.5 : 0.95), ink, () => page(d, o)); }
      const y = (u, v) => { const top = -0.215 - 0.090 * Math.sin(Math.pow(u, 0.7) * Math.PI) - 0.02 * u, bot = 0.225 - 0.085 * Math.sin(Math.pow(u, 0.75) * Math.PI) - 0.02 * u; return (top + (bot - top) * v) * k; }, rows = s < 60 ? 6 : 9;
      line(c, w * 0.62, ink, () => { for (const d of [-1, 1]) for (let i = 0; i < rows; i++) { const v = (i + 1) / (rows + 1), first = d < 0 && i < rows * 0.42, u0 = d < 0 ? (first ? 0.14 : 0.14) : 0.14, u1 = d < 0 ? (first ? 0.44 : 0.88) : (i === rows - 1 ? 0.5 : 0.88); for (let j = 0; j <= 8; j++) { const u = u0 + (u1 - u0) * j / 8; j ? c.lineTo(d * u * 0.5 * k, y(u, v)) : c.moveTo(d * u * 0.5 * k, y(u, v)); } } });
      c.save(); c.fillStyle = ink; c.font = `${0.26 * k}px "TS Display", "TS Roman", serif`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText("A", -0.345 * k, y(0.69, 0.47)); c.restore();
      hatch(c, s, () => { c.moveTo(0, -0.215 * k); c.bezierCurveTo(0.03 * k, -0.25 * k, 0.05 * k, -0.265 * k, 0.075 * k, -0.27 * k); c.lineTo(0.075 * k, 0.155 * k); c.bezierCurveTo(0.05 * k, 0.17 * k, 0.03 * k, 0.19 * k, 0, 0.225 * k); c.closePath(); }, 1.2, s * 0.045, w * 0.5, ink, 0.55); line(c, w, ink, () => { c.moveTo(0, -0.215 * k); c.lineTo(0, 0.225 * k); });
      const turn = (t % 7.5) / 1.4; if (g >= 1 && t > 7 && turn < 1) {
        const a = stage(turn, 0, 1) * Math.PI, x = Math.cos(a), up = Math.sin(a), d = x < 0 ? -1 : 1, leafy = () => { c.moveTo(0, -0.215 * k); c.bezierCurveTo(x * 0.10 * k, (-0.315 - 0.03 * up) * k, x * 0.32 * k, (-0.300 - 0.10 * up) * k, x * 0.50 * k, (-0.235 - 0.13 * up) * k); c.lineTo(x * 0.50 * k, (0.205 - 0.13 * up) * k); c.bezierCurveTo(x * 0.32 * k, (0.140 - 0.10 * up) * k, x * 0.10 * k, (0.125 - 0.03 * up) * k, 0, 0.225 * k); c.closePath(); };
        body(c, s, K, K.tone.mind, leafy, [0, 0]); const at = (u, v) => [x * u * 0.5 * k, y(u, v) - 0.13 * up * Math.pow(u, 1.3) * k];
        line(c, w * 0.62, ink, () => { for (let i = 0; i < rows; i++) { const v = (i + 1) / (rows + 1), u1 = d < 0 ? (i < rows * 0.42 ? 0.44 : 0.88) : i === rows - 1 ? 0.5 : 0.88; for (let j = 0; j <= 8; j++) { const q = at(0.14 + (u1 - 0.14) * j / 8, v); j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } } });
        if (d < 0) { const q = at(0.69, 0.47); c.save(); c.translate(q[0], q[1]); c.scale(-x, 1); c.fillStyle = ink; c.font = `${0.26 * k}px "TS Display", "TS Roman", serif`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText("A", 0, 0); c.restore(); }
        line(c, w * 0.95, ink, leafy);
      }
    },
    violin(c, s, t, K, g = 1) {
      const w = weight(s), k = s * 1.16, ink = K.mind || K.ink; c.save(); if (g < 1) comes.swing(c, s, g, -1.1, 0.24, -0.42); c.rotate(0.52 + 0.022 * Math.sin(t * 1.1)); c.lineJoin = "round"; c.lineCap = "round";
      const side = [[0, -0.052], [0.052, -0.066], [0.118, -0.050], [0.153, 0.000], [0.150, 0.062], [0.118, 0.108], [0.140, 0.138], [0.100, 0.165], [0.089, 0.210], [0.103, 0.250], [0.152, 0.272], [0.178, 0.318], [0.188, 0.375], [0.160, 0.440], [0.090, 0.480], [0, 0.488]], P = pts(mirror(side).slice(1, -1), k), out = () => flow(c, [[0, -0.052 * k], ...P.slice(0, 14), [0, 0.488 * k], ...P.slice(16)], true);
      body(c, s, K, K.tone.mind, out); c.save(); c.beginPath(); out(); c.clip(); hatch(c, s, () => { c.moveTo(0.02 * k, 0.5 * k); c.lineTo(0.3 * k, 0.5 * k); c.lineTo(0.3 * k, -0.1 * k); c.lineTo(0.10 * k, -0.06 * k); c.lineTo(0.05 * k, 0.21 * k); c.lineTo(0.11 * k, 0.33 * k); c.closePath(); }, 0.55, s * 0.034, w * 0.5, ink, 0.7); c.restore(); line(c, w * 1.1, ink, out);
      c.fillStyle = ink; c.beginPath(); poly(c, pts([[-0.017, -0.37], [0.017, -0.37], [0.026, 0.115], [-0.026, 0.115]], k)); c.fill(); c.beginPath(); poly(c, pts([[-0.022, 0.300], [0.022, 0.300], [0.036, 0.425], [-0.036, 0.425]], k)); c.fill();
      line(c, w * 0.9, ink, () => { c.moveTo(-0.017 * k, -0.37 * k); c.lineTo(-0.014 * k, -0.44 * k); c.moveTo(0.017 * k, -0.37 * k); c.lineTo(0.014 * k, -0.44 * k); for (let i = 0; i <= 26; i++) { const a = i / 26 * 8.4 - 1.2, q = (0.032 - 0.026 * i / 26) * k; i ? c.lineTo(Math.cos(a) * q, -0.462 * k + Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, -0.462 * k + Math.sin(a) * q); } for (const [y, d] of [[-0.392, -1], [-0.402, 1], [-0.418, -1], [-0.428, 1]]) { c.moveTo(0, y * k); c.lineTo(d * 0.055 * k, (y - 0.006) * k); } });
      line(c, w * 0.42, ink, () => { for (const d of [-1.5, -0.5, 0.5, 1.5]) { c.moveTo(d * 0.012 * k, 0.115 * k); c.lineTo(d * 0.018 * k, 0.232 * k); c.lineTo(d * 0.012 * k, 0.300 * k); } }); line(c, w * 1.2, ink, () => { c.moveTo(-0.046 * k, 0.232 * k); c.lineTo(0.046 * k, 0.232 * k); });
      line(c, w * 0.9, ink, () => { for (const d of [-1, 1]) { c.moveTo(d * 0.058 * k, 0.180 * k); c.bezierCurveTo(d * 0.034 * k, 0.176 * k, d * 0.090 * k, 0.272 * k, d * 0.062 * k, 0.272 * k); } }); c.restore();
    },
    phone(c, s, t, K, g = 1) { // it comes up into the hand, and lights
      if (g < 1) comes.nearer(c, s, g, 0, 0.3);
      const h = s, b = s * 0.49, r = s * 0.082, m = s * 0.024, box = (x, y, W, H, q) => { c.moveTo(x + q, y); c.arcTo(x + W, y, x + W, y + H, q); c.arcTo(x + W, y + H, x, y + H, q); c.arcTo(x, y + H, x, y, q); c.arcTo(x, y, x + W, y, q); c.closePath(); };
      c.fillStyle = K.mind || K.ink; c.beginPath(); box(-b / 2, -h / 2, b, h, r); c.fill(); c.fillStyle = K.paper; c.beginPath(); box(-b / 2 + m, -h / 2 + m, b - 2 * m, h - 2 * m, r - m); c.fill();
      if (K.screen && g > 0.45) { c.save(); c.clip(); c.globalAlpha *= stage(g, 0.45, 0.9); K.screen(c, -b / 2 + m, -h / 2 + m, b - 2 * m, h - 2 * m, t); c.restore(); }
      c.fillStyle = K.mind || K.ink; c.beginPath(); box(-s * 0.055, -h / 2 + m * 2.1, s * 0.11, s * 0.026, s * 0.013); c.fill();
    },
    temple(c, s, t, K, g = 1) { // from the ground up
      if (g < 1) comes.built(c, s, g, -0.5, 0.52);
      const w = weight(s), ink = K.mind || K.ink, q = (x, y, W, H) => c.rect(x * s, y * s, W * s, H * s); c.lineJoin = "miter"; const n = 6, x0 = -0.50, step = 1.0 / (n - 1) * 0.90, cw = 0.088;
      const ped = () => poly(c, pts([[-0.62, -0.18], [0, -0.45], [0.62, -0.18]], s)), all = () => { q(-0.64, 0.36, 1.28, 0.055); q(-0.68, 0.415, 1.36, 0.06); q(-0.60, 0.305, 1.20, 0.055); q(-0.60, -0.18, 1.20, 0.10); for (let i = 0; i < n; i++) q(x0 + i * step + 0.05 - cw / 2, -0.08, cw, 0.385); };
      body(c, s, K, K.tone.mind, ped); body(c, s, K, K.tone.mind, all, [0, 0]);
      hatch(c, s, () => { for (let i = 0; i < n - 1; i++) q(x0 + i * step + 0.05 + cw / 2, -0.08, step - cw, 0.385); }, 0, s * 0.026, w * 0.55, ink, 0.95);
      line(c, w * 0.45, ink, () => { for (let i = 0; i < n; i++) for (const d of [-0.16, 0.12, 0.30]) { const x = (x0 + i * step + 0.05 + cw * d) * s; c.moveTo(x, -0.05 * s); c.lineTo(x, 0.30 * s); } });
      hatch(c, s, () => poly(c, pts([[-0.42, -0.205], [0, -0.385], [0.42, -0.205]], s)), 0.9, s * 0.036, w * 0.5, ink, 0.75); line(c, w * 0.6, ink, () => poly(c, pts([[-0.45, -0.205], [0, -0.395], [0.45, -0.205]], s)));
      line(c, w * 0.55, ink, () => { for (let i = 0; i < 13; i++) { const x = (-0.54 + i * 0.09) * s; c.moveTo(x, -0.135 * s); c.lineTo(x, -0.085 * s); } c.moveTo(-0.60 * s, -0.135 * s); c.lineTo(0.60 * s, -0.135 * s); });
      line(c, w * 0.95, ink, () => { all(); ped(); });
    },
    ship(c, s, t, K, g = 1) { // it sails in, and lets its sails down
      const w = weight(s), ink = K.mind || K.ink, down = stage(g, 0.2, 0.9); if (g < 1) comes.nearer(c, s, g, 1.1); c.save(); c.translate(0, s * 0.016 * Math.sin(t * 1.3)); c.rotate(0.032 * Math.sin(t * 0.9)); c.lineJoin = "round"; c.lineCap = "round";
      line(c, w * 1.0, ink, () => { for (const [x, y] of [[-0.30, -0.36], [0.02, -0.50], [0.30, -0.34]]) { c.moveTo(x * s, 0.24 * s); c.lineTo(x * s, y * s); } c.moveTo(0.44 * s, 0.15 * s); c.lineTo(0.66 * s, 0.02 * s); });
      const sail = (x, y, W, H0) => { const H = H0 * (0.12 + 0.88 * down), P = () => { c.moveTo((x - W / 2) * s, y * s); c.lineTo((x + W / 2) * s, y * s); c.quadraticCurveTo((x + W / 2 + 0.075) * s, (y + H * 0.55) * s, (x + W / 2 + 0.01) * s, (y + H) * s); c.quadraticCurveTo((x + 0.05) * s, (y + H * 0.86) * s, (x - W / 2 + 0.01) * s, (y + H) * s); c.quadraticCurveTo((x - W / 2 + 0.065) * s, (y + H * 0.5) * s, (x - W / 2) * s, y * s); c.closePath(); }; body(c, s, K, K.tone.mind, P); c.save(); c.beginPath(); P(); c.clip(); hatch(c, s, () => c.rect((x + W * 0.10) * s, y * s, W * s, H * s), Math.PI / 2, s * 0.034, w * 0.45, ink, 0.7); c.restore(); line(c, w * 0.85, ink, P); };
      sail(-0.32, -0.30, 0.22, 0.19); sail(-0.34, -0.08, 0.28, 0.23); sail(0, -0.43, 0.24, 0.20); sail(-0.01, -0.20, 0.32, 0.33); sail(0.28, -0.28, 0.20, 0.17); sail(0.28, -0.08, 0.25, 0.22);
      const J = () => poly(c, pts([[0.44, -0.14], [0.655, 0.02], [0.45, 0.13]], s)); body(c, s, K, K.tone.mind, J); line(c, w * 0.8, ink, J);
      const hull = () => { c.moveTo(-0.60 * s, 0.13 * s); c.lineTo(-0.40 * s, 0.15 * s); c.quadraticCurveTo(0, 0.26 * s, 0.50 * s, 0.14 * s); c.quadraticCurveTo(0.46 * s, 0.34 * s, 0.36 * s, 0.40 * s); c.lineTo(-0.46 * s, 0.40 * s); c.quadraticCurveTo(-0.56 * s, 0.30 * s, -0.60 * s, 0.13 * s); c.closePath(); }; c.fillStyle = K.paper; c.beginPath(); hull(); c.fill(); hatch(c, s, hull, -0.02, s * 0.036, w * 0.8, ink, 1); line(c, w * 1.1, ink, hull); c.restore();
      line(c, w * 0.7, ink, () => { for (const [y, a0, b, v] of [[0.42, -0.72, 0.68, 0.05], [0.465, -0.52, 0.80, 0.035], [0.505, -0.66, 0.40, 0.06]]) for (let x = a0 - ((t * v) % 0.14) + 0.07; x < b - 0.05; x += 0.14) { c.moveTo(x * s, y * s); c.quadraticCurveTo((x + 0.035) * s, (y - 0.022) * s, (x + 0.07) * s, y * s); c.quadraticCurveTo((x + 0.105) * s, (y + 0.02) * s, (x + 0.125) * s, y * s); } });
    },
    city(c, s, t, K, g = 1) { // one house after another
      const w = weight(s), ink = K.mind || K.ink, base = 0.44 * s, T = [[-0.66, 0.13, 0.30], [-0.52, 0.12, 0.52], [-0.39, 0.10, 0.38], [-0.28, 0.15, 0.70], [-0.12, 0.10, 0.46], [-0.01, 0.17, 0.92], [0.17, 0.12, 0.58], [0.30, 0.15, 0.76], [0.46, 0.10, 0.42], [0.57, 0.12, 0.27]]; c.lineJoin = "round";
      const up = (i) => past(nth(g, [3, 8, 1, 5, 2, 7, 4, 6, 0, 9][i], 10, 5)); T.forEach(([x, W, H], i) => { const h = H * s * 0.92 * up(i), X = x * s, Y = base - h, B = W * s, all = () => c.rect(X, Y, B, h); body(c, s, K, i % 3 ? null : K.tone.mind, all, [0, 0]); hatch(c, s * 2, () => c.rect(X + B * 0.55, Y, B * 0.45, h), i % 2 ? 0 : Math.PI / 2, s * 0.034, w * 0.5, ink, 0.8); line(c, w * 0.85, ink, () => { all(); c.moveTo(X + B * 0.55, Y); c.lineTo(X + B * 0.55, base); }); if (s > 60 && g >= 1) { c.fillStyle = ink; for (let y = Y + s * 0.05; y < base - s * 0.03; y += s * 0.055) for (let k = 0; k < 2; k++) c.fillRect(X + B * (0.13 + k * 0.2), y, B * 0.09, s * 0.02); } });
      line(c, w, ink, () => { if (g > 0.85) { c.moveTo(0.075 * s, base - 0.846 * s); c.lineTo(0.075 * s, base - 0.95 * s); } const e = slow(g * 2.5); c.moveTo(-0.74 * s * e, base); c.lineTo(0.76 * s * e, base); });
    },
    eye(c, s, t, K, g = 1) { // it opens, looks about, and blinks
      const w = weight(s), ink = K.mind || K.ink, k = s * 1.02, b = (t + 1.4) % 5.1, shut = g >= 1 && b < 0.26 ? Math.sin(b / 0.26 * Math.PI) : 0, o = g < 1 ? past(stage(g, 0.1, 0.9)) : 1 - 0.94 * shut, U = (hi, lo) => mixed(lo, hi, o) * k; if (g < 1) c.scale(slow(g / 0.25), 1);
      c.lineCap = "round"; c.lineJoin = "round"; const over = () => { c.moveTo(-0.62 * k, 0.09 * k); c.bezierCurveTo(-0.40 * k, U(-0.24, 0.26), 0.16 * k, U(-0.42, 0.36), 0.60 * k, 0.02 * k); }, lid = () => { over(); c.bezierCurveTo(0.30 * k, 0.30 * k, -0.28 * k, 0.36 * k, -0.62 * k, 0.09 * k); c.closePath(); };
      const look = (n) => 0.075 * Math.sin(n * 2.6 + Math.sin(n * 5.1)), n = Math.floor(t / 1.7), u = stage(t / 1.7 - n, 0, 0.13), x = (0.03 + mixed(look(n - 1), look(n), u)) * k, y = -0.015 * k, r = 0.235 * k;
      c.fillStyle = K.paper; c.beginPath(); lid(); c.fill(); c.save(); c.beginPath(); lid(); c.clip(); c.fillStyle = K.tone.mind; dot(c, x, y, r); line(c, w * 0.6, ink, () => { const n = s > 60 ? 56 : 34; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = i % 3 ? 0.62 : 0.48; c.moveTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); c.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); } }); line(c, w * 1.05, ink, () => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }); c.fillStyle = ink; dot(c, x, y, r * 0.44); c.fillStyle = K.paper; dot(c, x - r * 0.26, y - r * 0.30, r * 0.16);
      if (o > 0.6) hatch(c, s, () => { over(); c.bezierCurveTo(0.20 * k, U(-0.27, 0.36), -0.34 * k, U(-0.12, 0.28), -0.62 * k, 0.09 * k); c.closePath(); }, -0.5, s * 0.032, w * 0.5, ink, 0.8); c.restore(); line(c, w * 0.8, ink, lid); line(c, w * 1.5, ink, over);
      line(c, w * 0.7, ink, () => { c.moveTo(-0.50 * k, U(-0.14, -0.06)); c.bezierCurveTo(-0.24 * k, U(-0.38, -0.24), 0.20 * k, U(-0.46, -0.30), 0.58 * k, U(-0.12, -0.06)); }); line(c, w * 0.55, ink, () => { c.moveTo(-0.30 * k, 0.33 * k); c.quadraticCurveTo(0.08 * k, 0.40 * k, 0.40 * k, 0.24 * k); });
    },
    // ================= mathematics
    icosahedron(c, s, t, K, g = 1) { // it spins up out of nothing
      if (g < 1) comes.bloom(c, s, g, 0); const { V, E, F } = ico(), a = 0.35 + t * 0.32 - 4 * (1 - slow(g)), P = V.map((v) => turn(v, a, 0.42)), w = weight(s), ink = K.maths || K.ink, q = (i) => [P[i][0] * s * 0.52, P[i][1] * s * 0.52]; c.lineCap = "round"; c.lineJoin = "round";
      for (const f of F) { const [A, B, C] = f.map((i) => P[i]), z = A[2] + B[2] + C[2]; if (z <= 0) continue; const lx = A[0] + B[0] + C[0], ly = A[1] + B[1] + C[1], d = (lx * 0.5 + ly * 0.7 + 0.2); c.fillStyle = K.paper; c.beginPath(); poly(c, f.map(q)); c.fill(); c.fillStyle = K.tone.maths; c.beginPath(); poly(c, f.map(q)); c.save(); c.globalAlpha *= Math.max(0.25, Math.min(1, 0.55 + d * 0.4)); c.fill(); c.restore(); if (d > 0.45) hatch(c, s, () => poly(c, f.map(q)), 0.9, s * 0.040, w * 0.5, ink, Math.min(0.9, d * 0.6)); }
      for (const back of [true, false]) { c.save(); if (back) c.globalAlpha *= 0.45; line(c, w * (back ? 0.5 : 1.05), ink, () => { for (const [i, j] of E) { if ((P[i][2] + P[j][2] < -0.05) !== back) continue; const A = q(i), B = q(j); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); } }); c.restore(); }
    },
    trefoil(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 1.6);
      const w = weight(s), ink = K.maths || K.ink, n = 150, P = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, v = turn([(Math.sin(a) + 2 * Math.sin(2 * a)) / 3, (Math.cos(a) - 2 * Math.cos(2 * a)) / 3, -Math.sin(3 * a) / 3], t * 0.25, 0.25); P.push([v[0] * s * 0.5, v[1] * s * 0.5, v[2]]); }
      const O = []; for (let i = 0; i < n; i++) O.push([i, (P[i][2] + P[i + 1][2]) / 2]); O.sort((a, b) => a[1] - b[1]); c.lineCap = "butt"; const T = s * 0.085;
      for (const [i] of O) { const a = P[i], b = P[i + 1], dx = (b[0] - a[0]) * 0.4, dy = (b[1] - a[1]) * 0.4; line(c, T + w * 1.6, ink, () => { c.moveTo(a[0] - dx, a[1] - dy); c.lineTo(b[0] + dx, b[1] + dy); }); line(c, T, K.tone.mathsFlat || K.paper, () => { c.moveTo(a[0] - dx * 1.6, a[1] - dy * 1.6); c.lineTo(b[0] + dx * 1.6, b[1] + dy * 1.6); }); }
    },
    quantifiers(c, s, t, K, g = 1) { // an A is turned over and an E is turned round, which is where the two signs come from
      c.fillStyle = K.maths || K.ink; c.textAlign = "center"; c.textBaseline = "middle"; const f = `${s * 0.72}px KaTeX_Main, "TS Roman", serif`, a = stage(g, 0, 0.6), b = stage(g, 0.4, 1);
      if (a > 0) { const z = past(clamp01(g / 0.3)); c.save(); c.translate(-s * 0.20, 0); c.rotate(Math.PI * (1 - a)); c.scale(z, z); c.font = f; c.fillText("∀", 0, 0); c.restore(); }
      if (b > 0) { const z = past(clamp01((g - 0.4) / 0.25)); c.save(); c.translate(s * 0.30, 0); c.scale(z * (2 * b - 1 || 0.01), z); c.font = f; c.fillText("∃", 0, 0); c.restore(); }
    },

    // ================= what stood in the same places before
    earlierEarth(c, s, t, K, g = 1) { this.earth(c, s, t, K, g, K.geo.old); },
    // the Earth before there was anyone to map it: hot at first and struck by rocks, then under one ocean
    youngEarth(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 2.4); const r = s * 0.5, w = weight(s), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; body(c, s, K, K.tone.warm, disc, [0.05, 0.04]); c.save(); c.beginPath(); disc(); c.clip();
      const sh = ((t * 0.012 + 0.5) % 1 + 1) % 1; for (const [x, y, q] of pits) for (const d of [-1.1, 0, 1.1]) { const X = x + d + (sh - 0.5) * 1.1, f = Math.sqrt(Math.max(0, 1 - 4 * X * X)); if (f < 0.15) continue; const ring = () => c.ellipse(Math.sin(X * 3) * 0.5 / Math.sin(1.5) * s, y * s, Math.max(0.5, q * f * s), q * s * 0.92, 0, 0, TAU); line(c, w * 0.75, K.ink, ring); if (s > 40) hatch(c, s, ring, 0.7, s * 0.034, w * 0.5, K.ink, 0.6); }
      line(c, w * 0.6, K.ink, () => { for (const [y, a] of [[-0.36, 0.2], [0.30, 0.3], [0.06, 0.24]]) { c.moveTo(-0.4 * s, (y + 0.05) * s); c.bezierCurveTo(-a * s, (y - 0.08) * s, a * 0.4 * s, (y + 0.12) * s, 0.42 * s, y * s); } });
      hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(-r * 0.30 + r * 1.1, -r * 0.24); c.arc(-r * 0.30, -r * 0.24, r * 1.1, 0, TAU, true); }, 0.62, s * 0.032, w * 0.55, K.ink, 0.8); c.restore(); line(c, w * 1.15, K.ink, disc); },
    oceanEarth(c, s, t, K, g = 1) { if (g < 1) comes.round(c, s, g); const r = s * 0.5, w = weight(s), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; body(c, s, K, K.tone.sea, disc, [0.05, 0.04]); c.save(); c.beginPath(); disc(); c.clip();
      const n = 11; line(c, w * 0.55, K.ink, () => { for (let i = 0; i < n; i++) { const y = (i + 0.5) / n * 2 - 1, half = Math.sqrt(1 - y * y); for (let j = -8; j < 9; j++) { const x = (j + (i % 2) * 0.5) * 0.24 + ((t * 0.02) % 0.24), l = 0.06 + 0.05 * ((i * 7 + j * 13 + 40) % 5) / 4; if (Math.abs(x) + l > half * 0.97 || (i * 5 + j * 3 + 90) % 7 < 3) continue; const X = x * r, Y = y * r; c.moveTo(X - l * r, Y); c.quadraticCurveTo(X - l * r * 0.5, Y - 0.035 * r, X, Y); c.quadraticCurveTo(X + l * r * 0.5, Y + 0.035 * r, X + l * r, Y); } } });
      for (const [x, y, q] of [[-0.12, -0.12, 0.10], [0.20, 0.16, 0.07]]) { const isle = () => flow(c, pts([[x - q, y + 0.03], [x - q * 0.5, y - q * 0.5], [x + q * 0.3, y - q * 0.6], [x + q, y], [x + q * 0.4, y + q * 0.5]], s), true); body(c, s, K, K.tone.matter, isle, [0, 0]); hatch(c, s, isle, -0.5, s * 0.03, w * 0.6, K.ink); line(c, w * 0.75, K.ink, isle); }
      hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(-r * 0.30 + r * 1.1, -r * 0.24); c.arc(-r * 0.30, -r * 0.24, r * 1.1, 0, TAU, true); }, 0.62, s * 0.032, w * 0.55, K.ink, 0.75); c.restore(); line(c, w * 1.15, K.ink, disc); },
    jellyfish(c, s, t, K, u = 1) { if (u < 1) comes.nearer(c, s, u, 0, 0.5, 0, 0); const w = weight(s), g = 0.05 * Math.sin(t * 2.2), b = 0.36 - g * 0.6; c.lineCap = "round"; c.lineJoin = "round";
      line(c, w * 0.75, K.ink, () => { for (let i = 0; i < 9; i++) { const x = (-0.29 + i * 0.0725) * (b / 0.36), L = 0.30 + 0.17 * Math.sin(i * 2.3 + 1); c.moveTo(x * s, -0.05 * s); for (let k = 1; k <= 14; k++) { const u = k / 14; c.lineTo((x * (1 - 0.15 * u) + 0.034 * Math.sin(u * 9 + i * 1.7 - t * 2.4) * u) * s, (-0.05 + u * (L + 0.12)) * s); } } });
      line(c, w * 1.2, K.ink, () => { for (const x of [-0.06, 0.05]) { c.moveTo(x * s, -0.08 * s); for (let k = 1; k <= 12; k++) { const u = k / 12; c.lineTo((x + 0.045 * Math.sin(u * 7 + x * 40 - t * 2)) * s, (-0.08 + u * 0.38) * s); } } });
      const bell = () => { c.moveTo(-b * s, -0.06 * s); c.bezierCurveTo(-b * 1.02 * s, -0.34 * s, -b * 0.55 * s, -0.5 * s, 0, -0.5 * s); c.bezierCurveTo(b * 0.55 * s, -0.5 * s, b * 1.02 * s, -0.34 * s, b * s, -0.06 * s); for (let i = 0; i < 6; i++) { const x0 = b - i * b / 3, x1 = b - (i + 1) * b / 3; c.quadraticCurveTo((x0 + x1) / 2 * s, 0.015 * s, x1 * s, -0.06 * s); } c.closePath(); };
      body(c, s, K, K.tone.life, bell); line(c, w * 0.6, K.ink, () => { for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) { c.moveTo(k * b * 0.24 * s, -0.485 * s); c.quadraticCurveTo(k * b * 1.35 * s, -0.36 * s, k * b * 1.12 * s, -0.05 * s); } }); c.save(); c.beginPath(); bell(); c.clip(); hatch(c, s, () => c.rect(b * 0.42 * s, -s, s, s), 0.9, s * 0.036, w * 0.5, K.ink, 0.7); c.restore(); line(c, w * 1.1, K.ink, bell); },
    dinosaur(c, s, t, K, g = 1) { // a sauropod on its way to the left; s is its height, and it is about twice as long
      if (g < 1) comes.nearer(c, s, g, 0.8);
      const w = weight(s), k = s, nod = 0.014 * Math.sin(t * 0.9); c.lineJoin = "round"; c.lineCap = "round"; let step = 0;
      const leg = (x, y, h, r, f, q) => { const on = 0.045 * Math.sin(t * 1.5 + step++ * 1.7), lean = (P) => P.map(([a, b]) => [a + on * Math.max(0, (b - y) / h), b]), L = pts(lean([[x - r, y], [x - r * 0.96 + q, y + h * 0.30], [x - f * 0.92 + q, y + h * 0.66], [x - f * 1.02, y + h * 0.93], [x - f * 1.12, y + h]]), k), R = pts(lean([[x + f * 0.86, y + h], [x + f * 0.80, y + h * 0.90], [x + f * 0.86 + q, y + h * 0.62], [x + r * 0.94 + q, y + h * 0.30], [x + r, y]]), k); return { all: () => { flow(c, L); R.forEach((p) => c.lineTo(p[0], p[1])); c.closePath(); }, open: () => { flow(c, L); c.lineTo(R[0][0], R[0][1]); for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1]; c.quadraticCurveTo(a[0] + (b[0] - a[0]) * 0.35, (a[1] + b[1]) / 2, b[0], b[1]); } } }; };
      for (const P of [leg(-0.13, 0.16, 0.31, 0.085, 0.048, 0.0), leg(0.33, 0.10, 0.37, 0.105, 0.052, -0.012)]) { body(c, s, K, K.tone.life, P.all, [0, 0]); hatch(c, s, P.all, 1.2, s * 0.03, w * 0.55, K.ink, 0.85); line(c, w * 0.95, K.ink, P.open); }
      const O = pts([[-0.905, -0.445 + nod], [-0.885, -0.492 + nod], [-0.815, -0.505 + nod], [-0.755, -0.480 + nod], [-0.70, -0.405], [-0.60, -0.235], [-0.47, -0.085], [-0.33, -0.030], [-0.16, -0.095], [0.05, -0.150], [0.24, -0.130], [0.40, -0.035], [0.56, 0.060], [0.76, 0.115], [0.98, 0.120], [1.12, 0.090], [0.98, 0.150], [0.76, 0.165], [0.58, 0.150], [0.44, 0.165], [0.30, 0.215], [0.08, 0.245], [-0.14, 0.225], [-0.31, 0.165], [-0.46, 0.060], [-0.60, -0.095], [-0.715, -0.300], [-0.765, -0.405 + nod], [-0.825, -0.425 + nod]], k), out = () => flow(c, O, true);
      body(c, s, K, K.tone.life, out); c.save(); c.beginPath(); out(); c.clip(); hatch(c, s * 1.2, () => { c.moveTo(-0.75 * k, -0.36 * k); c.quadraticCurveTo(-0.5 * k, 0.09 * k, -0.2 * k, 0.12 * k); c.quadraticCurveTo(0.1 * k, 0.17 * k, 0.42 * k, 0.08 * k); c.lineTo(1.1 * k, 0.125 * k); c.lineTo(1.1 * k, 0.4 * k); c.lineTo(-0.6 * k, 0.4 * k); c.closePath(); }, 1.0, s * 0.032, w * 0.55, K.ink, 0.8); hatch(c, s, () => flow(c, pts([[-0.14, -0.05], [0.06, -0.10], [0.24, -0.07], [0.16, 0.0], [-0.06, 0.02]], k), true), 0.25, s * 0.05, w * 0.4, K.ink, 0.6); c.restore(); line(c, w * 1.15, K.ink, out);
      for (const P of [leg(-0.255, 0.11, 0.39, 0.100, 0.054, 0.004), leg(0.215, 0.06, 0.44, 0.135, 0.060, -0.016)]) { c.fillStyle = K.tone.life; c.beginPath(); P.all(); c.fill(); c.save(); c.beginPath(); P.all(); c.clip(); hatch(c, s, () => { c.rect(-s, 0.22 * s, 3 * s, s); }, 1.2, s * 0.058, w * 0.5, K.ink, 0.5); c.restore(); c.save(); c.beginPath(); c.rect(-2 * s, 0.17 * s, 4 * s, s); c.clip(); line(c, w * 1.05, K.ink, P.open); c.restore(); }
      c.fillStyle = K.ink; dot(c, -0.825 * k, (-0.468 + nod) * k, Math.max(0.9, s * 0.012)); line(c, w * 0.6, K.ink, () => { c.moveTo(-0.90 * k, (-0.447 + nod) * k); c.lineTo(-0.835 * k, (-0.440 + nod) * k); }); },
    handAxe(c, s, t, K, g = 1) { // a hand axe, flaked from a stone
      if (g < 1) comes.drop(c, s, g, 0.6);
      const w = weight(s), O = pts([[0.02, -0.50], [0.13, -0.34], [0.22, -0.14], [0.285, 0.10], [0.25, 0.32], [0.10, 0.46], [-0.08, 0.48], [-0.24, 0.36], [-0.29, 0.14], [-0.22, -0.12], [-0.10, -0.36]], s), M = pts([[0.02, -0.36], [0.055, -0.12], [0.035, 0.10], [-0.03, 0.27]], s), out = () => poly(c, O), ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round"; body(c, s, K, K.tone.matter, out);
      const F = [[O[0], O[1], M[0]], [O[1], O[2], M[1], M[0]], [O[2], O[3], M[2], M[1]], [O[3], O[4], M[3], M[2]], [O[4], O[5], M[3]], [O[5], O[6], M[3]]]; F.forEach((f, i) => hatch(c, s, () => poly(c, f), [0.5, 0.2, -0.15, -0.5, -1.0, 1.5][i], s * 0.036, w * 0.55, ink, 0.85)); hatch(c, s, () => poly(c, [O[8], O[9], M[1], M[2]]), 0.3, s * 0.07, w * 0.45, ink, 0.5);
      line(c, w * 0.75, ink, () => { poly(c, [O[0], ...M, O[6]], false); for (const [i, m] of [[1, 0], [2, 1], [3, 2], [4, 3], [10, 0], [9, 1], [8, 2], [7, 3]]) { c.moveTo(O[i][0], O[i][1]); c.quadraticCurveTo((O[i][0] + M[m][0]) / 2, (O[i][1] + M[m][1]) / 2 + s * 0.045, M[m][0], M[m][1]); } }); line(c, w * 1.15, ink, out); },
    handprint(c, s, t, K, g = 1) { // a hand stencilled on a cave wall: the colour is blown round it, and then it is taken away
      const w = weight(s), ink = K.mind || K.ink, k = s * 0.94, shape = () => { c.moveTo(-0.10 * k, 0.46 * k); c.bezierCurveTo(-0.13 * k, 0.32 * k, -0.17 * k, 0.24 * k, -0.17 * k, 0.12 * k);
        const f = [[-0.155, 0.02, -0.235, -0.20, 0.036], [-0.070, -0.02, -0.095, -0.36, 0.038], [0.018, -0.03, 0.026, -0.41, 0.039], [0.100, -0.005, 0.142, -0.33, 0.037]]; for (const [x, y, X, Y, r] of f) { const a = Math.atan2(Y - y, X - x), nx = -Math.sin(a) * r * k, ny = Math.cos(a) * r * k; c.lineTo(x * k + nx * -1, y * k + ny * -1); c.lineTo(X * k - nx, Y * k - ny); c.arc(X * k, Y * k, r * k, a - Math.PI / 2, a + Math.PI / 2); c.lineTo(x * k + nx, y * k + ny); }
        c.lineTo(0.155 * k, 0.10 * k); c.lineTo(0.285 * k, -0.045 * k); c.arc(0.315 * k, -0.018 * k, 0.040 * k, -2.4, 0.85); c.quadraticCurveTo(0.24 * k, 0.19 * k, 0.13 * k, 0.30 * k); c.quadraticCurveTo(0.10 * k, 0.38 * k, 0.105 * k, 0.46 * k); c.closePath(); };
      c.save(); c.fillStyle = K.tone.ochre || K.tone.warm; c.beginPath(); c.ellipse(0, 0.0, 0.52 * s, 0.55 * s, 0, 0, TAU); c.globalAlpha *= 0.55 * stage(g, 0.1, 0.8); c.fill(); c.restore(); c.fillStyle = K.ochre || ink; const small = s < 60, blown = spray().length * clamp01(g * 1.4); spray().forEach(([x, y, r], i) => { if (i > blown || small && i % 2) return; const z = Math.max(0.42, s / 110) * r; c.fillRect(x * s - z / 2, y * s - z / 2, z * 1.3, z * 1.3); });
      if (g < 0.35) return; if (g < 1) about(c, k, 0, 0.46, past(stage(g, 0.35, 0.85))); c.fillStyle = K.paper; c.beginPath(); shape(); c.fill(); line(c, w * 0.8, K.ochre || ink, shape); },
    town(c, s, t, K, g = 1) { // a town of mud brick around its ziggurat
      if (g < 1) comes.built(c, s, g, -0.52, 0.48);
      const w = weight(s), ink = K.mind || K.ink; c.lineJoin = "round"; const B = (x0, x1, y0, y1, d = 0.03) => { const P = () => poly(c, pts([[x0 + d, y0], [x1 - d, y0], [x1, y1], [x0, y1]], s)); body(c, s, K, K.tone.mind, P, [0, 0]); return P; };
      for (const [x0, x1, y0, y1] of [[-0.24, 0.24, -0.34, -0.14], [-0.40, 0.40, -0.14, 0.09], [-0.58, 0.58, 0.09, 0.38]]) { const P = B(x0, x1, y0, y1, 0.035); hatch(c, s, () => poly(c, pts([[x0 + (x1 - x0) * 0.62, y0], [x1 - 0.035, y0], [x1, y1], [x0 + (x1 - x0) * 0.62, y1]], s)), 0, s * 0.036, w * 0.55, ink, 0.85); line(c, w * 0.5, ink, () => { for (let x = x0 + 0.09; x < x1 - 0.05; x += 0.085) { c.moveTo(x * s, (y0 + 0.03) * s); c.lineTo(x * s, (y1 - 0.02) * s); } }); line(c, w, ink, P); }
      { const P = B(-0.10, 0.10, -0.48, -0.34, 0.01); line(c, w, ink, P); c.fillStyle = ink; c.fillRect(-0.025 * s, -0.43 * s, 0.05 * s, 0.09 * s); }
      const st = () => poly(c, pts([[-0.055, -0.34], [0.055, -0.34], [0.10, 0.38], [-0.10, 0.38]], s)); body(c, s, K, null, st); hatch(c, s, st, 0, s * 0.032, w * 0.6, ink); line(c, w * 0.9, ink, st);
      for (const [x, y, W, H] of [[-0.72, 0.24, 0.20, 0.20], [-0.56, 0.30, 0.16, 0.14], [0.50, 0.26, 0.18, 0.18], [0.36, 0.32, 0.17, 0.12]]) { const P = () => c.rect(x * s, y * s, W * s, H * s); body(c, s, K, null, P); hatch(c, s, () => c.rect((x + W * 0.6) * s, y * s, W * 0.4 * s, H * s), 0, s * 0.036, w * 0.5, ink, 0.8); line(c, w * 0.85, ink, P); c.fillStyle = ink; c.fillRect((x + W * 0.22) * s, (y + H * 0.45) * s, W * 0.2 * s, H * 0.55 * s); } line(c, w, ink, () => { c.moveTo(-0.78 * s, 0.44 * s); c.lineTo(0.78 * s, 0.44 * s); }); },
    tablet(c, s, t, K, g = 1) { // a clay tablet, filled a line at a time
      if (g < 1) comes.bloom(c, s, clamp01(g * 2), 0.4); const w = weight(s), ink = K.mind || K.ink, out = () => flow(c, pts([[-0.46, -0.36], [0, -0.42], [0.44, -0.37], [0.50, 0], [0.46, 0.36], [0, 0.42], [-0.45, 0.37], [-0.50, 0]], s), true), r = seeded(5); c.save(); c.rotate(-0.06); body(c, s, K, K.tone.mind, out); c.save(); c.beginPath(); out(); c.clip();
      const rows = s < 44 ? 4 : 6, h = 0.72 / rows; line(c, w * 0.5, ink, () => { for (let i = 1; i < rows; i++) { c.moveTo(-0.47 * s, (-0.36 + i * h) * s); c.lineTo(0.47 * s, (-0.36 + i * h) * s); } }); c.fillStyle = ink; const wedge = (x, y, a, l) => { c.save(); c.translate(x * s, y * s); c.rotate(a); c.beginPath(); c.moveTo(-0.020 * s, 0); c.lineTo(0.020 * s, 0); c.lineTo(0, 0.030 * s); c.closePath(); c.fill(); c.fillRect(-0.0055 * s, 0.02 * s, 0.011 * s, l * s); c.restore(); }; for (let i = 0; i < rows; i++) for (let x = -0.40; x < 0.40; x += 0.075 + r() * 0.045) { const q = r(); if (g < 1 && i + (x + 0.4) / 0.8 > rows * stage(g, 0.3, 1)) continue; wedge(x, -0.36 + i * h + h * 0.20, q < 0.62 ? 0 : -1.57, h * 0.5); if (q > 0.35) wedge(x + 0.03, -0.36 + i * h + h * 0.36, q < 0.7 ? -0.75 : 0, h * 0.34); }
      hatch(c, s, () => { c.moveTo(0.5 * s, -0.5 * s); c.lineTo(0.5 * s, 0.5 * s); c.lineTo(-0.5 * s, 0.5 * s); c.lineTo(-0.44 * s, 0.35 * s); c.quadraticCurveTo(0.30 * s, 0.42 * s, 0.42 * s, -0.34 * s); c.closePath(); }, 0.8, s * 0.032, w * 0.5, ink, 0.7); c.restore(); line(c, w * 1.15, ink, out); c.restore(); },
    boat(c, s, t, K, g = 1) { // a reed boat with one square sail
      const w = weight(s), ink = K.mind || K.ink; if (g < 1) comes.nearer(c, s, g, 1.1); c.save(); c.translate(0, s * 0.016 * Math.sin(t * 1.3)); c.rotate(0.035 * Math.sin(t * 0.9)); c.lineJoin = "round"; c.lineCap = "round"; line(c, w, ink, () => { c.moveTo(-0.02 * s, 0.26 * s); c.lineTo(-0.02 * s, -0.50 * s); }); line(c, w * 0.5, ink, () => { c.moveTo(-0.02 * s, -0.48 * s); c.lineTo(-0.52 * s, 0.10 * s); c.moveTo(-0.02 * s, -0.48 * s); c.lineTo(0.55 * s, 0.10 * s); });
      const sail = () => { c.moveTo(-0.30 * s, -0.42 * s); c.lineTo(0.28 * s, -0.42 * s); c.quadraticCurveTo(0.42 * s, -0.12 * s, 0.30 * s, 0.10 * s); c.quadraticCurveTo(0, 0.04 * s, -0.28 * s, 0.10 * s); c.quadraticCurveTo(-0.18 * s, -0.16 * s, -0.30 * s, -0.42 * s); c.closePath(); }; body(c, s, K, K.tone.mind, sail); c.save(); c.beginPath(); sail(); c.clip(); hatch(c, s, () => c.rect(0.04 * s, -s, s, 2 * s), Math.PI / 2, s * 0.034, w * 0.45, ink, 0.7); c.restore(); line(c, w * 0.95, ink, sail);
      const hull = () => { c.moveTo(-0.62 * s, -0.02 * s); c.quadraticCurveTo(-0.44 * s, 0.24 * s, 0, 0.25 * s); c.quadraticCurveTo(0.46 * s, 0.24 * s, 0.64 * s, -0.04 * s); c.quadraticCurveTo(0.52 * s, 0.40 * s, 0.10 * s, 0.41 * s); c.lineTo(-0.12 * s, 0.41 * s); c.quadraticCurveTo(-0.52 * s, 0.40 * s, -0.62 * s, -0.02 * s); c.closePath(); }; c.fillStyle = K.paper; c.beginPath(); hull(); c.fill(); hatch(c, s, hull, 0, s * 0.034, w * 0.7, ink, 0.95); line(c, w * 0.8, ink, () => { for (const x of [-0.38, -0.2, 0.02, 0.22, 0.4]) { c.moveTo(x * s, 0.2 * s); c.lineTo(x * 0.94 * s, 0.41 * s); } }); line(c, w * 1.1, ink, hull); c.restore(); line(c, w * 0.7, ink, () => { for (const [y, a0, b, v] of [[0.43, -0.70, 0.70, 0.05], [0.475, -0.50, 0.55, 0.035]]) for (let x = a0 - ((t * v) % 0.14) + 0.07; x < b - 0.05; x += 0.14) { c.moveTo(x * s, y * s); c.quadraticCurveTo((x + 0.035) * s, (y - 0.022) * s, (x + 0.07) * s, y * s); c.quadraticCurveTo((x + 0.105) * s, (y + 0.02) * s, (x + 0.125) * s, y * s); } }); },
    lyre(c, s, t, K, g = 1) { if (g < 1) comes.swing(c, s, g, 0.9, 0, 0.48); const w = weight(s), ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round"; const box = () => { c.moveTo(-0.30 * s, 0.16 * s); c.quadraticCurveTo(0, 0.10 * s, 0.30 * s, 0.16 * s); c.quadraticCurveTo(0.36 * s, 0.44 * s, 0.12 * s, 0.48 * s); c.lineTo(-0.12 * s, 0.48 * s); c.quadraticCurveTo(-0.36 * s, 0.44 * s, -0.30 * s, 0.16 * s); c.closePath(); };
      line(c, w * 0.5, ink, () => { for (let i = 0; i < 7; i++) { const d = (i - 3) / 3; c.moveTo(d * 0.24 * s, -0.37 * s); c.lineTo(d * 0.10 * s, 0.36 * s); } }); for (const d of [-1, 1]) { const arm = () => { c.moveTo(d * 0.29 * s, 0.18 * s); c.bezierCurveTo(d * 0.50 * s, -0.06 * s, d * 0.22 * s, -0.20 * s, d * 0.36 * s, -0.48 * s); c.lineTo(d * 0.41 * s, -0.46 * s); c.bezierCurveTo(d * 0.30 * s, -0.18 * s, d * 0.58 * s, -0.02 * s, d * 0.31 * s, 0.24 * s); c.closePath(); }; body(c, s, K, K.tone.mind, arm, [0, 0]); if (d > 0) hatch(c, s, arm, 0.5, s * 0.03, w * 0.5, ink, 0.8); line(c, w * 0.95, ink, arm); }
      line(c, w * 2.6, ink, () => { c.moveTo(-0.42 * s, -0.385 * s); c.lineTo(0.42 * s, -0.385 * s); }); body(c, s, K, K.tone.mind, box); c.save(); c.beginPath(); box(); c.clip(); hatch(c, s, () => c.rect(0.06 * s, 0, s, s), 0.9, s * 0.034, w * 0.5, ink, 0.8); c.restore(); line(c, w * 1.1, ink, box); line(c, w * 0.5, ink, () => { for (let i = 0; i < 7; i++) { const d = (i - 3) / 3; c.moveTo(d * 0.135 * s, 0.14 * s); c.lineTo(d * 0.10 * s, 0.36 * s); } }); line(c, w * 1.2, ink, () => { c.moveTo(-0.13 * s, 0.36 * s); c.lineTo(0.13 * s, 0.36 * s); }); },
    dolmen(c, s, t, K, g = 1) { const w = weight(s), ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round"; let laid = 0; const S = (P, dark) => { const i = laid++, u = nth(g, i, 4, 2); if (u <= 0) return; c.save(); if (u < 1 && i < 3) { c.beginPath(); c.rect(-s, -s, 2 * s, 1.445 * s); c.clip(); c.translate(0, 0.5 * s * (1 - slow(u))); } else if (u < 1) { c.translate(0, -0.3 * s * (1 - bounce(u))); about(c, s, 0, -0.17, past(clamp01(u / 0.3))); } const Q = pts(P, s), out = () => flow(c, Q, true); body(c, s, K, K.tone.mind, out, [0.02, 0.02]); c.save(); c.beginPath(); out(); c.clip(); const xs = P.map((p) => p[0]), a = Math.min(...xs), b = Math.max(...xs); hatch(c, s, () => c.rect((a + (b - a) * dark) * s, -s, s, 2 * s), 0.95, s * 0.036, w * 0.55, ink, 0.85); c.restore(); line(c, w * 1.05, ink, out); c.restore(); };
      S([[0.02, -0.02], [0.16, -0.04], [0.17, 0.2], [0.15, 0.40], [0.01, 0.40], [0.0, 0.2]], 0.1); S([[-0.46, -0.06], [-0.27, -0.07], [-0.23, 0.18], [-0.25, 0.44], [-0.47, 0.44], [-0.50, 0.16]], 0.55); S([[0.32, -0.06], [0.50, -0.05], [0.55, 0.18], [0.52, 0.44], [0.31, 0.44], [0.28, 0.18]], 0.45); S([[-0.66, -0.16], [-0.40, -0.32], [0.04, -0.36], [0.46, -0.30], [0.70, -0.14], [0.50, -0.02], [0, -0.03], [-0.50, 0.0]], 0.62);
      line(c, w * 0.8, ink, () => { c.moveTo(-0.76 * s, 0.445 * s); c.lineTo(0.76 * s, 0.445 * s); for (const x of [-0.70, -0.60, -0.14, -0.06, 0.62, 0.70]) { c.moveTo(x * s, 0.445 * s); c.lineTo((x - 0.02) * s, 0.38 * s); c.moveTo(x * s, 0.445 * s); c.lineTo((x + 0.02) * s, 0.37 * s); } }); },
    tokens(c, s, t, K, g = 1) { // clay tokens for counting: a cone, a ball, a disc and a tetrahedron
      const w = weight(s), ink = K.maths || K.ink; c.lineJoin = "round"; const put = (path, ang = 0.7) => { body(c, s, K, K.tone.maths, path, [0.02, 0.02]); line(c, w * 1.05, ink, path); };
      const piece = (i, x, y, f) => { const u = nth(g, i, 4, 2); if (u <= 0) return; c.save(); if (u < 1) about(c, s, x, y, past(u)); f(); c.restore(); };
      piece(0, -0.30, -0.04, () => { const cone = () => { c.moveTo(-0.30 * s, -0.46 * s); c.lineTo(-0.06 * s, -0.04 * s); c.quadraticCurveTo(-0.30 * s, 0.06 * s, -0.54 * s, -0.04 * s); c.closePath(); }; put(cone); hatch(c, s, () => { c.moveTo(-0.30 * s, -0.46 * s); c.lineTo(-0.06 * s, -0.04 * s); c.lineTo(-0.24 * s, 0.02 * s); c.closePath(); }, 0.4, s * 0.034, w * 0.5, ink, 0.8); });
      piece(1, 0.28, -0.22, () => { const ball = () => { c.moveTo(0.48 * s, -0.22 * s); c.arc(0.28 * s, -0.22 * s, 0.20 * s, 0, TAU); }; put(ball); c.save(); c.beginPath(); ball(); c.clip(); hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(0.43 * s, -0.27 * s); c.arc(0.23 * s, -0.27 * s, 0.20 * s, 0, TAU, true); }, 0.7, s * 0.032, w * 0.5, ink, 0.85); c.restore(); line(c, w * 0.6, ink, () => { c.moveTo(0.10 * s, -0.24 * s); c.quadraticCurveTo(0.28 * s, -0.14 * s, 0.47 * s, -0.24 * s); }); });
      piece(2, -0.27, 0.34, () => { const side = () => { c.moveTo(-0.50 * s, 0.26 * s); c.lineTo(-0.50 * s, 0.34 * s); c.ellipse(-0.27 * s, 0.34 * s, 0.23 * s, 0.12 * s, 0, Math.PI, 0, true); c.lineTo(-0.04 * s, 0.26 * s); c.closePath(); }, top = () => { c.moveTo(-0.04 * s, 0.26 * s); c.ellipse(-0.27 * s, 0.26 * s, 0.23 * s, 0.12 * s, 0, 0, TAU); }; put(side); hatch(c, s, side, Math.PI / 2, s * 0.034, w * 0.5, ink, 0.8); put(top); line(c, w * 0.7, ink, () => { c.moveTo(-0.45 * s, 0.26 * s); c.lineTo(-0.09 * s, 0.26 * s); c.moveTo(-0.27 * s, 0.165 * s); c.lineTo(-0.27 * s, 0.355 * s); }); });
      piece(3, 0.32, 0.46, () => { const L = () => poly(c, pts([[0.30, 0.10], [0.10, 0.42], [0.36, 0.48]], s)), R = () => poly(c, pts([[0.30, 0.10], [0.36, 0.48], [0.54, 0.34]], s)); put(L); put(R); hatch(c, s, R, -0.6, s * 0.034, w * 0.55, ink, 0.9); }); },

    // ================= for the leaf beside the chart
    // Every path between two events, drawn close where the paths agree and far apart where they do not, with the straight one inked over
    // them. Eight are heavier than the rest: they are the ways through the lessons, and `K.way` is the one with the reader's mark on it
    histories(c, s, t, K, g = 1) {
      const w = weight(s), N = 43, A = [-1.26, 0.27], B = [1.26, -0.27], nx = 0.21, ny = 0.98, M = 44, inks = [K.ink, K.ink2, K.muted, K.rule], ways = 8;
      const at = (a, i, u) => { const b = Math.sin(Math.PI * u), o = b * (0.6 * Math.sign(a) * Math.pow(Math.abs(a), 1.3) + 0.06 * Math.sin(TAU * u + i * 1.3 + t * 0.42) + 0.036 * Math.sin(3 * Math.PI * u - i * 2.1 - t * 0.3)); return [(A[0] + (B[0] - A[0]) * u + nx * o) * s, (A[1] + (B[1] - A[1]) * u + ny * o) * s]; };
      const trace = (a, i, u1) => { for (let j = 0; j <= M; j++) { const p = at(a, i, u1 * j / M); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } };
      const way = (j) => { const a = (j + 0.5) / ways * 2 - 1; return [Math.sign(a) * Math.pow(Math.abs(a), 0.86) * 0.97, 100 + j * 3]; }, gone = (a) => stage(g, 0.22 * Math.abs(a), 0.78 + 0.22 * Math.abs(a));
      c.lineCap = "round"; c.lineJoin = "round";
      for (let k = 3; k >= 0; k--) line(c, w * (0.36 + 0.04 * (3 - k)), inks[k], () => { for (let i = 0; i < N; i++) { const a = i / (N - 1) * 2 - 1, z = Math.abs(a); if ((z > 0.72 ? 3 : z > 0.42 ? 2 : z > 0.18 ? 1 : 0) === k && gone(a) > 0) trace(a, i, gone(a)); } });
      if (K.way >= 0) { const [a, i] = way(K.way); line(c, w * 5.2, K.hi, () => trace(a, i, gone(a))); }
      for (let j = 0; j < ways; j++) { const [a, i] = way(j); if (gone(a) > 0) line(c, w * (j === K.way ? 1.5 : 0.92), K.ink, () => trace(a, i, gone(a))); }
      line(c, w * 1.75, K.ink, () => { const u = stage(g, 0, 0.7), p = at(0, 0, 0); c.moveTo(p[0], p[1]); c.lineTo((A[0] + (B[0] - A[0]) * u) * s, (A[1] + (B[1] - A[1]) * u) * s); });
      // someone is always on the way along each
      for (let j = 0; j < ways; j++) { const [a, i] = way(j), u = (t * 0.075 + j * 0.382) % 1; if (u > gone(a) || u < 0.03 || u > 0.97) continue; const p = at(a, i, u); c.fillStyle = K.paper; dot(c, p[0], p[1], w * 2.5); c.fillStyle = j === K.way ? K.hi : K.paper; c.strokeStyle = K.ink; c.lineWidth = w * 0.95; c.beginPath(); c.arc(p[0], p[1], w * 1.9, 0, TAU); c.fill(); c.stroke(); }
      c.fillStyle = K.ink; dot(c, A[0] * s, A[1] * s, w * 3.1 * stage(g, 0, 0.12)); dot(c, B[0] * s, B[1] * s, w * 3.1 * stage(g, 0.86, 1));
    },

    // What a bubble chamber keeps: the same meeting of two particles over and over, each of them in its own moment
    chamber(c, s, t, K, g = 1) {
      [[-0.17, 0.02, 1.12, 0, 0], [0.50, -0.50, 0.55, 0.42, 2.1], [0.52, 0.42, 0.62, -0.38, 7.9], [-0.62, 0.54, 0.46, 0.16, 5.2], [-0.42, -0.58, 0.44, -0.5, 9.8]].forEach(([x, y, k, a, late], i) => {
        const u = stage(g, i * 0.11, 0.56 + i * 0.11); if (u <= 0) return;
        c.save(); c.translate(x * s, y * s); c.rotate(a); things.particle(c, s * k, t + late, K, u); c.restore();
      });
    },

    // The cube of the laws, turning: the three constants along the heavier edges, and a theory at every corner
    cube(c, s, t, K, g = 1) {
      const w = weight(s), a = 0.55 + t * 0.22, tilt = 0.40, r = s * 0.315, V = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, X = x * Math.cos(a) + z * Math.sin(a), Z = z * Math.cos(a) - x * Math.sin(a); return [X * r, (-y * Math.cos(tilt) + Z * Math.sin(tilt)) * r, Z * Math.cos(tilt) + y * Math.sin(tilt)]; });
      const back = V.reduce((m, v, i) => (v[2] < V[m][2] ? i : m), 0), bits = (i) => (i & 1) + (i >> 1 & 1) + (i >> 2 & 1), there = (i) => stage(g, bits(i) * 0.24, bits(i) * 0.24 + 0.28);
      c.lineCap = "round"; c.lineJoin = "round";
      for (const hidden of [true, false]) for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) { if (i & b || (i === back || (i | b) === back) !== hidden) continue; const u = there(i), p = V[i], q = V[i | b]; if (u <= 0) continue; line(c, w * (i ? 0.95 : 1.9) * (hidden ? 0.8 : 1), hidden && i ? K.rule2 || K.muted : K.ink, () => { c.moveTo(p[0], p[1]); c.lineTo(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u); }); }
      V.forEach(([x, y], i) => { const u = i ? past(stage(g, bits(i) * 0.24 + 0.02, bits(i) * 0.24 + 0.24)) : stage(g, 0, 0.1); if (u <= 0) return; c.fillStyle = i === 3 ? K.hi || K.ink : K.paper; c.strokeStyle = K.ink; c.lineWidth = w * 1.05; c.beginPath(); c.arc(x, y, s * 0.036 * u, 0, TAU); c.fill(); c.stroke(); });
    },

    // ================= more, for the page of one field
    pendulum(c, s, t, K, g = 1) { // a pendulum clock
      if (g < 1) comes.built(c, s, g, -0.55, 0.5);
      const w = weight(s), a = 0.26 * Math.sin(t * 3.1), cx = 0, cy = -0.24 * s, r = 0.165 * s; c.lineJoin = "round"; c.lineCap = "round";
      const box = () => { c.moveTo(-0.235 * s, 0.48 * s); c.lineTo(-0.235 * s, -0.40 * s); c.quadraticCurveTo(-0.17 * s, -0.41 * s, 0, -0.52 * s); c.quadraticCurveTo(0.17 * s, -0.41 * s, 0.235 * s, -0.40 * s); c.lineTo(0.235 * s, 0.48 * s); c.closePath(); }, glass = () => c.rect(-0.165 * s, -0.045 * s, 0.33 * s, 0.445 * s);
      body(c, s, K, K.tone.matter, box); c.save(); c.beginPath(); box(); c.clip(); hatch(c, s, () => c.rect(0.165 * s, -0.5 * s, 0.2 * s, s), 0.8, s * 0.034, w * 0.5, K.ink, 0.8); c.restore(); line(c, w * 1.1, K.ink, box); c.fillStyle = K.paper; c.beginPath(); glass(); c.fill(); c.save(); c.beginPath(); glass(); c.clip();
      const bx = Math.sin(a) * 0.40 * s, by = cy + Math.cos(a) * 0.49 * s; line(c, w * 0.9, K.ink, () => { c.moveTo(cx, cy); c.lineTo(bx, by); }); body(c, s, K, K.tone.warm, () => { c.moveTo(bx + 0.072 * s, by); c.arc(bx, by, 0.072 * s, 0, TAU); }, [0.01, 0.01]); line(c, w, K.ink, () => c.arc(bx, by, 0.072 * s, 0, TAU)); c.restore(); line(c, w * 0.8, K.ink, glass);
      body(c, s, K, null, () => c.arc(cx, cy, r, 0, TAU)); line(c, w, K.ink, () => c.arc(cx, cy, r, 0, TAU)); line(c, w * 0.75, K.ink, () => { for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, k = i % 3 ? 0.84 : 0.72; c.moveTo(cx + Math.cos(q) * r * k, cy + Math.sin(q) * r * k); c.lineTo(cx + Math.cos(q) * r * 0.92, cy + Math.sin(q) * r * 0.92); } });
      line(c, w * 1.25, K.ink, () => { c.moveTo(cx, cy); c.lineTo(cx - r * 0.38, cy - r * 0.30); c.moveTo(cx, cy); c.lineTo(cx + r * 0.36, cy - r * 0.58); }); c.fillStyle = K.ink; dot(c, cx, cy, w * 1.2); },
    primes(c, s, t, K, u = 1) { const ink = K.maths || K.ink, small = s < 60, m = small ? 7 : 11, g = s / (2 * m + 1), n = (2 * m + 1) * (2 * m + 1) * u; let i = 0; c.fillStyle = ink; for (const [x, y, p] of spiral()) { if (++i > n) break; if (Math.abs(x) > m || Math.abs(y) > m) continue; const r = p ? g * 0.42 : small ? 0 : Math.max(0.3, g * 0.09); if (r) dot(c, x * g, y * g, r); } line(c, weight(s) * 0.8, ink, () => c.rect(-g * 0.62, -g * 0.62, g * 1.24, g * 1.24)); },
    attractor(c, s, t, K, g = 1) { const ink = K.maths || K.ink, P = storm(), w = weight(s), n = P.length, i = g < 1 ? Math.floor(n * 0.6 * g) : Math.floor(t * 90) % n, st = s < 60 ? 2 : 1, at = (q) => [P[q][0] * s, P[q][1] * s - 0.02 * s]; c.lineJoin = "round"; c.save(); c.globalAlpha *= 0.9; line(c, w * 0.42, ink, () => { for (let q = 0; q < (s < 60 ? n * 0.6 : n) * g; q += st) { const p = at(q); q ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } }); c.restore(); const p = at(i); c.fillStyle = K.tone.warm; dot(c, p[0], p[1], w * 2.3); line(c, w * 0.9, ink, () => c.arc(p[0], p[1], w * 2.3, 0, TAU)); },
    dice(c, s, t, K, g = 1) { if (g < 1) { comes.drop(c, s, g, 0.7); c.rotate(-0.8 * (1 - slow(g))); } const ink = K.maths || K.ink, w = weight(s); c.lineJoin = "round"; const die = (X, Y, q, F, turn) => { const u = [Math.cos(0.42 + turn) * q, Math.sin(0.42 + turn) * q * 0.62], v = [-Math.cos(0.62 - turn) * q, Math.sin(0.62 - turn) * q * 0.62], z = [0, q * 0.94], O = [X, Y - q * 0.62], at = (a, b, d) => [O[0] + u[0] * a + v[0] * b + z[0] * d, O[1] + u[1] * a + v[1] * b + z[1] * d];
        const face = (A) => () => poly(c, A), top = face([at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)]), L = face([at(0, 1, 0), at(1, 1, 0), at(1, 1, 1), at(0, 1, 1)]), R = face([at(1, 0, 0), at(1, 1, 0), at(1, 1, 1), at(1, 0, 1)]); body(c, s, K, null, top); body(c, s, K, K.tone.maths, L, [0, 0]); body(c, s, K, K.tone.maths, R, [0, 0]); hatch(c, s * 1.2, R, 1.1, s * 0.036, w * 0.5, ink, 0.75); for (const f of [top, L, R]) line(c, w * 1.05, ink, f);
        c.fillStyle = ink; const PIP = { 1: [[0.5, 0.5]], 2: [[0.27, 0.27], [0.73, 0.73]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.27, 0.27], [0.27, 0.73], [0.73, 0.27], [0.73, 0.73]], 5: [[0.25, 0.25], [0.25, 0.75], [0.5, 0.5], [0.75, 0.25], [0.75, 0.75]], 6: [[0.27, 0.22], [0.27, 0.5], [0.27, 0.78], [0.73, 0.22], [0.73, 0.5], [0.73, 0.78]] }, r = q * 0.085; const put = (list, f) => { for (const [a, b] of list) { const p = f(a, b); dot(c, p[0], p[1], r); } }; put(PIP[F[0]], (a, b) => at(a, b, 0)); put(PIP[F[1]], (a, b) => at(a, 1, b)); put(PIP[F[2]], (a, b) => at(1, a, b)); };
      die(0.24 * s, -0.20 * s, 0.40 * s, [3, 5, 1], 0.06); die(-0.20 * s, 0.13 * s, 0.44 * s, [6, 2, 4], -0.05); },
    saturn(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 1.2); const w = weight(s), r = 0.30 * s, disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; c.save(); c.rotate(-0.36); const ring = (a0, a1) => { for (const [k, q] of [[1.36, 0.8], [1.60, 0.55], [1.80, 0.55], [2.02, 1.05]]) line(c, w * q, K.ink, () => c.ellipse(0, 0, r * k, r * k * 0.27, 0, a0, a1)); }; ring(Math.PI, TAU);
      body(c, s, K, K.tone.warm, disc, [0.03, 0.03]); c.save(); c.beginPath(); disc(); c.clip(); line(c, w * 0.55, K.ink, () => { for (const y of [-0.72, -0.5, -0.3, -0.12, 0.42, 0.62]) { c.moveTo(-r, y * r); c.quadraticCurveTo(0, (y + 0.20) * r, r, y * r); } }); hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(-r * 0.24 + r, -r * 0.2); c.arc(-r * 0.24, -r * 0.2, r, 0, TAU, true); }, 0.9, s * 0.032, w * 0.55, K.ink, 0.8); c.restore(); line(c, w * 1.1, K.ink, disc);
      c.fillStyle = K.paper; c.beginPath(); c.ellipse(0, 0, r * 2.02, r * 2.02 * 0.27, 0, 0, Math.PI); c.ellipse(0, 0, r * 1.36, r * 1.36 * 0.27, 0, Math.PI, 0, true); c.closePath(); c.fill(); c.fillStyle = K.tone.warm; c.save(); c.globalAlpha *= 0.55; c.fill(); c.restore(); ring(0, Math.PI); c.restore(); },
    chip(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 0.8); const w = weight(s), ink = K.mind || K.ink, a = 0.33, P = () => c.rect(-a * s, -a * s, 2 * a * s, 2 * a * s), n = 8; c.lineJoin = "miter"; line(c, w * 1.5, ink, () => { for (let i = 0; i < n; i++) { const q = (-a + 0.045 + i * (2 * a - 0.09) / (n - 1)) * s; for (const d of [-1, 1]) { c.moveTo(q, d * a * s); c.lineTo(q, d * 0.47 * s); c.moveTo(d * a * s, q); c.lineTo(d * 0.47 * s, q); } } }); body(c, s, K, K.tone.mind, P); line(c, w * 1.15, ink, P);
      const D = () => c.rect(-0.155 * s, -0.155 * s, 0.31 * s, 0.31 * s); line(c, w * 0.5, ink, () => { for (let i = 0; i < n; i++) { const q = -a + 0.045 + i * (2 * a - 0.09) / (n - 1), e = -0.13 + i * 0.26 / (n - 1); for (const d of [-1, 1]) { c.moveTo(q * s, d * a * s); c.lineTo(q * s, d * 0.265 * s); c.lineTo(e * s, d * 0.20 * s); c.lineTo(e * s, d * 0.155 * s); c.moveTo(d * a * s, q * s); c.lineTo(d * 0.265 * s, q * s); c.lineTo(d * 0.20 * s, e * s); c.lineTo(d * 0.155 * s, e * s); } } }); c.fillStyle = K.paper; c.beginPath(); D(); c.fill(); hatch(c, s, () => c.rect(-0.155 * s, -0.155 * s, 0.16 * s, 0.31 * s), 0, s * 0.03, w * 0.55, ink, 0.9); hatch(c, s, () => c.rect(0.02 * s, 0.0, 0.135 * s, 0.155 * s), Math.PI / 2, s * 0.03, w * 0.55, ink, 0.9); line(c, w * 0.9, ink, () => { D(); c.moveTo(0.012 * s, -0.155 * s); c.lineTo(0.012 * s, 0.155 * s); c.moveTo(0.012 * s, 0); c.lineTo(0.155 * s, 0); }); line(c, w * 0.7, ink, () => c.arc(-0.27 * s, -0.27 * s, 0.022 * s, 0, TAU)); },
    coins(c, s, t, K, g = 1) { const w = weight(s), ink = K.mind || K.ink; const coin = (x, y, r, mark) => { const h = 0.075 * s, e = r * 0.36, side = () => { c.moveTo(x - r, y); c.lineTo(x - r, y + h); c.ellipse(x, y + h, r, e, 0, Math.PI, 0, true); c.lineTo(x + r, y); c.closePath(); }, top = () => { c.moveTo(x + r, y); c.ellipse(x, y, r, e, 0, 0, TAU); }; body(c, s, K, K.tone.mind, side, [0, 0]); hatch(c, s, side, Math.PI / 2, s * 0.030, w * 0.5, ink, 0.85); line(c, w * 0.95, ink, side); body(c, s, K, mark ? K.tone.mind : null, top, [0.012, 0.008]); line(c, w * 0.95, ink, top); if (mark) line(c, w * 0.6, ink, () => { c.moveTo(x + r * 0.78, y); c.ellipse(x, y, r * 0.78, e * 0.76, 0, 0, TAU); }); }; const fall = (i, n, f) => { const u = nth(g, i, n, 2); if (u <= 0) return; c.save(); if (u < 1) { c.translate(0, -0.45 * s * (1 - bounce(u))); about(c, s, i < 7 ? -0.24 : 0.27, 0.3 - (i % 7) * 0.09, past(clamp01(u / 0.3))); } f(); c.restore(); }; for (let i = 0; i < 3; i++) fall(7 + i, 10, () => coin(0.27 * s, (0.30 - i * 0.082) * s, 0.25 * s, i === 2)); for (let i = 0; i < 7; i++) fall(i, 10, () => coin((-0.24 + 0.012 * Math.sin(i * 2.4)) * s, (0.33 - i * 0.098) * s, 0.27 * s, i === 6)); },
    braces(c, s, t, K, g = 1) { if (g < 1) comes.opened(c, s, g); c.fillStyle = K.maths || K.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `${s * 0.80}px KaTeX_Main, "TS Roman", serif`; c.fillText("{∅}", 0, 0); },
    searchTree(c, s, t, K, g = 1) { // a tree of choices, with one way down it being followed
      if (g < 1) comes.built(c, s, 1, -0.5, mixed(-0.5, 0.5, stage(g, 0, 1)));
      const w = weight(s), ink = K.mind || K.ink, V = [[0, -0.38], [-0.29, -0.06], [0.29, -0.06], [-0.44, 0.30], [-0.15, 0.30], [0.15, 0.30], [0.44, 0.30]], E = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], k = Math.floor(t * 0.7) % 4, on = [0, k < 2 ? 1 : 2, 3 + k], P = pts(V, s), r = 0.088 * s; for (const [i, j] of E) line(c, w * (on.includes(i) && on.includes(j) ? 1.6 : 0.8), ink, () => { c.moveTo(P[i][0], P[i][1]); c.lineTo(P[j][0], P[j][1]); }); P.forEach((p, i) => { const q = () => { c.moveTo(p[0] + r, p[1]); c.arc(p[0], p[1], r, 0, TAU); }; body(c, s, K, on.includes(i) ? K.tone.mind : null, q, [0, 0]); line(c, w, ink, q); if (on.includes(i)) { c.fillStyle = ink; dot(c, p[0], p[1], r * 0.36); } }); },
    painting(c, s, t, K, g = 1) { // a framed picture, hung on its nail
      if (g < 1) comes.swing(c, s, g, 0.5, 0, -0.5);
      const w = weight(s), ink = K.mind || K.ink, R = (x, y, W, H) => () => c.rect(x * s, y * s, W * s, H * s); c.lineJoin = "miter"; body(c, s, K, K.tone.mind, R(-0.58, -0.44, 1.16, 0.88), [0, 0]); for (const P of [[[-0.58, -0.44], [0.58, -0.44], [0.46, -0.32], [-0.46, -0.32]], [[0.58, -0.44], [0.58, 0.44], [0.46, 0.32], [0.46, -0.32]]]) hatch(c, s, () => poly(c, pts(P, s)), P[1][1] < 0 ? 0 : Math.PI / 2, s * 0.032, w * 0.5, ink, 0.7); c.fillStyle = K.paper; c.beginPath(); R(-0.46, -0.32, 0.92, 0.64)(); c.fill(); c.save(); c.beginPath(); R(-0.46, -0.32, 0.92, 0.64)(); c.clip();
      c.fillStyle = K.tone.warm; dot(c, 0.20 * s, -0.10 * s, 0.10 * s); line(c, w * 0.7, ink, () => c.arc(0.20 * s, -0.10 * s, 0.10 * s, 0, TAU)); const hill = (P, a) => { const q = () => poly(c, pts(P, s)); c.fillStyle = K.paper; c.beginPath(); q(); c.fill(); hatch(c, s, q, a, s * 0.036, w * 0.5, ink, 0.8); line(c, w * 0.85, ink, q); }; hill([[-0.5, 0.12], [-0.22, -0.20], [-0.05, 0.02], [0.05, -0.06], [0.50, 0.24], [0.50, 0.4], [-0.5, 0.4]], 0.9); line(c, w * 0.55, ink, () => { for (const [y, a, b] of [[0.17, -0.44, 0.44], [0.215, -0.3, 0.36], [0.26, -0.40, 0.42]]) { c.moveTo(a * s, y * s); c.lineTo(b * s, y * s); } }); c.restore(); line(c, w * 0.8, ink, R(-0.46, -0.32, 0.92, 0.64)); line(c, w * 1.15, ink, R(-0.58, -0.44, 1.16, 0.88)); line(c, w * 0.6, ink, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(a * 0.58 * s, b * 0.44 * s); c.lineTo(a * 0.46 * s, b * 0.32 * s); } }); },
    crowd(c, s, t, K, g = 1) { [[-0.30, 0.86, 0.7], [0.30, 0.90, 2.0], [0, 1, 0]].forEach(([x, k, p], i) => { c.save(); c.translate(x * s, (1 - k) * 0.47 * s); this.person(c, s * k, t + p, K, nth(g, i, 3, 2)); c.restore(); }); },
  };
})();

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
      return [figure(thing || F.hero, "big", true) + `<h2><a href="#map--${id}" data-field="${id}">${esc(F.name)}</a></h2><p class="tell">${esc(F.say)}</p>${THREADS.say[thing] ? `<p class="tell" data-drop="3">${esc(THREADS.say[thing])}</p>` : ""}`,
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
    chapter({ id }) {
      const B = EARTH_CHAPTER.beats, b = B[id];
      return [`<h2>${esc(b[1])}</h2><p class="tell big-">${esc(b[2])}</p>`, `<h3>${esc(cap(D.sheets[EARTH_CHAPTER.sheet].what))}</h3><ol class="toc beats">${B.map((x, i) => `<li${i === id ? ' class="on"' : ""}><button type="button" data-beat="${i}"><span>${esc(x[1])}</span></button></li>`).join("")}</ol>
        <p class="foot"><button type="button" class="watch">Watch it happen</button><button type="button" class="today">Back to today</button></p>`];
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
    if (a.dataset.plate && what.kind !== "begin") { e.preventDefault(); kit.plate(a.dataset.plate); } else if (a.classList.contains("today")) kit.today(); else if (a.classList.contains("watch")) kit.watch(); else if (a.dataset.beat) kit.beat(+a.dataset.beat); else if (a.classList.contains("back-")) kit.plate(null);
  });
  const over = (e) => { const a = e.target.closest && e.target.closest("[data-way]"); if (!what || what.kind !== "begin") return; const L = Array.from(inner.querySelectorAll(".toc li")), n = a ? L.indexOf(a.closest("li")) : L.findIndex((x) => x.classList.contains("on")); if (n !== way) { way = n; stale = true; kit.wake(); } };
  // what is pointed at on the leaf is shown on the chart
  const show = (e) => { const a = e.target.closest && e.target.closest("[data-plate], [data-field]"); kit.show(a ? { plate: a.dataset.plate, field: a.dataset.field } : null); };
  for (const k of ["pointerover", "focusin"]) inner.addEventListener(k, show);
  for (const k of ["pointerleave", "focusout"]) inner.addEventListener(k, () => kit.show(null));
  inner.addEventListener("pointerover", over); inner.addEventListener("focusin", over); inner.addEventListener("pointerleave", () => over({ target: inner }));
  return { el, lay, tell, tick, redraw() { stale = true; }, again() { if (what) { const w = what; key = ""; tell(w); } }, get what() { return what; }, get cuts() { return cuts; }, get busy() { return cuts.some((k) => k.old || k.g < 1); } };
}

/* The front page: everything there is to study, on a chart with three axes. Across is scale, up is complexity, and time runs back into
   the page as a stack of sheets, each of them the whole chart as it was in an earlier age. Touching a thing goes in to its field: the
   sheet fills with the figures of that field and the plates under each.

   The drawings are in things.js and everything the chart says is in model.py. Two functions are used by the site:
     miniature(D, here, o)    the chart in miniature with one point marked, for "you are here"
     initStudies(root, o)     the front page itself */

/* The chart in miniature. `D` is the page's data and `here` a point of it, or nothing. `o.px` sets the size of the marks in pixels.
   Returns { el, fit, spot, destroy }: `spot` is where the mark is in the picture, as two fractions. */
function miniature(D, here, o = {}) {
  const NS = "http://www.w3.org/2000/svg", B = D.tall, N = D.sheets.length - 1, n = (v) => v.toFixed(2);
  const VW = 120, VH = 132, x0 = 8, y0 = 33, w = 106, h = 92, step = 3, lean = 0.031, vx = x0 + w * 0.97, vy = y0 - step / lean;
  const X = (x) => x0 + x / B.w * w, Y = (y) => y0 + y / B.h * h, back = (d) => { const s = 1 - lean * d; return [vx + (x0 - vx) * s, vy + (y0 - vy) * s, w * s, h * s]; };
  const svg = document.createElementNS(NS, "svg"), put = (tag, cls, attrs) => { const e = document.createElementNS(NS, tag); e.setAttribute("class", cls); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); return e; };
  svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false"); svg.setAttribute("class", "mg");
  for (let q = N; q > 0; q--) { const r = back(q); put("rect", "mg-sheet" + (q % 3 ? " fine" : ""), { x: n(r[0]), y: n(r[1]), width: n(r[2]), height: n(r[3]) }); }
  put("rect", "mg-page", { x: x0, y: y0, width: w, height: h });
  const m = B.mind, left = X(m[0]), right = X(m[0] + m[2]), foot = Y(m[1] + m[3]);
  put("path", "mg-mind", { d: `M${n(left)} ${n(Y(m[1]))}H${n(right)}V${n(foot)}L${n(X(B.from[0]))} ${n(Y(B.from[1]))}L${n(left)} ${n(foot)}Z` });
  const kind = { life: "life", mathematics: "maths", logic: "maths", physics: "matter", chemistry: "matter", earth: "matter" }, PX = Object.assign({ speck: 1.7, here: 2.6, halo: 6.6 }, o.px);
  const dots = Object.values(D.things).filter((t) => t.on[1] === 0).map((t) => put("circle", "mg-speck " + (kind[t.field] || "mind"), { cx: n(X(t.tall[0])), cy: n(Y(t.tall[1])) }));
  const far = back(N);
  put("path", "mg-axis", { d: `M${n(far[0])} ${n(far[1])}L${x0} ${y0}V${y0 + h}H${x0 + w}` });
  const p = here && D.points[here], at = p && [X(p.at[0]), Y(p.at[1])], halo = at && put("circle", "lc-halo", { cx: n(at[0]), cy: n(at[1]) }), dot = at && put("circle", "lc-n here", { cx: n(at[0]), cy: n(at[1]) });
  function fit() {
    const wide = svg.getBoundingClientRect().width;
    if (!wide) return;
    const u = VW / wide, k = Math.min(1.5, Math.max(1, wide / 130));
    for (const c of dots) c.setAttribute("r", n(PX.speck * k * u));
    if (dot) { dot.setAttribute("r", n(PX.here * k * u)); halo.setAttribute("r", n(PX.halo * k * u)); }
  }
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
  if (ro) ro.observe(svg);
  return { el: svg, fit, spot: at ? [at[0] / VW, at[1] / VH] : null, destroy: () => ro && ro.disconnect() };
}

let chartSeen = false;      // time runs from the Big Bang to today the first time the chart is opened, and not again

/* `root` is the shadow root the page is set in. The site gives in `o`:
     at       a field to open on (or one of the points that were addresses before, which open the field they belong to)
     brief    for a reader who has seen the opening: a second of it is enough
     landing  plates are on their way here from their list: no opening, so that they land on what is there today
     go(id)   opens a field, or the whole chart for null, by its address, so that the browser's own way back works
   Returns a function that stops everything it started. */
function initStudies(root, o) {
  "use strict";
  o = o || {};
  const $ = (q) => root.querySelector(q), box = $(".space"), store = $("#s-data");
  if (!box || !store) return () => {};
  const D = JSON.parse(store.textContent);
  // The drawings are set small, so that there is paper between them for the threads. Under the line of physics lies a strip of the squared
  // paper of mathematics, the part of it that matter obeys
  for (const t of Object.values(D.things)) for (const k of ["tall", "wide"]) t[k][2] *= 0.86;
  for (const [k, strip] of [["tall", 21], ["wide", 25]]) { const B = D[k]; B.type *= 0.94; B.shore = B.h + 1; B.h += 1 + strip; }
  D.fields.laws = Object.assign({ figures: [] }, D.fields[D.laws.in], D.laws, { figures: [], door: null });     // the laws are a page inside the page of physics
  const stage = $(".stage"), threadC = $("canvas.threads"), turnB = $(".turn"), backC = $("canvas.back"), foreC = $("canvas.fore"), back = backC.getContext("2d"), fore = foreC.getContext("2d");
  const when = $(".when"), names = $(".names"), page = $(".field"), say = $(".say"), play = $(".play"), info = $(".info"), about = $(".about");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)"), LAST = D.sheets.length - 1, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const swift = (t) => 1 - Math.pow(1 - t, 3) * (1 + 3 * t), glide = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), settle = (t) => 1 - Math.pow(1 - t, 3);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), cap = (s) => s[0].toUpperCase() + s.slice(1);

  // ================================================================ the state, and how it moves
  // t: which sheet lies on top (0 today, LAST the Big Bang). Between two of them the older one is on its way to the top, and what changes
  // changes where it stands. z: how far in to a field. axes: how much of the three axes is drawn.
  const S = { t: 0, z: 0, axes: 1, turn: 0, j: 1 }, runs = {}, bumps = new Map(), lifts = new Map();
  let at = null, out = false, reel = null, spring = null, roller = null, clock = 0, alive = true, frame = 0, before = 0, stale = true, hover = null, over = null, grip = null, resting = false, pinned = false;
  const age = () => clamp(Math.round(S.t), 0, LAST) || 0;       // the sheet that is on top, or nearest to it
  function run(k, to, ms, ease, then) {
    if (k === "t") spring = null;
    if (still.matches || !(ms > 0)) { delete runs[k]; S[k] = to; if (then) then(); if (L && (k === "t" || k === "j")) speak(); } else runs[k] = { from: S[k], to, t: 0, ms, ease: ease || glide, then };
    wake();
  }
  const lifting = () => { for (const [id, v] of lifts) if (v !== (id === hover ? 1 : 0)) return true; return false; };
  let coast = null, pulling = false, traced = null, tracedField = null;
  const faded = new Map(), SAY = THREADS.say, T = threadsOf(threadC);
  const busy = () => { for (const k in runs) return true; return !!grip && grip.moved || !!reel || !!spring || !!roller || bumps.size > 0 || lifting() || pulling || !!coast; };
  function advance(dt) {
    for (const k in runs) { const r = runs[k]; r.t += dt * 1000; if (r.t >= r.ms) { delete runs[k]; S[k] = r.to; if (r.then) r.then(); } else S[k] = lerp(r.from, r.to, r.ease(r.t / r.ms)); }
    // let go by a finger, the sheets settle as if they were on a spring. On the way out past the first or the last it is much stiffer
    if (spring) { const n = Math.ceil(dt * 240), h = dt / n; for (let i = 0; i < n; i++) { spring.v += (-150 * (S.t - spring.to) - (S.t < 0 && spring.v < 0 || S.t > LAST && spring.v > 0 ? 80 : 23) * spring.v) * h; S.t = clamp(S.t + spring.v * h, -0.4, LAST + 0.4); } if (Math.abs(S.t - spring.to) < 0.002 && Math.abs(spring.v) < 0.03) { S.t = spring.to; spring = null; } }
    // what is under a finger comes up a little to meet it
    for (const [id, v] of lifts) { const to = id === hover ? 1 : 0, u = v + (to - v) * (1 - Math.exp(-dt * 17)); if (Math.abs(to - u) > 0.012) lifts.set(id, u); else if (to) lifts.set(id, 1); else lifts.delete(id); }
    pull(dt); drift(dt);
    for (const [k, b] of bumps) { b.t += dt; if (b.t > 0.5) bumps.delete(k); }
    // time running forward by itself, a sheet at a time
    if (reel && !runs.t && !runs.j) {
      reel.rest -= dt;
      if (reel.rest <= 0) {
        const q = age();
        if (q === 0) { reel = null; speak(); } else if (q === CQ && S.t === CQ && S.j < 1) { reel.rest = reel.hold; run("j", 1, 34000 * (1 - S.j), (v) => v); } else { reel.rest = reel.hold; if (q === CQ + 1 && !reel.opening) S.j = 0; run("t", q - 1, reel.move, smooth); }
      }
    }
  }
  function point(id, name) { trace(id, name); if (id === hover) return; hover = id; if (still.matches) lifts.clear(); if (id) lifts.set(id, still.matches ? 1 : lifts.get(id) || 0); redraw(); }
  const lift = (id) => lifts.get(id) || 0;
  const swell = (k) => { const b = bumps.get(k); return b && b.t > 0 ? 1 + 0.2 * Math.sin(Math.min(1, b.t / 0.42) * Math.PI) * (1 - b.t / 0.9) : 1; };

  // ================================================================ the leaf beside the chart
  // What it speaks of: a plate that was chosen, the field the reader is in, the field under the pointer, an age, or where to begin
  let seen = null, chosen = null, came = null, dwell = 0, passing = 0;
  const homes = new Map(Object.entries(D.fields).flatMap(([k, F]) => F.figures.flatMap((f) => f.plates.map((p) => [p.id, { id: p.id, field: k, name: p.name, have: p.have, thing: f.draw[0] }]))));
  // the age the sheets are on their way to, or the one on top. On a long way there the leaf turns once, at the start, and not at every sheet
  const bound = () => (reel || grip ? age() : runs.t ? clamp(Math.round(runs.t.to), 0, LAST) : spring ? spring.to : age());
  const subject = () => (at && !out ? (chosen ? { kind: "plate", id: chosen, thing: homes.get(chosen).thing, field: at } : at === "laws" ? { kind: "laws" } : { kind: "inside", id: at, thing: came }) : seen && !reel ? { kind: "field", id: seen.field, thing: seen.thing } : bound() === CQ ? { kind: "chapter", id: beat() } : bound() || reel ? { kind: "age", id: bound() } : { kind: "begin" });
  const aside = leafOf(box, D, o, {
    esc, cap, clamp, washed: (g) => washed(g), still: () => still.matches, wake: () => redraw(), about: (id) => homes.get(id),
    // the fields there were by an age, and which of them are new in it
    studied: (q) => [...(q <= LAST ? [{ id: "physics", fresh: q === LAST }] : []), ...Object.keys(D.fields).filter((k) => k !== "laws" && k !== "physics").map((k) => [k, D.names.filter((n) => n.field === k)]).filter(([, l]) => l.some((n) => on(n, q))).map(([k, l]) => ({ id: k, fresh: Math.max(...l.map((n) => n.on[0])) === q }))],
    today: () => travel(0), watch: () => watch(), beat: (i) => toBeat(i), plate: (id) => choose(id), rate: (name) => LIVES[name] || 1, show: (w) => light(w),
  });
  // On the page of a field, the plates that the one on the leaf stands on and those that stand on it keep their ink, and the rest step back
  const related = (id) => { const p = o.plate && o.plate(id); return new Set(p ? [id, ...Object.keys(p.needs), ...p.opens] : homes.keys()); };
  // what is pointed at on the leaf, on the chart: a plate by the line under its name, a field by its drawings
  function light(w) { for (const a of page.querySelectorAll("a")) a.classList.toggle("near", !!w && !!w.plate && a.getAttribute("href") === "#plates--" + w.plate); if (!at && !grip) point(w && w.field ? w.field : seen ? seen.field : null); }
  // a plate is chosen on the page of its field, and on the leaf a plate of another field may be: then the chart goes there
  function choose(id) {
    if (id && !homes.has(id)) return;
    if (id && at !== homes.get(id).field && !(at === "laws" && D.laws.corners.some((a) => a.plate === id))) { const f = homes.get(id).field; enter(f); }
    chosen = id; const kin = id && related(id);
    for (const a of page.querySelectorAll("a")) { const p = a.getAttribute("href").slice(9); a.classList.toggle("now", p === id); a.classList.toggle("off", !!id && !kin.has(p)); }
    attend();
  }
  const attend = () => { clearTimeout(passing); if (L && L.leaf && !(reel && reel.opening)) aside.tell(subject()); };
  // The pointer has come to rest on something, or has left it. The leaf waits a moment before it turns to that, and longer before it
  // turns away, so that a hand can cross the chart to the leaf without losing what is on it
  function regard(next, wait) { clearTimeout(dwell); if (!L || !L.leaf) return; dwell = setTimeout(() => { if (!alive) return; seen = next; if (!next && !grip) point(null); attend(); }, wait); }

  // ================================================================ colour
  let I = null, washes = [];
  const rgb = (h) => { h = h.trim().replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&"); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const mix = (p, q, u) => { const a = rgb(p), b = rgb(q); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * clamp(u, 0, 1))).join(",")})`; };
  const faint = (p, a) => `rgba(${rgb(p).join(",")},${a})`;
  function readInks() {
    const cs = getComputedStyle(box), v = (n) => cs.getPropertyValue("--" + n).trim();
    I = { paper: v("paper"), ink: v("ink"), ink2: v("ink-2"), muted: v("muted"), rule: v("rule"), rule2: v("rule-2"), hi: v("hi"), mind: v("sx-mind-line"), maths: v("sx-math-line"), ochre: v("th-ochre-line"),
      tone: { matter: v("th-matter"), sea: v("th-sea"), warm: v("th-warm"), life: v("th-life"), mind: v("th-mind"), maths: v("th-maths"), mathsFlat: v("th-maths-flat"), ochre: v("th-ochre") },
      display: v("f-display"), ui: v("f-ui"), caps: v("f-caps") };
    const p = rgb(I.paper); I.dark = p[0] + p[1] + p[2] < 380; I.person = I.ink; I.geo = D.geo; I.screen = screen;
    box.classList.toggle("board", I.dark);
    plates.clear(); washes = []; box.style.setProperty("--edge", mix(I.ink, I.rule2, 0.42)); aside.redraw();
  }
  // a thing is drawn in ink first and coloured afterwards, as a plate was. These are the inks for one with its colour only part of the way on
  function washed(g) {
    const i = Math.round(smooth((g - 0.5) / 0.5) * 12);
    if (i > 11) return I;
    return washes[i] || (washes[i] = Object.assign({}, I, { tone: Object.fromEntries(Object.entries(I.tone).map(([k, v]) => [k, mix(I.paper, v, i / 12)])) }));
  }
  // what the phone shows is this page, running through time
  function screen(c, x, y, w, h, t) {
    const u = w / 100, b = y + h - 22 * u, wash = [["matter", 26, 12], ["matter", 46, 12], ["matter", 78, 12], ["life", 40, 34], ["life", 58, 34], ["sea", 78, 36], ["mind", 60, 57], ["mind", 78, 57], ["mind", 60, 78], ["mind", 78, 76]], n = (t % 8.5) * 2.6 - 0.8;
    c.fillStyle = I.paper; c.fillRect(x, y, w, h); c.strokeStyle = I.mind;
    c.lineWidth = Math.max(0.35, 1.6 * u); c.beginPath(); for (let q = 1; q < 8; q++) { c.moveTo(x + (14 + q * 4) * u, b - (100 + q * 5) * u); c.lineTo(x + 88 * u, b - (100 + q * 5) * u); } c.stroke();
    c.lineWidth = Math.max(0.5, 2.6 * u); c.strokeRect(x + 14 * u, b - 100 * u, 74 * u, 100 * u);
    if (n > 8) { c.fillStyle = I.tone.mind; c.fillRect(x + 19 * u, b - 95 * u, 28 * u, 30 * u); }
    wash.forEach(([t, px, py], i) => { const r = 5.4 * u * clamp(n - i, 0, 1); if (r <= 0) return; c.fillStyle = t === "matter" ? I.ink : t === "mind" ? I.mind : I.tone[t]; c.beginPath(); c.arc(x + px * u, b - py * u, r, 0, TAU); c.fill(); });
  }

  // ================================================================ the drawings: inked once, and printed many times
  // Most of them live, and are inked again so many times a second: what walks more often than what only sways. A stone does not, nor a temple.
  const LIVES = { pendulum: 30, cube: 30, particle: 30, chamber: 30, histories: 24, person: 24, crowd: 24, ant: 24, jellyfish: 24, dinosaur: 24, attractor: 24, eye: 24, book: 24, dna: 20, icosahedron: 20, trefoil: 20, molecule: 16, brain: 16, ship: 16, boat: 16, phone: 14, atom: 13, cell: 13, snowflake: 13, sun: 13, galaxy: 13, violin: 13, leaf: 13, earth: 11, earlierEarth: 11, oceanEarth: 11, youngEarth: 11, tree: 9, searchTree: 2 };
  // and two of them have something to do only now and then
  const RESTS = { particle: (t) => t % 6.2 > 1.4, book: (t) => t % 7.5 > 1.5 };
  const plates = new Map();
  function plateOf(name, s) {
    s = Math.max(4, Math.round(s * 4) / 4);
    const key = name + " " + s;
    let e = plates.get(key);
    if (!e) {
      const x = D.extents[name] || [-0.7, 0.7, -0.7, 0.7], pad = 2.5, l = Math.ceil(-x[0] * s + pad), r = Math.ceil(x[1] * s + pad), u = Math.ceil(-x[2] * s + pad), d = Math.ceil(x[3] * s + pad), cv = document.createElement("canvas");
      cv.width = Math.ceil((l + r) * L.dpr); cv.height = Math.ceil((u + d) * L.dpr);
      e = { name, s, l, u, w: cv.width / L.dpr, h: cv.height / L.dpr, cv, c: cv.getContext("2d"), t: -1 };
      plates.set(key, e);
      ink(e, clock);
    }
    return e;
  }
  function ink(e, t) {
    const c = e.c;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.cv.width, e.cv.height); c.setTransform(L.dpr, 0, 0, L.dpr, e.l * L.dpr, e.u * L.dpr);
    c.save(); things[e.name](c, e.s, 1.2 + t, I); c.restore(); e.t = t;
  }
  // a thing that is whole is printed, and one that is still coming is drawn on the page, stroke by stroke
  function put(c, p) {
    if (p.a <= 0.004 || p.g <= 0) return;
    c.save(); c.globalAlpha *= p.a;
    if (p.g >= 1) { const e = plateOf(p.name, p.base), k = p.s / e.s; c.drawImage(e.cv, p.x - e.l * k, p.y - e.u * k, e.w * k, e.h * k); }
    else { c.translate(p.x, p.y); things[p.name](c, p.s, 1.2 + clock, washed(p.g), p.g); }
    c.restore();
  }

  // ================================================================ where everything goes
  let L = null;
  function measure() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return false;
    // a tablet held upright has the chart of a wide page at its head and the leaf at its foot; on a desk the leaf lies beside the chart
    const stand = W >= 700 && H >= 860 && W <= H * 1.1, wide = stand || W >= 900 && W > H * 1.1, B = wide ? D.wide : D.tall, key = wide ? "wide" : "tall", u = stand ? clamp(W / 900, 0.8, 1.5) : wide ? clamp(Math.min(W / 1360, H / 768), 0.66, 1.75) : clamp(Math.min(W / 393, H / 687), 0.8, 2.1), px = (v, least = 0) => Math.max(least, v * u);
    const dpr = Math.min(3, window.devicePixelRatio || 1), strip = px(wide ? 13 : 12, 11), over = stand ? px(190) : wide ? px(260) : 0, x = px(stand ? 84 : wide ? 96 : 58, 50), top = px(wide ? 26 : 22), step = px(wide ? 15.5 : 14, 12.5), foot = px(wide ? 96 : 104, wide ? 76 : 92);
    const side = wide && !stand ? clamp(W * 0.215, 226, 420) : 0, w = stand ? W - x - LAST * 0.034 * over - px(26) : wide ? W - x - LAST * 0.034 * over - px(38) - side - px(30) : W - x - px(12);
    // the pile leans, and no further than leaves room on the edge of every sheet for what is written there
    const lean = D.sheets.reduce((m, h, q) => (q ? Math.min(m, (1 - (textWidth(h.what, font(strip, "italic")) + textWidth(h.when, font(strip)) + strip * 2.1) / w) / q) : m), wide ? 0.034 : 0.036);
    const lay = (step, lean, head) => { const y = top + step * LAST; return { x, y, w, h: stand ? px(34, 24) + w / D.wide.w * D.wide.h * 1.03 : H - foot - y, step, lean, head, vx: wide ? x + w + over : x + w * 0.94, vy: y - step / lean }; };
    const low = px(6, 5), chart = lay(step, lean, px(wide ? 34 : 26, 24)), field = wide ? lay(step, lean, px(46, 38)) : lay(low, lean * low / step, px(38, 34));
    const kx = chart.w / B.w, ky = (chart.h - chart.head) / B.h, k = Math.min(kx, ky);
    // how far up the chart anything had got to in each age
    const reach = D.sheets.map((_, q) => (q <= OPENS ? 0 : Math.max(0, Math.min(...Object.entries(D.things).filter(([, t]) => on(t, q)).map(([n, t]) => t[key][1] + (D.extents[n] || [0, 0, -0.5])[2] * t[key][2] * k / ky)) - 9)));
    if (!L || L.dpr !== dpr) plates.clear();
    const y1 = chart.y + chart.h, edge = px(26, 18), type = clamp((stand ? 15.2 : 16.2) * u, 14.5, stand ? 17 : 19), leaf = !wide ? null : stand ? { x: edge, y: y1 + px(84, 72), w: W - 2 * edge, h: H - y1 - px(84, 72) - edge * 0.85, type, across: true } : { x: x + w + px(13, 11), y: chart.y + px(12, 10), w: W - x - w - px(13, 11) - edge, h: H - chart.y - px(12, 10) - px(20, 16), type };
    L = { W, H, wide, stand, key, B, u, dpr, x, w, foot, side, chart, field, kx, ky, k, px, reach, leaf,
      name: clamp(B.type * k, wide ? 13 : 12, 27), small: clamp((wide ? 16 : 13) * Math.max(k, u * 0.94), 11.5, 24), title: px(wide ? 32 : 24, 21), gloss: px(wide ? 17 : 14, 12.5), date: px(wide ? 27 : 21, 15), strip };
    unfold(); if (T) T.size(W, H, dpr);
    for (const c of [backC, foreC]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    box.classList.toggle("wide", wide); box.classList.toggle("stand", stand); aside.lay(leaf, dpr);
    box.style.setProperty("--x", x + "px"); box.style.setProperty("--foot", foot + "px"); box.style.setProperty("--u", u.toFixed(4)); box.style.setProperty("--w", w + "px"); box.style.setProperty("--side", side + "px"); box.style.setProperty("--top", chart.y + "px"); box.style.setProperty("--end", chart.x + w + (wide ? LAST * lean * over : 0) + "px"); box.style.setProperty("--base", y1 + "px");
    return true;
  }
  // the frame of the sheet on top, anywhere between the chart and the page of a field
  function ground() {
    const a = L.chart, b = L.field, z = S.z;
    if (z === 0) return a;
    const g = {}; for (const k in a) g[k] = lerp(a[k], b[k], z);
    g.vy = g.y - g.step / g.lean;
    return g;
  }
  // a sheet `d` sheets behind the one on top
  function sheetAt(d, g) { const s = 1 - g.lean * d; return { x: g.vx + (g.x - g.vx) * s, y: g.vy + (g.y - g.vy) * s, w: g.w * s, h: g.h * s, s }; }
  const X = (v) => L.x + v * L.kx, Y = (v, g) => g.y + g.head + v * ((g.h - g.head) / L.B.h);
  const on = (t, q) => q <= t.on[0] && q >= t.on[1];
  const font = (px, kind) => (kind === "caps" ? `400 ${px}px ${I.caps}` : kind === "display" ? `400 ${px}px ${I.display}` : kind === "italic" ? `italic 400 ${px}px ${I.ui}` : `400 ${px}px ${I.ui}`);
  const widths = new Map();
  function textWidth(s, f) { const k = f + s; if (!widths.has(k)) { if (widths.size > 4000) widths.clear(); back.font = f; widths.set(k, back.measureText(s).width); } return widths.get(k); }

  // ================================================================ what there is at a moment
  // A thing begins in the step that brings its first sheet to the top. What begins in the same step comes one after another, from the
  // simplest to the most organised, and what ends makes room before that. All of it follows from the moment alone, so a step can be taken
  // forward or back, or held half way by a finger, and nothing jumps.
  const IDEAS = new Set(["mathematics", "logic", "philosophy"]), OPENS = D.things.eye.on[0], part = (u, a, b) => clamp((u - a) / (b - a), 0, 1), share = 0.42;
  const turning = new Set(Object.keys(D.things).filter((k) => { const T = D.things[k]; return T.on[1] > 0 && Object.values(D.things).some((o) => o.on[0] === T.on[1] - 1 && String(o.tall) === String(T.tall)); }));      // the Earth, which stays where it is and shows another face
  const starts = new Map();
  for (let q = 0; q < LAST; q++) {
    const come = Object.keys(D.things).filter((k) => D.things[k].on[0] === q).sort((a, b) => D.things[b].tall[1] - D.things[a].tall[1]), go = Object.keys(D.things).some((k) => D.things[k].on[1] === q + 1 && !turning.has(k)), a = q === OPENS ? 0.22 : go ? 0.27 : 0.06;
    come.forEach((k, i) => starts.set(k, q === OPENS && IDEAS.has(D.things[k].field) ? 1 - share : a + (1 - share - a) * (come.length > 1 ? i / (come.length - 1) : 0.4)));
  }
  function there(name, t) {
    if (name === "youngEarth" && t >= CQ && S.j < 1) return 0;
    if (name === "stone" && t >= CQ && S.j < 1) return t === CQ ? part(S.j, 0.80, 0.88) : 0;
    const T = D.things[name], b = T.on[0] >= LAST ? (S.axes < 1 ? part(S.axes, 0.45, 1) : 1) : T.on[0] + 1 - t, e = T.on[1] - t;
    if (b <= 0 || e >= 1) return 0;
    const a = starts.get(name) || 0;
    return Math.min(b >= 1 ? 1 : T.on[0] >= LAST ? b : part(b, a, a + share), e <= 0 ? 1 : 1 - part(e, turning.has(name) ? 0.96 : 0, turning.has(name) ? 1 : 0.36));
  }
  const opened = (t) => smooth(part(OPENS + 1 - t, 0.42, 0.86));       // the frame of ideas, out of the first brain that could hold one
  // every drawing at a moment: its place, its height, how much of it there is (g) and how strongly it is printed (a)
  let figures = [];           // on the page of a field: where each figure stands
  function prints(t, g) {
    const out = [], z = S.z, inside = z > 0 && at, stand = new Map(inside ? figures.map((f) => [f.name, f]) : []), heart = inside && heartOf(at), m = opened(t);
    for (const name in D.things) {
      const T = D.things[name], h = there(name, t);
      if (h <= 0 || name === "youngEarth" && rocky(t)) continue;
      const p = T[L.key], base = p[2] * L.k; let x = X(p[0]), y = Y(p[1], g), s = base * (bumps.size ? swell(name) : 1) * (1 + 0.3 * cue(name)) * (1 + 0.075 * lift(T.field));
      if (m < 1 && IDEAS.has(T.field)) { x = lerp(X(L.B.from[0]), x, m); y = lerp(Y(L.B.from[1], g), y, m); s *= m; }      // an idea comes with the frame it stands in
      if (!inside) { const p = { name, x, y, s, base, a: 1 - 0.8 * (faded.get(name) || 0), g: h, field: T.field }; if (turning.has(name)) out.unshift(p); else out.push(p); continue; }      // the older face of the Earth lies under the newer
      const f = stand.get(name);
      if (f) { stand.delete(name); out.push({ name, x: lerp(x, f.x, z), y: lerp(y, f.y, z), s: lerp(s, f.s, z), base: z < 0.5 ? base : f.s, a: 1, g: h, field: at }); }
      else { const k = closer(z), a = 1 - smooth(z * 1.9); if (a > 0) out.push({ name, x: heart.x + (x - heart.x) * k, y: heart.y + (y - heart.y) * k, s: s * k, base, a, g: h, field: T.field, past: true }); }
    }
    let i = 0; for (const f of stand.values()) { const h = part(z, 0.3 + 0.05 * i, 0.92 + 0.02 * Math.min(4, i)); i++; if (h > 0) out.push({ name: f.name, x: f.x, y: f.y, s: f.s, base: f.s, a: 1, g: h, field: at }); }
    return out;
  }
  const closer = (z) => 1 + 0.9 * z;
  // the same going closer, for what is not a drawing. Whatever has gone past the edge of the page is not seen
  function zoomed(c, g) {
    if (!(S.z > 0) || !at) return;
    const h = heartOf(at), k = closer(S.z); within(c, g); c.translate(h.x, h.y); c.scale(k, k); c.translate(-h.x, -h.y);
  }
  const within = (c, g) => { c.beginPath(); c.rect(g.x, g.y + g.head, g.w, g.h - g.head); c.clip(); };
  const heartOf = (id) => { const T = Object.values(D.things).filter((t) => t.field === (D.fields[id].in || id) && t.on[1] === 0).map((t) => t[L.key]), n = T.length || 1; return { x: X(T.reduce((s, p) => s + p[0], 0) / n), y: Y(T.reduce((s, p) => s + p[1], 0) / n, L.chart) }; };
  function namesOn(t, g) {
    const o = [], m = opened(t), carry = (v, from, id) => (m < 1 && IDEAS.has(id) ? lerp(from, v, m) : v);
    for (const n of D.names) { const b = n.on[0] + 1 - t, e = n.on[1] - t, a = Math.min(b >= 1 ? 1 : part(b, n.on[0] === OPENS && IDEAS.has(n.field) ? 0.84 : 0.6, 1), e <= 0 ? 1 : 1 - part(e, 0, 0.3)) * (n.field === "earth" && t >= CQ && S.j < 1 ? (t === CQ ? smooth(part(S.j, 0.95, 1)) : 0) : 1); if (a > 0) o.push({ field: n.field, text: D.fields[n.field].name, x: carry(X(n[L.key][0]), X(L.B.from[0]), n.field), y: carry(Y(n[L.key][1], g), Y(L.B.from[1], g), n.field) + (1 - a) * 5, a: a * (1 - 0.8 * (faded.get("=" + n.field) || 0)), align: n[L.key][2] || "center" }); }
    return o;
  }

  // ================================================================ drawing
  let log = null;             // while the checks are reading the page: where every word was set
  function text(c, s, x, y, f, colour, align, halo) {
    if (c.globalAlpha <= 0.004) return;
    c.font = f; c.textAlign = align || "left"; c.textBaseline = "alphabetic";
    if (log) { const w = c.measureText(s).width, l = align === "right" ? x - w : align === "center" ? x - w / 2 : x, z = parseFloat(f.match(/([\d.]+)px/)[1]), m = c.getTransform(), at = (px, py) => [(m.a * px + m.c * py + m.e) / L.dpr, (m.b * px + m.d * py + m.f) / L.dpr]; log.push({ s, size: z * Math.hypot(m.a, m.b) / L.dpr, a: c.globalAlpha, box: [at(l, y - z * 0.7), at(l + w, y - z * 0.7), at(l + w, y + z * 0.18), at(l, y + z * 0.18)] }); }
    if (halo) { c.lineWidth = halo; c.strokeStyle = I.paper; c.lineJoin = "round"; c.strokeText(s, x, y); }
    c.fillStyle = colour; c.fillText(s, x, y);
  }
  // the reader's mark: a pass of highlighter on paper, a line of yellow chalk on the board. `k` is how far along the hand has got
  function mark(c, s, x, y, f, size, align, k = 1, halo) {
    const w = textWidth(s, f), l = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
    if (halo) { c.font = f; c.textAlign = align || "left"; c.lineWidth = halo; c.strokeStyle = I.paper; c.lineJoin = "round"; c.strokeText(s, x, y); }
    if (k > 0) { c.fillStyle = I.hi; if (I.dark) c.fillRect(l, y + size * 0.2, w * k, Math.max(1.5, size * 0.08)); else c.fillRect(l - size * 0.16, y - size * 0.33, (w + size * 0.32) * k, size * 0.43); }
    return I.dark && k > 0.5 ? I.hi : I.ink;
  }
  function arrow(c, x, y, a, r) { c.beginPath(); c.moveTo(x + Math.cos(a + 2.7) * r, y + Math.sin(a + 2.7) * r); c.lineTo(x, y); c.lineTo(x + Math.cos(a - 2.7) * r, y + Math.sin(a - 2.7) * r); c.stroke(); }
  const rule = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };

  function render() {
    if (!L) return;
    const c = back, g = ground(), t = clamp(S.t, 0, LAST), a = Math.floor(t), f = t - a;
    resting = !busy();
    c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); c.clearRect(0, 0, L.W, L.H);
    if (S.turn < 1) {
      c.globalAlpha = 1;
      for (let q = LAST; q > (f > 0 ? a + 1 : a); q--) sheet(c, q, q - S.t, g);
      top(c, g, a, f);
      chart(c, g, t);
      axes(c, g, t);
    }
    if (S.turn > 0) { c.globalAlpha = smooth(S.turn * 3); c.fillStyle = I.paper; c.fillRect(0, 0, L.W, L.H); c.globalAlpha = 1; leaves(c, t); }
    printAll();
  }
  // at rest the drawings are on a canvas of their own, so that they can live without the page being drawn again
  function printAll() {
    const c = fore;
    c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); c.clearRect(0, 0, L.W, L.H);
    const g = ground(), t = clamp(S.t, 0, LAST);
    spin(g, t);
    if (S.turn < 0.34) { c.globalAlpha = 1 - smooth(S.turn * 3); titles(c, g, t); figure(c, g, t); c.globalAlpha = 1; }
    if (inside()) scene(c, true);
    if (S.turn === 0) moonOf(c, g, t);
    if (S.turn > 0) stood(c, t);
  }
  function figure(c, g, t) {
    const P = prints(t, g), gone = P.filter((p) => p.past);
    if (gone.length) { c.save(); within(c, g); for (const p of gone) put(c, p); c.restore(); }
    for (const p of P) if (!p.past) put(c, p);
    thoughts(c, g, t);
  }

  const paperAt = (far) => mix(I.paper, I.rule, far * (I.dark ? 0.5 : 0.42)), edgeAt = (far) => mix(I.ink, I.rule2, 0.42 + far * 0.5);
  // a sheet that lies behind: its paper, the shadow of the sheet in front of it, and what is written along its edge
  function sheet(c, q, d, g) {
    const r = sheetAt(d, g), n = sheetAt(Math.max(0, d - 1), g), far = clamp(d / LAST, 0, 1), z = S.z;
    c.fillStyle = over === q ? I.paper : paperAt(far); c.fillRect(r.x, r.y, r.w, r.h);
    range(c, q, r, r.h);
    if (over !== q) shade(c, r, n);
    c.strokeStyle = edgeAt(far); c.lineWidth = 0.8; c.strokeRect(r.x, r.y, r.w, r.h);
    label(c, q, r, r.y + g.step / 2, 0, g, L.wide ? 1 : clamp(1 - z * 1.7, 0, 1));
  }
  function shade(c, r, n) {
    const h = n.y - r.y, w = r.x + r.w - n.x - n.w, a = I.dark ? 0.42 : 0.12, tone = (x0, y0, x1, y1) => { const s = c.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, `rgba(12,12,18,${a})`); s.addColorStop(0.35, `rgba(12,12,18,${a * 0.4})`); s.addColorStop(1, "rgba(12,12,18,0)"); return s; };
    if (h > 2.5) { c.fillStyle = tone(0, n.y, 0, n.y - Math.min(h, 13)); c.fillRect(r.x, r.y, r.w, h); }
    if (w > 2.5) { c.fillStyle = tone(n.x + n.w, 0, n.x + n.w + Math.min(w, 13), 0); c.fillRect(n.x + n.w, n.y, w, r.y + r.h - n.y); }
  }
  // how far back a field goes: the reader's mark on the sheets of its time
  function range(c, q, r, h, a = 1) {
    if (!(S.z > 0) || !at || q <= 0 || a <= 0) return;
    const reach = D.fields[at].since - (q - 1), k = clamp(reach, 0, 1) * smooth(S.z * 1.9 - 0.08 * q);
    if (k > 0) { c.globalAlpha = a * (I.dark ? 0.5 : 1); c.fillStyle = I.hi; c.fillRect(r.x, r.y, r.w * k, h); c.globalAlpha = 1; }
  }
  // what a sheet is and its date. On its edge while it lies behind (rise 0), and as it comes to the top they grow into its heading (1)
  function label(c, q, r, mid, rise, g, a, swept = 1) {
    if (a <= 0.01) return;
    const M = dated(q), v = (p, q) => lerp(p, q, rise), big = dateSize(M, g), pad = v(L.strip * 0.62, L.gloss * 0.72), lit = over === q && rise < 0.5;
    const size = v(L.strip, L.gloss), f = font(size, "italic"), right = r.x + r.w - pad, sz = v(L.strip, big), y = mid + sz * 0.32;
    c.save(); c.globalAlpha *= a; const plain = c.globalAlpha;
    if (lit) mark(c, M.what, r.x + pad, mid + size * 0.32, f, size);
    text(c, M.what, r.x + pad, mid + size * 0.32, f, lit && I.dark ? I.hi : lit ? I.ink : I.ink2);
    // the edge has the face for small sizes and the heading the one for large. While one turns into the other both are as wide as each other
    const turn = smooth(rise * 2.5), fd = font(sz, "display"), ft = turn > 0 ? font(sz * textWidth(M.when, fd) / textWidth(M.when, font(sz))) : font(sz);
    if (turn < 1) { c.globalAlpha = plain * (1 - turn); text(c, M.when, right, y, ft, lit || S.z > 0.5 ? I.ink2 : I.muted, "right"); }
    if (turn > 0) { c.globalAlpha = plain * turn; const col = mark(c, M.when, right, y, fd, sz, "right", smooth(rise * 1.6 - 0.6) * swept); text(c, M.when, right, y, fd, col, "right"); }
    c.restore();
  }
  // on the narrowest page a long date is set a little smaller, so that it clears the words beside it
  function dateSize(M, g) { let z = L.date; while (z > 12 && textWidth(M.when, font(z, "display")) + textWidth(M.what, font(L.gloss, "italic")) + L.gloss * 2.44 > g.w) z -= 0.5; return z; }

  // The sheet on top. While an older one is on its way to take its place (`f` of the way), nothing slides over the page: the edge of the
  // older sheet comes forward and opens into the heading, and the words that were there make room for it
  function top(c, g, a, f) {
    const z = S.z, plain = 1 - smooth(z * 1.8), inner = smooth((z - 0.45) / 0.55), y0 = g.y + g.head, right = g.x + g.w, F = at && D.fields[at], pad = L.gloss * 0.72, hair = mix(I.ink, I.rule2, 0.45);
    c.fillStyle = I.paper; c.fillRect(g.x, g.y, g.w, g.h);
    const born = smooth((S.axes - 0.42) / 0.33), read = smooth((S.axes - 0.55) / 0.45);
    if (born <= 0) return;
    if (f > 0) {
      const d = a + 1 - S.t, r = sheetAt(d, g), yb = g.y + g.head * (1 - d), far = d / LAST, e = r.x + r.w, beside = e > right + 0.5;
      if (beside) { c.fillStyle = paperAt(far); c.fillRect(right, r.y, e - right, r.h); shade(c, r, { x: g.x, y: g.y, w: g.w, h: g.h }); }
      c.fillStyle = paperAt(far); c.fillRect(r.x, r.y, r.w, yb - r.y); range(c, a + 1, r, yb - r.y, d * 2 - 1);
      // the heading that is leaving
      const gone = plain * (1 - smooth(f / 0.38));
      if (gone > 0) { c.save(); c.beginPath(); c.rect(g.x, yb, g.w, g.h); c.clip(); label(c, a, { x: g.x, w: g.w }, g.y + g.head * 0.5 + f * g.head * 0.7, 1, g, gone); c.globalAlpha = gone; c.strokeStyle = hair; c.lineWidth = 0.7; rule(c, g.x, y0, right, y0); c.restore(); }
      c.strokeStyle = edgeAt(far); c.lineWidth = 0.8; c.beginPath(); c.moveTo(r.x, yb); c.lineTo(r.x, r.y); c.lineTo(e, r.y); if (beside) { c.lineTo(e, r.y + r.h); c.lineTo(right, r.y + r.h); } else c.lineTo(e, yb); c.stroke();
      c.strokeStyle = hair; c.lineWidth = 0.7; rule(c, r.x, yb, e, yb);
      label(c, a + 1, r, (r.y + yb) / 2, smooth(1 - d), g, L.wide ? lerp(1, plain, 1 - d) : lerp(clamp(1 - z * 1.7, 0, 1), plain, 1 - d));
    } else {
      label(c, a, { x: g.x, w: g.w }, g.y + g.head * 0.5, 1, g, plain * read, read);
      c.strokeStyle = edgeAt(0); c.lineWidth = 0.8; rule(c, g.x, g.y, g.x + g.w * born, g.y);
      c.strokeStyle = hair; c.lineWidth = 0.7; rule(c, g.x, y0, g.x + g.w * born, y0);
    }
    c.strokeStyle = edgeAt(0); c.lineWidth = 0.8; { const y = f > 0 ? g.y + g.head * f : g.y; rule(c, right, g.y + g.h, right, g.y + g.h - (g.y + g.h - y) * born); }
    if (inner > 0 && F) {
      c.save(); c.globalAlpha = inner; const f = font(L.title, "display"), t = font(L.gloss, "italic"), y = g.y + g.head * 0.5 + L.title * 0.31, ty = g.y + g.head * 0.5 + L.gloss * 0.34;
      text(c, F.name, g.x + pad, y, f, I.ink); const col = mark(c, F.time, g.x + g.w - pad, ty, t, L.gloss, "right", inner); text(c, F.time, g.x + g.w - pad, ty, t, col, "right"); c.restore();
    }
  }

  // what is on the page itself: the lines up from the ruler, the frame of ideas, and the names
  function chart(c, g, t) {
    const z = S.z, plain = 1 - smooth(z * 1.8), y0 = g.y + g.head, drawn = smooth((S.axes - 0.3) / 0.7);
    if (plain > 0) { c.save(); zoomed(c, g); c.globalAlpha = plain * drawn; c.strokeStyle = I.rule2; c.lineWidth = 0.7; c.setLineDash([0.7, 4]); c.beginPath(); for (const [x] of D.scale[L.key]) { c.moveTo(X(x), g.y + g.h); c.lineTo(X(x), y0 + 2); } c.stroke(); c.restore(); }
    mind(c, g, opened(t));
    if (plain <= 0) return;
    c.save(); zoomed(c, g);
    // physics covers every size there is, so its name is set in a line from one end of the ruler to the other
    const f = font(L.name, "caps");
    { const y = Y(L.B.line, g), a = X(8 * L.B.w / 323), b = X(L.B.w - 8 * L.B.w / 323), m = (a + b) / 2, w = textWidth("Physics", f), e = L.name * 0.28, far = (b - a) / 2 * drawn, up = lift("physics");
      c.globalAlpha = plain * drawn; c.strokeStyle = I.ink; c.lineWidth = 0.8; c.beginPath(); c.moveTo(m - far, y - e); c.lineTo(m - far, y + e); c.moveTo(m + far, y - e); c.lineTo(m + far, y + e); if (far > w / 2 + e * 2) { c.moveTo(m - far, y); c.lineTo(m - w / 2 - e * 2, y); c.moveTo(m + w / 2 + e * 2, y); c.lineTo(m + far, y); } c.stroke();
      const col = mark(c, "Physics", m, y + L.name * 0.32, f, L.name, "center", up); text(c, "Physics", m, y + L.name * 0.32, f, col, "center"); }
    shore(c, g, plain * drawn, f);
    c.restore();
  }
  // Where physics stands on mathematics. The strip is cut from the squared paper in the frame of ideas, and so is the row there that it was cut from
  function shore(c, g, a, f) {
    const y = Y(L.B.shore, g), h = g.y + g.h - y, w = g.w, n = Math.round(w / (L.B.mind[2] / Math.round(L.B.mind[2] / 11.2) * L.kx)), up = lift("laws");
    c.globalAlpha = a; c.fillStyle = I.tone.mathsFlat; c.fillRect(g.x + 1, y, w - 1.5, h - 1); squares(c, g.x + 1, y, w - 1.5, h - 1, n, 2);
    c.strokeStyle = faint(I.maths, 0.55); c.lineWidth = 0.8; rule(c, g.x, y, g.x + w, y);
    const s = "Mathematical physics", m = g.x + w / 2, b = y + h * 0.5 + L.name * 0.31, wd = textWidth(s, f);
    c.fillStyle = I.tone.mathsFlat; c.fillRect(m - wd / 2 - L.name * 0.5, y + 1, wd + L.name, h - 2.5);
    text(c, s, m, b, f, up > 0 ? mark(c, s, m, b, f, L.name, "center", up) : I.maths, "center");
  }
  const squares = (c, x, y, w, h, n, m) => { c.strokeStyle = faint(I.maths, 0.2); c.lineWidth = 0.6; c.beginPath(); for (let i = 1; i < n; i++) { c.moveTo(x + w * i / n, y); c.lineTo(x + w * i / n, y + h); } for (let i = 1; i < m; i++) { c.moveTo(x, y + h * i / m); c.lineTo(x + w, y + h * i / m); } c.stroke(); };
  // the names, over the threads
  function titles(c, g, t) {
    const z = S.z, plain = (1 - smooth(z * 1.8)) * c.globalAlpha, f = font(L.name, "caps"); if (plain <= 0) return;
    c.save(); zoomed(c, g);
    for (const n of namesOn(t, g)) {
      const idea = IDEAS.has(n.field), up = lift(n.field), own = n.field === "philosophy" ? I.mind : idea ? I.maths : I.ink; c.globalAlpha = plain * n.a;
      const halo = idea ? 0 : L.name * 0.42, col = up > 0 ? mark(c, n.text, n.x, n.y, f, L.name, n.align, up, halo) : own; text(c, n.text, n.x, n.y, f, up > 0.5 ? col : own, n.align, up > 0 ? 0 : halo);
    }
    { const p = D.things.person[L.key], a = 1 - part(t, 0, 0.3); if (a > 0) { c.globalAlpha = plain * a; text(c, "you", X(p[0]), Y(p[1], g) + D.extents.person[2] * p[2] * L.k * (1 + 0.075 * lift("psychology")) - L.small * 0.42, font(L.small, "italic"), I.ink2, "center", 3); } }
    c.restore();
  }

  // The frame of ideas opens out of the brain, on a beam. In a field of ideas it is the whole sheet
  function frameOf(g, m) {
    const [mx, my, mw, mh] = L.B.mind, [bx, by] = L.B.from, z = S.z, into = at && IDEAS.has(at), B = [X(bx), Y(by, g)];
    let r = [lerp(B[0], X(mx), m), lerp(B[1], Y(my, g), m), mw * L.kx * m, (Y(my + mh, g) - Y(my, g)) * m];
    if (into) r = [lerp(r[0], g.x, z), lerp(r[1], g.y + g.head, z), lerp(r[2], g.w, z), lerp(r[3], g.h - g.head, z)];
    return { x: r[0], y: r[1], w: r[2], h: r[3], B, into, a: into ? 1 : 1 - smooth(z * 1.9) };
  }
  function mind(c, g, m) {
    if (m <= 0) return;
    const { x, y, w, h, B, into, a } = frameOf(g, m), z = S.z, beam = a * (1 - smooth(z * 2.2)), wash = I.dark ? 0.62 : 0.46;
    if (a <= 0) return;
    c.save(); if (!into) zoomed(c, g); c.lineJoin = "round"; c.lineWidth = 0.8;
    if (beam > 0) {
      const cx = x + w * 0.6, cy = y + h, fill = c.createLinearGradient(B[0], B[1], cx, cy), edge = c.createLinearGradient(B[0], B[1], cx, cy);
      fill.addColorStop(0, faint(I.tone.mind, 1)); fill.addColorStop(1, faint(I.tone.mind, wash * 0.75)); edge.addColorStop(0, faint(I.mind, 0.95)); edge.addColorStop(1, faint(I.mind, 0.35));
      c.globalAlpha = beam; c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + h); c.lineTo(B[0], B[1]); c.lineTo(x + w, y + h); c.closePath(); c.fill(); c.strokeStyle = edge; c.beginPath(); c.moveTo(x, y + h); c.lineTo(B[0], B[1]); c.lineTo(x + w, y + h); c.stroke();
    }
    c.globalAlpha = a; c.fillStyle = I.paper; c.fillRect(x, y, w, h); c.globalAlpha = a * wash * lerp(1, 0.6, into ? z : 0); c.fillStyle = I.tone.mind; c.fillRect(x, y, w, h);
    // squared paper, with no numbers along it. On the page of a field of ideas there is more of the same
    const lines = a * (into ? 1 - 0.35 * z : 1) * smooth(m * 2 - 0.6);
    if (lines > 0) {
      const [, , W, H] = L.B.mind, n = Math.round(W / 11.2), d = W * L.kx * m / n, e = H * L.ky * m / Math.round(n * H * L.ky / (W * L.kx));
      c.globalAlpha = lines; c.strokeStyle = faint(I.tone.mind, 0.85); c.lineWidth = 0.6; c.beginPath(); for (let u = x + d; u < x + w - 1; u += d) { c.moveTo(u, y); c.lineTo(u, y + h); } for (let v = y + e; v < y + h - 1; v += e) { c.moveTo(x, v); c.lineTo(x + w, v); } c.stroke(); c.lineWidth = 0.8;
    }
    if (lines > 0) { const [px, py, pw, ph, n, r] = cut(); c.globalAlpha = lines * (into ? 1 - z : 1) * smooth(m * 3 - 2) * smooth(2 - S.t); if (c.globalAlpha > 0) { const x0 = X(px), y0 = Y(py, g), w0 = pw * L.kx, h0 = Y(py + ph, g) - y0; c.fillStyle = I.tone.maths; c.fillRect(x0, y0, w0, h0); squares(c, x0, y0, w0, h0, n, r); } }
    c.globalAlpha = a * (into ? 1 - z : 1); c.strokeStyle = I.mind; c.strokeRect(x, y, w, h);
    const t = a * (1 - smooth(z * 2.4)) * smooth((m - 0.7) / 0.3);
    if (t > 0) { c.globalAlpha = t; text(c, "ideas have no size", x + w / 2, y + L.small * 1.12, font(L.small, "italic"), I.mind, "center"); }
    c.restore();
  }
  // something is always on its way from the brain to the frame
  function thoughts(c, g, t) {
    const m = opened(t), k = (1 - smooth(S.z * 3)) * smooth(m * 2 - 1), N = 7;
    if (k <= 0) return;
    const { x, y, w, h, B, into } = frameOf(g, m), ray = (i, a, b) => { const e = x + w * (0.05 + 0.9 * i / (N - 1)); c.beginPath(); c.moveTo(lerp(B[0], e, a), lerp(B[1], y + h, a)); c.lineTo(lerp(B[0], e, b), lerp(B[1], y + h, b)); c.stroke(); return Math.hypot(e - B[0], y + h - B[1]); };
    c.save(); if (!into) zoomed(c, g); c.globalAlpha = k; c.lineCap = "round";
    for (let i = 0; i < N; i++) {
      c.strokeStyle = faint(I.mind, 0.2); c.lineWidth = 0.6; const len = ray(i, 0.06, 1);
      if (still.matches) continue;
      const u = L.k, run = len + 40 * u, p = (clock * 34 * u + (i * 0.618 % 1) * run) % run, a = clamp((p - 12 * u) / len, 0.06, 1), b = clamp(p / len, 0.06, 1);
      if (b > a) { c.strokeStyle = faint(I.mind, 0.9); c.lineWidth = Math.max(0.9, 1.05 * u); ray(i, a, b); }
    }
    c.restore();
  }

  // The three axes and their names. They belong to the page and not to a sheet, so they stay as they are while the ages go by. Only
  // complexity is drawn no further up than anything had got to by then
  function axes(c, g, t) {
    const z = S.z, F = at && D.fields[at], ideas = at && IDEAS.has(at), n = S.axes, r = L.px(8, 7), chart = clamp(1 - z * 2, 0, 1), inner = clamp(z * 2 - 1, 0, 1), far = sheetAt(LAST - S.t, g), A = Math.atan2(-g.step, g.lean * (g.vx - g.x)), sizeless = ideas ? 1 - z : 1;
    const across = smooth(n / 0.45), up = smooth((n - 0.25) / 0.45), away = smooth((n - 0.5) / 0.5), x1 = g.x + g.w * across, y0 = g.y + g.h, a = Math.floor(t), to = lerp(L.reach[a], L.reach[Math.min(LAST, a + 1)], smooth(t - a)), tip = g.y + g.head * 0.42, high = lerp(lerp(tip, Y(to, g), clamp(to / 30, 0, 1)), tip, z), y1 = y0 - (y0 - high) * up;
    c.save(); c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = edgeAt(0); c.lineWidth = 0.8; if (up > 0) rule(c, g.x, y1, g.x, y0 - g.h * up);
    c.strokeStyle = I.ink; c.lineWidth = Math.max(1.8, 2 * Math.min(1.5, L.u));
    if (up > 0) { rule(c, g.x, y0, g.x, y1); if (n >= 1 || up > 0.98) arrow(c, g.x, y1, -Math.PI / 2, r); }
    c.save(); c.globalAlpha = 0.25 + 0.75 * sizeless; rule(c, g.x, y0, x1, y0); c.globalAlpha = sizeless; if (across > 0.98) arrow(c, x1 + 1, y0, 0, r); c.restore();
    const reach = Math.hypot(far.x - g.x, far.y - g.y);
    if (reach > r) { rule(c, g.x, g.y, far.x, far.y); if (chart > 0) { c.globalAlpha = chart; arrow(c, far.x, far.y, A, r); c.globalAlpha = 1; } }
    c.restore();
    const f = font(L.title, "display"), i = font(L.gloss, "italic"), gap = L.gloss * 0.7, say = (w, one, two) => { if (chart > 0) { c.globalAlpha = w * chart; text(c, one, 0, 0, i, I.muted); } if (inner > 0 && two) { c.globalAlpha = w * smooth(inner * 2); const col = mark(c, two, 0, 0, i, L.gloss, "left", smooth(inner)); text(c, two, 0, 0, i, col); } c.globalAlpha = 1; };
    // scale, along the foot
    // (in a field there are no marks on the ruler, so on a narrow page the name moves up into their place)
    c.save(); c.translate(g.x, y0 + (L.wide ? L.px(58, 46) : lerp(L.px(43, 38), L.px(29, 25), z))); c.globalAlpha = across * (0.3 + 0.7 * sizeless); text(c, "Scale", 0, 0, f, I.ink); c.translate(textWidth("Scale", f) + gap, 0); say(across, "how large a thing is", F && F.scale); c.restore();
    // complexity, up the side
    c.save(); c.translate(g.x - L.px(L.wide ? 42 : 30, L.wide ? 32 : 26), y0); c.rotate(-Math.PI / 2); c.globalAlpha = up; text(c, "Complexity", 0, 0, f, I.ink); c.translate(textWidth("Complexity", f) + gap, 0); say(up, "how organised a thing is", F && F.complexity); c.restore();
    // time, back into the page. It is named for as long as one sheet lies behind
    const tw = textWidth("Time", f), gl = textWidth("how long ago", i), named = smooth(reach / (Math.hypot(g.step, g.lean * (g.vx - g.x)) * 0.9));
    if (named > 0) { c.save(); c.translate(g.x, g.y); c.rotate(A); c.translate(L.px(6), -L.px(9, 7)); c.globalAlpha = away * named; text(c, "Time", 0, 0, f, I.ink); c.globalAlpha = away * chart * smooth((reach - tw - gap - gl * 0.86) / (gl * 0.2)); text(c, "how long ago", tw + gap * 0.9, 0, i, I.muted); c.restore(); }
    // the marks along the two rulers. In a field on a wide page every figure has its own
    const m = font(L.small, "italic"), e = L.px(5, 4); c.strokeStyle = I.ink; c.lineWidth = 1;
    if (inner > 0 && L.wide && !ideas) for (const f of figures) { if (!f.mark) continue; c.globalAlpha = inner; const x = f.box[0] + f.box[2] / 2; rule(c, x, y0, x, y0 + e); text(c, f.mark, x, y0 + e + L.small * 1.02, m, I.ink2, "center"); }
    c.globalAlpha = 1;
    if (chart <= 0) return;
    for (const [x, s] of D.scale[L.key]) { const k = chart * smooth((n - x / L.B.w * 0.4 - 0.1) / 0.15); if (k <= 0) continue; c.globalAlpha = k; rule(c, X(x), y0, X(x), y0 + e); text(c, s, X(x), y0 + e + L.small * 1.02, m, I.ink2, "center"); }
    for (const [v, s] of D.levels[L.key]) { const k = chart * smooth((n - (1 - v / L.B.h) * 0.4 - 0.35) / 0.15) * (0.32 + 0.68 * smooth((v + 34 - to) / 44)); if (k <= 0) continue; c.globalAlpha = k; c.save(); c.translate(g.x - L.small * 0.62, Y(v, g)); c.rotate(-Math.PI / 2); text(c, s, 0, 0, m, I.ink2, "center"); c.restore(); }
    c.globalAlpha = 1;
  }

  // ================================================================ the threads (threads.js)
  // What is on the chart now that stands where `name` does: the Earth has had four faces, and they are one thing to a thread
  const FACES = ["earth", "earlierEarth", "oceanEarth", "youngEarth"], LINKS = THREADS.links.filter(([c]) => c === "earth" || !FACES.includes(c));
  const stands = (name, q) => (name === "earth" ? FACES.find((n) => on(D.things[n], q)) : on(D.things[name], q) ? name : null), since = (name) => (name === "earth" ? 6 : D.things[name].on[0]);
  const LOOP = LINKS.length, LAWS = LOOP + 1, STAND = LAWS + 3, beings = Object.keys(D.things).filter((n) => !FACES.includes(n) || n === "earth");
  const state = Array.from({ length: STAND + beings.length }, () => [0, 0, 0]);       // grown, drawn together, faded
  let aims = null, waited = 0;
  // the part of the frame of ideas that the strip under physics was cut from
  function cut() { const [x, y, w, h] = L.B.mind, n = Math.round(w / 11.2), d = w / n, r = Math.max(2, Math.round(n * h * L.ky / (w * L.kx))), e = h / r, up = Math.round(r * 0.42); return L.wide ? [x, y + h - e, d * 9, e, 9, 1] : [x, y + e * up, d, e * (r - up), 1, r - up]; }
  const bell = (i) => { const h = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }; return [h(i), h(i + 0.37), h(i + 0.71), h(i + 0.13)]; };
  function weave() {
    if (!T) return;
    const W = L.B.w, H = L.B.h, out = [], many = L.wide ? 1 : 0.66, g = L.chart, sx = g.w / W, sy = (g.h - g.head) / H, u = (p) => [p[0] / W, p[1] / H], tone = (f) => (f === "mathematics" || f === "logic" ? 2 : ["physics", "chemistry", "earth"].includes(f) ? 0 : f === "life" ? 1 : 3);
    const strand = (o) => out.push(Object.assign({ sa: [0, 0], sb: [0, 0], width: 0.7 }, o));
    LINKS.forEach(([child, parent, beam], j) => {
      const C = D.things[child], A = D.things[parent], c = C[L.key], a = A[L.key], dx = c[0] - a[0], dy = c[1] - a[1], up = Math.max(0, -dy), long = Math.hypot(dx * sx, dy * sy), n = Math.round((beam ? 7 : 13 + long / 24) * many), Q = since(child);
      for (let i = 0; i < n; i++) {
        const [r1, r2, r3, r4] = bell(j * 31.7 + i * 1.93), side = r4 - 0.5, S1 = [(r1 - 0.5) * a[2] * 0.8, -(0.1 + r2 * 0.32) * a[2]], S2 = [(r3 - 0.5) * c[2] * 0.8, (beam ? 0.45 : 0.1 + r2 * 0.32) * c[2]];
        let from = a, p1, p2;
        if (beam) { from = L.B.from; S1[0] = S1[1] = 0; p1 = [from[0] + dx * 0.33, from[1] + dy * 0.33]; p2 = [from[0] + dx * 0.7, from[1] + dy * 0.8]; }
        else { const bow = up > 150 && Math.abs(dx) < up * 0.3 ? up * 0.24 : 0, rise = up * 0.5 + Math.abs(dx) * 0.10 + 10; p1 = [a[0] + dx * 0.12 + bow, a[1] - rise]; p2 = [c[0] - dx * (up > 60 ? 0.1 : 0.4) + bow, c[1] + up * 0.5 - (up > 60 ? 0 : Math.abs(dx) * 0.06)]; }
        strand({ a: u(from), b: u(c), c: u(p1), d: u(p2), sa: u(S1), sb: u(S2), qa: Math.min(LAST, Q + 1), qb: Q, link: j, amp: beam ? 5 : Math.min(long * (0.05 + 0.12 * r3), 78) , shade: beam ? 0.3 : 0.13 + 0.17 * r2 * r2, inks: [tone(A.field), tone(C.field)] });
      }
    });
    // mathematics comes down out of the frame and becomes the ground: only what leaves the cut row, and no more
    { const [x, y, w, h] = cut(), n = Math.round(34 * many), foot = L.B.shore + 1, deep = H - foot;
      for (let i = 0; i < n; i++) { const [r1, r2, r3, r4] = bell(900 + i * 2.3), x0 = x + w * ((i + 0.5) / n), end = [W * (0.12 + 0.86 * r1), foot + deep * r2], left = 7 + (W * 0.05) * (i / n); strand({ a: u([x0, y + h]), c: u([left, y + h + (H - y - h) * 0.55]), d: u([left + 4, foot + deep * 0.5]), b: u(end), qa: 1, qb: 0, link: LOOP, amp: 3 + 8 * r3, shade: 0.42, inks: [2, 2] }); } }
    // the two births of the chapter: a cloud out of the galaxy, and the Earth out of what goes round the Sun
    { const A = stageAt(), v = (x, y) => [(x - g.x) / g.w, (y - g.y - g.head) / (g.h - g.head)], G = v(...A.galaxy), C = v(A.cx, A.cy), N = v(A.sun[0], A.sun[1]);
      for (const [link, a, b, wide] of [[LAWS + 1, G, C, 0.9], [LAWS + 2, N, C, 0.35]]) for (let i = 0; i < 30 * many; i++) { const [r1, r2, r3, r4] = bell(link * 7 + i * 1.3); strand({ a, b, c: [a[0] - 0.02, a[1] - 0.28], d: [b[0] + 0.24, b[1] - 0.02], sa: [(r1 - 0.5) * 0.02, (r2 - 0.5) * 0.02], sb: [(r3 - 0.5) * wide * A.R / g.w, (r4 - 0.5) * wide * A.R / g.h], qa: CQ, qb: CQ, link, amp: 26, shade: 0.3, inks: [0, 0] }); } }
    // what stands still while the ages go by is a thread that runs straight back. It is seen when the pages turn
    beings.forEach((name, j) => { const C = D.things[name], c = u(C[L.key]), Q = since(name), young = C.on[1]; for (let i = 0; i < 6; i++) { const [r1, r2, r3] = bell(400 + j * 9.1 + i), s = u([(r1 - 0.5) * C[L.key][2] * 0.5, (r2 - 0.5) * C[L.key][2] * 0.5]); strand({ a: c, b: c, c, d: c, sa: s, sb: s, qa: Q, qb: young, link: STAND + j, amp: 2 + 4 * r3, shade: 0.3, inks: [tone(C.field), tone(C.field)] }); } });
    T.lay(out);
  }
  // On the page of a field the threads run between its plates, from each to those that lean on it
  let kinds = [], wovenFor = null;
  function weavePlates() {
    if (!T || !at) return; wovenFor = at; kinds = []; const out = [], g = L.field, H = g.h - g.head, o0 = stage.getBoundingClientRect(), spots = new Map(), u = (p) => [(p[0] - g.x) / g.w, (p[1] - g.y - g.head) / H];
    for (const e of page.querySelectorAll("a[href^='#plates--']")) { const s = e.querySelector("em") || e, l = Array.from(s.getClientRects()), a = l[0], b = l[l.length - 1]; if (a && !spots.has(e.getAttribute("href").slice(9))) spots.set(e.getAttribute("href").slice(9), { l: a.left - o0.left - 5, r: Math.max(...l.map((r) => r.right)) - o0.left + 5, y: (a.top + b.bottom) / 2 - o0.top }); }
    const ink = at === "mathematics" || at === "logic" ? 2 : ["physics", "chemistry", "earth", "laws"].includes(at) ? 0 : at === "life" ? 1 : 3;
    for (const [id, B] of spots) for (const need of Object.keys((o.plate && o.plate(id) || { needs: {} }).needs)) {
      const A = spots.get(need); if (!A || at === "laws" || kinds.length > 100) continue; const j = kinds.push([need, id]) - 1, over = B.l - A.r, back = A.l - B.r, a = over > 0 ? [A.r, A.y] : back > 0 ? [A.l, A.y] : [A.r, A.y], b = over > 0 ? [B.l, B.y] : [B.r, B.y], same = over <= 0 && back <= 0, dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy), k = same ? Math.max(12, Math.min(90, 26 + long * 0.32, (g.x + g.w - Math.max(a[0], b[0])) * 1.1)) : dx * 0.5, n = L.wide ? 13 : 9;
      for (let i = 0; i < n; i++) { const [r1, r2, r3] = bell(j * 17.3 + i * 1.7); out.push({ a: u(a), b: u(b), c: u([a[0] + k, a[1] + dy * 0.05]), d: u([same ? b[0] + k : b[0] - k, b[1] - dy * 0.05]), sa: [0, (r1 - 0.5) * 9 / H], sb: [0, (r2 - 0.5) * 9 / H], qa: 0, qb: 0, link: j, amp: Math.min(46, long * (0.05 + 0.12 * r3)), width: 0.7, shade: 0.16 + 0.12 * r1, inks: [ink, ink] }); }
    }
    T.lay(out); plied = kinds.map(() => [0, 0, 0]);
  }
  let plied = [];
  function spinPlates() {
    const g = L.field, f = { o: [g.x, g.y + g.head], u: [g.w, 0], v: [0, g.h - g.head], z: 1 }, k = part(S.z, 0.62, 1), ink = I.dark ? "#a9c592" : "#4d6b35"; let still2 = true;
    plied.forEach((s, j) => { const own = chosen && kinds[j].includes(chosen); for (const [i, w] of [[1, own ? 1 : 0], [2, chosen && !own ? 1 : 0]]) { s[i] += (w - s[i]) * (still.matches ? 1 : 0.14); if (Math.abs(w - s[i]) > 0.01) still2 = false; } s[0] = k; });
    T.draw({ frames: D.sheets.map(() => f), links: plied, inks: [I.ink, ink, I.maths, I.mind].map((h) => rgb(h).map((v) => v / 255)), sec: still.matches ? 0 : clock, loose: 1, dpr: L.dpr, turned: 0, now: 0, heart: [0, 0, 1, k], dense: I.dark ? 1.15 : 1, clip: [g.x + 1, g.y + g.head, g.w - 1.5, g.h - g.head] });
  }
  // Which threads belong to what is pointed at: those it came by, those they came by, and so on back to the first particles
  function descent(names, q) {
    const kin = new Map(), things = new Map(names.map((n) => [n, 0])); let edge = names.map((n) => [n, 0]);
    while (edge.length) { const next = []; for (const [name, k] of edge) LINKS.forEach(([c, p], j) => { if (c !== (FACES.includes(name) ? "earth" : name) || !stands(p, q)) return; if (!kin.has(j)) kin.set(j, k); const real = stands(p, q); if (!things.has(real)) { things.set(real, k + 1); next.push([real, k + 1]); } }); edge = next; }
    for (const [n, k] of things) { const j = beings.indexOf(FACES.includes(n) ? "earth" : n); if (j >= 0) kin.set(STAND + j, k); }
    return { kin, things };
  }
  function trace(field, name) {
    if (at || !field) { name = null; field = null; }
    if (field === tracedField && (name || null) === traced) return;
    tracedField = field; traced = name || null; aims = null; waited = 0;
    if (field) {
      const q = age(), all = Object.keys(D.things).filter((n) => D.things[n].field === field && on(D.things[n], q));
      if (field === "laws") aims = { kin: new Map([[LOOP, 0]]), things: new Map([["icosahedron", 0], ["tokens", 0]]), names: new Set(["mathematics"]) };
      else if (field === "physics" && !name) aims = null;
      else { if (!traced) traced = all.sort((a, b) => D.things[b][L.key][2] - D.things[a][L.key][2])[0] || null; aims = descent(name ? [name] : all, q); aims.names = new Set([field, ...[...aims.things.keys()].map((n) => D.things[n].field)]); if (field === "mathematics") aims.kin.set(LOOP, 0); traced = traced && name ? name : traced; if (!name) tracedName = traced; }
    }
    pulling = true; wake(); if (L && !L.leaf) speak();
  }
  let tracedName = null;
  // the threads draw together one generation after another, from the thing back to where it began
  function pull(dt) {
    if (!pulling) return; waited += dt; let moving = false;
    const to = (v, w, k) => { const n = still.matches ? w : v + (w - v) * (1 - Math.exp(-dt * k)); if (Math.abs(w - n) < 0.004) return w; moving = true; return n; };
    state.forEach((s, j) => { const gen = aims && aims.kin.get(j), own = gen !== undefined && gen !== null, late = own && waited < gen * 0.13; if (late) moving = true; s[1] = to(s[1], own && !late ? 1 : 0, own ? 7 : 4); s[2] = to(s[2], aims && !own ? 1 : 0, 6); });
    for (const n of Object.keys(D.things)) { const v = to(faded.get(n) || 0, aims && !aims.things.has(n) ? 1 : 0, 6); if (v) faded.set(n, v); else faded.delete(n); }
    for (const n of D.names) { const k = "=" + n.field, v = to(faded.get(k) || 0, aims && !aims.names.has(n.field) ? 1 : 0, 6); if (v) faded.set(k, v); else faded.delete(k); }
    pulling = moving;
  }
  const lead = (name, t) => { const Q = since(name), b = Q + 1 - t, e = D.things[name].on[1] - t, a = starts.get(name) || 0; if (t >= CQ && S.j < 1 && (name === "earth" || name === "stone")) return t > CQ ? 0 : name === "earth" ? smooth(part(S.j, 0.93, 1)) : smooth(part(S.j, 0.74, 0.84)); return Q >= LAST ? 1 : smooth(clamp(b / Math.max(0.3, a + share * 0.75), 0, 1)) * (e <= 0 ? 1 : 1 - part(e, 0, 0.4)); };
  let lastT = 0, hurry = 0;
  function spin(g, t) {
    if (!T) return;
    if (at && S.z > 0.6) { if (wovenFor !== at) weavePlates(); spinPlates(); return; }
    if (wovenFor) { wovenFor = null; weave(); }
    const z = S.z, k = S.turn, m = opened(t), life = I.dark ? "#a9c592" : "#4d6b35", v = Math.abs(S.t + S.j - lastT); lastT = S.t + S.j; hurry += (Math.min(1, v * 14) - hurry) * 0.12;
    LINKS.forEach(([c, , beam], j) => { state[j][0] = lead(c, t) * (beam ? smooth(m * 3 - 2) : 1); }); state[LOOP][0] = Math.max(lead("icosahedron", t), lead("tokens", t)) * smooth(m * 3 - 2);
    beings.forEach((n, j) => { state[STAND + j][0] = k > 0 ? 2 * smooth(k * 2 - 0.6) : 0; });
    const flat = { o: [g.x, g.y + g.head], u: [g.w, 0], v: [0, g.h - g.head], z: 1 }, frames = D.sheets.map((_, q) => (k > 0 ? Object.assign(between(flat, L.turned[q], glide(k)), { z: lerp(1, 0.4 * L.turned[q].a, glide(k)) }) : flat)), h = at ? heartOf(at) : { x: 0, y: 0 };
    const lit = inside() ? links(g) : state;
    T.draw({ frames, links: lit, inks: [I.ink, life, I.maths, I.mind].map((h) => rgb(h).map((v) => v / 255)), sec: still.matches ? 0 : clock, loose: 1 + 0.9 * hurry, dpr: L.dpr, turned: smooth(k * 2 - 1), now: t, heart: [h.x, h.y, closer(z), (1 - smooth(z * 1.9)) * smooth(S.axes * 2 - 1)], dense: I.dark ? 1.15 : 1, clip: k > 0 ? null : [g.x + 1, g.y + g.head, g.w - 1.5, g.h - g.head] });
    if (inside()) scene(null, false); else if (rocky(S.t)) { const st = settled(); show.draw(Object.assign(staging(), { stage: st })); }
  }

  // ================================================================ a chapter: what happens on one sheet (chapter-earth.js)
  // Scrolling comes to its sheet, goes through it from 0 to 1, and goes on to the next. In between it can rest anywhere
  const CHAPTER = EARTH_CHAPTER, CQ = CHAPTER.sheet, LONG = CHAPTER.long;
  let show = null; if (T) try { show = earthChapter(T.gl); } catch (e) { console.warn("The chapter is not drawn: " + e.message); }
  const midway = () => S.t === CQ && S.j > 0 && S.j < 1, inside = () => S.t === CQ && S.j < 1 && S.z === 0 && !at && S.turn === 0, beat = () => { let i = 0; while (i < CHAPTER.beats.length - 1 && S.j >= CHAPTER.beats[i + 1][0]) i++; return i; };
  // one length for everything a finger can go along: the sheets, and the chapter between two of them
  const asY = () => (S.t < CQ ? grasp(S.t) : S.t > CQ ? grasp(S.t) + LONG : CQ + (1 - S.j) * LONG);
  function setY(v) { if (v <= CQ) { S.t = follow(v); S.j = 1; } else if (v >= CQ + LONG) { S.t = follow(v - LONG); S.j = 0; } else { S.t = CQ; S.j = 1 - (v - CQ) / LONG; } }
  function drift(dt) { if (!coast) return; setY(asY() + coast.v * dt); coast.v *= Math.exp(-dt * 2.6); if (!midway()) { const v = coast.v; coast = null; letGo(S.t, v); } else if (Math.abs(coast.v) < 0.04) coast = null; }
  function stepIn(d) { if (S.t !== CQ || runs.t || (d > 0 ? S.j <= 0 : S.j >= 1)) return false; const to = clamp((runs.j ? runs.j.to : S.j) - d * 0.04, 0, 1); halt(); run("j", to, 420, settle); return true; }
  function watch() { const go = () => run("j", 1, 34000 * (1 - S.j), (v) => v); halt(); if (S.t !== CQ) { travel(CQ); return; } if (still.matches) { toBeat((beat() + 1) % CHAPTER.beats.length); return; } if (S.j > 0.98) run("j", 0, 1500, glide, go); else go(); speak(); }
  function toBeat(i) { halt(); const b = CHAPTER.beats, to = i === b.length - 1 ? 1 : lerp(b[i][0], b[i + 1][0], 0.45); run("j", to, 500 + 2600 * Math.abs(to - S.j), glide); }
  // the date on the heading runs with it
  function dated(q) { const M = D.sheets[q]; if (q !== CQ || S.t !== CQ) return M; if (S.j >= 1) return Object.assign({}, M, { when: "4.6 to 3.8 billion years ago" }); const d = CHAPTER.dates; let i = 1; while (d[i][0] < S.j && i < d.length - 1) i++; const v = lerp(d[i - 1][1], d[i][1], part(S.j, d[i - 1][0], d[i][0])); return Object.assign({}, M, { when: `${v.toFixed(2)} billion years ago` }); }
  // where it plays: in the paper above matter, which is empty in that age
  function stageAt() {
    const g = L.chart, y0 = g.y + g.head, y1 = Y(L.wide ? 262 : 232, g), room = y1 - y0, p = (n) => { const q = D.things[n][L.key]; return [X(q[0]), Y(q[1], g), q[2] * L.k]; };
    return { cx: g.x + g.w * (L.wide ? 0.44 : 0.5), cy: y0 + room * 0.52, R: Math.min(g.w * (L.wide ? 0.37 : 0.47), room * 0.98), re: Math.min(g.w * 0.155, room * 0.29), sun: p("sun"), earth: p("youngEarth"), galaxy: p("galaxy").slice(0, 2) };
  }
  // the other scales answer: ice beyond the reach of the Sun, stone from the first crust, molecules from what fell last
  const CUES = { snowflake: [0.37, 0.47], stone: [0.82, 0.90], molecule: [0.885, 0.955], atom: [0.255, 0.33] };
  const cue = (n) => { const c = CUES[n]; return c && inside() ? Math.sin(part(S.j, c[0], c[1]) * Math.PI) : 0; };
  function links() {
    const j = S.j, all = state.map((s) => s.slice()); LINKS.forEach(([c], i) => { const k = cue(c); if (k > 0) all[i][1] = Math.max(all[i][1], k); });
    all[LAWS + 1] = [smooth(part(j, 0, 0.05)) * (1 - smooth(part(j, 0.07, 0.16))), 0.25, 0]; all[LAWS + 2] = [smooth(part(j, 0.50, 0.57)) * (1 - smooth(part(j, 0.9, 0.97))), smooth(part(j, 0.52, 0.6)) * 0.85, 0]; return all;
  }
  const staging = () => { const h = (v) => rgb(v).map((x) => x / 255), A = stageAt(), g = L.chart; return { dpr: L.dpr, px: L.wide ? Math.max(1, L.u) : 0.85, many: L.wide ? 13000 : 7500, head: [g.y, g.y + g.head], from: [A.galaxy[0], A.galaxy[1], 9 * L.k], inks: { ink: h(I.ink), paper: h(I.paper), warm: h(I.tone.warm), hot: h(I.dark ? "#f08a3c" : "#e8762c"), stone: h(I.tone.matter), cold: h(I.dark ? "#8fc3e6" : "#3f7fa8") } }; };
  // the same Earth stays on the chart when the chapter is over, until it shows its next face
  const rocky = (t) => show && S.z === 0 && !S.turn && !at && !faded.size && t <= CQ && t > CQ - 0.96 && !(t === CQ && S.j < 1);
  function settled() { const A = stageAt(); A.earth[2] *= 1 + 0.075 * lift("earth"); const st = earthStage(1, still.matches ? 3 : clock % 600, A); return st; }
  let scenery = null;
  function scene(c, top) {
    const A = stageAt(), sec = still.matches ? 3 : clock % 600;
    if (!top) {
      if (!show) return; const st = scenery = earthStage(S.j, sec, A);
      show.draw(Object.assign(staging(), { stage: st }));
      return;
    }
    const st = scenery; if (!st || !c) return; const { S: Y0, planets, go } = st, shown = 1 - smooth(part(go, 0.75, 1));
    if (shown > 0) {
      c.save(); c.globalAlpha = shown;
      const planet = (p) => { if (p.g <= 0.02) return; const r = Math.max(0.8, p.r), a = Math.atan2(Y0.y - p.y, Y0.x - p.x); c.lineWidth = Math.min(1.1, 0.5 + r * 0.06); c.strokeStyle = I.ink; if (p.k === 5) { c.beginPath(); c.ellipse(p.x, p.y, r * 2.1, r * 0.72, -0.3, 0, TAU); c.stroke(); } c.fillStyle = p.k > 3 ? I.tone.sea : p.k === 2 ? I.tone.warm : I.tone.matter; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill(); c.save(); c.clip(); for (let i = -4; i < 5; i++) { const u = i / 4.5 * r, l = Math.sqrt(Math.max(0, r * r - u * u)), sx = -Math.cos(a), sy = -Math.sin(a); c.beginPath(); c.moveTo(p.x - sy * u + sx * r * 0.12, p.y + sx * u + sy * r * 0.12); c.lineTo(p.x - sy * u + sx * l, p.y + sx * u + sy * l); if (r > 3) c.stroke(); } c.restore(); c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.stroke(); };
      for (const p of planets) if (p.z < 0 && !(p.k === 2 && st.E.on)) planet(p);
      if (st.sun > 0) { c.save(); c.translate(Y0.x, Y0.y); things.sun(c, lerp(0.34 * Y0.R, A.sun[2], go), 1.2 + clock, washed(st.sun), st.sun); c.restore(); }
      for (const p of planets) if (p.z >= 0 && !(p.k === 2 && st.E.on)) planet(p);
      c.restore();
    }
  }
  // from then on the Earth has its Moon
  function moonOf(c, g, t) {
    if (t > CQ || t === CQ && S.j < 1 || rocky(t)) return; const p = D.things.earth[L.key], a0 = 0.6 + ((still.matches ? 3 : clock % 600) * 0.9 + 34) * 0.42, r = p[2] * L.k / 2 * (1 + 0.075 * lift("earth")), x = X(p[0]) + Math.cos(a0) * 1.588 * r + Math.sin(a0) * 0.1 * r, y = Y(p[1], g) + Math.sin(a0) * 0.486 * r - Math.cos(a0) * 0.24 * r, m = r * 0.2, a = (1 - smooth(S.z * 1.9)) * (1 - 0.8 * (faded.get("earth") || 0));
    if (a <= 0 || Math.sin(a0) < 0 && Math.hypot(x - X(p[0]), y - Y(p[1], g)) < r) return; c.save(); zoomed(c, g); c.globalAlpha = a; c.fillStyle = I.tone.matter; c.beginPath(); c.arc(x, y, m, 0, TAU); c.fill(); c.strokeStyle = I.ink; c.lineWidth = 0.9; c.stroke(); c.save(); c.clip(); c.lineWidth = 0.7; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(x + m * 0.15, y + i * m * 0.3); c.lineTo(x + m, y + i * m * 0.3); c.stroke(); } c.restore(); c.restore();
  }

  // ================================================================ the pages turned
  // From the side every age stands apart from the next, as large as the universe was in it, and the threads run back through all of them to one point
  const SIZE = [1, 1, 1, 0.99, 0.96, 0.75, 0.7, 0.05, 0.012, 0.002];       // against today. After Planck 2018; the first two of the last three are drawn larger than they were, to be seen at all
  const between = (a, b, k) => ({ o: [lerp(a.o[0], b.o[0], k), lerp(a.o[1], b.o[1], k)], u: [lerp(a.u[0], b.u[0], k), lerp(a.u[1], b.u[1], k)], v: [lerp(a.v[0], b.v[0], k), lerp(a.v[1], b.v[1], k)] });
  function unfold() {
    const g = L.chart, far = sheetAt(LAST, g), y1 = g.y + g.h;
    L.turned = SIZE.map((a, q) => { const p = q / LAST;
      if (L.wide) { const x0 = g.x + 82 * L.u, x1 = g.x + g.w - 62 * L.u, w = g.w * 0.21 * a, h = (y1 - far.y) * 0.76 * a, x = lerp(x0, x1, p), y = (far.y + y1) / 2 - 8; return { a, o: [x - w / 2, y - h / 2 + w * 0.17], u: [w, -w * 0.34], v: [0, h] }; }
      const w = g.w * 0.66 * a, h = (y1 - far.y) * 0.125 * a, x = g.x + g.w * 0.62, y = lerp(y1 - h * 0.5 - 8, far.y + 70, p); return { a, o: [x - w / 2 + h * 0.3, y - h / 2], u: [w, 0], v: [-h * 0.6, h] }; });
  }
  const on2 = (f, x, y) => [f.o[0] + f.u[0] * x + f.v[0] * y, f.o[1] + f.u[1] * x + f.v[1] * y];
  const leafFrame = (q) => { const g = ground(), r = sheetAt(Math.max(0, q - S.t), g); return between({ o: [r.x, r.y], u: [r.w, 0], v: [0, r.h] }, L.turned[q], glide(S.turn)); };
  const ahead = (q, t) => 1 - 0.86 * smooth(t - q);       // the ages that have not come yet, from where the reader stands
  function leaves(c, t) {
    const k = S.turn, shown = smooth(k * 3), F = D.sheets.map((_, q) => leafFrame(q)), far = smooth(k * 2 - 1);
    // the shape of it
    if (far > 0) { c.save(); c.globalAlpha = far * 0.8; c.strokeStyle = I.rule2; c.lineWidth = 0.9; for (const [x, y] of L.wide ? [[0.5, 0], [0.5, 1]] : [[0, 0.5], [1, 0.5]]) { const P = F.map((f) => on2(f, x, y)); c.beginPath(); c.moveTo(...P[0]); for (let i = 1; i < P.length; i++) { const a = P[Math.max(0, i - 2)], b = P[i - 1], d = P[i], e = P[Math.min(LAST, i + 1)]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); } c.stroke(); } c.restore(); }
    for (let q = LAST; q >= 0; q--) {
      const f = F[q], P = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => on2(f, x, y)), a = ahead(q, t) * shown, here = 1 - clamp(Math.abs(q - t), 0, 1);
      c.save(); c.lineJoin = "round"; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.globalAlpha = a * 0.74; c.fillStyle = I.paper; c.fill(); c.globalAlpha = a; c.strokeStyle = here > 0.5 ? I.ink : edgeAt(0.35); c.lineWidth = 0.8 + here; c.stroke();
      // the strip of mathematics runs under all of it
      if (f.v[1] > 24) { const s = L.B.shore / L.B.h; c.beginPath(); [[0, s], [1, s], [1, 1], [0, 1]].forEach(([x, y], i) => (i ? c.lineTo(...on2(f, x, y)) : c.moveTo(...on2(f, x, y)))); c.closePath(); c.globalAlpha = a * far; c.fillStyle = I.tone.maths; c.fill(); }
      c.restore();
      if (far > 0) {
        const M = D.sheets[q], size = L.strip * (L.wide ? 1.05 : 1), i = font(size, "italic"), r = font(size), low = (q % 2) * size * 2.9; c.save(); c.globalAlpha = far * (0.4 + 0.6 * ahead(q, t));
        if (L.wide) { const x = L.turned[q].o[0] + L.turned[q].u[0] / 2, y0 = L.turned[q].o[1] + L.turned[q].v[1] + L.turned[q].u[1] / 2, y = L.chart.y + L.chart.h + L.px(2) + low, al = "center", xx = x; c.strokeStyle = I.rule2; c.lineWidth = 0.7; rule(c, x, y0 + 5, x, y - size); const col = here > 0.5 ? mark(c, M.what === D.sheets[0].what ? "today" : M.what, xx, y, i, size, al) : I.ink; text(c, q ? M.what : "today", xx, y, i, col, al); if (q && (!L.stand || here > 0.5)) text(c, M.when, xx, y + size * 1.2, r, I.muted, al); }
        else { const f = L.turned[q], y = on2(f, 0, 0.5)[1] + (q > 6 ? 0 : size * 0.2), x0 = L.px(13); const col = here > 0.5 ? mark(c, q ? M.what : "today", x0, y, i, size) : I.ink; text(c, q ? M.what : "today", x0, y, i, col, "left"); if (q) text(c, M.when, x0, y + size * 1.2, r, I.muted, "left"); }
        c.restore();
      }
    }
  }
  // each thing stands on the page it began on, and on the page the reader is at
  function stood(c, t) {
    const k = smooth(S.turn * 2 - 0.8); if (k <= 0) return; const now = age();
    for (let q = LAST; q >= 0; q--) { const f = L.turned[q]; if (f.a < 0.3) continue;
      for (const [name, C] of Object.entries(D.things)) { if (C.on[0] !== q && !(q === now && on(C, q))) continue; const p = C[L.key], [x, y] = on2(f, p[0] / L.B.w, p[1] / L.B.h), base = p[2] * L.k, s = base * (L.wide ? 0.4 : 0.36) * f.a, e = plateOf(name, base), r = s / e.s; c.globalAlpha = k * ahead(q, t) * (q === now || C.on[0] === q ? 1 : 0.5); c.drawImage(e.cv, x - e.l * r, y - e.u * r - (L.wide ? 0 : s * 0.4), e.w * r, e.h * r); } }
    c.globalAlpha = 1;
  }
  function standUnder(x, y) { let best = null, least = 20; const f = L.turned[age()]; for (const [n, C] of Object.entries(D.things)) { if (!on(C, age())) continue; const p = C[L.key], [a, b] = on2(f, p[0] / L.B.w, p[1] / L.B.h), d = Math.hypot(x - a, y - b + (L.wide ? 0 : 6)); if (d < least) { least = d; best = n; } } return best; }
  function leafUnder(x, y) { let best = null, least = 60; L.turned.forEach((f, q) => { const [cx, cy] = on2(f, 0.5, 0.5), d = L.wide ? Math.abs(x - cx) : Math.abs(y - cy); if (d < least) { least = d; best = q; } }); return best; }
  const along = (dx, dy) => { const a = on2(L.turned[0], 0.5, 0.5), b = on2(L.turned[LAST], 0.5, 0.5); return L.wide ? dx / ((b[0] - a[0]) / LAST) : dy / ((b[1] - a[1]) / LAST); };
  function turnTo(k) { halt(); point(null); box.classList.toggle("turned", !!k); turnB.setAttribute("aria-pressed", String(!!k)); turnB.textContent = k ? "Turn back" : "Turn"; run("turn", k, 1500, glide); }
  turnB.title = "See every age from the side"; turnB.addEventListener("click", () => { if (at) leave(); turnTo(S.turn > 0.5 || runs.turn && runs.turn.to ? 0 : 1); });

  // ================================================================ the loop
  let nap = 0, used = performance.now();       // at rest the page looks up thirty times a second, and less often once it has been left alone for a while
  const wake = () => { if (nap) { clearTimeout(nap); nap = 0; } if (!frame && alive) frame = requestAnimationFrame(tick); }, redraw = () => { stale = true; wake(); };
  let queue = [], was = false;
  function tick(now) {
    frame = 0;
    if (!alive || !L) return;
    const dt = Math.min(0.05, before ? (now - before) / 1000 : 0.016), moving = busy();
    before = now;
    if (!still.matches) clock += dt;
    if (moving) { used = now; advance(dt); }
    // nothing leaves the sheets between two ages but a finger, or a check that has asked for it
    if (!busy() && !grip && !pinned && S.t % 1 !== 0) letGo(S.t, 0);
    if (moving && !still.matches) live(2.5);
    const turning = L.leaf && aside.tick(dt, clock);
    if (moving || was || stale) { stale = false; was = busy(); render(); if (!was) rest(); else if (age() !== told || beat() !== toldBeat) speak(); }
    // the drawings that will be needed next are inked ahead of time, one to a frame
    if (queue.length) { const [name, s] = queue.pop(); plateOf(name, s); }
    if (still.matches) { if (busy() || stale || queue.length || turning) wake(); else before = 0; return; }
    if (!resting || stale || queue.length || turning) { if (!moving && !was) printAll(); wake(); return; }
    live(6); printAll();
    if (inside()) { wake(); return; }
    nap = setTimeout(() => { nap = 0; wake(); }, now - used > 60000 ? 90 : 28);
  }
  // the living ones are inked again, those that have waited longest first, for as long as there is time
  function live(ms) {
    const from = performance.now(), due = [];
    for (const p of prints(clamp(S.t, 0, LAST), ground())) { const rate = LIVES[p.name], rests = RESTS[p.name]; if (!rate || p.g < 1) continue; const e = plateOf(p.name, p.base); if (rests && rests(clock + 1.2) && rests(e.t + 1.2)) continue; const late = clock - e.t - 1 / rate + 0.004; if (late >= 0) due.push([late * rate, e]); }
    due.sort((a, b) => b[0] - a[0]);
    for (const [, e] of due) { ink(e, clock); if (performance.now() - from > ms) break; }
  }
  const rest = () => { place(); speak(); };

  // ================================================================ words, and what the keyboard takes hold of
  const link = (href, text, cls) => `<a href="${href}"${cls ? ` class="${cls}"` : ""}>${text}</a>`;
  let said = "", told = 0, toldBeat = 0;
  function speak() {
    toldBeat = beat(); const q = told = age(), F = at && !out && D.fields[at], M = D.sheets[q];
    // under a hand the sheets can go by faster than anybody reads, and then the leaf waits for one that stays
    if (grip && grip.moved || roller) { clearTimeout(passing); passing = setTimeout(() => { if (alive) attend(); }, 110); } else attend();
    // where there is a leaf it has the words, and this is what is read out to somebody who cannot see it
    const html = L && L.leaf ? esc(reel && reel.opening ? "" : F ? F.say : q === CQ && S.t === CQ ? CHAPTER.beats[beat()][2] : q ? `${cap(M.what)}, ${M.when}. ${M.say}` : "") : reel ? (reel.opening || !q ? "" : `<span>${esc(q === CQ && S.t === CQ ? CHAPTER.beats[beat()][2] : M.say)}</span>`) : F ? `<span>${F.door ? esc(F.say).replace(F.door[0], link("#map--" + F.door[1], F.door[0], "door")) : esc(F.say)}</span> ${F.in ? link("#map--" + F.in, "Back to " + F.in, "door") : link("#map", "Back to everything", "home")}`
      : q === CQ ? `<span>${esc(CHAPTER.beats[beat()][2])}</span> <button type="button" class="watch">${S.j > 0.98 ? "Watch it happen" : "Play on"}</button>`
      : q ? `<span>${esc(M.say)}</span> <button type="button" class="today">Back to today</button>`
        : (traced && hover && SAY[traced] ? `<span>${esc(SAY[traced])}</span>` : "<span>Hold anything to see its past.</span>");
    box.classList.toggle("staged", q === CQ && S.t === CQ && !F && !S.turn);
    if (html !== said) { said = html; say.innerHTML = html; }
    box.classList.toggle("tracing", !!(traced && hover && !F)); box.classList.toggle("in", !!F); box.classList.toggle("past", !F && q > 0); box.classList.toggle("playing", !!reel); box.classList.toggle("down", !(reel && reel.opening));
    when.setAttribute("aria-valuenow", String(LAST - q)); when.setAttribute("aria-valuetext", q ? `${M.when}, ${M.what}` : "Today");
    play.lastElementChild.textContent = reel ? (reel.opening ? "Skip" : "Stop") : L && L.wide ? "Play from the Big Bang" : "Play"; play.setAttribute("aria-label", reel ? (reel.opening ? "Skip to today" : "Stop") : "Play from the Big Bang to today");
    names.inert = !!F; when.inert = !!F;
  }
  // the names are drawn, so a button without a face stands over each for the keyboard and for a screen reader
  const buttons = new Map(Object.entries(D.fields).filter(([id]) => id !== "laws").map(([id, f]) => { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.textContent = f.name; b.addEventListener("click", () => enter(id)); b.addEventListener("focus", () => { if (!grip && b.matches(":focus-visible")) point(id); }); b.addEventListener("blur", () => point(null)); li.append(b); names.append(li); return [id, b]; }));
  function place() {
    if (!L) return;
    const q = age(), g = L.chart, f = font(L.name, "caps"), w = (s) => textWidth(s, f), seen = new Set(), set = (id, x, y, wd) => { const b = buttons.get(id); seen.add(id); Object.assign(b.style, { left: x - 5 + "px", top: y - L.name - 3 + "px", width: wd + 10 + "px", height: L.name * 1.35 + 8 + "px" }); b.hidden = false; };
    for (const n of namesOn(q, g)) { const wd = w(n.text); set(n.field, n.align === "left" ? n.x : n.x - wd / 2, n.y, wd); }
    { const wd = w("Physics"); set("physics", X(L.B.w / 2) - wd / 2, Y(L.B.line, g) + L.name * 0.32, wd); }
    for (const [id, b] of buttons) if (!seen.has(id)) b.hidden = true;
    const far = sheetAt(LAST, g); Object.assign(when.style, { left: g.x + "px", top: far.y + "px", width: g.w + "px", height: g.y - far.y + "px" });
  }

  // ================================================================ going in to a field, and out again
  // the cube of the laws. Its three directions are drawn as the chart's are: across, up, and back into the page
  function cube(g, H) {
    const w = g.w, tall = !L.wide, at3 = tall ? { o: [0.165, 0.865], c: 0.44, h: 0.44, g: [0.26, 0.205] } : { o: [0.27, 0.86], c: 0.34, h: 0.47, g: [0.145, 0.235] }, P = ([c, h, G]) => [(at3.o[0] + c * at3.c + G * at3.g[0]) * w, (at3.o[1] - h * at3.h - G * at3.g[1]) * H], n = (v) => v.toFixed(1), C = D.laws.corners, r = 5.5 * Math.max(1, L.u * 0.95);
    let lines = "";
    for (const a of C) for (const [i, on3] of a.on.entries()) if (!on3) { const b = a.on.slice(); b[i] = 1; const p = P(a.on), q = P(b), first = !a.on.some(Boolean), hidden = !first && (a.on[2] ? !a.on[0] && !a.on[1] : false); lines += `<path pathLength="1" class="k${i}${first ? " axis" : ""}${hidden ? " far" : ""}" d="M${p.map(n).join(" ")}L${q.map(n).join(" ")}"/>`; }
    const corner = (a) => { const [x, y] = P(a.on), have = D.fields.physics.figures.some((f) => f.plates.some((p) => p.id === a.plate && p.have)); return `<a class="corner ${(L.wide && a.wide) || a.side}${a.open ? " open" : ""}" href="#plates--${a.plate}" style="left:${n(x)}px;top:${n(y)}px"><i>${a.open ? "?" : ""}</i><span><em${have ? ' class="have"' : ""}>${(H < 400 && a.short || a.name).map(esc).join("<br>")}</em></span></a>`; };
    const mid = [[tall ? 0.8 : 0.66, 0, 0], [0, 0.5, 0], [0, 0, 0.5]].map(P), names3 = D.laws.axes.map(([k, v], i) => `<span class="way way${i}" style="left:${n(mid[i][0])}px;top:${n(mid[i][1])}px"><b>${esc(k)}</b> ${esc(v)}</span>`).join("");
    page.innerHTML = `<h2 class="sr">The laws of physics</h2><svg viewBox="0 0 ${n(w)} ${n(H)}" aria-hidden="true">${lines}</svg>${names3}${C.map(corner).join("")}`;
    page.className = "field cube"; page.style.setProperty("--r", r + "px"); page.style.setProperty("--type", clamp((tall ? 15.5 : 17.5) * Math.max(L.u, 0.8), 13, 25) + "px");
    Object.assign(page.style, { left: g.x + "px", top: g.y + g.head + "px", width: w + "px", height: H + "px" });
    page.hidden = false; figures = [];
  }
  function furnish(id) {
    if (id === "laws") { cube(L.field, L.field.h - L.field.head); return; }
    const F = D.fields[id], g = L.field, H = g.h - g.head, tall = !L.wide, li = (p) => `<li><a href="#plates--${p.id}"${p.have ? ' class="have"' : ""}>${esc(p.name)}</a>${p.of ? `<small>${esc(p.of)}</small>` : ""}</li>`;
    const fig = (f, i) => `<div class="fig" data-i="${i}" style="--i:${i}">${f.draw.map((d) => `<i class="em" data-d="${d}"></i>`).join("")}<ul>${f.plates.map(li).join("")}</ul></div>`;
    const cols = tall ? [0, 1].map((k) => F.figures.map((f, i) => [f, i]).filter(([f]) => f.col === k).sort((a, b) => a[0].order - b[0].order)).filter((c) => c.length) : F.figures.map((f, i) => [[f, i]]).sort((a, b) => a[0][0].x - b[0][0].x);
    page.innerHTML = `<h2 class="sr">${esc(F.name)}, ${esc(F.time)}. ${IDEAS.has(id) ? "" : cap(esc(F.scale)) + "."}</h2>${cols.map((c) => `<div class="col">${c.map(([f, i]) => fig(f, i)).join("")}</div>`).join("")}`;
    page.className = "field" + (cols.length === 1 ? " one" : "");
    Object.assign(page.style, { left: g.x + "px", top: g.y + g.head + "px", width: g.w + "px", height: H + "px" });
    page.hidden = false;
    // the drawings give way first where there is little room, and then the type
    const ems = Array.from(page.querySelectorAll(".em")), colEls = Array.from(page.querySelectorAll(".col")), pad = L.px(14, 10);
    let size = 1, type = clamp((tall ? 16 : 17.5) * (tall ? L.u : Math.max(L.u, 0.8)), 14.5, 25);
    const dress = () => {
      page.style.setProperty("--type", type + "px");
      for (const e of ems) { const f = F.figures[+e.parentNode.dataset.i], x = D.extents[e.dataset.d], s = (tall ? f.h[0] * Math.min(1.7, Math.max(L.u, 0.86)) : f.h[1] * Math.max(L.u, 0.7)) * size; e.style.width = (x[1] - x[0]) * s + "px"; e.style.height = (x[3] - x[2]) * s + "px"; e.dataset.s = s; }
      return Math.max(...colEls.map((c) => Array.from(c.children).reduce((h, f) => h + f.offsetHeight, 0) + (c.children.length + 1) * pad * 0.7));
    };
    // no word is broken for want of width: the columns move closer together first, and then the type gives way
    const wideAs = () => page.scrollWidth > page.clientWidth + 1; dress(); if (!tall && wideAs()) page.classList.add("tight"); while (!tall && wideAs() && type > 12.5) { type -= 0.5; dress(); }
    while (dress() > H && size > 0.7) size -= 0.07;
    if (dress() > H) { page.classList.add("plain"); size = 1; }       // no room for what is in each plate, only for its name
    while (dress() > H && size > 0.45) size -= 0.07;
    while (dress() > H && type > 13) type -= 0.5;
    // and where there is plenty of room the drawings take some of it
    const most = Math.min(...colEls.map((c) => c.clientWidth));
    while (size >= 1 && size < 1.5) { size += 0.08; if (dress() > H * 0.7 || ems.some((e) => parseFloat(e.style.width) > most)) { size -= 0.08; dress(); break; } }
    // a figure with a column to itself hangs as high in it as it stands on the axis
    for (const c of colEls) if (c.children.length === 1) { const f = c.firstElementChild, free = H - pad * 2 - f.offsetHeight; f.style.marginTop = pad + (1 - F.figures[+f.dataset.i].up) * Math.max(0, free) + "px"; c.style.justifyContent = "flex-start"; }
    const o0 = stage.getBoundingClientRect();
    figures = ems.map((e) => { const r = e.getBoundingClientRect(), x = D.extents[e.dataset.d], s = +e.dataset.s; return { name: e.dataset.d, mark: F.figures[+e.parentNode.dataset.i].mark, x: r.left - o0.left - x[0] * s, y: r.top - o0.top - x[2] * s, s, box: [r.left - o0.left, r.top - o0.top, r.width, r.height] }; });
  }
  // someone at a keyboard is taken along: in to the first plate, and out to the name they came by
  let led = false, mouse = [], parked = null;       // where the mouse is, or nothing before it has moved, and where it stood when a field was opened
  const keyed = () => { const e = root.activeElement; return !!e && e.matches(":focus-visible"); };
  function enter(id, quick) {
    if (!D.fields[id] || !L) return;
    if (S.turn > 0) turnTo(0);
    const keys = !quick && keyed();
    halt();
    const same = at === id && !out && S.z > 0;
    if (id !== at) chosen = null;
    parked = mouse;
    came = seen && seen.field === id ? seen.thing : came && D.things[came].field === id ? came : null; seen = null; clearTimeout(dwell);
    at = id; out = false; grip = null; box.classList.remove("held"); point(null); over = null; furnish(id);
    const ms = quick ? 0 : same ? 1 : Math.max(180, 900 * (1 - S.z));
    if (S.t !== 0) run("t", 0, quick ? 0 : 460 + 70 * S.t, glide);
    run("z", 1, ms, swift, () => { page.classList.add("on"); });
    if (ms) setTimeout(() => { if (alive && at === id && runs.z) page.classList.add("on"); }, ms * 0.64);
    speak(); redraw();
    if (keys) { led = true; page.querySelector("a").focus({ preventScroll: true }); led = false; }
    if (o.go && !quick) o.go(id);
  }
  function leave(quick) {
    if (!at || (out && !quick)) return;
    page.classList.remove("on");
    const id = at, keys = !quick && keyed(); out = true; chosen = came = null;
    run("z", 0, quick ? 0 : 700, swift, () => { if (at === id && S.z === 0) { at = null; figures = []; page.hidden = true; speak(); redraw(); } });
    if (quick) { at = null; page.hidden = true; }
    say.innerHTML = said = ""; speak(); redraw();
    if (keys) buttons.get(D.fields[id].in || id).focus({ preventScroll: true });
  }
  // a step back, from the laws to physics and from a field to the whole chart
  function up() { if (chosen && L.leaf) { choose(null); return; } const to = D.fields[at].in; if (to) enter(to); else { leave(); if (o.go) o.go(null); } }
  const fieldOf = (id) => (D.fields[id] ? id : D.points[id] ? D.points[id].field : null);

  // ================================================================ time
  function halt() { if (reel) { reel = null; delete runs.t; } spring = roller = coast = null; delete runs.j; if (S.axes < 1) { delete runs.axes; S.axes = 1; } }
  function travel(q, ms) {
    halt(); q = clamp(Math.round(q), 0, LAST) || 0;
    if (S.t === CQ && q !== CQ && S.j !== (q < CQ ? 1 : 0) && S.z === 0) { run("j", q < CQ ? 1 : 0, 700, glide, () => travel(q, ms)); return; }
    if (S.t > CQ) S.j = q === CQ ? 0 : 1; else if (S.t < CQ) S.j = 1;
    const n = Math.abs(q - S.t);
    if (n < 0.001) { S.t = q; speak(); return; }
    run("t", q, ms || Math.min(1900, 640 + 190 * Math.max(0, n - 1)), n > 1.5 ? glide : smooth); attend();
  }
  const skip = () => { const far = S.t; halt(); S.j = 1; run("t", 0, 380 + 50 * far, settle); speak(); };
  function roll(from, hold, move) { delete runs.t; spring = null; S.t = from; reel = { hold, move, rest: hold }; speak(); wake(); }
  play.addEventListener("click", () => {
    if (reel) { if (reel.opening) skip(); else { const q = age(); halt(); run("t", q, 380, settle); speak(); } return; }
    if (at) { if (o.go) o.go(null); leave(); }
    if (still.matches) { travel(S.t > 0 ? S.t - 1 : LAST); return; }
    const go = () => roll(LAST, 1.05, 1000);
    if (S.t > LAST - 0.5) go(); else run("t", LAST, 500 + 100 * (LAST - S.t), glide, go);
  });
  say.addEventListener("click", (e) => { const b = e.target.closest(".today, .home, .watch"); if (!b) return; if (b.classList.contains("watch")) { watch(); return; } if (b.classList.contains("today")) travel(0); else { leave(); } });

  // ---- a finger on the chart: a drag is time, a touch goes in
  const place1 = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // a finger moves evenly and the sheets do not: each holds a little as it comes to the top, and there is give at the two ends
  const HOLD = 0.6, bent = (v) => v - HOLD * Math.sin(TAU * v) / TAU, give = (v) => 0.42 * (1 - 1 / (1 + v * 1.1)), follow = (v) => (v < 0 ? -give(-v) : v > LAST ? LAST + give(v - LAST) : bent(v));
  function grasp(t) { if (t <= 0 || t >= LAST) return clamp(t, 0, LAST); let a = Math.floor(t), b = a + 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (bent(m) < t) a = m; else b = m; } return (a + b) / 2; }
  function letGo(q, v) { if (midway()) return; spring = { to: clamp(Math.round(q), 0, LAST) || 0, v: clamp(v, -16, 16) }; if (still.matches) { S.t = spring.to; spring = null; } attend(); wake(); }
  // the sheet that is seen at a place above or beside the one on top
  function sheetUnder(x, y, slop) {
    const g = ground(), now = age();
    if (x >= g.x && x <= g.x + g.w && y >= g.y) return null;
    for (let q = now + 1; q <= LAST; q++) { const r = sheetAt(q - S.t, g); if (x >= r.x - slop && x <= r.x + r.w + slop && y >= r.y - (q === LAST ? slop : 0) && y <= r.y + r.h) return q; }
    return null;
  }
  let thing = null;           // the drawing that was under the finger when it was last asked, if it was on a drawing
  function fieldUnder(x, y, slop) {
    const q = age(), g = L.chart; let best = null, least = slop; thing = null;
    const near = (l, t, r, b, id, name) => { const d = Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b)); if (d < least) { least = d; best = id; thing = name || null; } };
    for (const p of prints(q, g)) { const e = D.extents[p.name]; near(p.x + e[0] * p.base, p.y + e[2] * p.base, p.x + e[1] * p.base, p.y + e[3] * p.base, p.field, p.name); }
    const f = font(L.name, "caps"); for (const n of namesOn(q, g)) { const w = textWidth(n.text, f), l = n.align === "left" ? n.x : n.x - w / 2; near(l, n.y - L.name * 0.75, l + w, n.y + L.name * 0.25, n.field); }
    const yl = Y(L.B.line, g); near(X(8), yl - 5, X(L.B.w - 8), yl + 5, "physics"); near(X(0), Y(L.B.shore, g), X(L.B.w), g.y + g.h, "laws");
    return best;
  }
  const none = () => { point(null); if (seen) regard(null, 900); else clearTimeout(dwell); if (over != null) { over = null; redraw(); } };
  stage.addEventListener("pointerdown", (e) => {
    if (e.button || !L || grip || e.target.closest("a, button")) return;
    const [x, y] = place1(e), caught = !reel && !at && !!(spring || roller || runs.t || coast || runs.j);
    // sheets that are on their way stop under the finger
    if (caught) { spring = roller = coast = null; delete runs.t; delete runs.j; }
    const held = S.turn === 1 ? standUnder(x, y) : null;
    if (held) { grip = { id: e.pointerId, x, y, t: S.t, moved: false, held, v: 0, last: [performance.now(), S.t] }; point(D.things[held].field, held); return; }
    const strip = S.turn > 0 ? leafUnder(x, y) : S.z === 0 && !at && !caught ? sheetUnder(x, y, 14) : null, f = S.turn > 0 || at || reel || caught || strip != null ? null : fieldUnder(x, y, e.pointerType === "mouse" ? 10 : 24);
    grip = { id: e.pointerId, x, y, t: S.t, moved: false, caught, strip, field: f, thing, v: 0, last: [performance.now(), S.t] };
    point(f, thing); if (f) regard({ field: f, thing }, e.pointerType === "mouse" ? 0 : 280); if (over !== strip) { over = strip; redraw(); }
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a made-up pointer cannot be captured */ }
  });
  let asked = null;           // what the leaf has been asked to turn to
  const hovers = (e) => e.pointerType === "mouse" || e.pointerType === "pen";      // a pen is seen above the glass before it touches it
  stage.addEventListener("pointermove", (e) => {
    const [x, y] = place1(e);
    if (!grip) { if (S.turn > 0) { if (hovers(e) && S.turn === 1) { const n = standUnder(x, y); point(n && D.things[n].field, n); } return; } if (hovers(e) && L && !at && !reel) { const f = fieldUnder(x, y, 7), q = f ? null : sheetUnder(x, y, 0); if (f !== hover || q !== over) { over = q; stage.style.cursor = f || q != null ? "pointer" : ""; redraw(); } point(f, thing); if (f ? !seen || seen.field !== f || seen.thing !== thing : seen) { const k = f && f + thing; if (k !== asked) { asked = k; regard(f ? { field: f, thing } : null, f ? (seen ? 90 : 60) : 900); } } else { asked = f && f + thing; clearTimeout(dwell); } } return; }
    if (e.pointerId !== grip.id) return;
    const dx = x - grip.x, dy = y - grip.y;
    if (!grip.moved) { if (Math.hypot(dx, dy) < 8 || at) return; grip.moved = true; halt(); delete runs.t; seen = null; none(); grip.t = S.t; grip.at = asY(); grip.x = x; grip.y = y; grip.last = [performance.now(), asY()]; box.classList.add("held"); wake(); return; }
    // down and to the left is towards the reader, and brings an older sheet to the top
    const g = L.chart, A = Math.atan2(g.step, g.lean * (g.vx - g.x)), pull = -dx * Math.cos(A) + dy * Math.sin(A);
    setY(S.turn > 0 ? grip.at + along(dx, dy) * (S.t === CQ && S.j < 1 && S.j > 0 ? 3 : 1) : grip.at + pull / (grip.strip != null ? g.step / Math.sin(A) * 1.6 : L.px(L.wide ? 64 : 80, 58)));
    const now = performance.now(), gone = now - grip.last[0]; if (gone > 24) { grip.v = lerp(grip.v, (asY() - grip.last[1]) / gone * 1000, gone > 90 ? 1 : 0.6); grip.last = [now, asY()]; }
    wake();
  });
  function release(e) {
    if (!grip || e.pointerId !== grip.id) return;
    const G = grip; grip = null; box.classList.remove("held");
    if (G.moved) {
      // a throw carries on for a little, and even a short one turns a sheet
      const v = performance.now() - G.last[0] < 90 ? G.v : 0; if (midway()) { coast = { v: clamp(v, -14, 14) }; wake(); return; } let q = Math.round(S.t + v * 0.17);
      if (q === Math.round(G.t) && Math.abs(v) > 1.6 && Math.abs(S.t - G.t) > 0.06) q += Math.sign(v);
      letGo(q, v); return;
    }
    if (e.type === "pointercancel") { none(); if (G.caught) letGo(S.t, 0); return; }
    if (reel) { skip(); return; }
    if (G.held) { if (e.pointerType !== "mouse") none(); return; }
    if (at) { const g = ground(); if (G.x < g.x || G.x > g.x + g.w || G.y < g.y || G.y > g.y + g.h) up(); return; }
    if (G.caught) { letGo(S.t, 0); return; }
    if (e.pointerType !== "mouse") none();
    if (G.strip != null) { travel(G.strip); if (S.turn > 0) turnTo(0); return; }
    if (S.turn > 0) { turnTo(0); return; }
    if (G.field) { seen = { field: G.field, thing: G.thing }; enter(G.field); }
  }
  stage.addEventListener("pointerup", release); stage.addEventListener("pointercancel", release);
  stage.addEventListener("pointerleave", () => { if (!grip) { asked = null; none(); } });
  // on the leaf a hand keeps what is there
  aside.el.addEventListener("pointerenter", () => clearTimeout(dwell)); aside.el.addEventListener("pointerleave", () => { if (seen) regard(null, 900); });
  // Beside a leaf a plate can be looked at before it is opened: with a mouse by going over its name, with a finger by touching it once, and
  // from the keyboard by reaching it
  const plateOn = (e) => { const a = e.target.closest && e.target.closest("a[href^='#plates--']"); return a && L && L.leaf && at && !out ? a.getAttribute("href").slice(9) : null; };
  let hand = "mouse", asking = null;
  root.addEventListener("pointerdown", (e) => { hand = e.pointerType; }, true);
  root.addEventListener("pointermove", (e) => { mouse = [e.clientX, e.clientY]; }, true);
  // the page of a field opens under a mouse that is standing still, and what happens to be under it then has not been pointed at
  const overPlate = (e) => {
    if (!hovers(e)) return;
    if (parked) { if (!parked.length) parked = [e.clientX, e.clientY]; if (Math.hypot(e.clientX - parked[0], e.clientY - parked[1]) < 4) return; parked = null; }
    const id = plateOn(e);
    if (id !== asking) { asking = id; clearTimeout(dwell); if (id && id !== chosen) dwell = setTimeout(() => choose(id), 110); }
  };
  page.addEventListener("pointerover", overPlate); page.addEventListener("pointermove", overPlate);
  page.addEventListener("pointerleave", () => { if (asking) clearTimeout(dwell); asking = null; });
  page.addEventListener("focusin", (e) => { const id = plateOn(e); if (id && !led && e.target.matches(":focus-visible")) choose(id); });
  page.addEventListener("click", (e) => { const id = plateOn(e); if (id && hand !== "mouse" && e.detail && id !== chosen && !e.metaKey && !e.ctrlKey) { e.preventDefault(); choose(id); } });
  // a wheel turns the sheets one to a click. Two fingers on a pad move them as a finger on the glass does
  let rolled = 0;
  box.addEventListener("wheel", (e) => {
    if (at || !L || e.ctrlKey || !about.hidden || document.documentElement.scrollHeight > window.innerHeight + 4) return;
    e.preventDefault();
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : -e.deltaX;
    if (!roller && (e.deltaMode === 1 || Math.abs(d) >= 90) || still.matches) { if (d && stepIn(Math.sign(d))) return; if (d) travel((runs.t && !reel ? runs.t.to : age()) + Math.sign(d), 460); return; }
    if (!roller) { halt(); delete runs.t; roller = { from: age(), v: asY() }; none(); }
    roller.v = clamp(roller.v + d / 120, -0.5, LAST + LONG + 0.5); setY(roller.v); wake();
    clearTimeout(rolled); rolled = setTimeout(() => { if (!roller) return; const { from } = roller; if (midway()) { roller = null; return; } let q = age(); if (q === from && Math.abs(S.t - from) > 0.08) q += Math.sign(S.t - from); roller = null; letGo(q, 0); }, 110);
  }, { passive: false });
  when.addEventListener("keydown", (e) => { const q = runs.t ? runs.t.to : age(), to = { ArrowUp: q - 1, ArrowRight: q - 1, ArrowDown: q + 1, ArrowLeft: q + 1, PageUp: q - 3, PageDown: q + 3, Home: LAST, End: 0 }[e.key]; if (to == null) return; e.preventDefault(); if (/^Arrow/.test(e.key) && stepIn(Math.sign(to - q))) return; travel(to); });
  // Escape goes back a step from wherever the focus is, unless something over the page has already answered it
  const escape = (e) => { if (e.key !== "Escape" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open], .find:not([hidden])")) return; if (!about.hidden) toggle(false, true); else if (at) up(); else if (S.turn > 0) turnTo(0); else if (reel || S.t > 0) travel(0); };
  document.addEventListener("keydown", escape);

  // the focus moves only for someone at a keyboard, whose click has no count; a touch would leave its ring behind
  function toggle(open, keys) { about.hidden = !open; about.scrollTop = 0; info.setAttribute("aria-expanded", String(open)); if (keys) (open ? about.querySelector("button") : info).focus({ preventScroll: true }); }
  info.addEventListener("click", (e) => toggle(about.hidden, !e.detail));
  about.querySelectorAll("button").forEach((b) => b.addEventListener("click", (e) => toggle(false, !e.detail)));

  // ================================================================ start
  function fresh() {
    if (!alive || !measure()) return;
    widths.clear();
    if (at) { furnish(at); if (S.z === 1) page.classList.add("on"); }
    // what will be wanted soonest is inked last into the queue, which is taken from its end
    queue = []; for (let q = 0; q <= LAST; q++) for (const k in D.things) if (on(D.things[k], q)) queue.push([k, D.things[k][L.key][2] * L.k]);
    wovenFor = null; weave(); said = ""; place(); speak(); render(); redraw();
  }
  const refit = new ResizeObserver(fresh), recolour = () => { if (!alive) return; readInks(); if (L) { render(); redraw(); } };
  const dressed = new MutationObserver(recolour), scheme = window.matchMedia("(prefers-color-scheme: dark)");
  dressed.observe(document.documentElement, { attributes: true, attributeFilter: ["data-surface", "data-theme", "class", "style"] });
  scheme.addEventListener("change", recolour);
  readInks(); measure();
  const first = o.at && fieldOf(o.at);
  if (first && L) { if (o.brief) chartSeen = true; enter(first, true); page.classList.add("on"); }
  else if (!chartSeen && !still.matches && L && !o.landing) {
    // the opening: the axes are drawn, and then time runs from the Big Bang to today
    const long = !o.brief; S.t = long ? LAST : 2; S.axes = long ? 0 : 1;
    if (long) run("axes", 1, 1250, (t) => t);
    reel = { opening: true, hold: long ? 0.06 : 0.02, move: long ? 540 : 520, rest: long ? 1.45 : 0.2 };
  }
  chartSeen = chartSeen || !!reel;
  if (L) fresh();
  refit.observe(stage);
  // names are measured in the faces they are set in, so they wait for them
  const faces = () => { if (alive) { plates.clear(); fresh(); } };
  if (document.fonts && document.fonts.load) Promise.all([font(20, "display"), font(20, "italic"), font(20), font(20, "caps"), "400 20px KaTeX_Main"].map((f) => document.fonts.load(f, "Mm∀∃{∅}"))).then(faces, faces);
  wake();
  const host = root.host || box;
  // For the site and for the checks: to open a field or the chart, to read where things are, and to bring the picture to rest.
  host.space = {
    S, D, get layout() { return L; }, get field() { return S.z > 0 || at ? at : null; }, get playing() { return !!reel; }, get busy() { return busy(); }, get figures() { return figures; },
    seek(id) { const f = fieldOf(id); if (f && (f !== at || out)) { const g = o.go; o.go = null; enter(f); o.go = g; } return f; },
    pick(id) { if (id) this.seek(id); else if (at) leave(); },
    choose, get leaf() { return L && L.leaf ? aside : null; }, again() { aside.again(); },
    written() { log = []; render(); const out = log; log = null; return out; }, opened: (q) => opened(q == null ? S.t : q),
    toJ(v) { halt(); S.t = CQ; S.j = v; rest(); redraw(); }, watch, point, turnTo, travel, enter, leave, render, sheetUnder, fieldUnder, sheetAt: (q) => sheetAt(Math.max(0, q - S.t), ground()), prints: (q) => prints(q == null ? clamp(S.t, 0, LAST) : q, ground()), names: (q) => namesOn(q == null ? clamp(S.t, 0, LAST) : q, L.chart).map((n) => Object.assign(n, { w: textWidth(n.text, font(L.name, "caps")), h: L.name })),
    // straight to a state, with nothing left to move
    set(s) { halt(); for (const k in runs) delete runs[k]; bumps.clear(); lifts.clear(); hover = over = null; clearTimeout(dwell); seen = chosen = null; S.axes = 1; if (s.field !== undefined) { if (s.field) enter(s.field, true); else if (at) leave(true); S.z = s.field ? 1 : 0; page.classList.toggle("on", !!s.field); } if (s.t !== undefined) S.t = s.t; pinned = S.t % 1 !== 0; if (s.z !== undefined) S.z = s.z; if (s.axes !== undefined) S.axes = s.axes; for (const k in runs) delete runs[k]; place(); speak(); render(); stale = false; },
    // where every point is on the screen, for the plates that fly from here to their list and back
    spots() { const r = stage.getBoundingClientRect(); return new Map(Object.entries(D.points).map(([id, p]) => { const g = L ? L.chart : null; return [id, g ? { x: r.left + L.x + p.at[0] / D.tall.w * g.w, y: r.top + g.y + g.head + p.at[1] / D.tall.h * (g.h - g.head) } : { x: r.left, y: r.top }]; })); },
    // where the names on the page of a field are, by plate
    links() { return new Map(at && S.z > 0.5 ? Array.from(page.querySelectorAll("li a")).map((a) => { const r = a.getClientRects()[0] || a.getBoundingClientRect(); return [a.getAttribute("href").replace("#plates--", ""), { x: r.left, y: r.top + r.height / 2 }]; }) : []); },
    land() { if (still.matches) return; let i = 0; for (const k in D.things) if (D.things[k].on[1] === 0) bumps.set(k, { t: -0.012 * i++ }); wake(); },
  };
  return () => { alive = false; cancelAnimationFrame(frame); clearTimeout(nap); clearTimeout(rolled); clearTimeout(dwell); clearTimeout(passing); refit.disconnect(); dressed.disconnect(); scheme.removeEventListener("change", recolour); document.removeEventListener("keydown", escape); plates.clear(); if (T) T.stop(); delete host.space; };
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

  /* ---------------- the plates: every subject, and the road to each ---------------- */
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

  /* ---------------- a plate: one map of the atlas, on a page of its own ---------------- */
  // where an idea that is still to come is treated: "Skinner 3.1.3; MacKenzie 7"
  function sourceRefs(from) {
    const out = document.createDocumentFragment(), items = LIB.items || [];
    (from || []).forEach(([key, where], i) => {
      if (i) out.append("; ");
      const k = items.findIndex((it) => it.key === key), book = BOOKS[key];
      const name = k >= 0 ? items[k].short || authors(items[k].authors) : key === "nakahara" ? "Nakahara" : key === "schuller" ? "Schuller" : key;
      const text = `${name}${where ? " " + where : ""}`;
      out.append(k >= 0 ? h("a", { href: `#library--${k + 1}`, title: items[k].title, text }) : book ? h("a", { href: "#books", title: book.title, text }) : text);
    });
    return out;
  }
  // the plates an idea-by-idea link ties this plate to: those it draws on, and those that draw on it
  function platesBeside(pl) {
    const before = new Set(pl.leans), after = new Set(pl.feeds);
    for (const id of pl.ids) {
      const n = NODES.get(id);
      for (const x of n.needs.concat(n.roots)) { const q = NODES.get(x).plate; if (q !== pl) before.add(q); }
      for (const x of n.leads.concat(n.feeds)) { const q = NODES.get(x).plate; if (q !== pl) after.add(q); }
    }
    const inOrder = (set) => PLATES.filter((q) => set.has(q));
    return { before: inOrder(before), after: inOrder(after) };
  }
  function renderPlatePage(pl) {
    const lastRead = Store.last(), hereId = lastRead && NODES.has(lastRead) && NODES.get(lastRead).plate === pl ? lastRead : null;
    const page = h("div", { class: "pl-page" + (pl.drawn && pl.w <= 820 ? " narrow" : "") });
    if (pl.drawn) page.style.setProperty("--plate-w", Math.round(pl.w * 1.06) + "px");
    // the head: the map's numeral and name, and beside them the front page in miniature with its place marked
    const world = buildWorld(pl);
    onDispose(world.destroy);
    page.append(h("header", { class: "pl-head" },
      h("div", { class: "page-head" },
        h("p", { class: "pl-k" }, upLink(pl), h("span", { class: "fig-n", text: `Map ${pl.num}` })),
        h("h1", { text: pl.name }),
        h("p", { text: pl.blurb })),
      h("a", { class: "pl-world", href: "#map--" + pl.subject.in, title: "Open the front page here", "aria-label": `Where Map ${pl.num} is on the front page. Open it there.` },
        world.el, h("span", { class: "lc-cap" }, powers(pl.where)))));

    const tc = pl.to_come || [];
    if (pl.drawn) {
      const plate = buildPlate({ plate: pl, here: hereId, hereLabel: "You left off here" });
      const framed = withNavigator(plate, hereId);
      onDispose(plate.destroy);
      onDispose(framed.destroy);
      // the route drawn on the plates: the one being followed, until the reader picks another to look at (or none)
      const drawnNow = () => (shownRoute === undefined ? Store.route() || null : shownRoute);
      const offered = routesOn(pl);
      const pick = h("ul", { class: "routes-pick", "aria-label": "Draw a route on this map" }, h("li", null, h("b", { text: "Draw a route" })));
      const detail = h("div", { class: "pl-route" });
      const choose = (rid) => {
        const r = rid ? offered.find((x) => x.id === rid) : null;
        pick.querySelectorAll("button").forEach((b) => { const on = !!r && b.dataset.r === r.id; b.setAttribute("aria-pressed", String(on)); b.classList.toggle("hl", on); });
        plate.drawRoute(r || null);
        detail.textContent = "";
        if (r) detail.append(routeDetail(r, pl));
      };
      for (const r of offered) pick.append(h("li", null, h("button", { type: "button", "data-r": r.id, "aria-pressed": "false", title: r.order ? r.name : null, onclick: () => { shownRoute = drawnNow() === r.id ? null : r.id; choose(shownRoute); } }, r.order ? "This map, in order" : r.name)));
      const jump = pl.partList.length > 1 ? h("div", { class: "plate-jump" }, h("span", { text: "Go to" }), pl.partList.map((p) => h("button", { type: "button", onclick: () => plate.goPart(p) }, p.name))) : null;
      const st = plateStat(pl), ported = pl.ids.some((id) => plate.far(id).length);
      const sheet = h("div", { class: "sheet pl-sheet" },
        pick, framed.el, jump,
        h("div", { class: "plate-cap" },
          h("p", null, h("span", { class: "fig-n", text: `Map ${pl.num}.` }), `${plateCount(pl)} An arrow runs from an idea to one that leans on it, and the fine lines are the flow those arrows make.${ported ? " A small numeral beside a point is the number of another map the idea is tied to." : ""} `, h("span", { class: "plate-pan", text: "Drag sideways to follow it, or touch the small map in the corner." })),
          h("p", { class: "now-stat", text: `${plural(st.opened, "idea")} opened, ${st.got} understood.` })),
        legendOf());
      // the same ideas in reading order, part by part
      const parts = h("div", { class: "parts" });
      for (const p of pl.partList) {
        parts.append(h("section", { class: "part", id: `plate-${pl.id}--${p.id}` },
          h("h3", null, p.name, p.blurb ? h("i", { text: p.blurb }) : null),
          h("ol", null, p.nodes.map((id) => { const n = NODES.get(id); return h("li", null, h("a", { href: "#" + id }, mark(id), h("span", { class: "t", text: n.title }), h("small", null, typeset(n.short)))); }))));
      }
      const contents = h("section", { class: "pl-contents", id: `plate-${pl.id}--contents`, "aria-label": "Contents" },
        h("h2", { class: "sec-h", text: "Contents" }), h("p", { class: "sec-note", text: "The same ideas in reading order. Each one comes after everything it leans on." }), parts);
      page.append(h("div", { class: "pl-body" }, sheet, contents), detail);
      $main.append(page);
      choose(drawnNow());
      const place = () => { plate.settle(); plate.center(); framed.sync(); world.fit(); };
      place();
      requestAnimationFrame(place);
    } else {
      page.append(h("p", { class: "pl-none", text: "This map is laid out but not drawn yet. Its ideas are listed below with where each is treated; they become pages, and points on the map, as they are written from those sources." }));
      $main.append(page);
      world.fit();
    }
    if (tc.length) {
      page.append(h("section", { class: "rule-top pl-tocome", id: `plate-${pl.id}--to-come`, "aria-label": "Still to come" },
        h("h2", { class: "sec-h", text: pl.drawn ? "Still to come on this map" : "What this map will hold" }),
        pl.drawn ? h("p", { class: "sec-note", text: "Ideas the sources cover that have no page yet, each with where it is treated." }) : null,
        h("ul", { class: "tocome" }, tc.map((t) => h("li", null, h("span", { class: "t", text: t.title }), h("small", null, sourceRefs(t.from)))))));
    }
    // the plates beside this one, and the plates before and after it in the atlas
    const near = platesBeside(pl), links = h("dl", { class: "l-links pl-near" });
    const row = (label, set) => { if (set.length) { const dd = h("dd"); set.forEach((x, i) => { if (i) dd.append(h("span", { class: "sep", text: ", " })); dd.append(plateLink(x)); }); links.append(h("dt", { text: label }), dd); } };
    row("Leans on", near.before);
    row("Leads to", near.after);
    const prev = PLATES[pl.at - 1], next = PLATES[pl.at + 1];
    page.append(h("section", { class: "rule-top", "aria-label": "Beside this map" },
      h("h2", { class: "sec-h", text: "Beside this map" }),
      links.childNodes.length ? links : null,
      h("p", { class: "rline-ends pl-ends" },
        prev ? h("a", { href: "#plate-" + prev.id, rel: "prev" }, h("small", { text: `Map ${prev.num}` }), h("span", { text: prev.name })) : h("a", { href: "#plates" }, h("small", { text: "Back to" }), h("span", { text: "The plates" })),
        next ? h("a", { class: "next", href: "#plate-" + next.id, rel: "next" }, h("small", { text: `Map ${next.num}` }), h("span", { text: next.name })) : h("a", { class: "next", href: "#plates" }, h("small", { text: "Back to" }), h("span", { text: "The plates" })))));
  }
  function firstUnfinished(list) { return list.find((id) => Store.state(id) !== "got") || list[0]; }
  function nextUp() { return ORDER.filter((id) => Store.state(id) === "new" && NODES.get(id).needs.every((p) => Store.state(p) !== "new")); }
  function routeDetail(r, pl) {
    const chosen = Store.route() === r.id, target = firstUnfinished(r.nodes);
    const done = r.nodes.filter((id) => Store.state(id) === "got").length;
    const here = pl ? r.on.get(pl) : r.nodes.length, across = PLATES.filter((x) => r.on.get(x));
    return h("div", { class: "route" },
      h("div", null,
        h("h3", { text: r.name }),
        h("p", { class: "route-blurb", text: r.blurb }),
        h("div", { class: "route-act" },
          h("a", { class: "btn", href: "#" + target, onclick: () => Store.route(r.id), text: chosen ? "Continue this route" : "Follow this route" }),
          h("span", { text: `${cap(words(r.nodes.length))} ideas${here < r.nodes.length ? `, ${words(here)} of them on this map; it crosses ${plateNums(across)}` : ""}${done ? `, ${done} understood` : ""}${chosen ? ". You are on this route." : "."}` }))),
      // a stop on another plate carries that plate's numeral
      h("ol", { class: "route-stops" }, r.nodes.map((id) => { const n = NODES.get(id); return h("li", null, h("a", { href: "#" + id, title: n.short }, mark(id), h("span", { class: "t" }, n.title, pl && n.plate !== pl ? h("i", { class: "stop-pl", title: `On Map ${n.plate.num}, ${n.plate.name}`, text: n.plate.num }) : null))); })));
  }

  // the ground a part covers on the plate: its points and the arrows among them, thickened into one shape
  function territory(part, r) {
    const P = part.plate, own = new Set(part.nodes), g = S("g", { class: "terr", "aria-hidden": "true" });
    for (const e of P.edges || []) if (own.has(e.from) && own.has(e.to)) g.append(S("path", { d: e.d, "stroke-width": (r * 1.5).toFixed(1) }));
    for (const id of part.nodes) { const at = P.nodes && P.nodes[id]; if (at) g.append(S("circle", { cx: at.x, cy: at.y, r })); }
    return g;
  }

  /* The plate: every idea as a point, arrows from each idea to those that lean on it,
     over the flow those arrows make. Positions and the streamlines come with the data. */
  function buildPlate(o = {}) {
    const pl = o.plate || (o.here && NODES.has(o.here) && NODES.get(o.here).plate) || PLATES[0], P = pl;
    const W = P.w, H = P.h, R = 15.5;
    const here = o.here && NODES.has(o.here) && NODES.get(o.here).plate === pl ? o.here : null;
    const pos = (id) => P.nodes[id];
    const farOf = (id) => { const n = NODES.get(id); return PLATES.filter((q) => q !== pl && n.needs.concat(n.leads, n.feeds, n.roots).some((x) => NODES.get(x).plate === q)); };
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": `Map ${pl.num}, ${pl.name}. Each point is an idea; an arrow runs from an idea to one that leans on it.` });
    // never smaller than can be read (it slides sideways instead), and a small plate is not blown up to fill a wide page
    svg.style.minWidth = Math.round(W * 0.86) + "px";
    svg.style.maxWidth = Math.round(W * 1.06) + "px";
    const herePart = here ? NODES.get(here).part : null;
    // the flow
    if (P.streams) {
      const g = S("g", { "aria-hidden": "true" });
      for (const s of P.streams) { g.append(S("path", { class: "stream", d: s.d })); if (s.h) g.append(S("path", { class: "stream-head", d: s.h })); }
      svg.append(g);
    }
    // part names
    for (const p of pl.partList) {
      const at = (P.parts && P.parts[p.id]) || p;
      const t = S("text", { class: "part-name halo" + (p === herePart && o.bold ? " on" : ""), x: at.x, y: at.y, "text-anchor": at.anchor || "start" });
      t.textContent = p.name;
      svg.append(t);
      if (p.blurb) { const b = S("text", { class: "part-blurb halo", x: at.x, y: at.y + 19, "text-anchor": at.anchor || "start" }); b.textContent = p.blurb; svg.append(b); }
    }
    const routeG = S("g", { "aria-hidden": "true" }), edges = S("g", { "aria-hidden": "true" }), nodes = S("g", {});
    const edgeEls = [];
    for (const e of P.edges || []) {
      const path = S("path", { class: "edge", d: e.d }), ah = S("path", { class: "edge-head", d: e.h });
      edgeEls.push({ from: e.from, to: e.to, els: [path, ah] });
      edges.append(path, ah);
    }
    const nextSet = new Set(nextUp().slice(0, 4));
    const last = Store.last();
    const tip = h("div", { class: "map-tip", hidden: true });
    document.body.append(tip);
    const nodeEls = new Map();
    for (const n of DATA.nodes) {
      if (n.plate !== pl) continue;
      const at = pos(n.id), st = Store.state(n.id);
      // an idea tied to another plate (it leans on an idea there, or is used there) carries that plate's numeral
      const far = farOf(n.id);
      const g = S("g", { class: `node ${st}${nextSet.has(n.id) ? " next" : ""}`, tabindex: "0", role: "link", "aria-label": `${n.title}. ${n.short} (${cap(stateWord[st])}.)`, transform: `translate(${at.x} ${at.y})` });
      g.append(S("circle", { class: "ready", r: R + 7.5 }), S("circle", { class: "disc", r: R }), S("path", { class: "ring-w", d: TS.wobble, transform: `scale(${(R / 15).toFixed(3)})` }));
      const gl = S("g", { class: "gl", transform: "translate(-10 -10) scale(0.8333)", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round" });
      gl.innerHTML = TS.glyphs[n.id] || "";
      g.append(gl);
      const lines = at.lines || [n.title], LH = 16, x0 = at.lx || 0, y0 = at.ly == null ? R + 18 : at.ly, anchor = at.ax || "middle";
      const t = S("text", { class: "lab halo", "text-anchor": anchor });
      lines.forEach((ln, i) => { const ts = S("tspan", { x: x0, y: y0 + i * LH }); ts.textContent = ln; t.append(ts); });
      g.append(t);
      if (far.length) {
        // the numeral takes the corner of the point its name leaves free
        const k = R * 0.72, side = anchor === "start" ? "sw" : anchor === "end" || y0 < 0 ? "se" : "ne";
        const sx = side === "sw" ? -1 : 1, sy = side === "ne" ? -1 : 1;
        const pt = S("text", { class: "port halo", x: (sx * (k + 8)).toFixed(1), y: (sy < 0 ? -k - 5 : k + 14).toFixed(1), "text-anchor": sx < 0 ? "end" : "start" });
        pt.textContent = far.map((q) => q.num).join(" ");
        g.append(S("path", { class: "port-tick", d: `M${(sx * k).toFixed(1)} ${(sy * k).toFixed(1)}l${5.5 * sx} ${5.5 * sy}` }), pt);
        g.setAttribute("aria-label", `${g.getAttribute("aria-label")} Linked to map ${far.map((q) => q.num).join(" and ")}.`);
      }
      g.dataset.id = n.id;
      // picking a point: remember where it was on the screen, so the page can grow out of it
      const open = () => { fromNode = { id: n.id, rect: Move.emblemBox(g.querySelector(".disc")), inv: st === "got", at: performance.now() }; tip.hidden = true; if (o.onPick) o.onPick(n.id); else go(n.id); };
      g.addEventListener("click", open);
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      const hot = (on) => {
        for (const e of edgeEls) { const mine = e.from === n.id || e.to === n.id; e.els.forEach((el) => { el.classList.toggle("hot", on && mine); el.classList.toggle("dim", on && !mine); }); }
        nodeEls.forEach((o, oid) => { if (oid !== n.id) o.classList.toggle("dim", on && !n.needs.includes(oid) && !n.leads.includes(oid)); });
      };
      const place = (e) => { const w = tip.offsetWidth || 220; let x = e.clientX + 16; if (x + w > innerWidth - 8) x = e.clientX - w - 16; tip.style.left = Math.max(8, x) + "px"; tip.style.top = e.clientY + 18 + "px"; };
      g.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;
        hot(true); tip.hidden = false; tip.textContent = "";
        tip.append(h("b", { text: n.title }), typeset(n.short));
        // what ties it to other plates, each idea with its plate's numeral
        const names = (ids) => ids.filter((x) => NODES.get(x).plate !== pl).map((x) => `${NODES.get(x).title} (${NODES.get(x).plate.num})`).join(", ");
        if (names(n.needs)) tip.append(h("i", { text: `Builds on: ${names(n.needs)}.` }));
        if (names(n.roots)) tip.append(h("i", { text: `Rests on: ${names(n.roots)}.` }));
        if (names(n.leads)) tip.append(h("i", { text: `Leads to: ${names(n.leads)}.` }));
        if (names(n.feeds)) tip.append(h("i", { text: `Used in: ${names(n.feeds)}.` }));
        place(e);
      });
      g.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") place(e); });
      g.addEventListener("pointerleave", () => { hot(false); tip.hidden = true; });
      g.addEventListener("focus", () => hot(true));
      g.addEventListener("blur", () => hot(false));
      nodeEls.set(n.id, g);
      nodes.append(g);
    }
    // where the reader is (or was): a ring of highlighter round the point, and the words beside it
    let hereLab = null;
    if (here) {
      const g = nodeEls.get(here), at = pos(here), below = at.ly == null || at.ly > 0;
      g.classList.add("here");
      g.insertBefore(S("circle", { class: "here-halo", r: R + 12.5 }), g.firstChild);
      hereLab = S("text", { class: "here-lab halo", x: 0, y: below ? -(R + 19) : R + 30, "text-anchor": "middle" });
      hereLab.textContent = o.hereLabel || "You are here";
      g.append(hereLab);
      g.setAttribute("aria-label", `${g.getAttribute("aria-label")} ${o.hereLabel || "You are here"}.`);
    }
    // once the plate is on the page: put the words where no name is in the way (above, below, or to one side)
    function settle() {
      if (!hereLab || !svg.isConnected) return;
      const at = pos(here), lines = (at.lines || [""]).length, below = at.ly == null || at.ly > 0, ly = at.ly == null ? R + 18 : at.ly;
      const spots = [
        below ? [0, -(R + 19), "middle"] : [0, R + 30, "middle"],
        below ? [0, ly + lines * 16 + 6, "middle"] : [0, ly - 20, "middle"],
        [R + 17, 5, "start"], [-(R + 17), 5, "end"],
      ];
      const taken = [...svg.querySelectorAll("text")].filter((t) => t !== hereLab && !t.classList.contains("route-n")).map((t) => t.getBoundingClientRect())
        .concat([...nodeEls].filter(([id]) => id !== here).map(([, g]) => g.querySelector(".disc").getBoundingClientRect()));
      // the arrows that touch this point, as a string of small boxes along each (the words should not lie across one)
      const k = svg.getBoundingClientRect().width / W, box = svg.getBoundingClientRect();
      for (const e of edgeEls) {
        if (e.from !== here && e.to !== here) continue;
        const path = e.els[0], len = path.getTotalLength();
        for (let d = 0; d <= len; d += 9) { const p = path.getPointAtLength(d), x = box.left + p.x * k, y = box.top + p.y * k; taken.push({ left: x - 3, right: x + 3, top: y - 3, bottom: y + 3 }); }
      }
      let best = spots[0], least = Infinity;
      for (const sp of spots) {
        hereLab.setAttribute("x", sp[0]); hereLab.setAttribute("y", sp[1]); hereLab.setAttribute("text-anchor", sp[2]);
        const b = hereLab.getBoundingClientRect();
        let hit = 0;
        for (const q of taken) { const w = Math.min(b.right, q.right) - Math.max(b.left, q.left) + 4, hh = Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top) + 2; if (w > 0 && hh > 0) hit += w * hh; }
        if (hit < least) { least = hit; best = sp; }
        if (!hit) break;
      }
      hereLab.setAttribute("x", best[0]); hereLab.setAttribute("y", best[1]); hereLab.setAttribute("text-anchor", best[2]);
    }
    svg.append(routeG, edges, nodes);
    const el = h("div", { class: "plate", tabindex: "-1" }, svg);
    // a route on the map: its stops marked with the highlighter and numbered in order, the rest set back
    function drawRoute(r) {
      routeG.textContent = "";
      // a route that never touches this plate leaves it as it is
      if (r && !r.nodes.some((id) => nodeEls.has(id))) r = null;
      svg.classList.toggle("routed", !!r);
      nodeEls.forEach((g) => g.classList.remove("on-route"));
      if (!r) return;
      let d = "", pen = false;
      r.nodes.forEach((id) => { const q = nodeEls.has(id) ? pos(id) : null; if (q) d += (pen ? "L" : "M") + q.x + " " + q.y; pen = !!q; });
      if (d) routeG.append(S("path", { class: "route-line", d }));
      r.nodes.forEach((id, i) => {
        if (!nodeEls.has(id)) return;
        const q = pos(id);
        nodeEls.get(id).classList.add("on-route");
        routeG.append(S("circle", { class: "route-stop", cx: q.x, cy: q.y, r: R + 7.5 }));
        const t = S("text", { class: "route-n halo", x: q.x - R - 3, y: q.y - R + 2, "text-anchor": "end" });
        t.textContent = String(i + 1);
        routeG.append(t);
      });
    }
    // bring an idea into view where the plate is larger than its window
    function center(id, fx = 0.32) {
      const on = (x) => (x && nodeEls.has(x) ? x : null);
      const at = pos(on(id) || here || on(last) || pl.ids[0]), k = svg.getBoundingClientRect().width / W;
      if (el.scrollWidth > el.clientWidth + 2) el.scrollLeft = Math.max(0, at.x * k - el.clientWidth * fx);
      if (el.scrollHeight > el.clientHeight + 2) el.scrollTop = Math.max(0, at.y * k - el.clientHeight * 0.5);
    }
    // on a narrow screen the plate is wider than the window: bring one part of it into view
    function goPart(p) {
      const xs = p.nodes.map((id) => pos(id).x), k = svg.getBoundingClientRect().width / W;
      const mid = ((Math.min(...xs) + Math.max(...xs)) / 2) * k;
      el.scrollTo({ left: Math.max(0, mid - el.clientWidth / 2), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    return { el, svg, pl, drawRoute, center, goPart, settle, far: farOf, destroy: () => tip.remove() };
  }

  /* The locator: the plate in miniature with one idea marked. It answers "where is this page on the map":
     the part it belongs to (drawn darker), what it leans on (arrows in) and what leans on it (arrows out).
     Marks are sized in screen pixels, so it reads the same at any width. */
  function buildLocator(id, o = {}) {
    const idea = id && NODES.has(id) ? NODES.get(id) : null, pl = o.plate || (idea && idea.plate) || PLATES[0];
    const P = pl, W = P.w, H = P.h, n = idea && idea.plate === pl ? idea : null;   // an idea is marked only on its own plate
    if (!n) id = null;
    const own = new Set(n && !o.bare ? n.part.nodes : []), near = new Set(n && !o.bare ? n.needs.concat(n.leads) : []);
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", focusable: "false" });
    const faint = S("g"), strong = S("g"), heads = [];
    // the shaded ground of the part: narrower on a small plate, so that it stays a ribbon
    if (n && !o.bare) svg.append(territory(n.part, Math.max(36, Math.min(66, W * 0.045))));
    for (const e of P.edges || []) {
      const hot = !o.bare && (e.from === id || e.to === id);
      (hot ? strong : faint).append(S("path", { class: "lc-e" + (hot ? " hot" : own.has(e.from) && own.has(e.to) ? " own" : ""), d: e.d }));
      if (hot && e.h) { const hd = S("path", { class: "lc-h" }); heads.push([hd, (e.h.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)]); strong.append(hd); }
    }
    const dots = S("g"), dotEls = [];
    let halo = null, ring = null, hereDot = null, way = null;
    for (const mid of pl.ids) {
      const m = NODES.get(mid), at = P.nodes && P.nodes[m.id];
      if (!at) continue;
      const kind = m.id === id ? "here" : near.has(m.id) ? "near" : own.has(m.id) ? "own" : "far";
      // the next stop keeps its own mark and gains a dashed ring, with a dotted line to it from here
      if (m.id === o.next && kind !== "here") {
        ring = S("circle", { class: "lc-ring", cx: at.x, cy: at.y });
        const from = P.nodes[id];
        if (from) { way = S("path", { class: "lc-go", d: `M${from.x} ${from.y}L${at.x} ${at.y}` }); strong.append(way); }
        dots.append(ring);
      }
      const c = S("circle", { class: `lc-n ${kind} ${Store.state(m.id)}`, cx: at.x, cy: at.y });
      dotEls.push([c, kind]);
      if (kind === "here") { halo = S("circle", { class: "lc-halo", cx: at.x, cy: at.y }); hereDot = c; } else dots.append(c);
    }
    svg.append(faint, strong);
    if (halo) svg.append(halo);
    svg.append(dots);
    if (hereDot) svg.append(hereDot);
    // the window a larger drawing of the plate is showing
    const frame = o.frame ? S("rect", { class: "lc-frame", x: 0, y: 0, width: W, height: H }) : null;
    if (frame) svg.append(frame);
    const PX = Object.assign({ far: 2.1, own: 2.6, near: 3.1, next: 3.1, here: 3.7, halo: 9.5 }, o.px);
    function fit() {
      const w = svg.getBoundingClientRect().width;
      if (!w) return;
      const u = W / w, f = Math.min(1.5, Math.max(1, w / 250));   // plate units per pixel; marks a little larger on a larger drawing
      for (const [c, kind] of dotEls) c.setAttribute("r", (PX[kind] * f * u).toFixed(1));
      if (halo) halo.setAttribute("r", (PX.halo * f * u).toFixed(1));
      // dashes are set in the drawing's own units: not every browser keeps a pattern at screen size on a scaled drawing
      if (ring) { ring.setAttribute("r", (7.2 * f * u).toFixed(1)); ring.setAttribute("stroke-width", (1.2 * u).toFixed(2)); ring.setAttribute("stroke-dasharray", `${(2.4 * u).toFixed(1)} ${(2.4 * u).toFixed(1)}`); }
      if (way) { way.setAttribute("stroke-width", (1.5 * u).toFixed(2)); way.setAttribute("stroke-dasharray", `0.01 ${(4.2 * u).toFixed(1)}`); }
      const k = Math.max(1, 0.62 * f * u);
      for (const [hd, q] of heads) {
        if (q.length < 8) continue;
        const cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4;
        const pt = (i) => `${(cx + (q[i] - cx) * k).toFixed(1)} ${(cy + (q[i + 1] - cy) * k).toFixed(1)}`;
        hd.setAttribute("d", `M${pt(0)}L${pt(2)}L${pt(4)}L${pt(6)}Z`);
      }
    }
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(svg);
    const setFrame = (x, y, w, hh) => { if (frame) { frame.setAttribute("x", x.toFixed(0)); frame.setAttribute("y", y.toFixed(0)); frame.setAttribute("width", w.toFixed(0)); frame.setAttribute("height", hh.toFixed(0)); } };
    return { el: svg, fit, setFrame, destroy: () => ro && ro.disconnect() };
  }
  // the small keys under a locator, drawn with the marks themselves
  const locKey = (kind, text) => {
    const m = S("svg", { class: "lc-keymark", viewBox: "0 0 16 16", "aria-hidden": "true" });
    if (kind === "here") m.append(S("circle", { class: "lc-halo", cx: 8, cy: 8, r: 8 }), S("circle", { class: "lc-n here", cx: 8, cy: 8, r: 3.1 }));
    else m.append(S("circle", { class: "lc-ring", cx: 8, cy: 8, r: 6.4, "stroke-width": 1.2, "stroke-dasharray": "2.4 2.4" }), S("circle", { class: "lc-n next", cx: 8, cy: 8, r: 2.7 }));
    return h("span", { class: "lc-key" }, m, text);
  };

  /* Where the plate is wider than its window (a phone), a miniature sits in the corner with the window drawn on it;
     touching the miniature moves the window. */
  function withNavigator(plate, hereId, own) {
    const P = plate.pl, W = P.w, H = P.h;
    const loc = own || buildLocator(hereId, { plate: P, bare: true, frame: true, px: { far: 1.25, own: 1.25, near: 1.25, next: 1.25, here: 2.2, halo: 5.4 } });
    // the miniature lies in a layer the size of the plate, and keeps to the bottom of the window inside it
    const nav = h("div", { class: "plate-nav", "aria-hidden": "true" }, loc.el);
    const wrap = h("div", { class: "plate-wrap" }, plate.el, h("div", { class: "plate-over" }, nav));
    const pl = plate.el;
    let raf = 0;
    function sync() {
      raf = 0;
      const over = pl.scrollWidth > pl.clientWidth + 2 || pl.scrollHeight > pl.clientHeight + 2;
      wrap.classList.toggle("panned", over);
      if (!over) return;
      const k = W / plate.svg.getBoundingClientRect().width;
      loc.setFrame(pl.scrollLeft * k, pl.scrollTop * k, Math.min(W, pl.clientWidth * k), Math.min(H, pl.clientHeight * k));
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(sync); };
    pl.addEventListener("scroll", later, { passive: true });
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(later) : null;
    if (ro) ro.observe(pl);
    // touch or drag on the miniature: that spot comes to the middle of the window
    const to = (e) => {
      const b = loc.el.getBoundingClientRect(), k = plate.svg.getBoundingClientRect().width / W;
      pl.scrollLeft = ((e.clientX - b.left) / b.width) * W * k - pl.clientWidth / 2;
      pl.scrollTop = ((e.clientY - b.top) / b.height) * H * k - pl.clientHeight / 2;
    };
    nav.addEventListener("pointerdown", (e) => { nav.setPointerCapture(e.pointerId); to(e); e.preventDefault(); });
    nav.addEventListener("pointermove", (e) => { if (nav.hasPointerCapture(e.pointerId)) to(e); });
    return { el: wrap, sync: later, destroy: () => { if (ro) ro.disconnect(); loc.destroy(); } };
  }

  // a control set in running text: it wraps with the words around it, which a button cannot
  const inlineBtn = (text, title, fn) => {
    const a = h("a", { class: "in-btn", role: "button", tabindex: "0", title }, text);
    a.addEventListener("click", (e) => { e.preventDefault(); fn(); });
    a.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
    return a;
  };

  /* The reader's route as a line of stops, like the strip above a carriage door: every stop in order,
     the one being read marked, the line solid behind and dotted ahead. */
  function buildRouteLine(id, onChange, o = {}) {
    const chosenId = Store.route(), chosen = chosenId ? ROUTES.find((x) => x.id === chosenId) : null;
    const r = routeFor(id), i = r.nodes.indexOf(id), all = !!r.order;
    const nav = h("nav", { class: "rline" + (o.compact ? " compact" : ""), "aria-label": `Your route: ${r.name}` });
    nav.append(h("p", { class: "rline-k" }, h("b", { text: r.name }), h("span", { text: `${all ? "idea" : "stop"} ${i + 1} of ${r.nodes.length}` })));
    const ol = h("ol", { class: "rline-stops" });
    let hereLi = null;
    r.nodes.forEach((sid, k) => {
      const m = NODES.get(sid), here = sid === id, st = Store.state(sid);
      const li = h("li", { class: here ? "here" : k < i ? "past" : "ahead" }, here
        ? h("span", { class: "stop", "aria-current": "step", title: `${k + 1}. ${m.title}: you are here` }, TS.mark(st), h("span", { class: "sr", text: `Stop ${k + 1}, ${m.title}: you are here.` }))
        : h("a", { class: "stop", href: "#" + sid, title: `${k + 1}. ${m.title}` }, TS.mark(st), h("span", { class: "sr", text: `Stop ${k + 1}, ${m.title} (${stateWord[st]}).` })));
      if (here) hereLi = li;
      ol.append(li);
    });
    nav.append(ol);
    // a long route scrolls sideways: start with the present stop in the middle
    requestAnimationFrame(() => { if (hereLi && ol.scrollWidth > ol.clientWidth + 2) ol.scrollLeft = hereLi.offsetLeft - (ol.clientWidth - hereLi.offsetWidth) / 2; });
    if (!o.compact) {
      const prev = r.nodes[i - 1], next = r.nodes[i + 1];
      nav.append(h("p", { class: "rline-ends" },
        prev ? h("a", { href: "#" + prev, rel: "prev" }, h("small", { text: "Before" }), h("span", { text: NODES.get(prev).title })) : h("span", null, h("small", { text: all ? "This map begins here" : "The route begins here" })),
        next ? h("a", { class: "next", href: "#" + next, rel: "next" }, h("small", { text: "Next" }), h("span", { text: NODES.get(next).title })) : h("span", { class: "next" }, h("small", { text: all ? "The last idea" : "The route ends here" }))));
      // the other named routes that pass through this idea: one tap changes line
      const others = ROUTES.filter((x) => x !== r && !x.order && x.nodes.includes(id));
      const off = chosen && chosen !== r;
      if (others.length || off) {
        const p = h("p", { class: "rline-also" });
        if (off) p.append(`This idea is not a stop on ${chosen.name}, which picks up again at `, idea(firstUnfinished(chosen.nodes)), ". ");
        if (others.length) {
          p.append(all && !off ? "Follow a route from here: " : "Switch here to ");
          others.forEach((x, k) => {
            if (k) p.append(k === others.length - 1 ? " or " : ", ");
            // the count stays on the line of the name's last word (an ordinary space inside a span that does not break)
            p.append(inlineBtn(x.name, `Follow ${x.name} from here`, () => { Store.route(x.id); onChange && onChange(); }),
              h("span", { class: "nowrap", text: ` (stop ${x.nodes.indexOf(id) + 1} of ${x.nodes.length})` }));
          });
          p.append(".");
        }
        nav.append(p);
      }
    }
    return nav;
  }

  /* ---------------- a lesson ---------------- */
  function renderLesson(id) {
    const n = NODES.get(id), tpl = template(id), part = n.part, pl = n.plate;
    if (!n.planned) Store.visit(id);
    setHere(`${n.code}\u2002${n.title}`);

    const page = h("article", { class: "lesson" });
    /* The small map, in two levels like the corner map of a game: the front page with this map's place marked, and under it
       the map with this page marked. Two fine lines open the mark in the picture out into the map.
       It sits beside the emblem on a narrow page, and at the head of the outline rail on a wide one. */
    const world = buildWorld(pl);
    onDispose(world.destroy);
    const worldLink = h("a", { class: "mm-world", href: "#map--" + pl.subject.in, title: `${pl.subject.name}, on the front page`, "aria-label": `This page belongs to ${pl.subject.name}. Open the front page there.` }, world.el);
    const locBtn = h("button", { type: "button", class: "locator main", title: "Open the map (m)", "aria-label": `You are here on Map ${pl.num}, in ${part.name}. Open the map.`, onclick: () => MapSheet.open(id, locBtn) });
    locBtn.style.setProperty("--ar", (pl.w / pl.h).toFixed(3));
    const zoomPath = S("path", {}), zoom = S("svg", { class: "mm-zoom", "aria-hidden": "true", focusable: "false" }, zoomPath);
    const mm = h("div", { class: "minimap" }, worldLink, locBtn, zoom);
    let locator = null;
    // the two lines, and a fine frame round the plate they open onto
    const tie = () => {
      const box = mm.getBoundingClientRect(), a = world.el.getBoundingClientRect(), b = locator ? locator.el.getBoundingClientRect() : null;
      if (!box.width || !a.width || !b || !b.width || !world.spot) { zoomPath.setAttribute("d", ""); return; }
      const x = a.left - box.left + world.spot[0] * a.width, y = a.top - box.top + world.spot[1] * a.height, m = 0.5;
      const l = b.left - box.left - m, r = b.right - box.left + m, t = b.top - box.top - m, bt = b.bottom - box.top + m;
      zoom.setAttribute("viewBox", `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
      const [x2, y2] = a.right <= b.left ? [l, bt] : [r, t];      // the picture stands to the left of the map on a narrow page, and over it in the rail
      zoomPath.setAttribute("d", `M${x.toFixed(1)} ${y.toFixed(1)}L${l.toFixed(1)} ${t.toFixed(1)}M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}M${l.toFixed(1)} ${t.toFixed(1)}H${r.toFixed(1)}V${bt.toFixed(1)}H${l.toFixed(1)}Z`);
    };
    // drawn again when the reader changes route: in the rail it also marks the next stop
    const drawLocator = () => {
      if (locator) locator.destroy();
      const r = routeFor(id), next = r.nodes[r.nodes.indexOf(id) + 1] || null;
      locator = buildLocator(id, { next });
      locBtn.textContent = "";
      const nextKey = next ? locKey("next", "Next") : null;
      if (nextKey) nextKey.classList.add("next");
      locBtn.append(locator.el, h("span", { class: "lc-cap" }, locKey("here", "You are here"), nextKey, h("span", { class: "lc-open", text: "Open the map" })));
      locator.fit(); world.fit(); tie();
    };
    drawLocator();
    onDispose(() => locator && locator.destroy());
    if (typeof ResizeObserver === "function") { const ro = new ResizeObserver(tie); ro.observe(mm); onDispose(() => ro.disconnect()); }
    const top = h("div", { class: "l-top" }, TS.glyph(id, null, "l-glyph"));
    const head = h("header", { class: "l-head" },
      top,
      // where it is: its number, its plate, its part (unless the part has the plate's own name), and its place in the plate's reading order
      h("p", { class: "l-where" }, h("span", { class: "code", text: n.code }), h("a", { class: "l-pl", href: "#plate-" + pl.id, title: `Map ${pl.num}: open its page`, text: pl.name }),
        part.name === pl.name ? null : h("button", { type: "button", class: "l-part", title: "Show this part on the map", onclick: (e) => MapSheet.open(id, e.currentTarget) }, part.name),
        h("span", { text: `idea ${n.at} of ${pl.ids.length}` })),
      h("h1", { text: n.title }),
      h("p", { class: "l-idea" }, typeset(n.short)));
    const links = h("dl", { class: "l-links" });
    // what it builds on and leads to: first on its own plate, then plate by plate across the atlas (the label is written once)
    const rows = (label, ids, none) => {
      let said = false;
      const add = (dd) => { links.append(h("dt", { text: said ? "" : label }), dd); said = true; };
      const own = ids.filter((x) => NODES.get(x).plate === pl);
      if (own.length) add(h("dd", null, ideaList(own)));
      for (const q of PLATES) {
        const there = ids.filter((x) => NODES.get(x).plate === q && q !== pl);
        if (there.length) add(h("dd", null, ideaList(there), h("a", { class: "l-plate", href: "#plate-" + q.id, text: `on Map ${q.num}, ${q.name}` })));
      }
      if (!said && none) add(h("dd", { text: none }));
    };
    rows("Builds on", n.needs, "Nothing. This map begins here.");
    rows("Leads to", n.leads, "Nothing further on the map yet.");
    // where this idea is used, and the mathematics it rests on
    rows("Rests on", n.roots);
    rows("Used in", n.feeds);
    head.append(links);
    let line = buildRouteLine(id, () => lessonRefresh && lessonRefresh());
    head.append(line);
    if (n.counts) {
      const c = n.counts;
      head.append(h("p", { class: "l-facts", text: [plural(c.sections, "section"), c.figures ? plural(c.figures, "live figure") : null, c.exercises ? plural(c.exercises, "exercise") : null].filter(Boolean).join(", ") + "." }));
    }
    page.append(head);

    const prose = h("div", { class: "prose" });
    if (tpl) prose.append(document.importNode(tpl.content, true));
    else {
      prose.append(h("p", { class: "empty", text: "This page is being written. Its figure, derivations and exercises will appear here; the lines above show what it builds on and where it leads." }));
      if (n.plan && n.plan.length) prose.append(h("section", null, h("h2", { text: "What this page will cover" }), h("ul", { class: "plan" }, n.plan.map((t) => h("li", null, typeset(curlText(t))))),
        h("p", { text: "Until it is written, the reading below covers the same ground." })));
    }
    weave(prose);
    // tables scroll on their own on a phone
    prose.querySelectorAll("table").forEach((t) => { if (!t.parentElement.classList.contains("tablebox")) { const b = h("div", { class: "tablebox" }); t.replaceWith(b); b.append(t); } });
    // derivations get a body wrapper
    prose.querySelectorAll("details.derivation").forEach((d) => { const s = d.querySelector(":scope > summary"); const body = h("div", { class: "d-body" }); [...d.childNodes].forEach((c) => { if (c !== s) body.append(c); }); d.append(body); });
    // in the drawn diagrams a label that is a lone symbol is a variable: italic, with upright digits
    prose.querySelectorAll("svg.diagram text").forEach((t) => {
      const own = [...t.childNodes].filter((c) => c.nodeType === 3).map((c) => c.nodeValue).join("");
      if (!/^\s*[\u2212+]?[A-Za-z]{1,2}[*\u2032]?\s*$/.test(own)) return;
      t.style.fontStyle = "italic";
      t.querySelectorAll("tspan").forEach((ts) => { if (/^[\s0-9+\u2212=]*$/.test(ts.textContent)) ts.style.fontStyle = "normal"; });
    });
    // sections can be linked to
    const outline = [];
    [...prose.querySelectorAll(":scope > section")].forEach((sec, i) => { const h2 = sec.querySelector(":scope > h2"); if (!h2) return; h2.id = `${id}--${i + 1}`; const label = document.createDocumentFragment(); h2.childNodes.forEach((c) => label.append(c.cloneNode(true))); outline.push({ n: String(i + 1), el: h2, id: h2.id, label }); });
    const quizSrc = prose.querySelector(".quiz");
    if (quizSrc) quizSrc.remove();

    const rawText = tpl ? tpl.content.textContent.replace(/\s+/g, " ").trim() : n.short;
    const tail = [];
    if (quizSrc) tail.push(["ex", "Exercises", buildQuiz(id, quizSrc)]);
    if (!n.planned) tail.push(["ask", "Ask about this page", buildAsk(n, rawText)]);
    const reading = buildReading(n);
    if (reading) tail.push(["reading", "Further reading", reading]);
    if (!n.planned) tail.push(["notes", "Your notes", buildNotes(id)]);
    for (const [key, label, el] of tail) { const h2 = el.querySelector("h2"); h2.id = `${id}--${key}`; outline.push({ n: "", el: h2, id: h2.id, label: document.createTextNode(label) }); }

    // the outline: a list under the head on small screens, a rail beside the text on wide ones
    const toc = h("nav", { class: "toc", "aria-label": "On this page" }, h("p", { class: "toc-h", text: "On this page" }),
      h("ol", null, outline.map((o) => h("li", null, h("a", { href: "#" + o.id, "data-for": o.id }, h("span", { class: "n", text: o.n }), h("span", { class: "t" }, h("span", { class: "tt" }, o.label)))))));
    const railLoc = h("div", { class: "rail-loc" });
    page.append(h("aside", { class: "rail" }, railLoc, toc), prose);
    for (const [, , el] of tail) page.append(el);
    const finish = n.planned ? null : buildFinish(id, () => lessonRefresh && lessonRefresh());
    if (finish) { page.append(finish.el); onDispose(finish.destroy); }
    $main.append(page);
    const wide = matchMedia("(min-width: 1180px)"), rail = railLoc.parentNode;
    const seat = () => { (wide.matches ? railLoc : top).append(mm); locator.fit(); world.fit(); tie(); };
    seat();
    // the outline holds its place just under the map, however tall the map's caption runs
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => rail.style.setProperty("--loc-h", railLoc.offsetHeight + "px"));
      ro.observe(railLoc);
      onDispose(() => ro.disconnect());
    }
    wide.addEventListener("change", seat);
    onDispose(() => wide.removeEventListener("change", seat));
    // a change of route redraws the line at the head and the way onward at the foot, nothing else
    lessonRefresh = () => { const again = buildRouteLine(id, () => lessonRefresh && lessonRefresh()); line.replaceWith(again); line = again; drawLocator(); if (finish) finish.refresh(); };
    onDispose(() => { lessonRefresh = null; });
    renderMath(page);
    const unmount = TS.mountSims(prose);
    onDispose(unmount);

    // which section is being read
    const links2 = new Map([...toc.querySelectorAll("a[data-for]")].map((a) => [a.dataset.for, a]));
    spy = {
      headBottom: 0, cur: undefined,
      update() {
        const h1 = head.querySelector("h1");
        this.headBottom = h1.getBoundingClientRect().bottom + window.scrollY - 52;
        let cur = null;
        for (const o of outline) { if (o.el.getBoundingClientRect().top < window.innerHeight * 0.32) cur = o.id; else break; }
        links2.forEach((a, key) => { if (key === cur) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
        if (cur !== this.cur) {
          // the section reached, set in the bar as the outline sets it (formulas and all)
          this.cur = cur;
          $hereS.textContent = "";
          const a = cur && links2.get(cur);
          if (a) { const num = a.querySelector(".n").textContent; if (num) $hereS.append(num + "\u2002"); a.querySelector(".tt").childNodes.forEach((c) => $hereS.append(c.cloneNode(true))); }
        }
      },
    };
    onDispose(() => { spy = null; });
  }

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

  /* ---------------- exercises ---------------- */
  function buildQuiz(nodeId, src) {
    const qs = [...src.querySelectorAll(":scope > .q")];
    const tally = h("span", { class: "ex-tally", role: "img" });
    const box = h("section", { class: "block ex", "aria-label": "Exercises" },
      h("h2", null, "Exercises", tally),
      h("p", { class: "block-sub", text: "Some ask you to predict what a figure will do before you try it. Your answers are kept." }));
    const nums = [];
    const retally = () => {
      tally.textContent = ""; let done = 0;
      qs.forEach((_, qi) => { const st = Store.quizState(nodeId, qi), ok = st && st.ok; if (ok) done++; tally.append(TS.mark(ok ? "got" : st ? "seen" : "new")); if (nums[qi]) nums[qi].classList.toggle("done", !!ok); });
      tally.setAttribute("aria-label", `${done} of ${qs.length} answered correctly`);
    };
    qs.forEach((q, qi) => {
      const type = q.getAttribute("data-type") || "mc";
      const body = h("div", { class: "q-b" });
      const num = h("div", { class: "q-n", text: `${qi + 1}.` });
      nums.push(num);
      const card = h("div", { class: "q" }, num, body);
      const stem = q.querySelector(".stem") || h("p", { class: "stem" });
      body.append(stem);
      const prev = Store.quizState(nodeId, qi);
      const verdict = h("div", { class: "verdict", "aria-live": "polite" });
      const say = (cls, text) => { verdict.className = "verdict " + cls; verdict.textContent = text; };
      const record = (ok) => { Store.quiz(nodeId, qi, ok); retally(); };
      const solved = () => { const st = Store.quizState(nodeId, qi); if (!st || !st.ok) record(true); };
      if (type === "mc") {
        const ul = h("ul", { class: "opts" });
        const items = [...q.querySelectorAll("li")];
        let done = false, first = true;
        const btns = items.map((li) => {
          const why = li.querySelector(".why");
          if (why) why.remove();
          const text = h("span", { class: "o-t" });
          const lead = h("span");
          while (li.firstChild) lead.append(li.firstChild);
          text.append(lead);
          if (why) { why.classList.add("why"); text.append(why); }
          const b = h("button", { type: "button", class: "opt" }, text);
          const right = li.hasAttribute("data-correct");
          b.addEventListener("click", () => {
            if (done) return;
            b.classList.add(right ? "right" : "wrong", "shown");
            if (first) { record(right); first = false; }
            if (right) { done = true; solved(); btns.forEach((o) => { o.disabled = true; o.classList.add("shown"); }); say("ok", "Right."); }
            else { b.disabled = true; say("no", "Not that one. Read why, then try again."); }
          });
          ul.append(h("li", null, b));
          return b;
        });
        body.append(ul, verdict);
        if (prev && prev.ok) say("ok", "You answered this one before.");
      } else if (type === "num") {
        const ans = parseFloat(q.getAttribute("data-answer"));
        const tol = parseFloat(q.getAttribute("data-tol") || "0.02");
        const rel = q.getAttribute("data-tol-mode") !== "abs";
        const why = q.querySelector(".why");
        const input = h("input", { type: "text", inputmode: "decimal", "aria-label": "Your answer", id: `q-${nodeId}-${qi}`, placeholder: "a number", autocomplete: "off" });
        const exp = h("div", { class: "explain-box", hidden: true });
        if (why) exp.append(...why.childNodes);
        let first = true;
        const reveal = h("button", { type: "button", class: "link-btn", hidden: true, onclick: () => { exp.hidden = false; reveal.hidden = true; } }, "Show the answer");
        const check = () => {
          const v = parseFloat(String(input.value).replace(/[\u2212\u2013]/g, "-").replace(/,/g, ""));
          if (!Number.isFinite(v)) { say("no", "Enter a number."); return; }
          const ok = rel ? Math.abs(v - ans) <= Math.abs(ans) * tol + 1e-12 : Math.abs(v - ans) <= tol;
          if (first) { record(ok); first = false; }
          if (ok) { solved(); say("ok", "Right."); exp.hidden = false; reveal.hidden = true; }
          else { say("no", "Not quite."); reveal.hidden = false; }
        };
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") check(); });
        body.append(h("div", { class: "numrow" }, input, h("button", { type: "button", class: "btn", onclick: check }, "Check"), reveal), verdict, exp);
        if (prev && prev.ok) say("ok", "You answered this one before.");
      } else {
        // reveal / explain: hints, then a solution, then a self-assessment
        const hints = [...q.querySelectorAll(":scope > .hint")];
        const answer = q.querySelector(":scope > .answer");
        const actions = h("div", { class: "q-actions" });
        const area = h("div");
        let mine = null;
        if (type === "explain") {
          mine = h("textarea", { placeholder: "Write your answer in your own words. LaTeX between dollar signs is fine.", id: `q-${nodeId}-${qi}`, "aria-label": "Your answer" });
          body.append(mine);
        }
        let hi = 0;
        const hintBtn = h("button", { type: "button", class: "link-btn" }, hints.length ? "Hint" : "");
        const showAns = h("button", { type: "button", class: "link-btn" }, type === "explain" ? "Show the model answer" : "Show the solution");
        const self = h("div", { class: "q-actions", hidden: true },
          h("span", { class: "ask-you", text: "Did you have it?" }),
          h("button", { type: "button", class: "btn plain", onclick: () => { record(true); self.hidden = true; say("ok", "Noted."); } }, "Yes"),
          h("button", { type: "button", class: "btn plain", onclick: () => { record(false); self.hidden = true; say("no", "Noted. Worth another pass."); } }, "Not yet"));
        hintBtn.addEventListener("click", () => {
          if (hi >= hints.length) return;
          const hb = h("div", { class: "hint-box", "data-label": hints.length > 1 ? `Hint ${hi + 1}` : "Hint" }, ...hints[hi].childNodes);
          const fp = hb.querySelector("p"); if (fp) fp.setAttribute("data-label", hb.dataset.label);
          area.append(hb); renderMath(hb); hi++;
          hintBtn.textContent = hi < hints.length ? "Another hint" : "No more hints";
          if (hi >= hints.length) hintBtn.disabled = true;
        });
        showAns.addEventListener("click", () => {
          if (!answer) return;
          const ab = h("div", { class: "answer-box" }, ...answer.childNodes);
          area.append(ab); renderMath(ab); showAns.hidden = true; self.hidden = false;
        });
        if (hints.length) actions.append(hintBtn);
        if (answer) actions.append(showAns);
        if (type === "explain") actions.append(tutorCheck(q, stem, answer, mine, area));
        body.append(actions, area, self, verdict);
        if (prev) say(prev.ok ? "ok" : "no", prev.ok ? "You said you had this one." : "Last time: not yet.");
      }
      box.append(card);
    });
    retally();
    return box;
  }

  /* ---------------- asking ---------------- */
  let samplePromise = null;
  const getSample = () => (samplePromise = samplePromise || (window.claude && typeof window.claude.use === "function" ? window.claude.use("sample").catch(() => null) : Promise.resolve(null)));
  const askCopy = {
    not_granted: "Asking is switched off for this page. You can allow it from the page’s permissions.",
    sampling_disabled: "Asking isn’t available on this account.",
    rate_limited: "Too many questions at once. Wait a minute and ask again.",
    session_expired: "Sign in again to ask.",
    refused: "That question couldn’t be answered. Try rephrasing it.",
    prompt_too_large: "That’s too long to send. Shorten it and try again.",
  };
  const TUTOR = "You are a patient, rigorous tutor in theoretical physics. The learner is a physicist re-learning quantum field theory through the path integral, who loves the geometric viewpoint of Nakahara's 'Geometry, Topology and Physics' and Schuller's 'Geometric Anatomy of Theoretical Physics'. Answer precisely and briefly (under about 250 words unless asked for a derivation). Use LaTeX between $...$ or $$...$$ for all mathematics. Use plain paragraphs and short lists; no headings. When it genuinely helps, point to the geometric meaning. If something is beyond what you can state confidently, say so.";
  function tutorCheck(q, stem, answer, mine, area) {
    const b = h("button", { type: "button", class: "link-btn", hidden: true }, "Check my answer");
    getSample().then((s) => { if (s) b.hidden = false; });
    b.addEventListener("click", async () => {
      const sample = await getSample();
      if (!sample || !mine.value.trim()) { mine.focus(); return; }
      b.disabled = true;
      const out = h("div", { class: "msg inline", "data-who": "Tutor" }, "Reading your answer…");
      area.append(out);
      const prompt = `${TUTOR}\n\nThe learner answered a question. Judge whether their answer is correct and complete, in 2–5 sentences: say what is right, what is missing or wrong, and one hint to go further. Start with one of: "Correct.", "Partly." or "Not yet.".\n\nQuestion:\n${stem.textContent.trim()}\n\nModel answer (for you; the learner has not necessarily seen it):\n${answer ? answer.textContent.trim() : "(none)"}\n\nLearner's answer:\n${mine.value.trim()}`;
      try { await sample(prompt, { cache: false, onText: ({ text }) => { out.innerHTML = md(text); renderMath(out); } }); }
      catch (e) { out.textContent = askCopy[e && e.code] || "That didn’t go through. Try again in a moment."; }
      b.disabled = false;
    });
    return b;
  }
  function buildAsk(n, pageTextRaw) {
    const sec = h("section", { class: "block ask", "aria-label": "Ask about this page" },
      h("h2", { text: "Ask about this page" }),
      h("p", { class: "block-sub", text: "Claude answers from this page’s text. A generated answer can be wrong; where it disagrees with the readings below, trust the readings." }));
    const off = h("p", { class: "ask-off", text: "Asking works when this page is open in Claude." });
    const ta = h("textarea", { id: `ask-${n.id}`, placeholder: `Ask anything about “${n.title}”.`, "aria-label": "Your question" });
    const status = h("span", { class: "status", "aria-live": "polite" });
    const askBtn = h("button", { type: "button", class: "btn" }, "Ask");
    const stopBtn = h("button", { type: "button", class: "btn plain", hidden: true }, "Stop");
    const thread = h("div", { class: "thread" });
    const turns = [];
    const quick = ["Explain this another way", "Where does geometry come into this?", "Walk me through the key derivation", "Give me a harder question"];
    const sugg = h("div", { class: "sugg" }, quick.map((t) => h("button", { type: "button", class: "link-btn", onclick: () => { ta.value = t; ask(); } }, t)));
    const live = h("div", { hidden: true }, sugg, ta, h("div", { class: "row" }, askBtn, stopBtn, status), thread);
    sec.append(off, live);
    let ctl = null;
    getSample().then((s) => { if (s) { off.hidden = true; live.hidden = false; } });
    async function ask() {
      const sample = await getSample();
      const q = ta.value.trim();
      if (!sample || !q || ctl) return;
      ta.value = "";
      thread.append(h("div", { class: "msg me", "data-who": "You", text: q }));
      const out = h("div", { class: "msg", "data-who": "Tutor" }, "Thinking…");
      thread.append(out);
      const ctx = `${TUTOR}\n\nThe learner is reading the page “${n.title}” (${n.short}). Its text (LaTeX source) is:\n<<<\n${pageTextRaw.slice(0, 14000)}\n>>>\n\nAnswer the learner's questions about it.`;
      turns.push({ role: "user", content: q });
      const input = [{ role: "user", content: ctx }, ...turns.slice(-8)];
      ctl = new AbortController();
      askBtn.disabled = true; stopBtn.hidden = false; status.textContent = "";
      try {
        const { text, truncated } = await sample(input, { cache: false, signal: ctl.signal, onText: ({ text }) => { out.innerHTML = md(text); renderMath(out); } });
        turns.push({ role: "assistant", content: text });
        if (truncated) status.textContent = "The answer was cut short. Ask for a smaller piece.";
      } catch (e) {
        if (e && e.text) { out.innerHTML = md(e.text); renderMath(out); } else out.remove();
        turns.pop();
        if (!e || e.code !== "cancelled") status.textContent = askCopy[e && e.code] || "That didn’t go through. Try again in a moment.";
        if (e && (e.code === "not_granted" || e.code === "sampling_disabled")) { live.hidden = true; off.hidden = false; off.textContent = askCopy[e.code]; }
      } finally { ctl = null; askBtn.disabled = false; stopBtn.hidden = true; }
    }
    askBtn.addEventListener("click", ask);
    stopBtn.addEventListener("click", () => ctl && ctl.abort());
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) ask(); });
    return sec;
  }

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

  /* ---------------- notes and the end of a page ---------------- */
  function buildNotes(id) {
    const ta = h("textarea", { id: `note-${id}`, placeholder: "Your own words, a derivation you want to keep, a question for later…", "aria-label": "Your notes on this idea" });
    ta.value = Store.note(id);
    const saved = h("div", { class: "saved", "aria-live": "polite" });
    const view = h("div", { class: "note-view", "aria-label": "Your notes, typeset" });
    const typeset = () => { const v = ta.value; if (/\$[^$]+\$/.test(v)) { view.innerHTML = md(v); renderMath(view); } else view.textContent = ""; };
    let t = 0, t2 = 0;
    ta.addEventListener("input", () => {
      saved.textContent = "Saving…";
      clearTimeout(t); clearTimeout(t2);
      t2 = setTimeout(typeset, 250);
      t = setTimeout(() => Store.setNote(id, ta.value, (ok) => { saved.textContent = ok ? (Store.mode === "account" ? "Saved to your account." : "Saved in this browser.") : "Couldn’t save just now. Your text is still here."; }), 400);
    });
    typeset();
    return h("section", { class: "block notes", "aria-label": "Your notes" },
      h("h2", { text: "Your notes" }),
      h("p", { class: "block-sub", text: "Private to you. Mathematics between dollar signs is typeset underneath as you write." }), ta, saved, view);
  }
  function routeFor(id) {
    const rid = Store.route();
    return ROUTES.find((x) => x.id === rid && x.nodes.includes(id)) || ROUTES.find((x) => x.order && x.plate === NODES.get(id).plate);
  }
  function buildFinish(id, onRoute) {
    const n = NODES.get(id);
    const got = h("button", { type: "button", class: "btn plain" }, TS.mark("got"), "I’ve got this");
    const shaky = h("button", { type: "button", class: "btn plain" }, TS.mark("shaky"), "Still shaky");
    const onward = h("section", { class: "onward", "aria-label": "Where next" });
    let endLoc = null;
    // Where next: the reader's position on the map once more, the next stop on the route, and whatever else this idea opens.
    function fill() {
      if (endLoc) endLoc.destroy();
      onward.textContent = "";
      const r = routeFor(id), i = r.nodes.indexOf(id), all = !!r.order;
      const prev = r.nodes[i - 1] || null, next = r.nodes[i + 1] || null;
      endLoc = buildLocator(id, { next });
      const locBtn = h("button", { type: "button", class: "locator end", "aria-label": "You are here on the map. Open the map.", onclick: () => MapSheet.open(id, locBtn) },
        endLoc.el, h("span", { class: "lc-cap" }, locKey("here", "You are here"), next ? locKey("next", "Next") : null, h("span", { class: "lc-open", text: "Open the map" })));
      const list = h("div", { class: "onward-list" });
      if (next) {
        const m = NODES.get(next);
        const a = h("a", { class: "onward-next", href: "#" + next, rel: "next" }, TS.glyph(next, null, "onward-glyph"),
          h("small", { text: all ? `Next in reading order, idea ${i + 2} of ${r.nodes.length}` : `Next on ${r.name}, stop ${i + 2} of ${r.nodes.length}` }),
          h("b", { text: m.title }), h("span", { class: "onward-s" }, typeset(m.short)));
        // the next page grows out of this emblem
        a.addEventListener("click", (e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) fromNode = { id: next, rect: a.querySelector(".onward-glyph").getBoundingClientRect(), inv: false, at: performance.now() }; });
        list.append(a);
      } else {
        list.append(h("p", { class: "onward-done", text: all ? "This is the last idea on this map." : `This is the last stop on ${r.name}.` }));
      }
      const elsewhere = next ? [] : nextUp().filter((x) => x !== id && !n.leads.includes(x)).slice(0, 4);
      const also = n.leads.filter((x) => x !== next);
      if (also.length) {
        list.append(h("p", { class: "onward-k", text: next ? "This idea also opens" : "This idea opens" }));
        list.append(h("ul", { class: "onward-also" }, also.map((x) => {
          const miss = NODES.get(x).needs.filter((q) => q !== id && Store.state(q) === "new");
          return h("li", null, idea(x), miss.length ? h("small", null, "also leans on ", ideaList(miss, ", ")) : h("small", { text: "nothing else needed first" }));
        })));
      }
      // the end of a route is not the end of the map
      if (elsewhere.length) {
        list.append(h("p", { class: "onward-k", text: "Ready next elsewhere in the atlas" }));
        list.append(h("ul", { class: "onward-also" }, elsewhere.map((x) => h("li", null, idea(x), h("small", null, typeset(NODES.get(x).short))))));
      }
      if (prev) list.append(h("p", { class: "onward-prev" }, h("span", { text: all ? "Before this: " : `Before this on ${r.name}: ` }), idea(prev)));
      onward.append(h("h2", { class: "onward-h", text: "From here" }), buildRouteLine(id, onRoute, { compact: true }), h("div", { class: "onward-grid" }, locBtn, list));
      endLoc.fit();
    }
    const sync = () => { const st = Store.state(id); got.setAttribute("aria-pressed", String(st === "got")); shaky.setAttribute("aria-pressed", String(st === "shaky")); };
    got.addEventListener("click", () => { Store.setStatus(id, Store.state(id) === "got" ? null : "got"); sync(); fill(); });
    shaky.addEventListener("click", () => { Store.setStatus(id, Store.state(id) === "shaky" ? null : "shaky"); sync(); fill(); });
    sync();
    const el = h("footer", { class: "l-end" },
      h("div", { class: "feel" }, h("p", { class: "feel-q", text: "How does this idea sit with you?" }), got, shaky), onward);
    fill();
    return { el, refresh: fill, destroy: () => endLoc && endLoc.destroy() };
  }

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

  /* ---------------- books ---------------- */
  function renderBooks() {
    $main.append(h("header", { class: "page-head" },
      h("h1", { text: "From the books to the map" }),
      h("p", { text: "Each chapter and lecture, with the ideas on the map that use it. A row without ideas is territory still to chart." })));
    const wrap = h("div", { class: "books" });
    const nodesFor = (kind, num) => DATA.nodes.filter((n) => (n.books || []).some((b) => b.book === kind && String(b.n) === String(num))).map((n) => n.id);
    const inOrder = (ids) => ORDER.filter((id) => ids.includes(id));
    const nk = BOOKS.nakahara;
    if (nk && nk.chapters) {
      wrap.append(h("section", { class: "book" },
        h("h2", { text: nk.title || "Geometry, Topology and Physics" }),
        h("p", { class: "by", text: `M. Nakahara${nk.edition ? `, ${nk.edition} edition` : ""}${nk.year ? ` (${nk.year})` : ""}${nk.publisher ? `. ${nk.publisher}` : ""}.` }),
        h("ol", null, nk.chapters.map((c) => {
          const ids = inOrder([...new Set([...(c.nodes || []), ...nodesFor("nakahara", c.num)])].filter((x) => NODES.has(x)));
          return h("li", { class: ids.length ? "" : "todo" }, h("span", { class: "n", text: c.num }), h("span", { class: "t" }, c.title, c.page ? h("span", { class: "v", text: `p. ${c.page}` }) : null),
            (c.sections || []).length ? h("span", { class: "secs", text: c.sections.map((s) => `${s.num} ${s.title}`).join(", ") }) : null,
            ids.length ? h("span", { class: "ns" }, ideaList(ids)) : h("span", { class: "secs", text: "Not on the map yet." }));
        }))));
    }
    const sc = BOOKS.schuller;
    if (sc && sc.lectures) {
      wrap.append(h("section", { class: "book" },
        h("h2", { text: sc.title || "Lectures on the Geometric Anatomy of Theoretical Physics" }),
        h("p", { class: "by" }, sc.lecturer ? sc.lecturer + ". " : "Frederic Schuller. ", safeUrl(sc.playlist) ? ext(sc.playlist, "The whole playlist") : null),
        h("ol", null, sc.lectures.map((l) => {
          const ids = inOrder([...new Set([...(l.nodes || []), ...nodesFor("schuller", l.num)])].filter((x) => NODES.has(x)));
          const href = safeUrl(l.url);
          const nt = l.notes && LIBK.get(l.notes.key);
          const nhref = nt && safeUrl(pdfLink(nt, l.notes.page));
          return h("li", { class: ids.length ? "" : "todo" }, h("span", { class: "n", text: l.num }),
            h("span", { class: "t" }, l.title, href ? ext(href, "Watch", "v") : null, nhref ? ext(nhref, `Notes, p. ${l.notes.page}`, "v") : null),
            ids.length ? h("span", { class: "ns" }, ideaList(ids)) : h("span", { class: "secs", text: "Not on the map yet." }));
        }))));
    }
    if (!wrap.children.length) wrap.append(h("p", { class: "empty", text: "The book maps are being assembled." }));
    $main.append(wrap);
  }

  /* ---------------- one figure alone (for working on a simulation) ---------------- */
  function renderLab(name) {
    const fig = h("figure", { class: "sim", "data-sim": name, "data-opts": (DATA.labOpts && DATA.labOpts[name]) || "{}" }, h("figcaption", { text: `The simulation “${name}”, alone.` }));
    const prose = h("div", { class: "prose" }, fig);
    $main.append(h("header", { class: "page-head" }, h("h1", { text: name })), prose);
    renderMath(prose);
    onDispose(TS.mountSims(prose));
  }

  /* ---------------- the map, over the page ---------------- */
  /* The same plate, opened over whatever is being read, with the reader's place marked on it.
     Picking an idea goes there; closing it leaves the page exactly as it was. */
  const MapSheet = (() => {
    let box = null, plate = null, framed = null, opener = null, drawn = null, reading = null, sizer = null, resize = null;
    const minis = [];
    function mount(id) {
      const last = Store.last();
      reading = id && NODES.has(id) ? id : null;
      const hereId = reading || (last && NODES.has(last) ? last : null), n = hereId ? NODES.get(hereId) : null;
      const sheets = PLATES.filter((pl) => pl.drawn), many = sheets.length > 1, hereLabel = reading ? "You are here" : "You left off here";
      const where = h("p", { class: "msheet-where" });
      if (reading) where.append("You are reading ", h("b", { text: `${n.code}\u2002${n.title}` }), `, idea ${n.at} of ${n.plate.ids.length} on Map ${n.plate.num}, ${n.plate.name}.`);
      else if (n) where.append("You left off at ", h("b", { text: `${n.code}\u2002${n.title}` }), ". Pick any idea to open it.");
      else where.append("Pick any idea to open it.");
      const shut = h("button", { type: "button", class: "link-btn msheet-x", onclick: () => close() }, "Close");
      // the plates of the atlas, each as a miniature: one is open at a time
      const tabs = many ? h("div", { class: "msheet-plates", role: "group", "aria-label": "The maps" }) : null;
      const out = h("span", { class: "msheet-out" });
      const pick = h("ul", { class: "routes-pick", "aria-label": "Draw a route on the map" });
      const act = h("p", { class: "msheet-route", "aria-live": "polite" });
      const slot = h("div", { class: "msheet-slot" });
      // a route drawn on the map, and the choice to follow it
      const show = (rid) => {
        drawn = rid;
        const r = rid ? ROUTES.find((x) => x.id === rid) : null;
        pick.querySelectorAll("button").forEach((b) => { const on = b.dataset.r === String(rid); b.setAttribute("aria-pressed", String(on)); b.classList.toggle("hl", on); });
        plate.drawRoute(r);
        act.textContent = "";
        if (resize) requestAnimationFrame(resize);
        if (!r) return;
        const i = reading ? r.nodes.indexOf(reading) : -1, cur = Store.route(), all = !!r.order, mine = all ? !cur || cur === r.id : cur === r.id;
        const here = r.on.get(plate.pl);
        act.append(h("b", { text: r.name }), `, ${words(r.nodes.length)} ${all ? "ideas" : "stops"}${many && !all ? (here ? `, ${words(here)} on this map` : ", none on this map") : ""}${i >= 0 ? `; this page is ${all ? "idea" : "stop"} ${i + 1}` : reading && !all ? "; this page is not on it" : ""}. `);
        if (mine) act.append("You are following it.");
        else act.append(h("button", { type: "button", class: "link-btn", onclick: () => {
          Store.route(all ? null : r.id);
          if (i >= 0) { if (lessonRefresh) lessonRefresh(); close(); } else go(firstUnfinished(r.nodes));
        } }, i >= 0 ? "Follow it from here" : `Follow it from ${NODES.get(firstUnfinished(r.nodes)).title}`));
      };
      const turn = (pl) => {
        if (framed) framed.destroy();
        if (plate) plate.destroy();
        plate = buildPlate({ plate: pl, here: hereId, hereLabel, bold: !!reading, onPick: (to) => { if (to === current) close(); else go(to); } });
        framed = withNavigator(plate, hereId);
        slot.textContent = "";
        slot.append(framed.el);
        pick.textContent = "";
        pick.append(h("li", null, h("b", { text: "Draw a route" })));
        for (const r of routesOn(pl)) pick.append(h("li", null, h("button", { type: "button", "data-r": r.id, "aria-pressed": "false", title: r.order ? r.name : null, onclick: () => show(drawn === r.id ? null : r.id) }, r.order && many ? "This map, in order" : r.name)));
        if (tabs) tabs.querySelectorAll("button").forEach((b) => { const on = b.dataset.plate === pl.id; b.setAttribute("aria-pressed", String(on)); if (on && tabs.scrollWidth > tabs.clientWidth + 2) tabs.scrollLeft = b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2; });
        // ways out of the sheet: this map's own page, its subject among the plates, and the front page
        out.textContent = "";
        if (current !== "plate-" + pl.id) out.append(h("a", { class: "msheet-front", href: "#plate-" + pl.id, text: `Map ${pl.num}, its page and contents` }));
        out.append(h("a", { class: "msheet-front", href: "#plates--" + pl.subject.id, text: pl.subject.name === pl.name.replace("&", "and") ? "Among the plates" : pl.subject.name }), h("a", { class: "msheet-front", href: "#map", text: "The front page" }));
        show(drawn);
        if (resize) { resize(); plate.settle(); plate.center(hereId, 0.5); framed.sync(); }
      };
      if (tabs) for (const pl of sheets) {
        const mini = buildLocator(hereId, { plate: pl, bare: true, px: { far: 0.9, own: 0.9, near: 0.9, next: 0.9, here: 1.9, halo: 4.6 } });
        minis.push(mini);
        mini.el.style.aspectRatio = `${pl.w} / ${pl.h}`;
        tabs.append(h("button", { type: "button", "data-plate": pl.id, "aria-pressed": "false", "aria-label": `Map ${pl.num}, ${pl.name}`, onclick: () => turn(pl) }, mini.el, h("span", { class: "fig-n", text: pl.num }), h("span", { class: "msheet-pn", text: pl.short || pl.name })));
      }
      const legend = legendOf();
      box = h("div", { class: "msheet", onpointerdown: (e) => { if (e.target === box) close(); } },
        h("div", { class: "msheet-box", role: "dialog", "aria-modal": "true", "aria-label": "The map", tabindex: "-1" },
          h("header", { class: "msheet-head" }, h("h2", { text: "The map" }), where, tabs, shut),
          pick, act, slot,
          h("footer", { class: "msheet-foot" }, legend, out)));
      document.body.append(box);
      document.documentElement.style.overflow = "hidden";
      const chosen = Store.route();
      drawn = chosen && ROUTES.some((r) => r.id === chosen) ? chosen : null;
      turn((n && n.plate) || sheets[0]);
      /* The plate is drawn as large as the window allows without scrolling up and down, never smaller than can be read;
         on a wide screen the sheet then closes round it. */
      const inner = box.querySelector(".msheet-box");
      const size = () => {
        if (!box) return;
        const P = plate.pl, room = framed.el;
        const cs = getComputedStyle(box), full = matchMedia("(max-width: 1100px)").matches;   // there the sheet fills the screen
        const availW = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (full ? 0 : 2);
        for (let pass = 0; pass < 2; pass++) {
          const chrome = inner.offsetHeight - room.offsetHeight;
          const availH = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - chrome - (full ? 0 : 2);
          const tall = Math.floor((availH * P.w) / P.h), lo = Math.round(P.w * 0.705), hi = Math.round(P.w * 1.15);
          // room for the whole map: fit it; otherwise it slides sideways, so let it take the height
          const w = availW >= lo ? Math.max(lo, Math.min(availW, tall, hi)) : Math.max(lo, Math.min(hi, tall));
          plate.svg.style.minWidth = plate.svg.style.width = plate.svg.style.maxWidth = w + "px";
          // the sheet closes round the map, but stays wide enough for its own head
          inner.style.width = full ? "" : Math.min(availW, Math.max(w, 1000)) + 2 + "px";
        }
        framed.sync();
      };
      resize = size;
      size();
      plate.settle();
      plate.center(hereId, 0.5);
      framed.sync();
      // the route in use may be off the edge of the row on a phone
      const on = pick.querySelector('[aria-pressed="true"]');
      if (on && pick.scrollWidth > pick.clientWidth + 2) pick.scrollLeft += on.getBoundingClientRect().left - pick.getBoundingClientRect().left - 96;
      if (typeof ResizeObserver === "function") { sizer = new ResizeObserver(size); sizer.observe(box); }
      box.addEventListener("keydown", onKey);
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      // keep the keyboard inside the sheet while it is open
      const items = [...box.querySelectorAll('button, a[href], [tabindex="0"]')].filter((el) => el.getClientRects().length);
      if (!items.length) return;
      const first = items[0], lastEl = items[items.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || !box.contains(at) || at === box.firstChild)) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && at === lastEl) { e.preventDefault(); first.focus(); }
    }
    function unmount() {
      if (!box) return;
      box.remove(); box = null;
      if (sizer) { sizer.disconnect(); sizer = null; }
      resize = null;
      if (framed) framed.destroy();
      if (plate) plate.destroy();
      plate = framed = null;
      while (minis.length) minis.pop().destroy();
      document.documentElement.style.overflow = "";
    }
    // the small map on the page opens out into the large one, and folds back into it
    function morph(change) {
      if (!Move.can()) { change(); return; }
      const small = () => { const el = document.querySelector(".locator.main > svg"); return Move.inView(el) ? el : null; };
      Move.clear();
      Move.name(box ? Move.plateOf(plate.el) : small(), "ts-map");
      Move.run(() => { const was = !!box; change(); Move.name(was ? small() : box ? Move.plateOf(plate.el) : null, "ts-map"); });
    }
    function open(id, from) {
      if (box) return;
      opener = from || document.activeElement;
      morph(() => { if (box) return; mount(id); box.querySelector(".msheet-box").focus({ preventScroll: true }); });
    }
    // back = true: the reader closed it; false: the page underneath is changing and takes care of the move itself
    function close(back = true) {
      if (!box) return;
      if (!back) { unmount(); return; }
      morph(() => { unmount(); if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true }); });
    }
    return { open, close, toggle: (id, from) => (box ? close() : open(id, from)), get isOpen() { return !!box; } };
  })();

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

  /* ---------------- paper or blackboard ---------------- */
  const Surface = (() => {
    const root = document.documentElement, KEY = "ts.surface.v1";
    const now = () => getComputedStyle(root).getPropertyValue("--surface").trim() || "paper";
    function host() { root.removeAttribute("data-surface"); return now(); }
    function toggle() {
      const want = now() === "board" ? "paper" : "board";
      const base = host();
      // keep an override only when it differs from what the viewer's own theme would give
      if (want !== base) root.setAttribute("data-surface", want);
      try { if (want !== base) localStorage.setItem(KEY, want); else localStorage.removeItem(KEY); } catch (e) { /* storage off */ }
      label();
    }
    const btn = document.getElementById("surface");
    function label() { const to = now() === "board" ? "paper" : "the blackboard"; btn.setAttribute("aria-label", "Switch to " + to); btn.title = "Switch to " + to; }
    btn.addEventListener("click", toggle);
    label();
    return { toggle };
  })();

  /* ---------------- keys ---------------- */
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (document.activeElement && document.activeElement.isContentEditable)) return;
    if (Find.isOpen) return;
    if (e.key === "m") openMap();
    else if (MapSheet.isOpen) return;
    else if (e.key === "/") { e.preventDefault(); Find.open(); }
    else if (e.key === "b") Surface.toggle();
    else if ((e.key === "[" || e.key === "]") && NODES.has(current)) {
      const r = routeFor(current), i = r.nodes.indexOf(current), to = r.nodes[i + (e.key === "]" ? 1 : -1)];
      if (to) go(to);
    }
  });

  // "Map" in the bar: over a lesson the map of its neighbourhood opens on the spot; from anywhere else it is the way to the front page
  function openMap(from) {
    if (NODES.has(current) || MapSheet.isOpen) MapSheet.toggle(NODES.has(current) ? current : null, from);
    else go("map");
  }
  document.querySelector('.nav a[data-nav="map"]').addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    fresh = false;   // no change of page follows
    openMap(e.currentTarget);
  });
  document.getElementById("here").addEventListener("click", (e) => openMap(e.currentTarget));

  /* ---------------- start ---------------- */
  // pictograms in the shell
  document.querySelector(".brand-mark").innerHTML = TS.icons.brand;
  document.querySelector("#find-open svg").innerHTML = TS.icons.find;
  document.querySelector(".find-in svg").innerHTML = TS.icons.find;
  document.querySelector("#surface svg").innerHTML = TS.icons.surface;

  // A new version reloads the page for everyone who has it open: put back where they were and what they had typed.
  const hot = window.claude && window.claude.hot;
  function snapshot() {
    const fields = {};
    $main.querySelectorAll("textarea[id], input[type=text][id]").forEach((el) => { if (el.value) fields[el.id] = el.value; });
    return { hash: location.hash, y: Math.round(window.scrollY), fields };
  }
  function restore(d) {
    if (!d || d.hash !== location.hash) return;
    for (const [id, v] of Object.entries(d.fields || {})) { const el = document.getElementById(id); if (el && !el.value) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); } }
    if (d.y) window.scrollTo(0, d.y);
  }
  async function start(saved) {
    try {
      const [data, lessons, worlds, list] = await Promise.all([loadData(), loadLessons(), loadPart("studies", "s-data"), loadPart("plates", "p-data")]);
      prepare(data, lessons, worlds, list);
    } catch (e) {
      console.error(e);
      $main.textContent = "";
      $main.append(h("div", { class: "fail" }, h("h1", { text: "The notes did not load" }), h("p", { text: "The page could not fetch its lessons. Check the connection, then try again." }), h("button", { type: "button", class: "btn", onclick: () => location.reload() }, "Try again")));
      return;
    }
    window.addEventListener("hashchange", route);
    route();
    restore(saved);
    // the notices are fetched the first time they are opened
    const notices = document.getElementById("notices"), noticesText = document.getElementById("notices-text");
    if (notices && noticesText) notices.addEventListener("toggle", () => {
      if (!notices.open || noticesText.textContent.trim()) return;
      fetch("licenses.txt").then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then((t) => { noticesText.textContent = t; })
        .catch(() => { noticesText.textContent = "The notices could not be loaded. They are in the file licenses.txt beside this page."; });
    });
    if (hot && hot.snapshot) hot.snapshot(snapshot);
    // progress can change behind the map (another device, or the account arriving): redraw it in place
    Store.subscribe(() => {
      if (current === "map") { if (front) front.onward(); return; }
      if (current === "plates") { if (subjects) subjects.again(); return; }
      if (plateOfView(current) && !Find.isOpen && !MapSheet.isOpen) { const y = window.scrollY, v = current; draw(v); window.scrollTo(0, y); onScroll(); } });
    Store.connect();
  }
  if (hot && typeof hot.ready === "function") hot.ready(start); else start((hot && hot.data) || {});
})();
