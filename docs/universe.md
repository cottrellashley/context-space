# The universe and what is in it

This is the form that everything in the universe takes, and the one rule that decides what a reader sees. It is short on purpose. An engine that is built again from nothing has to keep to it, and so does whoever adds something.

The code is in `packages/records`. What the form taught us on the way is in [records.md](records.md).

## Two worlds, and the concept that joins them

There are two worlds to look at, the universe and the mind. Each has the same four settings, and they are its own. Whatever is done in one leaves the other where it is, so the mind can be at 1905 while the universe is at the first stars.

| Setting of each world | What it is | How it is changed |
| --- | --- | --- |
| object | What is held: the Earth or a star in the universe, a field or a subject in the mind | The mini-map, or a touch |
| across | How wide the view is. That is in metres in the universe, and 1 is the whole map in the mind | Zoom |
| year | The date | The line of time |
| at | What is in the middle of the view | A drag |

| Setting of both | What it is | How it is changed |
| --- | --- | --- |
| picked | The concept that the reader is with. Each world shows it in its own way | A touch, or a link in a page |
| lens | Which tags are looked at | The lenses, or any tag |
| shown | Which of the two are on the page | Opening or closing one of them |

- To go to a concept is to go to it in both worlds. A world that has nothing of it stays as it is.
- `stretch` is never set by hand. It is how many years round the date hold as much change as a person can take in, and it gives the speed of time. Each world has its own.
- What can be chosen of a type depends on the date: there is no Earth before the Earth. A thing that stands for its kind, such as a supergiant, can be chosen since there have been such things.

## Everything else is an asset

An asset has coordinates, words and ties. A file of assets is data, and nothing in it is a program.

| Coordinate | Field | Meaning |
| --- | --- | --- |
| Object | `where[].at`, or `within` | What it belongs to. A person belongs to the Earth, the Earth to the Solar System, and that to the galaxy |
| Place | `where` | Its stays, in order: a point on the ground of the Earth, Mars or any other body, a path round the Sun or the Earth, a direction and distance, another asset that carries it, or everywhere |
| Time | `when`, `where[].when` | Dates in EDTF, from `Y-13786630E3` to `1776-09-11`. `~` is about, `?` is perhaps, `..` is an open end |
| Scale | `matters.across`, `matters.close` | The widest and the narrowest view, in metres, in which it means something |
| Clock | `matters.over` | The longest stretch of time, in years, in which it is still worth showing |
| Lens | `tags` | What it is, and what it is about. Every tag can be a lens |

| Words and ties | Field | Meaning |
| --- | --- | --- |
| Name | `id`, `name`, `names` | What it is called, and what it was called at other times. A city that changes its name stays one city |
| Words | `say`, `note` | One or two plain sentences, and what is disputed |
| Trust | `source`, `sure` | Where it comes from, and `likely` or `guess` where the source does not say it plainly |
| Page | `page` | The name of the page that explains it. Several assets may share one |
| Ties | `links` | `there` was present, `about` is its subject, `held by` holds an idea, `found in` has it in it, `part of` and `made of` join a battle to its war, `out of` is what it came from, `rests on` is an idea that this one needs |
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
| 7 | Lens | One of its tags, or a wider one, is in the lens | None is |

- What is picked, and all that it is tied to, skips 3, 4, 5 and 7. So a page can show what it talks about.
- What has no place is as strongly there as the strongest asset that it is held by or found in. The lens asks about the thing itself, and not about who has it.
- While nobody knows where something was, it is not shown.
- What is on the ground of a world is seen only while that world is held.
- Where there is not room for all, those with the largest `across` are shown.
- An asset can be touched when it is at least half there and has a page or words. A bare name cannot.

`strength()` in `rule.ts` is this rule for one asset. A finder that does it for millions has to give the same answer.

## Six examples

| | A star | A continent | An empire | A battle | A person | An idea |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `sun` | `pangaea` | `british-empire` | `battle-of-the-monongahela` | `benjamin-franklin` | `lightning-is-electricity` |
| First tag | star | continent | state | battle | human | idea |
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

## Tags

Tags are the words that say what a thing is and what it is about. They are in one list, `tags.json`, and each has a name, a meaning and the wider tag that it is under: a car is a vehicle, a vehicle is a machine, and a machine is a made thing. So an asset says only `car`, and is found under all four.

- **The first tag says what the thing is.** It decides how the thing is marked and what a touch does.
- **The rest say what it is about.** These are all under `subject`: physics, chemistry, computer science, warfare. Franklin is `human`, and about `electricity` and `politics`.
- **A tag never repeats a coordinate.** There is no tag for the 1770s or for France, because the dates and the place say so.
- **A wider tag is never written beside a narrower one.** It follows by itself.
- **A tag can say since when there have been such things.** That is `when`, with its `source`. There were stars long before the oldest star that is here.

They take the place of the fixed types and kinds, which are gone from the data. A lens is now a short list of tags with a name, and only the ones worth offering are in `lenses.json`. Any other tag works as a lens too. Search looks at names and at tags, so "human electricity" finds Franklin.

Many hands keep to one list because a new tag comes in with the recipe that needs it, and has to say what it is under and what it means. The check refuses one that is here already under nearly the same name, and shows every new one to a reader. It can't tell that `automobile` and `car` are the same thing. The reader has to.

## The recipe

To add something is to fill in a folder and hand it in. The folder has the name of its subject and goes in `packages/records/src/data/added`.

