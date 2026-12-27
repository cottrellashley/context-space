# The laws of the world

These are the requirements for Omnia: an encyclopaedia of human knowledge with a game engine and a whole website in it. Each is written so that it can be tested. They come from reactions to working previews. Everything built up to 27 December 2026 is a proof of concept, and the whole repository is now being rebuilt from the ground up to obey them.

The eight things that everything here must serve are on one short page, [requirements.md](requirements.md).

This is a living document. [vision.md](vision.md) says what the platform is for and [plan.md](plan.md) says what is built when. Where either differs from this page, this page is newer.

## The system

**The universe is a block.** All of space and all of time are there at once, from the Big Bang onward. Nothing in it is waiting to happen, and nothing a visitor does changes it. At any date, the whole universe has one complete state.

**A person moves only their view.** They choose where to look, how close to be, and when. Going back a billion years is a move, like going to another star. When something seems to change, it is because the view is passing through time.

**Where the view is, is called an event.** An event is a time and a region, and a region is a point and a scale. So every visit is a path from event to event, and the first thing the engine must get right is that the path is always smooth.

Everything below follows from these statements.

**The ultimate goal** is that every place and every asset has the clearest and most striking moving picture that can be made of it, at every date of its life. New York is a small Dutch town in 1660 and a vast city today, and a person can watch the one become the other. That takes many hands and a long time. So the core has to be good enough, and general enough, that a contributor adds only assets and data and never has to think about the engine.

The project has two halves of equal weight, and they share the same assets.

- **The universe** shows things in their place and time. A person travels to them.
- **The pages** explain things. A person learns at their own pace, through plates, lessons and simulations.

Every subject belongs: wars and cars as much as physics, chemistry and computer science.

The view has four settings. The first three say where, when and how closely a person looks, and the lens says what for.

| | What it is | How a person changes it |
| --- | --- | --- |
| **Scale** | How close the view is | Zooming |
| **Time** | The date | Dragging along a line |
| **Complexity** | The object the view is centred on, which gives the place | Choosing one, on the mini-map or in the picture |
| **Lens** | The kind of thing being looked for, such as civilisations, peoples or animals | Switching the lens |

Everything else is an **asset with coordinates**: a region of place, scale and time that is its own. A star, a continent, a battle, a person and an idea each say at which scales, at which dates, around which object and through which lenses they are there. When the view is inside that region, the asset can be seen and chosen. When it is not, the asset is still there in the block, out of view.

An asset also carries **tags**, which say what it is. Benjamin Franklin is a human, and an electron is a particle. Tags let lenses, the mini-map and the pages find it.

So there is only one way to add anything. It is like filling in a recipe and handing it in: what it is, when and where it was, what it is linked to, how it looks and moves, and the pages that explain it.

For example, the Albany Congress of 1754 appears when the view is on the Earth, close enough to see the American colonies, in the summer of 1754, through a lens that looks for the tag "historical event". Zoom out to the Solar System, or move ten years on, and it is out of view.

An **agent** lives inside the universe too. It is an AI that can see what a person sees, act in the world as they can, explain what is there, and build stories out of the assets. It is a main part of the project and not a chat box beside it.

There are two boundaries, and they are different in kind.

- **The side** separates the world from the website. The pages beside it have their own navigation.
- **The border to the mind** is inside the main view, where the universe and the mind can both be open. A person moves freely in each, and the concept they are looking at joins the two.

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| U1 | There is one universe, from the Big Bang to today, and one view of it: scale, time, the chosen object and the lens. The picture, the mini-map, the side page and the sound all read that view. | Change any one of the four. Everything on the screen that shows the universe answers in the same frame. | Settled, C28 |
| U7 | At any date, the whole universe has one complete state. It comes from the date alone, and not from what was played or visited before. | Go to one date by three routes: forward, backward and straight there. Compare the galaxy, the Earth and one town. All three visits match. | Settled, C46, C48 |
| U8 | A person changes only where, how closely and when they look, and through which lens. Nothing they do changes the universe itself. | Visit a hundred places and dates and touch everything. The universe is the same afterwards as before. | Settled, C47, C49 |
| U9 | The view is always at one event: a time and a region, where a region is a point and a scale. | Stop anywhere. The time, the point and the scale can be read out, and giving the same three again brings back the same view. | Settled |
| U10 | The way from any event to any other is always smooth. This comes before everything else the engine does. | Pick a hundred pairs of events at random, near and far apart in time, place and scale. Film each journey. No frame is empty, frozen, or cut off from the one before. | Settled, C55 |
| U11 | The universe captures comprehensible change, at every scale. Between one event and the next there is a change that a person can see and understand, and that is worth seeing. | Take any two neighbouring events on a journey, among cells, nations or galaxies. Someone new can say what changed between them. | Settled, C56 |
| U12 | Nothing in the universe is simulated live. Every state is prepared beforehand or follows from a fixed rule, and is read when it is needed. | Turn off everything that runs step by step. Any date can still be drawn, in full. | Settled, C58 |
| U13 | Data from any source shares one way of saying where, when, how sure and from whom. So data sets that were never joined meet wherever their regions meet. | Two people who do not know of each other add figures on the same country and years. Go there, and both can be seen together, each with its source. | Settled, C59 |
| U2 | Everything in the universe is an asset with a region of its own: a stretch of places, a range of scales and a span of time. It also says which object it belongs around, through which lenses it is seen, and what it is linked to. Assets come at every size, and each belongs to larger ones and holds smaller ones. | Choose any asset or piece of data. The world can list its region in place, scale and time. From one person, move out to their city, their nation and their age. | Settled, C19 |
| U3 | The view decides what can be seen and what can be chosen, and nothing else does. An asset or a piece of data appears when the view is inside its region of place, scale and time, and the lens lets it through. Coming closer brings out more of what matters there. | For any view, a script can list what should be visible. The screen shows exactly that, and every asset it shows opens with a click. | Settled, C24 |
| U4 | Any new data can be put into the system by giving it coordinates. A new asset, story or lens needs no change to the engine. | Add a person nobody prepared for, using only a data file. They are there at the right dates, places and scales. | Settled, C23 |
| U5 | Every asset has tags that say what it is. Lenses, the mini-map and the pages all choose by tag. | Tag one new asset "human" and nothing else. It appears wherever humans are shown, and nowhere has to be told about it. | Settled, C33 |
| U6 | A contributor adds assets and data, and never has to understand the engine. An asset is handed in as one filled-in recipe. It can bring its own pages, simulations and forms with it, beside those that the engine already has. | Someone who has never seen the engine's code adds an asset from the recipe alone, without changing a line of that code. It takes its right place in the block. If something is missing, they are told what. | Settled, C34, C50 |

## The pages

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| P1 | The pages are a complete website of their own. A person can learn from them without going through the universe. | Arrive on a page from a search engine. Its plate, its lessons and its neighbours can all be reached from there. | Settled |
| P2 | Any subject can have a place, whether or not there is anything to see in the universe. | Add computer science. Its plates and lessons work before it has a single object in the universe. | Settled, C35 |
| P3 | Choosing an asset can lead to the plates that explain it, and a plate can lead back to its assets. | Choose an electron and reach quantum mechanics. From there, find the electron again. | Settled |
| P4 | Whole simulations and interactive objects can be put inside a page, in the same theme as everything else. | Put an asset from the universe into a lesson. It works there, and looks as if it was made for it. | Settled |
| P5 | The website is far more intuitive than the first one. A person sees what is there, where they are and what to do next without being taught. | Give someone new three things to find, with no help. They find each one, and can say where they are at any moment. | Settled, C45 |
| P6 | One top bar runs over everything, the simulation and the pages alike. It holds the name, the main places, the search and the switch between light and dark. | Go from the simulation to a lesson and back. The bar does not move, change or load again. | Settled |
| P7 | A lesson has the layout of the original site: where the idea belongs, its title and its point in a sentence or two, what it builds on and leads to, its place in the order of the subject, and then the numbered sections with a list of them at the side. | Put a new lesson beside an original one. A reader finds each of these in the same place. | Settled, C44 |
| P8 | Going between the simulation and a page feels like staying in one place. | Film the change. The bar stays, the mini-map moves to its new corner, and the chosen thing is in view throughout. There is no blank screen. | Settled |
| P9 | There is always an interactive page to read about whatever a person is interacting with, and they can read it without leaving. | Choose twenty things at random in the universe and the mind. Each opens a page about itself, with something to do on it, and the thing stays in view. | Settled, C57 |

