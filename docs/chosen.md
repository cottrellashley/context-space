# The things that can be chosen

A reader can choose 23 things in space. The view is held on the one they chose, and moving time shows its own history: what was there before it, how it formed, how it changed and what becomes of it. The rest of the universe is scenery.

| Type | In order of worth |
| --- | --- |
| The whole | The universe, the Milky Way, the Solar System |
| Stars | The Sun, a supergiant (Betelgeuse), a red dwarf (Proxima Centauri), a neutron star (the Crab pulsar), a white dwarf (Sirius B) |
| Black holes | One left by a star (Cygnus X-1), and the one in the middle of our galaxy (Sagittarius A*) |
| Planets | Earth, Mars, Venus, a world of another star (TRAPPIST-1 e), Jupiter, Saturn, a hot giant (51 Pegasi b), Mercury, Neptune, Uranus |
| Smaller | The Moon, Halley's Comet, Vesta |

A kind of star has no date of its own, so each kind is told through one real star, on the same line of time as everything else.

## Reading them

The data is `packages/chosen/src/data/things.json`, and `packages/chosen` reads it. It draws nothing.

| Call | What it gives |
| --- | --- |
| `thing(id)` | One thing. `things` has them all, in order of worth within each type |
| `amountAt(amount, ago)` | Its width, heat, light, mass or cloud at a date. Null means that it has none |
| `stageAt(thing, ago)` | The stage it is in: its words, how it looks and how long it deserves |
| `beforeAt(thing, ago)` | What to hold the view on before it exists, and how wide |

A thing that stands for its kind has `since`: when there were first such things. Betelgeuse is 8.5 million years old, but there have been supergiants for more than 13 billion years.

Dates are years before 2026, and the future is negative. Everything after today is a prediction, and none of it is marked as measured.

## Changing them

The evidence is in `tools/chosen/evidence`, with a source, a range and a note for each number. `tools/chosen/BRIEF.md` says how to write it. After a change, run `node tools/chosen/check.ts` and then `node tools/chosen/publish.ts`.

The swelling and shrinking of stars comes from a published set of formulas, run by `tools/chosen/tracks.py` and fitted to what is known of the real star.

## What is weakest

- When Betelgeuse will explode, and when Cygnus X-1 fell in, are not known. Both dates are ours, and the text says so.
- The first million years of any star, and the seed of Sagittarius A*, are guesses.
- The colours of worlds in the far past and future are inferred.
- Whether Venus had seas, how old the rings of Saturn are, and whether our galaxy will join Andromeda are still argued about. Each stage says where sources disagree.
