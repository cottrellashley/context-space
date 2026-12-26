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

