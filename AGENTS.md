# Brief for an agent working in this repository

There are two things in here. The new codebase is being built from the ground up, and the old site stays live until it
is ready.

## The new codebase

Work on this engine stopped on 28 December 2026. [Where it stands](docs/where-it-stands.md) says what is there, what was
measured and what is missing. Omnia is now built in [a repository of its own](https://github.com/cottrellashley/omnia).

The Human Knowledge Project: all of space and all of time as one block that a person moves through, for browsers on a
computer. Start with [docs/architecture.md](docs/architecture.md), then
[the contract](packages/contract/README.md).

- `packages/` and `apps/` are the engine. `content/` is what is in the block. Content imports `@hkp/contract` and
  nothing else, and the engine never imports content. A test holds this line.
- Everything drawn follows from the event alone. No form keeps anything from the picture before.
- Smoothness comes first. When there is not time for everything, the detail gives way.
- `npm run check` has to pass: style, types and tests.
- Look at what you made on a real graphics chip, near and far, early and late, before you say it is done.
- Everything a person reads, on the site and in these pages, is in short plain sentences.

## The old site

Everything below is about `public/`.

Theory Space: a static, single-page site for self-study, with one owner who reads it mostly on an iPhone. It was
built as a Claude artifact. `public/` holds the finished files of that artifact, and Vercel serves them as they are.
It has no build step and no dependencies of its own.

The source of the version before this one is in the git history at commit `f6fbed2`. It does not build this version.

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

Serve `public/`, then look at the changed page yourself, on a phone width and a desk width, on paper and on the
blackboard. Check the console for errors.

## Things that will trip you up

- The front page is drawn from `studies.html` and the list of subjects from `plates.html`. Each is set inside a
  shadow root and carries its own styles and data.
- In `app.js` a map of ideas is still called a plate (`PLATES`, `#plate-flow`). On the site a plate is a subject.
- The fonts in `fonts.css` are subsets. A character that is not in them falls back to another face and looks wrong.
- Outside Claude there is no `window.claude`, so asking is off and progress stays in the reader's browser.