| In the folder | | What it is |
| --- | --- | --- |
| `recipe.json` | required | `assets`, their `sources`, and any new `tags` |
| `pages/electron.md` | optional | A page in plain text. Its name is the `page` of an asset in the recipe |
| `sims/swing.json` | optional | A simulation: the name of an object of the engine, and its numbers |
| `sims/swing.ts` | optional | A simulation with a program of its own. A person always reads it first |
| `plates/orbits.json` | optional | A map of ideas |
| `pictures/tube.jpg` | optional | A picture. Its source is `picture-tube` in the recipe, with a licence |

An asset has to have `id`, `tags`, `name`, `when`, `matters`, a `source`, and either `where` or a tie that says what it is held by or found in. All else is optional, and an asset with nothing more gets a plain page by itself.

A page begins with its name and a short gloss between two lines of `---`. Then come a paragraph that sums it up and parts under `##`. A line of its own places something in it: `[Words](sim:swing)`, `[Words](plate:integral)` or `[Words](lesson:paths)`, which opens a lesson that the site has already. Its sources are those of its asset, and a list under `## Sources` if it has more. A page never says how it looks. That way every page is in the style of the site, and stays in it when the style changes.

### What has no place or date of its own

An electron is everywhere, and an algorithm is nowhere. Neither gets a made-up place. Each is tied to what does have one, and is there whenever that is:

- **An electron** is `found in` the first atoms and in the day on which Thomson told people of it. So it comes up at both.
- **An algorithm** is `held by` the person or the book that has it, as an idea is.
- `arrive.at` names the one to go to when a reader picks it from the mini-map or a search.

### Three examples

| | A war | A car | An electron |
| --- | --- | --- | --- |
| Folder | `american-revolutionary-war` | `ford-model-t` | `electron` |
| Tags | `war`, `politics` | `car`, `engineering` | `particle`, `electricity`, `quantum-mechanics` |
| Place | a point for its name, marked as a guess | the two factories in Detroit, one after the other | none. It is found in two events |
| Time | 19 April 1775 to 3 September 1783 | 1 October 1908 to 26 May 1927 | from the first seconds on |
| Brings along | three battles | the day of the moving assembly line | the day it was found, J. J. Thomson, and a page |
| Tied to | four events that were here already, such as the Declaration of Independence | | the first atoms, which were here already |
| Its page leads to | a plain one | a plain one | the page on quantum mechanics, and the lesson on the sum over histories |

No program was written for any of them.

## Adding assets without asking anyone

This is for an agent or a person who reads sources and adds what they find. Many can work at the same time, because each fills in a folder of their own.

1. Take a piece of work that nobody else has, such as one person, one war or one list.
2. Look for it first: by its Wikidata number, then by name, date and place. If it is here, tie to it or add to it.
3. Fill in one folder, as above. Events come first, and the people who were there are tied to them.
4. Run `npm run assets:check -- path/to/your-folder`. Put right every `No`. Answer every `Ask` in the text of the pull request.
5. Open a pull request with that folder alone. If somebody else has added the same thing in the meantime, the tests fail when the two come together, and the later one gives way.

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
| A field that nothing reads, or one that is missing | A tag that is new |
| A date or a place that cannot be, or none at all | The same name, date and place as an asset that is here |
| A tie, a place or a source that is not there | Nothing to say |
| The same `id` or Wikidata number as an asset that is here | A person who may be alive |
| Somebody in two places at once, or faster than anybody could go | A source with no day on which it was read |
| Words that are too long, or carry the marks of a copied page | A simulation with a program of its own |
| A tag that is not in the list, or a first tag that is a subject | A page that is not in the folder |
| A page without a name, a first paragraph or a source, or with HTML in it | |
| A link in a page to an asset, page, lesson, plate, simulation or figure that isn't here | |
| A simulation of something that the engine does not have, or with a number that it can't take | |
| A picture without a licence, or a file that has no place in a folder | |

Not checked yet: whether the fonts of the site have every letter that is used.

The checks find what is badly formed and what cannot be. They do not find what is false. Before a large import, a second agent that has not seen the first one's work should open the sources of a sample of it, and the share of mistakes decides whether the rest goes in. That is not built. Nor is a check that `say` is not too close to the words of its source.

### What Wikipedia asks of us

- Its text is under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en). Whoever copies or adapts the text has to give credit, link the licence, say what was changed, and share the result under the same licence.
- Facts are nobody's property. A date, a place and who was there can be taken, and told in our own words. That is why `say` is never copied and never lightly reworded. We link the page all the same, because a reader should be able to check.
- If a passage is ever copied, it needs its own `licence` and credit beside it. Pictures have licences of their own, one by one.
- Wikidata gives its facts away under CC0. So dates, places and numbers are best taken from there, and Wikipedia is best read for what they mean.
- An automatic reader has to [say what it is](https://phabricator.wikimedia.org/T400119), and is slowed down or blocked if it does not. A large import should use the files that Wikimedia publishes for download, and not read pages one by one.

This is our reading of the licences and not a lawyer's.

## What is not settled

- Areas can't be added as data: the range of an animal, or the lands where a language is spoken. The borders of states are read from files of their own.
- A page in a folder is found and shown by itself. A simulation or a plate in a folder is checked, but only its caption is shown yet. The ones that the site has already do work in a page.
- Between two bodies there is no way to draw yet. Somebody on the way to the Moon is shown where they set out from.
- `matters` is set by hand. An import needs a first value that is worked out, for example from how many languages have an article on the thing.
- The checks hold one version of each fact. Two sources that disagree are told in `note`, and cannot be compared by a program.