## The boundaries

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| B1 | The side separates the world from a website that has its own navigation, under the shared top bar (P6). Choosing something can open its page there, and the world stays in view. | Choose something, and its page opens beside the world. Then move through the site without touching the world. | Settled |
| B2 | A side page can lead on to further pages, such as a plate, a lesson or a related concept. | Go three pages deep and come back. The universe is where it was left. | Settled |
| B6 | The border to the world of the mind is inside the main view. It lies between the physical universe as a whole and the mind as a whole, and not between single things. | With both open, a person can point to the universe, the border and the mind. | Settled, C32 |
| B7 | The border has one shape, in which the universe narrows like a cone to an eye and the mind lies beyond it. It is a way to picture how the two join. Nobody has to travel out to it or through it to reach either world. | Open the mind from close to the Earth. No zooming out is needed. | Exploring, C36 |
| B8 | The universe and the mind can be on the screen together, and both can be explored while both are there. | With both open, zoom and choose in one, then in the other. Neither closes, freezes or has to be left first. | Settled, C38 |
| B10 | Neither world limits the other. Any scale, place or time can be reached in the universe while the mind is shown, and the same is true the other way round. | With the mind open, take the universe to the Big Bang, to a galaxy and to one town. Nothing in the mind prevents it, and nothing in the mind is lost. | Settled |
| B11 | The concept a person is looking at is what joins the two worlds. | Choose a concept such as gravity. The universe and the mind can each show their side of it. | Settled |
| B4 | An idea can also be seen where somebody held it, at that place and date. | Choose a theorem. The universe can go to where it was found while the mind shows what it rests on. | Exploring, C32 |
| B5 | The page and the universe act on each other. | A step in the page can move the universe, and choosing something else in the universe changes the page. | Exploring |

**Portals.** Some things that people think and make are not physical, and still leave their mark on the Earth. These are the places where a person can step from the one to the other.

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| B12 | Subjects of the mind can be laid over the Earth and followed through history. Art, philosophy, economics, politics and law come first. | Stay over Europe and go from 1500 to today. See it by who ruled, then by kind of law, then by economy. Each changes with the date and shows how places differed. | Settled, C54 |
| B13 | Each of these is a portal. Clicking on it takes the person to that concept in the world of the mind. | Click on a region coloured by its kind of law. You arrive at that kind of law, among the ideas it is related to. | Settled, C53 |
| B14 | The map shows only where and when a concept was at work, and how it spread. The concept itself is explained in the mind. | Read everything the map says about one concept. It is about places and dates. What the concept means is found through the portal. | Settled |

The proposal is to make each of these a lens (V2), so that the borders of states, which the Earth already has, are simply the first one. The details are being worked out separately.

The shape in B7 starts from a drawing of John Wheeler's participatory universe: a large U filled with stars, with an eye growing out of one end and looking across at the other. The U stands for the universe, and [the eye is made by it](https://arxiv.org/pdf/1304.2277). Here the idea is taken further, with the world of the mind behind the eye. It is drawn again in the project's own hand and not copied. The owner chose the cone from two drawings. Then a working model made it something to travel through, and the owner rejected that. How the shape should appear now, if it does, is open (question 47).

## How to read it

