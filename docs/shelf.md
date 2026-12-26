# The shelf

On 26 December 2026 the plan became one real universe of records, to be built from the ground up. Eight pieces of work on the
earlier design were stopped that day. Their files are not in the repository any more, so that nobody builds on them by
accident. Their commits are in its history, so nothing is lost.

To read a file from one of them: `git show 80cc3c1:packages/engine/src/geo/globe.ts`. To take a folder:
`git checkout 80cc3c1 -- packages/engine/src/geo`. To run one: `git worktree add ../shelf 80cc3c1`, then `npm ci` in there.

All of them start from commit `d1aa200`. The tests are those of `npm run check`, run on 26 December 2026.

| Commit | What it is | How far it got | Worth taking |
| --- | --- | --- | --- |
| `2a452e8` | The live site built from source, with one file for each idea and each plate | Finished. 137 tests pass. Its build is the same as the live site, byte for byte, until the new name goes in | `content/` and `packages/knowledge`, when the lessons are carried over |
| `80cc3c1` | An Earth in the flat drawing, from a disc of dust to cities and lights, and the Moon | Stopped half way. 135 tests pass | `packages/engine/src/geo`: turning plates, clipping outlines at the edge of a globe, unrolling it into a map |
| `5f630ac` | A drop of water that opens down to its quarks, a double pendulum, a tangent vector | Stopped half way. 158 tests pass | The facts and sizes of the drop. The pendulum and the tangent vector, for lessons |
| `5820bfb`, `fd25f7e`, `4cca973` | 46 older drawings as parts of a library, with their dates and sources looked up | Finished. 115, 115 and 121 tests pass | The `facts.ts` of each. The flat drawings are replaced by solid ones |
| `8e4b122` | The workbench, a page for looking at one asset | Stopped near the end. 83 tests pass | The way it says dates and lengths in words |
| `41404f8` | Tests of the engine in a real browser, and a measure of how long a picture takes | Stopped in the middle of a change. 120 of 121 tests pass | `packages/engine/test/browser` and `npm run bench`. The commit before it, `2ab02c2`, is the last whole one |

When this branch is merged, merge it with a merge commit. A squash would drop these commits.
