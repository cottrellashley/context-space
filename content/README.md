# What there is to learn

The words and facts of the site, and nothing else: no code, no colours and no drawings. Whatever one person would change
by itself is one file. What each word in a file means is written beside its type, in
[`packages/knowledge/src/types.ts`](../packages/knowledge/src/types.ts).

| | |
| --- | --- |
| `fields/<id>.json` | One of the fields that people divide knowledge into |
| `plates/<id>.json` | A subject in a field, smaller than a degree and larger than a module: its modules, what it needs first, what takes it deeper, and what to study it from |
| `sources/<id>.json` | A free course, book or article that a plate can be studied from |
| `maps/<id>.json` | A sheet of ideas with arrows between them, in parts |
| `ideas/<id>/idea.json` | One idea: what it leans on, where it is on its map, and what to read about it |
| `ideas/<id>/lesson.html` | The page about it, once there is one |
| `routes/<id>.json` | A way through the ideas, across the maps |
| `library/<id>.json` | A set of notes or a book that the lessons are written from |
| `books/<id>.json` | A book or a course of lectures that the ideas are matched with chapter by chapter |
| `front/` | The front page: the chart, its ages, the things on it and their names |
| `order.json` | The order of what belongs to nothing larger |

Three things hold everywhere.

- **A thing is found by its id**, which is the name of its file. It is part of addresses and of what readers have saved, so
  once it is out it does not change.
- **A thing says itself where it belongs.** A plate names its field, and an idea names its part of a map. Nothing has to be
  told about it as well.
- **A list called `order` is only an order.** What it leaves out comes after the rest, by the alphabet.

After a change, `npx vitest run packages/knowledge` says what does not fit together: a name that nothing has, a ring of
things that need each other, a page that a text does not have. `npm run dev` shows it.

## To add a plate

Write `plates/<id>.json`. That is all. It has to say which `field` it is in, which drawing of that field it stands `under`,
and which point of the front page it is `at`. The build works out the rest: the lines to other plates, how many there are,
and what opens when it has been studied.

`needs` and `deeper` give a reason for each plate they name, in a few words. To put it somewhere other than last, add its id
to `order` in its field, and to the `order` of the drawing it stands under.

## To add a source

Write `sources/<id>.json`, and name it on the `shelf` of each plate it is good for. Open the address first, and see that it
is there and free. `open` is for a licence that lets anybody pass it on.

## To add an idea

Write `ideas/<id>/idea.json`. It names the `part` of a map that it belongs to and the ideas it `needs`, and the arrows are
drawn from that. `place` is where its disc is on the sheet and how its name is set beside it. Look at the map afterwards, and
move the disc, the name or the other discs until nothing touches.

An idea may be on its map before it has a lesson. Give it a `plan` of what the lesson will go through, which is shown until
then.

Its emblem is a drawing, so it is with the code, in `apps/site/src/legacy/glyphs.js`, under the same id.

## To write its lesson

Write `lesson.html` beside `idea.json`. Everything in it comes from the texts it names. The lesson of `tangent-vectors` shows
the shape: sections with a heading each, and then the exercises.

| | |
| --- | --- |
| `$…$` and `$$…$$` | Mathematics. The short forms that can be used, such as `\R`, are at `TS.macros` in `apps/site/src/legacy/kit.js` |
| `<a href="#manifolds">` | Another idea |
| `<cite data-k="mackenzie" data-p="5">§2.1</cite>` | A place in a text of the library, with the page of the file |
| `<figure class="sim" data-sim="tangent">` | A figure, from `apps/site/src/legacy/figures/`. `data-opts` is what it begins with |
| `<div class="stmt def" data-name="…" data-id="…">` | A numbered statement: `def`, `res` for a result, `ex` for an example |
| `<span class="sref" data-to="…">` | The number of a statement, by its `data-id` |
| `<details class="derivation">` | A derivation, folded away |
| `<aside class="lens">` | A remark that says the same in geometry. `note`, `warn` and `history` are other kinds, and `data-label="…"` gives one a heading of its own |
| `<div class="quiz">` | The exercises, at the end |

A reader's answers are kept by the number of the exercise. So a new exercise goes after the others, and none changes places.

## To add the rest

- **A map**: `maps/<id>.json`, with its parts, and `size` as soon as it has ideas. Then name it, or one part of it as
  `geometry--top`, in the module of the plate it belongs to. Its number is its place in `order.json`.
- **A route**: `routes/<id>.json`, with the ideas in the order to read them in.
- **A text for the library**: `library/<id>.json`, and its id at the end of `library` in `order.json`. A text has its number
  in its address, so none is ever taken out or moved.
- **A book**: `books/<id>.json`, with its chapters. An idea cites a chapter, and the chapter need not name the idea. The
  pages know the two books there are by name (`09-map-page.js`, `17-reading.js` and `20-books.js` in
  `apps/site/src/legacy/app`), so a third one is a change to the code as well.
- **A field**: `fields/<id>.json` with at least one drawing and one plate, its place in `order.json`, its name on the chart in
  `front/names.json`, at least one thing in `front/things.json`, and a point for its plates to be at in `front/points.json`.
  The drawings themselves are in `apps/site/src/legacy/front/things.js`, and how far each of them reaches is in `extents.json`
  beside it.
