# Plan

This is the build order for the vision in [vision.md](vision.md), with the decisions behind it. The requirements it has to meet are in [laws.md](laws.md).

## Build order

The first two stages settle what is wanted, using previews that will be thrown away. Everything from stage 3 onward is built from the ground up. No dates are set.

1. **React to working models.** Quick previews show one idea at a time to react to. Small experiments answer the hard technical questions: one mapping for the space and the field, physics beside a clock that can be scrubbed, switching the subject, drawn 3D on a phone, one journey from the map into an open world, and one crossing into the world of the mind.
   - Done when every conflict in the laws has been tried in a working model.
2. **Agree the laws.** Each reaction is written down as a law that can be tested.
   - Done when no conflict is open and the owner has agreed to the laws. The rebuild does not start before that.
3. **Build the engine core from scratch.** It has the world state, the clock, the mapping of space, the field, 3D rendering, phases, physics and choreography. It serves the map, the open world and the world of the mind. Only code and data that proved themselves are carried over.
   - Done when two stories run at once in one world with a live switch between them, using one simple asset from each region, and it runs smoothly on a real phone.
4. **Build one finished asset for each region.** A planet, a cell, an animal, a brain, a city and a mathematical object, all to the same standard.
   - Done when none of them looks like it had less attention than the others.
5. **Build the first story from end to end.** It runs from the galaxy to the Solar System, the Earth, life and the map of history. The other stories stay alive around it.
   - Done when the whole story plays in both directions, each thing is born from the one before, and every date has a source.
6. **Open the first place in the open world.** "Take me there" leads from the map to the Solar System and down to the Earth, through time and scale.
   - Done when a person can travel there and back without a cut, wander off the path, and find the map showing where and when they are.
7. **Fill the Earth, one place and moment at a time.** Each brings the detail it needs, such as chemistry, life, climate or history.
   - Done when the first few places are finished and joined, and adding another needs no change to the engine. After that it keeps growing.
8. **Open the world of the mind.** The first crossing goes through one sense, such as from a vibrating string through the ear into music and mathematics.
   - Done when a person can cross and come back, always knows which world they are in, and can say what changed on the way.
9. **Build the other stories**, and the moments where they meet.
   - Done when every story in the first set can be followed from beginning to end.
10. **Bring in the plates and lessons.** Plates open on their map and the mini-map stays in view. Tangent vectors becomes the first lesson in the new pattern, approved before any other lesson changes. Newton's laws follows, as the first lesson whose simulation is shared with the open world. Then comes committing to a path. Saved progress and old addresses carry over.
    - Done when a new person on a phone gets from home to a lesson in three touches and back up in two.
11. **Show what it all stands on.** Zooming out past everything reaches the loop of matter, mathematics and mind.
    - Done when someone can go round the loop in either direction without seeing the join, and can say what the question is.

**The rename** to The Human Knowledge Project can happen at any point before the rebuilt site goes live. The repository becomes `human-knowledge-project`, because repository names cannot contain spaces.

**Lessons keep growing alongside**, because 114 plates have none. The first new plate suggested is mathematical logic and set theory, as the ground under mathematics. The first expedition suggested is waves, running from Mathematical Physics into Music.

## Choices made where ideas pulled apart

| Topic | The two ideas | What this plan does, and why |
| --- | --- | --- |
| Number of levels | Five levels, or three | Three. It matches home, plates and lessons, which exist already, and it keeps things simple. |
| First lesson | A vibrating string, or tangent vectors | Tangent vectors. It is already written, so it tests the new pattern soonest. Waves becomes the first expedition. |
| What gets built first | The visual changes, or the engine | Neither. Working models and agreed laws come first, then the engine from scratch. The field, the assets and the stories all run on it. |
| Where mathematics sits | At the bottom under Physics, or inside the mind | Both. Mathematical Physics sits at the bottom of Physics, and the whole of mathematics lies inside the mind. |
| Which game engine | An existing engine, or one of our own | Our own. The space, the field and the assets have to share one state and one mapping. It is written in TypeScript and built with Vite, with no libraries at run time. |

## Settled decisions

- Scrolling moves through time, and zooming moves closer or further away. Zooming all the way out reaches the question of what it all stands on.
- The repository is the only home for plans, code and assets. Each piece of work has its own git worktree and branch, arrives as a pull request, and is reviewed on its Vercel preview.
- The Vercel site is the real copy of the site.

## Open decisions

| Decision | Recommendation |
| --- | --- |
| Who is it for first? | Curious adults and older teenagers. The full text in each lesson serves people who know more. |
| Do people need an account? | Not at first. Progress is saved on the person's own device. |
| Which licence covers the code and text? | Choose before inviting contributors. None has been chosen yet. |

## Rules that hold throughout

- The three axes are settled: scale, complexity and time. Whether the pile of ages stays is open, in conflict C2 of the laws.
- Everything must be readable at a glance, on a phone first.
- The world keeps a drawn look, now in three dimensions. How it is lit is open, in conflict C1 of the laws. The Space is never laid out as circles or hills.
- Nothing that teaches is made up. It comes from the sources and says which.
- A plate is a subject people can study, not a claim about the world.
- Saved progress, and every address that ever worked, keeps working.
