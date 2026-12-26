# The page beside the universe

A page opens beside the universe and explains one thing. Its links move the universe or open other pages. It can grow until
it is a whole map of lessons, or a lesson with its simulations, and Back returns to the same place in both.

## Putting it in

```ts
import '@hkp/pages/style.css';
import { SidePage } from '@hkp/pages';

const side = new SidePage(root, {
  go: (id, ago) => {}, // take the reader to a thing, and to a date if there is one
  stand: () => token, // where the reader is
  back: (token) => {}, // and the way back to it
  read: (id) => page, // a page that is kept elsewhere
  cross: (idea) => {}, // into the mind
});
```

- `side.show({ ago, dark, dt })` in every frame. Then `side.room` says how many pixels it covers on the right and at the
  bottom, so that the world can be centred in what is left. `--side-right` and `--side-bottom` on the root say the same.
- `side.has(id)` before offering a page, `side.open(id)` to open it, and `side.turn(id)` when the reader picks another
  thing in the world while a page is open. Do not call `turn` for a move that came from `go` or `back`.
- The root carries `data-page`: `shut`, `small`, `open` or `whole`. Use it to put away words that no longer fit.
- The page keeps the browser's history, as `?read=`. A move that came from `go` or `back` must replace the address and
  not add to it, or Back stops at the world's own step.

`/data.json`, `/lessons.html`, `/sims.js`, `/app.css`, `/fonts.css` and KaTeX come from the site, and only when a map, a
lesson or a simulation is opened.

## Writing one

A page is one Markdown file, here in `src/written` or in the `pages` folder of a recipe, which is found by itself. A page
in a recipe also shows the sources of the assets that point to it. The form is at the top of `src/markdown.ts`.

| Address | What it does |
| --- | --- |
| `[words](go:earth@66000000)` | moves the universe, and to a date in years before 2026 |
| `[words](page:electron)` | opens a page |
| `[words](lesson:paths)` | opens a lesson |
| `[words](plate:integral)` | opens a map of lessons, or sets it in the page if it has a line of its own |
| `[words](sim:phasor?hbar=0.02)` | sets a simulation in the page, on a line of its own |
| `[words](figure:kite)` | sets a drawing from `src/figures` in the page, on a line of its own |

`@hkp/pages/read` has `read`, which throws when something is wrong, and `addressesIn`, which lists every address on a page.
Neither needs a browser.

## What is missing

Exercises are not on the page. A lesson links to them on the site.

## The way about

The page is a website of its own in a side tab. A tab at the edge of the screen is always there while the page is shut,
and opens the contents. From there a reader goes from a subject to its map and its lessons, and nothing they do moves the
universe. Only a `go:` link does that.

- `contents`, or `contents:physics` with one part of it unfolded. It also finds things by name.
- `subject:geometry` is made from the site's own list of plates (`/plates.html`). A page in `written` that has the name
  of a subject, such as `quantum-mechanics`, takes its place, and what the list says is added at its foot.
- A line above the title says where a subject, a map or a lesson is.
- `turn(id)` leaves these pages, and maps and lessons, as they are. It only changes a page about a thing.
- `find(words)`, if the world has it, adds things from the world to what is found.
