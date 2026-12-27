# Adding data

A set of data is one folder. It has a table of rows, and a page called `set.json` that says where the rows are from and what they mean. There is no code in it. You do not have to know how the universe is drawn.

Once the folder is there, everything in it can be found by its place and its date, next to everything that others have added.

## In four steps

1. Run `npm run data -- new my-set path/to/table.csv`. It makes the folder, looks at the names of the columns, and writes a first `set.json`.
2. Open `set.json` and fill in what is empty. The next part says how.
3. Run `npm run data -- check my-set`. It says in plain words what is wrong and in which line.
4. Run `npm run data -- build`, and then look at what lies round your data: `npm run data -- near -73.97,40.75 1912`, or with a map: `npm run near`.

Then open a pull request. It holds your folder and a few lines in [lock.json](lock.json), and nothing else.

## What a set says

This is the set of battles, a little shortened.

```json
{
  "format": "set@1",
  "name": "Battles in Wikidata",
  "about": "Every battle in Wikidata that has a place and a year.",
  "subjects": ["war"],
  "source": {
    "title": "Every Battle in History",
    "by": "Tristan Hotham, from Wikidata",
    "url": "https://zenodo.org/records/24134768",
    "licence": "CC-BY-4.0",
    "read": "2026-12-27"
  },
  "mind": "Wikidata knows far more battles in Europe and in recent times than elsewhere.",
  "rows": { "file": "battles.csv" },
  "thing": {
    "id": "{qid}",
    "kind": "battle",
    "name": "{label}",
    "where": { "lon": "{lon}", "lat": "{lat}" },
    "when": "{year}",
    "weight": "{sitelinks}"
  },
  "leaves": { "no date": "Wikidata does not say when these were." }
}
```

`{label}` stands for what the row has in the column `label`.

| Part | What it says |
| --- | --- |
| `about` | What the numbers are, in one or two plain sentences |
| `subjects` | Which parts of knowledge it belongs to, from [words.json](words.json) |
| `source` | Where it is from, by whom, under which licence, and the day on which you read it |
| `mind` | What somebody has to know before they rely on it. Say here what is missing or doubtful |
| `rows` | The table: `csv`, `tsv`, a list in `json`, `geojson` or `topojson` |
| `thing` | What one row stands for |
| `only` | Which rows to use, such as `year >= 1900 and people > 0` |
| `let` | New columns, worked out from others |
| `melt` | Turns columns into rows, for tables with one column for each year or each country |
| `words` | Lists that change one word into another |
| `leaves` | Why some rows cannot be used, and why that is as it should be |
| `proofs` | Totals that are known from elsewhere. If the rows do not add up to them, the check fails |
| `moved` | Names that records had before, if you had to change them |

## Where and when

A place can be told in four ways.

| Write | When |
| --- | --- |
| `{ "lon": "{lon}", "lat": "{lat}" }` | The row has a longitude and a latitude. `up` is the height, and `radius` says how far it reaches |
| `"us-counties/{fips}"` | The place is a record of another set, such as a county, a country or a province |
| `{ "outline": true }` or `{ "path": true }` | The file has shapes, or lines that something went along |
| `{ "in": "solar-system", "x": "{x}", "y": "{y}", "z": "{z}", "unit": "au" }` | It is not on the Earth. The names after `in` are the files in [frames](../frames) |

Some things have more than one place. People who moved have a place that they came `from` and one that they went `to`. A book has a place where it was `made`, and may be `about` another. Write each of them, and the thing is found at all of them.

```json
"where": { "from": "italian-provinces/{Province|name}", "to": "{destination|lies in}" }
```

A date is `1912`, `1912-11`, `1912-11-05`, `44 BC`, `66 Ma`, or `{ "from": "{start}", "to": "{end}" }`. A `*` leaves an end open.

Some dates are known only roughly. Write them as the source has them, and the page will say "perhaps".

| Write | Meaning |
| --- | --- |
| `between 1810 and 1842` | At some moment in those years |
| `1840s`, `17th century`, `1st century BC` | The same |
| `about 1660` | Close to that year. How close has to be told: `{ "from": "{year}", "within": "10 years" }` |
| `before 1842` | At some moment before that year began |
| `by 1842` | At some moment before that year was over |
| `after 1842` | At some moment once that year was over |
| `1582-10-04 Julian` | A date of the old calendar |

