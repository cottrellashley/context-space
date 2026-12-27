# The core

One object, `Universe`, holds everything that decides what a reader sees. Pictures, pages and the mini-map read it and ask it for changes, and keep no state of their own. What the settings mean, and the rule for what can be seen, is in [docs/universe.md](../../docs/universe.md).

## Two worlds

The top of the state is the view of the universe, and `mind` is the view of the mind. Both have `object`, `across`, `year`, `at`, `track` and `running`. They share `picked`, `lens`, `page` and `shown`, which is `universe`, `mind` or `both`.

```ts
universe.go({ across: 3e6 }); // only the universe moves
universe.go({ mind: { year: 1905 } }); // only the mind moves
universe.visit('kite-experiment'); // both go to it, each to where it is there
universe.go({ shown: 'both' });
```

| Ask | When |
| --- | --- |
| `visit(id, goal?)` | A reader chooses something, wherever they do it. It becomes `picked`, or the object if it is one that can be held |
| `pick(id)` | They touch what is in the picture already, and nothing should move. `pick(null)` lets go |
| `go(goal)` | Anything else about the view. `null` lets go of a setting |
| `follow(link)` | A link in a page was touched. `address` is this very view as a link |

## For whoever draws a world

The universe itself has these on `universe`, and the mind on `universe.mind`.

- `carry(to => …)` takes over the journeys. It gets what of `object`, `across`, `year` and `at` should be different, and how to go there is up to you. Without it the view is there at once. Be there at once if your world is not on the page.
- `moved(view, sight?, going?)` is called in every frame and says where the eye is. `going` is true for as long as a journey lasts.
- `seen` is what can be seen now, with what matters most first. Each has its `strength` from 0 to 1, where it is, and whether it can be touched.
- `change` and `stretch` give the speed of time in this view.

The mind has a map, which goes from -1 to 1 across and down. Somebody has to lay it out:

```ts
universe.mind.places((id) => ({ object: 'physics', at: [-0.4, 0.1], across: 0.25 }));
```

It is asked once about every asset that people have written, and gives nothing for what has no place there. `across` is the view in which the thing is seen best, and `wide`, which can be left out, the widest one in which it still shows. With a `wide` of 0 it leads to that place and is never on the map itself.

## For whoever offers something to choose

| Ask | Answer |
| --- | --- |
| `kinds('planet', year)` | All planets that exist at that date, with those most worth choosing first. A type is any tag, or a list of them |
| `kinds('battle', year, { within: 20 })` | With those that are no more than 20 years away |
| `nearest('battle', year)` | The nearest date at which there is one |
| `since('ship')` | Since when there have been any, whether or not one that old is here |

They are quick enough to be asked in every frame.

## Adding something

`universe.add(shelf)` puts in a set of assets. `recordShelf` makes one of the records, `chosenShelf` of the few things in space that can be held, and `atlasShelf` of an atlas with any number of marks. There is nothing else to tell anybody.
