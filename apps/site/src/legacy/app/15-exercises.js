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

