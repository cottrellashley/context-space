# Assets

One folder for each thing that was there: a temple, a ship, a tree that somebody planted.

| File | What it is |
| --- | --- |
| `asset.json` | What it is, where and when it was, how large, from which sources, and what is a guess |
| `*.glb` or `make.ts` | The model, made of named parts |
| `life.csv` | When each part came and went |

To see a model of your own in the world, run `npm run look` and drop its `.glb` file on the page. To see what is still missing, run `npm run asset <folder>`.

What we ask of an asset, and how to make one step by step, is in [the standard](../../docs/standard.md).
