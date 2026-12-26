/* sim: open-sets.js */
(function(){
/* The eight subsets of a three-point set. The reader declares some of them open, and the figure checks the
   three axioms of a topology, reporting the first failure. There are 29 topologies on three points. */
TS.sim("open-sets", {
  title: "Which collections of subsets are topologies?",
  hint: "click a subset to declare it open, or not",
  mount(root, opts, k) {
    const M = k.math;
    const ui = k.card();
    const cv = k.canvas(ui.stage, { height: (w) => (w < 520 ? 228 : 214) });
    const NAMES = ["a", "b", "c"];
    const name = (m) => (m === 0 ? "\u2205" : "{" + NAMES.filter((_, i) => m & (1 << i)).join(", ") + "}");
    const ORDER = [0, 1, 2, 4, 3, 5, 6, 7];
    const PRESETS = {
      chaotic: { label: "the chaotic topology: \u2205 and the whole set", sets: [0, 7] },
      discrete: { label: "the discrete topology: every subset", sets: [0, 1, 2, 3, 4, 5, 6, 7] },
      chain: { label: "\u2205, {a}, {a, b}, {a, b, c}", sets: [0, 1, 3, 7] },
      bad: { label: "\u2205, {a}, {b}, {a, b, c}", sets: [0, 1, 2, 7] },
      bad2: { label: "\u2205, {a, b}, {b, c}, {a, b, c}", sets: [0, 3, 6, 7] },
    };
    const sel = k.select(ui.controls, { label: "start from", options: Object.keys(PRESETS).map((v) => ({ value: v, label: PRESETS[v].label })), value: PRESETS[opts.start] ? opts.start : "bad" });
    const ro = k.readout(ui.readout);
    let open = new Set(PRESETS[sel.value].sets);
    let cells = [];

    function verdict() {
      if (!open.has(0)) return { ok: false, why: "the empty set is not in the collection" };
      if (!open.has(7)) return { ok: false, why: "the whole set {a, b, c} is not in the collection" };
      for (const u of open) for (const v of open) {
        if (!open.has(u & v)) return { ok: false, why: `${name(u)} \u2229 ${name(v)} = ${name(u & v)} is not in the collection` };
        if (!open.has(u | v)) return { ok: false, why: `${name(u)} \u222a ${name(v)} = ${name(u | v)} is not in the collection` };
      }
      return { ok: true };
    }
    // two points can be separated if they have disjoint open neighbourhoods
    const hausdorff = () => { for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { let sep = false; for (const u of open) for (const v of open) if ((u & (1 << i)) && (v & (1 << j)) && !(u & v)) sep = true; if (!sep) return false; } return true; };
    // connected: no subset other than ∅ and the whole set is both open and closed
    const connected = () => { for (const u of open) if (u !== 0 && u !== 7 && open.has(7 & ~u)) return false; return true; };

    function draw() {
      const c = k.colors(), ctx = cv.ctx, W = cv.width, H = cv.height;
      ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, H);
      const cw = W / 4, ch = H / 2;
      cells = [];
      ORDER.forEach((m, idx) => {
        const col = idx % 4, row = Math.floor(idx / 4), x = col * cw, y = row * ch, cx = x + cw / 2, cy = y + ch / 2 - 8;
        const on = open.has(m), gap = Math.min(26, cw / 4.4), r = Math.min(7, gap / 3.2);
        cells.push({ m, x, y, w: cw, h: ch });
        // an open set is marked with the highlighter; the outline shows what can be clicked
        const bw = gap * 2 + r * 2 + 22, bh = r * 2 + 26;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 8); else ctx.rect(cx - bw / 2, cy - bh / 2, bw, bh);
        if (on) { ctx.fillStyle = c.alpha(c.hi, c.dark ? 0.32 : 0.9); ctx.fill(); }
        ctx.strokeStyle = on ? c.ink : c.rule2; ctx.lineWidth = on ? 1.5 : 1; ctx.setLineDash(on ? [] : [3, 3]); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 3; i++) {
          const px = cx + (i - 1) * gap, inSet = m & (1 << i);
          ctx.beginPath(); ctx.arc(px, cy, r, 0, 2 * Math.PI);
          if (inSet) { ctx.fillStyle = c.ink; ctx.fill(); } else { ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2; ctx.stroke(); }
        }
        ctx.font = TS.font(13); ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = on ? c.ink : c.muted;
        ctx.fillText(name(m), cx, cy + bh / 2 + 7);
      });
      const v = verdict();
      ro.set("n", "declared open:", String(open.size) + " of 8 subsets");
      ro.set("v", "a topology?", v.ok ? "yes, one of the 29 on three points" : "no: " + v.why);
      if (v.ok) { ro.set("h", "Hausdorff:", hausdorff() ? "yes" : "no"); ro.set("c", "connected:", connected() ? "yes" : "no"); }
      else { ro.remove("h"); ro.remove("c"); }
    }
    k.pointer(cv, { down: (p) => { const hit = cells.find((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y < q.y + q.h); if (!hit) return; if (open.has(hit.m)) open.delete(hit.m); else open.add(hit.m); draw(); } });
    sel.on((v) => { open = new Set(PRESETS[v].sets); draw(); });
    k.key(ui.key, [{ label: "highlighted: declared open. Filled dots are the members of each subset.", color: k.colors().hi }]);
    cv.onResize = draw;
    k.onTheme(draw);
    draw();
  },
});

})();
