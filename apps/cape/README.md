# The cape as a flat page

The cape and the temple of Poseidon, seen from the one angle that the ground is seen from. Nothing solid is drawn here. All of it was drawn once beforehand from the whole models, and kept as flat plates. The page only gives them the light of the hour and the ink.

`npm run cape` opens it. Drag to move, and scroll to come closer or to rise. The first line at the foot is the year, and the second is the hour. The space bar lets the years run.

## What a plate knows

A plate is one square of the page at one zoom. For each dot it keeps:

- the colour, without any light;
- which way it faces, and how open it is to the sky;
- from when to when the Sun reaches it on that day, so that no shadow has to be worked out;
- how dark it has to be before ink is laid there, so that a line grows with the shade and stays where it is;
- the outlines;
- where things change: the moment at which this dot came to look like this.

A square with the temple in it has a plate for each of a few years. Between two of them each dot changes in its own moment. So stone after stone goes up and falls, and the year can be dragged both ways.

## Making the plates

`npm run cape:bake` makes them from the models. It needs no graphics chip. Without one it takes a few hours. The angle is read from [build.json](../../build.json). The code is in [tools/plates](../../tools/plates).

This page is a proof, made to be measured beside [the solid one](../look). The engine now lays its squares in the browser, from the same models and by the same rules.
