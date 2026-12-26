# The universe and what is in it

This is the form that everything in the universe takes, and the one rule that decides what a reader sees. It is short on purpose. An engine that is built again from nothing has to keep to it, and so does whoever adds something.

The code is in `packages/records`. What the form taught us on the way is in [records.md](records.md).

## The universe is five settings

| Setting | What it is | How it is changed |
| --- | --- | --- |
| object | What is held: the Earth, a star, the galaxy | The mini-map, or a touch |
| across | How wide the view is, in metres | Zoom |
| year | The date | The line of time |
| lens | Which types are looked at | The lenses |
| picked | What was touched last | A touch, or a link in a page |

Two more follow from these and are never set by hand. `at` is what is in the middle of the view. `stretch` is how many years round the date hold as much change as a person can take in, and it also gives the speed of time.

## Everything else is an asset

An asset has coordinates, words and ties. A file of assets is data, and nothing in it is a program.

| Coordinate | Field | Meaning |
| --- | --- | --- |
| Object | `where[].at`, or `within` | What it belongs to. A person belongs to the Earth, the Earth to the Solar System, and that to the galaxy |
| Place | `where` | Its stays, in order: a point on the ground of the Earth, Mars or any other body, a path round the Sun, a direction and distance, another asset that carries it, or everywhere |
| Time | `when`, `where[].when` | Dates in EDTF, from `Y-13786630E3` to `1776-09-11`. `~` is about, `?` is perhaps, `..` is an open end |
| Scale | `matters.across`, `matters.close` | The widest and the narrowest view, in metres, in which it means something |
| Clock | `matters.over` | The longest stretch of time, in years, in which it is still worth showing |
| Lens | `type` | A lens is a list of types, in `lenses.json` |

| Words and ties | Field | Meaning |
| --- | --- | --- |
| Name | `id`, `name`, `type`, `kind` | An event, and of those a battle. A star, and of those a supergiant |
| Words | `say`, `note` | One or two plain sentences, and what is disputed |
| Trust | `source`, `sure` | Where it comes from, and `likely` or `guess` where the source does not say it plainly |
| Page | `page` | The name of the page that explains it. Several assets may share one |
| Ties | `links` | `there` was present, `about` is its subject, `held by` holds an idea, `out of` is what it came from, `rests on` is an idea that this one needs |
| Arrival | `arrive` | The date and the width of view that a reader is taken to |
| Choice | `chosen`, `history` | It can be picked on the mini-map, and the name of its stages if it changes as it ages |

## The rule

An asset is there as strongly as the product of seven parts. Each is a number from 0 to 1 and changes smoothly, so nothing pops in.

| | Part | Whole when | Gone when |
| --- | --- | --- | --- |
| 1 | Object | It belongs to the object that is held, or to one that holds that object | It belongs to any other |
| 2 | Time | The date lies between its dates | A moment is seen from 0.15 of a stretch before it to 1.5 stretches after. The longer it lasts, the less of that it gets |
| 3 | Wide end | The view is no wider than `across` | It is twice as wide |
| 4 | Close end | The view is no narrower than `close`, if it has one | It is half as wide |
| 5 | Clock | The stretch is no longer than `over` | It is twice as long |
| 6 | Place | It lies inside what the view sees | It is 1.15 times as far off |
| 7 | Lens | Its type is in the lens | It is not |

- What is picked, and all that it is tied to, skips 3, 4, 5 and 7. So a page can show what it talks about.
- An idea has no place. It is as strongly there as the strongest of its holders.
- Where there is not room for all, those with the largest `across` are shown.
- An asset can be touched when it is at least half there and has a page or words. A bare name cannot.

`strength()` in `rule.ts` is this rule for one asset. A finder that does it for millions has to give the same answer.

## Six examples

| | A star | A continent | An empire | A battle | A person | An idea |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `sun` | `pangaea` | `british-empire` | `battle-of-the-monongahela` | `benjamin-franklin` | `lightning-is-electricity` |
| `type`, `kind` | star, a star like the Sun | continent | state | event, battle | person | idea |
| Object | the Solar System | the Earth | the Earth | the Earth | the Earth | that of its holders |
| Place | the middle | a point for its name | the outlines of its lands | one point | 64 stays and the ways between | none |
| Time | from 4.57 billion years ago | 335 to 175 million years ago | 1706 to 2000 here | 9 July 1755 | 1706 to 1790 | from about 1749 |
| Widest view | 100 light years | the whole Earth, and beyond | the whole Earth | 5,000 km | 25,000 km | 9,000 km |
| Longest stretch | 10 billion years | 2 billion years | 3,000 years | 200 years | 400 years | 400 years |
| Page | `sun` | a plain one | a plain one | a plain one | a plain one | a plain one |
| Touches the mind | no | no | no | no | yes, he holds an idea | it is of the mind |

