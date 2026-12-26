# Request 7 (Mon 2026-12-21): the pages become a woven superset of the sources

## The brief, in the user's words (keep to this)
- "what is now lacking is demonstration and displayment of information… first of all add more nodes and each
  node (page) should have a LOT more detail."
- "Where should this be driven from? The pdfs and resources themselves. You yourself only add colour never ever
  underlying content."
- "You can slightly reword and weave content from two different sources so there is a great sense of continuity."
- "this should be a superset of all the resources (i.e. not ALL of the resources, more like the core concepts of
  all resources)"
- "a reader can simply READ IT instead of the resource and learn the same things… keep continuity and let the reader
  have a much smoother experience so they don't need to find new books and resources and jump to the relevant
  chapters or sections… in essence we only add direction of 'What depends on what'"
- "look at all Chapter level concepts and break this down in this way so the resources already take care of that
  for us… 'resource A and B both cover concept X but their chapters are different names so you build one node and
  make sure it's consistent with the whole other neighbours' nodes'"
- "it should feel continuous in how this reads but it should keep the detail"
- "You're not a teacher but you're awesome at taking existing concepts and lessons and content and structuring it
  in a nice visual and consistent way"
- Not a guided course ("We're not aiming to 'Get to somewhere'"): a reference one can read straight through.
- Do not over-invest in fine-grained dependency bookkeeping: chapter level.

## Told to the user at the start of the turn (SendUserMessage)
1. Wording: I keep strictly to what the sources teach and mark where each piece comes from, but write the sentences
   myself; no light rewording of the notes and books. (Copyright rule: no reproduction, no close paraphrase, no
   mirroring of one source's sequence. Mathematics and standard derivations may be restated in my own words and
   notation. Cite section and page.)
2. Files: the owner's local copies of the sources could not be opened. Public copies are read from the web
   (works for arXiv, DAMTP, Tong, Srednicki...). NOT readable: Nakahara (no public copy), the Rea/Schuller
   notes (Google Drive viewer).

## Sources (app Library: 34 items with toc, url, pdf_url; books: nakahara (14 chapters), schuller (28 lectures))
About 380 chapter-level entries in the library, plus 14 + 28.

## Page standard for a woven page (to be the same on every page)
- Head as now. Under it one line "Woven from": the sources and sections merged here.
- Sections (h2, numbered by the page). In them, statement blocks with running numbers on the page:
  Definition, Result (may be named), Example. Derivations are in full view (details open) or in the running text.
- Under each section a source note: which section of which source it follows, and what was taken from each.
- A note on conventions where sources differ (hbar, signs, names).
- "In one place": a closing table of the page's formulas.
- Existing live figures and exercises are kept.
- My additions are only structure, connective sentences, figures and consistency: no results the sources lack.

## Tranche 1 (this turn)
Part I, the path integral in quantum mechanics:
- paths (rewritten at the new depth)
- oscillator (NEW idea: Srednicki ch. 7 + MacKenzie 2.2.2 + Grosche III.2 + Dunne 3 + Osborn 1.2)
- classical-limit (NEW idea: MacKenzie 3 + Etingof ch. 2 + Grosche II.1)
Reading notes per page are kept in build/weave/<id>.notes.md (my own notes of what each source covers, with
section and equation numbers; not copied text).

## Tranche 1, done (2026-12-21)

Source access: the owner's local copies of the sources could not be opened during the session. Everything was
read from the public copies on the web. Not readable: Nakahara, the Rea/Schuller notes. Reading notes:
build/weave/sources-opening.notes.md. Merged idea list and proposed plates: build/weave/atlas-plan.md.

Page standard (src/css/app.css last block; src/js/app.js `weave()`):
  p.woven            which sources the page is written from (cite[data-k][data-p] -> link that opens the PDF at the page)
  p.src              under every section: which source, which equations
  .stmt.def/.res/.ex numbered statements with names, run-in small-caps head, results in italic; .sref[data-to] refers to one
  ol.steps           a derivation in view, each step saying what is done, then showing it
  table.gather       "The same things in each source" (notation) and "In one place" (the page's results)
  .tablebox is now position: relative (a formula's hidden screen-reader text scrolled the whole page on a 320px phone)

Pages:
  paths            rebuilt by build/weave/make_paths.py from build/paths.before-weave.html: original text kept, new sections
                   "One short step", "Many steps: phase space", "What goes inside the integral", the two tables; 2 new exercises
  oscillator       new, 11 sections, live figure osc-fan (src/sims/osc-fan.js), 6 exercises
  classical-limit  new, 11 sections, live figure laplace (src/sims/laplace.js), 5 exercises
Data: tools/weave_data.py (ideas, readings, SHORT names of sources, NEEDS changes for euclid and fields, Part I order,
route inserts, the 3-line Gaussian label, the hand-drawn arrow to classical-limit). tools/make_data.py keeps every old
label where it was unless a new arrow or disc touches it (26 kept; paths and gaussian placed again). Glyphs: tools/glyphs.py.

Checked: build/weave/check_math.py (all formulas stated, incl. the Maslov form past each focal time, G with its i epsilon,
the thermal propagator, Euler's product, eps det B_N, Laplace coefficients for the three examples): ALL OK.
Invariants: 46 other lesson templates byte-identical; Plate II and key map identical; app.js and app.css pure insertions.
audit 60 views: 0 findings at 320 dark, 390 light, 1360 dark. wayfind ALL PASS (expectations updated: Wilson's way has 13
stops). interact console clean. Real viewer: opened, oscillator page reached from the map, no errors.

## Next tranches (proposal, needs the user's word on splitting Plate I)
A1: correlators (Srednicki 6-7 sources in general; MacKenzie 7; Skinner 3.1.3; Etingof 6.3-6.5), ordering (Skinner 3.2;
    Grosche II.2-II.3), rewrite gaussian and euclid at the new depth.
A2: zerod, diagrams, effective-action, loops at the new depth (Skinner 2; Polyak 2; Etingof 3; Mnev 3); trees; asymptotics.
Then the new plates in the order of atlas-plan.md.

LIVE after tranche 1: version 1797890662-83e2 (over 1797639337-b1b1). The artifact's read mode is now "public" (set by
the owner between the two saves): every save needs shared_live "public" and artifact_title "Theory Space".
Hashes: app.css 6d5fff14…2c91, app.js b8381092…1428, data.json 77599e47…167a, lessons.html 4e59a779…c3e5,
sims.js 863f13d0…9e71; index.html, fonts.css, katex.min.js, auto-render.min.js, licenses.txt unchanged.
