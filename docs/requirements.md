# What Omnia must be

Omnia is Latin for "all things". These are its necessary requirements, as the project's owner named them on 27 December 2026. Everything else is checked against this page. If a design, a feature or a law works against one of these, it is wrong.

The full, testable form is in [laws.md](laws.md), and the numbers below point to it. What it is all for is in [vision.md](vision.md), and the build order is in [plan.md](plan.md).

## Where we stand

**Everything built so far is a proof of concept.** It is about one hundredth of what is meant. The whole repository is now being designed and built again from the ground up.

**The engine and the base mechanics of the block universe come first.** They have to be right, because years of data, assets and stories from many people will stand on them. Stories come later.

**Nothing is made quickly to tick off a requirement.** Buildings and assets thrown together because a rule mentions them have been rejected. A few things, designed properly and finished to the full standard, are worth more than many.

## The eight requirements

### 1. It is a block universe

All of space and all of time are there at once. At any date the whole universe has one complete state. A person changes only the event they are looking at: a time, a point and a scale. Everything else is an asset with a region of its own, which appears when the view is inside it.

**Ask of anything new:** what is its region, and is it the same whichever way I arrive? *(U1 to U3, U7 to U9)*

### 2. Everything shown is prepared, and nothing is simulated live

A person moves freely through what is already there. How the Solar System formed or a continent moved is worked out beforehand, or follows from a fixed rule, so that any date can simply be read and drawn. The engine's work is to draw it beautifully, and to draw only what the view needs.

**Ask of anything new:** can its state at any date be read, without running it? *(U12, O20)*

### 3. The way between events is always smooth

This comes before everything else the engine does. The world is always loading ahead, and each event has a boundary of compute and detail. When both cannot be had, detail gives way and smoothness does not.

**Ask of anything new:** does the picture ever stop, jump or go empty? *(U10, O19, O20)*

### 4. It is stunning to look at, and all one universe

Beauty is a requirement and not a finish added at the end. The forming of the Solar System, the forming of the Earth and its bombardment should each take a person's breath away. From a galaxy to a street, all of it must look and feel like parts of the same world.

That look is Omnia's own: inked, animated, and not a copy of reality. A picture that tries to look exactly real can never quite get there, and people feel it. A look of our own can stun them with simpler means. The facts stay exact all the same, such as shapes, places and dates.

Close to the ground, the Earth is seen as a bird sees it, from one fixed angle. It is 2.5D: things have height, depth and shadow, but are seen from one side. This keeps the compute low, so the effort goes into beauty and change.

Every asset is still made and kept as a full 3D model. When the universe is built, the system removes what the view cannot show, and only the rest reaches the browser. The one angle is a choice for now. When there is more compute, the same models are used again.

The measure is a major game made with great care.

**Ask of anything new:** would someone stop to look at it, and does it belong beside everything else? *(Q1 to Q3, Q9, A9, A12)* Does it cost only what the picture can show? *(O21, Q10)* Is its model whole, for later? *(A13)*

### 5. It captures comprehensible change, at every scale

The aim is to hold every event in the universe that shows a change a person can understand. Going from one event to the next, something interesting happens, and it can be seen and grasped. This is as true of a cell as of an empire or a galaxy.

**Ask of anything new:** what changed between these two events, and would a person see it and understand it? *(U11, T6, T11)*

### 6. Any knowledge can join, and it meets in the same place and time

The growing body of data is the lasting value. Anybody can add data, assets, views and stories without knowing how the block universe works inside. Data sets that have nothing to do with each other come together because they share a region. Somebody's figures on emigration and somebody else's on elections, never joined before, can be seen side by side in the same country and the same years, and a person may notice what neither shows alone.

**Ask of anything new:** can a stranger add it with only assets and data, and does it meet whatever else is there? *(U4 to U6, U13)*

### 7. Portals lead into the mind

Art, philosophy, economics, politics, law and other things that are not physical can be seen at work on the Earth, through history. Each of them is a portal: clicking on it takes a person to that concept in the world of the mind.

**Ask of any idea:** where and when was it at work, and does clicking on it lead to the idea itself? *(B12 to B14, M1)*

### 8. An agent lives inside it

The system is a harness. An agent can act in the universe, react to a person, explain things on the assets themselves, and later build stories and visuals out of what is there.

**Ask of anything new:** can the agent see it and use it as well as a person can? *(H1 to H3)*

## What the base must allow from the start

Some of these requirements are met in full only much later. The base has to leave room for all of them now, because they are hard to add afterwards.

| Later | What it needs from the base |
| --- | --- |
| Any asset, any data, any view, any story | One way to describe each, that says nothing about how the engine works |
| Amounts of data nobody can hold at once | Finding what is in a region of place, scale and time without looking through everything |
| Data sets that meet | One shared way to say where and when, how sure it is, and where it came from |
| Contributors who do not know the engine | A firm line between the engine and the content, with checks that say what is wrong in plain words |
| The agent | Everything a person can do is also an action that a program can call |
| Seeing places from any side, when there is more compute | Whole 3D models kept as the source, and one step in the build that cuts them down to the present view |
| The mind and the pages | The view, the chosen thing and the concept can be read from outside the engine |

## Three details that are still open

The requirements are settled. How these three look and work is not, and stays open until the owner has chosen from designs.

| Detail | What is settled | What is open |
| --- | --- | --- |
| **How the mini-map looks** | One small chart at the bottom right, with scale and complexity clearly shown. It holds types, each opening a disc of its kinds, true to the date. *(N4, N9 to N14)* | Its drawing, and how going in from the physical world to the mind works on it. *(N15, N16, C41)* |
| **How the mind joins the block universe** | Both can be open, each is explored freely, and the concept in view joins them. Portals lead from the Earth. Mathematics is a map inside the mind. *(B8, B10 to B13, M1, M18)* | What the world of the mind looks like, how the two share the screen, and how arriving through a portal feels. *(C38, C53, questions 16, 46 and 47)* |
| **How the reading pages join in** | There is always an interactive page to read about what a person is interacting with, without leaving it. One top bar and one mini-map serve both. *(P6 to P9, B1)* | The design around the lessons, and where the page sits beside the universe. *(P5, C38, C57, question 48)* |

It is made for browsers on a computer, Macs and PCs alike. Mobile is set aside for now *(Q7)*.
