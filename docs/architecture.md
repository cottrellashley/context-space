# How the new codebase is built

The universe is a block: all of space and all of time, there at once. A person moves an event through it, which is a time and a region, and the engine draws what is there. This page says where everything lives and why. The laws it has to keep are in [laws.md](laws.md).

## The line through the middle

There are two halves, and one thin page of words between them.

| | Folder | Who works there |
| --- | --- | --- |
| **The engine** moves the view, finds what is there, loads it and draws it | `packages/`, `apps/` | Few people, seldom |
| **The contract** is the words that both halves share | `packages/contract` | Changed with care |
| **The content** is what is in the block: data, assets, forms and frames | `content/` | Everybody, all the time |

Content imports the contract and nothing else. The engine never imports content. It finds it, by reading what lies in the folders. So a thing is added by adding a folder, and the engine does not change.

```mermaid
flowchart LR
  data[content/data] --> contract
  assets[content/assets] --> contract
  forms[content/forms] --> contract
  frames[content/frames] --> contract
  engine[packages/engine] --> contract((contract))
  reader[packages/data] --> contract
  universe[apps/universe] --> engine
  universe --> reader
  bench[apps/bench] --> engine
```

## The folders

| Folder | What is in it |
| --- | --- |
| `packages/contract` | Moments, places, frames, events, regions, records, tiles and forms. [Read this first](../packages/contract/README.md) |
| `packages/engine` | The way between events, the clock, the frames, the loader, the budget and the renderer |
| `packages/data` | Reads tiles of data and says which ones a view needs. [How data is kept and found](data.md) |
| `content/frames` | Places inside places: the universe, the Milky Way, the Solar System, the Earth |
| `content/forms` | How kinds of things look. One folder each, with WGSL |
| `content/assets` | Single things. One folder each: a record, its files, its pages |
| `content/fields` | Measured maps of whole globes, or of parts of them. [How to add one](../content/fields/README.md) |
| `content/data` | Sets of data. One folder each: rows, sources, and what the columns mean. [How to add one](../content/data/README.md) |
| `apps/universe` | The page people will visit |
| `apps/near` | A plain map and list of what lies near a place and a date, for whoever adds data |
| `apps/bench` | One thing at one event, for whoever makes a form or an asset |
| `tools` | Makes files ready, and checks them |
| `public` | The site that is live today. It stays until the new one is ready |

## What a picture is made from

1. **The way** gives the event for this picture, and where the view will be a little later.
2. **The frames** say where everything is at that moment, in 64-bit numbers, measured from the eye.
3. **The finder** lists what is there: every asset and tile whose region holds the event.
4. **The loader** fetches what is missing, the largest on the screen first, for this event and for those to come. It has a limit for each picture.
5. **The budget** chooses how finely each thing is drawn. It never leaves a thing out, and it never waits.
6. **The renderer** draws: shadows, solids, light, volumes, points of light, and last the look.

Every step reads the event and what has been loaded. No step reads the picture before, except to smooth what is already right.

## Adding something

| To add | Put in | Code |
| --- | --- | --- |
| A set of data | `content/data/<set>`: rows, a source, and what the columns mean | None |
| A measured map | `content/fields/<map>`: a source, and how the numbers lie in its file | None |
| An asset | `content/assets/<id>`: a record, a model made of named parts, and the years of each part. See [the standard](standard.md) | None |
| A way of showing things | `content/forms/<id>`: a description and WGSL functions | WGSL |
| A place inside a place | `content/frames/<id>.json` | None |

## Decisions

Choices that would be costly to change are in [decisions](decisions/).
