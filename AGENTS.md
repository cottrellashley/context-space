# Brief for an agent working in this repository

Read this first. Then `docs/HANDOFF.md` if the job is to put the project on GitHub and Vercel, and
`docs/ARCHITECTURE.md` before changing code.

## What this is

Theory Space: a static, single-page site for self-study of quantum field theory and its geometry. It was built
and published as a Claude artifact, over several sessions, with one owner who reads it mostly on an iPhone. This
repository is that artifact made able to stand alone. `npm run build` here produces, byte for byte, the files
that were live in the artifact when the repository was made.

## Commands

```
npm run build        # Node only. src/ -> public/
npm run serve        # preview public/ at http://127.0.0.1:5173/
npm run drawing      # Python. context-space/ -> src/studies.html, src/js/studies.js
npm run data         # Python + fonttools. content/course.json -> src/data.json
npm run glyphs       # Python. tools/glyphs.py -> src/js/glyphs.js
npm run test:quick   # Python + Playwright. Needs a build first.
npm test             # the quick checks, then every page
```

There are no npm dependencies. Do not add a framework or a bundler without being asked.

## How the owner wants work done

These come from the owner's own reactions over the sessions. They matter more than general good practice.

- **It must not look generated.** The owner rejected two versions for this. The house style is a typeset
  monograph: Latin Modern, a left-aligned book page, fine ink lines, one yellow highlighter, names in small
  capitals with an italic gloss. No cards, pills, bars, decorative washes or drop-shadowed boxes. No all-caps
  eyebrow labels. No middle dots between items. No arrows added to link text. No bold in the middle of a
  sentence. No non-breaking spaces. `docs/DESIGN.md` has the rest.
- **Leave alone what works.** The map, the plates, the lesson pages and the wayfinding are liked as they are.
  Change what was asked for and nothing near it. If a change must touch something else, say so.
- **Show real pages.** Thin sketches were called poor effort. Build the thing, look at it at 320, 390, 768
  and 1360 pixels wide and on both surfaces (paper and blackboard), then show it.
- **Do not over-explain.** Cluttered or wordy pages were rejected, and so were "too many maps on one page".
  Sentences on the site are short and plain. One idea per drawing.
- **The lessons add no subject matter of their own.** Each page is woven from the listed sources: the app
  contributes structure, continuity and "what depends on what". Do not invent content, and do not quote sources
  at length.
- **Ask one question at a time**, and only when the answer changes what gets built.
- **Keep the reader's saved data working.** The storage keys `ts.progress.v1`, `ts.notes.v1` and
  `ts.surface.v1`, and every address that has ever worked (`#map`, `#plate-flow`, `#paths`, `#space` and so
  on), must go on working.

## Before saying a change is done

1. `npm run build`
2. `npm run test:quick` (and `npm test` if lessons, maps or shared styles changed)
3. Look at the changed page yourself, on a phone width and a desk width, on paper and on the blackboard.
   The checks catch breakage, not ugliness.

## Things that will trip you up

- `src/data.json`, `src/studies.html`, `src/js/studies.js` and `src/js/glyphs.js` are generated. Edit their
  sources (`tools/*_data.py`, `context-space/`, `tools/glyphs.py`) and regenerate.
- The page called Context Space is named `studies` in the code (route `#studies`, `studies.html`,
  `initStudies`). The name is from when it held many study drawings. Its script is `context-space/drawing.js`; the
  copy at `src/js/studies.js` is written over by `npm run drawing`.
- That section is set inside a shadow root. Its styles are in `context-space/page.css`, not `src/css/app.css`,
  and it reads the site's colour tokens through the shadow boundary.
- `app.js` is one scope. `src/js/space.js` and `src/js/studies.js` are spliced into it at build time at the
  marks `/*@space*/` and `/*@studies*/`.
- Colours are tokens in `src/tokens.json`, written into the page for two surfaces. Do not hard-code colours.
- The fonts in `src/fonts/` are built subsets. A character that is not in a subset will fall back to another
  face and look wrong; check new symbols on the page.
- Outside Claude there is no `window.claude`. The code already checks for it. See "The seam" in
  `docs/ARCHITECTURE.md` before adding anything that needs a server.

## Where to read more

- `docs/HANDOFF.md`: getting this onto GitHub and Vercel, and the decisions still open.
- `docs/ARCHITECTURE.md`: files, build, routes, storage, the seam with the Claude host.
- `docs/DESIGN.md`: the hand the atlas is drawn in.
- `docs/CONTEXT-SPACE.md`: the model behind the picture (coordinates, views, the cube, paths, time) and how it is drawn.
- `docs/ROADMAP.md`: what is unfinished, in the order the owner has asked for it.
- `docs/owner-brief-context-space.md`: the owner's own document on Context Space. The source of the idea.
- `docs/content/`: the content programme: the owner's brief for the lessons, the page standard, the list
  of ideas still to write.
- `docs/history/`: working notes from the sessions that built this. Background, not instructions.
