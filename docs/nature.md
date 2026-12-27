# What would be there

`packages/nature` says what would plausibly be at any place on the Earth at any date, and what things are made of, down to the
Planck length. It is data. `packages/grow` makes a landscape out of it, and records of real things go before it.

## The tables

| Table | One row is | So far |
| --- | --- | --- |
| `settings.json` | A piece of the Earth for a stretch of time: the heat and rain of each month, the sea, the hills, and patches of forest, field or town with how many of each kind stand on a square kilometre | 89 |
| `livings.json` | How people lived by one way, such as herding or farming, in some regions for some time: their fields, houses, animals and crops | 158 |
| `kinds.json` | One of those kinds: a tree, an animal, a person, a house. Its size, shape, colours, habits, how long it lives and what it is made of | 699 |
| `steps.json` | What something is made of at one size, with how many parts it has and how they lie | 182 |

The format is `packages/nature/src/types.ts`. Every row says whether it is `measured`, `modelled` or a `guess`, and names its sources.
A page that shows a grown place has to say that it is plausible and not recorded.

## Which setting is used

`settingAt(tables, { lon, lat, year, laid, land })` gives the smallest one that fits.

1. **A spot**: Philadelphia, the farms round it, and the same land before and after the impact.
2. **A kind of country**, for the last 11,700 years. `zones.json` is a map of where each lies today, in half degrees.
3. **A belt of the Earth in an older age**, by how far it lay from the equator at the time. Give `laid` and `land` from the plates.

It leaves out what did not live in that part of the world or at that date, and turns the months round south of the equator.
`rulesFor(tables, found)` gives the same in the form that `packages/grow` reads.

## People, fields and towns

`peopled(people, found, spot)` lays people over a kind of country, and `peopledAround(tables, people, spot)` gives that with what came before and
after it. Give all three to `rulesFor`, since a wood turns to field a bit at a time. `people` is
`{ livings, ways, totals, kinds }`. A result holds for all of one kind of country in one region from `from` to `to`, so it can be kept by its `id`.

- `ways.json` says how common foraging, herding, farming and towns were in 146 regions, as archaeologists judged it.
- `totals.json` says how much land was ploughed and grazed and how many people there were, from the five-minute maps of HYDE 3.3. Each kind of
  country in a region is cut in three: where half of its fields lay, where nearly all the others did, and the rest. `partAt` says which of them a
  spot is in. `tools/nature/hyde.py` adds up the maps and `tools/nature/totals.ts` makes the shares.
- `livings.json` says how it looked.

`wholeEarth(tables, { coasts, fine, lakes, people, heights, rivers, towns, ages })` puts them on the map that the whole Earth is grown from. All but
the tables can be left out: without `fine` the shores are coarse, and without `ages` the old Earth has today's. There are about 7,000 settings with people, too many
to make at once, so what it gives has a `late.made(number)`, which makes those of one number of the map when somebody comes near.

Every result is a `guess`. A page has to call it plausible.

## The ground

| File | What it has | Made by |
| --- | --- | --- |
| `ages.json` | For each square degree of today's map, how far north it lay and whether it was land, shallow sea or deep sea, every 10 million years to 540 million years ago and every 50 to 1.8 billion. `landThen(ages, lon, lat, ago)` reads it | `tools/nature/ages.py` |
| `heights.png` and `heights.json` | How high the land lies and how rough it is, for each quarter of a degree. The upper half of the picture is the height and the lower half the roughness, which is how far heights in the cell spread round their mean. A grey is `(grey / 255) ** 2 * most` metres | `tools/nature/heights.py` |
| `coasts.json` and `coasts/` | The shores of today's sea and lakes, true to about 300 metres. The first says for each square of 5 degrees whether it is all sea, all land or has a file, and `coasts/row-column.json` has its lines. `coastAt(map, square, lon, lat)` reads one spot | `tools/nature/coasts.py` |
| `lakes.json` | Names of 330 lakes, of which 252 are reservoirs, and whether their water is salt. `at` is a spot inside the lake on the fine coasts, `size` the square kilometres of its outline there, which a few lakes far apart share, `grams` how much salt a litre has, from the least to the most that was measured, `made` and `gone` the years between which there was one, `box` where a name holds if one lake on the map has several, and `river` how wide the river was before the dam | by hand, and the reservoirs by `tools/nature/reservoirs.py` |
| `lines.json` | How high the last trees stand and where the snow begins that stays all year, at some fifty places | by hand, from two tables |
| `rivers.json` | The great rivers of today as lines with how many metres wide they are, in squares of 5 degrees, and every river that was measured within 8 km of a town in `towns.json`. A line is `[kind, wide, name, points, river]`. Points are steps from the one before. All lines with one `river` are parts of the same one, with a new part wherever it gets much wider or narrower, and of two that meet, one number is even and one is odd. A `lake` or an `arm` has two more: the year of the dam, and how many metres wide the river was before, each 0 where it is not known. Where the coasts have the shore of the lake, the width is that of the river itself. `riversOf` lets the width change evenly from the middle of one part to the middle of the next | `tools/nature/widths.py`, `tools/nature/rivers.py`, `tools/nature/join.py`, `tools/nature/dams.ts`, then `tools/nature/dammed.py` |
| `towns.json` | 1,652 cities as `{ name, old, at, people }`. `old` has earlier names, each with the year in which the next one took over. `people` is a year and how many lived there, again and again. Between two years a city grew or shrank by equal shares. `townsOf` makes from it how wide each was, and `cityIn(cities, number, year)` says what it was called and how many lived there | `tools/atlas/towns.ts`, together with the marks on the globe |

