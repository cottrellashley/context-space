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

