# Adding a measured map

A measured map is a net of numbers that covers a globe, or a part of one: the heights of the Moon, the colours of the Earth, the warmth of the sea. Such files are often many gigabytes large. The tools cut them into small tiles, so that a view gets only what it can show.

One map is one folder here. It has a page called `field.json` that says where the numbers are from and how they lie in the file. There is no code in it.

There are no maps in this folder yet. What is written below was tried on globes that were made up.

## In four steps

1. Make a folder, and write its `field.json`. The next part says how.
2. Run `npm run fields -- check`. It says in plain words what is wrong.
3. Run `npm run fields -- build my-map`. Begin with a coarse `grain`, such as `"5 km"`. That is done in a minute.
4. Look at it: `npm run fields -- look my-map 30,-10 --across "2000 km"` draws a picture, and `npm run fields -- tell my-map` says how far off each level is.

When it is right, take a finer `grain` and build again. What is there stays as it is, and only the finer tiles are made.

## What a map says

This is how a map of the heights of the Moon would look. The numbers in it are only an example.

```json
{
  "format": "field@1",
  "name": "The heights of the Moon",
  "about": "How far the ground lies above or below a ball with a radius of 1,737.4 km.",
  "subjects": ["earth"],
  "source": {
    "title": "…",
    "by": "…",
    "url": "https://…",
    "licence": "public domain",
    "version": "…",
    "read": "2026-12-27"
  },
  "in": "moon",
  "when": { "from": "2009", "to": "*" },
  "of": "height",
  "unit": "m",
  "off": 1,
  "net": {
    "fetch": "https://…",
    "sha256": "…",
    "numbers": "i16",
    "width": 92160,
    "height": 46080,
    "lon": [0, 360],
    "lat": [90, -90],
    "times": 0.5
  },
  "grain": "5 km"
}
```

| Part | What it says |
| --- | --- |
| `source` | Where it is from, by whom, under which licence, and which version of it this is |
| `mind` | What somebody has to know before they rely on it |
| `in` | The globe that it lies on: a file in [frames](../frames) |
| `when` | From when to when the ground was like this. `*` leaves an end open. A single date, such as `"4.4 Ga"`, is only that moment |
| `changes` | `"in steps"` if it stays as it is until the next map of the same thing. Without it, the one goes over into the other |
| `of` and `unit` | What was measured. `height` is in metres above the globe |
| `off` | How far off the numbers are, as the source itself says |
| `step` | The smallest difference that is worth keeping. Heights do not need it, because it follows from the scale |
| `bands` | The names of the numbers, if each place has more than one, such as `["red", "green", "blue"]` |
| `mean` | `"light"` for the colours of a picture, so that they are mixed as light is. `"nearest"` for numbers that cannot be mixed |
| `grain` | How fine it is to be made for now. Without it, it is made as fine as the source |
| `net` | The file, and how the numbers lie in it |

In `net`, `lon` goes from the first column to the last and `lat` from the first row to the last, both counted to the outer edges. If the first and the last number lie on the edges, write `"edges": true`. `skip` is the number of bytes before the first number, `order` is `"big"` if the large byte comes first, `times` and `plus` turn a number of the file into the unit, and `none` is the number that stands where nothing was measured.

## Numbers that cannot be mixed

Some numbers stand for something else, such as the owner of a province or the kind of rock. Between owner 3 and owner 5 there is no owner 4. Other numbers jump, such as the moment at which a place was hit. For these, write `"mean": "nearest"`, and a `step` that every number is a multiple of.

Each number of a tile is then one that stands in the source. If a place has several numbers, they stay together. An edge that lies a little beside its true place does not count as an error. Something that a coarse tile leaves out, such as a small island, does.

Count such numbers from 0, one by one. More than 65,000 of them do not fit into a graphics chip.

## A file that a program makes

Some maps are worked out by a program and not fetched. Name the program in `net`, beside the name of the file:

```json
"net": { "made": "content/assets/moon-blows/bake", "file": "moon-blows/heights-4350.raw", … }
```

`made` is the path of the program, or of its folder, from the top of the repository. The program writes its file into `.cache/fields/made/`, so that it does not end up in the repository. `check` does not need the file. If it is missing, `build` says which program to run.

If the program makes other numbers one day, run it and build again. The tiles that follow from them are then made anew.

## The form of the file

The file has to be a plain list of numbers. Many large maps are given out like that. For others, GDAL makes one: `gdal_translate -of ENVI map.tif numbers.raw`.

## The same thing at several dates

The Moon had other heights when it was young. Each date gets a folder of its own, with the same `in` and `of` and another `when`. They are then a row, and between two dates the one goes over into the other. No two of them can say something about the same date.

Numbers that cannot be mixed cannot go over into each other either. Write `"changes": "in steps"` for who owned a province.

## A finer map of one part

Often there is a coarse map of a whole globe and a very fine one of a small part. The fine one gets a folder of its own, with two more lines:

```json
"over": "moon-heights",
"blend": "5 km"
```

It is then a part of the first map, and is built with it. At its edge the two go over into each other within the distance under `blend`. The tiles of the first map are not touched.

## Large files

Nothing that is large belongs in the repository. A source is fetched when it is built, and the hash makes sure that it is the right one. Before you bring in a source of more than a gigabyte, talk about it, because somebody has to fetch it and the tiles have to be kept somewhere.
