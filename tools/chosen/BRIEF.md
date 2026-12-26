# How to write the history of a chosen thing

A reader can choose only a few things in space. The view is held on the one they chose, and moving time shows its own history, from what was there
before it to what becomes of it. So each has to be something we know enough about to discuss, and has to change in ways worth watching.

A kind of star has no date of its own, so each kind is told through one real star. The kinds are what the reader sees listed beside each other.

## The shape

One file in `evidence/`, `{ "about", "sources", "things" }`. A source is `"key": { "cite", "url", "licence", "read" }`, and `read` is full, abstract, search-snippet or dataset.

| Field of a thing | What it holds |
| --- | --- |
| `id`, `name` | The id is lower case with hyphens and never changes. The name is what the reader sees |
| `type`, `kind` | `type` is one of universe, galaxy, system, star, black-hole, planet, moon, small. `kind` is the plain words for what sort it is, such as "red dwarf" |
| `real` | Which real one this is, or null when the thing is its own example |
| `say` | One plain sentence of at most twelve words |
| `within` | The id of what it is in now, or null |
| `began`, `between` | When it began, in years before 2026, and the earliest and latest that sources allow |
| `ends` | When it is gone, in years before 2026, or null. The future is negative |
| `before` | In order from the oldest, what to hold the view on before it exists: `{ "from", "to", "show": id, "across": metres, "say" }`. `to` of the last is `began`. `across` is the width of view in which a change can be seen |
| `amounts` | `across` (metres from side to side) always, and `kelvin` (its surface, or cloud tops), `light` (times the Sun today), `mass` (in kilograms) and `cloud` (metres across the gas it has thrown off) where they mean something. A value of null says that it has none from there on. Each is `{ "between": "log" or "linear", "points": [{ "at", "value", "low", "high", "sure", "source", "note" }] }`, oldest first |
| `colours` | `[{ "at", "hex", "note" }]`, oldest first, for things that do not shine by their own heat. The surface as an eye would see it |
| `stages` | See below, oldest first |

| Field of a stage | What it holds |
| --- | --- |
| `id`, `name`, `at` | When it starts, in years before 2026. It lasts until the next one |
| `looks` | One of gas-cloud, disc, star, giant-star, burst, white-dwarf, neutron-star, black-hole, molten, rock, ocean, ice, cloud, gas-bands, fog, galaxy |
| `say` | One plain sentence |
| `look` | What is seen, and how it moves, for the person who draws it |
| `read` | Two to four short sentences: what changed, why, and how we know |
| `watch` | How many seconds the change deserves on the screen, from 2 to 20 |
| `source`, `sure` | `source` is a list. `sure` is measured, modelled or guess |
| `dispute` | Where sources disagree, or null |

Anything after today is a prediction. It is at best `modelled`, and its `at` is negative.

## Rules

- At each stage there is a point in `across`, and where the thing changes fast there are more. A star that swells needs points before, at and after.
- Nothing is invented. What is not in a source is marked `guess`, with a note that says how it was arrived at.
- A thing we see by light that left it long ago is dated by when it happened, as we see it. So the Crab's star burst in 1054. Say so in a note once.
- Words are short and plain. No em dashes, arrows, middle dots, exclamation marks or bold. No quotes from sources.
- `node tools/chosen/check.ts <file>` must find nothing.
