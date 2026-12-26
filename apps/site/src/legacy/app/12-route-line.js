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

