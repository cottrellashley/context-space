# The laws of the world

These are the requirements for The Human Knowledge Project, written so that each one can be tested. They come from reactions to working previews. When they are complete and agreed, the engine and everything on it is rebuilt from the ground up to obey them.

This is a living document. [vision.md](vision.md) says what the platform is for and [plan.md](plan.md) says what is built when. Where either differs from this page, this page is newer.

## How to read it

| Status | What it means |
| --- | --- |
| **Settled** | The project's owner asked for it or agreed to it. How it is achieved may still be open. |
| **Exploring** | Our own proposal, or something no preview has shown to work yet. It can change. |
| **Conflict** | It pulls against another law. The number points to [Conflicts](#conflicts). |

Every law has a number that never changes and is never used again. A law that is dropped moves to [Tried and dropped](#tried-and-dropped).

In these laws, an **asset** is one thing or idea in the world, such as the Earth or a tangent vector. The **subject** is the asset that has the reader's attention now. A **story** is an ordered track of subjects through the world. The **field** is the flow of fine lines that fills the space.

The project has three connected spaces. The **map** is the view with the field, where things are placed by scale and complexity. The **open world** is the simulated universe that the map leads into, where things are where they really are. The **world of the mind** is a second simulated world, for what minds make. Laws that do not name one of these hold for all of them. The laws of the field are about the map.

## The laws that matter most

1. There is one world, and everything in it is alive at once. (W1, W2)
2. The world knows the state of everything in it and what the reader is doing. (W3, W4)
3. A story chooses what gets attention. It never decides what exists. (S1, S2)
4. The field belongs to the space, so its lines travel with the things in it. (F5)
5. When something opens, space itself stretches around it. (F4)
6. Connections are the way the field flows, not lines drawn between pairs. (F2)
7. Assets are real three-dimensional things with physics of their own. (A1, A3)
8. How they travel through the world is choreographed. (A4)
9. Each new thing is born out of something that is already there. (S5)
10. The world on the front page is the map to an open world that can be travelled. (O1, O3)
11. The Earth is where the open world is richest. (O6)
12. The mind has a world of its own, and the senses are the way between the two. (M1, M2)
13. Every lesson has something real to experiment with. (L1)
14. Every part has the same care, and feels made by the same hand. (Q1, Q2)

## The world

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| W1 | There is one world. The things, the field, the camera, time and sound are parts of it and read the same state. | Move, grow or change one asset. The field, its neighbours and its name all answer in the same frame, with no code written for that asset. | Settled, C15 |
| W2 | Everything that exists at the current moment is alive, whether or not anyone is looking at it. | Pick any asset that is not the subject and watch it for ten seconds. It moves or changes in a way that is true to it. | Settled, C4 |
| W3 | The world keeps the time, region, scale, complexity, phase and importance of every asset. | At any moment, the world can list all six for every asset. | Settled |
| W4 | The world knows what the reader is doing: pointer, touch, scroll, zoom, selection and the state of the page. Any asset can respond to it. | Each input changes something in the world state, and an asset can be shown reacting to it. | Settled |
| W5 | Every asset has a place given by its scale and its complexity, and lives in a region. | Two assets with a known order in scale or complexity always appear in that order when nothing is open. | Settled, C6 |
| W6 | The same state gives the same picture, apart from what the reader has set moving. | Leave a moment and come back to it from either side. The two pictures match. | Exploring, C5 |
| W7 | Everything is drawn by one renderer, on one clock, through one mapping. No asset gets special treatment. | No asset has a renderer or clock of its own. Any asset can be swapped for another of its kind with no change to the engine. | Exploring |
| W8 | Everything that exists stays on the map, clear of the words, at every size of screen. | At 320, 390, 768 and 1360 pixels wide, no asset is lost off the edge or runs under text, whichever story is chosen. | Exploring, C4 |

## Space and the field

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| F1 | One field runs behind everything. It is a home for the assets and stays subtle. | Look at the page for one second. You notice the assets first. All text can be read over the field without effort. | Settled |
| F2 | The direction and density of the flow come from the real connections between concepts. No line belongs to a single pair. | Remove a group of connections from the data. The flow between those concepts gets visibly thinner. | Settled |
| F3 | The field knows which region it is in and what stands in it: where each asset is, and what it is like. It reacts as they change. | Give an asset more mass, spin or activity. The field near it changes, and differently for each. | Settled |
| F4 | When an asset opens, the space around it stretches like a change of coordinates. The lines there spread out and thin, and the rest of space makes room. | Compare the line spacing at the asset with its size. Both have grown by the same factor. | Settled |
| F5 | The lines belong to the space and not to the screen. When an asset moves to the centre and grows, the lines around it travel with it and spread apart in one smooth morph. | Mark one line beside an asset in a corner, then open it. The line stays on the same side of the asset throughout. Nothing slides past it, pops or is redrawn. | Settled |
| F6 | The reader can always tell how far they have zoomed in, compared with the rest of space. | Show someone a still of an opened asset. From the field alone they can say that it has been magnified. | Settled |
| F7 | Regions such as matter, life and mind are colour phases of one field. They melt into each other without borders. | No edge can be found where one region ends. Someone new can still point to where life is. | Settled, C16 |
| F8 | One mapping of the whole space moves the assets, the names and the field together. It never folds. | Every asset, name and line gets its position from the same function. No two places in space ever land on the same point. | Exploring |
| F9 | Going deep brings in finer lines gradually between the ones already there. | Zoom in steadily. The page never empties of lines, and no line appears in a single frame. | Exploring |
| F10 | Nothing in the field is decoration. If it bends, something bends it. | For any bend, the world state can name the cause. | Exploring |

## Time

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| T1 | Scrolling moves through time, and zooming moves through depth. | Each does only its own job, on a phone and on a desk. | Settled |
| T2 | One date holds for the whole world. | Stop anywhere. Every asset on the screen is in its true state for the date shown. | Settled |
| T3 | Scrolling never freezes the world, and every scale tells its own part of the moment. | Scroll through the making of the Earth. At least one asset at a very different scale changes for a real reason. | Settled |
| T4 | Change is continuous in both directions. | Scroll slowly forward and back through any change. No frame jumps. | Settled |
| T5 | Things change at the pace they really did, for the scale of time being shown. | Compare any asset at five dates with its sources. | Settled |
| T6 | Time runs at a speed that suits the subject. It slows for a collision told in hours and for a civilisation told in centuries. | Every phase of a story lasts long enough on the screen to be seen. | Exploring, C3 |

## Assets

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| A1 | An asset is a real three-dimensional thing. It has form, depth and dimensions, and it can be seen from more than one side. | Move the camera around it. It has another side, and it hides what is behind it. | Settled, C1 |
| A2 | Every asset has researched phases. The date decides which phase it is in. | For any date, the asset gives its phase and a source for it. | Settled |
| A3 | An asset has its own simulated physics where that is possible. Where it is not, its behaviour is prescribed from the state of the world. | Disturb an asset that has physics. What follows obeys its law. Every other asset lists the state it reacts to. | Settled |
| A4 | How assets travel through the space on a scroll, click or zoom is choreographed. | The same action from the same state gives the same movement. | Settled |
| A5 | An asset keeps its own motion while it is being carried. | Open a spinning planet. It never stops, restarts or changes speed because of the move. | Exploring, C5 |
| A6 | An asset is alive at rest. | Touch nothing for ten seconds. It still moves as the real thing would. | Settled |
| A7 | Every asset knows what matters most about it, and keeps that when it is small. | Shrink it until it is tiny. It can still be recognised, and still shows what it is doing. | Settled |
| A8 | No asset depends on being the subject, and any asset can become it. | Choose every asset in turn, at a random date. Each one opens properly. | Settled |
| A9 | Every kind of asset gets the same level of care. Cells, animals, brains, cities and mathematical objects match the planets. | Put one asset from each region side by side. None looks like it had less attention. | Settled |
| A10 | Every fact has a source, or is marked as a guess. | A script lists the source of every date, size and phase. | Settled |

## Stories

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| S1 | The reader can choose between several stories in the same world. | At least two can be followed from beginning to end. | Settled |
| S2 | Changing the story changes what is large and central. All the other stories keep playing, smaller, in their own regions. | Switch story in the middle of an event. The old subject shrinks to its place and carries on from the same state. | Settled |
| S3 | The switch happens live, in one movement. | There is no loading, cut or fade. | Settled |
| S4 | A story is data: subjects, dates and words. Adding one needs no new engine code. | Add a story by adding a file. | Exploring |
| S5 | Each new thing grows out of something already on the page, and then settles at its own scale and complexity. | Pause at any birth. You can point to what it is coming from. | Settled |
| S6 | A birth is a moment of drama. It arrives with force, and it still belongs to what was there. | People watching for the first time notice it without being told, and nobody describes it as a pop-up. | Settled |
| S7 | Where two stories meet, both show it. When life puts oxygen in the air, the Earth changes. | For each listed meeting, both assets visibly respond at the same date. | Exploring |
| S8 | Evidence wins over a neater story. | Every order of events matches the dated sources. The Moon's collision comes before the late impacts. | Exploring |
| S9 | All stories share one beginning, and part where the things themselves parted. A reader can also follow a single thing. | Before the first cell, the life story and the civilisation story show the same subjects. | Exploring |

The first story runs from the galaxy to the Solar System, the Earth, the Moon, life, the moving continents, the first farmers and then the map of history.

The proposed set of five, still being explored:

| Story | Its subjects in order |
| --- | --- |
| Cosmos | Atom, galaxy, Solar System, Earth |
| Life | The same as cosmos, then DNA, the cell and our own line of animals up to people |
| Civilisation | The same as life up to people, then the city |
| Mind | The same as life up to the first brains, then the brain |
| Mathematics | The same as mind up to the first writing, then a mathematical solid |

## The open world

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| O1 | There is an open world behind the map: a simulated universe that a person can move about in. The map is how they find their way around it. | Every place in the open world can be reached from the map. | Settled |
| O2 | The map keeps working as it does now. It is a full experience of its own and not only a menu. | Someone who never leaves the map can still follow every story. | Settled |
| O3 | Opening an asset on the map offers "Take me there". | Choose any asset that has a place in the universe. One more action starts the journey to it. | Settled, C12 |
| O4 | The journey moves smoothly through both time and scale until it arrives. | Travel from today's galaxy to the young Earth. The date and the scale both change smoothly all the way. | Settled |
| O5 | Time and scale can be travelled in the open world as well as space. | From one place, a person can go to an earlier date, and to something larger or smaller. | Settled |
| O6 | The Earth is the dense centre. Chemistry, life, climate and history all happen there, in far more detail than anywhere else. | Pick ten random dates in the Earth's life. Each has something worth going to see. | Settled, C11 |
| O7 | The simulation is flexible. Each place adds the kinds of detail it needs and leaves out the rest. | Add chemistry to one place without changing any other. | Settled |
| O8 | A person can wander freely and is not kept on a path. | Leave a journey halfway and go somewhere else. | Settled |
| O9 | The map and the open world share one state. | Change the date in one and look at the other. Both show the same moment, and the same asset in the same phase. | Exploring |
| O10 | Full simulation runs only near the person. Everything further away runs in a simpler form that agrees with it. | Walk away from a place and come back. It is in the state it should be in by then. | Exploring, C5 |
| O11 | Things have their true sizes and distances in the open world. | Compare any two with their sources. | Exploring, C10 |
| O12 | The map stays in reach in the open world and shows where and when the person is. | Stop anywhere. The place, date and scale can all be read, and the map is one action away. | Exploring |
| O13 | The hand-over between the map and the open world has no cut and no loading screen, and a thing looks the same on both sides of it. | Film the hand-over. No single frame shows a different thing or an empty screen. | Exploring |

Universe Simulator shows what is possible in a browser. It is inspiration for the approach. Nothing is copied from it, and nothing is reused without checking its licence.

## The world of the mind

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| M1 | The mind has a simulated world of its own, separate from the physical one. Mathematics, philosophy, art and everything else that minds make are found there. | A person can be in one world or the other, and always knows which. | Settled |
| M2 | The senses are the boundary between the two worlds: eyes, ears, touch and the rest, and the mind that joins them. | Every way across goes through a sense or a mind. | Settled, C13 |
| M3 | Each sense leads to its own part of the world of the mind. | Cross through the ear and you arrive somewhere different than through the eye. | Exploring |
| M4 | The world of the mind has laws of its own. Nearness means that ideas are related, and things follow from each other by reason and not by force. | Put two ideas side by side. The world can say why they are near. | Exploring |
| M5 | It runs on the same engine and is made by the same hand, and still feels like another place. | Someone new can tell from a still which world it shows, and says that both belong to one work. | Exploring |
| M6 | What crosses the boundary is changed by crossing, and can be followed. A vibrating string becomes a note, and then harmony. | Follow one thing across and back. It is recognisably the same thing on both sides, and the person can say what was lost, changed and added on the way. | Exploring |
| M7 | The map leads to both worlds. "Take me there" goes to whichever one the asset belongs to. | Choose a planet and then a theorem. Each journey ends in the right world. | Exploring, C12 |
| M8 | The two worlds are a way to explore. They are not a claim that mind and matter are truly separate. | Nothing on the site says that they are. | Exploring, C14 |
| M9 | Nothing stays in the mind unless something holds it: a sense, attention, memory or a reason. | Look away from an imagined picture and it fades. Look away from a finished proof and it still stands. | Exploring, C18 |
| M10 | Attention is limited. Holding one thing lets another go. | Keep taking hold of new things. The first ones begin to fade, and the person can see why. | Exploring |
| M11 | Two readings of the same thing push each other out. | The same stars can be seen as a hunter or as a canoe, and never as both at once. | Exploring |
| M12 | While a sense is open, it corrects what the mind imagines. | Close the eye and a star can be moved. Open it and the star goes back. | Exploring |
| M13 | No idea passes straight from one mind to another. It goes out through a hand or a voice, crosses the physical world and comes in through a sense. | Follow an idea between two people. Part of its way is ink, sound or something else physical. | Exploring |

M9 to M13 come from the first model of a crossing, from a star through the eye. The thinking behind them is in `mind.md`, which is in a separate pull request. The owner has not reacted to them yet, and only sight has been modelled, so M3 is untested.

## The game

The project is starting to become a game. What kind of game is open, and the questions are [listed below](#about-the-game). One rule is proposed now, so that the answers do not pull it away from its purpose.

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| G1 | What a person gains in the game is understanding. Nothing can be won without it, and nothing rewards only turning up. | For each reward, name what the person now understands that they did not before. | Exploring, C17 |

## Lessons

A lesson is a ground-level page that teaches one idea, such as Newton's laws within classical mechanics.

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| L1 | A lesson has a hands-on simulation of the idea it teaches, inside the page. | On the page about forces, a person can push something and see how it moves. | Settled |
| L2 | The simulations are our own, built on the same engine and with the same look as the rest. | A simulation from a lesson and an asset from the map look like one family. | Exploring |
| L3 | A simulation obeys the real law it teaches. | Change one quantity. The result matches the formula on the page. | Exploring |
| L4 | The person tries something first, and the explanation follows. | The first thing to do is on the first screen of the page. | Exploring |
| L5 | The text and the simulation act on each other. | A step in the text can set up the simulation, and can tell when the person has reached the answer. | Exploring |
| L6 | One simulation can serve both a lesson and the open world. | The same rule runs in both, from one place in the code. Correcting it once corrects both. | Exploring |
| L7 | What a lesson teaches comes from its sources. | Every statement can be traced to a listed source. | Settled |

PhET is the example for how good a simulation inside a lesson can be: one idea, a few controls, and an answer at once.

**How one simulation serves two places.** A simulation has three parts, and only the first is shared as it is.

| Part | In a lesson | In the open world |
| --- | --- | --- |
| The rule, such as force, mass and motion | The same | The same |
| The setting | A clean space with one or two objects, and friction switched on or off | A real place, such as a rock falling on the young Moon, with everything else acting too |
| The controls | Sliders and numbers for the quantities being taught | Hands only. The person throws, pushes or lets go |

So a lesson can end by taking the person to where the idea is at work in the open world, and a place in the open world can open the lesson that explains it.

## Interaction

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| I1 | Everything the reader does gets an answer from the world. | Try a pointer, touch, hold, scroll, zoom and drag. Each has a visible answer from both an asset and the field. | Settled |
| I2 | Any asset can be opened with a click or a tap. | Every asset on the screen responds, at any size. | Settled |
| I3 | The reader can set something going, and real physics takes it from there. | Throw a rock near a planet. It orbits, escapes or crashes. | Exploring |
| I4 | A person always knows where they are and how to get back. | Someone new, dropped anywhere in the world, gets home without help. | Settled |
| I5 | A person who asks their device for less motion still gets the whole story. | With reduced motion on, every phase can be reached as a still picture. | Exploring |
| I6 | Everything that can be touched is easy to touch, however small it is drawn. | Every target is at least 44 pixels across on a phone. | Exploring |

## Quality

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| Q1 | It is one work. Assets, field, motion, light, colour and sound share one theme and one energy. | Show a still from each part to someone new. They say that all of them come from the same place. | Settled |
| Q2 | It is built with the care of a major game, as if every part had its own team. | Each part is reviewed by itself, against this page, before it is shown. | Settled |
| Q3 | It is visually stunning. It is not enough that it works. | The owner's reaction decides. | Settled |
| Q4 | Nothing is added as a separate feature. Each addition works through the world, the field and the assets. | Remove the addition. Something else in the world feels poorer. | Settled |
| Q5 | It runs smoothly on a phone. | Measure it on a real iPhone. The target is 60 frames a second, and never below 30. **Nothing has been measured on a phone yet.** | Exploring |
| Q6 | Sound follows the same clock, camera and state as everything else. | Scrub backward and the sound follows. It is silent until asked for. | Exploring |

## Conflicts

Each of these needs a decision or a working model before the rebuild.

| No. | What pulls apart | Recommendation |
| --- | --- | --- |
| C1 | The look is drawn, like an engraving, and that look was approved in the planets scene. But assets must also be real three-dimensional things, and stunning. An earlier rule also forbade shaded spheres. | Drop the old rule. Keep the drawn line and light it in true 3D, then judge it on a cell, a brain and a city, not only on planets. |
| C2 | The front page's pile of ages was agreed as settled, and it was to take the S-curve of the expanding universe. A first version of that curve, as a slider, was rejected. The living world may leave no room for a pile. | Let the shape of time be the shape of the space itself. Show it in a preview before deciding whether the pile stays. |
| C3 | There is one date for the whole world. But the stories of mind and civilisation fit in the last sliver of time. | Keep one date. Let the subject set how fast it runs. |
| C4 | Everything is alive at once. But the page must be readable at a glance, on a phone first. | Only the subject has full detail and words. The rest keep to their simplest true movement. Test how many a phone can hold. |
| C5 | Simulated physics depends on what happened before. But the reader can scroll to any moment, from either side. | The date decides the phase and the main motion. Simulation adds life on top, and anything the reader threw in is let go when they leave that moment. |
| C6 | Place comes from scale and complexity. But mathematical ideas have no size. Mathematical Physics belongs at the bottom of Physics, while mathematics as a whole belongs to the mind. | Give mathematics its home in the world of the mind, where place comes from how ideas are related. On the map, let Mathematical Physics be where that world shows through at the foot of physics. |
| C7 | A chosen path was to be lit in yellow. But yellow connection lines on the field were rejected as ugly and disconnected. | Let the field itself carry the path, by gathering and brightening along it. Keep yellow for words, if anywhere. |
| C8 | Everything is to be rebuilt from the ground up. But saved progress, and every address that ever worked, was to keep working. | Rebuild the world and the engine. Carry over the lessons, the 116 plates, the researched data, the saved progress and the addresses. |
| C9 | The map has a drawn look. A simulated universe usually looks realistic. But everything must feel made by one hand. | Carry the drawn line and its light into the open world. Try one place both ways before deciding. |
| C10 | True sizes and distances are honest. But space is almost all empty, so true journeys are long and most things are too small to see. | Keep the true numbers. Change the speed of travel and not the distances. Say so wherever something is enlarged. |
| C11 | An Earth that is alive at every date and scale is a vast amount to simulate. But it must be finished to a very high standard, and run on a phone. | Build a few places on the Earth completely, and join them. Let the rest follow the researched data in a simpler form. |
| C12 | "Take me there" should work for any asset. But a mathematical idea has no place or date in the physical universe. | The world of the mind answers this. Take the person there, and offer a second journey to where the idea can be seen at work. |
| C13 | The senses are the boundary between the worlds. But mathematics also describes the physical world directly, at the bottom of physics, where nobody is sensing anything. | Keep the senses as the only way for a person to cross. Show the link between mathematics and physics as something seen from both sides, like a window and not a door. The first model suggests how: a mind asks how far away a star is, and measuring gives the real distance. |
| C14 | Two separate worlds suggest that mind and matter are different things. But the platform was to leave that open: matter lies inside mathematics, mathematics inside a mind, and the mind inside matter again. | Keep both. The boundary is how the worlds are travelled. Going far enough into either world leads round to the other, so the loop stays true. |
| C15 | There is one world, with one state (W1). But the mind is now a separate world. | One engine and one state hold both worlds. Each has its own laws of space and time. |
| C16 | On the map, mind is a colour phase that melts into life and matter with no border (F7). But the two worlds have a boundary. | Let the map keep melting, because it shows how things are related. The boundary is met only when travelling. |
| C17 | Games keep people coming back with rewards. But rewards for habit were ruled out, because curiosity is meant to be the reward. | Let the world itself be the reward: new places, new things to do, and seeing how two things connect. |
| C18 | Everything that exists is alive whether or not anyone is looking (W2). But in the mind, what is not held fades (M9). | Keep both, as the difference a person can feel between the worlds. The physical world carries on without them, and the mind needs them. |

## Open questions

1. **How do plates and lessons fit into the living world?** Opening an asset could lead straight into its plate and lesson, they could stay as pages of their own, or they could be found at places in the open world.
2. **Which stories come first?** Five are proposed above. The first release may need only two or three.
3. **What happens to the date when the reader switches to a story that has not begun yet?** If all stories share one beginning (S9), the reader could simply stay where they are until the stories part.
4. **What does the reader see first?** It could be today with everything alive, or the beginning of time.
5. **What colour is each region?** History is violet. The others are still being tried.
6. **How strong should the field be?** A quiet version is in the current preview, and its strength has not been judged.
7. **How does zooming out past everything work here?** It should reach the question of what it all stands on.
8. **Is sound in the first release?**
9. **How does a person move in the open world?** Scroll and zoom work for time and depth on the map. Flying, turning and walking need controls too, on a phone as well as a desk.
10. **How close can a person get?** It could stop at a view from the air, or go down to standing on the ground and into a cell.
11. **Which journey is built first?** The working choice, for the first model only, is from the Solar System down to the early Earth, because it tests time, scale and detail together. The owner has not decided this yet.
12. **What is simulated live, and what follows prepared data?**
13. **Can any existing open simulation be built on?** That depends on its licence and on whether it fits the laws.
14. **Should any of PhET's own simulations appear in lessons, at least until ours exist?** They would look different from everything else, which pulls against L2 and Q1. PhET's [licence page](https://phet.colorado.edu/mn/licensing/html) says that simulations published before 29 March 2026 can be used under CC BY 4.0, with credit and with the logo left visible. Newer ones have [other terms](https://phet.colorado.edu/en/terms-of-use), which have not been read yet.
15. **What does a lesson do when its idea is hard to simulate?** Some ideas in history, philosophy or pure mathematics have no physics to play with.
16. **What does the world of the mind look like?** It could be a landscape, a building, or something with no physical likeness at all.
17. **How does time work there?** An idea has a date when someone first had it, but it does not age. Scrolling through time could show when each idea was found.
18. **Whose mind is it?** It could be one person's, everyone's together, or the mind of the person playing.
19. **Where do history, money, language and cities belong?** They are made by minds and have effects in the physical world, so they may live on the boundary.
20. **Is crossing possible before there were eyes, or minds?** If not, the world of the mind opens at a certain date.

### About the game

21. **What does the player do from one minute to the next?** Exploring, experimenting, solving, building and collecting are all possible.
22. **Who is the player?** They could be an unseen observer, a traveller with a body and senses, or a mind.
23. **Is there a goal?** It could be open-ended, or lead towards something.
24. **Why does someone come back tomorrow?**
25. **What stays with the player?** Places found, ideas understood and paths travelled could all be kept.
26. **Can the player change anything, or only see it?**
27. **Can the player fail?**
28. **How do lessons and the game meet?** A lesson could give the player a new ability, such as a sense or a tool that opens more of the world.
29. **Is it played alone or with others?**
30. **What happens in the first five minutes?**

### From the first crossing

31. **Should the open world have no colour until somebody looks at it?** It is striking in the model of the crossing. It would also change much of what is already drawn.
32. **What does the mind still hold when a person comes back?** Forgetting is true to M9, and could be frustrating.
33. **Which sense is crossed next?** A plucked string through the ear would test whether each sense leads somewhere different (M3).

## Tried and dropped

These were shown and rejected. They are kept here so that nobody builds them again.

| What was tried | Why it was dropped | The law it led to |
| --- | --- | --- |
| A field of lines behind the old page, unrelated to what stood on it | It was hard on the eyes and had nothing to do with the concepts | F1, F2, F3 |
| Yellow lines from a chosen subject to the subjects it is linked to | They were ugly and looked separate from everything else | F2, C7 |
| The shape of the universe as a slider beside the page | It was static, and a feature added on the side | Q4, C2 |
| Each request built as its own separate feature | The parts were basic and did not belong together | W1, Q4 |
| A line from every thing to the thing it came from | There were too many lines, and they were messy without making anything clearer | F2 |
| Flat drawings of three-dimensional things | The mood was right, but it needed real depth | A1 |
| The field opening like a lens at one spot on the screen | The lines grew in place and did not travel with the asset | F5, F8 |
| One polished story, with planets better made than anything else | The planets had a renderer and clock of their own, inside a page that was otherwise flat and still. The world felt disconnected, and the reader was stuck with one story | A9, S1, S2, W7 |
| A map laid out as circles on hills | Nobody could tell what it meant | W5 |

## Keeping it in step

- After every preview, each reaction becomes a new law, a changed status or an entry in **Tried and dropped**.
- A law moves from **Exploring** to **Settled** only when the owner says so. A working experiment is evidence for it, not agreement.
- The rebuild starts when no conflict is left open and the owner has agreed to this page.

| Date | What changed |
| --- | --- |
| 26 December 2026 | First version, from the reactions to the first previews |
| 26 December 2026 | Added the open world, with the present world as its map. A model with one world, several stories and a live switch was well received, which supports S1, S2 and S3. Its builders report that it is the first to have W7, F5 and F8 together. They stay as they are until the owner has judged them |
| 26 December 2026 | Added the laws for lessons, with a simulation inside each one |
| 26 December 2026 | Added the world of the mind, with the senses as its boundary, and the questions that come with being a game |
| 26 December 2026 | Added M9 to M13, C18 and questions 31 to 33, from the first model of a crossing into the world of the mind. They wait for the owner's reaction |
