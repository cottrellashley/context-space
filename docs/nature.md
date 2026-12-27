# What would be there

`packages/nature` says what would plausibly be at any place on the Earth at any date, and what things are made of, down to the
Planck length. It is data. `packages/grow` makes a landscape out of it, and records of real things go before it.

## Three tables

| Table | One row is | So far |
| --- | --- | --- |
| `settings.json` | A piece of the Earth for a stretch of time: the heat and rain of each month, the sea, the hills, and patches of forest, field or town with how many of each kind stand on a square kilometre | 89 |
| `kinds.json` | One of those kinds: a tree, an animal, a person, a house. Its size, shape, colours, habits, how long it lives and what it is made of | 412 |
| `steps.json` | What something is made of at one size, with how many parts it has and how they lie | 176 |

The format is `packages/nature/src/types.ts`. Every row says whether it is `measured`, `modelled` or a `guess`, and names its sources.
A page that shows a grown place has to say that it is plausible and not recorded.

## Which setting is used

`settingAt(tables, { lon, lat, year, laid, land })` gives the smallest one that fits.

1. **A spot**: Philadelphia, the farms round it, and the same land before and after the impact.
2. **A kind of country**, for the last 11,700 years. `zones.json` is a map of where each lies today, in half degrees.
3. **A belt of the Earth in an older age**, by how far it lay from the equator at the time. Give `laid` and `land` from the plates.

It leaves out what did not live in that part of the world or at that date, and turns the months round south of the equator.
`rulesFor(tables, found)` gives the same in the form that `packages/grow` reads.

## The way down

Each kind says what it is `made` of, and each step has one part marked `way`: the one that is reached by going straight in. Every way
ends at the Planck length. The last thing that has been measured is that a quark is less than about 1e-18 metres wide. Below that are three steps of the level
`unknown`. They say what is worked out, what is only proposed, and that nobody has looked.

Steps are never more than about 3,000 times smaller than the one before, but for the nucleus of an atom and the unknown. For a thread or
a layer, `across` is how thick it is. Colours below the size of a wave of light are a custom, and `look` says so.

## To add something

1. Write a file in `tools/nature/evidence/`, after `tools/nature/BRIEF.md`.
2. `node tools/nature/check.ts` says what is wrong with it.
3. `node tools/nature/check.ts --write` puts all of it together into `packages/nature/src/data/`.

The rivers and heights round Philadelphia come from `tools/nature/philadelphia.py`, and the map of countries from `tools/nature/zones.py`.
Each says at its top what to download.

## What is weak

- **Most numbers outside Philadelphia are guesses.** How many trees and large animals there are comes from counts for some, and from the size
  of a body or from general knowledge for the rest.
- **The map of countries is today's**, used for 11,700 years. The Sahara was green for the first half of that time, and the edges of the
  forests moved.
- **No fields, towns or people yet outside Philadelphia.** How people lived in 146 regions is in `packages/assets`, and should be laid over this.
- **The height of the sea in the age of dinosaurs is not settled.** World curves give about 220 metres above today, and the rocks of New Jersey about 70. The
  local settings use the second.
- **Philadelphia 66 million years ago may have been under the sea.** No beach is left. The shore is drawn about nine kilometres away.
- **The banks of the rivers are today's.** In 1752 the town's bank lay further west, and marshes that are filled now lay along both rivers.
- **No weather record from Philadelphia in 1752 was found.** The months are today's, made colder by what is known of that century.
- **The older ages are coarse.** There is nothing on the warm spells between the ice ages, the ice of 445 million years ago, the animals of China in
  the age of dinosaurs, or the deep sea floor.
