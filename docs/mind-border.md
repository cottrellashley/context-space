# The border between the universe and the mind

The whole universe is at one end of a shape. The world of the mind is at the other. An eye is between them. Each end is a world to go into, so each has as much of the page as it can, and the join between them is short.

![Both worlds from outside](images/two-worlds-both.png)

The form comes from a drawing by the physicist John Wheeler, a letter U that ends in an eye looking back at its own beginning. He used it to ask whether those who look at the universe have a part in making it. [Physicists disagree about that](https://discovermagazine.com/the-sciences/does-the-universe-exist-if-were-not-looking), and the site does not take a side. The shape is a drawing and not a claim about how things are.

## Finding it and going through

1. Zoom out until the whole universe is on the page. The shape closes round it by itself, because the two are drawn to one scale.
2. Touch the mind or the eye, or zoom in over them. The eye turns to face you, and its pupil opens on the mind.
3. Inside, the mind fills the page and the shape is gone. Zoom out, press Escape or use "Back to both worlds" to return.

![The eye turning to face the reader](images/two-worlds-eye.png)

The date does not change on the way, and time waits in the mind. From outside, moving time makes the universe larger or smaller inside its end.

## Inside the mind

![The mind](images/two-worlds-mind.png)

It is a world with its own things in it. They come from the site's own list of subjects, in `public/plates.html`, so nothing was made up for it: nine fields, 67 subjects, what is in each, and what each leans on. The subjects of matter, such as physics and chemistry, are left out, because what they study is in the other world.

- From far off there are only the fields. Closer, each subject has its name. Closest, what is in it stands round it.
- A line joins a subject to what it leans on. A blue-green one is mathematics.
- A touch on a name goes there. "Read about it" opens the page about the subject, and the mind and an open page follow each other.

![Set theory, close by](images/two-worlds-subject.png)

Fields stand where they were put by hand, near what they lean on. How far apart they are means nothing more.

## On a phone

The two ends stand one above the other.

![The shape on a phone](images/two-worlds-phone.png)

## How it is built

`packages/border` holds the shape, the way through and the mind. It draws on a canvas over the sky. `packages/eye` draws the eye. The universe asks the border four things: where the middle of the page is, how far the eye may go, whether a zoom, a drag or a touch was meant for it, and which names to show. `tools/border/make.ts` writes the list of subjects again when the site's list changes.

A link to `mind:sets` goes to a subject from anywhere.

## What is not settled

- **A person as a way in.** A small copy of the same eye could open where somebody held an idea, such as Franklin in 1752. It is drawn in the history of this file and not built.
- **Time in the mind.** The subjects have no dates. The ideas in the records do, and could be placed among the subjects.
- **Whether the eye is shut** at dates before anybody was there to see. Choosing when it opens is a claim.
- **Physics in both worlds.** The laws of nature are found in the universe and written in the mind. For now they are only in the first.
