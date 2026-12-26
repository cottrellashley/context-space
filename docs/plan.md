# Plan

This is the build order for the vision in [vision.md](vision.md), with the decisions behind it.

## Build order

Stages can overlap where they do not depend on each other. No dates are set.

1. **Lay the foundation and finish the rename.** The repository gets a clear structure for the engine, the assets, the content and the site, and the existing site moves into it unchanged. The site and repository take the name The Human Knowledge Project. The repository becomes `human-knowledge-project`, because repository names cannot contain spaces.
   - Done when the site is built from source in the repository and visitors see only the new name.
2. **Build the engine, proved on one Earth.** It brings the asset library, the zoom, and the clock that slows down.
   - Done when the Earth changes without a jump from its formation to today, and the manifolds lesson uses the same Earth.
3. **Restore the field, make room, and place Mathematical Physics.** The field returns to the plates and the main page squares, and everything else gets smaller. The engine draws the field.
   - Done when the field runs unbroken through every change of frame and still moves smoothly on an ordinary phone.
4. **Connect the three levels.** Plates open on their map, geometry first. The mini-map stays in view. Tangent vectors becomes the first lesson in the new pattern, approved before any other lesson changes. Then comes committing.
   - Done when a new person on a phone gets from home to a lesson in three touches and back up in two.
5. **Give time its shape.** The pile of ages becomes the S-curve. This stands alone, so it can move earlier.
   - Done when a newcomer can say that the universe grew, and every age can still be read and touched on a phone.
6. **Build the history map.** It needs the Earth and the clock.
   - Done when a person can scroll from the first cities to today and see Rome come and go in both views.
7. **Show what it all stands on.** It needs the zoom.
   - Done when someone can go round the loop in either direction without seeing the join, and can say what the question is.

**Lessons grow alongside all of this**, because 114 plates have none. The first new plate suggested is mathematical logic and set theory, as the ground under mathematics. The first expedition suggested is waves, running from Mathematical Physics into Music.

## Choices made where ideas pulled apart

| Topic | The two ideas | What this plan does, and why |
| --- | --- | --- |
| Number of levels | Five levels, or three | Three. It matches home, plates and lessons, which exist already, and it keeps things simple. |
| First lesson | A vibrating string, or tangent vectors | Tangent vectors. It is already written, so it tests the new pattern soonest. Waves becomes the first expedition. |
| What gets built first | The visual changes, or the engine | The engine. The field, the Earth and the lessons all run on it, so building it first avoids doing that work twice. |
| Where mathematics sits | At the bottom under Physics, or inside the mind | Both. Mathematical Physics sits at the bottom of Physics, and the whole of mathematics lies inside the mind. |
| Which game engine | An existing engine, or one of our own | Our own. The site already has about fifty drawings that change with time, and it keeps the hand-inked look. It is written in TypeScript and built with Vite, with no libraries at run time. |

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

- The three axes and the pile of ages are settled.
- Everything must be readable at a glance, on a phone first.
- The drawing style stays an engraver's: ink, hatching and one flat wash. There are no glossy shaded spheres, and the Space is never laid out as circles or hills.
- Nothing that teaches is made up. It comes from the sources and says which.
- A plate is a subject people can study, not a claim about the world.
- Saved progress, and every address that ever worked, keeps working.