They are large, so load them when they are needed. Which of them goes before which is in
[the sixth decision](decisions/0006-what-is-known-comes-before-chance.md).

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

- **Before 540 million years ago no map says what was sea.** What is land today counts as land.
- **How far north and what was sea come from two models.** They differ by some degrees, and more the older it gets.
- **Rivers are today's.** Where one runs through a lake behind a dam its kind is `lake`, and before the dam it was narrower. Where a part of a river was too narrow to be measured, up to 45 km of its course are made up. Rivers under 30 metres were not measured, so about half of the towns in `towns.json` still have none of their own, and some rivers begin or end close to a town. At Babylon today's river runs some 300 metres west of the old bed, which [Koldewey](https://gutenberg.org/cache/epub/71398/pg71398-images.html) followed past the west side of the palace and under the mound of Amran. We keep today's.
- **The fine coasts hold for about the last 6,000 years.** The sea has risen about 4 metres in the last 6,700, most of it before 4,200 years ago ([Lambeck and others 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4217469)), which moves a flat coast more than a steep one. River mouths are the exception: the deltas of the Nile, the Tigris, the Yellow River, the Po and the Mississippi have grown since, in places by a lot. Land that people took from the sea, as in the Netherlands, is on the map as well.
- **The files in `coasts/` come from GSHHG, which has the LGPL.** Whoever passes them on has to keep that licence and its name with them. Lakes under 1 square kilometre and islands under 0.1 are left out. In Antarctica the shore is where the shelves of ice end.
- **A lake is called salt from 3 grams in a litre**, which is where those who study them draw the line. Turkana, Nam Co and Yamdrok are below it or close to it, though some lists call them salt. All salt lakes above 500 square kilometres that we know of are in `lakes.json`, but a few small ones in Central Asia may be missing. How salt a lake was in earlier times is not in it, except where a note says so.
- **The water of a salt lake is one of two.** `salt-lake-water` is for less than about 50 grams in a litre and `brine` for more. Brine is counted after Lake Urmia, though each lake has its own mix of salts.
- **A reservoir has the year of its dam, and a lake that a dam only raised has none.** The years come from the Global Dam Tracker, or from Natural Earth where that has no match. In lands that the ice shaped, such as Canada and Sweden, few of the smaller lakes have a year, because the list can't tell a new lake from a raised one. The names in the list belong to other dams in Mexico and Australia, so there we only use Natural Earth and a few that we know. A year is when the dam was finished, and some lakes began to fill a little earlier or later. `tools/nature/evidence/reservoirs.json` has what we decided by hand.
- **The dam list has its own licence.** Its page says CC BY 4.0 and its own readme says CC BY-SA 4.0. We go by the stricter one, so the entries of `lakes.json` with the source `gdat-2023`, and the years of dams in `rivers.json`, are shared under CC BY-SA 4.0.
- **The old Dnieper is known by its narrowest and widest places.** Encyclopedias give those for long stretches, and one of them does not say if it means before all of the dams. The usual width in `lakes.json` lies between them and is our guess.
- **A desert is green along its rivers.** No map of the kinds of country shows the valley of the Nile, which is a few kilometres wide. So within 60 times the width of a known river, and at the most 8 km from it, a desert gives way to the wet grassland of its region. In a dry region that land has up to nine times as many fields as HYDE counts, and the desert round it a tenth, which comes to two thirds of it for Egypt in the Middle Ages. Those two numbers are ours.
- **Most numbers outside Philadelphia are guesses.** How many trees and large animals there are comes from counts for some, and from the size
  of a body or from general knowledge for the rest.
- **The map of countries is today's**, used for 11,700 years. The Sahara was green for the first half of that time, and the edges of the
  forests moved.
- **Numbers of people are as good as HYDE**, which is itself a model, and before 1700 mostly a guess. For the Americas before 1492 it is lower
  than many historians now think. Which land in a region was the best for fields is judged once, over the last 2,000 years.
- **A region has one way to build for all of it.** So the few farmers of Mongolia have Chinese houses in the north as in the south.
- **Of the real towns only the large ones are known.** The books count cities, mostly from about 10,000 people on. All smaller towns and
  villages are where chance puts them. A known town has its true place and its size by a rule, and its streets are made up. So are its
  squares, and what stands on them: a temple in Rome is one as Rome had them, and not a certain one.
- **The land in a known town is made level.** The map of heights has one number for a quarter of a degree, and the hills in it are made up.
  A town would hang on them by chance, so in a town the land rises and falls by some 28 metres only. The seven hills of Rome are not there.
- **Wells and good soil do not draw people yet** within a cell of half a degree, but villages lie near water.
- **Fields hold fewer stems than real ones**, about a quarter, as the wheat of Philadelphia does.
- **The height of the sea in the age of dinosaurs is not settled.** World curves give about 220 metres above today, and the rocks of New Jersey about 70. The
  local settings use the second.
- **Philadelphia 66 million years ago may have been under the sea.** No beach is left. The shore is drawn about nine kilometres away.
- **The banks of the rivers are today's.** In 1752 the town's bank lay further west, and marshes that are filled now lay along both rivers.
- **No weather record from Philadelphia in 1752 was found.** The months are today's, made colder by what is known of that century.
- **The older ages are coarse.** There is nothing on the warm spells between the ice ages, the ice of 445 million years ago, the animals of China in
  the age of dinosaurs, or the deep sea floor.
