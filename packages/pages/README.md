# The page beside the universe

A page opens beside the universe and explains one thing. Its links move the universe or open other pages. It can grow until
it is a whole map of lessons, or a lesson with its simulations, and Back returns to the same place in both.

## Putting it in

```ts
import '@hkp/pages/style.css';
import { SidePage } from '@hkp/pages';

const side = new SidePage(root, {
  go: (id, ago) => {}, // take the reader to a thing, and to a date if there is one
  page: (id) => {}, // the reader asks for another page, or for none
  read: (id) => page, // a page that is kept elsewhere
  find: (words) => [], // things in the world, for the search
  here: () => ({ name, gloss: '', open }), // what the reader is with now
  cross: (idea) => {}, // into the mind
});
```

The page keeps no address. Which one is open belongs to the state of the world, in the same link as the object and the
date, so that Back always returns to all of them.

- `side.turn(id)` whenever the state has another page, or none. That is the only thing that opens or shuts it.
- When the reader takes a step, `const next = side.step()` before the history changes, and `pushState(next, …)`. It keeps
  the place on the page with the step that is left. The world must not lose `history.state` when it replaces an address.
- `side.came()` after `popstate`, when the world has followed the link, and once at the start.
- `side.onchange` when a page has come or gone, or was not there. Then `side.opened` is what is open.
- `side.stays` says that a page is about no one thing, so that picking something should not turn it.

- `side.show({ ago, dark, dt })` in every frame. Then `side.room` says how many pixels it covers on the right and at the
  bottom, so that the world can be centred in what is left. `--side-right` and `--side-bottom` on the root say the same.
- `side.has(id)` before offering a page, and `side.open(id)` to ask for it.
- The root carries `data-page`: `shut`, `small`, `open` or `whole`. Use it to put away words that no longer fit.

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

## The library

The page is a website of its own in a side tab. A tab at the edge of the screen is always there while the page is shut, and
opens the front page. Nothing a reader does there moves the universe. Only a `go:` link does that.

- The head of every page has the way to the front page, a search, and below it where the page is. It does not scroll away.
- `contents` is the front page: what the reader is with now (`here`, if the world has it), the lesson they stopped at, the
  maps that have lessons, and every subject. `contents:physics` is one field.
- `subject:geometry` is made from the site's own list of plates (`/plates.html`). A page in `written` that has the name
  of a subject, such as `quantum-mechanics`, takes its place, and what the list says is added at its foot.
- A wide page has what is around it at its side: the lessons of the map in their order, or the fields and their subjects.
- A lesson says which one it is and ends with the next. The order is that of the regions in `/data.json`.
- A lesson that was opened is kept as read in `ts.progress.v1`, in the form the site uses, so both know of it.
- Picking something in the universe leaves these pages as they are (`stays`). It only turns a page about a thing.
- `find(words)`, if the world has it, adds things from the world to what the search finds.
