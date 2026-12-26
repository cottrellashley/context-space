# The site as it was before the engine

This is the site that people visit today. It was written before there was an engine, and its parts are moving across one at a
time: [decision 3](../../../../docs/decisions/0003-the-site-moves-a-part-at-a-time.md) says why. **Nothing new is written
here.** A new drawing is an asset, and a new part of a page goes in `apps/site/src`. What is wrong here is put right here, and
what has moved across is taken out.

The words and facts are in [`content/`](../../../../content/README.md). `build/files.ts` puts everything together again, into
the same few files that the browser has always asked for.

| | | It becomes |
| --- | --- | --- |
| `app/` | The program of the site, cut at its own sections. The files follow each other in the order of their names and are one function between them, so a name in one is known in all | `app.js` |
| `styles/` | How it looks, cut in the same way. The colours are not here: they are in `packages/look` | `app.css` |
| `front/` | The front page. `things.js` has a drawing for each thing on the chart, `drawing.js` the chart and all that moves on it, and `leaf.js` the leaf beside it. `geo.json` is what some of the drawings are made from, and `extents.json` says how far each reaches from its middle, in heights | `app.js`, `studies.html` |
| `plates/` | The list of plates: `list.js`, its style and its markup | `app.js`, `plates.html` |
| `figures/` | One file for each figure in the lessons. `_view3.js` is what the ones in space share | `sims.js` |
| `kit.js` | What a figure is made with: a canvas, sliders, axes, colours, mathematics | `sims.js` |
| `glyphs.js` | The emblem of each idea, the marks for what has been read, and the icons in the bar | `sims.js` |
| `page.css` | The few rules inside the page itself, round the colours | `index.html` |

A line that is only a mark, such as `/*@front/things.js*/`, is where that file goes.

Two things to know:

- What the site calls a plate is a subject. In the code a plate is a map of ideas (`PLATES`, `#plate-flow`), which was its name
  until the subjects took it, and the subjects are `SUBJECTS`.
- `#lab-` and the name of a figure, as in `#lab-tangent`, shows that figure alone.
