# Theory Space

An atlas for learning quantum field theory and the geometry it is written in. The front page is a chart of
size against complexity with a rule of time. Each plate of the atlas is a map of ideas joined by what depends
on what, and each idea is a page with its mathematics, a figure you can move, questions and readings.

A second section, Context Space, is one picture of where all of this sits: worlds within worlds, with mind inside a
small part of the physical world, mathematics inside a small part of mind, and the physical world inside a small part
of mathematics, the laws. Behind it are points with fixed coordinates and three views that move them. It is meant to
become the home page.

The site is plain static files: one page, hash routes, no framework and no server.

## Run it

Needs Node 18 or newer (it was built and checked with Node 22). Nothing to install.

```
npm run build      # src/ -> public/
npm run serve      # http://127.0.0.1:5173/
```

## What is where

| Folder | What it holds |
| --- | --- |
| `src/` | The site's source: `index.html`, `css/app.css`, `js/`, one HTML fragment per lesson in `lessons/`, one script per figure in `sims/`, the fonts, the colour tokens, and four generated files (listed below). |
| `vendor/katex/` | KaTeX 0.16.47, unmodified: the script, the stylesheet and the fourteen font faces the lessons use. |
| `tools/` | `build.mjs` assembles the site. `make_data.py` lays out the maps and writes `src/data.json`. The rest are for authoring. |
| `content/` | `course.json`, the course as first written: the ideas, their prerequisites and readings. Input to `make_data.py`. |
| `context-space/` | The model, the script and the styles of the Context Space picture. Writes `src/studies.html` and `src/js/studies.js`. |
| `tests/` | Browser checks, run with Playwright for Python. |
| `docs/` | How it is built, how it should look, the model of Context Space, what is left to do, and the brief for putting it on GitHub and Vercel. |

## The builds

Only the first runs when the site is deployed. The others are for authors, and their outputs are committed.

| Command | Needs | Reads | Writes |
| --- | --- | --- | --- |
| `npm run build` | Node | `src/`, `vendor/katex/` | `public/` |
| `npm run drawing` | Python 3 | `context-space/` | `src/studies.html`, `src/js/studies.js` |
| `npm run data` | Python 3 with `fonttools` | `content/course.json`, `tools/*_data.py`, `src/lessons/` | `src/data.json` |
| `npm run glyphs` | Python 3 | `tools/glyphs.py` | `src/js/glyphs.js` |

Run `npm run data` after changing a map, the list of ideas or which figures a lesson uses. Run `npm run drawing`
after changing anything in `context-space/`, and `npm run glyphs` after drawing an emblem for a new idea. Then
`npm run build`.

The text fonts in `src/fonts/` were built once by `tools/build_fonts.py` and only need rebuilding when the
site needs a character they lack.

## Check it

```
pip install -r tests/requirements.txt
python3 -m playwright install chromium
npm run build
npm run test:quick     # the picture, the home chart, wayfinding: about five minutes
npm test               # the same, then every page at two widths and on both surfaces
```

## Deploy it

`vercel.json` tells Vercel to run `npm run build` and serve `public/`. Import the repository in Vercel and
deploy; there are no settings to fill in and no environment variables. `docs/HANDOFF.md` has the steps and the
decisions that are still open.

## Outside Claude

This began as a Claude artifact, and three things came from that host. Without it:

- progress and notes are kept in this browser only (they are not synced between devices),
- "Ask about this page" and "Check my answer" are off,
- the page does not reload itself when a new version is published.

Everything else is the same. `docs/ARCHITECTURE.md` describes the seam.

## Type and software notices

The text faces are modified, renamed subsets of Latin Modern (GUST Font License). Formulas are set by KaTeX
(MIT; fonts under the SIL Open Font License). The full notices are in `src/licenses.txt`, which the site serves.
No licence has been chosen yet for the site's own code and text.
