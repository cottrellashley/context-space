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

