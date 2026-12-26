# Records

One form for anything that has a time and a place: a person, a meeting, a battle, an empire, a species, a comet, or the first atoms. The world is drawn from records. To put something new in the world, you add a record and change no code.

The records are in `packages/records/src/data`. The reader is in `packages/records/src`, and it draws nothing. It answers four questions: where is this at a date, what is its whole way, what happens along it, and what is worth showing in this view.

The form itself, and the rule that decides what is seen, are in [universe.md](universe.md).

## What we learned

| Rule | Why |
| --- | --- |
| An event is one record, shared by everybody who was there | It is how a reader leaves one life and follows another. Nothing has to be said twice |
| Being at an event puts a person there | Their way is worked out from it, so a new event corrects every life it touches |
| A person can be carried | Cook is wherever HMS Endeavour is, and Peter crossed the ocean with the man who enslaved him |
| An idea has no place | It is wherever somebody holds it, and it travels when they do or when they write it down |
| A record says what is known, and the way between is ours | Nobody wrote down the line a ship took. It has to be drawn differently from a place in a letter |
| Importance needs two numbers | With the width of a view alone, an afternoon in 1752 would be on show while the clock runs through an ice age |
| An even clock hides a life's journeys | A crossing takes six weeks out of 84 years. The clock has to slow for it, and hurry through quiet years |
| One clock is enough | A 64-bit number of years is good to about a minute and a half at the Big Bang, and to far less than a second today |

The form was made for Franklin and then tried on things that are nothing like him. A black hole, a comet, a planet, an exploded star, the first atoms and a bird that crosses the world every year went in without a change to the reader.

## Few to pick, many to meet

The world does not hold everything there is. A record is in it because there is something to read about it. Only a few are `chosen`, and they are what the mini-map offers: a black hole, the Earth, a life. Picking one shows the others of its `type`. All other records are met by going closer, or by following something that leads to them.

## What already exists

| Source | What we took | Licence |
| --- | --- | --- |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | The idea of statements that each carry dates and a source. `same` keeps its number for a record | Its facts are CC0 |
| [EDTF](https://www.loc.gov/standards/datetime/) | How dates are written | An open standard |
| [Linked Traces](https://github.com/LinkedPasts/linked-traces-format) | That a life is a list of dated places. It is a draft from 2019 with no form for a journey, so we did not use it as it is | See its repository |
| [Founders Online](https://founders.archives.gov) | Dates and places from letters, in our own words, with a link | Its data set is CC BY-NC. We copied neither the data set nor the notes |
| Wikipedia | Facts in our own words, with a link | Its text is CC BY-SA. We copied none |
| Cliopatria | Borders of states, which are in the history asset | CC BY 4.0 |

Facts are free to use, and somebody's wording is not. So `say` is always written here.

## Growing

People can write hundreds of records, and Wikidata has over a hundred million items. So most records will be brought in, and people will correct the ones that matter. `matters` is set by hand today. An import has to work out a first value, for example from how many languages have an article on the thing, and a person can then change it.

How to cut millions of records into small files, and find the right ones for a view, is being measured on its own branch. Its numbers belong here.

## Lenses

A lens is a list of types in `lenses.json`: people, states, ideas, animals and the sky. A new one is a line of data. The form can also carry works, routes, families and wars, through `type`, `kind` and `links`. A lens that colours the land, such as language or religion, needs areas. A record can point to the borders of a state, and other areas have not been tried.

## Weak spots

- Franklin's record is not complete. Some visits to Boston and a journey to Carlisle in 1753 are missing.
- More than half of the stays in people's lives are `likely` or `guess`, because a letter shows where he was on one day and not when he left.
- The Wikidata numbers were not checked against Wikidata, which this work could not reach.
- A path round the Sun is a fixed one. Halley's Comet is pulled about by the planets, so its record fits 1759 and is years out far from it.
- Things in space do not yet move among the stars, and nothing yet goes round anything but the Sun.
- The record of the tern is one path for a whole species. A range is an area, and that has not been tried.