| Status | What it means |
| --- | --- |
| **Settled** | The project's owner asked for it or agreed to it. How it is achieved may still be open. |
| **Exploring** | Our own proposal, or something no preview has shown to work yet. It can change. |
| **Conflict** | It pulls against another law. The number points to [Conflicts](#conflicts). |

Every law has a number that never changes and is never used again. A law that is dropped moves to [Tried and dropped](#tried-and-dropped), and one that another law now covers is listed under [Folded in](#folded-in).

## Words used here

- An **asset** is anything in the universe. It has a **record**, which is what we know about it, and a **form**, which is how it looks and behaves. One form can serve many records of the same kind. It can have pages too.
- An **event** is a time and a region, and a region is a point and a scale. It is where a view is. Something that happened in history, such as a battle, is always called a **historical event** here, and is an asset like any other.
- The **chosen** thing, or the **subject**, is the one the view is centred on.
- A **story** is a route through the assets.
- The **mini-map**, or **map**, is a small chart at the edge of the main view. Things are placed on it by scale and complexity, over the **field**, a flow of fine lines. The laws of the field are about the map.
- The **main view** is the large picture, where the universe and the mind are explored.
- A **type** is a group such as "bodies in space". Its **kinds** are what belongs to it, such as the Earth, a supergiant or a black hole.
- A **plate** is a subject to study, made of ideas and lessons.
- The **open world** is the universe seen from inside, where things are where and when they really were.
- **Complexity** has two uses. In the universe it is the object that is chosen. On the map it is also the direction from simple things at the bottom to complex things at the top.

## Choosing what to look at

The universe should feel like Universe Simulator, with time and a mini-map added and most of the catalogue taken away. It is about stories and not about every object that exists.

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| N1 | Only a small, chosen set of things in space can be selected. Each is there because we know something about it that is worth discussing. | For anything that can be selected, there are sources, something to read and a change to watch. Background stars and galaxies cannot be selected. | Settled |
| N2 | The view is always centred on the chosen thing. A person can zoom in and out on it and move it through time at any moment, and in space they can turn it (O21 says how it is near the ground), or choose something else. They do not fly freely. | Go from a galaxy to a single object on the Earth in one unbroken zoom, and back. You never arrive in empty space. | Settled, C49 |
| N3 | Time shows the chosen thing's own history, from how it formed to what became of it. | Choose a kind of star and move through time. It forms, changes and ends as that kind does. | Settled, C27, C28 |
| N9 | The mini-map is a chart with scale along the bottom and complexity up the side, clearly marked, with the field behind. | Someone new says, without help, which of two things is larger and which is more complex. | Settled |
| N13 | It is only ever a mini-map. There is no larger version for now. | Try every way of opening it. It never fills the screen. | Settled, C41 |
| N14 | There is one mini-map, the same everywhere. In the simulation it sits at the bottom right. When the mind is open, it sits between the physical view and the mind. On a page it sits at the top right and shows where that idea belongs. | Go through all three. It is the same map each time, with the same place marked, and is never lost or covered. | Settled, C38, C44 |
| N15 | The physical world is a mountain on the chart. It rises from fields and particles, through matter, molecules and life, to brains. The mind is the sky above its summit, and culture ties the two together. Before there were minds, the sky is only dotted. | Someone new points to where matter, life and the mind are. | Exploring |
| N16 | A person can go in. A window at the summit leads from the physical world into the mind's own chart, on into mathematics, and from there back to the physical world. | Go in three times. Each step is one smooth movement, and the third brings you back to where you began. | Exploring, C41 |
| N10 | The mini-map holds types, one level more general than the main view. Fine detail belongs to the main view only. | Count what is on the chart. It can be taken in at a glance, and no single person, town or battle is on it. | Settled |
| N4 | Pointing at a type opens a disc of its kinds around it. Pointing at bodies in space shows the Earth, a supergiant, a black hole and others. | Point at each type. Its kinds appear around it, and each can be chosen. | Settled |
| N11 | Everything on the mini-map is true to its date, in the disc as well as on the chart. | Go to a date before the Earth formed. The Earth is not in the disc. Move on past its birth, and it is. | Settled |
| N12 | Choosing something on the mini-map takes the main view there, in the universe or in the mind. | Choose a kind of star, and then a branch of mathematics. Each time the main view travels to it. | Settled |
| N5 | Before the chosen thing exists, the view shows the smallest scale at which a change can be seen. | Choose the Earth and go back past its birth. The view opens out to the young Solar System, and closes in again when the Earth forms. | Settled |
| N7 | The rest of the universe is still there as a setting, so that it feels vast. | Someone new says that they are in a universe and not in a list. | Exploring |
| N8 | How close a person chose to be is kept in proportion as things change. | Stand twice as close as usual to something that grows. The view stays twice as close as usual. | Exploring |

**The working list.** It is short on purpose. Work goes ahead with it for now, and the owner has not confirmed it.

| Group | What can be chosen |
| --- | --- |
| The whole | The young universe, the Milky Way |
| Stars, by how heavy they were at birth | A red dwarf, a star like the Sun, a heavy star that becomes a supergiant |
| What stars leave behind | A white dwarf, a neutron star, a black hole |
| Planets and moons | Mercury, Venus, Earth, the Moon, Mars, Jupiter, Saturn, Uranus, Neptune, and a few planets of other stars |
| Smaller things | A comet, an asteroid |
| On the Earth | Everything the records and lenses bring |

Some of these are not separate kinds of star. A supergiant, a neutron star and some black holes are stages in the life of a heavy star. So choosing a neutron star can lead to the right moment in that life, and moving back through time shows the star it used to be.

N15 and N16 come from two of the owner's earlier drawings, a chart with a sky and a chart that you go into. The new drawing of them is still being explored.

## Records

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| K3 | A record can move and change. A life is a path through space and time, and an empire is a shape that grows and shrinks. | Choose a date in the life. The world shows where the person was, or between which two known places. | Settled |
| K4 | A historical event is a record too, and links everyone and everything that took part. | Go to a congress or a battle. Those who were there are there, and each leads to their own life. | Settled |
| K5 | A person can travel along anything that has a path, and step across to whatever it met. | Follow one life from birth to death through its real places. At a historical event, leave with somebody else. | Settled |
| K6 | It is a world to explore and not a sandbox. Nobody generates things in it or changes what happened. | Nothing a visitor does changes a record. | Settled, C51 |
| K8 | Every record says how sure it is. A date can be a day, a year or a range, and a place can be a house, a city or a guess. Where sources disagree, more than one answer is kept. | Compare a date known to the day with one known to the century. They look different. | Exploring |
| K9 | Where nothing is known, the world says so and does not fill the gap. The way between two known places is ours, and is drawn differently from them. | Go somewhere with no evidence. It can be told apart from a place where nothing happened. | Exploring, C25 |
| K10 | Each kind of record has a finished form of its own, so a new one looks right on the day it is added. Important ones can be given more. | Add ten people as data. All look like they belong, and none has the look of a placeholder. | Exploring, C23 |
| K11 | A real person is shown only as the evidence allows. No words, faces or meetings are invented. | Every line spoken and every likeness has a source. | Exploring |
| K12 | A record that cannot be true is refused. | Put one person in two places at once, or move them faster than anybody could travel then. The check fails and names the record. | Exploring |
| K13 | Importance is two numbers: the widest view and the longest stretch of time in which a thing is still worth showing. | An afternoon in 1752 is not on show while the clock runs through an ice age, however close the view is. | Exploring, C24 |
| K14 | The words are written for this project, and the facts carry a source that can be opened. A record brought in from elsewhere says so until a person has read it. | Open any fact and reach its source. A reader can tell an imported record from a checked one. | Exploring |

K12 to K14, and much of the evidence for U2, U4 and K3 to K5, come from the first set of 121 records, whose form was made for one life. A black hole, a comet and the first atoms then went in without changing the code that reads them. Areas, such as the range of a species or a language, have not been tried. Neither have large numbers. The form is described in `records.md`, on its own branch.

**One life as a test.** Benjamin Franklin's life crosses an ocean several times and meets many other records. It showed what a record needs:

- Some dates are known to the day and others only to the year, inside one life (K8).
- The way between two places is mostly unknown (K9).
- A historical event is a crossroads. At the [Albany Congress](https://founders.archives.gov/documents/Franklin/01-05-02-0096) of 1754, a visitor can arrive with Franklin and leave with Thomas Hutchinson (K4, K5).
- Links bring in people whom history often leaves out. Franklin arrived in London in 1757 with [two enslaved men](https://benjaminfranklinhouse.org/?p=4838). They are records too.

## Lenses

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| V2 | A lens changes only what is shown. The place, the date and the facts stay the same. | Change the lens and change it back. Nothing has moved. | Exploring |
| V3 | A lens also says what counts as important, and so what appears first and how fast time runs. | At one depth, the lens of animals and the lens of nations bring out different things at different speeds. | Exploring, C20 |

A lens and a story do different jobs. A lens says what kinds of thing to look at, and a story says where to go next. They can be used together.

## The world

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| W2 | Everything that exists at the current moment is alive, whether or not anyone is looking at it. Moving through time never freezes it. | Touch nothing for ten seconds, and then move through time. Assets that are not the subject still move or change as the real thing would. | Settled, C4, C46 |
| W4 | The world knows what the reader is doing: pointer, scroll, zoom, selection and the state of the page. Any asset can respond to it. | For each input, an asset can be shown reacting to it. What the asset is, and where it is at that date, stay the same. | Settled, C47 |
| W5 | Every asset has a place given by its scale and its complexity, and lives in a region. | Two assets with a known order in scale or complexity always appear in that order when nothing is open. | Settled |
| W7 | Everything is drawn by one renderer, on one clock, through one mapping. No asset gets special treatment. | No asset has a renderer or clock of its own. Any asset can be swapped for another of its kind with no change to the engine. | Exploring, C26 |
| W8 | Every type that exists stays on the map, clear of the words, at every size of window. | At 1280, 1440, 1920 and 2560 pixels wide, nothing is lost off the edge or runs under text, whichever story is chosen. | Exploring, C4 |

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
| T1 | Zooming changes scale, and dragging along a line changes time. | Each does only its own job, with a mouse and with a trackpad. | Settled, C30 |
| T2 | One date holds for the whole world. | Stop anywhere. Every asset on the screen is in its true state for the date shown. | Settled, C48 |
| T4 | Change is continuous in both directions. | Scroll slowly forward and back through any change. No frame jumps. | Settled |
| T5 | Things change at the pace they really did, for the scale of time being shown. | Compare any asset at five dates with its sources. | Settled |
| T6 | The speed of time follows what is in view. It runs on a logarithmic scale, so that the change worth seeing in that region can always be seen. | Watching the whole Earth from 3 billion years ago, the continents move visibly. From 12,000 years ago to today, nations rise and fall around the world. | Settled, C20 |
| T7 | The world shows how fast time is running, and a speed is never changed by a jump. | Zoom in from the Earth to a city. Someone watching can say how much time one step covers, and sees it shrink smoothly. | Exploring |
| T8 | What changes too fast for the present speed is averaged. What changes too slowly stands still. | At the speed of moving continents, days and seasons do not flicker. | Exploring, C21 |
| T9 | Time waits while the view is still catching up. | Go to the birth of the Sun. It is not over before the view arrives. | Exploring |
| T10 | A moment can be approached as closely as an age. | Go to a historical event that lasted a day. It is reached without a long wait, and is not passed in one step. | Exploring |
| T11 | One step through time is as long as it takes for something comprehensible to change at that scale. | Take ten steps at each of five scales. Each step shows a change that can be put into words, and none shows so much that it is lost. | Exploring, C20, C56 |

## Assets

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| A1 | An asset has real form, depth and dimensions, and never looks flat. It is a full 3D model (A13). In space it can be turned. Near the ground it is seen from one angle (O21). | Open its model by itself and turn it. It has every side. In the universe it has its true height and size, throws a shadow and hides what is behind it. | Settled, C61 |
| A2 | Every asset has researched phases. The date decides which phase it is in. | For any date, the asset gives its phase and a source for it. | Settled |
| A3 | An asset moves by its own real physics where that is possible, worked out beforehand so that its state at any date is known. Where it is not possible, its behaviour is prescribed. | Take an asset that has physics to one date from the past and from the future. Its state is the same, and obeys its law. Every other asset lists what it follows. | Settled |
| A4 | How assets travel through the space on a scroll, click or zoom is choreographed. | The same action from the same state gives the same movement. | Settled |
| A5 | An asset keeps its own motion while it is being carried. | Open a spinning planet. It never stops, restarts or changes speed because of the move. | Exploring |
| A7 | Every asset knows what matters most about it, and keeps that when it is small. | Shrink it until it is tiny. It can still be recognised, and still shows what it is doing. | Settled |
| A9 | Every kind of asset gets the same level of care. Cells, animals, brains, cities and mathematical objects match the planets. | Put one asset from each region side by side. None looks like it had less attention. | Settled |
| A10 | Every fact has a source, or is marked as a guess. That includes what lessons teach and the order of things in a story. | A script lists the source of every date, size and phase, and every statement in a lesson. | Settled |
| A11 | A place or a thing is shown changing through its whole life, and not as one picture that stands for all dates. | Stay over New York and move from 1600 to today. The settlement appears, and the town grows into the city, street by street where that is known. At no date does it look like another age. | Settled, C11 |
| A12 | Each place and asset gets the clearest and most striking moving picture we can make of it. It can be replaced by a better one at any time, without touching anything else. | Swap one asset's form for a better one. Every record, page and link that uses it still works. | Settled, C11, C23 |
| A13 | Every asset is made and kept as a full 3D model. When the universe is built, the system removes the parts that the view cannot show. The models themselves stay whole, so they can be used again when there is more compute. | Change the angle in one setting and build again. Every place comes out right from the new angle, and no model was touched. | Settled |

## Stories

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| S1 | The reader can choose between several stories in the same world. | At least two can be followed from beginning to end. | Settled |
| S2 | Changing the story changes what is large and central, live and in one movement. All the other stories keep playing, smaller, in their own regions. | Switch story while something is happening. There is no cut or fade, and the old subject shrinks to its place and carries on. | Settled |
| S5 | Each new thing grows out of something already on the page, and then settles at its own scale and complexity. | Pause at any birth. You can point to what it is coming from. | Settled |
| S6 | A birth is a moment of drama. It arrives with force, and it still belongs to what was there. | People watching for the first time notice it without being told, and nobody describes it as a pop-up. | Settled |
| S7 | Where two stories meet, both show it. When life puts oxygen in the air, the Earth changes. | For each listed meeting, both assets visibly respond at the same date. | Exploring |

The first story runs from the galaxy to the Solar System, the Earth, the Moon, life, the moving continents, the first farmers and then the map of history. The proposed set also has life, civilisation, mind and mathematics. All of them share one beginning, and part where the things themselves parted.

## The agent

An AI model on its own only produces words. The project gives it a place to act: it is a harness, in which the agent can look around, move, choose, react and show.

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| H1 | An agent can act inside the universe. It can see the state of the view, change the place, scale, time and lens, choose assets and open pages, and react to what the person does. | Ask it to show how the Moon formed. It takes the view to the right place and date by itself. Choose something else, and it responds to that. | Settled |
| H2 | It explains things to the person on the assets themselves, where and when they are. | Ask about something in view. The answer points to it, moves around it or runs time through it, and is not only text. | Settled, C52 |
| H3 | It can build a story and visuals of its own for one person, out of assets that already exist, such as people and cars. | Ask for a story nobody has prepared. It plays in the universe with existing assets, and no new code is written. | Settled, C51 |
| H4 | What it says about the world comes from the records and their sources. Where they say nothing, it says so. | Ask it ten questions, two of which the records cannot answer. Every claim leads to a source, and it admits to the two. | Exploring, C52 |
| H5 | The person stays in charge. They can stop it, take over the view or go somewhere else at any moment. | Move the view while it is explaining. It gives way at once, and can pick up again. | Exploring |
| H6 | Everything works without it. | Turn the agent off. The universe, the stories and the pages are all still there. | Exploring |

The design is being worked out separately, and these laws hold only the principle.

## The open world

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| O3 | The journey to what was chosen on the map moves smoothly through both time and scale until it arrives. | Choose anything that has a time and a place, and film the journey. The date and the scale both change smoothly all the way. | Settled |
| O6 | The Earth is the dense centre. Chemistry, life, climate and history all happen there, in far more detail than anywhere else. | Pick ten random dates in the Earth's life. Each has something worth going to see. | Settled, C11 |
| O10 | The records say what happened, at every date. The movement in between is worked out beforehand. Each place adds only the kinds of detail it needs, and only what is near the view is worked out in full. | Leave a place and come back, or arrive from the past or the future. It is always in the state that belongs to that date. | Exploring |
| O11 | Things have their true sizes and distances in the open world, once the picture has opened out from the map. | Compare any two with their sources. | Exploring, C10 |
| O12 | The mini-map stays in view in the open world and shows where and when the person is. | Stop anywhere. The place, date and scale can all be read from it. | Exploring |
| O13 | The hand-over between the map and the open world has no cut and no loading screen, and a thing looks the same on both sides of it. | Film the hand-over. No single frame shows a different thing or an empty screen. | Exploring |
| O17 | The world is generated as a person arrives, and always as if it had been there all along. It fills in what belongs at that place, scale and date, wherever there is no record or measurement. | Zoom into a drop of the sea at two dates. Each holds what could have lived then. Come back, or arrive from a later date, and it is the same drop. It is marked as an example. | Settled |
| O18 | The zoom goes on down to the Planck length. Below what has been measured it shows the mathematics that people have proposed, marked as untested, and does not invent a picture. | Zoom in without stopping. The pictures end at the finest scale that has been measured. | Settled |
| O19 | It is an open world, and is always loading ahead as a person acts. What they are likely to reach next is fetched before they get there. | Travel, zoom and, in space, turn without stopping. No loading screen or sign of waiting ever appears. | Settled, C55 |
| O20 | Every event has a boundary of compute and detail around it. Inside, things are worked out in full. Outside, they are simpler, or are left until they are needed. | At any event, the engine can say where its boundary is and what the event costs. The cost stays within the limit, at the Big Bang and over a crowded city alike. | Settled, C55 |
| O21 | Close to the ground, the Earth is seen from above, as a bird sees it, and always from the same angle. It is 2.5D: things have height, depth and shadow, but only the one side is ever seen. This holds for now, to keep compute low, and may open up later. | Go close to any place on the Earth, at any date. No control turns the view. A building and its shadow are seen changing from that one angle only. | Settled, C61 |

Universe Simulator shows what is possible in a browser. It is inspiration for the approach. Nothing is copied from it, and nothing is reused without checking its licence.

## The world of the mind

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| M1 | There are two worlds to explore, the universe and the mind. Mathematics is a map inside the mind, always, and never a world beside it. | Open mathematics from anywhere. It opens inside the mind, and the way back out leads to the rest of the mind. | Settled, C42 |
| M2 | The senses are the boundary between the two worlds: eyes, ears, touch and the rest, and the mind that joins them. | Wherever something is shown passing from one world to the other, it goes through a sense or a mind. | Settled, C13 |
| M3 | Each sense leads to its own part of the world of the mind. | Cross through the ear and you arrive somewhere different than through the eye. | Exploring |
| M4 | The world of the mind has laws of its own. Nearness means that ideas are related, and things follow from each other by reason and not by force. | Put two ideas side by side. The world can say why they are near. | Exploring |
| M5 | It runs on the same engine and is made by the same hand, and still feels like another place. | Someone new can tell from a still which world it shows, and says that both belong to one work. | Exploring |
| M6 | What crosses the boundary is changed by crossing, and can be followed. A vibrating string becomes a note, and then harmony. | Follow one thing across and back. It is recognisably the same thing on both sides, and the person can say what was lost, changed and added on the way. | Exploring |
| M8 | The two worlds are a way to explore. They are not a claim that mind and matter are truly separate. | Nothing on the site says that they are. | Exploring, C14 |
| M9 | Nothing stays in the mind unless something holds it: a sense, attention, memory or a reason. | Look away from an imagined picture and it fades. Look away from a finished proof and it still stands. | Exploring, C18 |
| M10 | Attention is limited. Holding one thing lets another go. | Keep taking hold of new things. The first ones begin to fade, and the person can see why. | Exploring |
| M11 | Two readings of the same thing push each other out. | The same stars can be seen as a hunter or as a canoe, and never as both at once. | Exploring |
| M12 | While a sense is open, it corrects what the mind imagines. | Close the eye and a star can be moved. Open it and the star goes back. | Exploring |
| M13 | No idea passes straight from one mind to another. It goes out through a hand or a voice, crosses the physical world and comes in through a sense. | Follow an idea between two people. Part of its way is ink, sound or something else physical. | Exploring |
| M14 | Whatever a person is looking at can have three sides: the thing itself in the universe, its rule in mathematics, and what people have made of it in the rest of the mind. They can turn from any side straight to any other. | Take an electron, Franklin's kite and pi. Turn each to all of its sides, in any order. No new code is written for any of them. | Settled |
| M18 | One part of mathematics is circled, and a line runs from it to the physical world. It is mathematical physics, the mathematics that explains reality. The rest of mathematics has no such line. | Follow the line from each end. A thing leads to its rule inside the circle, and a rule leads to the things that follow it. Nothing outside the circle has a line of its own. | Settled, C43 |
| M15 | From a thing a person can see the rule it follows. They can change that rule and run it, and see what would happen. | Change the pull inside an atom, and the cloud around it changes. Put it back, and it returns. What really happened is never altered. | Settled |
| M16 | Mathematics has no date. The mind has dates, because somebody held each idea at some time. | Move through time. A rule stays as it is, while the people who knew it come and go. | Exploring |
| M17 | When a side is missing, the world says so. | Look for the rule of a poem or a battle. It says that none is known, and nothing is made up. | Exploring |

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
| L2 | The simulations in lessons are our own, built on the same engine. | Every simulation in a lesson uses the shared engine. | Exploring |
| L3 | A simulation obeys the real law it teaches. | Change one quantity. The result matches the formula on the page. | Exploring |
| L4 | The person tries something first, and the explanation follows. | The first thing to do is on the first screen of the page. | Exploring |
| L5 | The text and the simulation act on each other. | A step in the text can set up the simulation, and can tell when the person has reached the answer. | Exploring |
| L6 | One simulation can serve both a lesson and the open world. | The same rule runs in both, from one place in the code. Correcting it once corrects both. | Exploring |

PhET is the example for how good a simulation inside a lesson can be: one idea, a few controls, and an answer at once.

In a lesson the simulation has a clean setting, with sliders for the quantities being taught. In the universe the same rule is at work in a real place, such as a rock falling on the young Moon. Each can lead to the other.

## Interaction

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| I1 | Everything the reader does gets an answer from the world. | Try pointing, clicking, holding, scrolling, zooming and dragging, with a mouse and with a trackpad. Each has a visible answer from both an asset and the field. | Settled |
| I3 | In a lesson, a person can set something going, and real physics takes it from there. It is a copy to experiment with, and never the universe itself. | Throw a rock near a planet in a lesson. It orbits, escapes or crashes. The planet in the universe has not changed. | Exploring |
| I4 | A person always knows where they are and how to get back. | Someone new, dropped anywhere in the world, gets home without help. | Settled |
| I5 | A person who asks their device for less motion still gets the whole story. | With reduced motion on, every phase can be reached as a still picture. | Exploring |
| I6 | Everything that can be clicked is easy to click, however small it is drawn. | Every target is at least 24 pixels across. | Exploring |

## Quality

| No. | Law | How to test it | Status |
| --- | --- | --- | --- |
| Q1 | It is one work. Assets, field, motion, light, colour and sound share one theme and one energy. | Show a still from each part to someone new. They say that all of them come from the same place. | Settled |
| Q2 | It is built with the care of a major game, as if every part had its own team. | Each part is reviewed by itself, against this page, before it is shown. | Settled |
| Q3 | It is visually stunning. It is not enough that it works. | The owner's reaction decides. The simulations shown up to 27 December 2026 were judged far too crude. | Settled |
| Q8 | A few things finished to the full standard come before many. No asset is made quickly just to satisfy a rule. | For each asset, show the sources, the design that was agreed and the review it passed. Without these it stays out. | Settled |
| Q9 | Omnia has a look of its own, inked and animated. It never tries to pass for reality. A picture that almost looks real loses people, because it can never quite get there. A look of our own can stun with simpler means. | Show a still to someone new. They take it neither for a photograph nor for another game, and they still stop to look. | Settled, C60 |
| Q4 | Nothing is added as a separate feature. Each addition works through the world, the field and the assets. | Remove the addition. Something else in the world feels poorer. | Settled |
| Q5 | It runs smoothly on an ordinary computer, and not only on a powerful one. | Measure it on a laptop without a separate graphics card, such as a MacBook Air. The target is 60 frames a second, and never below 30. | Exploring |
| Q10 | Compute stays low. Nothing reaches the browser, or is worked out there, that the picture cannot show. | For any thing on the ground, ask what the browser received about the sides nobody can see. The answer is nothing. Measure what a place costs before and after something is added. | Settled |
| Q7 | It is made for browsers on a computer, Macs and PCs alike. Mobile is set aside for now, and may come later. | Open it in Chrome, Edge, Safari and Firefox on a computer. All of it works in each. No work waits on a phone. | Settled |
| Q6 | Sound follows the same clock, camera and state as everything else. | Scrub backward and the sound follows. It is silent until asked for. | Exploring |

## Conflicts

Two laws can pull against each other. Each conflict below has a recommendation, and they are sorted by what would close them.

### Needs a working model

A recommendation is being tried, or has to be. What the model shows, and how the owner reacts, decides.

| No. | What pulls apart | Recommendation |
| --- | --- | --- |
| C4 | Everything is alive at once. But the page must be readable at a glance. | Only the subject has full detail and words. The rest keep to their simplest true movement. Test how many an ordinary laptop can hold. |
| C20 | Speed is to follow the zoom. But the whole Earth is in view both for moving continents and for 12,000 years of nations, and those need very different speeds. | Let three things set the speed together: how close the view is, which date it has reached, and which lens is on. Try it in a model early. What happens needs a say too: an ocean crossing takes six weeks out of a life of 84 years, so the clock has to slow for it and hurry through quiet years. The second model has a rule that never jumped in its tests: everything in view asks for a speed at which its own change can be seen, and the slowest gently wins. Only what can be seen may slow time. The owner has not reacted yet. **Trial:** time runs so that about the same share of the picture changes each second (4.5%). It never jumped. |
| C21 | Things are to be seen changing as they really do. But at a speed that moves continents, a day lasts far less than one frame. | Average what is too fast to see. Let an object under close view keep its own motion, and say that it is not to the same clock. The first flight supports this: the date, the sky and falling things could not share one hurried clock. **The rebuild** gives every picture the stretch of time it covers, and averages what is faster. Swirls and waves follow the seconds of the date itself, so U7 holds. What turns too fast but should still be seen turning may show one turn for many, worked out from the date and the pace alone, and the page can say how many one stands for. |
| C24 | The world could hold millions of records. But the page must be readable at a glance. | In space, the short list settles this (N1). On the Earth, show only what matters most at this depth, date and lens, and bring in more on the way closer. K13 is the first attempt at a measure. **Trial:** a group of things is worth its size on the screen, now and at the events that come next. **The rebuild** gives each thing the scale at which it shows, and the longest stretch of time that may pass in a second while it still shows (K13). |
| C26 | Everything is to be drawn by one renderer (W7). But the map stretches space, while the open world needs a real camera. The first flight used one renderer for each. | Aim for one, by keeping how a surface is drawn apart from how it is seen. Try it before the rebuild. **Trial:** one renderer went from orbit down to a street, though the picture broke between 30 and 1,000 kilometres. Space, the inside of things and the map have not been tried in it. Join far-apart scales from the start. **The rebuild** has one renderer of its own on WebGPU, for every scale. The map has not been tried in it yet. One fixed angle near the ground (O21) makes this easier. |
| C38 | The universe, the mind, the mini-map and a side page can all be wanted at once. But even a large screen gets crowded. | Let the person set how much room each world has, with the mini-map on the line between them. Let a page take its room from one of the two worlds, and never from both. |
| C41 | The mini-map is never larger (N13). But the drawings it follows are full-size, with names, scales and charts inside charts. | Always show the shapes, the two directions and where the person is. Bring in a name when it is pointed at. Going in fills the mini-map's own frame and not the screen. |
| C46 | At one date the block is still. But everything that exists is alive, even when nobody touches anything (W2). | Let the date run slowly forward whenever a person rests, at a pace that suits what is in view. A town goes on through its minutes and a galaxy through its ages. A pause holds it truly still. This is the working choice for now, and the owner has not confirmed it. **Trial:** it has both, with time that goes on gently at rest and a control that holds it still. But its water, clouds and ships follow the clock on the wall, so one date looks a little different on each visit. That breaks U7. In the rebuild they follow the date, which creeps on at rest: seconds in a street, hours round the Earth, years in the Solar System. |
| C51 | Nobody generates things in the universe or changes what happened (K6, U8). But an agent is to build stories and visuals of its own (H3). | Let its story be a layer over the block that is plainly marked as a story, and that can be closed. The records stay as they are. A real person in a story still does and says only what the evidence allows (K11), unless the story is clearly marked as invented. The first agent is built this way, and its people are examples of a kind known for that place and year, and never a known person. The owner has not reacted yet. |
| C52 | Every fact has a source (A10). But a language model can say false things with confidence. | Let the agent work from the records and point to the one it is using. Show anything else as its own words and not as a fact. In the first agent, words that name a source must use a record it has read, and every number in them must be in that record, or the story is refused. The rest is shown as the guide's own words. A wrong sentence without a number can still pass. The owner has not reacted yet. |
| C53 | A portal takes the person to the mind (B13). But the two worlds can be open together, and neither has to be left (B8, B10). | Let the mind open beside the Earth, already at that concept, with the Earth still where it was. From there a person can give the mind the whole view, or follow the concept back to another place that held it. |
| C54 | Subjects of the mind are to be shown by region. But ideas seldom have borders. A country never had one philosophy, and a map in flat colours would say that it did. | Give borders only to what has them, such as states and their laws. Show the rest by how strong it was, by the places where it was made or taught, and by the paths it travelled. Let two overlap, and mark what is disputed or unknown (K8, K9). |
| C55 | The way between events is always smooth (U10). But each event has a limit on detail (O20), and a leap from the Big Bang to a street in 1752 needs a whole new world at once. | When both cannot be had, let detail give way and never smoothness. Keep a simple form of everything ready, so there is always something true to show, and let it sharpen on arrival. Let a long journey take as long as the loading needs. The boundary changes how finely a thing is worked out, and never whether it is there or what state it is in (U3, U7). **Trial:** the way from New York in 1890 to Rome in AD 100 took 14 seconds, and no data came late, even on a slow line. At three times that pace one small piece did. This was timed with the drawing off. The picture itself broke in the middle of the way, with a square of other colours round New York, so U10 was not met. The ground needs one recipe for its colour at every distance. A leap from the Big Bang has not been tried. |

The notes marked **Trial** come from the engine trial of 27 December 2026. It ran without a graphics chip, so nothing is known yet about speed on a real computer, and Safari and Firefox have not been tried. The tables are in decision 11, which has not reached the main branch yet. The owner has not reacted, so none of these is closed. C4 and C21 have not been tested.
| C60 | The look is inked and does not copy reality (Q9), and the owner likes it on the cape and temple at Sounion. But the universe is made of light, and the birth of the Solar System has to take a person's breath away (Q3). In the same trial, skies, planets and young stars lost much of their splendour. | Keep the look of the cape for the ground. In space, read ink as the hand that draws, and let it glow, move and carry strong colour. Judge the two side by side, on one place, one planet and one young star, before anything else is made in it. |
| C61 | Near the ground there is one fixed angle (O21). But the owner also asked to turn worlds and zoom in on them (N2), and the way between has to be smooth (U10). | Let space and planets be turned, and let the view come to rest at the one angle by itself on the way down. Make that angle tilted and not straight down, so that walls, height and shadow show, and give the whole Earth one heading, with north up. All three are a reading of what the owner said, and the owner has not confirmed them. |

### Working rules

Nothing here has to be tested or decided before work goes on. Each recommendation is followed as it stands, and the owner can change any of them. Agreeing to this page agrees to them. Where one says that the owner has not confirmed it, that is still so.

| No. | What pulls apart | Recommendation |
| --- | --- | --- |
| C7 | A chosen path was to be lit in yellow. But yellow connection lines on the field were rejected as ugly and disconnected. | Let the field itself carry the path, by gathering and brightening along it. Keep yellow for words, if anywhere. |
| C8 | Everything is to be rebuilt from the ground up. But saved progress, and every address that ever worked, was to keep working. | Rebuild the world and the engine. Carry over the lessons, the 116 plates, the researched data, the saved progress and the addresses. |
| C10 | True sizes and distances are honest. But space is almost all empty, so true journeys are long and most things are too small to see. | Keep the true numbers. Change the speed of travel and not the distances. Moving only between chosen things (N2) takes away the long empty journeys. Say so wherever something is enlarged. In the first flight the eye crosses an equal number of powers of ten each second, small things never shrink below a dot, and a ring marks the Earth. |
| C11 | An Earth that is alive at every date and scale is a vast amount to make. But it must be finished to a very high standard, and run on an ordinary laptop. | Let data give breadth: every place shows what is recorded there. Let hand-made detail give depth in a few chosen places, and add more over time. |
| C13 | The senses are the boundary between the universe and the mind (M2). But the line from mathematics to the physical world (M18) passes through no sense. | Keep the senses for how something in the universe reaches a person. The line is a different kind of link. It says that things follow the rule, whether or not anyone is looking. |
| C14 | Two separate worlds suggest that mind and matter are different things. But the platform was to leave that open: matter lies inside mathematics, mathematics inside a mind, and the mind inside matter again. | Keep both. The boundary is how the worlds are travelled. Going far enough into either world leads round to the other, so the loop stays true. |
| C16 | On the map, mind is a colour phase that melts into life and matter with no border (F7). But the two worlds have a boundary. | Let the map keep melting, because it shows how things are related. The boundary is met only in the main view. |
| C17 | Games keep people coming back with rewards. But rewards for habit were ruled out, because curiosity is meant to be the reward. | Let the world itself be the reward: new places, new things to do, and seeing how two things connect. |
| C18 | Everything that exists is alive whether or not anyone is looking (W2). But in the mind, what is not held fades (M9). | Keep both, as the difference a person can feel between the worlds. The physical world carries on without them, and the mind needs them. |
| C19 | Every record has a time and a place. But a theorem or a style of music has no place of its own. | Keep the idea in the world of the mind, and link it to what does have a place: who found it, where, when, and where it was used. The first records follow this: an idea is wherever somebody holds it, and travels when they do or when it is written down. |
| C23 | Anything can be added as data. But every asset must have the same care, and nobody can make millions of them by hand. | Put the care into each kind: one excellent ship, city, battle and person, each shaped by its data. Give the most important ones a form of their own. |
| C25 | The world shows what is recorded. But records favour recent times, people who wrote, and the powerful. An empty place could look as if nothing happened there. | Mark what is unknown. Use evidence from archaeology where there is no writing, and check each lens for whom it leaves out. |
| C27 | One date holds for the whole world (T2). But a kind of star has no date of its own: such stars have formed at many times. | Show each type through one example, real where there is one. Show its age as well as the date, and say when an example is typical and not real. The second model uses real ones on the shared date: Betelgeuse, Proxima Centauri and the Crab pulsar. |
| C28 | The universe runs up to today (U1). But the story of some things is not over. The Sun will become a red giant, and red dwarfs outlive the present universe many times over. | The block holds later dates as well as earlier ones, which favours this. Let the history of a chosen thing run on past today where science can say what comes, and mark it clearly as a prediction. This is the working choice for now. The owner has not confirmed it. In the second model the future runs on the same clock, with "in 7.59 billion years" written in the date. |
| C30 | Scrolling was agreed as the way through time. But time is now a line to drag, and in a world with a camera scrolling usually zooms. A side page also has to scroll. An earlier time slider was rejected as ugly and separate. | In the universe, let scrolling zoom and let the line move time. Let a side page scroll by itself. Make the line part of the world, showing the history of the chosen thing and not a plain control. Scrolling to zoom is the working choice for now, and the current model works that way. The owner has not confirmed it. |
| C32 | The mind lies beside the whole universe (B6). But minds are also inside it, in single people on the Earth, and before a certain date there were none. | Let the mind be open at every date (B10), because a person can think about the Big Bang although nobody was there. Say when each idea was first held as part of the idea, and not by shutting the mind. |
| C33 | Anyone can invent a tag. But if one person writes "human" and another "person", half of them will be missed. | Keep one list of tags, where some belong under others: a human is an animal, and an animal is alive. A recipe with an unknown tag is stopped with a suggestion. |
| C34 | An asset can bring its own pages and code. But everything must look made by one hand (Q1), run smoothly (Q5) and be safe to open. | Give recipes a shared set of page parts, forms and simulations to choose from. Let an asset bring its own only when none of those fits, and review it first. |
| C35 | Everything in the universe has a time and a place. But an electron is everywhere, and an algorithm is nowhere. | Let an electron be found by scale: go close enough to matter and it is there. Let an algorithm have pages, and a place only where it was invented or is at work. |
| C36 | The shape comes from Wheeler's idea that observers take part in making the universe real. Physicists have mostly been sceptical of it. But the site is not to say which view of reality is true (M8). | Use the shape, if it stays, as a picture of how the two worlds join. If the idea itself is explained, let that be on a page, with who holds it and who does not. |
| C42 | Mathematics is inside the mind (M1). But a rule has no date (M16), and it held before there was anyone to think of it. | Showing it there says that the mind is where people meet mathematics. It does not say that people made it (M8). The circle and its line show the other half: the world follows those rules anyway. |
| C43 | Only one part of mathematics is joined to the physical world (M18). But pi belongs to pure mathematics, and it is in many of the rules of physics. | Let pi stand outside the circle, with ordinary links to the rules inside that use it. It then reaches the world through them, and shows why people wonder that mathematics works at all. |
| C44 | There is one mini-map everywhere (N14). But a lesson used to show a second map as well, of the ideas inside its own subject, and that is what tells a reader what comes before and after. | Keep the one mini-map at the top right. Leave the map of the subject with the list of sections, as a part of the page and not another mini-map. This is the working choice for now, and the owner has not confirmed it. |
| C45 | Lessons return to the original layout (P7). But the website is to be imagined again, and be far more intuitive (P5). | Bring the lesson page back as it was, because it is the part that works. Put the new design into what surrounds it: the first page, finding a subject, and moving between pages and the simulation. |
| C47 | Nothing a visitor does changes the universe (U8). But every asset is to respond to them (W4, I1). | Let the response be in how a thing is shown: its light, its lines, how far it opens and which way it is turned. What it is, and where it is at that date, never answer to a visitor. |
| C48 | The whole universe has one state at each date (U7). But the block universe is an idea from relativity, which says that no single "now" is shared by everybody. | Use the age of the universe as the date, as cosmologists do. Show each thing as it was at that date, and not as its light reaches us later. Explain this on a page. The block is how this world is built. The site does not claim that the future is really fixed (M8). |
| C49 | A person can change the place they are zooming in on (U8). But they choose from a short list and do not fly freely (N1, N2). | Keep the short list for space. On the Earth, let any place be chosen as well as any record, because every place has a state at every date. The owner has not been asked about this yet. |
| C50 | Any contributor can add to the world (U6). But it must all look made by one hand (Q1), and be true (A10). | Give contributors finished parts to build with, and one clear example of each kind. Let a script check the facts, the sources and the speed, and show the asset in its place before anyone reviews it. Then a person looks at every one before it goes in. |
| C56 | The aim is to hold every event at every scale. But only change that a person can understand is worth showing (U11), and most of the universe is quiet or far too busy for that. | Let the change decide what is recorded and how fast time runs. Pass over quiet stretches quickly, and gather a crowd of small changes into one that can be grasped, such as a forest growing and not every leaf. Say what was gathered. This also gives K13 its meaning: a thing matters as much as the change it makes. |
| C57 | Everything is to have an interactive page (P9). But there will be far more records than anyone can write pages for. | Let every recipe make a short page by itself, from the facts, the links and the asset, which can be moved through its history there. People write the full pages for what matters most. |
| C58 | Nothing is simulated live (U12). But the world fills in what is unknown as a person arrives (O17), and lessons have simulations to play with (L1). | Let the filling in follow fixed rules from the place and the date, so that it gives the same result every time, and prepare it beforehand wherever a place matters. Lessons are the exception. They run live, on a copy inside the page, because trying things is how they teach. |
| C59 | Data sets that share a region are to be seen together (U13). But two things that happened in the same place and years need not have anything to do with each other. | Show them side by side and let the person wonder. Never draw a link of cause unless a source claims it, and then name the source. The agent follows the same rule (H4). |

## Open questions

The missing numbers were answered. Plates and lessons open as side pages (B1, B2). Records say what happened, and simulation only adds movement (O10). Whatever existed or happened belongs to the physical world. Visitors do not change what happened (K6). A thing can be chosen on the mini-map or in the picture.

2. **Which stories come first?** Five are proposed above. The first release may need only two or three.
3. **What happens to the date when the reader switches to a story that has not begun yet?** If all stories share one beginning, the reader could simply stay where they are until the stories part.
4. **What does the reader see first?** It could be today with everything alive, or the beginning of time.
5. **What colour is each region?** History is violet. The others are still being tried.
6. **How strong should the field be?** A quiet version is in the current preview, and its strength has not been judged.
7. **How is the question of what everything stands on reached?** The proposal is to go from a thing to its rule, to the mind that found it, to the brain that mind was in, and so back among things, finding no first step.
8. **Is sound in the first release?**
9. **How does a person move in the open world?** Scroll and zoom work for time and depth on the map. Flying, turning and walking need controls too, with a mouse, a trackpad and a keyboard. The first flight uses drag to look, hold to walk, click to act, pinch or scroll for scale and a line at the foot for time. Free flight is ruled out by N2, and turning and walking near the ground by O21. What is needed is zooming, sliding across the ground, moving through time, choosing something else, and turning in space.
10. **How close can a person get?** On the Earth it is a view from the air, and never standing on the ground (O21). How low the bird flies is open, and so is how the view goes on from there into a body, a cell and an atom.
11. **Which journey is built first?** The working choice, for the first model only, is from the Solar System down to the early Earth, because it tests time, scale and detail together. The owner has not decided this yet. It fits N5 well, because the Earth forms during the journey.
13. **Can any existing open simulation be built on?** That depends on its licence and on whether it fits the laws. Universe Simulator's code cannot, because no licence was found for it.
14. **Should any of PhET's own simulations appear in lessons, at least until ours exist?** They would look different from everything else, which pulls against L2 and Q1. PhET's [licence page](https://phet.colorado.edu/mn/licensing/html) says that simulations published before 29 March 2026 can be used under CC BY 4.0, with credit and with the logo left visible. Newer ones have [other terms](https://phet.colorado.edu/en/terms-of-use), which have not been read yet. A PhET post of 30 March 2026 is reported to say that its simulations moved to a licence that rules out commercial use. That disagrees with the page above about the older ones, so ask PhET before relying on either.
15. **What does a lesson do when its idea is hard to simulate?** Some ideas in history, philosophy or pure mathematics have no physics to play with.
16. **What does the world of the mind look like?** It could be a landscape, a building, or something with no physical likeness at all.
17. **How does time work there?** An idea has a date when someone first had it, but it does not age. Scrolling through time could show when each idea was found.
18. **Whose mind is it?** It could be one person's, everyone's together, or the mind of the person playing.

50. **Can the whole block be seen from outside?** All of time could be one solid shape, with today as one slice through it. The pile of slides and the S-curve of the expanding universe were both early pictures of this. It would show the idea at a glance, but it must not become a second mini-map (N13).

51. **Who pays for the agent once it is open to everyone, and what does it see?** For now the owner has decided that only they can use it, on previews, and the live site refuses. The model sees the conversation and what is on the page, and nothing else about the person. For everyone else it could be a limited free amount, the person's own key or an account.
52. **Can a story made by the agent be kept or shared?** A good one could become a story for everybody, after the same check as anything a contributor adds (C50).

### About the game

21. **What does the player do from one minute to the next?** Exploring, experimenting, solving, building and collecting are all possible.
22. **Who is the player?** They could be an unseen observer, a traveller with a body and senses, or a mind.
23. **Is there a goal?** It could be open-ended, or lead towards something.
24. **Why does someone come back tomorrow?**
25. **What stays with the player?** Places found, ideas understood and paths travelled could all be kept.
27. **Can the player fail?**
28. **How do lessons and the game meet?** A lesson could give the player a new ability, such as a sense or a tool that opens more of the world.
29. **Is it played alone or with others?**
30. **What happens in the first five minutes?**

### From the first crossing

31. **Should the open world have no colour until somebody looks at it?** It is striking in the model of the crossing. It would also change much of what is already drawn.
33. **Which sense is crossed next?** A plucked string through the ear would test whether each sense leads somewhere different (M3).
46. **How do the universe and the mind share the screen?** They could be side by side, one above the other, or one large with the other small. See C38.
47. **Does the cone with the eye stay?** It could be the shape of the border between the two worlds, a sign for it, or go altogether.
53. **How does the mini-map look?** Where it sits and what it holds are settled. Its drawing is not, and the owner has not seen a design that works yet (N15, N16).
48. **What does the website look like around the lessons?** The lesson page returns to its original layout (P7). What a person sees first, how subjects are found, and what the top bar offers now that the universe is there still need drawing.

### About the records

34. **Where does the data come from?** [Wikidata](https://en.wikipedia.org/wiki/Wikidata) is the obvious start. It is free to use without conditions, and it already holds things with dates, links and references. How complete its places and movements are has to be tested. Wikipedia can be a source for facts, but its wording is not copied. The data set of Founders Online does not allow commercial use, so it is linked to and not copied.
35. **Who checks what contributors add?** Contributors are meant to add assets and data (U6). Whether that is open to everyone or by invitation at first, and who reviews it, is not decided. One proposal is that most records are brought in from open data, and people correct the ones that matter.
36. **How close can a visitor get to a person from history?** They could be a mark moving over the Earth, or a figure in a room.
37. **Are living people included?** Following somebody's movements is a different matter while they are alive. The suggestion is to leave them out at first.
38. **How much is there to read?** Each record could have a line, a page or a full article.
39. **Which lenses come first?** Civilisations, peoples and animals have been named, and then art, philosophy, economics, politics and law (B12).
40. **What does the Earth show before 1.8 billion years ago?** The best open model of the continents [stops there](https://zenodo.org/records/13628813), so older positions would be guesses.

### About the chosen set

41. **Is the working list right?** What is missing, and what is not worth its place? The owner has not confirmed it yet.

## Set aside for mobile

The project is for computers only for now (Q7). These ideas for phones are kept so that nobody has to work them out again. None of them holds up the rebuild.

- A side page rises from the bottom and leaves the picture in the upper part.
- One world sits above the other, with a small mini-map on the line between them.
- The first tap on a type opens its disc, and the second chooses a kind.
- On a page, the mini-map is small beside the title and scrolls away.
- Everything that can be touched is at least 44 pixels across.

The original pages already work on a phone. The suggestion is to leave them as they are, and to tell a visitor on a phone that the universe needs a computer. The owner has not been asked about this.

## Tried and dropped

These were shown and rejected. They are kept here so that nobody builds them again.

| What was tried | Why it was dropped | The law it led to |
| --- | --- | --- |
| A field of lines behind the old page, unrelated to what stood on it | It was hard on the eyes and had nothing to do with the concepts | F1, F2, F3 |
| Yellow lines from a chosen subject to the subjects it is linked to | They were ugly and looked separate from everything else | F2, C7 |
| The shape of the universe as a slider beside the page | It was static, and a feature added on the side | Q4, C2 |
| Each request built as its own separate feature | The parts were basic and did not belong together | U1, Q4 |
| A line from every thing to the thing it came from | There were too many lines, and they were messy without making anything clearer | F2 |
| Sending whole 3D models of what stands on the ground to the browser, to be seen from any side | It cost far too much compute, and nobody needs to see a building from more than one angle for now. The models are still made whole | O21, Q10, A13 |
| Flat drawings of three-dimensional things | The mood was right, but it needed real depth | A1 |
| The field opening like a lens at one spot on the screen | The lines grew in place and did not travel with the asset | F5, F8 |
| One polished story, with planets better made than anything else | The planets had a renderer and clock of their own, inside a page that was otherwise flat and still. The world felt disconnected, and the reader was stuck with one story | A9, S1, S2, W7 |
| A map laid out as circles on hills | Nobody could tell what it meant | W5 |
| Buildings and assets made quickly because a rule mentioned them | They were crude, and looked random and not designed | Q8, A12 |

These were assumed in earlier versions of this page, and the owner corrected them.

| What was assumed | What replaced it |
| --- | --- |
| A person flies and wanders freely through all of space | The view is always centred on something chosen (N2) |
| Everything in the universe can be visited | A short list, each with something to read (N1) |
| The border to the mind appears only on the Earth, at certain times and on certain things (B3) | It lies between the whole physical universe and the mind (B6) |
| The mind is reached by going out past the whole universe and through an eye, and only one world is open at a time | Both can be open together, and each is explored freely (B8, B10) |
| Time waits while a person is in the mind (B9) | Neither world limits the time of the other (B10) |
| The mini-map is the living front page made small, with everything on it | It is a small chart that holds types, with scale and complexity clearly shown (N9, N10) |
| The mini-map is a pile of slides, one for each age, and can be opened to a larger size | It is one chart, always small, with the mind as its sky (N13 to N16) |
| Mathematics is a world with a view of its own, beside the universe and the mind | It is a map inside the mind, with one part joined to the physical world (M1, M18) |
| The rebuild waits until every law is agreed | It has begun, with the engine and the base mechanics first |
| The world is a simulation that runs forward, and a visitor can set things going in it | It is a block that is already complete, and only the view moves (U7, U8) |
| The map is a full experience of its own, where fine detail can be found too | It is for finding things and going to them, and the main view has the detail (N10, N12) |
| A world that looks exactly like reality, or the choice between a realistic look and a drawn one | A look of our own, inked and animated. Coming close to reality and falling short loses people (Q9) |

## Folded in

These numbers are retired, because another law now covers what they said.

| Now covered by | Earlier laws |
| --- | --- |
| U1 | W1, O9, O16 |
| U2 | W3, K1, K7 |
| U3 | V1, O15, A8, I2 |
| U7 | W6 |
| U4 | K2, S4, V4 |
| B4 | M7 |
| N1 | N6 |
| N10 | O2 |
| N2 | O5, O8, O14 |
| K5 | S9 |
| W2 | A6, T3 |
| A10 | L7, S8 |
| S2 | S3 |
| O3 | O1, O4 |
| O10 | O7 |

Fourteen conflicts were settled. The world has an inked and animated look of its own, on real three-dimensional things (Q9, A1), which answers C1 and C9. Time follows what is in view (T6), which answers C3. An idea is reached through the place where it was found (B4), which answers C12. The mind is inside the one world, past a border (B6), which answers C15. The universe cannot be changed by a visitor, and experiments belong in lessons (U8, I3), which answers C22. Making it for computers only (Q7) answers C31 and C39. The mini-map is one chart and not a pile of slides (N9, N13), which answers C2. Mathematical physics is the circled part of mathematics, with its line to the physical world (M18), which answers C6. The universe and the mind are explored freely, each at its own place, scale and time (B10), which answers C37 and C40. Everything is prepared beforehand (U12), which answers C5. Later the mini-map was given types with a disc of kinds (N4, N10), which answers C29.

## Keeping it in step

- After every preview, each reaction becomes a new law, a changed status or an entry in **Tried and dropped**.
- A law moves from **Exploring** to **Settled** only when the owner says so. A working experiment is evidence for it, not agreement.
- The rebuild began on 27 December 2026, at the owner's request. Conflicts that are still open are answered as the new base is designed and shown, starting with what its own look is like (C60).

| Date | What changed |
| --- | --- |
| 26 December 2026 | First version, from the reactions to the first previews. Then the open world, lessons with simulations, and the world of the mind |
| 26 December 2026 | One real universe of records became the centre, with lenses and a speed of time that follows the view |
| 26 December 2026 | Narrowed to a chosen set of things, always centred. Two working choices were taken that the owner has not confirmed: the list, and time running past today (C28) |
| 26 December 2026 | Added what the working models taught. The first flight is behind C10, C21 and C26, and the second behind T9, T10, N8 and the notes on C20, C27 and C28. The reasons are in `open-world.md`, which has not reached the main branch yet. The owner has not reacted to the second one yet |
| 26 December 2026 | Put the whole system at the head: scale, time, complexity and lens, with everything as an asset with coordinates (U1 to U4). Added the two boundaries (B1 to B5) and C30 to C32. Folded 27 laws into others and settled three conflicts |
| 26 December 2026 | Named the two halves, the universe and the pages (P1 to P4). Added tags and the recipe (U5, U6) and C33 to C35. The details of a recipe are being worked out separately |
| 26 December 2026 | Corrected the two boundaries. The side separates the world from the website (B1). The border to the mind lies between the whole physical universe and the mind (B6), in one shape (B7), which the owner then chose from two drawings. B3 is dropped |
| 27 December 2026 | Corrected the mini-map and the mind after a reaction to the models. The mini-map is a pile of slides holding types, each with a disc of kinds that is true to the date (N4, N9 to N12). The universe and the mind can be open together with no limits on either, joined by the concept in view (B8, B10, B11). The shape in B7 went back to being explored. B9 is dropped, O2 is folded in and C29 is settled. Added P5, C37 to C40 and questions 47 and 48 |
| 27 December 2026 | Mathematics became a third world. The owner chose one thing with three sides from the options in [three-worlds.md](three-worlds.md) (M1, M14 to M17). Added the generated world and the zoom to the Planck length (O17, O18), and rewrote C6 and C13 |
| 27 December 2026 | Corrected both again. The mini-map is one small chart at the bottom right, or between the two worlds, after two of the owner's earlier drawings (N9, N13 to N16). Mathematics is a map inside the mind, with mathematical physics circled and joined to the physical world (M1, M18). Rewrote C2, C6 and C13, and added C41 to C43 |
| 27 December 2026 | Brought back the top bar and the original lesson pages, with the one mini-map at the top right of a page (P6 to P8, N14). Added C44 and C45 |
| 27 December 2026 | Made the block universe the central idea (U7, U8). Every asset has a region of place, scale and time, and appears when the view is inside it (U2, U3). Rewrote U1, A3, O10, O17, I3 and C5 to agree with it, folded in W6 and settled C22. Added C46 to C49 and question 50 |
| 27 December 2026 | Made it for browsers on a computer only, for now (Q7). Moved the ideas for phones to [Set aside for mobile](#set-aside-for-mobile), settled C31 and C39, and rewrote Q5, W8, I6 and C38 |
| 27 December 2026 | Wrote down the ultimate goal: the best moving picture of every place and asset through its whole life, and a core that contributors never have to think about (U6, A11, A12). Added C50 |
| 27 December 2026 | Added the agent that acts, explains and tells stories inside the universe (H1 to H6), with C51, C52 and questions 51 and 52 |
| 27 December 2026 | Added portals from the Earth into the mind, starting with art, philosophy, economics, politics and law (B12 to B14), with C53 and C54 |
| 27 December 2026 | Defined an event as a time and a region, and made the smooth way between events the first duty of the engine (U9, U10). Added loading ahead and the boundary of compute and detail (O19, O20), with C55. What happened in history is now called a historical event |
| 27 December 2026 | The owner named the five necessary requirements, now in [requirements.md](requirements.md), and three details that are still open. Added comprehensible change (U11, T11) and a page for everything (P9), with C56, C57 and question 53 |
| 27 December 2026 | Sorted the conflicts by what would close them, and settled C2, C6, C37 and C40 |
| 27 December 2026 | Added what the engine trial showed to C20, C24, C26, C46 and C55 |
| 27 December 2026 | The rebuild began. [requirements.md](requirements.md) now has eight requirements. Added that nothing is simulated live (U12), that data from any source meets by place and time (U13), and that a few finished things come before many (Q8), with C58 and C59. Settled C5 |
| 27 December 2026 | Corrected C26, C46 and C55 from the engine trial's handover: its data came in time, but its picture broke on the way |
| 27 December 2026 | Added the rebuild's design to C1, C21, C24 and C26, and its choice of renderer to the plan |
| 27 December 2026 | The project is named Omnia. It was The Human Knowledge Project before |
| 27 December 2026 | The owner chose an inked and animated look of the project's own, and not a copy of reality. Added Q9 and C60, and settled C1 and C9 |
| 27 December 2026 | After the cape and temple: close to the ground the Earth is seen from one fixed angle in 2.5D (O21), and compute stays low (Q10). Changed A1, N2, O19 and questions 9 and 10, and added C61 |
| 27 December 2026 | Every asset is a full 3D model, and the build removes what the view cannot show (A13). Corrected A1, O21 and Q10, which said that only the visible side is made |
