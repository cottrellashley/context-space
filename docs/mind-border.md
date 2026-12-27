# The universe and the mind, side by side

**An earlier design.** [mind-land.md](mind-land.md) is newer.

Both worlds are on the page at once, and both are live. A thin line lies between them, with an eye on it. The reader can move either world while the other is shown, at any scale, place and date. Neither one holds the other back.

![The kite of 1752 beside electromagnetism](images/two-worlds-kite.png)

## How it works

- **The line.** Drag it to give either world more room, or let it go near an edge to give one of them the whole page. A touch on the eye does the same for the world that the reader is busy with, and brings the other back.
- **The eye** looks at the world that the reader is busy with.
- **A concept moves both.** To choose the kite in the universe takes the mind to electromagnetism. To choose relativity in the mind takes the universe to a black hole.
- **A hand moves one.** To drag, zoom or let time run on one side never moves the other.
- **On a phone** the mind is above and the universe below, so the date and the line of time stay near the thumb. When a page is open, only the world that the reader was busy with is left beside it.

![On a phone](images/two-worlds-phone.png)

## What is in the mind

All 14 fields and 116 subjects of the site's own list, in `public/plates.html`, with what is in each and what each leans on. Nothing was made up for it. Where the fields stand was set by hand, and means only that what leans on a thing is near it.

## How it is built

- `packages/border` has the mind as a panel with its own drawing, names and hands, and the line. It knows nothing of the universe.
- `apps/universe/src/together.ts` says which subject goes with what in the universe, mostly by the tags of the records. So most new records have a subject without extra work. Which subject goes with which tag was chosen by hand.
- `goTo('mind:sets')` moves the mind alone, and `goTo('mars')` the universe alone.

## Not done yet

- The address does not hold the view of the mind. The shared state in `packages/core` is getting a place for it.
- The mind has no date of its own yet. Its subjects are the same at every time.
- The ideas in the records, such as that lightning is electricity, are not among the subjects.

The way there before this, where the reader zoomed out to a shape that held both worlds and went through the eye, was tried and left. It is in the history of this file.
