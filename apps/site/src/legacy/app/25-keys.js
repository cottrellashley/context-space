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

