# How to gather a story

Several stories run in the world at once, and a reader picks which one to follow: the cosmos, life, mind, civilisation and mathematics. Each
needs what the cosmos has: amounts that change through time, dated moments, what is to be seen, where the sources disagree, and how sure it is.

A file in `tools/stories/evidence/` has the shape of `tools/cosmos/evidence/cosmos.json`. Look at the Sun in that file first.

- `about`, `unit` ("millions of years before present (Ma)"), `sources` (`cite`, `url`, `licence`, `read`: full, abstract, search-snippet or dataset), and `assets`.
- An asset has `curves`: `label`, `unit`, `meaning`, `interpolate` (linear, smooth or log, and log needs every value above 0), and `points` oldest first, no two at one time, each with `ma`,
  `value`, `low`, `high`, `confidence` (measured, modelled or guess), `source`, `note`. A curve has at least four points. Curve names are snake_case.
- An asset has `stages`: `id` (lower case with hyphens), `name`, `begin_ma`, `end_ma`, `what`, `look`, `confidence`, `source`, `dispute`. `what` is exactly one plain sentence for the reader.
  `look` says what is seen and how it moves. A moment that is one date has the same begin and end.
- Time is in millions of years before 2026. A calendar year Y is `(2026 - Y) / 1000000`. A year B BC is `(2026 + B - 1) / 1000000`.
- And `meetings`, a list beside `assets`: where this story changes another or is changed by it.
  `{ "id", "ma_begin", "ma_end", "from": "life/oxygen-makers", "to": "earth/oxygen", "say": "one plain sentence", "how": "what passes between them, and what is seen on both sides", "source", "confidence", "dispute" }`.
  `from` and `to` are `asset/moment` or `asset/curve` as they are named in `packages/assets/src/*/data/` or in your own file. `from` is the cause. Aim for 6 to 12, and only ones that a source supports.
- Anything not a guess has a source, and a source must say what it is named for. `confidence` measured or modelled may not rest on a search snippet alone.
- Words are short and plain. No em dashes, arrows, middle dots, exclamation marks or bold. No quotes from sources at length.
- Do not repeat a moment that is already in `packages/assets/src/life/data/moments.json` unless you are asked to. Name it in a meeting instead.
