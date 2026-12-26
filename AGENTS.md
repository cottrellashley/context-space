# Brief for an agent working in this repository

## What this is

The Human Knowledge Project: everything people know as one continuous world that a reader moves about in. It has one owner,
who reads it mostly on an iPhone.

It began as a Claude artifact called Theory Space, a single page for self-study. That page is what visitors see today. An
engine and a library of drawings are taking it over a part at a time.

- [docs/vision.md](docs/vision.md) is what it is for, and [docs/plan.md](docs/plan.md) is the order it is being built in.
- [docs/architecture.md](docs/architecture.md) is how the parts fit together. Read it before changing any of them.
  [docs/decisions/](docs/decisions/) holds the choices that would be expensive to change.
- [docs/assets.md](docs/assets.md) is how to make a drawing for the library.
- [content/README.md](content/README.md) is how to add an idea, a plate, or anything else there is to learn.
- [docs/workflow.md](docs/workflow.md) is how a change gets in.

`npm run build` puts the site together in `dist/`, out of `apps/site` and `content/`, and Vercel serves that. The page from
before the engine is in `apps/site/src/legacy`. Its README says what is where, and that nothing new is written there.

## How the owner wants work done

These come from the owner's own reactions over the sessions. They matter more than general good practice.

- **It must not look generated.** The owner rejected two versions for this. The house style is a typeset
  monograph: Latin Modern, a left-aligned book page, fine ink lines, one yellow highlighter, names in small
  capitals with an italic gloss. No cards, pills, bars, decorative washes or drop-shadowed boxes. No all-caps
  eyebrow labels. No middle dots between items. No arrows added to link text. No bold in the middle of a
  sentence. No non-breaking spaces.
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

Run `npm run check` and `npm run build`. Serve the site with `npm run dev`, then look at the changed page yourself, on a
phone width and a desk width, on paper and on the blackboard. Check the console for errors. To look at what readers will get,
serve `dist/` with `npx vite preview`.

## Things that will trip you up

- The front page is drawn from `studies.html` and the list of plates from `plates.html`. Each is set inside a shadow root and
  carries its own styles and data. The build makes both, from `front/` and `plates/` in `src/legacy` and from `content/`.
- In the code from before the engine a map of ideas is still called a plate (`PLATES`, `#plate-flow`). On the site a plate is
  a subject.
- The files in `src/legacy/app` are one function between them. A name in one of them is known in all.
- The fonts in `packages/look` are subsets. A character that is not in them falls back to another face and looks wrong.
- What a reader has done is saved by the id of an idea and the number of an exercise. An id does not change, and a new
  exercise goes after the others.
- Outside Claude there is no `window.claude`, so asking is off and progress stays in the reader's browser.
