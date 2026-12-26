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
  async function loadLessons() {
    if (document.querySelector('template[id^="node-"]')) return document;
    return new DOMParser().parseFromString(await get("lessons.html", "text"), "text/html");
  }

  let DATA, LESSONS, NODES, PARTS, PLATES, LIB, LIBK, BOOKS, ORDER, START, ROUTES;
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const words = (n) => (n < 20 ? SMALL[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? "-" + SMALL[n % 10] : "") : String(n));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

  function prepare(data, lessons) {
    DATA = data; LESSONS = lessons;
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
    // links from one plate to another: an idea is used there, or rests on mathematics here. Never a prerequisite.
    for (const n of DATA.nodes) { n.feeds = (n.feeds || []).filter((x) => NODES.has(x)); n.roots = []; }
    for (const n of DATA.nodes) for (const x of n.feeds) NODES.get(x).roots.push(n.id);
    LIB = DATA.library || { items: [], readings: {} };
    LIBK = new Map((LIB.items || []).map((it) => [it.key, it]));
    BOOKS = DATA.books || {};
    START = ORDER.find((id) => !NODES.get(id).planned) || ORDER[0];
    // the routes, and each plate read in its own order (the first keeps the name stored progress knows it by)
    ROUTES = (DATA.routes || []).map((r) => Object.assign({}, r, { nodes: r.nodes.filter((id) => NODES.has(id)) }))
      .concat(PLATES.filter((pl) => pl.drawn).map((pl) => ({ id: pl.at ? "all-" + pl.id : "all", name: `${pl.name}, in order`, blurb: "Every idea on this plate, each one after the ideas it leans on.", nodes: pl.ids, order: true, plate: pl })));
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
    // addresses from before the atlas opened on its chart: the key map is the front page now, and each plate has a page of its own
    const old = DATA.old_plates || {};
    if (id === "space") { id = "map"; sub = null; }
    if (id === "map" && sub && /^plate-/.test(sub)) { id = sub; sub = null; }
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
    const view = id === "library" || id === "books" || id === "studies" || id.startsWith("lab-") || NODES.has(id) || plateOfView(id) ? id : "map";
    // an old address is rewritten as the new one, without adding a step to the history
    if (moved) { try { history.replaceState(history.state, "", "#" + (sub == null ? id : id + "--" + sub)); } catch (e) { /* not allowed here */ } }
    if (view === current) {
      // the same page: move within it, never redraw (answers and figures stay as they are)
      MapSheet.close(false);
      if (sub != null) jump(view, sub); else window.scrollTo(0, fresh ? 0 : scrollMemo.get(view) || 0);
      fresh = false; fromNode = null;
      return;
    }
    if (current) scrollMemo.set(current, window.scrollY);
    const top = fresh, from = current, pick = fromNode && fromNode.id === view && performance.now() - fromNode.at < 1200 ? fromNode : null;
    const pick2 = fromPlate && performance.now() - fromPlate.at < 1200 ? fromPlate : null;
    fresh = false; fromNode = null; fromPlate = null;
    const paint = () => {
      MapSheet.close(false);
      draw(view);
      if (sub != null) jump(view, sub, true); else window.scrollTo(0, top ? 0 : scrollMemo.get(view) || 0);
      onScroll();
    };
    const isIdea = (v) => !!v && NODES.has(v), isPlate = (v) => !!plateOfView(v);
    const q = (sel) => document.querySelector(sel);
    // between the chart and a plate: the disc opens out into the plate's map, and the chart folds down into the small one at the head of the plate
    if (Move.can() && ((from === "map" && isPlate(view)) || (isPlate(from) && view === "map"))) {
      const disc = (pid) => { const g = q(`.space-map .node[data-plate="${pid}"] .disc`); return g && Move.inView(g) ? g.getBoundingClientRect() : null; };
      const chart = () => Move.plateOf(q(".home .space-map")), small = () => { const el = q(".pl-world svg"); return Move.inView(el) ? el : null; };
      const sheet = () => Move.plateOf(q(".pl-page .plate"));
      Move.clear();
      if (isPlate(view)) {
        const pid = view.slice(6), at = pick2 && pick2.id === pid ? pick2.rect : disc(pid);
        if (at && at.width) Move.name(Move.ghost(null, at), "ts-map");
        Move.name(chart(), "ts-world");
        Move.run(() => { paint(); Move.name(sheet(), "ts-map"); Move.name(small(), "ts-world"); });
      } else {
        const pid = from.slice(6);
        Move.name(sheet(), "ts-map"); Move.name(small(), "ts-world");
        Move.run(() => { paint(); const at = disc(pid); if (at) Move.name(Move.ghost(null, at), "ts-map"); Move.name(chart(), "ts-world"); });
      }
      return;
    }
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
  function draw(view) {
    if (disposeView) { try { disposeView(); } catch (e) { console.error(e); } disposeView = null; }
    $main.textContent = "";
    document.querySelectorAll(".nav a").forEach((a) => a.removeAttribute("aria-current"));
    setHere("");
    current = view;
    $bar.classList.toggle("reading", NODES.has(view));
    try {
      if (view === "map") { navOn("map"); renderHome(); }
      else if (plateOfView(view)) { navOn("map"); renderPlatePage(plateOfView(view)); }
      else if (view === "library") { navOn("library"); renderLibrary(); }
      else if (view === "books") { navOn("books"); renderBooks(); }
      else if (view === "studies") { navOn("studies"); renderStudies(); }
      else if (view.startsWith("lab-")) renderLab(view.slice(4));
      else renderLesson(view);
    } catch (e) {
      console.error(e);
      $main.append(h("div", { class: "fail" }, h("h1", { text: "This page did not open" }), h("p", { text: "Something went wrong while drawing it: " + (e && e.message) + "." }), h("a", { class: "btn", href: "#map", text: "Back to the map" })));
    }
    setBearing();
  }
  /* The bearing: the plate at the size of a word, beside "Map" in the bar, with the reader's place marked.
     On a page of the course it marks that page; elsewhere, the page last read. */
  let bearing = null;
  function setBearing() {
    const slot = document.getElementById("nav-map"), link = slot && slot.closest("a");
    if (!slot) return;
    if (bearing) { bearing.destroy(); bearing = null; }
    slot.textContent = "";
    const last = Store.last(), reading = NODES.has(current) ? current : null, id = reading || (last && NODES.has(last) ? last : null);
    bearing = buildLocator(id, { bare: true, px: { far: 0.8, own: 0.8, near: 0.8, next: 0.8, here: 1.7, halo: 4.4 } });
    slot.append(bearing.el);
    const n = id ? NODES.get(id) : null;
    link.setAttribute("aria-label", reading ? `Map: you are at ${n.code}, ${n.title}` : "Map");
    if (current === "map") link.removeAttribute("title"); else link.title = reading ? `You are here: ${n.code} ${n.title}. Open the map (m)` : "Open the map (m)";
  }
  function jump(view, sub, instant) {
    // a place on a screen, named for the screen ("map--plates", "plate-flow--contents"); a study is named by its letter ("studies--c")
    if (view === "studies") { studiesJump(sub, instant); return; }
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
  // A click on a link is a fresh visit and starts at the top; back and forward return to where you were.
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) fresh = true; }, true);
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

  /* ---------------- home: the atlas on one chart ---------------- */
  let shownRoute, shownRange = null;
  /*@space*/

  /* ---------------- studies: ways to draw Context Space, kept apart from the rest of the site ----------------
     The section is one fragment (its own styles, then its drawings) set inside a shadow root, so its styles and
     the site's cannot reach each other. The site's colours and faces are inherited, so both surfaces work. */
  /*@studies*/
  let studiesText = null, studiesRoot = null, studiesWant = null;
  function studiesJump(sub, instant) {
    studiesWant = sub;
    const id = "study-" + String(sub).toLowerCase();
    const el = studiesRoot && (studiesRoot.getElementById ? studiesRoot.getElementById(id) : studiesRoot.querySelector("#" + id));
    if (!el) return;
    studiesWant = null;
    el.scrollIntoView({ block: "start", behavior: instant || calm() ? "auto" : "smooth" });
  }
  function renderStudies() {
    const host = h("div", { class: "studies" });
    $main.append(host);
    document.body.classList.add("one-picture");      // this page is one picture that fills the screen
    onDispose(() => document.body.classList.remove("one-picture"));
    const root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    let stop = null, gone = false;
    studiesRoot = root;
    onDispose(() => { gone = true; studiesRoot = null; studiesWant = null; if (stop) stop(); });
    const fill = (text) => {
      if (gone) return;
      root.innerHTML = text;
      stop = initStudies(root);
      if (studiesWant != null) studiesJump(studiesWant, true);
    };
    const tpl = document.getElementById("ts-studies");
    if (studiesText == null && tpl) studiesText = tpl.innerHTML;
    if (studiesText != null) { fill(studiesText); return; }
    root.append(h("p", { class: "boot", text: "Opening the studies…" }));
    fetch("studies.html").then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((t) => { studiesText = t; fill(t); })
      .catch(() => { if (!gone) { root.textContent = ""; root.append(h("p", { text: "The studies did not open. Reload the page to try again." })); } });
  }
  // the routes offered beside a plate: those that spend real time on it (or the one being followed), then the plate read in order
  const routesOn = (pl) => ROUTES.filter((r) => (r.order ? r.plate === pl : r.on.get(pl) >= 3 || r.on.get(pl) * 3 >= r.nodes.length || (r.id === Store.route() && r.on.get(pl) > 0)));
  // "Plates I, III and IV"
  const plateNums = (list) => (list.length === 1 ? `Plate ${list[0].num}` : `Plates ${list.slice(0, -1).map((pl) => pl.num).join(", ")} and ${list[list.length - 1].num}`);
  const plateLink = (pl) => h("a", { class: "pl-link", href: "#plate-" + pl.id }, h("span", { class: "fig-n", text: pl.num }), h("span", { class: "t", text: pl.name }));
  const legendOf = () => h("ul", { class: "legend", "aria-label": "Marks" },
    ...["new", "seen", "shaky", "got"].map((st) => h("li", null, TS.mark(st), cap(stateWord[st]))),
    DATA.nodes.some((n) => n.planned) ? h("li", null, TS.mark("planned"), "Being written") : null,
    h("li", null, h("span", { class: "hl", text: "\u2002Ready next\u2002" })));
  function renderHome() {
    const stats = Store.stats(), P = DATA.space, N = DATA.nodes.length;
    const lastRead = Store.last(), hereId = lastRead && NODES.has(lastRead) ? lastRead : null, herePlate = hereId ? NODES.get(hereId).plate : null;
    const drawn = PLATES.filter((pl) => pl.drawn), coming = PLATES.length - drawn.length;
    const home = h("div", { class: "home" });
    const mast = h("header", { class: "mast" },
      h("h1", { text: "Theory Space" }),
      h("p", { class: "mast-sub", text: "Quantum field theory, from the path integral to renormalization, and the geometry it is written in." }));
    // a returning reader's way straight back to the page they were on
    if (hereId) mast.append(h("p", { class: "mast-back" }, h("i", { text: "You were reading" }), " ", h("a", { href: "#" + hereId }, mark(hereId), NODES.get(hereId).title)));
    home.append(mast);

    // the chart, with the rule of time at its top right
    if (shownRange == null || !P.ranges[shownRange]) shownRange = P.start;
    const chart = buildChart({ here: herePlate, range: shownRange }), framed = withNavigator(chart, null, chart.mini());
    onDispose(chart.destroy);
    onDispose(framed.destroy);
    const story = h("p", { class: "chart-story", "aria-live": "polite" });
    const tell = (i) => {
      const r = P.ranges[i], own = P.plates.some((q) => q.level && r.active.includes(q.level));
      story.textContent = "";
      story.append(h("span", { class: "fig-n", text: r.name + "." }), " " + r.story);
      if (!own) story.append(h("i", { text: " No plate is drawn at these levels yet. The plates at the foot of the mountain hold at every date." }));
    };
    const when = buildWhen(shownRange, (i) => { shownRange = i; chart.setRange(i); tell(i); });
    tell(shownRange);
    home.append(h("figure", { class: "chart", "aria-label": "The atlas" }, when.el, framed.el,
      h("figcaption", { class: "plate-cap chart-cap" }, story,
        h("p", { class: "chart-how" }, h("span", { class: "fig-n", text: "Context Space." }), "Size runs across, complexity up, and the rule sets the time. Each disc is a plate of the atlas: open one to see the ideas on it. An arrow runs from a plate to one that leans on it. ", h("span", { class: "plate-pan", text: "Drag sideways to see the rest of the chart." })))));

    home.append(buildNow(stats));

    // the plates in words
    const list = h("ol", { class: "plates-list" });
    for (const pl of PLATES) {
      const st = plateStat(pl);
      list.append(h("li", { class: pl.drawn ? null : "to-come" },
        h("a", { class: "space-pl", href: "#plate-" + pl.id }, h("span", { class: "fig-n", text: pl.num }), h("span", { class: "t", text: pl.name })),
        h("p", { text: pl.blurb }),
        h("p", { class: "now-stat", text: pl.drawn ? `${cap(words(pl.ids.length))} ideas, ${st.opened} opened, ${st.got} understood.` : `Not drawn yet. ${cap(words((pl.to_come || []).length))} ideas are listed from the sources.` })));
    }
    home.append(h("section", { class: "rule-top", id: "map--plates", "aria-label": "The plates" },
      h("h2", { class: "sec-h", text: "The plates" }),
      h("p", { class: "sec-note", text: `${cap(words(N))} ideas on ${words(drawn.length)} plates${coming ? `, and ${words(coming)} more plates laid out but not yet drawn` : ""}. Each written page has a figure you can take hold of, the mathematics behind it, and exercises that check you have it.${stats.built < stats.total ? ` ${cap(words(stats.built))} of the pages are written so far.` : ""}` }),
      list));

    // the routes: ways through the atlas, each crossing several plates
    const ways = h("ul", { class: "ways" });
    for (const r of ROUTES.filter((x) => !x.order)) {
      const on = PLATES.filter((pl) => r.on.get(pl)), chosen = Store.route() === r.id, target = firstUnfinished(r.nodes);
      const done = r.nodes.filter((id) => Store.state(id) === "got").length;
      ways.append(h("li", null,
        h("h3", { text: r.name }),
        h("p", { text: r.blurb }),
        h("p", { class: "now-stat" }, `${cap(words(r.nodes.length))} ideas on ${plateNums(on)}${done ? `, ${done} understood` : ""}. `,
          h("span", { class: "nowrap" }, chosen ? "You are on this route: " : done ? "Pick it up at " : "Begin at ", h("a", { href: "#" + target, onclick: () => Store.route(r.id), text: NODES.get(target).title })), ".")));
    }
    home.append(h("section", { class: "rule-top", id: "map--routes", "aria-label": "Routes" },
      h("h2", { class: "sec-h", text: "Routes" }),
      h("p", { class: "sec-note", text: "A route is a way through the atlas with one purpose. It is drawn on each plate it crosses, and every page on it names the next stop." }),
      ways));

    home.append(h("section", { class: "rule-top", "aria-label": "Reading" },
      h("div", { class: "shelf" },
        h("div", null, h("h3", null, h("a", { href: "#library", text: "The library" })), h("p", { text: `${cap(words((LIB.items || []).length))} sets of lecture notes, with their contents and the exact pages each idea points to.` })),
        h("div", null, h("h3", null, h("a", { href: "#books", text: "From the books to the map" })), h("p", { text: "Every chapter of Nakahara’s Geometry, Topology and Physics and every lecture of Schuller’s Geometric Anatomy, linked to the ideas that use it." })))));
    $main.append(home);
    const place = () => { chart.center(); framed.sync(); };
    place();
    requestAnimationFrame(place);
  }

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
    const P = DATA.space, lastRead = Store.last(), hereId = lastRead && NODES.has(lastRead) && NODES.get(lastRead).plate === pl ? lastRead : null;
    const q = P.plates.find((x) => x.id === pl.id);
    const page = h("div", { class: "pl-page" + (pl.drawn && pl.w <= 820 ? " narrow" : "") });
    if (pl.drawn) page.style.setProperty("--plate-w", Math.round(pl.w * 1.06) + "px");
    // the head: the plate's numeral and name, and beside them the chart in miniature with this plate marked
    const world = buildWorld({ plate: pl });
    onDispose(world.destroy);
    page.append(h("header", { class: "pl-head" },
      h("div", { class: "page-head" },
        h("p", { class: "pl-k" }, h("a", { href: "#map", text: "The atlas" }), h("span", { class: "fig-n", text: `Plate ${pl.num}` })),
        h("h1", { text: pl.name }),
        h("p", { text: pl.blurb })),
      h("a", { class: "pl-world", href: "#map", title: "Open the chart of the atlas", "aria-label": `Plate ${pl.num} on the chart of the atlas. Open the chart.` },
        world.el, q ? h("span", { class: "lc-cap" }, powers(q.where)) : null)));

    const tc = pl.to_come || [];
    if (pl.drawn) {
      const plate = buildPlate({ plate: pl, here: hereId, hereLabel: "You left off here" });
      const framed = withNavigator(plate, hereId);
      onDispose(plate.destroy);
      onDispose(framed.destroy);
      // the route drawn on the plates: the one being followed, until the reader picks another to look at (or none)
      const drawnNow = () => (shownRoute === undefined ? Store.route() || null : shownRoute);
      const offered = routesOn(pl);
      const pick = h("ul", { class: "routes-pick", "aria-label": "Draw a route on this plate" }, h("li", null, h("b", { text: "Draw a route" })));
      const detail = h("div", { class: "pl-route" });
      const choose = (rid) => {
        const r = rid ? offered.find((x) => x.id === rid) : null;
        pick.querySelectorAll("button").forEach((b) => { const on = !!r && b.dataset.r === r.id; b.setAttribute("aria-pressed", String(on)); b.classList.toggle("hl", on); });
        plate.drawRoute(r || null);
        detail.textContent = "";
        if (r) detail.append(routeDetail(r, pl));
      };
      for (const r of offered) pick.append(h("li", null, h("button", { type: "button", "data-r": r.id, "aria-pressed": "false", title: r.order ? r.name : null, onclick: () => { shownRoute = drawnNow() === r.id ? null : r.id; choose(shownRoute); } }, r.order ? "This plate, in order" : r.name)));
      const jump = pl.partList.length > 1 ? h("div", { class: "plate-jump" }, h("span", { text: "Go to" }), pl.partList.map((p) => h("button", { type: "button", onclick: () => plate.goPart(p) }, p.name))) : null;
      const st = plateStat(pl), ported = pl.ids.some((id) => plate.far(id).length);
      const sheet = h("div", { class: "sheet pl-sheet" },
        pick, framed.el, jump,
        h("div", { class: "plate-cap" },
          h("p", null, h("span", { class: "fig-n", text: `Plate ${pl.num}.` }), `${plateCount(pl)} An arrow runs from an idea to one that leans on it, and the fine lines are the flow those arrows make.${ported ? " A small numeral beside a point is the number of another plate the idea is tied to." : ""} `, h("span", { class: "plate-pan", text: "Drag sideways to follow it, or touch the small map in the corner." })),
          h("p", { class: "now-stat", text: `${plural(st.opened, "idea")} opened, ${st.got} understood.` })),
        legendOf());
      // the same ideas in reading order, part by part
      const parts = h("div", { class: "parts" });
      for (const p of pl.partList) {
        parts.append(h("section", { class: "part" },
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
      page.append(h("p", { class: "pl-none", text: "This plate is laid out but not drawn yet. Its ideas are listed below with where each is treated; they become pages, and points on a map, as they are written from those sources." }));
      $main.append(page);
      world.fit();
    }
    if (tc.length) {
      page.append(h("section", { class: "rule-top pl-tocome", id: `plate-${pl.id}--to-come`, "aria-label": "Still to come" },
        h("h2", { class: "sec-h", text: pl.drawn ? "Still to come on this plate" : "What this plate will hold" }),
        pl.drawn ? h("p", { class: "sec-note", text: "Ideas the sources cover that have no page yet, each with where it is treated." }) : null,
        h("ul", { class: "tocome" }, tc.map((t) => h("li", null, h("span", { class: "t", text: t.title }), h("small", null, sourceRefs(t.from)))))));
    }
    // the plates beside this one, and the plates before and after it in the atlas
    const near = platesBeside(pl), links = h("dl", { class: "l-links pl-near" });
    const row = (label, set) => { if (set.length) { const dd = h("dd"); set.forEach((x, i) => { if (i) dd.append(h("span", { class: "sep", text: ", " })); dd.append(plateLink(x)); }); links.append(h("dt", { text: label }), dd); } };
    row("Leans on", near.before);
    row("Leads to", near.after);
    const prev = PLATES[pl.at - 1], next = PLATES[pl.at + 1];
    page.append(h("section", { class: "rule-top", "aria-label": "Beside this plate" },
      h("h2", { class: "sec-h", text: "Beside this plate" }),
      links.childNodes.length ? links : null,
      h("p", { class: "rline-ends pl-ends" },
        prev ? h("a", { href: "#plate-" + prev.id, rel: "prev" }, h("small", { text: `Plate ${prev.num}` }), h("span", { text: prev.name })) : h("a", { href: "#map" }, h("small", { text: "Back to" }), h("span", { text: "The atlas" })),
        next ? h("a", { class: "next", href: "#plate-" + next.id, rel: "next" }, h("small", { text: `Plate ${next.num}` }), h("span", { text: next.name })) : h("a", { class: "next", href: "#map" }, h("small", { text: "Back to" }), h("span", { text: "The atlas" })))));
  }
  function firstUnfinished(list) { return list.find((id) => Store.state(id) !== "got") || list[0]; }
  function nextUp() { return ORDER.filter((id) => Store.state(id) === "new" && NODES.get(id).needs.every((p) => Store.state(p) !== "new")); }
  function buildNow(stats) {
    const last = Store.last(), back = last && NODES.has(last);
    const id = back ? last : START, n = NODES.get(id);
    const ready = nextUp().filter((x) => x !== id).slice(0, 4);
    const shaky = ORDER.filter((x) => Store.state(x) === "shaky" && x !== id).slice(0, 4);
    const sec = h("section", { class: "now", "aria-label": back ? "Where you left off" : "Where to start" },
      TS.glyph(id, null, "now-glyph"),
      h("p", { class: "now-k", text: back ? "You were reading" : "The atlas begins here" }),
      h("h2", null, h("a", { href: "#" + id, text: n.title })),
      h("p", { class: "now-s" }, typeset(n.short)),
      h("div", { class: "now-row" },
        h("a", { class: "btn", href: "#" + id, text: back ? "Continue reading" : "Begin" }),
        h("span", { class: "now-stat", text: `${stats.seen} of ${stats.built} pages opened, ${stats.got} understood. Saved ${Store.mode === "account" ? "to your account" : "in this browser"}.` })));
    // the route being followed, as the same line of stops the pages carry
    if (back) sec.append(buildRouteLine(id, null, { compact: true }));
    if (ready.length) sec.append(h("p", { class: "now-more" }, h("b", { text: "Ready next" }), ideaList(ready)));
    if (shaky.length) sec.append(h("p", { class: "now-more" }, h("b", { text: "Worth another pass" }), ideaList(shaky)));
    return sec;
  }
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
          h("span", { text: `${cap(words(r.nodes.length))} ideas${here < r.nodes.length ? `, ${words(here)} of them on this plate; it crosses ${plateNums(across)}` : ""}${done ? `, ${done} understood` : ""}${chosen ? ". You are on this route." : "."}` }))),
      // a stop on another plate carries that plate's numeral
      h("ol", { class: "route-stops" }, r.nodes.map((id) => { const n = NODES.get(id); return h("li", null, h("a", { href: "#" + id, title: n.short }, mark(id), h("span", { class: "t" }, n.title, pl && n.plate !== pl ? h("i", { class: "stop-pl", title: `On Plate ${n.plate.num}, ${n.plate.name}`, text: n.plate.num }) : null))); })));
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
    const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": `Plate ${pl.num}, ${pl.name}. Each point is an idea; an arrow runs from an idea to one that leans on it.` });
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
        g.setAttribute("aria-label", `${g.getAttribute("aria-label")} Linked to plate ${far.map((q) => q.num).join(" and ")}.`);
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
        prev ? h("a", { href: "#" + prev, rel: "prev" }, h("small", { text: "Before" }), h("span", { text: NODES.get(prev).title })) : h("span", null, h("small", { text: all ? "This plate begins here" : "The route begins here" })),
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
    /* The small map, in two levels like the corner map of a game: the chart of the atlas with this plate marked, and
       under it the plate with this page marked. Two fine lines open the mark on the chart out into the plate.
       It sits beside the emblem on a narrow page, and at the head of the outline rail on a wide one. */
    const world = buildWorld({ plate: pl });
    onDispose(world.destroy);
    const worldLink = h("a", { class: "mm-world", href: "#map", title: `Plate ${pl.num}, ${pl.name}, on the chart of the atlas. Open the chart.`, "aria-label": `This page is on Plate ${pl.num}, ${pl.name}. Open the chart of the atlas.` }, world.el);
    const locBtn = h("button", { type: "button", class: "locator main", title: "Open the map (m)", "aria-label": `You are here on Plate ${pl.num}, in ${part.name}. Open the map.`, onclick: () => MapSheet.open(id, locBtn) });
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
      zoomPath.setAttribute("d", `M${x.toFixed(1)} ${y.toFixed(1)}L${l.toFixed(1)} ${t.toFixed(1)}M${x.toFixed(1)} ${y.toFixed(1)}L${r.toFixed(1)} ${t.toFixed(1)}M${l.toFixed(1)} ${t.toFixed(1)}H${r.toFixed(1)}V${bt.toFixed(1)}H${l.toFixed(1)}Z`);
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
      h("p", { class: "l-where" }, h("span", { class: "code", text: n.code }), h("a", { class: "l-pl", href: "#plate-" + pl.id, title: `Plate ${pl.num}: open its page`, text: pl.name }),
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
        if (there.length) add(h("dd", null, ideaList(there), h("a", { class: "l-plate", href: "#plate-" + q.id, text: `on Plate ${q.num}, ${q.name}` })));
      }
      if (!said && none) add(h("dd", { text: none }));
    };
    rows("Builds on", n.needs, "Nothing. This plate begins here.");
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
      h("p", { class: "block-sub", text: "Each link opens the PDF at the page. The same files are in ~/workspace/ref/papers/qft on your machine." }),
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
        list.append(h("p", { class: "onward-done", text: all ? "This is the last idea on this plate." : `This is the last stop on ${r.name}.` }));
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
      h("p", { text: "Lecture notes chosen for the path-integral road to renormalization, with their contents and the exact pages each idea points to." }),
      h("p", { class: "plain", text: "Copies live in ~/workspace/ref/papers/qft." })));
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
          it.local ? h("p", { class: "local", text: it.local.replace(/^\/home\/[^/]+/, "~") }) : null,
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
      if (reading) where.append("You are reading ", h("b", { text: `${n.code}\u2002${n.title}` }), `, idea ${n.at} of ${n.plate.ids.length} on Plate ${n.plate.num}, ${n.plate.name}.`);
      else if (n) where.append("You left off at ", h("b", { text: `${n.code}\u2002${n.title}` }), ". Pick any idea to open it.");
      else where.append("Pick any idea to open it.");
      const shut = h("button", { type: "button", class: "link-btn msheet-x", onclick: () => close() }, "Close");
      // the plates of the atlas, each as a miniature: one is open at a time
      const tabs = many ? h("div", { class: "msheet-plates", role: "group", "aria-label": "Plates of the atlas" }) : null;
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
        act.append(h("b", { text: r.name }), `, ${words(r.nodes.length)} ${all ? "ideas" : "stops"}${many && !all ? (here ? `, ${words(here)} on this plate` : ", none on this plate") : ""}${i >= 0 ? `; this page is ${all ? "idea" : "stop"} ${i + 1}` : reading && !all ? "; this page is not on it" : ""}. `);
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
        for (const r of routesOn(pl)) pick.append(h("li", null, h("button", { type: "button", "data-r": r.id, "aria-pressed": "false", title: r.order ? r.name : null, onclick: () => show(drawn === r.id ? null : r.id) }, r.order && many ? "This plate, in order" : r.name)));
        if (tabs) tabs.querySelectorAll("button").forEach((b) => { const on = b.dataset.plate === pl.id; b.setAttribute("aria-pressed", String(on)); if (on && tabs.scrollWidth > tabs.clientWidth + 2) tabs.scrollLeft = b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2; });
        // ways out of the sheet: this plate's own page, and the chart of the whole atlas
        out.textContent = "";
        if (current !== "plate-" + pl.id) out.append(h("a", { class: "msheet-front", href: "#plate-" + pl.id, text: `Plate ${pl.num}, its page and contents` }));
        if (current !== "map") out.append(h("a", { class: "msheet-front", href: "#map", text: "The whole atlas" }));
        show(drawn);
        if (resize) { resize(); plate.settle(); plate.center(hereId, 0.5); framed.sync(); }
      };
      if (tabs) for (const pl of sheets) {
        const mini = buildLocator(hereId, { plate: pl, bare: true, px: { far: 0.9, own: 0.9, near: 0.9, next: 0.9, here: 1.9, halo: 4.6 } });
        minis.push(mini);
        mini.el.style.aspectRatio = `${pl.w} / ${pl.h}`;
        tabs.append(h("button", { type: "button", "data-plate": pl.id, "aria-pressed": "false", "aria-label": `Plate ${pl.num}, ${pl.name}`, onclick: () => turn(pl) }, mini.el, h("span", { class: "fig-n", text: pl.num }), h("span", { class: "msheet-pn", text: pl.short || pl.name })));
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
      for (const pl of PLATES) index.push({ kind: "plate", title: pl.name, sub: `Plate ${pl.num}\u2002${pl.blurb}`, a: norm(pl.name), b: norm(pl.blurb + " " + pl.partList.map((p) => p.name).join(" ")), href: "#plate-" + pl.id });
      (LIB.items || []).forEach((it, i) => index.push({ kind: "notes", title: it.title, sub: `${authors(it.authors)}${it.year ? ` (${it.year})` : ""}`, a: norm(it.title), b: norm((it.authors || []).join(" ") + " " + (it.approach || "")), href: `#library--${i + 1}` }));
    }
    function search(q) {
      q = norm(q.trim());
      if (!q) return ORDER.slice(0, 0);
      const terms = q.split(/\s+/);
      const score = (e) => {
        let s = 0;
        for (const t of terms) { if (e.a.startsWith(t)) s += 6; else if (e.a.includes(" " + t)) s += 4; else if (e.a.includes(t)) s += 3; else if (e.b.includes(t)) s += 1; else return 0; }
        return s + (e.kind === "idea" || e.kind === "plate" ? 2 : 0);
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
      const label = { idea: "Ideas", plate: "Plates", section: "Sections", notes: "Library" };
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

  // "Map" in the bar: on the front page the map is already there; anywhere else it opens over the page
  function openMap(from) {
    // on the chart, or on a plate's own page, the map is already there
    if (current === "map" || plateOfView(current)) { const sec = document.querySelector(".home .chart, .pl-sheet"); if (sec) sec.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" }); return; }
    MapSheet.toggle(NODES.has(current) ? current : null, from);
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
      const [data, lessons] = await Promise.all([loadData(), loadLessons()]);
      prepare(data, lessons);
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
    Store.subscribe(() => { if ((current === "map" || plateOfView(current)) && !Find.isOpen && !MapSheet.isOpen) { const y = window.scrollY, v = current; draw(v); window.scrollTo(0, y); onScroll(); } });
    Store.connect();
  }
  if (hot && typeof hot.ready === "function") hot.ready(start); else start((hot && hot.data) || {});
})();
