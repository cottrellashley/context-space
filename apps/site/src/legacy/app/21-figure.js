  /* ---------------- one figure alone (for working on a simulation) ---------------- */
  function renderLab(name) {
    const fig = h("figure", { class: "sim", "data-sim": name, "data-opts": (DATA.labOpts && DATA.labOpts[name]) || "{}" }, h("figcaption", { text: `The simulation “${name}”, alone.` }));
    const prose = h("div", { class: "prose" }, fig);
    $main.append(h("header", { class: "page-head" }, h("h1", { text: name })), prose);
    renderMath(prose);
    onDispose(TS.mountSims(prose));
  }

