# How a change gets in

Work happens in this repository and nowhere else. A plan is a page in `docs/`, a change is a pull request, and a pull request
is looked at in the preview that Vercel builds for it. Nothing is kept in a chat, a document elsewhere, or a page on another
service.

## One piece of work, one branch, one worktree

A worktree is a second folder for the same repository with another branch checked out, so that two pieces of work never
stand in each other's way.

```sh
git fetch origin
git worktree add ../hkp-earth -b earth-ice-ages origin/HEAD
cd ../hkp-earth
npm ci
```

When its pull request has been merged:

```sh
git worktree remove ../hkp-earth
git branch -d earth-ice-ages
```

- A branch does one thing, and its name says what: `earth-ice-ages`, `fix-pinch-on-ipad`.
- It starts from the newest default branch. If that moves on, merge it in.
- Nobody pushes to the default branch. It is what the live site is built from.

## Before opening a pull request

```sh
npm run check      # style, types, tests and the rules of the space
npm run build      # what Vercel will do
```

Then look at what changed, on a phone's width and a desk's, on paper and on the blackboard. `npm run dev` serves the site
and `npm run workbench` serves the workbench.

## The pull request

- It says what a reader will see that they did not see before, or that they will see nothing new.
- It links the preview, at the page that changed.
- It has a picture if something looks different: before and after, side by side.
- It is small enough to be read in one sitting. The order that works is the engine first, then the asset, then the page.
- GitHub runs the same checks, and Vercel builds the preview. Both have to be green.

One person reads it and merges it. Merging puts it on the live site within a minute or two.

## Who changes what

Two people, or two agents, should not be in one folder at once. Folders are made so that they need not be: an asset is a
folder, an idea is a folder, a field is a file. A change to `packages/engine` touches everybody, so it goes in by itself and
soon.

## What does not go in

The repository is public. Private messages, keys, a path on somebody's own machine, and work that belongs to somebody else
stay out. Data goes in only with a licence that allows it, and its source goes in the list in
`packages/assets/src/sources.ts` in the same pull request.
