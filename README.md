# The Human Knowledge Project

A platform for exploring everything people know as one continuous world. You can travel from the widest view of that world
down to a single idea you can play with.

Live at https://context-space.vercel.app

- [docs/vision.md](docs/vision.md) is what it is for, and [docs/plan.md](docs/plan.md) is the order it is being built in.
- [docs/architecture.md](docs/architecture.md) is how it is built.
- [docs/assets.md](docs/assets.md) is how to make something for the library.
- [docs/workflow.md](docs/workflow.md) is how a change gets in.

## Start

It needs Node 22.18 or newer.

```sh
npm ci
npm run dev          # the site
npm run workbench    # one asset at a time
npm run check        # style, types, tests and the rules of the space
npm run build        # what Vercel does, into dist/
```

## Where things are

```
packages/engine      the clock, the camera, the asset format, the pen and the stage
packages/assets      the library, one folder for each asset
packages/look        the colours and the type
packages/knowledge   what there is to learn and what leans on what
content              the words themselves
apps/site            the site
apps/workbench       where an asset is made and looked at
tools                scripts for data and for checks
docs                 how and why
```

Type and software notices are in `apps/site/static/licenses.txt`. No licence has been chosen for the project's own code and text.
