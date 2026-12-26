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
