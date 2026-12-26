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