The last three do not say how far they reach. From `1800` to `before 1842` that is clear, because a thing does not end before it begins: it ended in those 42 years. From `by 1842` to `1900` it is not, so say how much earlier it can have begun: `{ "from": "{start}", "to": "{end}", "within": "50 years" }`. Then it is "perhaps" there for up to 50 years, and there for certain from 1843.

If the source also says when people came to know of something, put it under `known`. That is not when it was so.

**Rows with the same `id` are one thing at different dates.** `between` says what is so between them.

| `between` | Meaning | For |
| --- | --- | --- |
| `still` | Each row holds for its own date only. This is the usual one | Counts for a year |
| `holds` | A row holds until the next one | A vote, a border, a ruler |
| `moves` | It goes on from one row to the next | A ship, an army, a planet |

## What it counts

`"counts": { "of": "emigrants", "is": "{people}" }` says that the row is a number of something. The word after `of` has to be in [words.json](words.json). So two sets that count the same thing call it the same. If yours is new, add a line there.

A row without a number is not a zero. Say what it means, or the check will ask:

```json
"counts": { "of": "emigrants", "is": "{people}", "missing": { "": "unknown", "D": "withheld" } }
```

Here an empty cell is a number that nobody knows, and a `D` stands for one that the source does not give away.

More numbers can go under `numbers`, for whoever draws the set.

## What is seen from far off

You need not think about this. A place that has a size is seen from forty times its width. For points, give a `weight`, and the most important are seen from the furthest away. The others come up as somebody gets closer, so that a crowded city and a desert both show about as much as fits.

If you know better, `widest` and `closest` give the widest and the closest view, such as `"40 km"`.

## The small language

| Write | Get |
| --- | --- |
| `{name\|title}` | Capital letters where they belong |
| `{n\|count}`, `{share\|percent}`, `{x\|one}` | `12,452`, `46.2%`, `7.1` |
| `{fips\|first:2}`, `{fips\|last:3}`, `{list\|before:;}` | A part of it |
| `{word\|my list}` | What `my list` under `words` has for it, or nothing. `{word\|my list?}` keeps what is not on the list |
| `{fips\|us-counties}` | What that record of another set is called |
| `year >= 1900 and not (kind = 'raid')` | For `only` and `let`: sums, comparing, `and`, `or`, `not`, `in`, `if(a, b, c)`, `round`, `min`, `max` |

## Large files

Up to about one megabyte, keep the table in the folder. Above that, let it be fetched:

```json
"rows": { "fetch": "https://…/table.zip", "sha256": "…", "inside": "folder/table.csv" }
```

The hash makes sure that everybody has the same file. If the file at the address changes, the check fails until somebody has looked at it.

We keep a copy of every file that is fetched, and a build asks for that first. So the licence has to allow passing the file on. Whoever adds the set to the repository also adds the copy:

```sh
npm run data -- build
npm run data -- copies > SOURCES.md
```

The file is then in `.cache/data/files`. Give it the name that the list says, and put both with [the other copies](https://github.com/cottrellashley/context-space/releases/tag/sources). Until that is done, the file comes from its source. If a table names people who may be alive, keep only a copy of the rows that the set shows.

If a table needs more work than the small language can do, put the program that makes it in `tools/data/make`, keep the finished table in the folder or with the copies, and name the program in `"made"`.

## What the check looks at

- Every row has a name, a place, a date that can be read, and a number if it counts something, or the reason is under `leaves`.
- Every place that is named is there.
- Every kind, subject and measure is one that the others use.
- The licence allows it.
- No thing has two different values for the same date.
- The totals are the ones that are known from elsewhere.
- The numbers of rows and records are those in `lock.json`, so that no change goes unseen.

When it finds something, it is often the source that is wrong. In the first thirteen sets it found three counties with two different votes for the same year, book titles whose quotation marks had multiplied, and a column of totals that did not agree with its parts.
