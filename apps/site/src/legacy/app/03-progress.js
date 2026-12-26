  /* ---------------- progress and notes ---------------- */
  const Store = (() => {
    const LS_P = "ts.progress.v1", LS_N = "ts.notes.v1";
    const lsRead = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
    const lsWrite = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } };
    let progress = lsRead(LS_P) || { nodes: {}, last: null, route: null };
    if (!progress.nodes) progress.nodes = {};
    let notes = lsRead(LS_N) || {};
    let progRef = null, notesRef = null, lastRev = null;
    const St = { mode: "local", subs: new Set() };
    const emit = () => St.subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    function writer(getRef, getData, onSaved) {
      let busy = false, again = false, timer = 0;
      async function flush() {
        const ref = getRef();
        if (!ref) return;
        if (busy) { again = true; return; }
        busy = true;
        try { await ref.set(getData()); onSaved && onSaved(true); }
        catch (e) { console.warn("save failed", e && e.code); onSaved && onSaved(false, e); }
        busy = false;
        if (again) { again = false; flush(); }
      }
      return (delay = 700) => { clearTimeout(timer); timer = setTimeout(flush, delay); };
    }
    const saveProgDb = writer(() => progRef, () => { lastRev = Math.random().toString(36).slice(2); progress.rev = lastRev; return JSON.parse(JSON.stringify(progress)); });
    let noteSaved = null;
    const saveNotesDb = writer(() => notesRef, () => JSON.parse(JSON.stringify(notes)), (ok) => noteSaved && noteSaved(ok));
    const saveProg = () => { progress.t = Date.now(); lsWrite(LS_P, progress); saveProgDb(); emit(); };
    function mergeNodes(a, b) {
      const out = Object.assign({}, a);
      for (const [id, v] of Object.entries(b || {})) {
        const u = out[id];
        if (!u) { out[id] = v; continue; }
        const pick = (v.t || 0) > (u.t || 0) ? v : u, other = pick === v ? u : v;
        out[id] = Object.assign({}, other, pick, { quiz: Object.assign({}, other.quiz, pick.quiz), seen: Math.min(u.seen || Infinity, v.seen || Infinity) });
      }
      return out;
    }
    St.connect = async function () {
      if (!window.claude || typeof window.claude.use !== "function") return;
      try {
        const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
        if (!db || !user) return;
        const id = await user.id();
        if (!id) return;
        progRef = db.doc(`data/users/${id}/progress`);
        notesRef = db.doc(`data/users/${id}/notes`);
        const [ps, ns] = await Promise.all([progRef.get(), notesRef.get()]);
        const localHad = Object.keys(progress.nodes).length > 0;
        if (ps.exists) {
          const remote = JSON.parse(JSON.stringify(ps.data()));
          progress = Object.assign({}, progress, remote, { nodes: mergeNodes(remote.nodes || {}, progress.nodes) });
        }
        if (ns.exists) notes = Object.assign({}, notes, JSON.parse(JSON.stringify(ns.data())));
        lsWrite(LS_P, progress); lsWrite(LS_N, notes);
        St.mode = "account";
        if (!ps.exists && localHad) saveProgDb(10);
        if (!ns.exists && Object.keys(notes).length) saveNotesDb(10);
        emit();
        progRef.onSnapshot((snap) => {
          if (!snap.exists || snap.metadata.hasPendingWrites) return;
          const d = snap.data();
          if (d.rev && d.rev === lastRev) return;
          progress = JSON.parse(JSON.stringify(d));
          if (!progress.nodes) progress.nodes = {};
          lsWrite(LS_P, progress);
          emit();
        }, () => {});
      } catch (e) { console.warn("progress store unavailable", e && e.code); }
    };
    St.subscribe = (f) => { St.subs.add(f); return () => St.subs.delete(f); };
    St.node = (id) => progress.nodes[id] || {};
    const touch = (id) => (progress.nodes[id] = Object.assign({ quiz: {} }, progress.nodes[id] || {}, { t: Date.now() }));
    St.visit = (id) => { const n = touch(id); if (!n.seen) n.seen = Date.now(); progress.last = id; saveProg(); };
    St.setStatus = (id, st) => { const n = touch(id); if (st) n.status = st; else delete n.status; saveProg(); };
    St.quiz = (id, qi, ok) => { const n = touch(id); const prev = n.quiz[qi]; n.quiz[qi] = { ok: prev && prev.first != null ? prev.ok || ok : ok, first: prev && prev.first != null ? prev.first : ok, tries: ((prev && prev.tries) || 0) + 1 }; saveProg(); };
    St.quizState = (id, qi) => (St.node(id).quiz || {})[qi];
    St.route = (r) => { if (r === undefined) return progress.route; progress.route = r; saveProg(); };
    St.last = () => progress.last;
    St.state = (id) => { if (NODES.get(id) && NODES.get(id).planned) return "planned"; const n = progress.nodes[id]; if (!n) return "new"; if (n.status === "got") return "got"; if (n.status === "shaky") return "shaky"; return n.seen ? "seen" : "new"; };
    St.stats = () => { let got = 0, seen = 0, built = 0; for (const n of DATA.nodes) { const s = St.state(n.id); if (s === "planned") continue; built++; if (s === "got") got++; if (s !== "new") seen++; } return { got, seen, total: DATA.nodes.length, built }; };
    St.note = (id) => notes[id] || "";
    St.setNote = (id, text, onSaved) => { if (text) notes[id] = text; else delete notes[id]; lsWrite(LS_N, notes); noteSaved = onSaved; saveNotesDb(1200); if (St.mode !== "account" && onSaved) setTimeout(() => onSaved(true), 300); };
    return St;
  })();