All six are in the data, and a test asks the rule about each of them.

## Pages, and the border with the mind

- `page` is a name and not an address, so a page can move. Without one, `plain(id)` gives what a plain page needs: the words, the dates, the sources and the ties, with every name looked up.
- In a page, `[words](go:guest-star)` moves the universe to an asset, and `[words](page:neutron-star)` opens another page. `go:supergiant@-100000` adds a date, in years before 2026.
- An asset lies on the border with the mind if it is tied to an idea. `minds(asset)` works that out from the ties, so nobody has to mark it.

## A new kind of data needs no new code

Volcanic eruptions were added to test this. It took one new file, two lines of data, and no program:

1. Two assets of the type `eruption`, and their two sources, in `data/added/eruptions.json`. Every file in that folder is taken in as it is.
2. One line in `types.json`, for how it is marked and what a touch does. Without it, the type is marked as an event is.
3. One line in `lenses.json`, if it should have a lens of its own.

They then come up as the reader gets closer, slow the clock when they are visited, can be touched, and can be opened by address. The same steps fit earthquakes, shipwrecks, books, inventions or the finds of fossils.

It does need new code when a thing has to be drawn in a way that nothing is drawn yet. Areas are the first case: the range of an animal, or the lands where a language is spoken. The borders of states are read from their own files today, and no other area can be added as data yet.

## Adding assets without asking anyone

This is for an agent or a person who reads sources and adds what they find. Many can work at the same time, because each writes a file of its own.

1. Take a piece of work that nobody else has, such as one person, one war or one list.
2. Look for it first: by its Wikidata number, then by name, date and place. If it is here, tie to it or add to it.
3. Write one file in `packages/records/src/data/added`, as `{ "entries": [], "sources": {} }`. Events come first, and the people who were there are tied to them.
4. Run `npm run assets:check -- your-file.json`. Put right every `No`. Answer every `Ask` in the text of the pull request.
5. Open a pull request with that file alone. If somebody else has added the same thing in the meantime, the tests fail when the two come together, and the later one gives way.

| What to write | How |
| --- | --- |
| Name of the asset | Small letters and hyphens. Add the year if the name is not enough, as in `laki-1783` |
| `same` | Its Wikidata number, read from the source and never from memory |
| `say` | Your own words, one or two sentences, up to 240 signs. Say what changed or why it matters |
| Dates | Only as exactly as the source gives them. A month stays a month |
| `sure` | Nothing if the source says it. `likely` if it follows from what the source says. `guess` if it is only the best reading |
| `note` | What sources disagree on, and who says which |
| `source` | On the asset, and on each stay or tie that has another one. Give the day it was read. For a page that changes, give the address of that version |
| `matters` | How far off, and in how fast a clock, a reader would miss it if it were not there. Compare it with the examples above |

### What is checked by itself

| `No`, and it stays out | `Ask`, and a reader decides |
| --- | --- |
| A field that nothing reads, or one that is missing | A type that is new |
| A date or a place that cannot be, or none at all | The same name, date and place as an asset that is here |
| A tie, a place or a source that is not there | Nothing to say |
| The same `id` or Wikidata number as an asset that is here | A person who may be alive |
| Somebody in two places at once, or faster than anybody could go | A source with no day on which it was read |
| Words that are too long, or carry the marks of a copied page | |

The checks find what is badly formed and what cannot be. They do not find what is false. Before a large import, a second agent that has not seen the first one's work should open the sources of a sample of it, and the share of mistakes decides whether the rest goes in. That is not built. Nor is a check that `say` is not too close to the words of its source.

### What Wikipedia asks of us

- Its text is under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en). Whoever copies or adapts the text has to give credit, link the licence, say what was changed, and share the result under the same licence.
- Facts are nobody's property. A date, a place and who was there can be taken, and told in our own words. That is why `say` is never copied and never lightly reworded. We link the page all the same, because a reader should be able to check.
- If a passage is ever copied, it needs its own `licence` and credit beside it. Pictures have licences of their own, one by one.
- Wikidata gives its facts away under CC0. So dates, places and numbers are best taken from there, and Wikipedia is best read for what they mean.
- An automatic reader has to [say what it is](https://phabricator.wikimedia.org/T400119), and is slowed down or blocked if it does not. A large import should use the files that Wikimedia publishes for download, and not read pages one by one.

This is our reading of the licences and not a lawyer's.

## What is not settled

- Areas, as said above.
- Between two bodies there is no way to draw yet. Somebody on the way to the Moon is shown where they set out from.
- `matters` is set by hand. An import needs a first value that is worked out, for example from how many languages have an article on the thing.
- The checks hold one version of each fact. Two sources that disagree are told in `note`, and cannot be compared by a program.
